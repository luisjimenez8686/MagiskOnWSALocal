import { BREAK_CARE as BC } from '../config'
import type { BreakTip } from '../Settings'

export type CareTip = 'water' | 'stretch'

/**
 * (L4·87) Micro-aviso del descanso: un poco de agua o estirar el cuello. Espera a que acabe la pausa visual, se ve unos
 * segundos sin pedir nada y se va solo. Mientras dura, el equipo hace lo mismo en el Parque. Con «ambos» se alternan.
 */
export class BreakCare {
  /** Lo que se está recordando ahora mismo. */
  tip: CareTip | null = null
  /** Segundos que lleva a la vista. */
  shown = 0
  private wait: number = BC.delay
  private turn = 0

  /** `on` = descanso del Pomodoro en marcha, con alguien delante y sin reunión. `busy` = pausa visual a la vista. */
  update(dt: number, on: boolean, busy: boolean, want: BreakTip): void {
    if (!on || want === 'off') {
      this.tip = null
      this.wait = BC.delay
      return
    }
    if (this.tip !== null) {
      this.shown += dt
      if (this.shown < BC.seconds && !busy) return
      this.tip = null
      this.wait = BC.every
      return
    }
    if (busy) {
      this.wait = Math.max(this.wait, BC.delay)
      return
    }
    this.wait -= dt
    if (this.wait > 0) return
    this.tip = want === 'both' ? (this.turn++ % 2 === 0 ? 'water' : 'stretch') : want
    this.shown = 0
  }

  /** Opacidad del aviso: entra y sale con suavidad. */
  get alpha(): number {
    return this.tip === null ? 0 : Math.max(0, Math.min(1, this.shown / BC.fade, (BC.seconds - this.shown) / BC.fade))
  }
}
