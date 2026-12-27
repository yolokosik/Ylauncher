<template>
  <v-dialog
    v-model="isShown"
    :width="520"
    :persistent="true"
    transition="fade-transition"
  >
    <v-card class="relative select-none">
      <v-btn
        v-shared-tooltip="() => t('unauthenticatedWarning.cancel')"
        icon="close"
        variant="text"
        density="comfortable"
        size="small"
        class="absolute right-3 top-3 z-1"
        @click="onCancel"
      />
      <div class="flex flex-col items-center px-8 pb-4 pt-10 text-center">
        <v-avatar
          color="warning"
          variant="tonal"
          size="72"
          rounded="xl"
          class="mb-6"
        >
          <v-icon size="36" color="warning">
            warning
          </v-icon>
        </v-avatar>
        <h3 class="mb-3 text-xl font-bold">
          {{ t('unauthenticatedWarning.title') }}
        </h3>
        <p class="max-w-prose text-sm opacity-70 leading-relaxed">
          {{ t('unauthenticatedWarning.description') }}
        </p>
      </div>

      <v-divider class="opacity-50" />

      <v-card-actions class="px-6 pb-6 pt-4">
        <v-btn
          v-shared-tooltip="() => 'Telegram @yolokoss'"
          icon
          variant="text"
          @click="openTelegram"
        >
          <v-icon>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
              <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
            </svg>
          </v-icon>
        </v-btn>
        <v-spacer />
        <v-btn
          variant="text"
          rounded="pill"
          @click="onLogin"
        >
          {{ t('unauthenticatedWarning.login') }}
        </v-btn>
        <v-btn
          color="warning"
          variant="flat"
          rounded="pill"
          @click="onPlay"
        >
          {{ t('unauthenticatedWarning.playAnyway') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
export const AppUnauthenticatedWarningDialogKey = 'unauthenticated-warning'

export interface UnauthenticatedWarningParameter {
  /**
   * Invoked when the user picks "Play Anyway". The launch flow proceeds.
   */
  onPlay?: () => void
  /**
   * Invoked when the user cancels. The launch flow is aborted.
   */
  onCancel?: () => void
}
</script>

<script lang="ts" setup>
import { useDialog } from '@/composables/dialog'
import { kLaunchButton } from '@/composables/launchButton'
import { kUserContext } from '@/composables/user'
import { useUserMenuControl } from '@/composables/userMenu'
import { vSharedTooltip } from '@/directives/sharedTooltip'
import { injection } from '@/util/inject'

const { t } = useI18n()
const { isShown, hide, show, parameter } = useDialog<UnauthenticatedWarningParameter>(
  AppUnauthenticatedWarningDialogKey,
)
const userMenu = useUserMenuControl()
const { users } = injection(kUserContext)
const { usePreclickListener } = injection(kLaunchButton)

// Intercept the launch flow when no account is signed in. Rejecting from the
// preclick listener cancels the launch chain (the launch button swallows the
// rejection); resolving lets it continue (used when the user picks "Play
// Anyway").
usePreclickListener(() => {
  if (users.value.length > 0) return
  return new Promise<void>((resolve, reject) => {
    show({
      onPlay: resolve,
      onCancel: () => reject(new Error('UnauthenticatedLaunchCancelled')),
    })
  })
})

const onPlay = () => {
  parameter.value?.onPlay?.()
  hide()
}

const onCancel = () => {
  parameter.value?.onCancel?.()
  hide()
}

const onLogin = () => {
  parameter.value?.onCancel?.()
  hide()
  userMenu.show('login')
}

const openTelegram = () => window.open('https://t.me/yolokoss', 'browser')
</script>
