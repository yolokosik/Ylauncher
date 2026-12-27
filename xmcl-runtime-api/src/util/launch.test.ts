import { describe, expect, it, vi } from 'vitest'
import { AUTHORITY_DEV, AUTHORITY_MICROSOFT } from './authority'
import { generateLaunchOptionsWithGlobal, type GenerateLaunchOptions } from './launch'

function fixture(authority = AUTHORITY_DEV, texture = '') {
  const user: any = { authority, selectedProfile: 'uuid', profiles: { uuid: { id: 'uuid', name: 'Player', textures: { SKIN: { url: texture } } } } }
  const config: GenerateLaunchOptions = {
    token: 'test', operationId: 'op', javaPath: '/fixture/java', globalEnv: {}, globalVmOptions: [], globalMcOptions: [], globalPrependCommand: '',
    globalAssignMemory: false, globalMinMemory: 1024, globalMaxMemory: 2048, modCount: 0,
    getOrInstallAuthlibInjector: vi.fn(async () => '/fixture/authlib-injector.jar'),
    track: async (_token, fn) => fn(),
  }
  return { user, config, instance: { path: '/fixture/game' } as any }
}
describe('skin-aware authlib launch preparation', () => {
  it('includes the required agent for an offline profile with a selected skin', async () => {
    const { user, config, instance } = fixture(AUTHORITY_DEV, 'http://launcher/image/' + 'a'.repeat(40))
    expect((await generateLaunchOptionsWithGlobal(instance, user, '1.21', config)).yggdrasilAgent).toEqual({ jar: '/fixture/authlib-injector.jar', server: AUTHORITY_DEV })
  })
  it('does not pretend the skin is usable when required agent installation fails', async () => {
    const { user, config, instance } = fixture(AUTHORITY_DEV, 'http://launcher/image/' + 'a'.repeat(40))
    const error = new Error('agent download failed')
    config.getOrInstallAuthlibInjector = vi.fn(async () => { throw error })
    await expect(generateLaunchOptionsWithGlobal(instance, user, '1.21', config)).rejects.toBe(error)
  })
  it('preserves agent-free offline fallback when no textures are selected', async () => {
    const { user, config, instance } = fixture()
    config.getOrInstallAuthlibInjector = vi.fn(async () => { throw new Error('offline') })
    expect((await generateLaunchOptionsWithGlobal(instance, user, '1.21', config)).yggdrasilAgent).toBeUndefined()
  })
  it('does not swallow cancellation or third-party authentication preparation errors', async () => {
    for (const authority of [AUTHORITY_DEV, 'https://auth.example/api/yggdrasil']) {
      const { user, config, instance } = fixture(authority)
      const error = Object.assign(new Error('cancelled'), { name: authority === AUTHORITY_DEV ? 'AbortError' : 'Error' })
      config.getOrInstallAuthlibInjector = vi.fn(async () => { throw error })
      await expect(generateLaunchOptionsWithGlobal(instance, user, '1.21', config)).rejects.toBe(error)
    }
  })
  it('preserves explicit opt-out and never replaces Microsoft authentication', async () => {
    for (const authority of [AUTHORITY_DEV, AUTHORITY_MICROSOFT]) {
      const { user, config, instance } = fixture(authority, 'https://textures.example/skin.png')
      if (authority === AUTHORITY_DEV) config.globalDisableAuthlibInjector = true
      expect((await generateLaunchOptionsWithGlobal(instance, user, '1.21', config)).yggdrasilAgent).toBeUndefined()
      expect(config.getOrInstallAuthlibInjector).not.toHaveBeenCalled()
    }
  })
  it('does not install an agent while generating the dry-run command preview', async () => {
    const { user, config, instance } = fixture(AUTHORITY_DEV, 'http://launcher/image/' + 'a'.repeat(40))
    config.dry = true
    await generateLaunchOptionsWithGlobal(instance, user, '1.21', config)
    expect(config.getOrInstallAuthlibInjector).not.toHaveBeenCalled()
  })
})
