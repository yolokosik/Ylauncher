// Opt-in test dependencies only. No game installation, credentials or game data.
import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { basename, resolve, join } from 'node:path'

const root = resolve(process.argv[2] || '.cache/skin-java-probe')
const prefixes = ['com.mojang:authlib:', 'com.google.guava:', 'com.google.code.gson:', 'org.slf4j:slf4j-api:', 'commons-io:commons-io:', 'org.apache.commons:commons-lang3:', 'com.google.code.findbugs:', 'com.google.errorprone:', 'com.google.j2objc:', 'org.checkerframework:']
const agent = {
  version: '1.2.8',
  url: 'https://authlib-injector.yushi.moe/artifact/56/authlib-injector-1.2.8.jar',
  sha256: '9c7f4343e6c82034958ffb48c14a2cb0c85928be7283103ce17da00c6d5a7b10',
}
async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) })
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`)
  return Buffer.from(await response.arrayBuffer())
}
async function verified(url, algorithm, hash) {
  const bytes = await download(url)
  if (createHash(algorithm).update(bytes).digest('hex') !== hash) throw new Error(`Checksum mismatch: ${url}`)
  return bytes
}
const manifest = JSON.parse((await download('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json')).toString())
const sources = []
await mkdir(root, { recursive: true })
for (const version of ['1.20.1', '1.21.1']) {
  const entry = manifest.versions.find(v => v.id === version)
  if (!entry) throw new Error(`Missing version ${version}`)
  const metadata = JSON.parse((await verified(entry.url, 'sha1', entry.sha1)).toString())
  const dir = join(root, version)
  await mkdir(dir, { recursive: true })
  for (const library of metadata.libraries) {
    if (!prefixes.some(prefix => library.name.startsWith(prefix))) continue
    const artifact = library.downloads?.artifact
    if (!artifact) continue
    const bytes = await verified(artifact.url, 'sha1', artifact.sha1)
    const file = basename(artifact.path)
    await writeFile(join(dir, file), bytes)
    sources.push({ minecraft: version, name: library.name, file, url: artifact.url, sha1: artifact.sha1 })
  }
}
await writeFile(join(root, 'authlib-injector.jar'), await verified(agent.url, 'sha256', agent.sha256))
await writeFile(join(root, 'sources.json'), JSON.stringify({ libraries: sources, agent }, null, 2) + '\n')
console.log(`Verified ${sources.length} official libraries and authlib-injector ${agent.version} in ${root}`)
