import tmi from 'tmi.js'
import { isTwitchCommand, TWITCH_CHANNEL_RE, type TwitchChatCommand, type TwitchStatus } from '../shared/ipc'

/**
 * Conexión de SOLO LECTURA al chat de Twitch (anónima: sin token ni contraseña).
 * Solo reenvía los comandos de la lista blanca; el resto de mensajes se descarta sin guardarse.
 * El cooldown por usuario y la votación del jefe viven en la lógica del juego (TwitchSystem).
 */
export class TwitchChat {
  private client: tmi.Client | null = null
  private status: TwitchStatus = { state: 'disconnected', channel: null, message: null }

  constructor(
    private readonly onStatus: (status: TwitchStatus) => void,
    private readonly onCommand: (cmd: TwitchChatCommand) => void,
  ) {}

  get current(): TwitchStatus {
    return this.status
  }

  connect(rawChannel: string): void {
    const channel = rawChannel.trim().replace(/^#/, '').toLowerCase()
    if (!TWITCH_CHANNEL_RE.test(channel)) {
      this.setStatus({ state: 'error', channel: null, message: 'Nombre de canal no válido' })
      return
    }
    this.disconnect(false)
    const client = new tmi.Client({
      options: { skipUpdatingEmotesets: true },
      connection: { reconnect: true, secure: true, maxReconnectAttempts: 10 },
      channels: [channel],
    })
    this.client = client
    this.setStatus({ state: 'connecting', channel, message: null })

    client.on('connected', () => this.setStatus({ state: 'connected', channel, message: null }))
    client.on('reconnect', () => this.setStatus({ state: 'connecting', channel, message: 'Reconectando…' }))
    client.on('disconnected', (reason: string) => {
      if (this.client === client) this.setStatus({ state: 'disconnected', channel, message: reason || null })
    })
    client.on('message', (_ch, tags, message, self) => {
      if (self) return
      const word = message.trim().split(/\s+/, 1)[0]?.toLowerCase()
      if (!isTwitchCommand(word)) return
      const user = String(tags['display-name'] ?? tags.username ?? '').slice(0, 25)
      if (user) this.onCommand({ user, command: word })
    })
    client.connect().catch((err: unknown) => {
      if (this.client !== client) return
      this.setStatus({ state: 'error', channel, message: err instanceof Error ? err.message : String(err) })
    })
  }

  disconnect(notify = true): void {
    const client = this.client
    this.client = null
    if (client) {
      client.removeAllListeners()
      client.disconnect().catch(() => undefined)
    }
    if (notify) this.setStatus({ state: 'disconnected', channel: null, message: null })
  }

  private setStatus(status: TwitchStatus): void {
    this.status = status
    this.onStatus(status)
  }
}
