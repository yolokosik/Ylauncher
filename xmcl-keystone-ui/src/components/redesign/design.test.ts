import { describe, expect, it } from 'vitest'
import type { Instance } from '@xmcl/instance'
import { getDesignCopy } from './copy'
import { instanceNavigation, primaryNavigation } from './navigation'
import {
  filterDesignInstances,
  formatInstanceLoaderSummary,
  getAvailableLoaderFilters,
  getInstanceLoaderInfo,
  recentDesignInstances,
} from './instances'

const instances = [
  { name: 'Творческий мир', runtime: { minecraft: '1.21.1', forge: '52.0.1', optifine: 'HD_U_J1' }, path: 'creative', lastAccessDate: 1 },
  { name: 'Выживание', runtime: { minecraft: '1.20.1', fabricLoader: '0.16.9' }, path: 'fabric', lastAccessDate: 3 },
  { name: 'Minecraft', runtime: { minecraft: '1.21.4' }, path: 'vanilla', lastAccessDate: 2 },
  { name: 'Old world', runtime: { minecraft: '1.12.2', labyMod: '4.2.0' }, path: 'old', lastAccessDate: 0 },
] as unknown as Instance[]

describe('YLauncher design view models', () => {
  it('finds Cyrillic names without regard to case', () => expect(filterDesignInstances(instances, ' ТВОРЧЕСКИЙ ').map(i => i.path)).toEqual(['creative']))
  it('finds a Minecraft version', () => expect(filterDesignInstances(instances, '1.20.1').map(i => i.path)).toEqual(['fabric']))
  it('finds instances by modloader name even when not in instance title', () => {
    expect(filterDesignInstances(instances, 'fabric').map(i => i.path)).toEqual(['fabric'])
    expect(filterDesignInstances(instances, 'optifine').map(i => i.path)).toEqual(['creative'])
    expect(filterDesignInstances(instances, 'labymod').map(i => i.path)).toEqual(['old'])
  })
  it('filters by loader chip and pinned state and sorts cleanly', () => {
    expect(filterDesignInstances(instances, '', { loader: 'vanilla' }).map(i => i.path)).toEqual(['vanilla'])
    expect(filterDesignInstances(instances, '', { loader: 'forge' }).map(i => i.path)).toEqual(['creative'])
    expect(filterDesignInstances(instances, '', { pinnedPaths: ['old'], sortBy: 'recent' }).map(i => i.path)).toEqual(['old', 'fabric', 'vanilla', 'creative'])
    expect(filterDesignInstances(instances, '', { pinnedPaths: ['old'], onlyPinned: true }).map(i => i.path)).toEqual(['old'])
    expect(filterDesignInstances(instances, '', { sortBy: 'version' }).map(i => i.path)).toEqual(['vanilla', 'creative', 'fabric', 'old'])
  })
  it('extracts full loader info including OptiFine and LabyMod', () => {
    expect(getInstanceLoaderInfo(instances[0]).badges.map(b => b.key)).toEqual(['forge', 'optifine'])
    expect(formatInstanceLoaderSummary(instances[0])).toBe('Forge 52.0.1 + OptiFine HD_U_J1')
    expect(formatInstanceLoaderSummary(instances[2], 'Vanilla')).toBe('Vanilla')
    expect(getAvailableLoaderFilters(instances)).toEqual(['vanilla', 'fabric', 'forge', 'optifine', 'labymod'])
  })
  it('returns all real instances for an empty search', () => expect(filterDesignInstances(instances, '')).toEqual(instances))
  it('never invents an instance for a missing result', () => expect(filterDesignInstances(instances, 'missing')).toEqual([]))
  it('orders the most recent three without mutating shared state', () => {
    const original = [...instances]
    expect(recentDesignInstances(instances).map(i => i.path)).toEqual(['fabric', 'vanilla', 'creative'])
    expect(recentDesignInstances(instances, ['old']).map(i => i.path)).toEqual(['old', 'fabric', 'vanilla'])
    expect(instances).toEqual(original)
  })
  it('supports an empty library', () => expect(recentDesignInstances([])).toEqual([]))
  it('includes all existing instance navigation destinations and query modes', () => {
    expect(instanceNavigation.map(i => i.to)).toEqual(['/mods', '/resourcepacks', '/shaderpacks', '/save?source=remote', '/blueprints?source=market'])
  })
  it('has distinct stable primary destinations', () => expect(primaryNavigation.map(i => i.to)).toEqual(['/', '/library', '/store']))
  it('supports Russian regional locales and an explicit English fallback', () => {
    expect(getDesignCopy('ru-RU').library).toBe('Моя библиотека')
    expect(getDesignCopy('en').library).toBe('My library')
    expect(getDesignCopy('de').library).toBe('My library')
  })
})
