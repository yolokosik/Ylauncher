import { isAbsolute, relative, resolve } from 'path'

export async function resolveExportSaveSource(
  instancePath: string,
  saveName: string,
  isMissing: (path: string) => Promise<boolean>,
): Promise<string | undefined> {
  const resolvedInstance = resolve(instancePath)
  const isInsideInstance = (candidate: string) => {
    const rel = relative(resolvedInstance, candidate)
    return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
  }

  const candidates: string[] = []
  if (isAbsolute(saveName)) {
    candidates.push(resolve(saveName))
  } else {
    candidates.push(resolve(resolvedInstance, 'saves', saveName))
    candidates.push(resolve(resolvedInstance, saveName))
  }

  for (const candidate of candidates) {
    if (isInsideInstance(candidate) && !(await isMissing(candidate))) {
      return candidate
    }
  }
  return undefined
}
