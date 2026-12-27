<template>
  <div
    ref="wrapper"
    data-testid="app-sidebar"
    class="sidebar-notch-wrapper"
    :class="wrapperClasses"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
  >
    <!-- Trigger zone for detecting hover when sidebar is hidden -->
    <div
      v-if="autoHide"
      class="sidebar-trigger"
      :class="triggerClasses"
    />
    
    <div
      class="sidebar-notch"
      :class="sidebarClasses"
      :style="wrapperStyles"
    >
      <div
        ref="container"
        class="sidebar-notch__container"
        :style="containerStyles"
      >
        <!-- My Stuff -->
        <AppSideBarNotchItem
          id="my-stuff-button"
          data-testid="nav-accounts"
          :icon-size="iconSize"
          :tooltip="() => ({ text: t('myStuff'), direction: tooltipDirection })"
          to="/me"
        >
          <PlayerAvatar
            class="overflow-hidden rounded-full"
            :src="gameProfile?.textures?.SKIN?.url"
            :dimension="28"
          />
        </AppSideBarNotchItem>

        <!-- Mods -->
        <AppSideBarNotchItem
          data-testid="nav-mods"
          icon="extension"
          :icon-size="iconSize"
          :tooltip="() => ({ text: t('mod.name', 2), direction: tooltipDirection })"
          to="/mods"
        />

        <!-- Resource packs -->
        <AppSideBarNotchItem
          data-testid="nav-resourcepacks"
          icon="texture"
          :icon-size="iconSize"
          :tooltip="() => ({ text: t('resourcepack.name', 2), direction: tooltipDirection })"
          to="/resourcepacks"
        />

        <!-- Shaders -->
        <AppSideBarNotchItem
          data-testid="nav-shaders"
          icon="blur_on"
          :icon-size="iconSize"
          :tooltip="() => ({ text: t('shaderPack.name', 2), direction: tooltipDirection })"
          to="/shaderpacks"
        />

        <!-- Saves / Maps -->
        <AppSideBarNotchItem
          data-testid="nav-saves"
          icon="map"
          :icon-size="iconSize"
          :tooltip="() => ({ text: t('save.name', 2), direction: tooltipDirection })"
          to="/save?source=remote"
        />

        <!-- Blueprints / Schematics -->
        <AppSideBarNotchItem
          data-testid="nav-blueprints"
          icon="view_in_ar"
          :icon-size="iconSize"
          :tooltip="() => ({ text: t('blueprint.name', 2), direction: tooltipDirection })"
          to="/blueprints?source=market"
        />

        <div class="sidebar-notch__divider moveable" />

        <!-- Instance List (compact mode) -->
        <div class="sidebar-notch__instances">
        </div>
        <AppSideBarNotchItem
          data-testid="nav-add-instance"
          icon="add"
          :icon-size="iconSize"
          :tooltip="() => t('instances.add')"
          clickable
          @click="showAddInstance()"
        />

        <div class="sidebar-notch__spacer" />

        <div class="sidebar-notch__divider moveable" />

        <!-- Settings -->
        <AppSideBarNotchItem
          data-testid="nav-settings"
          :icon-size="iconSize"
          :tooltip="() => ({ text: t('setting.name', 2), direction: tooltipDirection })"
          to="/setting"
        >
          <v-badge
            right
            overlap
            :model-value="state?.updateStatus !== 'none'"
          >
            <template #badge>
              <span>{{ 1 }}</span>
            </template>
            <v-icon class="sidebar-notch-item__icon" :size="iconSize">settings</v-icon>
          </v-badge>
        </AppSideBarNotchItem>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import AppSideBarNotchItem from './AppSideBarNotchItem.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { useRouter } from 'vue-router'
import { kSettingsState } from '@/composables/setting'
import { kUserContext } from '@/composables/user'
import { injection } from '@/util/inject'

const { t } = useI18n()
const router = useRouter()

const { userProfile, gameProfile } = injection(kUserContext)
const { state } = injection(kSettingsState)

const wrapper = ref<HTMLElement | null>(null)
const container = ref<HTMLElement | null>(null)

const autoHide = ref(false)
const isHovered = ref(false)

const iconSize = 28
const tooltipDirection = computed(() => 'right' as const)

const wrapperClasses = computed(() => {
  return {
    'sidebar-notch-wrapper--vertical': true,
    'sidebar-notch-wrapper--horizontal': false,
  }
})

const sidebarClasses = computed(() => {
  return {
    'sidebar-notch--vertical': true,
    'sidebar-notch--horizontal': false,
    'sidebar-notch--hidden': autoHide.value && !isHovered.value,
  }
})

const triggerClasses = computed(() => {
  return {
    'sidebar-trigger--left': true,
  }
})

const wrapperStyles = computed(() => {
  return {}
})

const containerStyles = computed(() => {
  return {}
})

function onMouseEnter() {
  isHovered.value = true
}

function onMouseLeave() {
  isHovered.value = false
}

function showAddInstance() {
  // Show add instance dialog
}

onMounted(() => {
  // Setup
})

onUnmounted(() => {
  // Cleanup
})
</script>

<style scoped>
.sidebar-notch-wrapper.wrapper--auto-hide {
  position: fixed;
  z-index: 100;
}

.sidebar-notch-wrapper.wrapper--auto-hide.wrapper--left {
  left: 0;
  top: 0; /* Start below window title bar */
  bottom: 0;
}

