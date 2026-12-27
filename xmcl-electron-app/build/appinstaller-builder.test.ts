import { afterEach, describe, expect, it, vi } from 'vitest'
import { getAppInstallerContent } from './appinstaller-builder'

afterEach(() => vi.unstubAllEnvs())

describe('APPX AppInstaller manifest', () => {
  it('uses the actual v-prefixed release tag and escapes the certificate subject', () => {
    vi.stubEnv('GITHUB_REF_TYPE', 'tag')
    vi.stubEnv('GITHUB_REF_NAME', 'v1.0.7')
    const xml = getAppInstallerContent('1.0.7', 'CN=YOLO & "Team"')
    expect(xml).toContain('/releases/download/v1.0.7/yolo-1.0.7-win32-x64.appx')
    expect(xml).toContain('Publisher="CN=YOLO &amp; &quot;Team&quot;"')
    expect(xml).toContain('ProcessorArchitecture="x64"')
  })
  it('keeps the version path for local builds', () => {
    vi.stubEnv('GITHUB_REF_TYPE', 'branch')
    expect(getAppInstallerContent('1.0.7', 'CN=YOLO')).toContain('/download/1.0.7/')
  })
  it('fails clearly on missing publisher or unsupported APPX version', () => {
    expect(() => getAppInstallerContent('1.0.7', '')).toThrow('publisher')
    expect(() => getAppInstallerContent('1.0.7-beta.1', 'CN=YOLO')).toThrow('numeric')
  })
})
