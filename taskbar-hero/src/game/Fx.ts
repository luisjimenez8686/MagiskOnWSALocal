import { LIMITS } from './config'
import { EventQueue } from './events/FxEvents'
import { GameEventBus } from './events/GameEventBus'
import { FloatingText, type FloatingTextKind } from './FloatingText'
import { CameraShake } from './graphics/CameraShake'
import { ParticleSystem } from './graphics/ParticleSystem'
import type { Rng } from './types'

/** Haz de luz de botín (Épico+): columna vertical del color de la rareza. */
export interface LootBeam {
  x: number
  color: string
  time: number
}

export const LOOT_BEAM_DURATION = 2.2

export interface Notification {
  text: string
  time: number
  duration: number
}

/**
 * Agrupa el estado de "feedback" que produce la lógica: textos flotantes, partículas,
 * screen shake, notificaciones y eventos para audio/guardado. Sigue siendo lógica pura.
 */
export class Fx {
  readonly texts: FloatingText[] = []
  readonly particles: ParticleSystem
  readonly shake: CameraShake
  /** Eventos de presentación (audio/UI), se vacían cada frame. */
  readonly events = new EventQueue()
  /** Eventos de dominio (logros, bestiario, estadísticas). */
  readonly bus = new GameEventBus()
  notification: Notification | null = null
  readonly beams: LootBeam[] = []

  constructor(rng: Rng) {
    this.particles = new ParticleSystem(rng)
    this.shake = new CameraShake(rng)
  }

  text(text: string, x: number, y: number, kind: FloatingTextKind, color: string | null = null): void {
    if (this.texts.length >= LIMITS.floatingTexts) this.texts.shift()
    this.texts.push(new FloatingText(text, x, y, kind, color, kind === 'loot' || kind === 'levelUp' ? 1.6 : undefined))
  }

  beam(x: number, color: string): void {
    if (this.beams.length >= 6) this.beams.shift()
    this.beams.push({ x, color, time: 0 })
  }

  notify(text: string, duration: number): void {
    this.notification = { text, time: 0, duration }
  }

  scroll(dx: number): void {
    this.particles.scroll(dx)
    for (const t of this.texts) t.x -= dx
    for (const b of this.beams) b.x -= dx
  }

  update(dt: number): void {
    this.particles.update(dt)
    this.shake.update(dt)
    let w = 0
    for (let i = 0; i < this.texts.length; i++) {
      const t = this.texts[i]
      if (!t) continue
      t.update(dt)
      if (t.alive) this.texts[w++] = t
    }
    this.texts.length = w
    w = 0
    for (let i = 0; i < this.beams.length; i++) {
      const b = this.beams[i]
      if (!b) continue
      b.time += dt
      if (b.time < LOOT_BEAM_DURATION) this.beams[w++] = b
    }
    this.beams.length = w
    if (this.notification) {
      this.notification.time += dt
      if (this.notification.time >= this.notification.duration) this.notification = null
    }
  }
}
