import { describe, expect, it } from 'vitest'
import { redactDiagnostics } from './redactDiagnostics'

describe('diagnostic export redaction', () => {
  it('redacts JSON credentials, headers, query parameters, cookies, and JWTs', () => {
    const text = '{"accessToken":"access-secret","refresh_token":"refresh-secret","password":"secret-pass"}\nAuthorization: Bearer secret-bearer\nCookie: sid=secret-cookie; other=second-cookie\nhttps://host/path?token=secret-query&code=secret-code\neyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyIn0.signature'
    const result = redactDiagnostics(text)
    for (const secret of ['access-secret', 'refresh-secret', 'secret-pass', 'secret-bearer', 'secret-cookie', 'second-cookie', 'secret-query', 'secret-code', 'eyJhbGci']) expect(result).not.toContain(secret)
    expect(result).toContain('[REDACTED]')
  })
  it('removes known private paths, URL passwords, email addresses and PEM blocks', () => {
    const input = 'C:\\Users\\Тест User\\game\\log\nhttps://name:secret@host/path user@example.test\n-----BEGIN PRIVATE KEY-----\nfixture-only\n-----END PRIVATE KEY-----'
    const output = redactDiagnostics(input, ['C:\\Users\\Тест User'])
    expect(output).not.toContain('Тест User')
    expect(output).not.toContain('secret@')
    expect(output).not.toContain('user@example.test')
    expect(output).not.toContain('fixture-only')
  })
  it('keeps useful error types, versions, timing and stack locations', () => {
    expect(redactDiagnostics('HTTP 503; version=1.0.7; ENOSPC at install.ts:42')).toBe('HTTP 503; version=1.0.7; ENOSPC at install.ts:42')
  })
})
