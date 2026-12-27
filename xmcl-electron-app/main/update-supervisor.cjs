// Runs outside app.asar under ELECTRON_RUN_AS_NODE. No dependencies, shell or elevation.
const fs = require('node:fs/promises')
const { constants } = require('node:fs')
const crypto = require('node:crypto')
const path = require('node:path')
const { spawn } = require('node:child_process')
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const hash = async file => crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex')

async function runSupervisor(config) {
  const { target, pending, executable, args, cwd, nonce, sha256, version, electron } = config
  if (!path.isAbsolute(target) || path.basename(target) !== 'app.asar' || !path.isAbsolute(pending)
    || !path.isAbsolute(executable) || !Array.isArray(args) || !args.every(a => typeof a === 'string')
    || !/^[a-f0-9-]{36}$/.test(nonce) || !/^[a-f0-9]{64}$/.test(sha256)) throw new Error('Invalid updater transaction')
  const lock = target + '.update-lock'
  const backup = target + '.backup'
  const stage = target + '.new-' + nonce
  const state = target + '.update-state.json'
  const alive = pid => { try { process.kill(pid, 0); return true } catch (e) { return e.code !== 'ESRCH' } }
  let child
  let swapped = false
  let ownsLock = false
  const replace = async (from, to) => {
    for (let attempt = 0; ; attempt++) {
      try { await fs.rename(from, to); return } catch (e) {
        if (attempt >= 30 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e
        await sleep(100)
      }
    }
  }
  const writeState = async value => {
    const tmp = state + '.' + nonce
    await fs.writeFile(tmp, JSON.stringify(value), { mode: 0o600 })
    await replace(tmp, state)
  }
  const launch = () => {
    const env = { ...process.env }
    delete env.ELECTRON_RUN_AS_NODE
    const launched = spawn(executable, args, { cwd, env, detached: true, stdio: 'ignore' })
    launched.unref()
    return launched
  }
  try {
    try { await fs.writeFile(lock, JSON.stringify({ pid: process.pid }), { flag: 'wx', mode: 0o600 }); ownsLock = true } catch (e) {
      if (e.code !== 'EEXIST') throw e
      const prior = JSON.parse(await fs.readFile(lock, 'utf8'))
      if (!Number.isInteger(prior.pid) || alive(prior.pid)) throw new Error('An update is already in progress')
      await fs.unlink(lock)
      await fs.writeFile(lock, JSON.stringify({ pid: process.pid }), { flag: 'wx', mode: 0o600 })
      ownsLock = true
    }
    // Validate before acknowledging readiness: the parent must not quit if the
    // download is damaged or the installation directory cannot stage an update.
    if (await hash(pending) !== sha256) throw new Error('Pending update checksum mismatch')
    await fs.copyFile(pending, stage, constants.COPYFILE_EXCL)
    if (await hash(stage) !== sha256) throw new Error('Staged update checksum mismatch')
    if (config.onReady) config.onReady()
    for (let attempts = 0; config.parentPid && alive(config.parentPid); attempts++) {
      if (attempts >= 300) throw new Error('Launcher did not exit; update was not installed')
      await sleep(100)
    }
    const backupStage = backup + '.' + nonce
    await fs.copyFile(target, backupStage)
    await replace(backupStage, backup)
    await writeState({ nonce, version, electron, healthy: false })
    await replace(stage, target)
    swapped = true
    child = launch()
    let exited = false
    let spawnError
    child.once('exit', () => { exited = true })
    child.once('error', error => { spawnError = error; exited = true })
    const deadline = Date.now() + (config.healthTimeoutMs || 60000)
    while (Date.now() < deadline) {
      let health
      try { health = JSON.parse(await fs.readFile(state, 'utf8')) } catch { /* Atomic write may not have happened yet. */ }
      if (health?.nonce === nonce && health.healthy === true && health.version === version) {
        await fs.unlink(pending).catch(() => {})
        await fs.unlink(pending + '.json').catch(() => {})
        return 'healthy'
      }
      if (exited) throw spawnError || new Error('Updated launcher exited before becoming healthy')
      await sleep(100)
    }
    throw new Error('Updated launcher did not report a healthy startup')
  } catch (error) {
    if (swapped) {
      // Kill only the child created by this transaction, never by executable name.
      if (child && child.exitCode === null) {
        child.kill()
        await Promise.race([new Promise(resolve => child.once('exit', resolve)), sleep(3000)])
      }
      const restore = target + '.restore-' + nonce
      await fs.copyFile(backup, restore)
      await replace(restore, target)
      await writeState({ nonce, version, electron, healthy: false, rolledBack: true, reason: 'startup-failed' })
      const previous = launch()
      previous.on('error', () => {})
      return 'rolled-back'
    }
    throw error
  } finally {
    await fs.unlink(stage).catch(() => {})
    if (ownsLock) await fs.unlink(lock).catch(() => {})
  }
}

module.exports = { runSupervisor }
if (require.main === module) {
  const config = JSON.parse(Buffer.from(process.argv[2], 'base64').toString('utf8'))
  config.onReady = () => { process.stdout.write('ready\n'); process.stdout.end() }
  runSupervisor(config).then(() => process.exit(0), () => process.exit(1))
}
