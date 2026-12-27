import { HAS_DEV_SERVER } from '@/constant'
import {
  DownloadBaseOptions,
  ProgressTracker,
  download,
  getDownloadBaseOptions,
} from '@xmcl/file-transfer'
import { Tracker, onDownloadSingle } from '@xmcl/installer'
import {
  DownloadUpdateTrackerEvents,
  ElectronUpdateOperation,
  ReleaseInfo,
} from '@xmcl/runtime-api'
import { DownloadUpdateOptions, LauncherAppUpdater } from '@xmcl/runtime/app'
import { AnyError, isSystemError } from '@xmcl/utils'
import { app, shell } from 'electron'
import * as updater from 'electron-updater'
import { AppUpdater, CancellationToken, UpdaterSignal } from 'electron-updater'
import { createReadStream, createWriteStream } from 'fs'
import { readFile, rename as renameAsync, unlink as unlinkAsync, writeFile } from 'fs-extra'
import { existsSync } from 'original-fs'
import { platform } from 'os'
import { basename, dirname, join } from 'path'
import { pipeline } from 'stream/promises'
import { setTimeout } from 'timers/promises'
import { extract as extractTar } from 'tar-stream'
import { promisify } from 'util'
import { createGunzip } from 'zlib'
import { Logger, kGFW } from '~/infra'
import { kSettings } from '~/settings'
import { checksum } from '~/util/fs'
import ElectronLauncherApp from '../ElectronLauncherApp'
import { getAsarPlatform, isNewerRelease, parseUpdateChecksum, validateUpdateManifest } from './updatePolicy'
import { startUpdateSupervisor } from './updateTransaction'
import { access } from 'fs/promises'
import { constants } from 'fs'

const kPatched = Symbol('Patched')

/**
 * Only download asar file update.
 *
 * If the this update is not a full update but an incremental update,
 * you can call this to download asar update
 */
async function downloadAsarUpdate(
  app: ElectronLauncherApp,
  destination: string,
  version: string,
  options?: {
    abortSignal?: AbortSignal
    tracker?: Tracker<DownloadUpdateTrackerEvents>
  } & DownloadBaseOptions,
): Promise<void> {
  const tag = version // keep the raw release tag for the download path (e.g. "1.0.1" or "v1.0.2")
  version = version.startsWith('v') ? version.substring(1) : version
  const platformFlag = getAsarPlatform(platform(), process.arch)
  const file = `app-${version}-${platformFlag}.asar`
  const github = `https://github.com/yolokosik/Ylauncher/releases/download/${tag}/${file}`

  options?.abortSignal?.throwIfAborted()
  const manifestResponse = await app.fetch(`https://github.com/yolokosik/Ylauncher/releases/download/${encodeURIComponent(tag)}/manifest.json`, { signal: options?.abortSignal })
  if (!manifestResponse.ok) throw new Error('Release manifest is unavailable; use the full installer')
  const manifest = validateUpdateManifest(await manifestResponse.json(), version, process.versions.electron || '')
  const recordVerified = () => writeFile(destination + '.json', JSON.stringify({ ...manifest, sha256: expectedHash }), { mode: 0o600 })
  // A mirror is not a trusted publisher. Verify every downloaded ASAR against
  // the checksum from the project's GitHub release, including cached updates.
  const hashResponse = await app.fetch(github + '.sha256', { signal: options?.abortSignal })
  if (!hashResponse.ok) throw new Error(`Release checksum unavailable: ${hashResponse.status}`)
  const expectedHash = parseUpdateChecksum(await hashResponse.text())
  const verifyDownload = async () => {
    const actual = await checksum(destination, 'sha256')
    if (actual !== expectedHash) {
      await unlinkAsync(destination).catch(() => {})
      throw new Error('Downloaded update does not match release SHA-256 checksum')
    }
  }
  if (await checksum(destination, 'sha256').catch(() => '') === expectedHash) { await recordVerified(); return }

  const gfw = await app.registry.get(kGFW)
  const errors: Error[] = []

  const isAbort = (e: unknown) => e instanceof Error && e.name === 'AbortError'

  // Inside the GFW, pull the asar from the npmmirror tarball of the
  // per-platform `@yolo/app-<platform>` package. npmmirror's per-file
  // (`/files/`) endpoint is whitelist-only, but package tarballs are
  // unrestricted, so we download the (small) tarball and extract `app.asar`.
  if (gfw.inside) {
    const tarball = `https://registry.npmmirror.com/@yolo/app-${platformFlag}/-/app-${platformFlag}-${version}.tgz`
    try {
      await downloadAsarFromTarball(app, tarball, destination, options)
      await verifyDownload()
      await recordVerified()
      return
    } catch (e) {
      if (isAbort(e) || options?.abortSignal?.aborted) throw e
      errors.push(Object.assign(e as Error, { name: 'UpdateAsarError', url: tarball }))
    }
  }

  // Fall back to the GitHub release asset (gzipped when available).
  try {
    await downloadGzAsar(app, github, destination, options)
    await verifyDownload()
    await recordVerified()
    return
  } catch (e) {
    if (isAbort(e) || options?.abortSignal?.aborted) throw e
    errors.push(Object.assign(e as Error, { name: 'UpdateAsarError', url: github }))
  }

  throw new AggregateError(
    errors.flatMap((e) => (e instanceof AggregateError ? e.errors : e)),
    'Fail to download asar update',
  )
}

