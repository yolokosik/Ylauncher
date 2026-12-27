<template>
  <v-dialog
    v-model="data.isShown"
  >
    <v-card class="visible-scroll flex max-h-[80vh] flex-col overflow-auto">
      <v-toolbar color="error">
        <v-toolbar-title
          class="white--text"
        >
          {{ data.isCrash ? t('launchFailed.crash') : t('launchFailed.title') }}
        </v-toolbar-title>
        <v-spacer />
        <v-toolbar-items>
          <v-btn
            variant="text"
            :prepend-icon="reportCopied ? 'check' : 'content_copy'"
            data-testid="crash-copy-clean-report"
            @click="copyCleanReport"
          >
            {{ reportCopied ? t('ylauncher.crash.reportCopied') : t('ylauncher.crash.copyReport') }}
          </v-btn>
          <v-btn
            v-if="!data.launcherError"
            @click="openFolder"
            variant="text"
          >
            {{ data.isCrash ? t('instance.openCrashReportFolder') : t('instance.openLogFolder') }}
          </v-btn>
        </v-toolbar-items>
        <v-btn
          icon
          @click="data.isShown=false"
        >
          <v-icon>close</v-icon>
        </v-btn>
      </v-toolbar>
      <v-card-text class="grid grid-cols-12 overflow-auto gap-4">
        <div class="col-span-9 flex flex-col overflow-auto mt-4">
          <div
            v-if="diagnoses.length > 0"
            class="crash-assistant surface-rounded-item mb-4 p-4"
            data-testid="crash-assistant"
          >
            <div class="flex items-center gap-2 mb-3">
              <v-icon color="primary" size="20" aria-hidden="true">troubleshoot</v-icon>
              <span class="font-bold text-sm">{{ t('ylauncher.crash.title') }}</span>
            </div>
            <div class="flex flex-col gap-3">
              <div
                v-for="item in diagnoses"
                :key="item.kind"
                class="crash-assistant__item flex flex-col gap-1.5"
              >
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <span class="font-semibold text-sm">{{ diagnosisTitle(item) }}</span>
                  <v-btn
                    v-if="item.actionRoute"
                    size="small"
                    variant="tonal"
                    color="primary"
                    @click="openAction(item.actionRoute)"
                  >
                    {{ actionLabel(item.actionRoute) }}
                  </v-btn>
                </div>
                <div class="text-xs opacity-85 leading-relaxed">
                  {{ diagnosisDescription(item) }}
                </div>
                <div v-if="item.suspects?.length" class="text-xs font-mono opacity-90">
                  {{ t('ylauncher.crash.modSuspects', { mods: item.suspects.join(', ') }) }}
                </div>
              </div>
            </div>
          </div>

          <div
            v-if="data.elyByWarning"
            class="surface-rounded-item mb-4 bg-orange-100 dark:bg-orange-900 p-4 border-s-4 border-orange-500"
          >
            <div class="flex items-center gap-2 mb-2">
              <v-icon color="orange">
                warning
              </v-icon>
              <span class="font-bold">{{ t('launchFailed.elyByAuthlib.title') }}</span>
            </div>
            <div class="text-sm">
              {{ t('launchFailed.elyByAuthlib.description', { version: data.elyByMinecraftVersion }) }}
            </div>
            <div class="text-sm mt-2">
              {{ t('launchFailed.elyByAuthlib.suggestion') }}
            </div>
          </div>
          <div
            v-if="data.errorLog"
          >
            {{ data.launcherError ? t('launchFailed.failedToLaunch') : data.isCrash ? t(`launchFailed.crash`) : t(`launchFailed.description`) }}
          </div>
          <pre
            v-if="data.errorLog"
            class="surface-rounded-item overflow-auto min-h-[200px] bg-[rgba(0,0,0,0.1)] p-5 hover:bg-[rgba(0,0,0,0.2)]"
          >{{ data.errorLog }}</pre>
          <div
            v-if="!data.isCrash"
          >
            {{ t(`launchFailed.latestLog`) }}
          </div>
          <pre class="surface-rounded-item overflow-auto bg-[rgba(0,0,0,0.1)] p-5 hover:bg-[rgba(0,0,0,0.2)]">{{ data.log }}</pre>
        </div>
        <AppCrashAIHint
          class="col-span-3 mt-2"
          :useCNAI="useCNAI"
          :getPrompt="getPrompt"
          :getAgentPrompt="getAgentPrompt"
          @close="data.isShown = false"
        />
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script lang=ts setup>
import AppCrashAIHint from '@/components/AppCrashAIHint.vue'
import { useService } from '@/composables'
import { kEnvironment } from '@/composables/environment'
import { kInstance } from '@/composables/instance'
import { kInstanceLaunch } from '@/composables/instanceLaunch'
import { kSettingsState } from '@/composables/setting'
import { analyzeCrashLog, redactCrashText, type CrashActionRoute, type CrashDiagnosis } from '@/util/crashAnalyzer'
import { getCrashPrompt, getCrashAgentPrompt, toVirtualInstancePath } from '@/util/crashPrompt'
import { injection } from '@/util/inject'
import { BaseServiceKey, InstanceLogServiceKey, LaunchServiceKey } from '@xmcl/runtime-api'

