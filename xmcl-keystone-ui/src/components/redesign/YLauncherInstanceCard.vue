<template>
  <article
    v-context-menu="getMenuItems"
    class="yl-instance-card"
    :class="{
      'is-selected': selected,
      'is-running': running,
      'is-launching': launching,
    }"
    data-testid="design-instance-card"
  >
    <button
      class="yl-instance-open"
      type="button"
      :aria-label="`${c.open}: ${displayName}`"
      @click="$emit('select', instance.path)"
      @dblclick.stop="launchInstance"
    >
      <span class="yl-instance-art" aria-hidden="true">
        <img :src="getInstanceIcon(instance, undefined)" alt="" loading="lazy">
        <span v-if="launching" class="yl-instance-status is-launching">
          <v-progress-circular indeterminate :size="18" :width="2" color="white" />
        </span>
        <span v-else-if="running" class="yl-instance-status is-running">
          <v-icon :size="12" color="white">play_arrow</v-icon>
        </span>
      </span>
      <span class="yl-instance-info">
        <span class="yl-instance-title-row">
          <strong :title="displayName">{{ displayName }}</strong>
          <v-icon
            v-if="pinned"
            :size="14"
            class="yl-instance-pin"
            :title="t('ylauncher.library.pinned')"
            aria-hidden="true"
          >push_pin</v-icon>
        </span>
        <small class="yl-instance-runtime">
          {{ runtimeLabel }}<span v-if="loaderSummary"> · {{ loaderSummary }}</span>
        </small>
        <small v-if="statusLine" class="yl-instance-meta" :class="{ 'is-live': running || launching }">
          {{ statusLine }}
        </small>
      </span>
    </button>
    <button
      type="button"
      class="yl-instance-menu-btn"
      data-testid="design-instance-actions"
      :title="t('ylauncher.library.actions')"
      :aria-label="`${t('ylauncher.library.actions')}: ${displayName}`"
      @click.stop="openActionsMenu"
    >
      <v-icon :size="18" aria-hidden="true">more_vert</v-icon>
    </button>
  </article>
</template>
<script setup lang="ts">
import type { Instance } from '@xmcl/instance'
import { useContextMenu, type ContextMenuItem } from '@/composables/contextMenu'
import { useDateString } from '@/composables/date'
import { kInstance } from '@/composables/instance'
import { useInstanceContextMenuFunc } from '@/composables/instanceContextMenu'
import { kInstanceLaunchCoordinator } from '@/composables/instanceLaunchCoordinator'
import { kLaunchButton } from '@/composables/launchButton'
import { vContextMenu } from '@/directives/contextMenu'
import { getInstanceIcon } from '@/util/favicon'
import { injection } from '@/util/inject'
import { formatInstanceLoaderSummary } from './instances'
import { useDesignCopy } from './useDesignCopy'

const props = defineProps<{
  instance: Instance
  selected?: boolean
  pinned?: boolean
  showDate?: boolean
}>()
defineEmits<{ select: [path: string] }>()

const { t } = useI18n()
const c = useDesignCopy()
const { getDateString } = useDateString()
const { select } = injection(kInstance)
const { isLaunching, isRunning, launch } = injection(kInstanceLaunchCoordinator)
const { onClick: onLaunchClick } = injection(kLaunchButton)
const getBaseMenuItems = useInstanceContextMenuFunc()
const { open: openContextMenu } = useContextMenu()

const displayName = computed(() => props.instance.name || `Minecraft ${props.instance.runtime.minecraft}`)
const runtimeLabel = computed(() => props.instance.edition === 'bedrock'
  ? 'Bedrock'
  : (props.instance.runtime.minecraft || 'Minecraft'))
const loaderSummary = computed(() => {
  if (props.instance.edition === 'bedrock') return ''
  return formatInstanceLoaderSummary(props.instance)
})
const launching = computed(() => isLaunching(props.instance.path))
const running = computed(() => isRunning(props.instance.path))

const statusLine = computed(() => {
  if (launching.value) return t('ylauncher.library.launching')
  if (running.value) return t('ylauncher.library.running')
  if (!props.showDate) return ''
  const timestamp = props.instance.lastPlayedDate || props.instance.lastAccessDate
  if (!timestamp) return ''
  return getDateString(timestamp)
})

function launchInstance() {
  void launch(props.instance.path, async () => {
    select(props.instance.path)
    await nextTick()
    await onLaunchClick()
  }).catch(console.error)
}

function getMenuItems(): ContextMenuItem[] {
  const launchItem: ContextMenuItem = {
    text: t('ylauncher.library.launch'),
    icon: 'play_arrow',
    section: 'launch',
    onClick: launchInstance,
  }
  return [launchItem, ...getBaseMenuItems(props.instance)]
}

function openActionsMenu(event: MouseEvent) {
  const target = event.currentTarget as HTMLElement | null
  const rect = target?.getBoundingClientRect()
  const x = rect ? rect.right : event.clientX
  const y = rect ? rect.bottom + 4 : event.clientY
  openContextMenu(x, y, getMenuItems())
}
</script>
