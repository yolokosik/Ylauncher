import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { createRequire } from 'node:module'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
const { runSupervisor } = createRequire(import.meta.url)('./update-supervisor.cjs')

describe('real-file ASAR transaction supervisor', () => {
  let dir, target, pending, script, config
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'YLauncher Тест & space-'))
    target = join(dir, 'app.asar'); pending = join(dir, 'pending_update'); script = join(dir, 'fake-launcher.cjs')
    await writeFile(target, 'previous-working-app')
    await writeFile(pending, 'new-app')
    await writeFile(script, `const fs=require('node:fs');const [target,state]=process.argv.slice(2);if(fs.readFileSync(target,'utf8')==='new-app'){const s=JSON.parse(fs.readFileSync(state,'utf8'));fs.writeFileSync(state,JSON.stringify({...s,healthy:true}));}`)
    config = { target, pending, executable: process.execPath, args: [script, target, target + '.update-state.json'], cwd: dir, nonce: randomUUID(), sha256: createHash('sha256').update('new-app').digest('hex'), version: '1.0.7', electron: '43.5.0', healthTimeoutMs: 2000 }
  })
  afterEach(async () => {
    // Windows holds the working directory until the relaunched test process exits.
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
  })
  it('atomically replaces a verified update and keeps the previous version', async () => {
    await expect(runSupervisor(config)).resolves.toBe('healthy')
    expect(await readFile(target, 'utf8')).toBe('new-app')
    expect(await readFile(target + '.backup', 'utf8')).toBe('previous-working-app')
  })
  it('restores the old code when the new process crashes before health acknowledgement', async () => {
    await writeFile(script, "process.exit(1)")
    await expect(runSupervisor(config)).resolves.toBe('rolled-back')
    expect(await readFile(target, 'utf8')).toBe('previous-working-app')
    expect(JSON.parse(await readFile(target + '.update-state.json', 'utf8')).rolledBack).toBe(true)
  })
  it('refuses a corrupted download without touching the working app', async () => {
    await writeFile(pending, 'tampered')
    await expect(runSupervisor(config)).rejects.toThrow('checksum')
    expect(await readFile(target, 'utf8')).toBe('previous-working-app')
  })
  it('does not steal another live update lock', async () => {
    await writeFile(target + '.update-lock', JSON.stringify({ pid: process.pid }))
    await expect(runSupervisor(config)).rejects.toThrow('already in progress')
    expect(await readFile(target, 'utf8')).toBe('previous-working-app')
  })
  it('rolls back a process that remains alive without acknowledging startup', async () => {
    await writeFile(script, "const fs=require('node:fs');if(fs.readFileSync(process.argv[2],'utf8')==='new-app')setInterval(()=>{},1000)")
    await expect(runSupervisor({ ...config, healthTimeoutMs: 350 })).resolves.toBe('rolled-back')
    expect(await readFile(target, 'utf8')).toBe('previous-working-app')
  })
})
