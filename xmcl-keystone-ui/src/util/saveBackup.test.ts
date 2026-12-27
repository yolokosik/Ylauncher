import { describe, expect, it } from 'vitest'
import { buildSaveBackupPath, sanitizeBackupName } from './saveBackup'

describe('saveBackup', () => {
  it('sanitizes unsafe path characters from world names', () => {
    expect(sanitizeBackupName('My:World/Test?*...')).toBe('My_World_Test__')
    expect(sanitizeBackupName('   ')).toBe('world')
  })

  it('builds a timestamped Windows backup zip path inside backups/saves', () => {
    const target = buildSaveBackupPath(
      'C:\\Users\\Player\\YLauncher\\instances\\Survival\\',
      'Main World',
      new Date(2026, 10, 28, 16, 5, 9),
    )
    expect(target).toEqual({
      directory: 'C:\\Users\\Player\\YLauncher\\instances\\Survival\\backups\\saves',
      fileName: 'Main World-2026-11-28_16-05-09.zip',
      fullPath: 'C:\\Users\\Player\\YLauncher\\instances\\Survival\\backups\\saves\\Main World-2026-11-28_16-05-09.zip',
    })
  })

  it('builds a POSIX backup zip path when instancePath uses forward slashes', () => {
    const target = buildSaveBackupPath(
      '/home/player/instances/Fabric',
      'Skyblock',
      new Date(2026, 0, 2, 3, 4, 5),
    )
    expect(target.fullPath).toBe('/home/player/instances/Fabric/backups/saves/Skyblock-2026-01-02_03-04-05.zip')
  })
})
