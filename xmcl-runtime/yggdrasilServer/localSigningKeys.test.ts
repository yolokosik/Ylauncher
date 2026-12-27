import { mkdtemp, readFile, rm, stat, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { sign, verify } from 'crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { loadLocalSigningKeys } from './localSigningKeys'

describe('per-install offline texture signing identity', () => {
  let dir: string
  beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'ylauncher-key-')) })
  afterEach(async () => { await rm(dir, { recursive: true, force: true }) })
  it('persists one identity across concurrent creation/restart and verifies signatures', async () => {
    const [first, second] = await Promise.all([loadLocalSigningKeys(dir), loadLocalSigningKeys(dir)])
    const restored = await loadLocalSigningKeys(dir)
    expect(first.publicKey).toBe(second.publicKey)
    expect(restored.publicKey).toBe(first.publicKey)
    const payload = Buffer.from('local-texture-fixture')
    expect(verify('RSA-SHA1', payload, restored.publicKey, sign('RSA-SHA1', payload, first.privateKey))).toBe(true)
    if (process.platform !== 'win32') expect((await stat(join(dir, 'offline-yggdrasil-private.pem'))).mode & 0o777).toBe(0o600)
  })
  it('does not silently replace an existing damaged key', async () => {
    const path = join(dir, 'offline-yggdrasil-private.pem')
    await writeFile(path, 'damaged-local-key')
    await expect(loadLocalSigningKeys(dir)).rejects.toThrow()
    expect(await readFile(path, 'utf8')).toBe('damaged-local-key')
  })
})
