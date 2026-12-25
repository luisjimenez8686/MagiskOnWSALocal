import { BREAK_CARE, PARK_MAP } from '../config'
import type { SpecialistId } from '../SpecialistSystem'
import type { CareTip } from '../wellbeing/BreakCare'
import { crewScene, CrewStage } from './CrewStage'

/**
 * (L4·87) El descanso del Pomodoro, en px del Parque: el equipo sale del Laboratorio, se reparte por la plaza de entrada
 * y se sienta, charla o bebe. Con el aviso a la vista, todos hacen lo mismo que se recuerda. Al acabar vuelven a entrar.
 * Es solo presentación.
 */
export class BreakTeam {
  readonly cast = new CrewStage()
  /** Hay algo que dibujar. */
  on = false
  /** De 0 a 1: si salta una emergencia se desvanecen, porque ya están acudiendo. */
  alpha = 0
  private readonly scene = crewScene()
  private tip: CareTip | null = null

  /** Sitio de la plaza que queda en el centro de la vista al empezar. */
  static readonly plaza: number = PARK_MAP.lab + PARK_MAP.entrance.base * 0.7

  /** `want` = descanso en marcha; `shown` = se está viendo el Parque; `clear` = sin emergencias; `right` = fin de la plaza. */
  step(dt: number, want: boolean, shown: boolean, clear: boolean, right: number, order: readonly SpecialistId[], tip: CareTip | null): void {
    if (!shown || (!this.on && (!want || !clear))) {
      this.on = false
      this.tip = null
      return
    }
    const s = this.scene
    const cast = this.cast
    if (!this.on) {
      s.door = BREAK_CARE.door
      s.truck = PARK_MAP.lab - BREAK_CARE.before
      s.far = Math.min(right - 24, PARK_MAP.lab + BREAK_CARE.span)
      s.front = s.far - 60
      s.width = right
      s.kind = 'drive'
      cast.place(s, order)
      this.on = true
      this.alpha = 1
    }
    this.alpha = Math.max(0, Math.min(1, this.alpha + (clear ? dt : -dt) / BREAK_CARE.fade))
    s.kind = want ? 'break' : 'drive'
    cast.update(dt, s, order)
    if (tip !== this.tip) {
      this.tip = tip
      if (tip !== null && want) cast.together(tip === 'water' ? 'drink' : 'stretch', s)
    }
    if (this.alpha <= 0 || (!want && cast.allAboard)) this.on = false
  }
}
