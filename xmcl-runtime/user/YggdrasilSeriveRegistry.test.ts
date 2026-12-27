import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readJson } from 'fs-extra'
import { DEFAULT_YGGDRASIL_SERVICES, YggdrasilSeriveRegistry } from './YggdrasilSeriveRegistry'
import { loadYggdrasilApiProfile } from './user'

vi.mock('fs-extra', () => ({
  readJson: vi.fn(),
  writeJson: vi.fn(),
}))

vi.mock('~/infra', () => ({
  kFlights: Symbol('kFlights'),
}))

vi.mock('./user', () => ({
  loadYggdrasilApiProfile: vi.fn(),
}))

describe('YggdrasilSeriveRegistry', () => {
  const logger = {
    log: vi.fn(),
    warn: vi.fn(),
  }
  const app = {
    appDataPath: '/mock/app/data',
    fetch: vi.fn(),
    getLogger: vi.fn(() => logger),
    protocol: { registerHandler: vi.fn() },
    registry: { get: vi.fn().mockResolvedValue({}) },
  } as any

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(loadYggdrasilApiProfile).mockImplementation(async (url: string) => ({ url }))
  })

  it('falls back to defaults when persisted service metadata is invalid', async () => {
    vi.mocked(readJson).mockResolvedValue({
      yggdrasilServices: [{
        url: 'https://example.com/api/yggdrasil',
        authlibInjector: { meta: { links: { homepage: 42 } } },
      }],
    })

    const registry = new YggdrasilSeriveRegistry(app)

    await registry.load()

    expect(logger.warn).toHaveBeenCalledWith(
      'Failed to load Yggdrasil services. Falling back to defaults.',
      expect.anything(),
    )
    const urls = registry.getYggdrasilServices().map(a => a.url).sort()
    expect(urls).toEqual([...DEFAULT_YGGDRASIL_SERVICES].sort())
    // The littleskin/ely.by refresh must not duplicate builtin entries.
    expect(new Set(urls).size).toBe(urls.length)
  })

  it('keeps only verified working builtin services', () => {
    expect(DEFAULT_YGGDRASIL_SERVICES).toContain('https://littleskin.cn/api/yggdrasil')
    expect(DEFAULT_YGGDRASIL_SERVICES).toContain('https://authserver.ely.by/api/authlib-injector')
    expect(DEFAULT_YGGDRASIL_SERVICES).toContain('https://skin.mualliance.ltd/api/yggdrasil')
    expect(DEFAULT_YGGDRASIL_SERVICES).toContain('https://skin.prinzeugen.net/api/yggdrasil')
    // Non-existing service must not be offered for login.
    expect(DEFAULT_YGGDRASIL_SERVICES).not.toContain('https://yoloskin.org/api/yggdrasil')
    for (const url of DEFAULT_YGGDRASIL_SERVICES) {
      expect(() => new URL(url)).not.toThrow()
    }
    expect(new Set(DEFAULT_YGGDRASIL_SERVICES).size).toBe(DEFAULT_YGGDRASIL_SERVICES.length)
  })
})