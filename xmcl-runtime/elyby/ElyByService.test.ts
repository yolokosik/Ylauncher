import { mkdtemp, readJSON, rm, writeJSON } from 'fs-extra'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('~/app', () => ({
  Inject: () => () => {},
  InjectionKey: Symbol,
  LauncherApp: class {},
  LauncherAppKey: Symbol('app'),
  kGameDataPath: Symbol('gameDataPath'),
}))
vi.mock('~/resource', () => ({ kResourceWorker: Symbol('resourceWorker') }))

const { ElyByService } = await import('./ElyByService')

describe('Ely.by first install and offline metadata', () => {
  let dir: string
  let fetcher: ReturnType<typeof vi.fn>
  let service: InstanceType<typeof ElyByService>
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'ylauncher-elyby-'))
    // Deterministic ZIP fixture containing one tiny JAR entry; no real network.
    const archive = Buffer.from('UEsDBBQAAAAAAAc5U10dgLxVAwAAAAMAAAASAAAAYXV0aGxpYi02LjAuNTQuamFyAQIDUEsBAhQDFAAAAAAABzlTXR2AvFUDAAAAAwAAABIAAAAAAAAAAAAAAIABAAAAAGF1dGhsaWItNi4wLjU0LmphclBLBQYAAAAAAQABAEAAAAAzAAAAAAA=', 'base64')
    fetcher = vi.fn(async (url: string) => {
      if (url.includes('/elyby/authlib')) throw new Error('offline metadata API')
      return new Response(archive)
    })
    const logger = { log: vi.fn(), warn: vi.fn(), error: vi.fn() }
    const app = { appDataPath: dir, fetch: fetcher, getLogger: () => logger, controller: { broadcast: vi.fn() } }
    service = new ElyByService(app as any, (...paths: string[]) => join(dir, ...paths), { checksum: vi.fn() } as any)
  })
  afterEach(async () => { await rm(dir, { recursive: true, force: true }) })
  it('uses bundled metadata and completes first install with no pre-existing record', async () => {
    const [library, exact] = await service.installAuthlib('1.21.2')
    expect(library).toBeDefined()
    expect(exact).toBe(true)
    const saved = await readJSON(join(dir, 'ely-authlib.json'))
    expect(saved['1.21.2']).toMatchObject({ exact: true, version: '6.0.54' })
    expect(saved['1.21.2'].sha1).toMatch(/^[a-f0-9]{40}$/)
  })
  it('does not match Minecraft 1.2 against 1.20 or 1.21', async () => {
    await writeJSON(join(dir, 'ely-authlib.cache.json'), { data: [
      { minecraft: '1.20', id: '1.20-authlib' },
      { minecraft: '1.21', id: '1.21-authlib' },
    ] })
    await expect(service.installAuthlib('1.2.99')).resolves.toEqual([undefined, false])
    expect(fetcher.mock.calls.some(([url]) => url.startsWith('https://ely.by/'))).toBe(false)
  })
})
