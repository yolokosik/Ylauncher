import type { Instance } from '@xmcl/instance'

export type DesignLoaderKey =
  | 'fabric'
  | 'forge'
  | 'neoforge'
  | 'quilt'
  | 'optifine'
  | 'labymod'
  | 'bedrock'
  | 'vanilla'

export type LibraryLoaderFilter = 'all' | DesignLoaderKey
export type LibrarySortBy = 'recent' | 'name' | 'version'

export interface InstanceLoaderBadge {
  key: DesignLoaderKey
  name: string
  version: string
}

export interface InstanceLoaderInfo {
  primary: DesignLoaderKey
  name: string
  version: string
  badges: InstanceLoaderBadge[]
}

export function getInstanceLoaderInfo(instance: Instance): InstanceLoaderInfo {
  if (instance.edition === 'bedrock') {
    return {
      primary: 'bedrock',
      name: 'Bedrock',
      version: instance.runtime.minecraft || '',
      badges: [{ key: 'bedrock', name: 'Bedrock', version: instance.runtime.minecraft || '' }],
    }
  }

  const badges: InstanceLoaderBadge[] = []
  if (instance.runtime.fabricLoader) {
    badges.push({ key: 'fabric', name: 'Fabric', version: instance.runtime.fabricLoader })
  }
  if (instance.runtime.neoForged) {
    badges.push({ key: 'neoforge', name: 'NeoForge', version: instance.runtime.neoForged })
  }
  if (instance.runtime.forge) {
    badges.push({ key: 'forge', name: 'Forge', version: instance.runtime.forge })
  }
  if (instance.runtime.quiltLoader) {
    badges.push({ key: 'quilt', name: 'Quilt', version: instance.runtime.quiltLoader })
  }
  if (instance.runtime.labyMod) {
    badges.push({ key: 'labymod', name: 'LabyMod', version: instance.runtime.labyMod })
  }
  if (instance.runtime.optifine) {
    badges.push({ key: 'optifine', name: 'OptiFine', version: instance.runtime.optifine })
  }

  if (badges.length === 0) {
    return {
      primary: 'vanilla',
      name: '',
      version: '',
      badges: [],
    }
  }

  const [first] = badges
  return {
    primary: first.key,
    name: first.name,
    version: first.version,
    badges,
  }
}

export function formatInstanceLoaderSummary(instance: Instance, vanillaLabel = ''): string {
  const info = getInstanceLoaderInfo(instance)
  if (info.badges.length === 0) {
    return vanillaLabel
  }
  return info.badges
    .map(b => (b.version && b.key !== 'bedrock' ? `${b.name} ${b.version}` : b.name))
    .join(' + ')
}

export interface FilterDesignInstancesOptions {
  loader?: LibraryLoaderFilter
  pinnedPaths?: readonly string[]
  onlyPinned?: boolean
  sortBy?: LibrarySortBy
}

function compareVersionsDesc(a: string, b: string): number {
  const partsA = a.split(/[^0-9]+/).filter(Boolean).map(Number)
  const partsB = b.split(/[^0-9]+/).filter(Boolean).map(Number)
  const len = Math.max(partsA.length, partsB.length)
  for (let i = 0; i < len; i++) {
    const diff = (partsB[i] ?? 0) - (partsA[i] ?? 0)
    if (diff !== 0) return diff
  }
  return b.localeCompare(a)
}

export function filterDesignInstances(
  instances: Instance[],
  query: string,
  options?: FilterDesignInstancesOptions,
): Instance[] {
  const text = query.trim().toLocaleLowerCase()
  const pinnedSet = options?.pinnedPaths ? new Set(options.pinnedPaths) : undefined
  const loaderFilter = options?.loader && options.loader !== 'all' ? options.loader : undefined

  const filtered = instances.filter((instance) => {
    if (options?.onlyPinned && (!pinnedSet || !pinnedSet.has(instance.path))) {
      return false
    }

    const info = getInstanceLoaderInfo(instance)
    if (loaderFilter) {
      if (loaderFilter === 'vanilla') {
        if (info.primary !== 'vanilla') return false
      } else if (!info.badges.some(b => b.key === loaderFilter)) {
        return false
      }
    }

    if (!text) return true

    const loaderTerms = info.badges.length > 0
      ? info.badges.map(b => `${b.name} ${b.version}`).join(' ')
      : 'vanilla'
    const searchable = `${instance.name} ${instance.runtime.minecraft} ${instance.edition || 'java'} ${loaderTerms}`.toLocaleLowerCase()
    return searchable.includes(text)
  })

  if (!options?.sortBy && !pinnedSet) {
    return filtered
  }

  const sortBy = options?.sortBy ?? 'recent'
  return [...filtered].sort((a, b) => {
    if (pinnedSet) {
      const aPinned = pinnedSet.has(a.path) ? 1 : 0
      const bPinned = pinnedSet.has(b.path) ? 1 : 0
      if (aPinned !== bPinned) return bPinned - aPinned
    }
    if (sortBy === 'name') {
      return (a.name || a.runtime.minecraft || '').localeCompare(b.name || b.runtime.minecraft || '')
    }
    if (sortBy === 'version') {
      const cmp = compareVersionsDesc(a.runtime.minecraft || '', b.runtime.minecraft || '')
      if (cmp !== 0) return cmp
    }
    return (b.lastAccessDate || 0) - (a.lastAccessDate || 0)
  })
}

export function getAvailableLoaderFilters(instances: Instance[]): DesignLoaderKey[] {
  const order: DesignLoaderKey[] = ['vanilla', 'fabric', 'forge', 'neoforge', 'quilt', 'optifine', 'labymod', 'bedrock']
  const found = new Set<DesignLoaderKey>()
  for (const instance of instances) {
    const info = getInstanceLoaderInfo(instance)
    if (info.badges.length === 0) {
      found.add('vanilla')
    } else {
      for (const badge of info.badges) {
        found.add(badge.key)
      }
    }
  }
  return order.filter(key => found.has(key))
}

export function recentDesignInstances(instances: Instance[], pinnedPaths?: readonly string[]): Instance[] {
  const pinnedSet = pinnedPaths?.length ? new Set(pinnedPaths) : undefined
  return [...instances]
    .sort((a, b) => {
      if (pinnedSet) {
        const aPinned = pinnedSet.has(a.path) ? 1 : 0
        const bPinned = pinnedSet.has(b.path) ? 1 : 0
        if (aPinned !== bPinned) return bPinned - aPinned
      }
      return (b.lastAccessDate || 0) - (a.lastAccessDate || 0)
    })
    .slice(0, 3)
}
