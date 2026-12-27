import newYearCabinUrl from '@/assets/new-year-cabin.webp'
import valleyUrl from '@/assets/ylauncher-valley.webp'
import { useDesignPreview } from './designPreview'
import useSWRV from 'swrv'
import { useSWRVConfig } from './swrvConfig'

export interface LauncherNews {
  category: string
  image: {
    url: string
    width: number
    height: number
  }
  date: string
  title: string
  description: string
  link: string
}

export interface GitHubReleaseItem {
  tag_name?: string
  name?: string | null
  body?: string | null
  draft?: boolean
  prerelease?: boolean
  published_at?: string | null
  created_at?: string | null
  html_url?: string
}

const YLAUNCHER_RELEASES_API = 'https://api.github.com/repos/yolokosik/Ylauncher/releases?per_page=8'
const ALLOWED_LINK_PREFIX = 'https://github.com/yolokosik/Ylauncher'

export function summarizeReleaseMarkdown(markdown: string, maxLength = 220): string {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/[`*_~>|]/g, '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (plain.length <= maxLength) {
    return plain
  }
  return `${plain.slice(0, maxLength - 1).trimEnd()}…`
}

export function mapGitHubReleasesToNews(
  releases: readonly GitHubReleaseItem[],
  fallbackImageUrl: string,
): LauncherNews[] {
  const result: LauncherNews[] = []
  for (const release of releases) {
    if (!release || release.draft) continue
    const link = typeof release.html_url === 'string' && release.html_url.startsWith(ALLOWED_LINK_PREFIX)
      ? release.html_url
      : ''
    if (!link) continue

    const tag = (release.tag_name || '').trim()
    const title = (release.name || '').trim() || (tag ? `YLauncher ${tag}` : 'YLauncher')
    const date = release.published_at || release.created_at || new Date(0).toISOString()
    const description = summarizeReleaseMarkdown(release.body || '')

    result.push({
      category: release.prerelease ? 'YLauncher Beta' : 'YLauncher',
      image: {
        url: fallbackImageUrl,
        width: 1200,
        height: 675,
      },
      date,
      title,
      description,
      link,
    })
  }
  return result
}

export function useLauncherNews() {
  const { newYear } = useDesignPreview()
  const { data, error, isValidating, mutate } = useSWRV('/ylauncher-releases-news', async () => {
    try {
      const resp = await fetch(YLAUNCHER_RELEASES_API, {
        headers: {
          Accept: 'application/vnd.github+json',
        },
      })
      if (!resp.ok) {
        return [] as GitHubReleaseItem[]
      }
      const payload = await resp.json()
      return Array.isArray(payload) ? payload as GitHubReleaseItem[] : []
    } catch {
      return [] as GitHubReleaseItem[]
    }
  }, useSWRVConfig())

  const news = computed<LauncherNews[]>(() => {
    const banner = newYear.value ? newYearCabinUrl : valleyUrl
    return mapGitHubReleasesToNews(data.value || [], banner)
  })

  return {
    news,
    isValidating,
    mutate,
    error,
  }
}
