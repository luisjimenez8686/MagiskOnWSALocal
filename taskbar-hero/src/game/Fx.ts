import { GAME_FEEL, LIMITS } from './config'
import { EventQueue } from './events/FxEvents'
import { GameEventBus } from './events/GameEventBus'
import { FloatingText, type FloatingTextKind } from './FloatingText'
import { CameraShake } from './graphics/CameraShake'
import { LootDropFx } from './graphics/LootDropFx'
import { SlashFx } from './graphics/SlashFx'
import { ParticleSystem } from './graphics/ParticleSystem'
import type { Rng } from './types'

/** Haz de luz de botín (Épico+): columna vertical del color de la rareza. */
export interface LootBeam {
  x: number
  color: string
  time: number
}

export const LOOT_BEAM_DURATION = 2.2

/** Nivel de impacto del Game Feel: crítico, Élite/Definitiva, Jefe/parada. */
export type ImpactLevel = keyof typeof GAME_FEEL.impact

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
  /** Tajos y estelas de golpe (pool fijo de 12). */
  readonly slashes = new SlashFx()
  /** Botín físico Épico+ en el suelo (pool fijo de 8). */
  readonly drops = new LootDropFx()
  /** Ajuste `impactFxEnabled`: sin él no hay hitstop ni sacudida de impacto. */
  impactEnabled = true
  /** Frames de combate congelados que quedan (hitstop). Solo lo consume el combate. */
  hitstopFrames = 0
  private impactCooldown = 0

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

  /**
   * Impacto con peso: congela SOLO el combate 1–3 frames y sacude 1.5–3.5 px. Con enfriamiento de
   * 0.35 s para que una ráfaga de críticos no convierta el juego en una secuencia de pausas.
   */
  impact(level: ImpactLevel): void {
    if (!this.impactEnabled || this.impactCooldown > 0) return
    const def = GAME_FEEL.impact[level]
    this.impactCooldown = GAME_FEEL.impactCooldown
    this.hitstopFrames = Math.max(this.hitstopFrames, def.frames)
    this.shake.shakeCustom(def.shake, GAME_FEEL.shakeDuration)
  }

  /** Lo llama el mundo cada tick: ¿hay que saltarse el combate este frame? */
  consumeHitstop(): boolean {
    if (this.hitstopFrames <= 0) return false
    this.hitstopFrames--
    return true
  }

  notify(text: string, duration: number): void {
    this.notification = { text, time: 0, duration }
  }

  scroll(dx: number): void {
    this.particles.scroll(dx)
    for (const t of this.texts) t.x -= dx
    for (const b of this.beams) b.x -= dx
    this.slashes.scroll(dx)
    this.drops.scroll(dx)
  }

  update(dt: number): void {
    this.particles.update(dt)
    this.shake.update(dt)
    this.slashes.update(dt)
    if (this.impactCooldown > 0) this.impactCooldown -= dt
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