/**
 * Download an npm package tarball and extract its `package/app.asar` entry to
 * `destination`. Used for the npmmirror mirror path (see `downloadAsarUpdate`).
 */
async function downloadAsarFromTarball(
  app: ElectronLauncherApp,
  url: string,
  destination: string,
  options?: {
    abortSignal?: AbortSignal
    tracker?: Tracker<DownloadUpdateTrackerEvents>
  } & DownloadBaseOptions,
): Promise<void> {
  const tempTgz = destination + '.tgz'
  await download({
    url,
    destination: tempTgz,
    tracker: onDownloadSingle(options?.tracker, 'download-update.asar', { url }),
    signal: options?.abortSignal,
    ...getDownloadBaseOptions(options),
  })
  try {
    await new Promise<void>((resolve, reject) => {
      const tar = extractTar()
      let found = false
      tar.on('entry', (header, stream, next) => {
        if (!found && (header.name === 'package/app.asar' || header.name.endsWith('/app.asar'))) {
          found = true
          pipeline(stream, createWriteStream(destination)).then(next, reject)
        } else {
          stream.on('end', next)
          stream.on('error', reject)
          stream.resume()
        }
      })
      tar.on('error', reject)
      pipeline(createReadStream(tempTgz), createGunzip(), tar).then(() => {
        if (found) resolve()
        else reject(new AnyError('UpdateAsarError', `No app.asar found in tarball ${url}`))
      }, reject)
    })
  } finally {
    await unlinkAsync(tempTgz).catch(() => {})
  }
}

/**
 * Download a raw asar (or its `.gz` sibling when present) and write it to
 * `destination`. Used for the GitHub release-asset path.
 */
async function downloadGzAsar(
  app: ElectronLauncherApp,
  url: string,
  destination: string,
  options?: {
    abortSignal?: AbortSignal
    tracker?: Tracker<DownloadUpdateTrackerEvents>
  } & DownloadBaseOptions,
): Promise<void> {
  const gzUrl = url + '.gz'
  const gzResponse = await app
    .fetch(gzUrl, { method: 'HEAD', signal: options?.abortSignal })
    .catch(() => null)
  const downloadUrl = gzResponse?.ok ? gzUrl : url

  const tempFile = destination + '.tmp'
  await download({
    url: downloadUrl,
    destination: tempFile,
    tracker: onDownloadSingle(options?.tracker, 'download-update.asar', { url: downloadUrl }),
    signal: options?.abortSignal,
    ...getDownloadBaseOptions(options),
  })

  if (downloadUrl === gzUrl) {
    await pipeline(createReadStream(tempFile), createGunzip(), createWriteStream(destination))
    await unlinkAsync(tempFile)
  } else {
    await renameAsync(tempFile, destination)
  }
}

async function hintUserDownload(): Promise<void> {
  shell.openExternal('https://github.com/yolokosik/Ylauncher/releases/latest')
}

async function downloadAppInstaller(
  launcherApp: ElectronLauncherApp,
  options?: {
    abortSignal?: AbortSignal
    tracker?: Tracker<DownloadUpdateTrackerEvents>
  } & DownloadBaseOptions,
): Promise<void> {
  const destination = join(app.getPath('downloads'), 'yolo.appinstaller')
  const url = 'https://github.com/yolokosik/Ylauncher/releases/latest/download/yolo.appinstaller'

  await download({
    url,
    destination,
    tracker: onDownloadSingle(options?.tracker, 'download-update.appx', { url }),
    signal: options?.abortSignal,
    ...getDownloadBaseOptions(options),
  })

  shell.showItemInFolder(destination)
  await setTimeout(1000)
  await shell.openPath(destination)
  launcherApp.exit()
}

