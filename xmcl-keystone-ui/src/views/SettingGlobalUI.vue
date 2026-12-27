<template>
  <div>
    <SettingCard
      class="mb-4"
      :title="t('ylauncher.themes.title')"
      :subtitle="t('ylauncher.themes.description')"
      icon="palette"
    >
      <div class="yl-preset-grid px-4 pb-3" role="radiogroup" :aria-label="t('ylauncher.themes.title')">
        <button
          v-for="preset in presets"
          :key="preset.id"
          type="button"
          role="radio"
          :aria-checked="themePreset === preset.id"
          :data-testid="preset.testId"
          class="yl-preset-card"
          :class="{ 'is-selected': themePreset === preset.id }"
          @click="themePreset = preset.id"
        >
          <span class="yl-preset-swatch" :class="preset.swatchClass" aria-hidden="true" />
          <span class="yl-preset-copy">
            <strong>{{ preset.title }}</strong>
            <small>{{ preset.description }}</small>
          </span>
          <v-icon
            v-if="themePreset === preset.id"
            size="18"
            color="primary"
            class="yl-preset-check"
            aria-hidden="true"
          >
            check_circle
          </v-icon>
        </button>
      </div>

      <template v-if="newYear">
        <v-divider class="my-2" />
        <SettingItem :title="t('newYear.snowfall')" :description="t('newYear.snowfallHint')">
          <template #action>
            <v-switch
              v-model="snowfall"
              data-testid="new-year-snowfall"
              :aria-label="t('newYear.snowfall')"
              color="primary"
              hide-details
              density="compact"
            />
          </template>
        </SettingItem>
      </template>
    </SettingCard>

    <SettingCard class="mb-4" :title="t('setting.themeSettings')" icon="style">
      <AppearanceItems :theme="currentTheme" @save="onSave" />

      <!-- Theme Store Management (always shown) -->
      <v-divider class="my-4" />
      <SettingItem
        :title="t('setting.themeStore.name')"
        :description="t('setting.themeStore.description')"
      >
        <template #action>
          <v-btn variant="outlined" @click="showSaveDialog = true">
            <v-icon start size="small">save</v-icon>
            {{ t('setting.themeStore.saveToStore') }}
          </v-btn>
        </template>
      </SettingItem>

      <!-- Stored Themes List -->
      <div v-if="storedThemes.length > 0" class="px-4 pb-2">
        <div class="text-caption grey--text mb-2">{{ t('setting.themeStore.savedThemes') }}</div>
        <div class="flex flex-wrap gap-2">
          <v-chip
            v-for="theme in storedThemes"
            :key="theme.name"
            closable
            density="compact"
            variant="outlined"
            @click="onLoadTheme(theme.name)"
            @click:close="onDeleteTheme(theme.name)"
          >
            <template #prepend>
              <v-icon size="small">palette</v-icon>
            </template>
            {{ theme.name }}
          </v-chip>
        </div>
      </div>
      <div v-else class="px-4 pb-2 text-caption grey--text">
        {{ t('setting.themeStore.noSavedThemes') }}
      </div>

      <!-- Save Theme Dialog -->
      <v-dialog v-model="showSaveDialog" max-width="400">
        <v-card :title="t('setting.themeStore.saveDialogTitle')">
          <v-card-text>
            <v-text-field
              v-model="newThemeName"
              :label="t('setting.themeStore.themeName')"
              :hint="t('setting.themeStore.themeNameHint')"
              persistent-hint
              autofocus
              @keydown.enter="onSaveToStore"
            />
          </v-card-text>
          <v-card-actions>
            <v-spacer />
            <v-btn @click="showSaveDialog = false" variant="text">{{ t('shared.cancel') }}</v-btn>
            <v-btn
              color="primary"
              :disabled="!newThemeName.trim()"
              @click="onSaveToStore"
              variant="text"
            >
              {{ t('modified.save') }}
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>

      <!-- Load Theme Confirmation Dialog -->
      <v-dialog v-model="showLoadConfirmDialog" max-width="400">
        <v-card
          :title="t('setting.themeStore.loadConfirmTitle')"
          :text="t('setting.themeStore.loadConfirmMessage')"
        >
          <v-card-actions>
            <v-spacer />
            <v-btn @click="showLoadConfirmDialog = false" variant="text">{{
              t('shared.cancel')
            }}</v-btn>
            <v-btn color="warning" @click="confirmLoadTheme" variant="text">
              {{ t('setting.themeStore.loadTheme') }}
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>

      <template v-if="env && env.os === 'linux'">
        <v-divider class="my-4" />
        <SettingItemCheckbox
          v-model="linuxTitlebar"
          :title="t('setting.linuxTitlebar')"
          :description="t('setting.linuxTitlebarDescription')"
        />
      </template>
    </SettingCard>
  </div>
