/**
 * Helpers for coordinating multiple concurrent YLauncher processes.
 *
 * Normal user launches are allowed to run side-by-side in independent
 * windows/processes. Only deep-link protocol activations (`yolo://`, `xmcl://`)
 * yield to an already-running primary instance so clicking an auth/install link
 * does not open an extra empty launcher window.
 */

export function extractProtocolUrl(argv: readonly string[]): string | undefined {
  for (let i = argv.length - 1; i >= 1; i--) {
    const arg = argv[i]
    if (!arg || arg.startsWith('-')) continue
    if (arg.startsWith('yolo://') || arg.startsWith('xmcl://')) {
      return arg
    }
  }
  return undefined
}

export function shouldYieldToPrimaryInstance(argv: readonly string[]): boolean {
  return extractProtocolUrl(argv) !== undefined
}

export function isDatabaseLockedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const candidate = error as { message?: unknown; code?: unknown; errstr?: unknown }
  const text = `${String(candidate.message ?? '')} ${String(candidate.code ?? '')} ${String(candidate.errstr ?? '')}`.toLowerCase()
  return (
    text.includes('database is locked')
    || text.includes('database table is locked')
    || text.includes('sqlite_busy')
    || text.includes('ebusy')
  )
}
