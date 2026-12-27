import { readJson } from 'fs-extra'
import { writeFile } from 'atomically'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** One last-valid backup. Never replaces a good backup with malformed JSON. */
export class SettingsPersistence {
  private queue: Promise<void> = Promise.resolve()
  constructor(readonly path: string) {}

  async load(): Promise<Record<string, unknown>> {
    for (const path of [this.path, `${this.path}.backup`]) {
      try {
        const value: unknown = await readJson(path)
        if (isObject(value)) return value
      } catch { /* Missing/malformed primary may recover from the last valid backup. */ }
    }
    return {}
  }

  save(value: object): Promise<void> {
    const serialized = JSON.stringify(value, null, 2)
    const operation = this.queue.catch(() => {}).then(async () => {
      let previous: unknown
      try { previous = await readJson(this.path) } catch { /* Preserve a valid backup. */ }
      if (isObject(previous)) {
        await writeFile(`${this.path}.backup`, JSON.stringify(previous, null, 2), { mode: 0o600 })
      }
      await writeFile(this.path, serialized, { mode: 0o600 })
    })
    this.queue = operation
    return operation
  }
}
