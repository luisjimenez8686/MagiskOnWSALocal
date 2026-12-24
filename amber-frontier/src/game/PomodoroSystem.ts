import { POMODORO } from './config'

export type PomodoroState = 'idle' | 'focus' | 'break'

/**
 * Temporizador Pomodoro con reloj real (`now` en ms): sigue contando aunque el juego esté en pausa,
 * como un Pomodoro de verdad. Al acabar el foco pasa al descanso (5 min) y luego vuelve a reposo.
 * Si la persona se va durante el foco, el tiempo se guarda hasta que vuelve (`hold`); el descanso no espera.
 */
export class PomodoroSystem {
  state: PomodoroState = 'idle'
  private endsAt = 0
  /** Duración del ciclo actual (s), para la barra de progreso de la UI. */
  duration: number = POMODORO.defaultSeconds
  completed = 0
  /** (L3·35) Hasta qué instante (ms) ya se anotó el foco en el diario. */
  private loggedTo = 0

  /** Descanso que sigue al foco actual (s). */
  private breakSeconds: number = POMODORO.breakSeconds

  start(seconds: number, now: number, breakSeconds: number = POMODORO.breakSeconds): void {
    this.state = 'focus'
    this.duration = seconds
    this.breakSeconds = breakSeconds
    this.endsAt = now + seconds * 1000
    this.loggedTo = now
  }

  cancel(): void {
    this.state = 'idle'
  }

  remaining(now: number): number {
    return this.state === 'idle' ? 0 : Math.max(0, (this.endsAt - now) / 1000)
  }

  /** (L3·35) Segundos enteros de foco desde la última vez (reloj real: cuenta también en pausa). */
  takeFocus(now: number): number {
    const upTo = this.state === 'focus' ? Math.min(now, this.endsAt) : 0
    const s = Math.floor((upTo - this.loggedTo) / 1000)
    if (s <= 0) return 0
    this.loggedTo += s * 1000
    return s
  }

  /** Sin nadie delante no hay foco: lo que queda se aplaza `ms`. */
  hold(ms: number): void {
    if (this.state !== 'focus') return
    this.endsAt += ms
    this.loggedTo += ms
  }

  get isFocus(): boolean {
    return this.state === 'focus'
  }

  /** Multiplicador de fondos del parque (+25 % durante el foco). */
  get rewardMult(): number {
    return this.state === 'focus' ? POMODORO.rewardMult : 1
  }

  /** Devuelve 'completed' en el instante en que termina el foco y 'breakOver' al acabar el descanso. */
  update(now: number): 'completed' | 'breakOver' | null {
    if (this.state === 'focus' && now >= this.endsAt) {
      this.state = 'break'
      this.completed++
      const breakSeconds = this.duration <= POMODORO.testSeconds ? POMODORO.testSeconds : this.breakSeconds
      this.duration = breakSeconds
      this.endsAt = now + breakSeconds * 1000
      return 'completed'
    }
    if (this.state === 'break' && now >= this.endsAt) {
      this.state = 'idle'
      return 'breakOver'
    }
    return null
  }
}
