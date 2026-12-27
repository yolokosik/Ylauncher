import { AUTHORITY_DEV } from '@xmcl/runtime-api'

export interface OfflineSkinStatusInput {
  authority?: string
  skinUrl?: string
  capeUrl?: string
  instanceDisableAuthlibInjector?: boolean
  globalDisableAuthlibInjector?: boolean
}

export interface OfflineSkinStatus {
  isOffline: boolean
  hasTexture: boolean
  authlibEnabled: boolean
  ready: boolean
  level: 'ready' | 'warning' | 'info'
}

export function evaluateOfflineSkinStatus(input: OfflineSkinStatusInput): OfflineSkinStatus {
  const isOffline = input.authority === AUTHORITY_DEV
  const hasTexture = Boolean(input.skinUrl?.trim() || input.capeUrl?.trim())
  const disabled = input.instanceDisableAuthlibInjector ?? input.globalDisableAuthlibInjector ?? false
  const authlibEnabled = !disabled
  const ready = isOffline && hasTexture && authlibEnabled
  const level: OfflineSkinStatus['level'] = !authlibEnabled
    ? 'warning'
    : hasTexture
      ? 'ready'
      : 'info'

  return {
    isOffline,
    hasTexture,
    authlibEnabled,
    ready,
    level,
  }
}
