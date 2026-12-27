<template>
  <section class="about">
    <XmclAccountPanel class="mb-4" />
    <SettingCard>
      <div class="pa-4">
        <!-- Logo & Header info -->
        <div class="d-flex align-center flex-wrap gap-4 mb-5">
          <v-img
            :src="logo"
            alt="YLauncher Logo"
            width="64"
            height="64"
            class="mr-4 rounded-lg flex-grow-0 flex-shrink-0"
          ></v-img>
          <div>
            <div class="d-flex align-center flex-wrap gap-2">
              <a
                class="text-h5 font-weight-bold text-decoration-none"
                href="https://github.com/yolokosik/Ylauncher"
                target="_blank"
                rel="noopener noreferrer"
                v-shared-tooltip="() => 'YLauncher'"
              >
                YLauncher
              </a>
              <v-chip
                v-if="version"
                size="small"
                color="primary"
                variant="tonal"
                data-testid="about-version-chip"
              >
                {{ t('ylauncher.about.version', { version }) }}
              </v-chip>
            </div>
            <div class="d-flex items-center flex-wrap gap-3 mt-2">
              <a
                href="https://t.me/yolokoss"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Telegram yolokoss"
                class="d-flex align-center text-decoration-none"
              >
                <v-icon start color="primary" size="small" class="mr-1">send</v-icon>
                <span class="text-body-2">@yolokoss</span>
              </a>
              <a
                href="https://github.com/yolokosik/Ylauncher"
                target="_blank"
                rel="noopener noreferrer"
                class="d-flex align-center text-decoration-none"
              >
                <v-icon start color="primary" size="small" class="mr-1">code</v-icon>
                <span class="text-body-2">{{ t('ylauncher.about.github') }}</span>
              </a>
              <a
                href="https://github.com/yolokosik/Ylauncher/releases"
                target="_blank"
                rel="noopener noreferrer"
                class="d-flex align-center text-decoration-none"
              >
                <v-icon start color="primary" size="small" class="mr-1">new_releases</v-icon>
                <span class="text-body-2">{{ t('ylauncher.about.releases') }}</span>
              </a>
              <a
                href="https://github.com/yolokosik/Ylauncher/issues"
                target="_blank"
                rel="noopener noreferrer"
                class="d-flex align-center text-decoration-none"
              >
                <v-icon start color="primary" size="small" class="mr-1">bug_report</v-icon>
                <span class="text-body-2">{{ t('ylauncher.about.issues') }}</span>
              </a>
            </div>
          </div>
          <v-spacer />
          <div class="d-flex align-center gap-2">
            <v-icon color="primary" size="small">verified</v-icon>
            <div class="text-caption font-weight-medium">{{ t('setting.aboutLicense') }}</div>
          </div>
        </div>
        <div class="text-caption opacity-70 mb-6">
          NOT AN OFFICIAL MINECRAFT PRODUCT. NOT APPROVED BY OR ASSOCIATED WITH MOJANG OR MICROSOFT.
        </div>

        <!-- Debug Info Box -->
        <div class="mb-4">
          <div class="d-flex align-center justify-space-between mb-2">
            <div class="text-subtitle-2 font-weight-bold opacity-80">
              {{ t('setting.about') }}
            </div>
            <v-btn
              size="small"
              variant="tonal"
              :color="copied ? 'success' : 'primary'"
              :prepend-icon="copied ? 'check' : 'content_copy'"
              data-testid="about-copy-diagnostics"
              @click="copyDiagnostics"
            >
              {{ copied ? t('ylauncher.about.diagnosticsCopied') : t('ylauncher.about.copyDiagnostics') }}
            </v-btn>
          </div>
          <pre
            class="debug-info-code pa-4 text-caption font-mono"
          ><code>{{ debugInfo }}</code></pre>
        </div>
      </div>
    </SettingCard>
  </section>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import XmclAccountPanel from '@/components/XmclAccountPanel.vue'
import SettingCard from '@/components/SettingCard.vue'
import { kEnvironment } from '@/composables/environment'
import { kFlights } from '@/composables/flights'
import { vSharedTooltip } from '@/directives/sharedTooltip'
import { injection } from '@/util/inject'
import logo from '../assets/logo.webp'

const env = injection(kEnvironment)
const flights = injection(kFlights)

const debugInfo = computed(() => {
  return JSON.stringify({ ...env.value, flights }, null, 2)
})

const { t } = useI18n()
const version = computed(() => env.value?.version ?? '')
const copied = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | undefined

function copyDiagnostics() {
  windowController.writeClipboard(debugInfo.value)
  copied.value = true
  if (copyTimer) clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    copied.value = false
  }, 2000)
}
</script>

<style scoped>
.debug-info-code {
  background: rgba(0, 0, 0, 0.25);
  border: var(--card-subsection-border);
  border-radius: var(--card-item-radius);
  color: rgba(var(--v-theme-on-surface), 0.85);
  max-height: 180px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-all;
}

:deep(.v-img__img) {
  object-fit: contain;
}
</style>