/**
 * Download the full update. This size can be larger as it carry the whole electron thing...
 */
async function downloadFullUpdate(
  app: ElectronLauncherApp,
  appUpdater: AppUpdater,
  options?: {
    tracker?: Tracker<DownloadUpdateTrackerEvents>
    abortSignal?: AbortSignal
  },
): Promise<void> {
  const gfw = await app.registry.get(kGFW)

  if (gfw.inside) {
    // @ts-ignore
    const executor = appUpdater.httpExecutor as any
    if (!(kPatched in executor)) {
      const createRequest = executor.createRequest.bind(executor)
      Object.assign(executor, {
        [kPatched]: true,
        createRequest: (options: any, callback: any) => {
          if (gfw.inside) {
            options.hostname = 'files.0xc.cn'
            options.pathname = `/Soft_Mirrors/github-release/yolokosik/Ylauncher/LatestRelease/${basename(options.pathname)}`
            app.emit('download-cdn', 'electron', basename(options.pathname))
          }
          return createRequest(options, callback)
        },
      })
    }
  }

  const tracker: ProgressTracker = {
    progress: 0,
    total: 0,
    url: '',
  }
  options?.tracker?.({
    phase: 'download-update.full',
    payload: { progress: tracker },
  })

  const signal = new UpdaterSignal(appUpdater)
  signal.progress((info) => {
    tracker.progress = info.transferred
    tracker.total = info.total
    // tracker.speed = info.bytesPerSecond
  })

  const cancellationToken = new CancellationToken()
  options?.abortSignal?.addEventListener('abort', () => {
    cancellationToken.cancel()
  })
  await appUpdater.downloadUpdate(cancellationToken)
}

export class ElectronUpdater implements LauncherAppUpdater {
  private logger: Logger

  constructor(private app: ElectronLauncherApp) {
    this.logger = app.getLogger('ElectronUpdater')
  }

  async #getUpdateFromSelfHost(): Promise<ReleaseInfo> {
    const app = this.app
    this.logger.log('Try get update from GitHub releases (yolokosik/Ylauncher)')
    const { allowPrerelease, locale } = await app.registry.get(kSettings)

    // The GitHub releases API returns a shape that already matches XMCL's
    // self-host protocol (tag_name, body, published_at, assets[]), so the
    // launcher checks the fork's own release channel directly.
    const response = await this.app
      .fetch(`https://api.github.com/repos/yolokosik/Ylauncher/releases?per_page=100`, {
        headers: {
          Accept: 'application/vnd.github+json',
          'Accept-Language': locale,
          'User-Agent': `YLauncher/${app.version}`,
        },
      })
    if (!response.ok) {
      throw new AnyError(
        'UpdateError',
        `Fail to get update from GitHub releases: ${await response.text()}`,
        {},
        { status: response.status },
      )
    }
    const releases = (await response.json()) as Array<{
      tag_name: string
      body: string | null
      published_at: string
      draft: boolean
      prerelease: boolean
      assets: Array<{ browser_download_url: string; name: string }>
    }>
    // Pick the newest non-draft release, honouring the prerelease preference.
    const result = releases.find((r) => !r.draft && (allowPrerelease || !r.prerelease))
    if (!result) {
      throw new Error('No update info found')
    }

    const files = result.assets.map((a) => ({
      url: a.browser_download_url,
      name: a.name,
    })) as Array<{ url: string; name: string }>
    const platformString = getAsarPlatform(app.platform.os, process.arch)
    // Tags may be bare ("1.0.1") or v-prefixed ("v1.0.1"); only strip the prefix
    // when present so the version is parsed correctly either way.
    const tag = result.tag_name
    const version = tag.startsWith('v') ? tag.substring(1) : tag
    const updateInfo: ReleaseInfo = {
      name: tag,
      body: result.body ?? '',
      date: result.published_at,
      files,
      newUpdate: isNewerRelease(app.version, tag),
      operation: ElectronUpdateOperation.Manual,
    }

