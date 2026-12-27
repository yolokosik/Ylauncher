import { mkdtemp, readFile, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SettingsPersistence } from './SettingsPersistence'

describe('atomic settings backup/recovery', () => {
  let dir: string
  let store: SettingsPersistence
  beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'ylauncher-settings-')); store = new SettingsPersistence(join(dir, 'setting.json')) })
  afterEach(async () => { await rm(dir, { recursive: true, force: true }) })
  it('keeps the previous valid configuration without changing its schema', async () => {
    await store.save({ locale: 'ru', custom: true })
    await store.save({ locale: 'en', custom: true })
    expect(await store.load()).toEqual({ locale: 'en', custom: true })
    expect(JSON.parse(await readFile(store.path + '.backup', 'utf8'))).toEqual({ locale: 'ru', custom: true })
  })
  it('recovers malformed primary in memory without overwriting it on startup', async () => {
    await writeFile(store.path, '{broken')
    await writeFile(store.path + '.backup', '{"locale":"ru"}')
    expect(await store.load()).toEqual({ locale: 'ru' })
    expect(await readFile(store.path, 'utf8')).toBe('{broken')
    await store.save({ locale: 'uk' })
    expect(JSON.parse(await readFile(store.path + '.backup', 'utf8'))).toEqual({ locale: 'ru' })
  })
  it('serializes concurrent writes and keeps the last two complete snapshots', async () => {
    await Promise.all([store.save({ n: 1 }), store.save({ n: 2 }), store.save({ n: 3 })])
    expect(await store.load()).toEqual({ n: 3 })
    expect(JSON.parse(await readFile(store.path + '.backup', 'utf8'))).toEqual({ n: 2 })
  })
  it('uses defaults only when neither candidate is an object', async () => {
    await writeFile(store.path, '[]')
    await writeFile(store.path + '.backup', 'null')
    expect(await store.load()).toEqual({})
  })
})
