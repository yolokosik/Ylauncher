<template>
  <section class="yl-page yl-library" data-testid="design-library">
    <header class="yl-page-heading">
      <div>
        <p class="yl-eyebrow">YLAUNCHER / LIBRARY</p>
        <h1>{{ c.library }}<span class="yl-heading-dot">.</span></h1>
        <p>{{ c.libraryHint }}</p>
      </div>
      <v-btn color="primary" prepend-icon="add" data-testid="design-library-create" @click="showAdd()">
        {{ c.create }}
      </v-btn>
    </header>

    <div class="yl-library-toolbar">
      <label class="yl-search">
        <v-icon :size="20" aria-hidden="true">search</v-icon>
        <input
          v-model="search"
          type="search"
          :placeholder="c.search"
          :aria-label="c.search"
          data-testid="design-library-search"
        >
      </label>
      <div class="yl-library-controls">
        <div class="yl-sort-group" role="group" :aria-label="t('ylauncher.library.sortRecent')">
          <button
            v-for="option in sortOptions"
            :key="option.value"
            type="button"
            class="yl-sort-btn"
            :class="{ 'is-active': sortBy === option.value }"
            :data-testid="`design-library-sort-${option.value}`"
            @click="sortBy = option.value"
          >
            {{ option.label }}
          </button>
        </div>
        <span class="yl-library-count">{{ filtered.length }} / {{ instances.length }}</span>
      </div>
    </div>

    <div v-if="instances.length > 0 && (availableLoaders.length > 1 || hasPinned)" class="yl-library-filters" data-testid="design-library-filters">
      <button
        type="button"
        class="yl-filter-chip"
        :class="{ 'is-active': loaderFilter === 'all' && !onlyPinned }"
        @click="loaderFilter = 'all'; onlyPinned = false"
      >
        {{ t('ylauncher.library.filterAll') }}
      </button>
      <button
        v-if="hasPinned"
        type="button"
        class="yl-filter-chip"
        :class="{ 'is-active': onlyPinned }"
        data-testid="design-library-filter-pinned"
        @click="onlyPinned = !onlyPinned"
      >
        <v-icon :size="15" aria-hidden="true">push_pin</v-icon>
        {{ t('ylauncher.library.filterPinned') }}
      </button>
      <button
        v-for="loader in availableLoaders"
        :key="loader"
        type="button"
        class="yl-filter-chip"
        :class="{ 'is-active': loaderFilter === loader }"
        :data-testid="`design-library-filter-${loader}`"
        @click="loaderFilter = loaderFilter === loader ? 'all' : loader"
      >
        {{ loaderDisplayLabel(loader) }}
      </button>
    </div>

    <div v-if="filtered.length" class="yl-library-grid">
      <YLauncherInstanceCard
        v-for="item in filtered"
        :key="item.path"
        :instance="item"
        :selected="item.path === path"
        :pinned="pinnedSet.has(item.path)"
        show-date
        @select="open"
      />
    </div>
    <div v-else class="yl-library-empty">
      <v-icon :size="44" aria-hidden="true">folder_open</v-icon>
      <h2>{{ hasActiveFilter ? c.nothing : c.noInstance }}</h2>
      <p>{{ hasActiveFilter ? t('ylauncher.library.nothingFilter') : c.noInstanceHint }}</p>
      <v-btn v-if="hasActiveFilter" variant="text" @click="resetFilters">
        {{ t('ylauncher.library.resetFilters') }}
      </v-btn>
      <v-btn v-else color="primary" @click="showAdd()">{{ c.create }}</v-btn>
    </div>
  </section>
</template>
<script setup lang="ts">
import { useLocalStorage } from '@vueuse/core'
import { kInstances } from '@/composables/instances'
import { kInstance } from '@/composables/instance'
import { useDialog } from '@/composables/dialog'
import { AddInstanceDialogKey } from '@/composables/instanceTemplates'
import { useInjectSidebarSettings } from '@/composables/sidebarSettings'
import { injection } from '@/util/inject'
import YLauncherInstanceCard from '@/components/redesign/YLauncherInstanceCard.vue'
import { useDesignCopy } from '@/components/redesign/useDesignCopy'
import {
  filterDesignInstances,
  getAvailableLoaderFilters,
  type DesignLoaderKey,
  type LibraryLoaderFilter,
  type LibrarySortBy,
} from '@/components/redesign/instances'

const { t } = useI18n()
const c = useDesignCopy()
const { instances } = injection(kInstances)
const { path, select } = injection(kInstance)
const { pinnedInstances } = useInjectSidebarSettings()
const { show: showAdd } = useDialog(AddInstanceDialogKey)
const router = useRouter()

const search = ref('')
const loaderFilter = ref<LibraryLoaderFilter>('all')
const onlyPinned = ref(false)
const sortBy = useLocalStorage<LibrarySortBy>('ylauncher-library-sort', 'recent', { writeDefaults: false })

const pinnedSet = computed(() => new Set(pinnedInstances.value))
const hasPinned = computed(() => instances.value.some(i => pinnedSet.value.has(i.path)))
const availableLoaders = computed(() => getAvailableLoaderFilters(instances.value))

watch(hasPinned, (value) => {
  if (!value) onlyPinned.value = false
})

const sortOptions = computed(() => [
  { value: 'recent' as const, label: t('ylauncher.library.sortRecent') },
  { value: 'name' as const, label: t('ylauncher.library.sortName') },
  { value: 'version' as const, label: t('ylauncher.library.sortVersion') },
])

const hasActiveFilter = computed(() =>
  !!search.value.trim() || loaderFilter.value !== 'all' || onlyPinned.value,
)

const filtered = computed(() => filterDesignInstances(instances.value, search.value, {
  loader: loaderFilter.value,
  pinnedPaths: pinnedInstances.value,
  onlyPinned: onlyPinned.value,
  sortBy: sortBy.value,
}))

function loaderDisplayLabel(key: DesignLoaderKey): string {
  switch (key) {
    case 'vanilla': return c.value.vanilla
    case 'fabric': return 'Fabric'
    case 'forge': return 'Forge'
    case 'neoforge': return 'NeoForge'
    case 'quilt': return 'Quilt'
    case 'optifine': return 'OptiFine'
    case 'labymod': return 'LabyMod'
    case 'bedrock': return 'Bedrock'
  }
}

function resetFilters() {
  search.value = ''
  loaderFilter.value = 'all'
  onlyPinned.value = false
}

function open(instancePath: string) {
  select(instancePath)
  router.push('/')
}
</script>
