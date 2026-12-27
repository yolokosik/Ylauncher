import { mkdtemp, mkdir, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join, resolve } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { missing } from '../../util/fs'
import { resolveExportSaveSource } from './exportSaveSource'

describe('resolveExportSaveSource', () => {
  const tempDirs: string[] = []

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map(dir => rm(dir, { recursive: true, force: true })))
  })

  it('resolves a bare world folder name inside saves/', async () => {
    const root = await mkdtemp(join(tmpdir(), 'ylauncher-save-src-'))
    tempDirs.push(root)
    const worldDir = join(root, 'saves', 'MyWorld')
    await mkdir(worldDir, { recursive: true })
    await writeFile(join(worldDir, 'level.dat'), 'dummy')

    const found = await resolveExportSaveSource(root, 'MyWorld', missing)
    expect(found).toBe(resolve(worldDir))
  })

  it('supports legacy relative saves/<name> and absolute paths inside the instance', async () => {
    const root = await mkdtemp(join(tmpdir(), 'ylauncher-save-src-'))
    tempDirs.push(root)
    const worldDir = join(root, 'saves', 'LegacyWorld')
    await mkdir(worldDir, { recursive: true })

    expect(await resolveExportSaveSource(root, 'saves/LegacyWorld', missing)).toBe(resolve(worldDir))
    expect(await resolveExportSaveSource(root, worldDir, missing)).toBe(resolve(worldDir))
  })

  it('rejects path traversal outside the instance directory', async () => {
    const root = await mkdtemp(join(tmpdir(), 'ylauncher-save-src-'))
    tempDirs.push(root)
    const instanceDir = join(root, 'instance')
    const outsideFile = join(root, 'secret.txt')
    await mkdir(join(instanceDir, 'saves'), { recursive: true })
    await writeFile(outsideFile, 'secret')

    expect(await resolveExportSaveSource(instanceDir, '../../secret.txt', missing)).toBeUndefined()
    expect(await resolveExportSaveSource(instanceDir, outsideFile, missing)).toBeUndefined()
  })
})
