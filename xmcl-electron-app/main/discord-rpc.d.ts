declare module 'discord-rpc' {
  export interface DiscordActivity {
    details?: string
    state?: string
    startTimestamp?: Date | number | bigint
    endTimestamp?: Date | number | bigint
    largeImageKey?: string
    largeImageText?: string
    smallImageKey?: string
    smallImageText?: string
    partyId?: string
    partySize?: number
    partyMax?: number
    matchSecret?: string
    joinSecret?: string
    spectateSecret?: string
    instance?: boolean
    buttons?: Array<{ label: string, url: string }>
  }

  export class Client {
    constructor(options?: { transport?: 'ipc' | 'websocket' })
    on(event: 'ready' | 'disconnected' | string, listener: (...args: any[]) => void): this
    setActivity(activity?: DiscordActivity | null): Promise<any>
    clearActivity(): Promise<any>
    login(options?: { clientId: string, clientSecret?: string, accessToken?: string, rpcToken?: string, scopes?: string[], redirectUri?: string }): Promise<this>
    destroy(): Promise<void>
    disconnect(): Promise<void>
  }

  export function register(id: string): string
}