export type ChatCommand = '!atacar' | '!curar' | '!jefe'

export const TWITCH = {
  /** Cooldown por espectador (ms). */
  userCooldownMs: 30_000,
  /** Votos distintos necesarios para invocar al Jefe del Chat. */
  bossVotes: 3,
  /** Los votos caducan si no se completa la votación a tiempo (ms). */
  voteWindowMs: 120_000,
  /** Daño del proyectil de apoyo (fracción del ataque del héroe). */
  attackRatio: 0.5,
  /** Curación (fracción del HP máximo). */
  healRatio: 0.1,
} as const

export type ChatAction =
  | { kind: 'attack'; user: string }
  | { kind: 'heal'; user: string }
  | { kind: 'vote'; user: string; votes: number; needed: number }
  | { kind: 'summonBoss'; user: string }
  | { kind: 'cooldown'; user: string; secondsLeft: number }

/**
 * Reglas de los comandos de chat (lógica pura, sin red): cooldown de 30 s por espectador y
 * votación de 3 espectadores distintos para el Jefe del Chat (lleva el nombre del último votante).
 */
export class TwitchSystem {
  private readonly lastUse = new Map<string, number>()
  private readonly voters = new Map<string, number>()

  constructor(private readonly now: () => number) {}

  get votes(): number {
    this.expireVotes()
    return this.voters.size
  }

  handle(rawUser: string, command: ChatCommand): ChatAction {
    const user = rawUser.trim().slice(0, 25) || 'anónimo'
    const key = user.toLowerCase()
    const now = this.now()
    const last = this.lastUse.get(key)
    if (last !== undefined && now - last < TWITCH.userCooldownMs) {
      return { kind: 'cooldown', user, secondsLeft: Math.ceil((TWITCH.userCooldownMs - (now - last)) / 1000) }
    }
    this.lastUse.set(key, now)
    this.pruneCooldowns(now)
    switch (command) {
      case '!atacar':
        return { kind: 'attack', user }
      case '!curar':
        return { kind: 'heal', user }
      case '!jefe': {
        this.expireVotes()
        this.voters.set(key, now)
        if (this.voters.size >= TWITCH.bossVotes) {
          this.voters.clear()
          return { kind: 'summonBoss', user }
        }
        return { kind: 'vote', user, votes: this.voters.size, needed: TWITCH.bossVotes }
      }
    }
  }

  private expireVotes(): void {
    const now = this.now()
    for (const [k, t] of this.voters) if (now - t > TWITCH.voteWindowMs) this.voters.delete(k)
  }

  /** Evita que el mapa crezca sin límite en canales grandes. */
  private pruneCooldowns(now: number): void {
    if (this.lastUse.size < 500) return
    for (const [k, t] of this.lastUse) if (now - t >= TWITCH.userCooldownMs) this.lastUse.delete(k)
  }
}
