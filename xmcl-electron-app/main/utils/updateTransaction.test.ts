import { mkdtemp, readFile, rm, writeFile } from 'fs/promises'
import { join } from 'path'
import { tmpdir } from 'os'
import { createHash, randomUUID } from 'crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { markUpdateHealthy, validatePendingUpdate } from './updateTransaction'

describe('staged update integrity and ABI', () => {
  let dir: string
  beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'ylauncher-pending-')) })
  afterEach(async () => { await rm(dir, { recursive: true, force: true }) })
  it('rejects a different Electron runtime and tampered pending files', async () => {
    const pending = join(dir, 'pending_update')
    await writeFile(pending, 'fixture')
    await writeFile(pending + '.json', JSON.stringify({ version: '1.0.7', electron: '43.5.0', sha256: createHash('sha256').update('fixture').digest('hex') }))
    await expect(validatePendingUpdate(pending, 'v1.0.7', '43.5.0')).resolves.toMatchObject({ version: '1.0.7' })
    await expect(validatePendingUpdate(pending, '1.0.7', '43.1.0')).rejects.toThrow('full installer')
    await writeFile(pending, 'changed')
    await expect(validatePendingUpdate(pending, '1.0.7', '43.5.0')).rejects.toThrow('integrity')
  })
  it('acknowledges only the matching pending version and runtime', async () => {
    const target = join(dir, 'app.asar')
    const state = { nonce: randomUUID(), version: '1.0.7', electron: '43.5.0', healthy: false }
    await writeFile(target + '.update-state.json', JSON.stringify(state))
    await markUpdateHealthy(target, '1.0.6', '43.5.0')
    expect(JSON.parse(await readFile(target + '.update-state.json', 'utf8')).healthy).toBe(false)
    await markUpdateHealthy(target, '1.0.7', '43.5.0')
    expect(JSON.parse(await readFile(target + '.update-state.json', 'utf8')).healthy).toBe(true)
  })
  it('does not acknowledge an already rolled-back transaction', async () => {
    const target = join(dir, 'app.asar')
    await writeFile(target + '.update-state.json', JSON.stringify({ nonce: randomUUID(), version: '1.0.7', electron: '43.5.0', healthy: false, rolledBack: true }))
    await markUpdateHealthy(target, '1.0.7', '43.5.0')
    expect(JSON.parse(await readFile(target + '.update-state.json', 'utf8')).healthy).toBe(false)
  })
})
