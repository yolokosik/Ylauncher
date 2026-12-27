import { AUTHORITY_DEV } from '@xmcl/runtime-api'
import { describe, expect, it, vi } from 'vitest'
const keys = vi.hoisted(() => ({ UserService: class {}, ImageStorage: class {}, storage: Symbol('tokens') }))
vi.mock('./UserService', () => ({ UserService: keys.UserService }))
vi.mock('~/infra', () => ({ ImageStorage: keys.ImageStorage }))
vi.mock('./userTokenStore', () => ({ kUserTokenStorage: keys.storage }))
import { pluginOffineUser } from './pluginOfflineUser'
import { getUUID } from './utils/offlineUser'

it('keeps an equipped offline skin/cape when signing into the same local name again', async () => {
  const id = getUUID('Player')
  const textures = { SKIN: { url: 'http://launcher/image/' + 'a'.repeat(40), metadata: { model: 'slim' } }, CAPE: { url: 'https://texture.example/cape.png' } }
  const profile = { id, name: 'Player', textures }
  let system: any
  const state = { users: { OFFLINE: { profiles: { [id]: profile } } }, userProfile: vi.fn() }
  const userService = { state, getUserState: async () => state, registerAccountSystem: (authority: string, value: unknown) => { expect(authority).toBe(AUTHORITY_DEV); system = value } }
  const storage = { put: vi.fn() }
  const app = { registry: { get: async (key: unknown) => key === keys.UserService ? userService : key === keys.storage ? storage : { addImage: vi.fn() } } }
  await pluginOffineUser(app as any, {} as any)
  const result = await system.login({ username: 'Player' })
  expect(result.profiles[id].textures).toEqual(textures)
  expect(result.selectedProfile).toBe(id)
  expect(storage.put).toHaveBeenCalled()
})
