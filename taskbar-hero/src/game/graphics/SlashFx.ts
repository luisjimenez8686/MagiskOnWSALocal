import { GAME_FEEL } from '../config'

/** Forma del tajo: arco de espada (Paladín), estela recta (Montaraz), estallido rúnico (Archimago), aro de parada. */
export type SlashShape = 'arc' | 'streak' | 'burst' | 'parry'
/** Paleta: sin encantamiento, crítico o encantamiento del arma. */
export type SlashPalette = 'none' | 'crit' | 'fire' | 'ice' | 'lightning'

export interface Slash {
  active: boolean
  x: number
  y: number
  time: number
  duration: number
  shape: SlashShape
  palette: SlashPalette
  /** Tamaño base en px lógicos. */
  size: number
  /** Variación de ángulo (−1..1) para que dos tajos seguidos no se vean iguales. */
  tilt: number
}

/**
 * Pool fijo de tajos/estelas (12). Lógica pura: el renderer (`src/render/SlashPool.ts`) solo los lee.
 * Sin asignaciones por frame: si el pool está lleno, se recicla el más viejo.
 */
export class SlashFx {
  readonly slots: Slash[] = []

  constructor() {
    for (let i = 0; i < GAME_FEEL.maxSlashes; i++) {
      this.slots.push({ active: false, x: 0, y: 0, time: 0, duration: 0, shape: 'arc', palette: 'none', size: 0, tilt: 0 })
    }
  }

  spawn(x: number, y: number, shape: SlashShape, palette: SlashPalette, size: number, tilt: number): void {
    let slot: Slash | null = null
    let oldest: Slash | null = null
    for (const s of this.slots) {
      if (!s.active) {
        slot = s
        break
      }
      if (!oldest || s.time / s.duration > oldest.time / oldest.duration) oldest = s
    }
    const s = slot ?? oldest
    if (!s) return
    s.active = true
    s.x = x
    s.y = y
    s.time = 0
    // Más grande = un poco más largo (0.16–0.24 s).
    const t = Math.min(1, Math.max(0, (size - 10) / 20))
    s.duration = shape === 'parry' ? GAME_FEEL.slashMax : GAME_FEEL.slashMin + (GAME_FEEL.slashMax - GAME_FEEL.slashMin) * t
    s.shape = shape
    s.palette = palette
    s.size = size
    s.tilt = Math.max(-1, Math.min(1, tilt))
  }

  update(dt: number): void {
    for (const s of this.slots) {
      if (!s.active) continue
      s.time += dt
      if (s.time >= s.duration) s.active = false
    }
  }

  scroll(dx: number): void {
    for (const s of this.slots) if (s.active) s.x -= dx
  }

  clear(): void {
    for (const s of this.slots) s.active = false
  }
}
