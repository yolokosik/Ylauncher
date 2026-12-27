<template>
  <v-app v-if="!showSetup" class="h-full max-h-screen overflow-hidden select-none" :class="{ 'dark': isDark, 'ylauncher-next': redesign }">
    <AppBackground />
    <div v-if="redesign && newYear && snowfall" class="yl-global-snow" aria-hidden="true">
      <span class="yl-snow-plane yl-snow-plane--far" />
      <span class="yl-snow-plane yl-snow-plane--near" />
    </div>
    <div class="w-full h-full absolute left-0 header-overlay" :style="{
      height: headerHeight + 70 + 'px',
      'background-image': `linear-gradient(${appBarColor} 0%, color-mix(in srgb, ${appBarColor}, transparent) 65%, transparent 100%)`
    }">
    </div>
    <AppSystemBar />
    <div
      class="app-layout flex-grow relative flex flex-row overflow-auto"
      :class="{ 'workspace-side-panel-attached': hasAttachedWorkspacePanel }"
    >
      <YLauncherSidebar />
      <main class="relative flex max-h-full flex-1 flex-col overflow-auto inset-y-0">
        <router-view v-slot="{ Component }">
          <transition name="fade-transition" mode="out-in">
            <component :is="Component" class="z-2" />
          </transition>
        </router-view>
      </main>
    </div>
    <AppContextMenu />
    <AppNotifier />
    <AppOmniDialog />
    <AppAddInstanceDialog />
    <AppGameExitDialog />
    <AppUnauthenticatedWarningDialog />
    <AppImageDialog />
    <AppSharedTooltip />
    <UserProfileDialog :value="userProfileDialogShown" @input="userProfileDialogShown = $event" />
    <component :is="lazyDialogComponent" v-if="lazyDialogComponent" />
    <AppSideBarGroupSettingDialog :default-color="defaultColor" />
    <AppGamepadPrompt />
  </v-app>
  <v-app v-else class="h-full max-h-screen overflow-hidden" :class="{ 'dark': isDark, 'ylauncher-next': redesign }">
    <AppSystemBar no-user no-task />
    <div class="app-layout relative flex min-h-0 flex-1 overflow-hidden">
      <Setup @ready="onReady" />
    </div>
    <UserProfileDialog :value="userProfileDialogShown" @input="userProfileDialogShown = $event" />
    <component :is="lazyDialogComponent" v-if="lazyDialogComponent" />
    <AppGamepadPrompt />
  </v-app>
</template>

<script lang=ts setup>
import '@/assets/common.css'
import '@/assets/ylauncher-next.css'
import '@/assets/ylauncher-new-year.css'
import YLauncherSidebar from '@/components/redesign/YLauncherSidebar.vue'
import { useDesignPreview } from '@/composables/designPreview'
import AppImageDialog from '@/components/AppImageDialog.vue'
import AppSharedTooltip from '@/components/AppSharedTooltip.vue'
import { useAuthProfileImportNotification } from '@/composables/authProfileImport'
import { useCommandPaletteHotkey } from '@/composables/commandPalette'
import { kDialogModel } from '@/composables/dialog'
import { useDefaultErrorHandler } from '@/composables/errorHandler'
import { kInstance } from '@/composables/instance'
import { kInstanceLaunchCoordinator, useInstanceLaunchCoordinator } from '@/composables/instanceLaunchCoordinator'
import { kLaunchButton, useLaunchButton } from '@/composables/launchButton'
import { kLocalizedContent, useLocalizedContentControl } from '@/composables/localizedContent'
import { useNotifier } from '@/composables/notifier'
import { kCompact } from '@/composables/scrollTop'
import { kSettingsState } from '@/composables/setting'
import { kTheme } from '@/composables/theme'
import { kTutorial } from '@/composables/tutorial'
import { kInFocusMode } from '@/composables/uiLayout'
import { kSidebarSettings, useInjectSidebarSettings, useSidebarSettings } from '@/composables/sidebarSettings'
import { basename } from '@/util/basename'
import { injection } from '@/util/inject'
import AppAddInstanceDialog from '@/views/AppAddInstanceDialog.vue'
import AppBackground from '@/views/AppBackground.vue'
import AppOmniDialog from '@/views/AppOmniDialog.vue'
import AppContextMenu from '@/views/AppContextMenu.vue'
import AppGameExitDialog from '@/views/AppGameExitDialog.vue'
import AppUnauthenticatedWarningDialog from '@/views/AppUnauthenticatedWarningDialog.vue'
import UserProfileDialog from '@/components/UserProfileDialog.vue'
import AppNotifier from '@/views/AppNotifier.vue'
import AppSystemBar from '@/views/AppSystemBar.vue'
import Setup from '@/views/Setup.vue'
import { useLocalStorage, useMediaQuery, usePreferredColorScheme, usePreferredDark } from '@vueuse/core'
import { kInstanceLauncher, useInstanceLauncher } from '@/composables/instanceLauncher'
import { kMinecraftFriends, useMinecraftFriendsImpl } from '@/composables/minecraftFriends'
import { useUserMenuControl } from '@/composables/userMenu'
import { UserSkinRenderPaused } from '@/composables/userSkin'
import AppSideBarGroupSettingDialog from '@/views/AppSideBarGroupSettingDialog.vue'
import AppGamepadPrompt from '@/views/AppGamepadPrompt.vue'
import { useInstanceGroupDefaultColor } from '@/composables/instanceGroup'

