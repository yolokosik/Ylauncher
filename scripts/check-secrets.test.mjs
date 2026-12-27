import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { scanRepository, secretFindings } from './check-secrets.mjs'

describe('source and staged secret scanner', () => {
  it('returns locations, never credential values', () => {
    const token = ['gh', 'p_', 'A'.repeat(36)].join('')
    expect(secretFindings('const credential = "' + token + '"')).toEqual([{ kind: 'github-token', line: 1 }])
  })
  it('scans the actual Git index even when a staged secret was removed from the working file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ylauncher-index-'))
    try {
      execFileSync('git', ['init', '-q'], { cwd: dir })
      writeFileSync(join(dir, 'config.js'), 'const token = "' + ['gh', 'p_', 'B'.repeat(36)].join('') + '"')
      execFileSync('git', ['add', 'config.js'], { cwd: dir })
      writeFileSync(join(dir, 'config.js'), '// clean working copy')
      expect(scanRepository({ cwd: dir, staged: true })).toMatchObject([{ path: 'config.js', kind: 'github-token' }])
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})
