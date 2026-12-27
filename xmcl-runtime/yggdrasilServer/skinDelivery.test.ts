import { AUTHORITY_DEV } from '@xmcl/runtime-api'
import { mkdtemp, rm, writeFile } from 'fs/promises'
import { createServer, type Server } from 'http'
import type { AddressInfo } from 'net'
import { tmpdir } from 'os'
import { join } from 'path'
import { Readable } from 'stream'
import { pipeline } from 'stream/promises'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LauncherProtocolHandler } from '../app/LauncherProtocolHandler'
import { ImageStorage } from '../infra/image_store'
import { pluginImageStorage } from '../infra/plugins/image_store'
import { persistOfflineTexture } from '../user/offlineTexture'
const services = vi.hoisted(() => ({ peer: Symbol('peer'), UserService: class {} }))
vi.mock('~/peer', () => ({ kPeerFacade: services.peer }))
vi.mock('~/user', () => ({ UserService: services.UserService }))
import { pluginYggdrasilHandler } from './pluginYggdrasilHandler'

// Real 64x64 PNG, not a mocked texture response.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAAmUlEQVR4nO3QQRHAIADAMEAcElGHlyEjjzUKep373G/82NIBWgN0gNYAHaA1QAdoDdABWgN0gNYAHaA1QAdoDdABWgN0gNYAHaA1QAdoDdABWgN0gNYAHaA1QAdoDdABWgN0gNYAHaA1QAdoDdABWgN0gNYAHaA1QAdoDdABWgN0gNYAHaA1QAdoDdABWgN0gNYAHaA1QAdoD8EgAzd/m5kwAAAAAElFTkSuQmCC', 'base64')

describe('offline skin delivery over the real loopback HTTP/protocol pipeline', () => {
  let dir: string
  let server: Server
  let base: string
  let protocol: LauncherProtocolHandler
  let profile: any
  let images: ImageStorage
  let registryGet: ReturnType<typeof vi.fn>
  let delegatedHeaders: Record<string, string> | undefined
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'YLauncher Skin HTTP-'))
    profile = { id: '12345678-1234-1234-1234-123456789abc', name: 'Player', textures: {} }
    protocol = new LauncherProtocolHandler()
    const entries = new Map<unknown, unknown>([[services.UserService, { state: { users: { offline: { authority: AUTHORITY_DEV, profiles: { [profile.id]: profile } } } } }]])
    registryGet = vi.fn(async (key: unknown) => {
      if (key === services.peer) throw new Error('Peer service must not be required for a local skin')
      return entries.get(key)
    })
    server = createServer((req, res) => {
      protocol.handle({ method: req.method, url: new URL(req.url || '/', 'yolo://launcher'), headers: req.headers, body: req }).then(async response => {
        res.writeHead(response.status, response.headers)
        if (response.body instanceof Readable) await pipeline(response.body, res)
        else res.end(response.body)
      }).catch(() => { if (!res.headersSent) res.statusCode = 500; res.end() })
    })
    await new Promise<void>(resolve => server.listen(0, resolve))
    const port = (server.address() as AddressInfo).port
    base = `http://localhost:${port}`
    const app = { appDataPath: dir, serverPort: Promise.resolve(port), protocol, registry: { get: registryGet, register: (key: unknown, value: unknown) => entries.set(key, value) }, getLogger: () => ({ log: vi.fn() }) }
    pluginImageStorage(app as any, {} as any)
    images = entries.get(ImageStorage) as ImageStorage
    // Capture forwarded headers without replacing the real image handler.
    protocol.registerHandler('http', ({ request }) => { delegatedHeaders = request.headers })
    pluginYggdrasilHandler(app as any, {} as any)
  })
  afterEach(async () => {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
    await rm(dir, { recursive: true, force: true })
  })
  async function textures() {
    const response = await fetch(`${base}/yggdrasil/sessionserver/session/minecraft/profile/${profile.id.replaceAll('-', '')}?unsigned=true`)
    expect(response.status).toBe(200)
    const result = await response.json() as any
    return JSON.parse(Buffer.from(result.properties.find((p: any) => p.name === 'textures').value, 'base64').toString()).textures
  }
  it('delivers the applied PNG and slim/cape metadata, even after removal of the library file', async () => {
    const file = join(dir, 'Локальный скин #1.png'); await writeFile(file, png)
    const media = new URL('http://launcher/media'); media.searchParams.set('path', file)
    const owned = await persistOfflineTexture(media.href, images)
    profile.textures = { SKIN: { url: owned, metadata: { model: 'slim' } }, CAPE: { url: owned } }
    await rm(file)
    const result = await textures()
    expect(result.SKIN.metadata.model).toBe('slim')
    expect(result.ELYTRA).toBeUndefined()
    for (const texture of [result.SKIN, result.CAPE]) {
      const url = new URL(texture.url)
      expect(url.pathname).toMatch(/^\/yggdrasil\/textures\/[a-f0-9]{40}$/)
      expect(url.search).toBe('')
      const response = await fetch(url, { headers: { authorization: 'fixture-only', cookie: 'fixture-only' } })
      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toBe('image/png')
      expect(Buffer.from(await response.arrayBuffer())).toEqual(png)
      expect(delegatedHeaders).toEqual({})
    }
    expect(registryGet.mock.calls.some(([key]) => key === services.peer)).toBe(false)
  })
  it('serves saved legacy media references but does not expose an arbitrary href proxy', async () => {
    const file = join(dir, 'legacy.png'); await writeFile(file, png)
    const media = new URL('http://launcher/media'); media.searchParams.set('path', file)
    profile.textures = { SKIN: { url: media.href } }
    // Legacy persisted profiles stay readable through the already registered media protocol.
    const { pluginMediaProtocol } = await import('../app/pluginMediaProtocol')
    pluginMediaProtocol({ protocol, platform: { os: 'linux' }, appDataPath: dir } as any, {} as any)
    const result = await textures()
    const response = await fetch(result.SKIN.url)
    expect(response.status).toBe(200)
    expect(Buffer.from(await response.arrayBuffer())).toEqual(png)
    expect((await fetch(`${base}/yggdrasil/textures?href=${encodeURIComponent(media.href)}`)).status).toBe(404)
    expect((await fetch(`${base}/yggdrasil/textures/${'0'.repeat(40)}`)).status).toBe(404)
  })
  it('omits empty skin entries and changes the cache key when a different image is equipped', async () => {
    profile.textures = { SKIN: { url: '' } }
    expect(await textures()).toEqual({})
    profile.textures.SKIN = { url: await images.addImage(png) }
    const first = (await textures()).SKIN.url
    const changed = Buffer.concat([png, Buffer.from('different-content')])
    profile.textures.SKIN = { url: await images.addImage(changed) }
    expect((await textures()).SKIN.url).not.toBe(first)
  })
})
