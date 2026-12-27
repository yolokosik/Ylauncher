import { NetworkErrorCode, NetworkException } from '@xmcl/runtime-api'
import { LauncherApp, Shell, extractProtocolUrl, shouldYieldToPrimaryInstance } from '@xmcl/runtime/app'
import { LAUNCHER_NAME } from '@xmcl/runtime/constant'
import { kFlights, runWithExternalHttpTrace } from '@xmcl/runtime/infra'
import { AnyError } from '@xmcl/utils'
import { Menu, app, net, shell } from 'electron'
import { remove, stat } from 'fs-extra'
import { join } from 'path'
import { fetch as ufetch, FormData as UndiciFormData } from 'undici'
import { ElectronController } from './ElectronController'
import { ElectronSecretStorage } from './ElectronSecretStorage'
import { ElectronSession } from './ElectronSession'
import { IS_DEV } from './constant'
import defaultApp from './defaultApp'
import { definedPlugins } from './definedPlugins'
import { isReplayableFetchBody, splitFetchBody } from './fetchBody'
import { getOzonePlatform } from './ozonePlatform'
import { ElectronUpdater } from './utils/updater'
import { getWindowsUtils } from './utils/windowsUtils'

class ElectronShell implements Shell {
  showItemInFolder = shell.showItemInFolder
  async openDirectory(path: string) {
    const fstat = await stat(path).catch(() => undefined)
    if (fstat?.isDirectory()) {
      return shell.openPath(path).then(r => r !== '')
    }
    return false
  }

  async openInBrowser(url: string) {
    await shell.openExternal(url)
    return true
  }

  createShortcut(path: string, details: {

    // Docs: https://electronjs.org/docs/api/structures/shortcut-details

    /**
     * The Application User Model ID. Default is empty.
     */
    appUserModelId?: string
    /**
     * The arguments to be applied to `target` when launching from this shortcut.
     * Default is empty.
     */
    args?: string
    /**
     * The working directory. Default is empty.
     */
    cwd?: string
    /**
     * The description of the shortcut. Default is empty.
     */
    description?: string
    /**
     * The path to the icon, can be a DLL or EXE. `icon` and `iconIndex` have to be set
     * together. Default is empty, which uses the target's icon.
     */
    icon?: string
    /**
     * The resource ID of icon when `icon` is a DLL or EXE. Default is 0.
     */
    iconIndex?: number
    /**
     * The target to launch from this shortcut.
     */
    target: string
    /**
     * The Application Toast Activator CLSID. Needed for participating in Action
     * Center.
     */
    toastActivatorClsid?: string
  }): boolean {
    return shell.writeShortcutLink(path, details)
  }
}

const getEnv = () => {
  const isAppImage = !!process.env.APPIMAGE
  if (isAppImage) {
    return 'appimage'
  } else {
    const currentPath = app.getPath('exe')
    if (currentPath.includes('WindowsApps')) {
      return 'appx'
    } else {
      return 'raw'
    }
  }
}

function isLatin1(s: string) {
  for (let i = 0; i < s.length; i++) {
    if (s.charCodeAt(i) > 0xff) return false
  }
  return true
}

async function adaptFormDataForElectron(body: unknown) {
  if (!(body instanceof UndiciFormData)) return body

  const form = new FormData()
  for (const [name, value] of body.entries()) {
    if (typeof value === 'string') {
      form.append(name, value)
    } else {
      form.append(name, new File([await value.arrayBuffer()], value.name, {
        type: value.type,
        lastModified: value.lastModified,
      }))
    }
  }
  return form
}

function getErrorCode(e: Error) {
  let code: NetworkErrorCode | undefined
  if (e.message === 'net::ERR_CONNECTION_CLOSED') {
    code = NetworkErrorCode.CONNECTION_CLOSED
  } else if (e.message === 'net::ERR_INTERNET_DISCONNECTED') {
    code = NetworkErrorCode.INTERNET_DISCONNECTED
  } else if (e.message === 'net::ERR_TIMED_OUT') {
    code = NetworkErrorCode.TIMED_OUT
  } else if (e.message === 'net::ERR_CONNECTION_RESET') {
    code = NetworkErrorCode.CONNECTION_RESET
  } else if (e.message === 'net::ERR_CONNECTION_TIMED_OUT') {
    code = NetworkErrorCode.CONNECTION_TIMED_OUT
  } else if (e.message === 'net::ERR_NAME_NOT_RESOLVED') {
    code = NetworkErrorCode.DNS_NOTFOUND
  } else if (e.message === 'net::NETWORK_CHANGED') {
    code = NetworkErrorCode.NETWORK_CHANGED
  } else if (e.message === 'net::PROXY_CONNECTION_FAILED') {
    code = NetworkErrorCode.PROXY_CONNECTION_FAILED
  } else if (e.message === 'net::ERR_UNEXPECTED') {
    code = NetworkErrorCode.CONNECTION_RESET
  } else if (e.message === 'net::ERR_CONNECTION_ABORTED') {
    code = NetworkErrorCode.ERR_CONNECTION_ABORTED
  }
  return code
}

