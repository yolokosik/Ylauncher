import { gt, valid } from 'semver'

export function isNewerRelease(current: string, candidate: string) {
  const from = valid(current)
  const to = valid(candidate)
  return !!from && !!to && gt(to, from)
}

export function getAsarPlatform(platform: string, arch: string) {
  const base = platform === 'windows' || platform === 'win32'
    ? 'win'
    : platform === 'osx' || platform === 'darwin' ? 'mac' : 'linux'
  return base + (arch === 'arm64' ? '-arm64' : arch === 'ia32' ? '-ia32' : '')
}

export function parseUpdateChecksum(value: string) {
  const hash = value.trim().toLowerCase()
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error('Invalid release SHA-256 checksum')
  return hash
}

export function validateUpdateManifest(value: unknown, version: string, electron: string) {
  const manifest = value as { version?: unknown; electron?: unknown } | null
  if (!manifest || typeof manifest.version !== 'string' || typeof manifest.electron !== 'string'
    || valid(manifest.version) !== valid(version) || !valid(version) || !valid(manifest.electron)) {
    throw new Error('Invalid or mismatched release manifest')
  }
  if (manifest.electron !== electron) throw new Error('A full installer is required for a different Electron runtime')
  return { version: valid(manifest.version)!, electron: manifest.electron }
}