const data = reactive({
  isShown: false,
  log: '',
  isCrash: false,
  isServer: false,
  launcherError: false,
  launchId: '',
  crashReportLocation: '',
  errorLog: '',
  elyByWarning: false,
  elyByMinecraftVersion: '',
})
watch(() => data.isShown, (isShown) => {
  if (!isShown) {
    data.log = ''
    data.isCrash = false
    data.isServer = false
    data.launcherError = false
    data.launchId = ''
    data.crashReportLocation = ''
    data.errorLog = ''
    data.elyByWarning = false
    data.elyByMinecraftVersion = ''
    reportCopied.value = false
  }
})
const { t } = useI18n()
const router = useRouter()
const { path } = injection(kInstance)
const { getLogContent, getCrashReportContent, getServerLogContent, showLog, showServerLog } = useService(InstanceLogServiceKey)
const { on } = useService(LaunchServiceKey)
const { showItemInDirectory } = useService(BaseServiceKey)
const { error } = injection(kInstanceLaunch)

const diagnoses = computed(() => analyzeCrashLog(data.log, data.errorLog))
const reportCopied = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | undefined

function diagnosisTitle(item: CrashDiagnosis): string {
  switch (item.kind) {
    case 'out_of_memory': return t('ylauncher.crash.oomTitle')
    case 'java_version': return t('ylauncher.crash.javaTitle')
    case 'mod_conflict': return t('ylauncher.crash.modTitle')
    case 'graphics_driver': return t('ylauncher.crash.gpuTitle')
    case 'invalid_jvm_arg': return t('ylauncher.crash.jvmTitle')
    case 'authlib_injector': return t('ylauncher.crash.authlibTitle')
  }
}

function diagnosisDescription(item: CrashDiagnosis): string {
  switch (item.kind) {
    case 'out_of_memory': return t('ylauncher.crash.oomDesc')
    case 'java_version':
      return item.requiredJava
        ? t('ylauncher.crash.javaDescRequired', { version: item.requiredJava })
        : t('ylauncher.crash.javaDesc')
    case 'mod_conflict': return t('ylauncher.crash.modDesc')
    case 'graphics_driver': return t('ylauncher.crash.gpuDesc')
    case 'invalid_jvm_arg': return t('ylauncher.crash.jvmDesc')
    case 'authlib_injector': return t('ylauncher.crash.authlibDesc')
  }
}

function actionLabel(route: CrashActionRoute): string {
  switch (route) {
    case '/base-setting': return t('ylauncher.crash.openSettings')
    case '/mods': return t('ylauncher.crash.openMods')
    case '/me': return t('ylauncher.crash.openAccount')
  }
}

function openAction(route: CrashActionRoute) {
  data.isShown = false
  router.push(route)
}

function copyCleanReport() {
  const sections: string[] = []
  if (diagnoses.value.length > 0) {
    sections.push(
      'Detected issues:\n' + diagnoses.value.map(d => `- ${diagnosisTitle(d)}`).join('\n'),
    )
  }
  if (data.errorLog) {
    sections.push(`Error log:\n${redactCrashText(data.errorLog)}`)
  }
  if (data.log) {
    sections.push(`Latest log / Crash report:\n${redactCrashText(data.log)}`)
  }
  windowController.writeClipboard(sections.join('\n\n'))
  reportCopied.value = true
  if (copyTimer) clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    reportCopied.value = false
  }, 2000)
}

watch(error, (e) => {
  if (!e) return
  data.launcherError = true
  data.errorLog = JSON.stringify(e, null, 2)
})
async function displayLog() {
  const log = data.isServer
    ? await getServerLogContent(path.value, 'latest.log')
    : await getLogContent(path.value, 'latest.log')
  data.log = log
  data.isShown = true
}
async function displayCrash(crashReport: string | undefined) {
  const log = await getCrashReportContent(path.value, data.crashReportLocation) || crashReport || ''
  data.log = log
  data.isShown = true
}
on('minecraft-exit', ({ code, signal, launchId, crashReport, crashReportLocation, errorLog, stdLog, side, elyByAuthlibReplaced, elyByMinecraftVersion }) => {
  if (!code && signal === 'SIGTERM') {
    return
  }
  if (code !== 0) {
    data.isServer = side === 'server'
    data.launchId = launchId
    data.errorLog = `${errorLog || ''}\n${stdLog || ''}`.trim()

    // Check if Ely.by authlib was used
    if (elyByAuthlibReplaced) {
      data.elyByWarning = true
      data.elyByMinecraftVersion = elyByMinecraftVersion || ''
    }

    if (crashReportLocation) {
      data.crashReportLocation = crashReportLocation
      data.isCrash = true
      displayCrash(crashReport)
    } else {
      displayLog()
    }
  }
})
function openFolder() {
  if (data.isCrash) {
    showItemInDirectory(data.crashReportLocation)
  } else if (data.isServer) {
    showServerLog(path.value, 'latest.log')
  } else {
    showLog(path.value, 'latest.log')
  }
}

const env = injection(kEnvironment)
const useCNAI = computed(() => {
  return env.value?.gfw || env.value?.region === 'zh-CN'
})

const { state } = injection(kSettingsState)
function getPrompt(raw?: boolean) {
  if (raw) {
    return data.errorLog
  }
  return getCrashPrompt(useCNAI.value, data.log, data.errorLog, state.value?.locale || 'en-US')
}
function getAgentPrompt() {
  const crashPath = data.crashReportLocation ? toVirtualInstancePath(data.crashReportLocation, path.value) : undefined
  const logPath = toVirtualInstancePath(`${path.value}/${data.isServer ? 'server/logs' : 'logs'}/latest.log`, path.value)
  return getCrashAgentPrompt(data.log, data.errorLog, crashPath, logPath, data.launchId || undefined)
}
</script>

<style scoped>
.crash-assistant {
  background: rgba(var(--v-theme-primary), 0.08);
  border: 1px solid rgba(var(--v-theme-primary), 0.28);
}

.crash-assistant__item + .crash-assistant__item {
  padding-top: 10px;
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.1);
}
</style>