</template>

<script setup lang="ts">
import SettingCard from '@/components/SettingCard.vue'
import AppearanceItems from '@/components/AppearanceItems.vue'
import SettingItem from '@/components/SettingItem.vue'
import SettingItemCheckbox from '@/components/SettingItemCheckbox.vue'
import { kEnvironment } from '@/composables/environment'
import { useDesignPreview, type DesignThemePreset } from '@/composables/designPreview'
import { kSettingsState } from '@/composables/setting'
import { kTheme } from '@/composables/theme'
import { injection } from '@/util/inject'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const { themePreset, newYear, snowfall } = useDesignPreview()

const presets = computed<Array<{
  id: DesignThemePreset
  title: string
  description: string
  swatchClass: string
  testId: string
}>>(() => [
  {
    id: 'new-year',
    title: t('ylauncher.themes.newYear'),
    description: t('ylauncher.themes.newYearDesc'),
    swatchClass: 'yl-new-year-swatch',
    testId: 'new-year-theme',
  },
  {
    id: 'classic',
    title: t('ylauncher.themes.classic'),
    description: t('ylauncher.themes.classicDesc'),
    swatchClass: 'yl-preset-swatch--classic',
    testId: 'theme-preset-classic',
  },
  {
    id: 'emerald',
    title: t('ylauncher.themes.emerald'),
    description: t('ylauncher.themes.emeraldDesc'),
    swatchClass: 'yl-preset-swatch--emerald',
    testId: 'theme-preset-emerald',
  },
  {
    id: 'midnight',
    title: t('ylauncher.themes.midnight'),
    description: t('ylauncher.themes.midnightDesc'),
    swatchClass: 'yl-preset-swatch--midnight',
    testId: 'theme-preset-midnight',
  },
])

const env = injection(kEnvironment)
const {
  currentTheme,
  saveCurrentTheme,
  storedThemes,
  saveToStore,
  loadFromStore,
  deleteFromStore,
} = injection(kTheme)
const { state } = injection(kSettingsState)

const linuxTitlebar = computed({
  get: () => state.value?.linuxTitlebar ?? false,
  set: (v) => state.value?.linuxTitlebarSet(v),
})

function onSave() {
  saveCurrentTheme()
}

// --- Theme Store Management ---
const showSaveDialog = ref(false)
const showLoadConfirmDialog = ref(false)
const newThemeName = ref('')
const pendingLoadThemeName = ref('')

async function onSaveToStore() {
  const name = newThemeName.value.trim()
  if (!name) return
  newThemeName.value = ''
  showSaveDialog.value = false
  await saveToStore(name)
}

function onLoadTheme(name: string) {
  pendingLoadThemeName.value = name
  showLoadConfirmDialog.value = true
}

async function confirmLoadTheme() {
  await loadFromStore(pendingLoadThemeName.value)
  showLoadConfirmDialog.value = false
  pendingLoadThemeName.value = ''
}

async function onDeleteTheme(name: string) {
  await deleteFromStore(name)
}
</script>

<style scoped>
.yl-preset-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
}

.yl-preset-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--yl-border, rgba(125, 125, 125, 0.25));
  background: var(--yl-surface, transparent);
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.yl-preset-card:hover {
  background: var(--yl-surface-hover, rgba(125, 125, 125, 0.08));
  border-color: var(--yl-accent, rgb(var(--v-theme-primary)));
}

.yl-preset-card.is-selected {
  border-color: var(--yl-accent, rgb(var(--v-theme-primary)));
  background: var(--yl-accent-soft, rgba(var(--v-theme-primary), 0.12));
}

.yl-preset-swatch {
  display: block;
  flex-shrink: 0;
  width: 52px;
  height: 38px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.16);
}

.yl-preset-swatch--classic {
  background: linear-gradient(135deg, #162238 0%, #2163c7 58%, #8cb7ff 100%);
}

.yl-preset-swatch--emerald {
  background: linear-gradient(135deg, #0d221c 0%, #1d6f54 58%, #6ed7b2 100%);
}

.yl-preset-swatch--midnight {
  background: linear-gradient(135deg, #121028 0%, #5548c8 58%, #b3a4ff 100%);
}

.yl-preset-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.yl-preset-copy strong {
  font-size: 13px;
  font-weight: 650;
  line-height: 1.3;
}

.yl-preset-copy small {
  font-size: 12px;
  opacity: 0.72;
  line-height: 1.35;
  margin-top: 2px;
}

.yl-preset-check {
  flex-shrink: 0;
}
</style>