export default class ElectronLauncherApp extends LauncherApp {
  readonly session: ElectronSession

  /**
   * Bug K diagnostic: when we drop a non-Latin1 header value in
   * `fetch`, we want exactly one trackException per session so the
   * source of the leak surfaces in App Insights, but we don't want a
   * trackException storm if the same caller fires on every request.
   * Track which header names we've already reported.
   */
  private readonly reportedNonLatin1Headers = new Set<string>()

  private readonly singleInstanceLockAcquired: boolean

  constructor() {
        // E2E hook: when YOLLO_E2E_APP_DATA (a.k.a. XMCL_E2E_APP_DATA) is set,
    // redirect Electron's appData (and therefore both `app.getPath('appData')`
    // calls below + the one in xmcl-runtime/app/LauncherApp.ts) to a per-test
    // temporary directory. This isolates every Playwright spec on a clean
    // launcher root.
    if (process.env.YOLO_E2E_APP_DATA || process.env.XMCL_E2E_APP_DATA) {
      try {
        const e2eData = process.env.YOLO_E2E_APP_DATA ?? process.env.XMCL_E2E_APP_DATA
        if (e2eData) {
          app.setPath('appData', e2eData)
          app.setPath('userData', join(e2eData, LAUNCHER_NAME))
        }
      } catch {
        // Electron may reject if app is already ready; fall back silently.
      }
    }
    // Check primary lock before Chromium initializes sessionData (LevelDB/Cache).
    // Secondary launcher windows get an isolated per-PID sessionData directory so
    // multiple launchers can run simultaneously without Chromium file locks while
    // still sharing appData (instances, accounts, settings, saves, and skins).
    const gotPrimaryLock = app.requestSingleInstanceLock()
    const shouldYield = !gotPrimaryLock && shouldYieldToPrimaryInstance(process.argv)
    let isolatedSessionDir: string | undefined
    if (!gotPrimaryLock && !shouldYield && !app.commandLine.hasSwitch('user-data-dir')) {
      isolatedSessionDir = join(app.getPath('temp'), `${LAUNCHER_NAME}-session-${process.pid}`)
      try {
        app.setPath('sessionData', isolatedSessionDir)
      } catch {
        isolatedSessionDir = undefined
      }
    }
    super(app as any,
      new ElectronShell(),
      new ElectronSecretStorage(join(app.getPath('appData'), LAUNCHER_NAME, IS_DEV ? 'secret-dev' : 'secret')),
      (app) => new ElectronController(app as ElectronLauncherApp),
      (app) => new ElectronUpdater(app as ElectronLauncherApp),
      defaultApp,
      getEnv(),
      definedPlugins,
      gotPrimaryLock,
    )
    this.singleInstanceLockAcquired = gotPrimaryLock
    if (isolatedSessionDir) {
      const dirToClean = isolatedSessionDir
      this.registryDisposer(async () => {
        await remove(dirToClean).catch(() => {})
      })
    }
    this.session = new ElectronSession(this)
    // Let the `safeStorageEncryption` flight force plaintext secret storage on
    // machines where the OS keyring is broken (e.g. a faulty KWallet on KDE).
    // The flight store is populated asynchronously, so we hand the secret
    // storage a live predicate rather than a one-shot value. Default (flight
    // absent/true) keeps the auto health-probe behavior.
    if (this.secretStorage instanceof ElectronSecretStorage) {
      const secretStorage = this.secretStorage
      this.registry.get(kFlights).then((flights) => {
        secretStorage.setEncryptionDisabledProvider(() => flights.safeStorageEncryption === false)
      }).catch(() => { })
    }
        // Wayland/Ozone selection breaks Playwright's CDP page-target tracking
    // under xvfb on CI (e2e-smoke job sees zero Page targets even though the
    // BrowserWindow exists and reaches `ready-to-show`). Skip the Ozone
    // switches whenever the E2E test harness is active so Playwright stays
    // on the default X11 path.
    if (!process.env.YOLO_E2E &&
      !app.commandLine.hasSwitch('ozone-platform') &&
      !app.commandLine.hasSwitch('ozone-platform-hint')) {
      const ozonePlatform = getOzonePlatform(process.env)
      app.commandLine.appendSwitch(
        ozonePlatform === 'auto' ? 'ozone-platform-hint' : 'ozone-platform',
        ozonePlatform,
      )
    }
  }

