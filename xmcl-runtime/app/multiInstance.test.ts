import { describe, expect, it } from 'vitest'
import { extractProtocolUrl, isDatabaseLockedError, shouldYieldToPrimaryInstance } from './multiInstance'

describe('multiInstance helpers', () => {
  it('allows normal secondary launcher invocations without yielding to primary', () => {
    expect(shouldYieldToPrimaryInstance(['Ylauncher.exe'])).toBe(false)
    expect(shouldYieldToPrimaryInstance(['Ylauncher.exe', '--allow-file-access-from-files'])).toBe(false)
    expect(extractProtocolUrl(['Ylauncher.exe'])).toBeUndefined()
  })

  it('yields only when invoked with a yolo:// or xmcl:// protocol deep link', () => {
    expect(extractProtocolUrl(['Ylauncher.exe', 'yolo://launcher/auth?code=123'])).toBe('yolo://launcher/auth?code=123')
    expect(shouldYieldToPrimaryInstance(['Ylauncher.exe', 'yolo://launcher/auth?code=123'])).toBe(true)
    expect(shouldYieldToPrimaryInstance(['Ylauncher.exe', '--flag', 'xmcl://launcher/install'])).toBe(true)
  })

  it('detects SQLite busy/locked errors without misclassifying corruption errors', () => {
    expect(isDatabaseLockedError(new Error('database is locked'))).toBe(true)
    expect(isDatabaseLockedError({ code: 'SQLITE_BUSY', message: 'busy' })).toBe(true)
    expect(isDatabaseLockedError(new Error('database disk image is malformed'))).toBe(false)
    expect(isDatabaseLockedError(null)).toBe(false)
  })
})
