<template>
  <aside class="yl-sidebar non-moveable" data-testid="app-sidebar" :aria-label="c.home">
    <router-link to="/" class="yl-brand" aria-label="YLauncher">
      <span class="yl-brand-mark" aria-hidden="true">Y<span>_</span></span>
      <span class="yl-brand-copy">YLauncher</span>
    </router-link>
    <nav v-roving-tabindex="'vertical'" class="yl-nav" :aria-label="c.home">
      <router-link
        v-for="item in primaryNavigation"
        :key="item.to"
        :to="item.to"
        :data-testid="item.testId"
        class="yl-nav-item"
        :class="{ 'is-active': active(item.to) }"
        :aria-current="active(item.to) ? 'page' : undefined"
        :title="c[item.key]"
        :aria-label="c[item.key]"
      >
        <v-icon :size="21" aria-hidden="true">{{ item.icon }}</v-icon>
        <span>{{ c[item.key] }}</span>
      </router-link>
      <p class="yl-nav-caption">{{ c.workspace }}</p>
      <router-link
        v-for="item in instanceNavigation"
        :key="item.to"
        :to="item.to"
        :data-testid="item.testId"
        class="yl-nav-item"
        :class="{ 'is-active': active(item.to) }"
        :aria-current="active(item.to) ? 'page' : undefined"
        :title="t(item.key, 2)"
        :aria-label="t(item.key, 2)"
      >
        <v-icon :size="21" aria-hidden="true">{{ item.icon }}</v-icon>
        <span>{{ t(item.key, 2) }}</span>
      </router-link>
    </nav>
    <div v-roving-tabindex="'vertical'" class="yl-sidebar-bottom">
      <router-link
        to="/setting"
        data-testid="nav-settings"
        class="yl-nav-item"
        :class="{ 'is-active': active('/setting') }"
        :title="hasUpdate ? `${c.settings} · ${t('ylauncher.nav.updateAvailable')}` : t('setting.name', 2)"
        :aria-label="hasUpdate ? `${c.settings} (${t('ylauncher.nav.updateAvailable')})` : c.settings"
      >
        <span class="yl-nav-icon-wrap">
          <v-icon :size="21" aria-hidden="true">settings</v-icon>
          <span v-if="hasUpdate" class="yl-update-dot" data-testid="nav-update-badge" aria-hidden="true" />
        </span>
        <span>{{ c.settings }}</span>
        <span v-if="hasUpdate" class="yl-update-pill">{{ t('ylauncher.nav.updateAvailable') }}</span>
      </router-link>
      <router-link
        id="my-stuff-button"
        to="/me"
        data-testid="nav-accounts"
        class="yl-account"
        :title="c.account"
        :aria-label="c.account"
      >
        <PlayerAvatar :src="gameProfile.textures.SKIN?.url" :dimension="32" class="yl-account-avatar" />
        <span><strong>{{ gameProfile.name || c.guest }}</strong><small>{{ c.account }}</small></span>
        <v-icon :size="18" aria-hidden="true">chevron_right</v-icon>
      </router-link>
    </div>
  </aside>
</template>
<script setup lang="ts">
import { vRovingTabindex } from '@/directives/rovingTabindex'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { kSettingsState } from '@/composables/setting'
import { kUserContext } from '@/composables/user'
import { injection } from '@/util/inject'
import { primaryNavigation, instanceNavigation } from './navigation'
import { useDesignCopy } from './useDesignCopy'

const { gameProfile } = injection(kUserContext)
const { state } = injection(kSettingsState)
const { t } = useI18n()
const route = useRoute()
const c = useDesignCopy()

const hasUpdate = computed(() => !!state.value && state.value.updateStatus !== 'none')

const active = (to: string) => {
  const path = to.split('?')[0]
  return path === '/' ? route.path === '/' : route.path === path || route.path.startsWith(path + '/')
}
</script>