  get systemLocale(): string {
    return app.getSystemLocale()
  }

  fetch: typeof fetch = async (...args: any[]) => {
    const bodies = splitFetchBody(
      await adaptFormDataForElectron(args[1]?.body),
      isReplayableFetchBody(args[1]?.headers),
    )
    const init = {
      ...args[1],
      body: bodies.primary,
      bypassCustomProtocolHandlers: true,
    }
    const fallbackInit = {
      ...init,
      body: bodies.fallback,
    }
    function assertError(e: unknown): asserts e is Error {
      if (e instanceof Error || (typeof e === 'object' && e !== null && 'message' in e && typeof (e as any).message === 'string')) {
        return
      }
      throw new TypeError(`Expected an Error, but got ${typeof e}: ${e}`)
    }
    async function handlError(e: Error, retry?: () => Promise<any>) {
      const code = getErrorCode(e)

      if (retry && (code === NetworkErrorCode.NAME_NOT_RESOLVED || code === NetworkErrorCode.CONNECTION_CLOSED || code === NetworkErrorCode.CONNECTION_RESET || !code)) {
        return await retry()
      }

      if (code) {
        // expected exceptions
        throw new NetworkException({
          type: 'networkException',
          code,
        })
      }
      // unexpected errors
      if (e.message.startsWith('net::')) {
        throw new AnyError('NetworkError', e.message)
      }

      throw e
    }
    return runWithExternalHttpTrace(args[0], init, async (span) => {
      let retryCount = 0
      try {
        if (init.headers && typeof init.headers === 'object' && !(init.headers instanceof Headers)) {
          delete init.headers['origin']
          delete init.headers['sec-ch-ua']
          delete init.headers['sec-ch-ua-mobile']
          delete init.headers['sec-ch-ua-platform']
          // Headers values are Latin-1 (RFC 9110 / WHATWG ByteString).
          // Drop invalid entries before Electron converts them.
          for (const k of Object.keys(init.headers)) {
            const v = init.headers[k]
            if (typeof v === 'string' && !isLatin1(v)) {
              const url = typeof args[0] === 'string' ? args[0] : (args[0] as URL)?.toString?.()
              const offendingIndex = [...v].findIndex((ch) => ch.charCodeAt(0) > 0xff)
              const offendingCode = v.charCodeAt(offendingIndex)
              this.logger.warn(`Dropping non-Latin1 header ${k}=${JSON.stringify(v)} (index ${offendingIndex} char ${offendingCode}) from fetch to ${url}`)
              if (!this.reportedNonLatin1Headers.has(k)) {
                this.reportedNonLatin1Headers.add(k)
                const breadcrumb = new Error(
                  `Non-Latin1 fetch header dropped: ${k} (value length ${v.length}, first offending char index ${offendingIndex} = 0x${offendingCode.toString(16)})`,
                )
                breadcrumb.name = 'NonLatin1HeaderDropped'
                this.logger.error(breadcrumb)
              }
              delete init.headers[k]
            }
          }
        }
        const response = await net.fetch(args[0], init) as any
        await bodies.cancelFallback()
        return response
      } catch (e) {
        assertError(e)
        return await handlError(
          e,
          bodies.retryable
            ? () => {
                retryCount++
                span?.setAttribute('http.request.resend_count', retryCount)
                return ufetch(args[0], fallbackInit).catch(handlError)
              }
            : undefined,
        )
      }
    })
  }

  windowsUtils = getWindowsUtils(this, this.logger)

  getAppInstallerStartUpUrl(): string {
    if (this.windowsUtils) {
      try {
        const uri = this.windowsUtils.getAppInstallerUri()
        const url = new URL(uri)
        const appUrl = url.searchParams.get('app') || ''
        return appUrl
      } catch {
        return ''
      }
    }
    return ''
  }

  relaunch(args?: string[]) {
    app.relaunch({ args })
    app.exit(0)
  }

  protected override requestSingleInstanceLock(): boolean {
    return this.singleInstanceLockAcquired
  }

  protected async setup() {
    // forward window-all-closed event
    app.on('window-all-closed', () => {
      this.emit('window-all-closed')
    })

    app.on('open-url', (event, url) => {
      event.preventDefault()
      this.protocol.handle({ url })
    }).on('second-instance', (_e, argv) => {
      const protocolUrl = extractProtocolUrl(argv)
      if (protocolUrl) {
        this.protocol.handle({ url: protocolUrl })
        this.emit('second-instance', argv)
      }
      // Normal secondary launches open their own independent launcher window,
      // so do not steal focus on the primary instance.
    })

    app.whenReady().then(() => {
      Menu.setApplicationMenu(null)
    })

    await super.setup()
  }

  setProxy(url: string): void {
    this.session.setProxy(url)
  }
}
