import { createGlobalState, useLocalStorage } from '@vueuse/core'
import { computed, ref } from 'vue'

// Since 1.0.8 the new YLauncher interface is the only interface.
// The old toggle key is removed so a previously saved "off" value cannot bring the legacy shell back.
const LEGACY_DESIGN_PREVIEW_KEY = 'ylauncher-design-preview-v1'
const LEGACY_NEW_YEAR_KEY = 'ylauncher-new-year'
const THEME_PRESET_KEY = 'ylauncher-theme-preset'
const SNOWFALL_KEY = 'ylauncher-snowfall'

export type DesignThemePreset = 'new-year' | 'classic' | 'emerald' | 'midnight'

export const DESIGN_THEME_PRESETS: readonly DesignThemePreset[] = [
  'new-year',
  'classic',
  'emerald',
  'midnight',
] as const

function resolveInitialPreset(): DesignThemePreset {
  try {
    const savedPreset = globalThis.localStorage?.getItem(THEME_PRESET_KEY)
    if (savedPreset && DESIGN_THEME_PRESETS.includes(savedPreset as DesignThemePreset)) {
      return savedPreset as DesignThemePreset
    }
    const legacyNewYear = globalThis.localStorage?.getItem(LEGACY_NEW_YEAR_KEY)
    if (legacyNewYear === 'false') {
      return 'classic'
    }
  } catch {
    // Storage can be unavailable in tests or restricted contexts.
  }
  return 'new-year'
}

export const useDesignPreview = createGlobalState(() => {
  try {
    globalThis.localStorage?.removeItem(LEGACY_DESIGN_PREVIEW_KEY)
  } catch {
    // Storage can be unavailable in tests or restricted contexts; the interface stays enabled anyway.
  }
  const enabled = computed(() => true)
  const dashboard = ref(false)
  const themePreset = useLocalStorage<DesignThemePreset>(THEME_PRESET_KEY, resolveInitialPreset(), {
    writeDefaults: false,
  })
  const snowfall = useLocalStorage<boolean>(SNOWFALL_KEY, true, { writeDefaults: false })
  const newYear = computed<boolean>({
    get: () => themePreset.value === 'new-year',
    set: (value) => {
      themePreset.value = value ? 'new-year' : 'classic'
      try {
        globalThis.localStorage?.setItem(LEGACY_NEW_YEAR_KEY, String(value))
      } catch {
        // Ignore storage write errors in restricted contexts.
      }
    },
  })
  return { enabled, dashboard, themePreset, newYear, snowfall }
})