const lazyDialogComponents = {
  'task': defineAsyncComponent(() => import('@/views/AppTaskDialog.vue')),
  'feedback': defineAsyncComponent(() => import('@/views/AppFeedbackDialog.vue')),
  'help': defineAsyncComponent(() => import('@/views/AppHelpDialog.vue')),
  'delete-instance': defineAsyncComponent(() => import('@/views/AppInstanceDeleteDialog.vue')),
  'launch-blocked': defineAsyncComponent(() => import('@/views/AppLaunchBlockedDialog.vue')),
  'InstanceInstallSkipDialog': defineAsyncComponent(() => import('@/views/AppInstallSkipDialog.vue')),
  'modpack-update-or-create': defineAsyncComponent(() => import('@/views/AppModpackUpdateDialog.vue')),
  'instance-server-edit': defineAsyncComponent(() => import('@/views/AppJoinServerDialog.vue')),
  'migrate-wizard': defineAsyncComponent(() => import('@/views/AppMigrateWizardDialog.vue')),
  'minecraft-friends': defineAsyncComponent(() => import('@/views/AppMinecraftFriendsDialog.vue')),
  'mod-group-select': defineAsyncComponent(() => import('@/views/ModGroupSelectDialog.vue')),
  'modrinth-login': defineAsyncComponent(() => import('@/views/AppModrinthLoginDialog.vue')),
  'modrinth-project-create': defineAsyncComponent(() => import('@/views/AppModrinthProjectCreateDialog.vue')),
  'modrinth-project-bind': defineAsyncComponent(() => import('@/views/AppModrinthProjectBindDialog.vue')),
  'modrinth-version-publish': defineAsyncComponent(() => import('@/views/AppModrinthVersionPublishDialog.vue')),
}

const { enabled: redesign, themePreset, newYear, snowfall } = useDesignPreview()
const PRESET_CLASSES = ['ylauncher-new-year', 'ylauncher-preset-classic', 'ylauncher-preset-emerald', 'ylauncher-preset-midnight'] as const
watch(redesign, enabled => document.documentElement.classList.toggle('ylauncher-design-preview', enabled), { immediate: true })
watch(themePreset, (preset) => {
  const root = document.documentElement.classList
  root.remove(...PRESET_CLASSES)
  if (preset === 'new-year') {
    root.add('ylauncher-new-year')
  } else {
    root.add(`ylauncher-preset-${preset}`)
  }
}, { immediate: true })
onUnmounted(() => document.documentElement.classList.remove('ylauncher-design-preview', ...PRESET_CLASSES))

const showSetup = ref(location.search.indexOf('bootstrap') !== -1)
const { state } = injection(kSettingsState)
const dialogModel = injection(kDialogModel)
const lazyDialogComponent = computed(() => lazyDialogComponents[dialogModel.current.value.dialog as keyof typeof lazyDialogComponents])


provide('streamerMode', useLocalStorage('streamerMode', false, { writeDefaults: false }))
provide(kLocalizedContent, useLocalizedContentControl())
provide(kInstanceLauncher, useInstanceLauncher())
provide(kMinecraftFriends, useMinecraftFriendsImpl())

// User profile dialog — moved from AppSystemBarUserMenu to App root
const userMenu = useUserMenuControl()
const userProfileDialogShown = userMenu.shown
const route = useRoute()
const hasAttachedWorkspacePanel = computed(
  () => route.meta.workspaceSidePanel === true,
)
provide(UserSkinRenderPaused, computed(() => !userProfileDialogShown.value && route.path !== '/me'))

// Bind Ctrl/Cmd+Shift+C to open the command palette.
useCommandPaletteHotkey()

const defaultColor = useInstanceGroupDefaultColor()

const modes = useLocalStorage('instanceEnabledDashboard', {} as Record<string, boolean>)
const { path } = injection(kInstance)
const isLessThan490px = useMediaQuery('(max-height: 570px)')
provide(kInFocusMode, computed({
  get() {
    const less = isLessThan490px.value
    const isDashboard = modes.value[basename(path.value)]
    if (isDashboard === undefined) {
      return true // 'focus' is default
    }
    if (less) {
      return false
    }
    return !isDashboard
  },
  set(inFocus) {
    const isDashboard = !inFocus
    modes.value = { ...modes.value, [basename(path.value)]: isDashboard }
  },
}))

provide(kLaunchButton, useLaunchButton())
provide(kInstanceLaunchCoordinator, useInstanceLaunchCoordinator())

const sidebarSettings = useSidebarSettings()
provide(kSidebarSettings, sidebarSettings)

const compact = ref(false)
provide(kCompact, compact)

const headerHeight = ref(0)
provide('headerHeight', headerHeight)

const { appBarColor, dark } = injection(kTheme)

watch(dark, (newVal) => {
  state.value?.themeSet(newVal === 'system' ? newVal : newVal ? 'dark' : 'light')
}, { immediate: true })

const tutor = injection(kTutorial)
// Set theme and start tutorial
const onReady = async (data: any) => {
  await nextTick()
  showSetup.value = false
  await nextTick()
  if (state.value) {
    state.value.themeSet(data.theme)
  } else {
    const unwatch = watch(state, (state) => {
      if (state) {
        state.themeSet(data.theme)
      }
      unwatch()
    })
  }
  tutor.start()
}

// color theme sync
const { isDark } = injection(kTheme)

// Notifier
const { notify } = useNotifier()
useDefaultErrorHandler(notify)
useAuthProfileImportNotification(notify)
</script>

<style scoped>

.clip-head {
  clip-path: inset(0px 30px 30px 0px) !important;
  width: 64px;
  height: auto;
  /*to preserve the aspect ratio of the image*/
}

.v-input__icon--prepend {
  margin-right: 7px;
}

img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.workspace-side-panel-attached :deep(.sidebar) {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}

.workspace-side-panel-attached :deep(.sidebar-notch--left .sidebar-notch__container) {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
}
</style>
