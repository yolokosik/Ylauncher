import { EventEmitter } from 'events'
import { describe, expect, it, vi } from 'vitest'
const client = vi.hoisted(() => ({ options: vi.fn(), connect: vi.fn(), destroy: vi.fn(), setActivity: vi.fn(), clearActivity: vi.fn() }))
vi.mock('@xmcl/discord-rpc', () => ({ Client: class {
  isConnected = false
  user = { setActivity: client.setActivity, clearActivity: client.clearActivity }
  constructor(options: unknown) { client.options(options) }
  async connect() { client.connect(); this.isConnected = true }
  async destroy() { client.destroy(); this.isConnected = false }
} }))
vi.mock('~/app', () => ({ Inject: () => () => {}, LauncherAppKey: Symbol('app') }))
vi.mock('../launch/LaunchService', () => ({ LaunchService: class {} }))
const { PresenceService } = await import('./PresenceService')

describe('single configurable YLauncher Discord Presence', () => {
  it('does not connect when disabled, uses YLauncher identity and honours toggle/game state', async () => {
    vi.clearAllMocks()
    client.setActivity.mockResolvedValue(undefined)
    client.clearActivity.mockResolvedValue(undefined)
    let toggle: (value: boolean) => Promise<void> = async () => {}
    const settings = { discordPresence: false, subscribe: (_: string, fn: typeof toggle) => { toggle = fn } }
    const launch = new EventEmitter()
    const logger = { log: vi.fn(), warn: vi.fn(), error: vi.fn() }
    const app = { getLogger: () => logger, controller: { broadcast: vi.fn() }, registryDisposer: vi.fn() }
    const service = new PresenceService(app as any, settings as any, launch as any)
    await service.setActivity('Menu')
    expect(client.connect).not.toHaveBeenCalled()
    expect(client.options).toHaveBeenCalledWith({ clientId: '1546866322460254289' })
    settings.discordPresence = true; await toggle(true); await service.setActivity('Menu')
    expect(client.setActivity).toHaveBeenCalledTimes(1)
    launch.emit('minecraft-start'); await service.setActivity('Game')
    expect(client.setActivity).toHaveBeenCalledTimes(1)
    settings.discordPresence = false; await toggle(false); await service.setActivity('Disabled')
    expect(client.destroy).toHaveBeenCalledTimes(1)
    expect(client.setActivity).toHaveBeenCalledTimes(1)
  })
})
