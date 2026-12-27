import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { openAsar } from './lib/asar.mjs'

describe('bounded ASAR inspection', () => {
  it('reads a known entry and rejects out-of-range entries', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ylauncher-asar-'))
    try {
      const content = Buffer.from('fixture')
      const json = Buffer.from(JSON.stringify({ files: { 'index.js': { offset: '0', size: content.length }, 'bad.js': { offset: '9999', size: 5 } } }))
      const aligned = Math.ceil(json.length / 4) * 4
      const prefix = Buffer.alloc(16 + aligned)
      prefix.writeUInt32LE(4, 0); prefix.writeUInt32LE(8 + aligned, 4); prefix.writeUInt32LE(4 + aligned, 8); prefix.writeUInt32LE(json.length, 12); json.copy(prefix, 16)
      const path = join(dir, 'fixture.asar'); await writeFile(path, Buffer.concat([prefix, content]))
      const archive = await openAsar(path)
      try {
        expect((await archive.read('index.js')).toString()).toBe('fixture')
        await expect(archive.read('bad.js')).rejects.toThrow('Invalid ASAR entry')
      } finally { await archive.close() }
    } finally { await rm(dir, { recursive: true, force: true }) }
  })
})
