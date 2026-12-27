<template>
  <div
    v-if="status.isOffline"
    class="offline-skin-status border-t px-3 py-2.5"
    :class="`is-${status.level}`"
    data-testid="offline-skin-status"
  >
    <div class="flex items-center justify-between gap-2 mb-1.5">
      <div class="flex items-center gap-1.5 min-w-0">
        <v-icon :size="15" :color="statusIconColor" aria-hidden="true">{{ statusIcon }}</v-icon>
        <span class="text-[11px] font-semibold truncate">{{ t('ylauncher.offlineSkin.title') }}</span>
      </div>
      <span class="offline-skin-badge" :class="`is-${status.level}`">
        {{ status.level === 'warning' ? t('ylauncher.offlineSkin.warning') : status.level === 'ready' ? t('ylauncher.offlineSkin.ready') : t('ylauncher.offlineSkin.noSkinBadge') }}
      </span>
    </div>

    <ul class="offline-skin-checks">
      <li>
        <v-icon :size="13" :color="status.hasTexture ? 'success' : undefined" aria-hidden="true">
          {{ status.hasTexture ? 'check_circle' : 'radio_button_unchecked' }}
        </v-icon>
        <span>{{ status.hasTexture ? t('ylauncher.offlineSkin.skinApplied') : t('ylauncher.offlineSkin.skinNotSet') }}</span>
      </li>
      <li>
        <v-icon :size="13" :color="status.authlibEnabled ? 'success' : 'warning'" aria-hidden="true">
          {{ status.authlibEnabled ? 'check_circle' : 'warning' }}
        </v-icon>
        <span>{{ status.authlibEnabled ? t('ylauncher.offlineSkin.agentEnabled') : t('ylauncher.offlineSkin.agentDisabled') }}</span>
      </li>
    </ul>

    <p v-if="!status.authlibEnabled" class="offline-skin-hint is-warning">
      {{ t('ylauncher.offlineSkin.agentDisabledHint') }}
    </p>
    <p v-else class="offline-skin-hint">
      {{ t('ylauncher.offlineSkin.hintBackground') }}
    </p>

    <v-btn
      v-if="!status.authlibEnabled"
      size="x-small"
      variant="tonal"
      color="warning"
      class="mt-2"
      to="/base-setting"
      block
    >
      <v-icon start size="14">tune</v-icon>
      {{ t('ylauncher.offlineSkin.openInstanceSettings') }}
    </v-btn>
  </div>
</template>

<script setup lang="ts">
import { kInstance } from '@/composables/instance'
import { kSettingsState } from '@/composables/setting'
import { kUserContext } from '@/composables/user'
import { injection } from '@/util/inject'
import { evaluateOfflineSkinStatus } from '@/util/offlineSkinStatus'

const { t } = useI18n()
const { userProfile, gameProfile } = injection(kUserContext)
const { instance } = injection(kInstance)
const { state } = injection(kSettingsState)

const status = computed(() => evaluateOfflineSkinStatus({
  authority: userProfile.value?.authority,
  skinUrl: gameProfile.value?.textures?.SKIN?.url,
  capeUrl: gameProfile.value?.textures?.CAPE?.url,
  instanceDisableAuthlibInjector: instance.value?.disableAuthlibInjector,
  globalDisableAuthlibInjector: state.value?.globalDisableAuthlibInjector,
}))

const statusIcon = computed(() => {
  if (status.value.level === 'warning') return 'warning'
  if (status.value.level === 'ready') return 'verified'
  return 'info'
})

const statusIconColor = computed(() => {
  if (status.value.level === 'warning') return 'warning'
  if (status.value.level === 'ready') return 'success'
  return 'primary'
})
</script>

<style scoped>
.offline-skin-status {
  border-color: rgba(var(--v-theme-on-surface), 0.08);
  background: rgba(var(--v-theme-on-surface), 0.02);
}

.offline-skin-status.is-warning {
  background: rgba(245, 158, 11, 0.08);
}

.offline-skin-badge {
  font-size: 10px;
  font-weight: 650;
  padding: 2px 6px;
  border-radius: 999px;
  flex-shrink: 0;
}

.offline-skin-badge.is-ready {
  background: rgba(46, 169, 108, 0.16);
  color: #38b778;
}

.offline-skin-badge.is-warning {
  background: rgba(245, 158, 11, 0.18);
  color: #f59e0b;
}

.offline-skin-badge.is-info {
  background: rgba(var(--v-theme-primary), 0.14);
  color: rgb(var(--v-theme-primary));
}

.offline-skin-checks {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.offline-skin-checks li {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 11px;
  line-height: 1.35;
  opacity: 0.85;
}

.offline-skin-hint {
  margin: 6px 0 0;
  font-size: 10.5px;
  line-height: 1.4;
  opacity: 0.68;
}

.offline-skin-hint.is-warning {
  opacity: 0.9;
  color: #f59e0b;
}
</style>
