import { open } from 'node:fs/promises'

export async function openAsar(path) {
  const handle = await open(path, 'r')
  try {
    const stat = await handle.stat()
    const prefix = Buffer.alloc(16)
    if ((await handle.read(prefix, 0, 16, 0)).bytesRead !== 16) throw new Error('Truncated ASAR')
    const headerSize = prefix.readUInt32LE(4)
    const jsonSize = prefix.readUInt32LE(12)
    if (jsonSize > 32 * 1024 * 1024 || jsonSize > headerSize - 8 || 8 + headerSize > stat.size) throw new Error('Invalid ASAR header size')
    const json = Buffer.alloc(jsonSize)
    if ((await handle.read(json, 0, jsonSize, 16)).bytesRead !== jsonSize) throw new Error('Truncated ASAR header')
    const header = JSON.parse(json.toString('utf8'))
    const get = name => name.split('/').reduce((node, key) => node?.files?.[key], header)
    return {
      has: name => !!get(name),
      async read(name, maxBytes = 8 * 1024 * 1024) {
        const entry = get(name)
        const offset = Number(entry?.offset)
        if (!entry || entry.unpacked || !Number.isSafeInteger(entry.size) || entry.size < 0 || entry.size > maxBytes
          || !Number.isSafeInteger(offset) || offset < 0 || 8 + headerSize + offset + entry.size > stat.size) throw new Error(`Invalid ASAR entry: ${name}`)
        const data = Buffer.alloc(entry.size)
        if ((await handle.read(data, 0, data.length, 8 + headerSize + offset)).bytesRead !== data.length) throw new Error(`Truncated ASAR entry: ${name}`)
        return data
      },
      close: () => handle.close(),
    }
  } catch (e) { await handle.close(); throw e }
}
