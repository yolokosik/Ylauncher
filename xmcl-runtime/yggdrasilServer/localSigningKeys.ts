import { createPrivateKey, createPublicKey, generateKeyPair, randomUUID } from 'crypto'
import { link, mkdir, readFile, unlink, writeFile } from 'fs/promises'
import { join } from 'path'
import { promisify } from 'util'

/** This identity belongs only to the local offline texture server, never Microsoft/Xbox. */
export async function loadLocalSigningKeys(appDataPath: string) {
  const path = join(appDataPath, 'offline-yggdrasil-private.pem')
  let pem: string
  try {
    pem = await readFile(path, 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    const generated = await promisify(generateKeyPair)('rsa', {
      modulusLength: 4096,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    })
    await mkdir(appDataPath, { recursive: true })
    const temp = path + '.' + randomUUID()
    try {
      await writeFile(temp, generated.privateKey, { mode: 0o600, flag: 'wx' })
      try { await link(temp, path) } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
      }
    } finally { await unlink(temp).catch(() => {}) }
    pem = await readFile(path, 'utf8')
  }
  // A malformed existing key is an explicit error, not an excuse to destroy it.
  const privateKey = createPrivateKey(pem)
  if (privateKey.asymmetricKeyType !== 'rsa') throw new Error('Local texture server requires an RSA signing key')
  return {
    privateKey,
    publicKey: createPublicKey(privateKey).export({ format: 'pem', type: 'spki' }).toString(),
  }
}
