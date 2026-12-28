import { DINO_BOX, GROUND_Y, GROWTH, NURSERY } from '../config'
import type { ParkWalker } from '../ParkSystem'
import { SPECIES } from '../speciesCatalog'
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

/** (L5·36) Ronda del Veterinario por la guardería. `turn`: s que le quedan de darse la vuelta; `alpha`: entra y sale fundiéndose. */
export interface VetRound {
  on: boolean
  x: number
  dir: 1 | -1
  walked: number
  t: number
  turn: number
  alpha: number
  phase: 'come' | 'check' | 'note' | 'leave'
}

const S = NURSERY.seesaw
const V = NURSERY.vet

/**
 * (L4·62) Guardería: las crías recién nacidas corren tras las bolas de heno, chapotean en los charcos y se
 * tumban a dormir de noche. Es solo juego: no cuesta nada ni pide atención.
 *
 * (L5·36) Con tres o más a la vez hay más con lo que jugar (balancín, móvil colgante y otro charco) y pasa el Veterinario.
 */
export class NurserySystem {
  readonly balls: readonly HayBall[] = Array.from({ length: NURSERY.balls }, () => ({ x: 0, up: 0, vx: 0, vy: 0, spin: 0 }))
  readonly splashes: readonly PuddleSplash[] = Array.from({ length: 4 }, () => ({ x: 0, t: 99 }))
  private left = 0
  private right = 0
  /** Cuánto se ve lo que aparece con tres crías (0–1). */
  show = 0
  /** Inclinación del balancín (rad; > 0 = baja la derecha) y giro del móvil. */
  tilt: number = S.tilt * 0.8
  spin = 0
  readonly vet: VetRound = { on: false, x: 0, dir: 1, walked: 0, t: 0, turn: 0, alpha: 0, phase: 'come' }
  private on = false
  private spinV = 0
  private swing = 0
  private peak = false
  /** Quién ocupa cada lado del balancín (camino de él o ya encima) y quién pesa ya en él. */
  private readonly taken: [boolean, boolean] = [false, false]
  private readonly load: [boolean, boolean] = [false, false]
  private vetWait: number = V.first
  private patient: ParkWalker | null = null
  private readonly seen: number[] = []

  constructor(private readonly rng: Rng, private readonly whim: Rng) {}

  /** ¿Hay bastantes crías para que la guardería se anime? */
  get lively(): boolean {
    return this.on
  }

  get mobileX(): number {
    return this.left + (this.right - this.left) * NURSERY.mobile
  }

  get seesawX(): number {
    return this.left + (this.right - this.left) * S.at
  }

  get extraX(): number {
    return this.left + (this.right - this.left) * NURSERY.extraPuddle
  }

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

  /** x de uno de los charcos: cada cría al suyo, para que no se amontonen. */
  private puddle(): number {
    const w = this.right - this.left
    const n = NURSERY.puddles.length + (this.on ? 1 : 0)
    const i = Math.min(n - 1, Math.floor(this.whim() * n))
    return i < NURSERY.puddles.length ? this.left + w * (NURSERY.puddles[i] ?? NURSERY.puddles[0]) : this.extraX
  }

  /** Bolas, salpicaduras, balancín, móvil y Veterinario. Devuelve la cría a la que acaban de revisar. */
  update(dt: number, walkers: readonly ParkWalker[], night: boolean): ParkWalker | null {
    let n = 0
    let riding = false
    this.taken[0] = this.taken[1] = false
    for (const w of walkers) {
      if (!w.crib) continue
      n++
      if (w.act !== 'ride') continue
      this.taken[w.lane < 0.5 ? 0 : 1] = true
      riding = true
    }
    this.on = n >= NURSERY.lively
    this.show = Math.max(0, Math.min(1, this.show + ((this.on || riding ? 1 : -1) * dt) / NURSERY.fade))
    this.rock(dt)
    // El móvil gira despacio; un cabezazo lo acelera.
    this.spinV += ((this.spinV < 0 ? -0.5 : 0.5) - this.spinV) * Math.min(1, dt * 0.5)
    this.spin += this.spinV * dt
    this.toys(dt)
    return this.round(dt, walkers, night)
  }

  /** Balancín: con dos encima sube y baja; con una, se queda de su lado. */
  private rock(dt: number): void {
    const [l, r] = this.load
    const before = this.tilt
    // El vaivén empieza en la inclinación que ya tiene: subir la segunda no da un tirón.
    if (!(l && r)) this.swing = Math.asin(Math.max(-1, Math.min(1, this.tilt / S.tilt)))
    else this.swing += (dt / S.period) * Math.PI * 2
    const goal = l && r ? Math.sin(this.swing) * S.tilt : l ? -S.tilt : r ? S.tilt : this.tilt < 0 ? -S.tilt * 0.8 : S.tilt * 0.8
    this.tilt += (goal - this.tilt) * Math.min(1, dt * (l && r ? 7 : 4))
    this.peak = l && r && Math.sign(before) !== Math.sign(this.tilt)
    this.load[0] = this.load[1] = false
  }