    let hasAsar = files.some((f) => f.name === `app-${version}-${platformString}.asar`)
    if (hasAsar) {
      try {
        const manifest = await app.fetch(`https://github.com/yolokosik/Ylauncher/releases/download/${encodeURIComponent(tag)}/manifest.json`)
        if (!manifest.ok) throw new Error('Missing release manifest')
        validateUpdateManifest(await manifest.json(), version, process.versions.electron || '')
        await access(dirname(__dirname), constants.W_OK)
      } catch {
        // Never replace code across Electron ABIs or elevate an unsigned local
        // update script. The existing manual path offers the full installer.
        hasAsar = false
      }
    }
    if (this.app.platform.os === 'windows') {
      if (this.app.env === 'appx') {
        updateInfo.operation = ElectronUpdateOperation.Appx
      } else {
        updateInfo.operation = hasAsar
          ? ElectronUpdateOperation.Asar
          : ElectronUpdateOperation.Manual
      }
    } else if (this.app.platform.os === 'osx') {
      updateInfo.operation = hasAsar ? ElectronUpdateOperation.Asar : ElectronUpdateOperation.Manual
    } else {
      updateInfo.operation =
        hasAsar && this.app.env !== 'appimage'
          ? ElectronUpdateOperation.Asar
          : ElectronUpdateOperation.Manual
    }

    this.logger.log(`Got operation=${updateInfo.operation} update from GitHub releases`)

    return updateInfo
  }

  async #getUpdateFromAutoUpdater(): Promise<ReleaseInfo> {
    const autoUpdater = updater.autoUpdater

    this.logger.log(`Check update via ${autoUpdater.getFeedURL()}`)
    const info = await autoUpdater.checkForUpdates()
    if (!info) throw new Error('No update info found')

    const files = info.updateInfo.files.map((f) => ({ name: basename(f.url), url: f.url }))
    const release: ReleaseInfo = {
      name: info.updateInfo.version,
      body: info.updateInfo.releaseNotes as string,
      date: info.updateInfo.releaseDate,
      files,
      newUpdate: isNewerRelease(this.app.version, info.updateInfo.version),
      operation: ElectronUpdateOperation.AutoUpdater,
    }

    return release
  }

  private async quitAndInstallAsar(version: string) {
    await startUpdateSupervisor({
      target: join(dirname(__dirname), 'app.asar'),
      pending: join(this.app.appDataPath, 'pending_update'),
      supervisor: join(dirname(__dirname), 'update-supervisor.cjs'),
      version,
      electron: process.versions.electron || '',
    })
    await this.app.quit()
  }

  async checkUpdateTask(): Promise<ReleaseInfo> {
    if (this.app.platform.os === 'windows' || this.app.platform.os === 'osx') {
      return this.#getUpdateFromSelfHost()
    }
    try {
      return await this.#getUpdateFromAutoUpdater()
    } catch (e) {
      if (isSystemError(e) && e.code === 'ENOENT') {
        return this.#getUpdateFromSelfHost()
      }
      this.logger.warn(e as Error)
      throw e
    }
  }

  async downloadUpdate(updateInfo: ReleaseInfo, options?: DownloadUpdateOptions): Promise<void> {
    const tracker = options?.tracker
    const abortSignal = options?.abortSignal

    if (updateInfo.operation === ElectronUpdateOperation.AutoUpdater) {
      await downloadFullUpdate(this.app, updater.autoUpdater, {
        tracker,
        abortSignal,
      })
    } else if (updateInfo.operation === ElectronUpdateOperation.Asar) {
      const updatePath = join(this.app.appDataPath, 'pending_update')
      await downloadAsarUpdate(this.app, updatePath, updateInfo.name, {
        tracker,
        abortSignal,
      })
    } else if (updateInfo.operation === ElectronUpdateOperation.Appx) {
      await downloadAppInstaller(this.app, { tracker, abortSignal })
    } else {
      tracker?.({
        phase: 'download-update.manual',
        payload: {},
      })
      await hintUserDownload()
    }
  }

  async installUpdateAndQuit(updateInfo: ReleaseInfo): Promise<void> {
    if (HAS_DEV_SERVER) {
      this.logger.log('Currently is development environment. Skip to install update')
      return
    }
    if (updateInfo.operation === ElectronUpdateOperation.Asar) {
      await this.quitAndInstallAsar(updateInfo.name)
    } else {
      updater.autoUpdater.quitAndInstall()
    }
  }
}
