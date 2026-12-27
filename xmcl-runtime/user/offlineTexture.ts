import { fileURLToPath } from 'url'

/** Persist launcher-local images independently of deletable skin-library entries. */
export async function persistOfflineTexture(source: string, store: { addImage(source: string | Uint8Array): Promise<string> }): Promise<string> {
  if (source.startsWith('data:')) {
    const match = /^data:image\/png;base64,([A-Za-z0-9+/=\r\n]+)$/.exec(source)
    if (!match) throw new Error('Offline textures must be PNG images')
    return store.addImage(Buffer.from(match[1], 'base64'))
  }
  if (source.startsWith('file:')) return store.addImage(fileURLToPath(source))
  if (/^https?:\/\//i.test(source)) {
    const url = new URL(source)
    if (url.host === 'launcher') {
      if (url.pathname === '/media') {
        const path = url.searchParams.get('path')
        if (!path) throw new Error('Offline texture file path is missing')
        return store.addImage(path)
      }
      if (/^\/image\/[a-f0-9]{40}$/.test(url.pathname)) return url.href
      throw new Error('Unsupported launcher texture URL')
    }
    return url.href
  }
  return store.addImage(source)
}
