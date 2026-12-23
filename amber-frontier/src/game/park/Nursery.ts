import { GROUND_Y, NURSERY } from '../config'
import type { ParkWalker } from '../ParkSystem'
import { randRange, type Rng } from '../types'

/** Bola de heno: x en px del parque, altura sobre el suelo, velocidades y giro (rad). */
export interface HayBall {
  x: number
  up: number
  vx: number
  vy: number
  spin: number
}

/** Salpicadura de un charco. */
export interface PuddleSplash {
  x: number
  t: number
}

/**
 * (L4·62) Guardería: las crías recién nacidas corren tras las bolas de heno, chapotean en los charcos y se
 * tumban a dormir de noche. Es solo juego: no cuesta nada ni pide atención.
 */
export class NurserySystem {
  readonly balls: readonly HayBall[] = Array.from({ length: NURSERY.balls }, () => ({ x: 0, up: 0, vx: 0, vy: 0, spin: 0 }))
  readonly splashes: readonly PuddleSplash[] = Array.from({ length: 4 }, () => ({ x: 0, t: 99 }))
  private left = 0
  private right = 0

  constructor(private readonly rng: Rng) {}

  /** Coloca las bolas al construir la guardería o al moverse su tramo. */
  place(left: number, right: number): void {
    if (left === this.left && right === this.right) return
    const w = right - left
    this.balls.forEach((b, i) => {
      b.x = this.right > this.left ? b.x + left - this.left : left + w * (0.28 + 0.26 * i)
      b.up = 0
    })
    this.left = left
    this.right = right
  }

  /** x del charco más cercano. */
  private puddle(x: number): number {
    const w = this.right - this.left
    let best = this.left + w * NURSERY.puddles[0]
    for (const f of NURSERY.puddles) if (Math.abs(this.left + w * f - x) < Math.abs(best - x)) best = this.left + w * f
    return best
  }

  /** Bolas y salpicaduras. */
  update(dt: number): void {
    const lo = this.left + NURSERY.margin
    const hi = this.right - NURSERY.margin
    for (const s of this.splashes) s.t += dt
    for (const b of this.balls) {
      b.vy -= NURSERY.gravity * dt
      b.up += b.vy * dt
      if (b.up <= 0) {
        b.up = 0
        b.vy = Math.abs(b.vy) > 24 ? -b.vy * NURSERY.bounce : 0
      }
      b.x += b.vx * dt
      b.vx *= Math.max(0, 1 - NURSERY.drag * dt)
      if (Math.abs(b.vx) < 2) b.vx = 0
      b.spin += (b.vx * dt) / NURSERY.ballR
      if (b.x < lo || b.x > hi) {
        b.x = Math.min(hi, Math.max(lo, b.x))
        b.vx = -b.vx * 0.6
      }
    }
  }

  /** Decide a qué juega una cría durante un rato. */
  private choose(w: ParkWalker, night: boolean): void {
    const r = this.rng()
    w.goal = NaN
    if (night && r < 0.7) {
      w.act = 'sleep'
      w.pose = 'idle'
      w.timer = randRange(this.rng, 7, 13)
    } else if (r < 0.56) {
      w.act = 'chase'
      w.timer = randRange(this.rng, 5, 9)
    } else if (r < 0.8) {
      w.act = 'puddle'
      w.goal = this.puddle(w.x) + randRange(this.rng, -13, 13)
      w.timer = randRange(this.rng, 5, 8)
    } else {
      w.act = 'none'
      w.pose = r < 0.9 ? 'eat' : 'idle'
      w.timer = randRange(this.rng, 1.4, 3)
    }
  }

  /** Un paso de juego. Devuelve true si acaba de hacer una gracia (patada o chapuzón). */
  play(w: ParkWalker, dt: number, night: boolean): boolean {
    if (w.timer <= 0) this.choose(w, night)
    const run = NURSERY.run * dt
    if (w.act === 'chase') {
      const b = this.nearest(w.x)
      if (!b) return false
      const gap = b.x - w.x
      if (Math.abs(gap) <= NURSERY.reach + 2) {
        w.pose = 'idle'
        if (b.up > 16 || Math.abs(b.vx) > 40) return false
        // Patada hacia donde mira; si no hay sitio, al otro lado.
        const to = b.x + w.dir * 90 > this.right - NURSERY.margin ? -1 : b.x + w.dir * 90 < this.left + NURSERY.margin ? 1 : w.dir
        b.vx = to * NURSERY.kick * (0.75 + this.rng() * 0.5)
        b.vy = NURSERY.hop * (0.7 + this.rng() * 0.6)
        return true
      }
      w.dir = gap > 0 ? 1 : -1
      w.pose = 'walk'
      w.x = Math.min(w.maxX, Math.max(w.minX, w.x + w.dir * Math.min(run, Math.abs(gap) - NURSERY.reach)))
      return false
    }
    if (w.act === 'puddle') {
      if (!Number.isNaN(w.goal)) {
        const gap = w.goal - w.x
        w.pose = 'walk'
        w.dir = gap >= 0 ? 1 : -1
        w.x += Math.max(-run, Math.min(run, gap))
        if (Math.abs(gap) > run) return false
        w.goal = NaN
        w.phase = 0
        w.timer = NURSERY.hopSeconds * 5
        return false
      }
      // Salta en el sitio: cada caída, un chapuzón.
      w.pose = 'idle'
      const before = Math.floor((w.phase - dt) / NURSERY.hopSeconds)
      if (Math.floor(w.phase / NURSERY.hopSeconds) === before || w.phase < NURSERY.hopSeconds) return false
      let s = this.splashes[0]
      for (const o of this.splashes) if (s && o.t > s.t) s = o
      if (s) {
        s.x = w.x
        s.t = 0
      }
      return true
    }
    return false
  }

  private nearest(x: number): HayBall | null {
    let best: HayBall | null = null
    for (const b of this.balls) if (!best || Math.abs(b.x - x) < Math.abs(best.x - x)) best = b
    return best
  }

  /** Altura del salto en el charco (px). */
  static hop(w: ParkWalker): number {
    if (w.act !== 'puddle' || !Number.isNaN(w.goal)) return 0
    return Math.abs(Math.sin((w.phase / NURSERY.hopSeconds) * Math.PI)) * NURSERY.hopHeight
  }

  /** Suelo sobre el que ruedan las bolas. */
  static readonly floor = GROUND_Y + 4
}
