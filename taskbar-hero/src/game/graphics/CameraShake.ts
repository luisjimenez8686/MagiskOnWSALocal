import type { Rng } from '../types'

/**
 * Screen shake puramente lógico: calcula un desplazamiento que el renderer aplica con
 * ctx.translate(). NUNCA se mueve la ventana de Electron. Las hitboxes no se ven afectadas.
 */
export const SHAKE = {
  light: { intensity: 1.5, duration: 0.07 },
  medium: { intensity: 4, duration: 0.14 },
  heavy: { intensity: 6, duration: 0.24 },
} as const

export type ShakeLevel = keyof typeof SHAKE

export class CameraShake {
  offsetX = 0
  offsetY = 0
  private intensity = 0
  private duration = 0
  private time = 0

  constructor(private readonly rng: Rng) {}

  shake(level: ShakeLevel): void {
    const { intensity, duration } = SHAKE[level]
    // Un shake débil no pisa a uno más fuerte en curso.
    const remaining = this.duration - this.time
    if (remaining > 0 && this.currentStrength() > intensity) return
    this.intensity = intensity
    this.duration = duration
    this.time = 0
  }

  /** Sacudida con intensidad (px) y duración (s) exactas (Definitivas). */
  shakeCustom(intensity: number, duration: number): void {
    const remaining = this.duration - this.time
    if (remaining > 0 && this.currentStrength() > intensity) return
    this.intensity = intensity
    this.duration = duration
    this.time = 0
  }

  private currentStrength(): number {
    if (this.duration <= 0) return 0
    return this.intensity * Math.max(0, 1 - this.time / this.duration)
  }

  update(dt: number): void {
    if (this.time >= this.duration) {
      this.offsetX = 0
      this.offsetY = 0
      return
    }
    this.time += dt
    const strength = this.currentStrength()
    this.offsetX = Math.round((this.rng() * 2 - 1) * strength)
    this.offsetY = Math.round((this.rng() * 2 - 1) * strength)
  }
}
