/** Best-effort local export redaction. The user must still review a report before sharing. */
export function redactDiagnostics(input: string, privatePaths: string[] = []): string {
  let text = input.replace(/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g, '[REDACTED PRIVATE KEY]')
  const secretNames = 'access[_-]?token|refresh[_-]?token|id[_-]?token|client[_-]?secret|client[_-]?token|api[_-]?key|password|passwd|authorization|cookie|set-cookie|x-api-key|session[_-]?id'
  // JSON-quoted fields, plain key=value logs, headers and URL query parameters.
  text = text.replace(new RegExp(`(["'](?:${secretNames})["']\\s*:\\s*)"(?:\\\\.|[^"\\\\])*"`, 'gi'), '$1"[REDACTED]"')
  text = text.replace(/^(\s*(?:cookie|set-cookie)\s*:\s*).*$/gim, '$1[REDACTED]')
  text = text.replace(/(\bauthorization\s*[:=]\s*)(?:Bearer|DPoP|Basic)\s+[^\s,;"']+/gi, '$1[REDACTED]')
  text = text.replace(new RegExp(`([?&](?:${secretNames}|token|code)=)[^&#\\s"']*`, 'gi'), '$1[REDACTED]')
  text = text.replace(new RegExp(`(\\b(?:${secretNames})\\s*[:=]\\s*)(?:"[^"\\r\\n]*"|'[^'\\r\\n]*'|[^\\s,;]+)`, 'gi'), '$1[REDACTED]')
  text = text.replace(/\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|sk-(?:proj-)?[A-Za-z0-9_-]{24,})\b/g, '[REDACTED TOKEN]')
  text = text.replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[REDACTED JWT]')
  text = text.replace(/(https?:\/\/)[^\s/@]+:[^\s/@]+@/gi, '$1[REDACTED]@')
  text = text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED EMAIL]')
  const paths = [...new Set(privatePaths.filter(p => p.length > 3).flatMap(p => [p, p.replace(/\\/g, '/'), p.replace(/\\/g, '\\\\')]))]
    .sort((a, b) => b.length - a.length)
  for (const path of paths) text = text.split(path).join('[PRIVATE PATH]')
  return text
}
