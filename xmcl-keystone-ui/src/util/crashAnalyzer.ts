export type CrashDiagnosisKind =
  | 'out_of_memory'
  | 'java_version'
  | 'mod_conflict'
  | 'graphics_driver'
  | 'invalid_jvm_arg'
  | 'authlib_injector'

export type CrashActionRoute = '/base-setting' | '/mods' | '/me'

export interface CrashDiagnosis {
  kind: CrashDiagnosisKind
  severity: 'error' | 'warning'
  actionRoute?: CrashActionRoute
  requiredJava?: number
  suspects?: string[]
}

function extractSuspectMods(combined: string): string[] {
  const found = new Set<string>()

  // Match .jar mod filenames in stacktraces/loader reports
  const jarPattern = /\b([a-zA-Z0-9._+-]{2,64}\.jar)\b/g
  for (const match of combined.matchAll(jarPattern)) {
    const file = match[1]
    if (/^(minecraft|client|server|forge|neoforge|fabric-loader|quilt-loader|guava|gson|netty|lwjgl|authlib|log4j|asm)/i.test(file)) {
      continue
    }
    found.add(file)
    if (found.size >= 5) break
  }

  // Match Fabric / Forge explicit mod IDs in resolution errors
  const modIdPatterns = [
    /Mod '([^']{2,48})'\s*\(([a-z0-9_-]{2,48})\)/gi,
    /from mod ([a-z0-9_-]{2,48})/gi,
    /Mod ID:\s*'([a-z0-9_-]{2,48})'/gi,
    /Suspected Mods:\s*([^\n\r]+)/gi,
  ]

  for (const pattern of modIdPatterns) {
    for (const match of combined.matchAll(pattern)) {
      const candidate = (match[2] || match[1] || '').trim()
      if (!candidate || /^(minecraft|java|fabricloader|forge|neoforge|none|unknown)$/i.test(candidate)) {
        continue
      }
      if (candidate.includes(',')) {
        for (const part of candidate.split(',').map(s => s.trim()).filter(Boolean)) {
          if (!/^(minecraft|java|none|unknown)$/i.test(part)) {
            found.add(part)
            if (found.size >= 5) break
          }
        }
      } else {
        found.add(candidate)
      }
      if (found.size >= 5) break
    }
    if (found.size >= 5) break
  }

  return [...found].slice(0, 5)
}

function detectRequiredJava(combined: string): number | undefined {
  const classVersionMatch = /class file version (\d+)\.0/i.exec(combined)
  if (classVersionMatch) {
    const major = Number(classVersionMatch[1])
    if (major >= 45 && major <= 80) {
      return major - 44
    }
  }
  const explicitMatch = /requires? Java (\d{1,2})\b/i.exec(combined)
  if (explicitMatch) {
    const version = Number(explicitMatch[1])
    if (version >= 8 && version <= 30) {
      return version
    }
  }
  return undefined
}

export function analyzeCrashLog(log: string, errorLog = ''): CrashDiagnosis[] {
  const combined = `${errorLog}\n${log}`.trim()
  if (!combined) return []

  const results: CrashDiagnosis[] = []
  const seen = new Set<CrashDiagnosisKind>()
  const push = (diagnosis: CrashDiagnosis) => {
    if (seen.has(diagnosis.kind)) return
    seen.add(diagnosis.kind)
    results.push(diagnosis)
  }

  if (
    /java\.lang\.OutOfMemoryError/i.test(combined)
    || /Could not reserve enough space for .*heap/i.test(combined)
    || /There is insufficient memory for the Java Runtime Environment/i.test(combined)
  ) {
    push({
      kind: 'out_of_memory',
      severity: 'error',
      actionRoute: '/base-setting',
    })
  }

  if (
    /UnsupportedClassVersionError/i.test(combined)
    || /compiled by a more recent version of the Java Runtime/i.test(combined)
    || /Incompatible Java version/i.test(combined)
  ) {
    push({
      kind: 'java_version',
      severity: 'error',
      actionRoute: '/base-setting',
      requiredJava: detectRequiredJava(combined),
    })
  }

  if (
    /Unrecognized VM option/i.test(combined)
    || /Unrecognized option:/i.test(combined)
    || /Error: Could not create the Java Virtual Machine/i.test(combined)
  ) {
    push({
      kind: 'invalid_jvm_arg',
      severity: 'error',
      actionRoute: '/base-setting',
    })
  }

  if (
    /Incompatible mod set!/i.test(combined)
    || /ModResolutionException/i.test(combined)
    || /ModLoadingException/i.test(combined)
    || /Missing or unsupported mandatory dependencies/i.test(combined)
    || /MixinApplyError/i.test(combined)
    || /MixinTransformerError/i.test(combined)
    || /Could not execute entrypoint stage/i.test(combined)
  ) {
    const suspects = extractSuspectMods(combined)
    push({
      kind: 'mod_conflict',
      severity: 'error',
      actionRoute: '/mods',
      suspects: suspects.length > 0 ? suspects : undefined,
    })
  }

  if (
    /GLFW error 65542/i.test(combined)
    || /WGL:\s*The driver does not appear to support OpenGL/i.test(combined)
    || /Pixel format not accelerated/i.test(combined)
    || /\b(nvoglv64|atio6axx|ig7icd64|ig9icd64|igxeicd64)\.dll\b/i.test(combined)
  ) {
    push({
      kind: 'graphics_driver',
      severity: 'warning',
    })
  }

  if (
    /authlib-injector/i.test(combined)
    && /(failed|error|exception|cannot|unable|refused|timed out)/i.test(combined)
  ) {
    push({
      kind: 'authlib_injector',
      severity: 'warning',
      actionRoute: '/me',
    })
  }

  return results
}

export function redactCrashText(text: string): string {
  if (!text) return ''
  return text
    .replace(/(--accessToken\s+)(\S+)/gi, '$1[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[REDACTED]')
    .replace(/("(?:accessToken|refreshToken|token|password|cookie|authorization)"\s*:\s*")[^"]+(")/gi, '$1[REDACTED]$2')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[REDACTED_EMAIL]')
    .replace(/([A-Za-z]:\\Users\\)[^\\/\s"']+/g, '$1[USER]')
    .replace(/(\/(?:Users|home)\/)[^/\s"']+/g, '$1[USER]')
}
