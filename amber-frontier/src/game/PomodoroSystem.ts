import { POMODORO } from './config'

export type PomodoroState = 'idle' | 'focus' | 'break'

/** (L5·72) Lo que empuja al huevo el foco número `link` (desde 1) de una serie: cada uno vale más que el anterior. */
export function chainBoost(link: number): number {
  const list = POMODORO.chain.boosts
  return list[Math.min(list.length, Math.max(1, Math.floor(link))) - 1] ?? list[0]
}

/**
 * Temporizador Pomodoro con reloj real (`now` en ms): sigue contando aunque el juego esté en pausa,
 * como un Pomodoro de verdad. Al acabar el foco pasa al descanso (5 min) y luego vuelve a reposo; en una serie (L5·72),
 * al foco siguiente. Si la persona se va durante el foco, el tiempo se guarda hasta que vuelve (`hold`); el descanso no espera.
 */
export class PomodoroSystem {
  state: PomodoroState = 'idle'
  private endsAt = 0
  /** Duración del ciclo actual (s), para la barra de progreso de la UI. */
  duration: number = POMODORO.defaultSeconds
  completed = 0
  /** (L3·35) Hasta qué instante (ms) ya se anotó el foco en el diario. */
  private loggedTo = 0
  /** Foco elegido y descanso que le sigue (s). */
  private focusSeconds: number = POMODORO.defaultSeconds
  private breakSeconds: number = POMODORO.breakSeconds
  /** (L5·72) Focos de la serie y por cuál va, desde 1 (1 de 1 = un Pomodoro suelto). */
  links = 1
  link = 1
  /** (L5·77) Instante en que se pausó el foco (ms); null = corre. */
  private pausedAt: number | null = null

  start(seconds: number, now: number, breakSeconds: number = POMODORO.breakSeconds, links = 1): void {
    this.focusSeconds = seconds
    this.breakSeconds = breakSeconds
    this.links = Math.min(POMODORO.chain.max, Math.max(1, Math.floor(links)))
    this.link = 1
    this.focus(now)
  }

  private focus(now: number): void {
    this.state = 'focus'
    this.duration = this.focusSeconds
    this.endsAt = now + this.focusSeconds * 1000
    this.loggedTo = now
    this.pausedAt = null
  }

  cancel(): void {
    this.state = 'idle'
    this.links = this.link = 1
    this.pausedAt = null
  }

  /** (L5·77) El foco está parado a mano: ni corre, ni se anota, ni premia. El descanso no se pausa. */
  get paused(): boolean {
    return this.pausedAt !== null
  }

  /** (L5·77) Para o reanuda el foco. false = no hay foco que pausar. */
  togglePause(now: number): boolean {
    if (this.state !== 'focus') return false
    if (this.pausedAt === null) this.pausedAt = now
    else {
      const gone = Math.max(0, now - this.pausedAt)
      this.endsAt += gone
      this.loggedTo += gone
      this.pausedAt = null
    }
    return true
  }

  remaining(now: number): number {
    return this.state === 'idle' ? 0 : Math.max(0, (this.endsAt - (this.pausedAt ?? now)) / 1000)
  }

  /** (L3·35) Segundos enteros de foco desde la última vez (reloj real: cuenta también en pausa del juego). */
  takeFocus(now: number): number {
    const upTo = this.state === 'focus' ? Math.min(this.pausedAt ?? now, this.endsAt) : 0
    const s = Math.floor((upTo - this.loggedTo) / 1000)
    if (s <= 0) return 0
    this.loggedTo += s * 1000
    return s
  }

  /** Sin nadie delante no hay foco: lo que queda se aplaza `ms`. Pausado a mano ya está parado. */
  hold(ms: number): void {
    if (this.state !== 'focus' || this.pausedAt !== null) return
    this.endsAt += ms
    this.loggedTo += ms
  }

  get isFocus(): boolean {
    return this.state === 'focus' && this.pausedAt === null
  }

  /** (L5·72) ¿Es una serie de varios focos? */
  get chained(): boolean {
    return this.links > 1
  }

  /** Multiplicador de fondos del parque (+25 % durante el foco). */
  get rewardMult(): number {
    return this.isFocus ? POMODORO.rewardMult : 1
  }

  /** (L5·77) Acaba el descanso ya: lo siguiente llega en el próximo paso. */
  endBreak(now: number): void {
    if (this.state === 'break') this.endsAt = Math.min(this.endsAt, now)
  }

  /**
   * Devuelve 'completed' en el instante en que termina el foco, 'breakOver' al acabar el descanso y, si la serie sigue,
   * 'nextFocus' (el foco siguiente ya está en marcha).
   */
  update(now: number): 'completed' | 'breakOver' | 'nextFocus' | null {
    if (this.isFocus && now >= this.endsAt) {
      this.state = 'break'
      this.completed++
      const breakSeconds = this.duration <= POMODORO.testSeconds ? POMODORO.testSeconds : this.breakSeconds
      this.duration = breakSeconds
      this.endsAt = now + breakSeconds * 1000
      return 'completed'
    }
    if (this.state === 'break' && now >= this.endsAt) {
      if (this.link < this.links) {
        this.link++
        this.focus(now)
        return 'nextFocus'
      }
      this.cancel()
      return 'breakOver'
    }
    return null
  }
}
