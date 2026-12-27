import { constants } from 'fs'
import { access, readFile, rename, writeFile } from 'fs/promises'
import { dirname } from 'path'
import { createHash, randomUUID } from 'crypto'
import { spawn } from 'child_process'
import { validateUpdateManifest } from './updatePolicy'

export async function validatePendingUpdate(pending: string, version: string, electron: string) {
  const metadata = JSON.parse(await readFile(pending + '.json', 'utf8'))
  validateUpdateManifest(metadata, version, electron)
  const actual = createHash('sha256').update(await readFile(pending)).digest('hex')
  if (!/^[a-f0-9]{64}$/.test(metadata.sha256) || actual !== metadata.sha256) throw new Error('Pending update integrity check failed')
  return { version: metadata.version as string, electron: metadata.electron as string, sha256: actual }
}

export async function startUpdateSupervisor(options: {
  target: string; pending: string; supervisor: string; version: string; electron: string
}) {
  await access(dirname(options.target), constants.W_OK)
  await access(options.supervisor, constants.R_OK)
  const metadata = await validatePendingUpdate(options.pending, options.version, options.electron)
  const config = {
    ...metadata, target: options.target, pending: options.pending,
    nonce: randomUUID(), parentPid: process.pid, executable: process.execPath,
    args: process.argv.slice(1), cwd: process.cwd(),
  }
  const child = spawn(process.execPath, [options.supervisor, Buffer.from(JSON.stringify(config)).toString('base64')], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, detached: true, stdio: ['ignore', 'pipe', 'ignore'],
  })
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => { child.kill(); reject(new Error('Update supervisor did not become ready')) }, 10000)
    let output = ''
    child.once('error', e => { clearTimeout(timer); reject(e) })
    child.once('exit', () => { clearTimeout(timer); reject(new Error('Update supervisor exited before becoming ready')) })
    child.stdout?.on('data', chunk => {
      output += chunk.toString()
      if (output.includes('ready\n')) { clearTimeout(timer); resolve() }
    })
  })
  child.stdout?.destroy()
  child.unref()
}

export async function markUpdateHealthy(target: string, version: string, electron: string) {
  const statePath = target + '.update-state.json'
  let state
  try { state = JSON.parse(await readFile(statePath, 'utf8')) } catch { return }
  if (state.version !== version || state.electron !== electron || state.rolledBack || state.healthy || !/^[a-f0-9-]{36}$/.test(state.nonce)) return
  const tmp = statePath + '.' + randomUUID()
  await writeFile(tmp, JSON.stringify({ ...state, healthy: true }), { mode: 0o600 })
  await rename(tmp, statePath)
}