.sidebar-notch-wrapper.wrapper--auto-hide.wrapper--right {
  right: 0;
  top: 0; /* Start below window title bar */
  bottom: 0;
}

.sidebar-notch-wrapper.wrapper--auto-hide.wrapper--top {
  top: 24px;
  left: 0;
  right: 0;
  z-index: 102; /* Ensure top sidebar is above window controls if it MUST be there, but might need offset too */
}

.sidebar-notch-wrapper.wrapper--auto-hide.wrapper--bottom {
  bottom: 0;
  left: 0;
  right: 0;
}

/* Trigger zone - water drop style with hover indicator */
.sidebar-trigger {
  position: absolute;
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Water drop shape - always visible */
.sidebar-trigger::after {
  content: '';
  position: absolute;
  background: rgba(255, 255, 255, 0.2);
  box-shadow: 0 0 6px rgba(255, 255, 255, 0.1);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

/* Hover state - grow and glow when wrapper is hovered */
.wrapper--hovered .sidebar-trigger::after {
  background: rgba(255, 255, 255, 0.4);
  box-shadow: 0 0 12px rgba(255, 255, 255, 0.3);
}

.wrapper--hovered .trigger--left::after {
  width: 10px;
  height: 60px;
  border-radius: 0 10px 10px 0;
}

.wrapper--hovered .trigger--right::after {
  width: 10px;
  height: 60px;
  border-radius: 10px 0 0 10px;
}

.wrapper--hovered .trigger--top::after {
  width: 60px;
  height: 10px;
  border-radius: 0 0 10px 10px;
}

.wrapper--hovered .trigger--bottom::after {
  width: 60px;
  height: 10px;
  border-radius: 10px 10px 0 0;
}

.trigger--left {
  left: 0;
  top: 58px;
  bottom: 0;
  width: 22px;
}

.trigger--left::after {
  left: 0;
  top: 50%;
  width: 6px;
  height: 40px;
  border-radius: 0 6px 6px 0;
  transform: translateY(-50%);
}

.trigger--right {
  right: 0;
  top: 58px;
  bottom: 0;
  width: 22px;
}

.trigger--right::after {
  right: 0;
  top: 50%;
  width: 6px;
  height: 40px;
  border-radius: 6px 0 0 6px;
  transform: translateY(-50%);
}

.trigger--top {
  top: 0;
  left: 80px; 
  right: 120px; 
  height: 52px;
}

.trigger--top::after {
  top: 0;
  left: 50%;
  width: 40px;
  height: 6px;
  border-radius: 0 0 6px 6px;
  transform: translateX(-50%);
}

.trigger--bottom {
  bottom: 0;
  left: 0;
  right: 0;
  height: 22px;
}

.trigger--bottom::after {
  bottom: 0;
  left: 50%;
  width: 40px;
  height: 6px;
  border-radius: 6px 6px 0 0;
  transform: translateX(-50%);
}

/* Sidebar base styles */
.sidebar-notch {
  position: relative;
  display: flex;
  align-items: center;
  padding: 8px;
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease;
}

/* Hidden state animations */
.sidebar-notch--hidden.sidebar-notch--left {
  transform: translateX(-100%);
  opacity: 0;
}

.sidebar-notch--hidden.sidebar-notch--right {
  transform: translateX(100%);
  opacity: 0;
}

.sidebar-notch--hidden.sidebar-notch--top {
  transform: translateY(-100%);
  opacity: 0;
}

.sidebar-notch--hidden.sidebar-notch--bottom {
  transform: translateY(100%);
  opacity: 0;
}

.sidebar-notch--vertical {
  flex-direction: column;
  min-height: 100%;
  padding: 22px 8px;
  /* padding-top removed in favor of top offset on wrapper */
}

.sidebar-notch--horizontal {
  flex-direction: row;
  width: 100%;
  padding: 8px 22px;
}

.sidebar-notch--right {
  justify-content: flex-end;
}

.sidebar-notch--bottom {
  align-items: flex-end;
}

.sidebar-notch__container {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 8px 6px;
  border-radius: 20px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.15);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  pointer-events: auto; /* Re-enable pointer events ONLY for the container */
}

.sidebar-notch--vertical .sidebar-notch__container {
  flex-direction: column;
  min-width: 56px;
  max-width: 56px;
}

.sidebar-notch--horizontal .sidebar-notch__container {
  flex-direction: row;
  min-height: 56px;
  max-height: 56px;
}

.sidebar-notch__divider {
  background: currentColor;
  opacity: 0.12;
  border-radius: 1px;
  flex-shrink: 0;
}

.sidebar-notch--vertical .sidebar-notch__divider {
  width: 28px;
  height: 2px;
  margin: 2px 0;
}

.sidebar-notch--horizontal .sidebar-notch__divider {
  width: 2px;
  height: 28px;
  margin: 0 2px;
}

.sidebar-notch__spacer {
  flex: 1;
  min-width: 4px;
  min-height: 4px;
}

.sidebar-notch__instances {
  display: flex;
  max-width: 100%;
  gap: 3px;
  flex-shrink: 1;
  overflow: hidden;
  background: transparent !important;
}

.sidebar-notch--vertical .sidebar-notch__instances {
  flex-direction: column;
  max-height: 300px;
  overflow-y: auto;
}

.sidebar-notch--horizontal .sidebar-notch__instances {
  flex-direction: row;
  max-width: 400px;
  overflow-x: auto;
}

.sidebar-notch__instances::-webkit-scrollbar {
  width: 0;
  height: 0;
}
</style>
