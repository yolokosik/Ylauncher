import { readFile, readdir, stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { gunzip } from 'node:zlib'
import { openAsar } from './lib/asar.mjs'

export async function verifyRelease(directory, platform = process.platform) {
  const pkg = JSON.parse(await readFile(new URL('../xmcl-electron-app/package.json', import.meta.url), 'utf8'))
  const manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8'))
  if (manifest.version !== pkg.version || manifest.electron !== pkg.devDependencies.electron) throw new Error('Release manifest/version/runtime mismatch')
  const names = await readdir(directory)
  const asars = names.filter(n => /^app-.*\.asar$/.test(n))
  if (!asars.length) throw new Error('No incremental ASAR assets')
  const entries = (await readdir(new URL('../xmcl-keystone-ui/src/', import.meta.url))).filter(n => n.endsWith('.html'))
  for (const name of asars) {
    const bytes = await readFile(join(directory, name))
    const expected = (await readFile(join(directory, name + '.sha256'), 'utf8')).trim()
    if (!/^[a-f0-9]{64}$/.test(expected) || createHash('sha256').update(bytes).digest('hex') !== expected) throw new Error(`Checksum mismatch: ${name}`)
    if (!(await promisify(gunzip)(await readFile(join(directory, name + '.gz')))).equals(bytes)) throw new Error(`Gzip does not match ASAR: ${name}`)
    const asar = await openAsar(join(directory, name))
    try {
      const internal = JSON.parse((await asar.read('package.json')).toString('utf8'))
      if (internal.version !== pkg.version || !asar.has('index.js')) throw new Error(`Invalid application package: ${name}`)
      for (const entry of entries) if (!asar.has(`renderer/${entry}`)) throw new Error(`Missing renderer/${entry}: ${name}`)
      if (!asar.has('koffi.node')) throw new Error(`Missing native Koffi module: ${name}`)
    } finally { await asar.close() }
  }
  for (const name of names.filter(n => n.endsWith('-unpacked'))) {
    const resources = join(directory, name, 'resources')
    const actual = await readFile(join(resources, 'update-supervisor.cjs'))
    const expected = await readFile(new URL('../xmcl-electron-app/main/update-supervisor.cjs', import.meta.url))
    if (!actual.equals(expected)) throw new Error(`Missing or stale update supervisor: ${name}`)
    await stat(join(directory, name, 'LICENSES.chromium.html'))
  }
  if (platform === 'win32') {
    for (const name of [`yolo-${pkg.version}-win32-x64.exe`, `yolo-${pkg.version}-win32-x64.zip`, `yolo-${pkg.version}-win32-ia32.zip`, 'latest.yml']) {
      if (!(await stat(join(directory, name))).isFile()) throw new Error(`Missing Windows release asset: ${name}`)
    }
    for (const arch of ['win', 'win-ia32']) if (!names.includes(`app-${pkg.version}-${arch}.asar`)) throw new Error(`Missing ${arch} ASAR`)
  }
  return { version: pkg.version, electron: manifest.electron, asars: asars.length, rendererEntries: entries.length }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  verifyRelease(resolve(process.argv[2] || 'xmcl-electron-app/build/output'), process.argv[3] || process.platform)
    .then(result => console.log('Release structure verified:', JSON.stringify(result)), error => { console.error(error.message); process.exitCode = 1 })
}
