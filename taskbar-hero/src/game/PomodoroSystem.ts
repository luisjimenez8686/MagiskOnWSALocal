import { POMODORO } from './config'

export type PomodoroState = 'idle' | 'focus' | 'boss_fight'

/**
 * Temporizador Pomodoro basado en reloj real (`now` en ms): sigue contando aunque el juego
 * esté en pausa, como un Pomodoro de verdad. `now` se inyecta para poder testearlo.
 */
export class PomodoroSystem {
  state: PomodoroState = 'idle'
  private endsAt = 0
  /** Duración del ciclo actual (s), para la barra de progreso de la UI. */
  duration = POMODORO.defaultSeconds

  start(seconds: number, now: number): void {
    this.state = 'focus'
    this.duration = seconds
    this.endsAt = now + seconds * 1000
  }

  cancel(): void {
    this.state = 'idle'
  }

  remaining(now: number): number {
    return this.state === 'focus' ? Math.max(0, (this.endsAt - now) / 1000) : 0
  }

  get isFocus(): boolean {
    return this.state === 'focus'
  }

  /** Multiplicador de oro y XP (+25% durante el foco). */
  get rewardMult(): number {
    return this.state === 'focus' ? 1 + (POMODORO.rewardMult - 1) * this.bonusMult : 1
  }

  /** Mejora de recompensas del Pomodoro (Torre Arcana del Bastión: 1.1 = +10%). */
  bonusMult = 1

  /** Devuelve true en el instante en que termina el foco (pasa a boss_fight). */
  update(now: number): boolean {
    if (this.state === 'focus' && now >= this.endsAt) {
      this.state = 'boss_fight'
      return true
    }
    return false
  }

  /** El Jefe Pomodoro fue derrotado. */
  bossDefeated(): void {
    if (this.state === 'boss_fight') this.state = 'idle'
  }
}
