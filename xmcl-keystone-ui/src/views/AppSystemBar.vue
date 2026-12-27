<template>
  <v-system-bar
    v-roving-tabindex
    topbar
    window
    role="toolbar"
    :aria-label="systemBarAriaLabel"
    class="moveable static! flex w-full grow-0 gap-1 p-0 text-[.875rem]! bg-[transparent]! dark:color-[#ffffffb3] pr-0 max-h-[30px]"
    :style="{ 'backdrop-filter': `blur(${blurAppBar}px)` }"
  >
    <span
      class="yolokosik-brand flex items-center gap-1 px-2 select-none non-moveable"
      aria-label="YLauncher"
    >
      <v-icon size="small" color="primary" aria-hidden="true">games</v-icon>
      <span class="yolokosik-title">YLauncher</span>
    </span>
    <slot />

    <div class="flex-grow"/>

    <AppSystemBarBadge
      v-if="gamepadConnected"
      v-shared-tooltip.bottom="() => gamepadLabel"
      icon="sports_esports"
      :text="gamepadLabel"
      :aria-label="gamepadLabel"
      can-hide-text
      class="gamepad-badge"
      @click="openPalette"
    />

    <AppSystemBarBadge
      v-if="!noUser"
      v-shared-tooltip.bottom="() => t('commandPalette.openHint', { shortcut: paletteShortcut })"
      icon="search"
      :text="t('commandPalette.open')"
      :aria-label="t('commandPalette.openHint', { shortcut: paletteShortcut })"
      can-hide-text
      @click="openPalette"
    >
      <template #append>
        <kbd class="palette-hotkey">{{ paletteShortcut }}</kbd>
      </template>
    </AppSystemBarBadge>


    <AppSystemBarBadge
      v-if="!noTask"
      v-shared-tooltip.bottom="() => taskTooltip"
      icon="assignment"
      :can-hide-text="!taskInlineText"
      :text="taskInlineText"
      @click="showTaskDialog()"
    />
    <AppSystemBarBadge
      id="tutor-button"
      icon="quiz"
      :text="t('help')"
      can-hide-text
      @click="onHelpClick"
    />
    <AppSystemBarBadge
      v-if="!noDebug"
      id="feedback-button"
      icon="bug_report"
      :text="t('feedback.name')"
      can-hide-text
      @click="showFeedbackDialog"
    />

    <span
      v-roving-tabindex
      class="flex h-full shrink grow-0 p-0"
      role="group"
      :aria-label="windowControlsAriaLabel"
    >
      <button
        v-if="!hideWindowControl"
        type="button"
        v-ripple
        :aria-label="minimizeAriaLabel"
        class="non-moveable system-btn"
        @click="minimize"
      >
        <v-icon size="small" aria-hidden="true">minimize</v-icon>
      </button>
      <button
        v-if="!hideWindowControl"
        type="button"
        v-ripple
        :aria-label="maximizeAriaLabel"
        class="non-moveable system-btn"
        @click="maximize"
      >
        <v-icon size="small" aria-hidden="true">crop_din</v-icon>
      </button>
      <button
        v-if="!hideWindowControl"
        type="button"
        v-ripple
        :aria-label="closeAriaLabel"
        class="non-moveable system-btn system-btn--close"
        @click="close"
      >
        <v-icon size="small" aria-hidden="true">close</v-icon>
      </button>
    </span>
  </v-system-bar>
</template>
<script lang="ts" setup>
import { useDialog } from '../composables/dialog'
import { useTaskCount } from '../composables/task'
import { useGamepad } from '@/composables/gamepad'

import { injection } from '@/util/inject'
import { useWindowStyle } from '@/composables/windowStyle'
import { kTutorial } from '@/composables/tutorial'
import AppSystemBarBadge from '@/components/AppSystemBarBadge.vue'
import { kTheme } from '@/composables/theme'
import { useCommandPaletteVisible } from '@/composables/commandPalette'
import { kNetworkStatus } from '@/composables/useNetworkStatus'
import { vRovingTabindex } from '@/directives/rovingTabindex'
import { vSharedTooltip } from '@/directives/sharedTooltip'
import { getExpectedSize } from '@/util/size'

import { kSettingsState } from '@/composables/setting'
import { formatShortcutDisplay } from '@/util/shortcut'

