export interface SaveBackupTarget {
  directory: string
  fileName: string
  fullPath: string
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function sanitizeBackupName(name: string): string {
  const withoutControls = Array.from(name.trim(), ch => (ch.charCodeAt(0) < 32 ? '_' : ch)).join('')
  const cleaned = withoutControls
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\.+$/g, '')
    .trim()
  return cleaned || 'world'
}

export function buildSaveBackupPath(
  instancePath: string,
  saveName: string,
  now = new Date(),
): SaveBackupTarget {
  const useBackslash = instancePath.includes('\\') && !instancePath.includes('/')
  const sep = useBackslash ? '\\' : '/'
  const trimmedRoot = instancePath.replace(/[\\/]+$/, '')
  const directory = `${trimmedRoot}${sep}backups${sep}saves`
  const stamp = [
    `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`,
    `${pad2(now.getHours())}-${pad2(now.getMinutes())}-${pad2(now.getSeconds())}`,
  ].join('_')
  const fileName = `${sanitizeBackupName(saveName)}-${stamp}.zip`
  return {
    directory,
    fileName,
    fullPath: `${directory}${sep}${fileName}`,
  }
}
