import { AUTHORITY_DEV } from '@xmcl/runtime-api'
import { YggdrasilTexture, YggdrasilTexturesInfo } from '@xmcl/user'
import { createHash, sign } from 'crypto'
import { loadLocalSigningKeys } from './localSigningKeys'
import { Readable } from 'stream'
import { finished } from 'stream/promises'
import { LauncherAppPlugin } from '~/app'
import { kPeerFacade } from '~/peer'
import { UserService } from '~/user'

export const pluginYggdrasilHandler: LauncherAppPlugin = (app) => {
  const logger = app.getLogger('YggdrasilServer')
  let keys: ReturnType<typeof loadLocalSigningKeys> | undefined
  const getKeys = () => keys ??= loadLocalSigningKeys(app.appDataPath)
  // Only profile-advertised textures can be fetched; never proxy arbitrary hrefs.
  const textureSources = new Map<string, string>()

  const getLocalProfiles = async () => {
    const userService = await app.registry.get(UserService)
    return Object.values(userService.state.users)
      .filter(user => user.authority === AUTHORITY_DEV)
      .flatMap(user => Object.values(user.profiles))
  }

  const getProfile = async (name: string) => {
    const profiles = await getLocalProfiles()
    const normalized = name.toLowerCase()
    const local = profiles.find(p => p.name === name || p.id === name)
      ?? profiles.find(p => p.name.toLowerCase() === normalized || p.id.replaceAll('-', '').toLowerCase() === normalized)
    if (local) return local
    const peerService = await app.registry.get(kPeerFacade)
    return peerService.queryGameProfile(name)
  }

  // authlib-injector resolves player names before requesting signed textures.
  // Accept its standard bulk endpoint, but never fabricate unknown profiles.
  const lookupNames = async (request: any, response: any) => {
    if (request.method !== 'POST') {
      response.status = 405
      response.headers.allow = 'POST'
      return
    }
    const limit = 16 * 1024
    const chunks: Buffer[] = []
    let size = 0
    const append = (chunk: string | Uint8Array) => {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += bytes.length
      if (size <= limit) chunks.push(bytes)
    }
    if (request.body instanceof Readable) {
      // Drain oversized bodies without retaining them or destroying the HTTP socket.
      for await (const chunk of request.body) append(chunk)
    } else if (typeof request.body === 'string' || request.body instanceof Uint8Array) {
      append(request.body)
    }
    if (size > limit) {
      response.status = 413
      return
    }
    let names: unknown
    try { names = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch {
      response.status = 400
      return
    }
    if (!Array.isArray(names) || names.length > 100 || names.some(name => typeof name !== 'string' || name.length === 0 || name.length > 64)) {
      response.status = 400
      return
    }
    const profiles = await getLocalProfiles()
    const seen = new Set<string>()
    const result: { id: string; name: string }[] = []
    for (const name of names as string[]) {
      const profile = profiles.find(p => p.name === name) ?? profiles.find(p => p.name.toLowerCase() === name.toLowerCase())
      if (!profile) continue
      const id = profile.id.replaceAll('-', '')
      if (seen.has(id)) continue
      seen.add(id)
      result.push({ id, name: profile.name })
    }
    response.status = 200
    response.headers['content-type'] = 'application/json'
    response.body = JSON.stringify(result)
  }

  const queryProfile = async (id: string, needSign?: boolean) => {
    const profile = await getProfile(id)
    logger.log(`Get profile for ${id}: %o`, profile)

    const addr = `http://localhost:${await app.serverPort}/yggdrasil`
    const transformTexture = (text?: YggdrasilTexture) => {
      if (!text?.url) return undefined
      let source: URL
      try { source = new URL(text.url) } catch { return undefined }
      if (source.protocol !== 'http:' && source.protocol !== 'https:') return undefined
      // Minecraft uses the final URL path segment as a disk-cache filename.
      // A query-only proxy produced '?href=...' names, invalid on Windows.
      const localImage = source.host === 'launcher' && /^\/image\/[a-f0-9]{40}$/.test(source.pathname)
      const hash = localImage ? source.pathname.slice('/image/'.length) : createHash('sha1').update(source.href).digest('hex')
      textureSources.delete(hash)
      textureSources.set(hash, source.href)
      if (textureSources.size > 4096) textureSources.delete(textureSources.keys().next().value!)
      return { ...text, url: `${addr}/textures/${hash}` }
    }
    if (profile) {
      const unsignedProfileId = profile.id.replaceAll('-', '')
      const textureInfo: YggdrasilTexturesInfo = {
        timestamp: Date.now(),
        profileId: unsignedProfileId,
        profileName: profile.name,
        textures: {
          SKIN: transformTexture(profile.textures.SKIN),
          CAPE: transformTexture(profile.textures.CAPE),
          ELYTRA: transformTexture(profile.textures.ELYTRA),
        },
      }
      logger.log(`Transform texture info for ${id}: %o`, textureInfo)
      const textureString = Buffer.from(JSON.stringify(textureInfo)).toString('base64')
      const privateKey = needSign ? (await getKeys()).privateKey : undefined
      const signature = needSign
        ? await new Promise<Buffer>((resolve, reject) => {
          sign('RSA-SHA1', Buffer.from(textureString), privateKey!, (e, d) => {
            if (e) reject(e)
            else resolve(d)
          })
        })
        : undefined
      const transformed = {
        id: unsignedProfileId,
        name: profile.name,
        properties: [
          { name: 'uploadableTextures', value: 'skin,cape' },
          {
            name: 'textures',
            value: textureString,
            signature: signature?.toString('base64'),
          },
        ],
      }
      logger.log(`Encode profile for ${id}: %o`, transformed)
      return JSON.stringify(transformed)
    }
    return undefined
  }

  const yggdrasilHandler = async ({ request, response, handle }: { request: any; response: any; handle: any }) => {
    if (request.url.pathname.startsWith('/yggdrasil')) {
      logger.log(`Process ${request.url.toString()}`)
      const pathname = request.url.pathname.substring('/yggdrasil'.length) || ''
      if (pathname === '/' || pathname === '') {
        response.status = 200
        response.headers = { 'content-type': 'application/json' }
        response.body = JSON.stringify({
          meta: {
            implementationName: 'yolo-offline-server',
            implementationVersion: '0.0.1',
            serverName: 'Yolo Offline Server',
          },
          skinDomains: [
            'localhost',
          ],
          signaturePublickey: (await getKeys()).publicKey,
        })
      } else if (pathname === '/api/profiles/minecraft') {
        await lookupNames(request, response)
      } else if (pathname === '/sessionserver/session/minecraft/join' && request.method === 'POST') {
        if (request.body instanceof Readable) {
          request.body.resume()
          await finished(request.body)
        }
        response.status = 204
      } else if (pathname.startsWith('/sessionserver/session/minecraft/hasJoined') && request.method === 'GET') {
        const username = request.url.searchParams.get('username')!
        try {
          const payload = username ? await queryProfile(username, true) : undefined
          if (payload) {
            response.status = 200
            response.headers = {
              'content-type': 'application/json',
            }
            response.body = payload
          } else {
            response.status = 204
          }
        } catch {
          response.status = 204
        }
      } else if (pathname.startsWith('/sessionserver/session/minecraft/profile/')) {
        const uuid = pathname.substring(pathname.lastIndexOf('/') + 1)
        const needSigned = request.url.searchParams.get('unsigned') === 'false'

        await queryProfile(uuid, needSigned).then((payload) => {
          if (payload) {
            response.headers['content-type'] = 'application/json'
            response.status = 200
            response.body = payload
          } else {
            response.status = 204
          }
        }, () => {
          response.status = 204
        })
      } else if (/^\/textures\/[a-f0-9]{40}$/.test(pathname)) {
        const target = textureSources.get(pathname.slice('/textures/'.length))
        if (!target) {
          response.status = 404
          return
        }
        if (request.method !== 'GET' && request.method !== 'HEAD') {
          response.status = 405
          return
        }
        await handle({
          request: {
            // Do not forward incoming authorization/cookies to a texture host.
            headers: {}, method: request.method, url: new URL(target), signal: request.signal,
          },
          response,
          handle,
        })
      } else {
        logger.log(`Not found route: ${pathname}`)
        response.status = 404
      }
    }
  }
  // yolo is the current scheme; xmcl stays registered for old yggdrasil urls
  app.protocol.registerHandler('yolo', yggdrasilHandler)
  app.protocol.registerHandler('xmcl', yggdrasilHandler)
}