const props = defineProps<{
  noUser?: boolean
  noTask?: boolean
  noDebug?: boolean
}>()

const { blurAppBar } = injection(kTheme)
const { state: settingsState } = injection(kSettingsState)
const { maximize, minimize, close, hide } = windowController
const { hideWindowControl } = useWindowStyle()
const { show: showFeedbackDialog } = useDialog('feedback')
const { show: showHelpDialog } = useDialog('help')
const { show: showTaskDialog } = useDialog('task')
const { t } = useI18n()

async function onHelpClick() {
  // If current page provides a guided tour, run it; otherwise open the help dialog.
  try {
    if (tutor && tutor.steps.value.length > 0) {
      await tutor.start()
      return
    }
  } catch {
    // Ignore tutorial failures (e.g. driver.js not available) and fall back
    // to the help dialog so the button always does something.
  }
  showHelpDialog()
}
const { count } = useTaskCount()
// Optional: the standalone multiplayer/app windows don't provide network status.
const networkStatus = inject(kNetworkStatus, undefined)?.status ?? ref(null)
const tutor = inject(kTutorial, undefined)

const taskSpeedText = computed(() => networkStatus.value?.downloadSpeed
  ? `${getExpectedSize(networkStatus.value.downloadSpeed)}/s`
  : '')
const taskCountText = computed(() => count.value === 0
  ? t('task.empty')
  : t('task.nTaskRunning', { count: count.value }))
const taskInlineText = computed(() => {
  if (count.value === 0) return ''
  return taskSpeedText.value || taskCountText.value
})
const taskTooltip = computed(() => {
  if (count.value === 0) return t('task.empty')
  if (taskSpeedText.value) return `${taskCountText.value} · ${taskSpeedText.value}`
  return taskCountText.value
})

const paletteShown = useCommandPaletteVisible()
const { isActive: gamepadActive, connected: gamepadConnected, name: gamepadName, labels: gamepadLabels } = useGamepad()
const paletteShortcut = computed(() => {
  if (gamepadActive.value) {
    // Start / Menu button opens the palette in gamepad mode.
    return gamepadLabels.value.menu
  }
  const custom = settingsState.value?.quickActionShortcut
  return formatShortcutDisplay(custom || '')
})
const gamepadLabel = computed(() => gamepadName.value || t('gamepad.connected'))
const openPalette = () => { paletteShown.value = true }

const systemBarAriaLabel = 'Window'
const minimizeAriaLabel = 'Minimize'
const maximizeAriaLabel = 'Maximize'
const closeAriaLabel = 'Close'
const windowControlsAriaLabel = 'Window controls'
</script>
<style lang="css" scoped>
/* Keep a long controller name from pushing/overflowing the bar. */
.gamepad-badge {
  max-width: 180px;
  overflow: hidden;
}
.gamepad-badge :deep(.whitespace-nowrap) {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.system-btn {
  @apply  h-full top-0 mr-0 flex cursor-pointer select-none items-center justify-center px-3 py-1 after:hidden! w-[40px] min-w-[40px];
  font-size: 16px !important;
  transition: all 0.3s cubic-bezier(0.25, 0.8, 0.5, 1);
  background: transparent;
  border: 0;
  color: inherit;
  appearance: none;
}

.system-btn:hover {
  background: rgba(255, 255, 255, 0.5);
}

.system-btn--close:hover {
  background: rgb(209, 12, 12);
}

.system-btn:focus-visible {
  outline: 2px solid rgba(255, 255, 255, 0.7);
  outline-offset: -2px;
}

.palette-hotkey {
  margin-left: 8px;
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-size: 10px;
  line-height: 1;
  padding: 2px 5px;
  border-radius: 4px;
  background: rgba(125, 125, 125, 0.18);
  border: 1px solid rgba(125, 125, 125, 0.28);
  color: inherit;
  opacity: 0.75;
}

.yolokosik-title {
  font-weight: 700;
  font-size: 0.95rem;
  letter-spacing: 0.02em;
  background: linear-gradient(120deg, #1e90ff 0%, #00bfff 50%, #4facfe 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.yolokosik-brand:hover .yolokosik-title {
  background: linear-gradient(120deg, #4facfe 0%, #00d4ff 50%, #1e90ff 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

@media (max-width: 880px) {
  .palette-hotkey {
    margin-left: 4px;
  }
}
</style>
