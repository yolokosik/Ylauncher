import { AUTHORITY_DEV } from '@xmcl/runtime-api'
import { Readable } from 'stream'
import { describe, expect, it, vi } from 'vitest'
const services = vi.hoisted(() => ({ peer: Symbol('peer'), UserService: class {} }))
vi.mock('~/peer', () => ({ kPeerFacade: services.peer }))
vi.mock('~/user', () => ({ UserService: services.UserService }))
import { pluginYggdrasilHandler } from './pluginYggdrasilHandler'

function setup() {
  const profiles = [
    { id: '12345678-1234-1234-1234-123456789abc', name: 'Player', textures: {} },
    { id: '22345678-1234-1234-1234-123456789abc', name: 'Other', textures: {} },
  ]
  const get = vi.fn(async (key: unknown) => {
    if (key === services.peer) throw new Error('Local lookup must not depend on peer service')
    return { state: { users: Object.fromEntries(profiles.map((p, i) => [i, { authority: AUTHORITY_DEV, profiles: { [p.id]: p } }])) } }
  })
  const registerHandler = vi.fn()
  pluginYggdrasilHandler({ getLogger: () => ({ log: vi.fn() }), serverPort: Promise.resolve(12345), registry: { get }, protocol: { registerHandler } } as any, {} as any)
  const handler = registerHandler.mock.calls[0][1]
  const request = async (body: unknown, method = 'POST', path = '/api/profiles/minecraft') => {
    const response: any = { headers: {} }
    await handler({ request: { method, body, headers: {}, url: new URL(`yolo://launcher/yggdrasil${path}`) }, response, handle: vi.fn() })
    return response
  }
  return { request, get }
}

describe('offline name resolution required by authlib-injector', () => {
  it('resolves streamed names case-insensitively across offline accounts, deduplicates and omits unknown names', async () => {
    const { request, get } = setup()
    const response = await request(Readable.from(['["player",', '"PLAYER","other","missing"]']))
    expect(response.status).toBe(200)
    expect(response.headers['content-type']).toBe('application/json')
    expect(JSON.parse(response.body)).toEqual([
      { id: '12345678123412341234123456789abc', name: 'Player' },
      { id: '22345678123412341234123456789abc', name: 'Other' },
    ])
    expect(get.mock.calls.every(([key]) => key !== services.peer)).toBe(true)
  })
  it('accepts buffers and empty/unknown arrays without fabricating profiles', async () => {
    const { request } = setup()
    for (const body of ['[]', '["unknown"]']) expect(JSON.parse((await request(Buffer.from(body))).body)).toEqual([])
  })
  it.each(['bad-json', '{}', '[1]', '[""]', JSON.stringify(['a'.repeat(65)]), JSON.stringify(Array(101).fill('Player'))])('rejects invalid input: %s', async body => {
    expect((await setup().request(body)).status).toBe(400)
  })
  it('rejects a streamed oversized body while draining it', async () => {
    const body = Readable.from([Buffer.alloc(9000), Buffer.alloc(9000)])
    expect((await setup().request(body)).status).toBe(413)
    expect(body.readableEnded).toBe(true)
  })
  it('rejects unsupported methods', async () => {
    const response = await setup().request('[]', 'GET')
    expect(response.status).toBe(405)
    expect(response.headers.allow).toBe('POST')
  })
  it('resolves lower-case profile names from the second offline account without peer initialization', async () => {
    const response = await setup().request(undefined, 'GET', '/sessionserver/session/minecraft/profile/other')
    expect(response.status).toBe(200)
    expect(JSON.parse(response.body)).toMatchObject({ id: '22345678123412341234123456789abc', name: 'Other' })
  })
})
