import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export function secretFindings(text) {
  const patterns = [
    ['private-key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----\r?\n[A-Za-z0-9+/=\r\n]{64,}/g],
    ['github-token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/g],
    ['aws-key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g],
    ['service-token', /\bsk-(?:proj-)?[A-Za-z0-9_-]{30,}\b/g],
  ]
  return patterns.flatMap(([kind, regex]) => [...text.matchAll(regex)].map(match => ({ kind, line: text.slice(0, match.index).split('\n').length })))
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (['node_modules', '.git', 'dist', 'output', '.cache'].includes(entry.name)) return []
    const path = resolve(dir, entry.name)
    return entry.isDirectory() ? walk(path) : entry.isFile() ? [path] : []
  })
}

export function scanRepository({ cwd = process.cwd(), staged = false } = {}) {
  let paths, tracked = false
  try {
    const args = staged ? ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'] : ['ls-files', '-z']
    paths = execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'ignore'] }).toString().split('\0').filter(Boolean)
    tracked = true
  } catch {
    if (staged) throw new Error('Staged scanning requires a Git repository')
    paths = walk(cwd).map(path => relative(cwd, path))
  }
  const findings = []
  for (const path of paths) {
    if (tracked && /(?:^|\/)\.env(?:\.|$)/.test(path) && !path.endsWith('.example')) findings.push({ path, kind: 'tracked-local-env', line: 1 })
    if (!/\.(?:[cm]?[jt]sx?|vue|json|ya?ml|md|sh|ps1|env|pem|key|txt)$/.test(path)) continue
    if (!tracked && /(?:^|\/)\.env(?:\.|$)/.test(path) && !path.endsWith('.example')) continue
    if (!staged && !existsSync(resolve(cwd, path))) continue
    const content = staged ? execFileSync('git', ['show', `:${path}`], { cwd, maxBuffer: 16 * 1024 * 1024 }) : readFileSync(resolve(cwd, path))
    if (content.includes(0)) continue
    findings.push(...secretFindings(content.toString('utf8')).map(f => ({ path, ...f })))
  }
  return findings
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const findings = scanRepository({ staged: process.argv.includes('--staged') })
    for (const f of findings) console.error(`${f.path}:${f.line}: ${f.kind} (value omitted)`)
    if (findings.length) process.exitCode = 1
    else console.log('Secret scan passed for current text sources (not a full history/binary audit).')
  } catch (e) { console.error(e.message); process.exitCode = 1 }
}
