<template>
  <section class="yl-page yl-overview" data-testid="design-overview">
    <header class="yl-page-heading">
      <div>
        <p class="yl-eyebrow">
          <v-icon v-if="newYear" size="16" aria-hidden="true">ac_unit</v-icon>
          {{ newYear ? c.home : c.play }}
        </p>
        <h1 v-if="newYear">{{ gameProfile.name ? t('newYear.greetingNamed', { name: gameProfile.name }) : t('newYear.greeting') }}</h1>
        <h1 v-else>{{ c.welcome }}<span v-if="gameProfile.name">, {{ gameProfile.name }}</span><span class="yl-heading-dot">.</span></h1>
        <p>{{ c.subtitle }}</p>
      </div>
      <button type="button" class="yl-icon-button" :title="c.details" :aria-label="c.details" data-testid="design-dashboard" @click="$emit('dashboard')"><v-icon aria-hidden="true">space_dashboard</v-icon></button>
    </header>
    <section class="yl-hero" :aria-label="c.selected">
      <div v-if="newYear" class="yl-garland" aria-hidden="true">
        <span v-for="n in 12" :key="n" :style="{ '--yl-bulb': n }" />
      </div>
      <div v-if="newYear && snowfall" class="yl-snow-layer" aria-hidden="true">
        <span class="yl-snow-plane yl-snow-plane--far" />
        <span class="yl-snow-plane yl-snow-plane--near" />
      </div>
      <div class="yl-hero-content">
        <div v-if="showCountdown" class="yl-hero-chip" data-testid="new-year-countdown">
          <v-icon size="15" aria-hidden="true">ac_unit</v-icon>
          <span>{{ countdownText }}</span>
        </div>
        <span class="yl-hero-label"><span aria-hidden="true" />{{ c.selected }}</span>
        <h2>{{ instance.name || c.noInstance }}</h2>
        <div v-if="instance.path" class="yl-hero-meta">
          <span>Minecraft {{ instance.runtime.minecraft || instance.edition }}</span>
          <template v-if="loaderInfo.badges.length">
            <span v-for="badge in loaderInfo.badges" :key="badge.key">
              {{ badge.version && badge.key !== 'bedrock' ? `${badge.name} ${badge.version}` : badge.name }}
            </span>
          </template>
          <span v-else>{{ c.vanilla }}</span>
        </div>
        <p v-else>{{ c.noInstanceHint }}</p>
        <router-link v-if="instance.path" to="/base-setting" class="yl-hero-link">{{ c.manage }}<v-icon :size="16" aria-hidden="true">arrow_outward</v-icon></router-link>
      </div>
      <footer class="yl-hero-footer">
        <div class="yl-hero-footer-info">
          <v-icon :size="24" aria-hidden="true">sports_esports</v-icon>
          <span>
            <strong>{{ instance.edition === 'bedrock' ? 'Bedrock Edition' : 'Java Edition' }}</strong>
            <small>{{ footerSubtitle }}</small>
          </span>
        </div>
        <HomeLaunchButton v-if="instance.path" top class="yl-main-launch" />
        <v-btn v-else color="primary" prepend-icon="add" @click="showAdd()">{{ c.create }}</v-btn>
      </footer>
    </section>
    <div class="yl-home-lower">
      <section class="yl-library-preview">
        <div class="yl-section-heading">
          <h2>{{ c.instances }} <span>{{ instances.length }}</span></h2>
          <router-link to="/library">{{ c.all }} <v-icon :size="16" aria-hidden="true">arrow_forward</v-icon></router-link>
        </div>
        <div v-if="instances.length" class="yl-instance-list">
          <YLauncherInstanceCard
            v-for="item in recent"
            :key="item.path"
            :instance="item"
            :selected="item.path === instance.path"
            :pinned="pinnedSet.has(item.path)"
            @select="select"
          />
        </div>
        <p v-else class="yl-empty-text">{{ c.noInstanceHint }}</p>
        <button id="create-instance-button" type="button" class="yl-create-instance" data-testid="create-instance" @click="showAdd()">
          <v-icon :size="20" aria-hidden="true">add</v-icon>{{ c.create }}
        </button>
      </section>
      <section class="yl-quick-access" :aria-label="c.shortcuts">
        <p class="yl-eyebrow">{{ c.shortcuts }}</p>
        <router-link to="/mods" class="yl-quick-card">
          <span class="yl-quick-icon yl-quick-icon-purple"><v-icon aria-hidden="true">extension</v-icon></span>
          <span><strong>{{ t('ylauncher.home.mods') }}</strong><small>{{ t('ylauncher.home.modsHint') }}</small></span>
          <v-icon :size="18" aria-hidden="true">arrow_outward</v-icon>
        </router-link>
        <router-link to="/save" class="yl-quick-card">
          <span class="yl-quick-icon"><v-icon aria-hidden="true">public</v-icon></span>
          <span><strong>{{ c.worlds }}</strong><small>{{ c.worldsHint }}</small></span>
          <v-icon :size="18" aria-hidden="true">arrow_outward</v-icon>
        </router-link>
        <router-link to="/base-setting" class="yl-quick-card">
          <span class="yl-quick-icon yl-quick-icon-blue"><v-icon aria-hidden="true">tune</v-icon></span>
          <span><strong>{{ c.customise }}</strong><small>{{ c.customiseHint }}</small></span>
          <v-icon :size="18" aria-hidden="true">arrow_outward</v-icon>
        </router-link>
        <HomeActions v-if="instance.path" class="yl-home-tools" />
      </section>
    </div>
  </section>
