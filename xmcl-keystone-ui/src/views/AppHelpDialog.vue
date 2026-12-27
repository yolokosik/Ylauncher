<template>
  <v-dialog
    v-model="isShown"
    width="600"
    :persistent="false"
    transition="fade-transition"
    content-class="elevation-0"
  >
    <div class="flex w-full max-h-[85vh] flex-col overflow-hidden">
      <!-- Header -->
      <div class="flex items-center px-6 pt-6 pb-4">
        <div class="flex items-center gap-3 flex-grow">
          <div
            class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style="background-color: rgba(var(--v-theme-primary), 0.12)"
          >
            <v-icon size="22" color="primary">help</v-icon>
          </div>
          <div class="text-base font-bold tracking-tight" style="color: rgba(var(--v-theme-on-surface), 0.9);">
            {{ t('helpDialog.title') }}
          </div>
        </div>
        <v-btn
          icon="close"
          variant="text"
          size="small"
          @click="hide"
        />
      </div>

      <!-- Content -->
      <div class="flex-1 min-h-0 overflow-y-auto invisible-scroll px-6 pb-6 flex flex-col gap-4">
        <div
          v-for="(section, index) in sections"
          :key="index"
          class="surface-panel p-4"
        >
          <div class="mb-2 flex items-center gap-2">
            <v-icon size="18" color="primary">{{ section.icon }}</v-icon>
            <span class="text-sm font-semibold opacity-90">{{ section.title }}</span>
          </div>
          <p class="text-xs opacity-70 leading-relaxed whitespace-pre-line">
            {{ section.body }}
          </p>
        </div>

        <div class="surface-panel p-4 flex items-center justify-between gap-3">
          <div class="text-xs opacity-70">
            {{ t('helpDialog.moreHelp') }}
          </div>
          <v-btn
            rounded="pill"
            color="primary"
            variant="flat"
            size="small"
            class="flex-shrink-0"
            @click="switchToFeedback"
          >
            {{ t('feedback.name') }}
            <v-icon end size="14">arrow_forward</v-icon>
          </v-btn>
        </div>
      </div>
    </div>
  </v-dialog>
</template>

<script lang="ts" setup>
import { useDialog } from '../composables/dialog'

const { t } = useI18n()
const { hide, isShown, show } = useDialog('help')
const { show: showFeedback } = useDialog('feedback')

const sections = computed(() => [
  {
    icon: 'rocket_launch',
    title: t('helpDialog.start.title'),
    body: t('helpDialog.start.body'),
  },
  {
    icon: 'extension',
    title: t('helpDialog.mods.title'),
    body: t('helpDialog.mods.body'),
  },
  {
    icon: 'texture',
    title: t('helpDialog.resourcepacks.title'),
    body: t('helpDialog.resourcepacks.body'),
  },
  {
    icon: 'face',
    title: t('helpDialog.skin.title'),
    body: t('helpDialog.skin.body'),
  },
  {
    icon: 'download',
    title: t('helpDialog.updates.title'),
    body: t('helpDialog.updates.body'),
  },
])

function switchToFeedback() {
  hide()
  showFeedback()
}

watch(isShown, (v) => {
  if (v) {
    windowController.focus()
  }
})
</script>
