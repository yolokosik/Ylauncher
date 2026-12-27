import { createHash } from 'crypto'
import { mkdtemp, readFile, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ImageStorage } from '../infra/image_store'
import { persistOfflineTexture } from './offlineTexture'

describe('offline texture persistence', () => {
  let dir: string
  beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'YLauncher скин & пробел-')) })
  afterEach(async () => { await rm(dir, { recursive: true, force: true }) })
  it('owns a media-library image after its original file is deleted', async () => {
    const file = join(dir, 'skin.png')
    const bytes = Buffer.from('fixture source bytes')
    await writeFile(file, bytes)
    const url = new URL('http://launcher/media'); url.searchParams.set('path', file)
    const store = new ImageStorage(join(dir, 'images'))
    const persisted = await persistOfflineTexture(url.href, store)
    await rm(file)
    const hash = createHash('sha1').update(bytes).digest('hex')
    expect(persisted).toBe(`http://launcher/image/${hash}`)
    expect(await readFile(join(dir, 'images', hash))).toEqual(bytes)
  })
  it('decodes file URLs rather than hashing an escaped filename', async () => {
    const file = join(dir, 'скин #1.png'); await writeFile(file, 'fixture')
    const store = new ImageStorage(join(dir, 'images'))
    expect(await persistOfflineTexture(pathToFileURL(file).href, store)).toMatch(/^http:\/\/launcher\/image\/[a-f0-9]{40}$/)
  })
  it('persists PNG data URLs, retains stored images and external provider URLs', async () => {
    const store = { addImage: vi.fn(async () => 'http://launcher/image/' + 'a'.repeat(40)) }
    await persistOfflineTexture('data:image/png;base64,aGVsbG8=', store)
    expect(store.addImage).toHaveBeenCalledWith(Buffer.from('hello'))
    expect(await persistOfflineTexture('http://launcher/image/' + 'a'.repeat(40), store)).toBe('http://launcher/image/' + 'a'.repeat(40))
    expect(await persistOfflineTexture('https://textures.example/skin.png', store)).toBe('https://textures.example/skin.png')
    expect(store.addImage).toHaveBeenCalledTimes(1)
  })
  it('rejects unsupported or malformed launcher-local references', async () => {
    const store = { addImage: vi.fn() }
    await expect(persistOfflineTexture('http://launcher/media', store)).rejects.toThrow('path')
    await expect(persistOfflineTexture('http://launcher/other', store)).rejects.toThrow('Unsupported')
    await expect(persistOfflineTexture('data:text/html;base64,aGVsbG8=', store)).rejects.toThrow('PNG')
    expect(store.addImage).not.toHaveBeenCalled()
  })
})
