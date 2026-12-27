import type { Rng } from './types'

/** Lo que se cae al recibir un golpe: una caja de muestras, frascos, monedas, trozos de ámbar, hojas de notas, leña y piedra. */
export type SpillKind = 'crate' | 'vial' | 'coin' | 'amber' | 'note' | 'wood' | 'stone'

export interface SpillItem {
  on: boolean
  kind: SpillKind
  /** Px de la escena y altura sobre el suelo. */
  x: number
  y: number
  vx: number
  vy: number
  /** Vueltas que lleva dadas (0–1) y a qué ritmo. */
  turn: number
  spin: number
  /** s que lleva en el suelo. */
  rest: number
  /** Px por debajo de la línea del suelo en los que se queda. */
  z: number
}

const MAX = 14
const GRAVITY = 420
/** s que se quedan en el suelo antes de desaparecer (casi siempre se pierden antes de vista). */
const STAY = 26
const FADE = 1.6

/**
 * Lo que se pierde se ve caer: salta, rebota y se queda en el suelo mientras el equipo sigue adelante. Bajo el agua cae despacio y se
 * posa. Es solo puesta en escena, con objetos reutilizados.
 */
export class Spill {
  readonly items: readonly SpillItem[] = Array.from({ length: MAX }, () => ({ on: false, kind: 'coin' as SpillKind, x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0, rest: 0, z: 0 }))
  private next = 0

  constructor(private readonly rng: Rng) {}

  get busy(): boolean {
    for (const i of this.items) if (i.on) return true
    return false
  }

  /** Sale despedido desde (`x`, `y`) hacia ese lado. `force`: 1 = de un golpe; menos, si solo se cae de una mochila. */
  toss(kind: SpillKind, x: number, y: number, dir: 1 | -1, wet: boolean, force = 1): void {
    const it = this.items[this.next]
    this.next = (this.next + 1) % MAX
    if (!it) return
    const heavy = kind === 'crate' ? 0.7 : 1
    const slow = (wet ? 0.5 : 1) * force
    it.on = true
    it.kind = kind
    it.x = x
    it.y = y
    it.vx = dir * (34 + this.rng() * 66) * heavy * slow
    it.vy = (76 + this.rng() * 74) * heavy * slow
    it.turn = this.rng()
    it.spin = (this.rng() < 0.5 ? -1 : 1) * (1 + this.rng() * 1.6) * slow
    it.rest = 0
    it.z = Math.round(this.rng() * 7)
  }

  step(dt: number, scroll: number, wet: boolean): void {
    for (const it of this.items) {
      if (!it.on) continue
      it.x -= scroll
      if (it.y <= 0 && it.vy === 0) {
        it.rest += dt
        if (it.rest > STAY || it.x < -60) it.on = false
        continue
      }
      it.vy -= GRAVITY * (wet ? 0.16 : 1) * dt
      if (wet) {
        // El agua lo frena todo.
        it.vx *= Math.max(0, 1 - 1.6 * dt)
        it.vy = Math.max(-34, it.vy)
      }
      it.x += it.vx * dt
      it.y += it.vy * dt
      it.turn = (((it.turn + it.spin * dt) % 1) + 1) % 1
      if (it.y > 0) continue
      it.y = 0
      // Un par de botes y se queda.
      if (!wet && it.vy < -70) {
        it.vy *= -0.32
        it.vx *= 0.5
        it.spin *= 0.6
      } else it.vx = it.vy = it.spin = it.turn = 0
    }
  }

  clear(): void {
    for (const it of this.items) it.on = false
  }
}

/** Opacidad: solo se desvanece al final. */
export const spillAlpha = (it: SpillItem): number => Math.max(0, Math.min(1, (STAY - it.rest) / FADE))