</template>
<script setup lang="ts">
import { useDateString } from '@/composables/date'
import { useDesignPreview } from '@/composables/designPreview'
import { kInstance } from '@/composables/instance'
import { kInstances } from '@/composables/instances'
import { useInjectSidebarSettings } from '@/composables/sidebarSettings'
import { kUserContext } from '@/composables/user'
import { useDialog } from '@/composables/dialog'
import { AddInstanceDialogKey } from '@/composables/instanceTemplates'
import { injection } from '@/util/inject'
import HomeLaunchButton from '@/views/HomeLaunchButton.vue'
import HomeActions from '@/views/HomeActions.vue'
import YLauncherInstanceCard from './YLauncherInstanceCard.vue'
import { useDesignCopy } from './useDesignCopy'
import { getInstanceLoaderInfo, recentDesignInstances } from './instances'

defineEmits<{ dashboard: [] }>()
const c = useDesignCopy()
const { t } = useI18n()
const { getDateString } = useDateString()
const { newYear, snowfall } = useDesignPreview()
const { instance, select } = injection(kInstance)
const { instances } = injection(kInstances)
const { pinnedInstances } = useInjectSidebarSettings()
const { gameProfile } = injection(kUserContext)
const { show: showAdd } = useDialog(AddInstanceDialogKey)

const pinnedSet = computed(() => new Set(pinnedInstances.value))
const recent = computed(() => recentDesignInstances(instances.value, pinnedInstances.value))
const loaderInfo = computed(() => getInstanceLoaderInfo(instance.value))

const footerSubtitle = computed(() => {
  if (!instance.value.path) return c.value.noInstanceHint
  const version = instance.value.runtime.minecraft || instance.value.edition
  const timestamp = instance.value.lastPlayedDate || instance.value.lastAccessDate
  if (!timestamp) return version
  return `${version} · ${t('ylauncher.home.lastPlayed', { date: getDateString(timestamp) })}`
})

// Festive countdown chip shown on the hero during December and the holiday week.
const now = ref(new Date())
let clock: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  clock = setInterval(() => { now.value = new Date() }, 60_000)
})
onUnmounted(() => {
  if (clock) clearInterval(clock)
})

const newYearInfo = computed(() => {
  const current = now.value
  const month = current.getMonth()
  const date = current.getDate()
  if (month === 0 && date <= 7) {
    return { show: true, text: t('newYear.greeting') }
  }
  if (month !== 11) return { show: false, text: '' }
  const today = new Date(current.getFullYear(), month, date)
  const next = new Date(current.getFullYear() + 1, 0, 1)
  const days = Math.max(1, Math.round((next.getTime() - today.getTime()) / 86_400_000))
  return { show: true, text: t('newYear.countdown', { n: days }) }
})
const showCountdown = computed(() => newYear.value && newYearInfo.value.show)
const countdownText = computed(() => newYearInfo.value.text)
</script>
