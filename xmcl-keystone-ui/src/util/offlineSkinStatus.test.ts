import { describe, expect, it } from 'vitest'
import { AUTHORITY_DEV, AUTHORITY_MICROSOFT } from '@xmcl/runtime-api'
import { evaluateOfflineSkinStatus } from './offlineSkinStatus'

describe('evaluateOfflineSkinStatus', () => {
  it('marks Microsoft profiles as non-offline', () => {
    const res = evaluateOfflineSkinStatus({
      authority: AUTHORITY_MICROSOFT,
      skinUrl: 'https://textures.minecraft.net/skin',
    })
    expect(res.isOffline).toBe(false)
    expect(res.ready).toBe(false)
  })

  it('reports ready when offline profile has skin and authlib-injector is enabled', () => {
    const res = evaluateOfflineSkinStatus({
      authority: AUTHORITY_DEV,
      skinUrl: 'http://launcher/image/abc',
      globalDisableAuthlibInjector: false,
    })
    expect(res).toEqual({
      isOffline: true,
      hasTexture: true,
      authlibEnabled: true,
      ready: true,
      level: 'ready',
    })
  })

  it('warns when authlib-injector is disabled globally or per-instance', () => {
    const globalOff = evaluateOfflineSkinStatus({
      authority: AUTHORITY_DEV,
      skinUrl: 'http://launcher/image/abc',
      globalDisableAuthlibInjector: true,
    })
    expect(globalOff.authlibEnabled).toBe(false)
    expect(globalOff.level).toBe('warning')

    const instanceOverrideOn = evaluateOfflineSkinStatus({
      authority: AUTHORITY_DEV,
      skinUrl: 'http://launcher/image/abc',
      instanceDisableAuthlibInjector: false,
      globalDisableAuthlibInjector: true,
    })
    expect(instanceOverrideOn.authlibEnabled).toBe(true)
    expect(instanceOverrideOn.ready).toBe(true)
  })

  it('reports info when no custom skin is set yet', () => {
    const res = evaluateOfflineSkinStatus({
      authority: AUTHORITY_DEV,
      skinUrl: '',
      globalDisableAuthlibInjector: false,
    })
    expect(res.hasTexture).toBe(false)
    expect(res.level).toBe('info')
  })
})
