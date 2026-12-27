import { describe, expect, it } from 'vitest'
import { mapGitHubReleasesToNews, summarizeReleaseMarkdown } from './launcherNews'

describe('launcherNews', () => {
  it('strips markdown formatting into concise plain text', () => {
    const md = [
      '## What changed',
      '- Added [Crash Assistant](https://example.com)',
      '- Fixed `authlib-injector` skins',
      '```ts\nconsole.log("skip")\n```',
    ].join('\n')
    expect(summarizeReleaseMarkdown(md)).toBe('What changed • Added Crash Assistant • Fixed authlib-injector skins')
  })

  it('maps public YLauncher GitHub releases and skips drafts or foreign URLs', () => {
    const news = mapGitHubReleasesToNews([
      {
        tag_name: 'v1.0.9',
        name: 'YLauncher 1.0.9',
        body: '### Новогоднее оформление\n- Зимняя тема',
        draft: false,
        prerelease: false,
        published_at: '2026-11-20T10:00:00Z',
        html_url: 'https://github.com/yolokosik/Ylauncher/releases/tag/v1.0.9',
      },
      {
        tag_name: 'v1.0.10-beta',
        name: '',
        body: 'Beta fixes',
        draft: false,
        prerelease: true,
        published_at: '2026-11-25T10:00:00Z',
        html_url: 'https://github.com/yolokosik/Ylauncher/releases/tag/v1.0.10-beta',
      },
      {
        tag_name: 'v9.9.9',
        draft: true,
        html_url: 'https://github.com/yolokosik/Ylauncher/releases/tag/v9.9.9',
      },
      {
        tag_name: 'v0.0.1',
        draft: false,
        html_url: 'https://evil.example/phish',
      },
    ], '/banner.webp')

    expect(news).toHaveLength(2)
    expect(news[0]).toMatchObject({
      category: 'YLauncher',
      title: 'YLauncher 1.0.9',
      description: 'Новогоднее оформление • Зимняя тема',
      link: 'https://github.com/yolokosik/Ylauncher/releases/tag/v1.0.9',
      image: { url: '/banner.webp', width: 1200, height: 675 },
    })
    expect(news[1]).toMatchObject({
      category: 'YLauncher Beta',
      title: 'YLauncher v1.0.10-beta',
    })
  })
})
