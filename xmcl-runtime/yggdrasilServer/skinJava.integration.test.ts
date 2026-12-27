import { createHash } from 'crypto'
import { spawn } from 'child_process'
import { resolve } from 'path'
import { AUTHORITY_DEV } from '@xmcl/runtime-api'
import { mkdtemp, rm } from 'fs/promises'
import { createServer, type Server } from 'http'
import type { AddressInfo } from 'net'
import { tmpdir } from 'os'
import { join } from 'path'
import { Readable } from 'stream'
import { pipeline } from 'stream/promises'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LauncherProtocolHandler } from '../app/LauncherProtocolHandler'
import { ImageStorage } from '../infra/image_store'
import { pluginImageStorage } from '../infra/plugins/image_store'
const services = vi.hoisted(() => ({ peer: Symbol('peer'), UserService: class {} }))
vi.mock('~/peer', () => ({ kPeerFacade: services.peer }))
vi.mock('~/user', () => ({ UserService: services.UserService }))
import { pluginYggdrasilHandler } from './pluginYggdrasilHandler'

// Real 64x64 PNG, not a mocked texture response.
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAAmUlEQVR4nO3QQRHAIADAMEAcElGHlyEjjzUKep373G/82NIBWgN0gNYAHaA1QAdoDdABWgN0gNYAHaA1QAdoDdABWgN0gNYAHaA1QAdoDdABWgN0gNYAHaA1QAdoDdABWgN0gNYAHaA1QAdoDdABWgN0gNYAHaA1QAdoDdABWgN0gNYAHaA1QAdoDdABWgN0gNYAHaA1QAdoD8EgAzd/m5kwAAAAAElFTkSuQmCC', 'base64')

describe.skipIf(!process.env.YLAUNCHER_JAVA_SKIN_LIBS)('real Mojang authlib + authlib-injector skin compatibility', () => {
  let dir: string
  let server: Server
  let base: string
  let protocol: LauncherProtocolHandler
  let profile: any
  let images: ImageStorage
  let registryGet: ReturnType<typeof vi.fn>
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'YLauncher Skin HTTP-'))
    profile = { id: '12345678-1234-1234-1234-123456789abc', name: 'Player', textures: {} }
    protocol = new LauncherProtocolHandler()
    const entries = new Map<unknown, unknown>([[services.UserService, { state: { users: { offline: { authority: AUTHORITY_DEV, profiles: { [profile.id]: profile } } } } }]])
    registryGet = vi.fn(async (key: unknown) => {
      if (key === services.peer) throw new Error('Peer service must not be required for a local skin')
      return entries.get(key)
    })
    server = createServer((req, res) => {
      protocol.handle({ method: req.method, url: new URL(req.url || '/', 'yolo://launcher'), headers: req.headers, body: req }).then(async response => {
        res.writeHead(response.status, response.headers)
        if (response.body instanceof Readable) await pipeline(response.body, res)
        else res.end(response.body)
      }).catch(() => { if (!res.headersSent) res.statusCode = 500; res.end() })
    })
    await new Promise<void>(resolve => server.listen(0, resolve))
    const port = (server.address() as AddressInfo).port
    base = `http://localhost:${port}`
    const app = { appDataPath: dir, serverPort: Promise.resolve(port), protocol, registry: { get: registryGet, register: (key: unknown, value: unknown) => entries.set(key, value) }, getLogger: () => ({ log: vi.fn() }) }
    pluginImageStorage(app as any, {} as any)
    images = entries.get(ImageStorage) as ImageStorage
    pluginYggdrasilHandler(app as any, {} as any)
  })
  afterEach(async () => {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
    await rm(dir, { recursive: true, force: true })
  })

  for (const version of ['1.20.1', '1.21.1']) {
    for (const mode of ['lookup', 'direct', 'joined']) {
      it(`${version} ${mode}: loads a signed slim PNG through the genuine Java agent`, async () => {
        profile.textures = { SKIN: { url: await images.addImage(png), metadata: { model: 'slim' } } }
        const root = process.env.YLAUNCHER_JAVA_SKIN_LIBS!
        const args = [
          '-Djava.awt.headless=true',
          `-javaagent:${resolve(root, 'authlib-injector.jar')}=${base}/yggdrasil`,
          '-cp', resolve(root, version, '*'),
          resolve('scripts/skin-probe/SkinProbe.java'),
          profile.name, profile.id, mode, createHash('sha256').update(png).digest('hex'),
        ]
        const result = await new Promise<{ code: number | null; log: string }>((resolveResult, reject) => {
          const child = spawn('java', args, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] })
          let log = ''
          const timer = setTimeout(() => { child.kill(); reject(new Error('Java skin probe timed out')) }, 45000)
          child.stdout.on('data', chunk => { log += chunk })
          child.stderr.on('data', chunk => { log += chunk })
          child.once('error', error => { clearTimeout(timer); reject(error) })
          child.once('close', code => { clearTimeout(timer); resolveResult({ code, log }) })
        })
        console.log(`JAVA_SKIN_PROBE ${version} ${mode}\n${result.log}`)
        expect(result.code, result.log).toBe(0)
        expect(result.log).toContain('SIGNED_SKIN_PNG_OK')
        if (mode === 'lookup') expect(result.log).toContain('NAME_LOOKUP_OK')
      }, 50000)
    }
  }
})
