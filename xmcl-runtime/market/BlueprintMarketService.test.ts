import { mkdtemp, readFile, rm } from 'fs-extra'
import { tmpdir } from 'os'
import { join } from 'path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BlueprintMarketService } from './BlueprintMarketService'

// The service class imports the `Inject` parameter decorator and the
// `LauncherAppKey` injection token from `~/app` at runtime. That module pulls
// the whole service DI graph (and its circular ESM evaluation breaks in
// vitest), so replace it with the two bindings the class actually needs.
vi.mock('~/app', () => ({
  Inject: () => () => { },
  LauncherAppKey: Symbol('LauncherApp'),
}))

const logger = { log: vi.fn(), warn: vi.fn(), error: vi.fn() }

/**
 * One MCS v1 `BlueprintSummary` fixture (subset of the fields we consume).
 */
function v1Blueprint(overrides: Record<string, unknown> = {}) {
  return {
    id: '4e8181f3-7a0f-50e6-9707-b86fee163c0f',
    slug: 'bp-1624',
    title: 'Test Schematic',
    description: 'A test blueprint',
    featured: false,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-02T00:00:00Z',
    author: { id: 'a', displayName: 'Author', avatarUrl: 'http://insecure.test/avatar.png' },
    engagement: { viewCount: 1, downloadCount: 42, likeCount: 0, favouriteCount: 0 },
    namespaces: ['create'],
    category: { name: 'Builds', slug: 'builds' },
    currentVersion: {
      id: 'v1',
      number: 2,
      sourceFormat: 'create',
      validationState: null,
      processing: null,
      createdAt: '2024-01-01T00:00:00Z',
    },
    previewUrl: '/api/v1/blueprints/4e8181f3/versions/2/preview',
    ...overrides,
  }
}

function jsonResponse(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
    headers: { get: () => null },
  } as any
}

function binaryResponse(bytes: Uint8Array, headers: Record<string, string>) {
  const buffer = new ArrayBuffer(bytes.length)
  new Uint8Array(buffer).set(bytes)
  return {
    ok: true,
    status: 200,
    arrayBuffer: async () => buffer,
    headers: { get: (name: string) => headers[name.toLowerCase()] ?? null },
  } as any
}

function createService(fetchMock: (url: string, init?: any) => Promise<any>) {
  const app = {
    getLogger: vi.fn(() => logger),
    fetch: vi.fn(fetchMock),
    controller: { broadcast: vi.fn() },
  } as any
  return new BlueprintMarketService(app)
}

describe('BlueprintMarketService (MCS v1)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('maps the v1 blueprint list to market items', async () => {
    const service = createService(async () => jsonResponse({
      items: [v1Blueprint()],
      totalCount: 1,
      totalPages: 5,
    }))

    const result = await service.search({ provider: 'mcschematic', page: 2 })

    const url = (service as any).app.fetch.mock.calls[0][0] as string
    expect(url).toContain('https://www.mcschematic.top/api/v1/blueprints')
    expect(url).toContain('page=3') // one-based
    expect(url).toContain('limit=15')
    expect(url).toContain('sort=latest')

    const item = result.items[0]
    expect(item.id).toBe('4e8181f3-7a0f-50e6-9707-b86fee163c0f')
    expect(item.provider).toBe('mcschematic')
    expect(item.title).toBe('Test Schematic')
    expect(item.author).toBe('Author')
    expect(item.authorAvatar).toBe('https://insecure.test/avatar.png')
    expect(item.icon).toBe('https://www.mcschematic.top/api/v1/blueprints/4e8181f3/versions/2/preview')
    expect(item.pageUrl).toBe('https://www.mcschematic.top/blueprints/4e8181f3-7a0f-50e6-9707-b86fee163c0f/bp-1624')
    expect(item.fileType).toBe('nbt')
    expect(item.versionNumber).toBe(2)
    expect(item.downloadCount).toBe(42)
    expect(item.tags).toEqual(['Builds', 'create'])
    expect(item.installable).toBe(true)
    expect(result.hasMore).toBe(true) // page 3 < totalPages 5
  })

  it('uses the `q` filter and popular sort for keyword searches', async () => {
    const service = createService(async () => jsonResponse({
      items: [v1Blueprint()],
      totalCount: 1,
      totalPages: 1,
    }))

    await service.search({ provider: 'mcschematic', keyword: 'house', page: 0, sort: 'heat' })

    const url = (service as any).app.fetch.mock.calls[0][0] as string
    expect(url).toContain('q=house')
    expect(url).toContain('sort=popular')
    expect(url).toContain('page=1')
    expect(url).not.toContain('sort=latest')
  })

  it('installs a blueprint from the v1 download endpoint', async () => {
    const instancePath = await mkdtemp(join(tmpdir(), 'xmcl-bp-'))
    try {
      const bytes = new Uint8Array([0x1f, 0x8b, 1, 2, 3])
      const service = createService(async () => binaryResponse(bytes, {
        'content-disposition': "attachment; filename*=UTF-8''4e8181f3-7a0f.nbt",
      }))

      const dest = await service.install({
        instancePath,
        item: {
          id: '4e8181f3-7a0f-50e6-9707-b86fee163c0f',
          provider: 'mcschematic',
          title: 'Test Schematic',
          installable: true,
          versionNumber: 2,
          fileType: 'nbt',
        },
      })

      const url = (service as any).app.fetch.mock.calls[0][0] as string
      expect(url).toBe('https://www.mcschematic.top/api/v1/blueprints/4e8181f3-7a0f-50e6-9707-b86fee163c0f/versions/2/download')

      expect(dest).toBe(join(instancePath, 'schematics', 'Test Schematic.nbt'))
      const written = await readFile(dest)
      expect(written[0]).toBe(0x1f)
      expect(written[1]).toBe(0x8b)
    } finally {
      await rm(instancePath, { recursive: true, force: true })
    }
  })

  it('falls back to the market fileType extension when no disposition header', async () => {
    const instancePath = await mkdtemp(join(tmpdir(), 'xmcl-bp-'))
    try {
      const bytes = new Uint8Array([1, 2, 3])
      const service = createService(async () => binaryResponse(bytes, {}))

      const dest = await service.install({
        instancePath,
        item: {
          id: 'abc',
          provider: 'mcschematic',
          title: 'Other',
          installable: true,
          versionNumber: 1,
          fileType: 'litematic',
        },
      })

      expect(dest.endsWith('Other.litematic')).toBe(true)
    } finally {
      await rm(instancePath, { recursive: true, force: true })
    }
  })

  it('rejects installing browse-only providers', async () => {
    const service = createService(async () => jsonResponse({ items: [] }))
    await expect(service.install({
      instancePath: '/inst',
      item: { id: '1', provider: 'cms', title: 'CMS', installable: false },
    })).rejects.toThrow('does not support direct install')
  })
})