  private toys(dt: number): void {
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
    if (this.on && !night && this.treat(w)) return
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
      w.goal = this.puddle() + randRange(this.rng, -13, 13)
      w.timer = randRange(this.rng, 5, 8)
    } else {
      w.act = 'none'
      w.pose = r < 0.9 ? 'eat' : 'idle'
      w.timer = randRange(this.rng, 1.4, 3)
    }
  }

  /** (L5·36) ¿Le apetece el balancín o el móvil? Si alguien espera en el balancín, casi siempre va a acompañarle. */
  private treat(w: ParkWalker): boolean {
    const r = this.whim()
    const [a, b] = this.taken
    const alone = a !== b
    if (!(a && b) && r < (alone ? 0.7 : 0.3)) {
      const side = a ? 1 : b ? 0 : w.x < this.seesawX ? 0 : 1
      this.taken[side] = true
      w.act = 'ride'
      w.lane = side
      w.settle = 0
      w.goal = this.seesawX + (side === 0 ? -S.seat : S.seat)
      w.timer = 40
      return true
    }
    if (r > 0.82) {
      w.act = 'gaze'
      w.goal = this.mobileX + randRange(this.whim, -14, 14)
      w.timer = 40
      return true
    }
    return false
  }

  /** Anda hacia `w.goal`; true cuando llega. */
  private walk(w: ParkWalker, run: number): boolean {
    const gap = w.goal - w.x
    w.pose = 'walk'
    if (Math.abs(gap) > 0.5) w.dir = gap >= 0 ? 1 : -1
    w.x += Math.max(-run, Math.min(run, gap))
    if (Math.abs(gap) > run) return false
    w.goal = NaN
    w.phase = 0
    return true
  }

  /** Balancín: llega a su lado, sube de un saltito, se mece y baja. */
  private ride(w: ParkWalker, run: number): boolean {
    const side = w.lane < 0.5 ? 0 : 1
    if (!Number.isNaN(w.goal)) {
      if (!this.on) w.goal = w.x
      if (!this.walk(w, run)) return false
      w.pose = 'idle'
      if (!this.on) {
        w.act = 'none'
        w.timer = 0
        return false
      }
      w.dir = side === 0 ? 1 : -1
      w.timer = randRange(this.whim, S.stayMin, S.stayMax)
      return false
    }
    w.pose = 'idle'
    if (!this.on) w.timer = Math.min(w.timer, 0)
    if (w.settle >= 1) this.load[side] = true
    if (w.timer <= 0 && w.settle <= 0) {
      w.act = 'none'
      w.timer = 0.3
    }
    return w.settle >= 1 && this.peak && side === 0
  }

  /** Sube al balancín o baja de él (también si la llaman a mitad: nunca cae de golpe). */
  settle(w: ParkWalker, dt: number): void {
    const up = w.act === 'ride' && Number.isNaN(w.goal) && w.timer > 0
    if (up || w.settle > 0) w.settle = Math.max(0, Math.min(1, w.settle + ((up ? 1 : -1) * dt) / S.mount))
  }

  /** Altura (px) de quien está en el balancín. */
  lift(w: ParkWalker): number {
    if (w.settle <= 0) return 0
    const e = w.settle * w.settle * (3 - 2 * w.settle)
    return e * (S.up + S.r - (w.lane < 0.5 ? -1 : 1) * Math.sin(this.tilt) * S.seat) + Math.sin(w.settle * Math.PI) * 6
  }

  /** Bajo el móvil: mira hacia arriba y lo hace girar a cabezazos. */
  private gaze(w: ParkWalker, dt: number, run: number): boolean {
    if (!Number.isNaN(w.goal)) {
      if (this.walk(w, run)) w.timer = NURSERY.hopSeconds * 7
      return false
    }
    // Primero lo mira un momento y luego salta.
    w.pose = 'roar'
    const k = Math.floor(w.phase / NURSERY.hopSeconds)
    if (k < 3 || Math.floor((w.phase - dt) / NURSERY.hopSeconds) === k) return false
    this.spinV = Math.max(-6, Math.min(6, this.spinV + w.dir * 2.2))
    return true
  }

  // ---------------------------------------------------------------- Veterinario

  /** Media cría más el brazo de quien la revisa (px). */
  private static gap(w: ParkWalker): number {
    return (DINO_BOX[SPECIES[w.species].size].w * GROWTH.hatchlingScale) / 2 + 15
  }

  private static tag(w: ParkWalker): number {
    return w.life * 1000 + w.species.length * 31 + w.species.charCodeAt(0)
  }

  /** La siguiente por ver: la más cercana que no duerma ni esté en el balancín. */
  private pick(walkers: readonly ParkWalker[]): ParkWalker | null {
    let best: ParkWalker | null = null
    for (const w of walkers) {
      if (!w.crib || w.act === 'sleep' || w.act === 'ride' || w.settle > 0 || w.care !== 'none' || this.seen.includes(NurserySystem.tag(w))) continue
      if (!best || Math.abs(w.x - this.vet.x) < Math.abs(best.x - this.vet.x)) best = w
    }
    return best
  }

  private round(dt: number, walkers: readonly ParkWalker[], night: boolean): ParkWalker | null {
    const v = this.vet
    if (!v.on) {
      if (!this.on || night) return null
      this.vetWait -= dt
      if (this.vetWait > 0) return null
      const west = this.whim() < 0.5
      v.on = true
      v.x = west ? this.left + 40 : this.right - 40
      v.dir = west ? 1 : -1
      v.phase = 'come'
      v.walked = v.t = v.turn = v.alpha = 0
      this.seen.length = 0
      this.patient = null
      return null
    }
    v.t += dt
    if (v.phase !== 'leave') v.alpha = Math.min(1, v.alpha + dt * 2)
    if (v.turn > 0) {
      v.turn = Math.max(0, v.turn - dt)
      return null
    }
    // Si han rehecho la plantilla, la misma cría es otro objeto.
    let p = this.patient
    if (p && !walkers.includes(p)) {
      const was = p
      p = null
      for (const w of walkers) if (w.crib && w.species === was.species && w.life === was.life) p = w
      this.patient = p
    }
    switch (v.phase) {
      case 'come': {
        if (!p) {
          if (this.on && !night && this.seen.length < V.kids) p = this.patient = this.pick(walkers)
          if (!p) {
            if (!this.on || night || this.seen.length >= V.kids || v.t > V.patience) this.depart()
            return null
          }
        }
        if (p.act === 'sleep' || p.act === 'ride' || p.care !== 'none') {
          this.patient = null
          return null
        }
        const reach = NurserySystem.gap(p)
        const dx = p.x - v.x
        if (Math.abs(dx) < reach + 26) this.hold(p)
        // Se queda a un brazo de ella; si está encima, se aparta.
        const side = dx >= 0 ? 1 : -1
        const to = Math.max(this.left + 30, Math.min(this.right - 30, p.x - side * reach))
        if (this.step(to, dt)) {
          if (this.face(p.x >= v.x ? 1 : -1)) return null
          v.phase = 'check'
          v.t = 0
        }
        return null
      }
      case 'check':
        if (p) this.hold(p)
        if (v.t < V.check) return null
        v.phase = 'note'
        v.t = 0
        if (p) {
          this.seen.push(NurserySystem.tag(p))
          p.timer = 0.6
        }
        this.patient = null
        return p
      case 'note':
        if (v.t < V.note) return null
        v.phase = 'come'
        v.t = 0
        if (this.seen.length >= V.kids || !this.on) this.depart()
        return null
      case 'leave': {
        const edge = v.x < (this.left + this.right) / 2 ? this.left + 34 : this.right - 34
        const there = this.step(edge, dt)
        const far = Math.abs(edge - v.x)
        if (far < 26) v.alpha = Math.min(v.alpha, far / 26)
        if (there) {
          v.on = false
          v.alpha = 0
          this.vetWait = randRange(this.whim, V.everyMin, V.everyMax)
        }
        return null
      }
    }
  }

  private depart(): void {
    this.patient = null
    this.vet.phase = 'leave'
    this.vet.t = 0
  }

  /** La cría se queda quieta y mira a quien la revisa. */
  private hold(w: ParkWalker): void {
    w.act = 'checkup'
    w.goal = NaN
    w.timer = 0.5
    w.dir = this.vet.x >= w.x ? 1 : -1
  }

  /** ¿Tiene que girarse hacia `d`? Entonces empieza a hacerlo. */
  private face(d: 1 | -1): boolean {
    if (this.vet.dir === d) return false
    this.vet.dir = d
    this.vet.turn = V.spin
    return true
  }

  /** Un paso hacia `to`; true si ya está. */
  private step(to: number, dt: number): boolean {
    const v = this.vet
    const dx = to - v.x
    if (Math.abs(dx) < 1.5) return true
    if (this.face(dx > 0 ? 1 : -1)) return false
    const s = Math.min(Math.abs(dx), V.speed * dt)
    v.x += v.dir * s
    v.walked += s
    return false
  }

  /** Un paso de juego. Devuelve true si acaba de hacer una gracia (patada o chapuzón). */
  play(w: ParkWalker, dt: number, night: boolean): boolean {
    const run = NURSERY.run * dt
    if (w.timer <= 0 && w.settle <= 0 && w.act !== 'ride') this.choose(w, night)
    if (w.act === 'ride') return this.ride(w, run)
    // Bajando del balancín.
    if (w.settle > 0) return false
    if (w.act === 'gaze') return this.gaze(w, dt, run)
    if (w.act === 'checkup') {
      w.pose = 'idle'
      return false
    }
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
    if ((w.act !== 'puddle' && w.act !== 'gaze') || !Number.isNaN(w.goal)) return 0
    if (w.act === 'gaze' && w.phase < NURSERY.hopSeconds * 2) return 0
    return Math.abs(Math.sin((w.phase / NURSERY.hopSeconds) * Math.PI)) * NURSERY.hopHeight
  }

  /** Suelo sobre el que ruedan las bolas. */
  static readonly floor = GROUND_Y + 4
}
