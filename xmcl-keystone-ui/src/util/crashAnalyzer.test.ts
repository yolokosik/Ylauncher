import { describe, expect, it } from 'vitest'
import { analyzeCrashLog, redactCrashText } from './crashAnalyzer'

describe('crashAnalyzer', () => {
  it('returns empty array for empty input', () => {
    expect(analyzeCrashLog('', '')).toEqual([])
  })

  it('detects OutOfMemoryError', () => {
    const result = analyzeCrashLog('java.lang.OutOfMemoryError: Java heap space\n\tat net.minecraft.Main.main()')
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ kind: 'out_of_memory', actionRoute: '/base-setting' })
  })

  it('detects Java version mismatch and extracts required Java version', () => {
    const log = 'java.lang.UnsupportedClassVersionError: net/minecraft/bundler/Main has been compiled by a more recent version of the Java Runtime (class file version 65.0), this version of the Java Runtime only recognizes class file versions up to 61.0'
    const result = analyzeCrashLog(log)
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({
      kind: 'java_version',
      requiredJava: 21,
      actionRoute: '/base-setting',
    })
  })

  it('detects mod conflicts and extracts suspected mods', () => {
    const log = [
      'net.fabricmc.loader.impl.FormattedException: Incompatible mod set!',
      "Mod 'Sodium' (sodium) 0.5.8 requires version 1.20.4 of minecraft",
      'at org.spongepowered.asm.mixin.transformer.throwables.MixinTransformerError: Error in iris-mc1.20.4-1.7.0.jar',
    ].join('\n')
    const result = analyzeCrashLog(log)
    expect(result).toHaveLength(1)
    expect(result[0].kind).toBe('mod_conflict')
    expect(result[0].actionRoute).toBe('/mods')
    expect(result[0].suspects).toContain('iris-mc1.20.4-1.7.0.jar')
  })

  it('detects OpenGL / GPU driver errors', () => {
    const result = analyzeCrashLog('GLFW error 65542: WGL: The driver does not appear to support OpenGL')
    expect(result).toHaveLength(1)
    expect(result[0].kind).toBe('graphics_driver')
  })

  it('detects invalid JVM arguments', () => {
    const result = analyzeCrashLog('', 'Unrecognized VM option \'UseZGCExtra\'\nError: Could not create the Java Virtual Machine.')
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ kind: 'invalid_jvm_arg', actionRoute: '/base-setting' })
  })

  it('detects authlib-injector errors', () => {
    const result = analyzeCrashLog('', 'Failed to prepare authlib-injector: connection refused')
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ kind: 'authlib_injector', actionRoute: '/me' })
  })

  it('redacts tokens, emails, and user home paths from copied reports', () => {
    const raw = [
      '--accessToken secret.jwt.token --user user@example.com',
      'C:\\Users\\Alexey\\AppData\\Roaming\\YLauncher\\logs\\latest.log',
      '/home/alexey/.minecraft/mods/test.jar',
      '{"accessToken":"abc123","password":"pw"}',
    ].join('\n')
    const cleaned = redactCrashText(raw)
    expect(cleaned).not.toContain('secret.jwt.token')
    expect(cleaned).not.toContain('user@example.com')
    expect(cleaned).not.toContain('Alexey')
    expect(cleaned).not.toContain('alexey')
    expect(cleaned).not.toContain('abc123')
    expect(cleaned).toContain('[REDACTED]')
    expect(cleaned).toContain('[REDACTED_EMAIL]')
    expect(cleaned).toContain('C:\\Users\\[USER]\\AppData')
    expect(cleaned).toContain('/home/[USER]/.minecraft')
  })
})
