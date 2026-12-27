import { describe, expect, it } from 'vitest'
import { getAsarPlatform, isNewerRelease, parseUpdateChecksum } from './updatePolicy'

describe('YLauncher update policy', () => {
  it('accepts newer bare and v-prefixed releases without downgrading', () => {
    expect(isNewerRelease('1.0.6', 'v1.0.7')).toBe(true)
    expect(isNewerRelease('1.0.6', 'v1.0.6')).toBe(false)
    expect(isNewerRelease('1.0.6', '1.0.5')).toBe(false)
    expect(isNewerRelease('1.0.6', 'v1.0.7-beta.1')).toBe(true)
    expect(isNewerRelease('1.0.6', 'not-a-version')).toBe(false)
  })
  it('selects the same architecture-qualified ASAR for discovery and download', () => {
    expect(getAsarPlatform('windows', 'x64')).toBe('win')
    expect(getAsarPlatform('win32', 'ia32')).toBe('win-ia32')
    expect(getAsarPlatform('osx', 'arm64')).toBe('mac-arm64')
    expect(getAsarPlatform('darwin', 'arm64')).toBe('mac-arm64')
    expect(getAsarPlatform('linux', 'arm64')).toBe('linux-arm64')
  })
  it('rejects missing, malformed, or HTML checksum responses', () => {
    expect(parseUpdateChecksum('A'.repeat(64) + '\n')).toBe('a'.repeat(64))
    for (const invalid of ['', '<html>404</html>', 'abcd', 'z'.repeat(64)]) {
      expect(() => parseUpdateChecksum(invalid)).toThrow('Invalid release SHA-256')
    }
  })
})
