import { LIMITS } from '../config'
import { randInt, randRange, type Rng } from '../types'

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  age: number
  life: number
  gravity: number
  /** Coeficiente de rebote contra el suelo (0 = se queda pegada). */
  bounce: number
}

export interface Slash {
  x: number
  y: number
  age: number
  life: number
}

/**
 * Partículas cuadradas pixeladas con física simple. Pool fijo: nunca más de LIMITS.particles vivas
 * y sin asignaciones por frame (se reciclan los objetos).
 */
export class ParticleSystem {
  readonly particles: Particle[] = []
  readonly slashes: Slash[] = []
  private readonly pool: Particle[] = []
  groundY = 0

  constructor(private readonly rng: Rng) {}

  private spawn(p: Omit<Particle, 'age'>): void {
    if (this.particles.length >= LIMITS.particles) return
    const obj = this.pool.pop() ?? ({} as Particle)
    Object.assign(obj, p)
    obj.age = 0
    this.particles.push(obj)
  }

  /** Chispas en el punto de impacto. */
  hitSparks(x: number, y: number, crit: boolean): void {
    const rng = this.rng
    const count = crit ? randInt(rng, 12, 15) : randInt(rng, 5, 8)
    const colors = crit ? ['#fde047', '#fb923c', '#facc15'] : ['#ffffff', '#f87171', '#fecaca']
    for (let i = 0; i < count; i++) {
      const angle = randRange(rng, -Math.PI * 0.95, -Math.PI * 0.05)
      const speed = randRange(rng, crit ? 70 : 50, crit ? 170 : 120)
      this.spawn({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: randInt(rng, 2, crit ? 4 : 3),
        color: colors[i % colors.length] ?? '#ffffff',
        life: randRange(rng, 0.25, 0.5),
        gravity: 420,
        bounce: 0.35,
      })
    }
    if (crit) this.slashes.push({ x, y, age: 0, life: 0.16 })
  }

  /** Explosión de píxeles del color del enemigo + monedas doradas. */
  deathBurst(x: number, y: number, color: string): void {
    const rng = this.rng
    const count = randInt(rng, 15, 20)
    for (let i = 0; i < count; i++) {
      const angle = randRange(rng, -Math.PI, 0)
      const speed = randRange(rng, 40, 140)
      this.spawn({
        x: x + randRange(rng, -6, 6),
        y: y + randRange(rng, -6, 6),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: randInt(rng, 2, 4),
        color,
        life: randRange(rng, 0.4, 0.8),
        gravity: 380,
        bounce: 0.4,
      })
    }
    this.coins(x, y, randInt(rng, 3, 5))
  }

  coins(x: number, y: number, count: number): void {
    const rng = this.rng
    for (let i = 0; i < count; i++) {
      this.spawn({
        x,
        y,
        vx: randRange(rng, -50, 50),
        vy: randRange(rng, -190, -130),
        size: 3,
        color: i % 2 === 0 ? '#fbbf24' : '#fde68a',
        life: randRange(rng, 0.8, 1.1),
        gravity: 520,
        bounce: 0.5,
      })
    }
  }

  /** Aura vertical de píxeles dorados ascendiendo (subida de nivel, Jefe Pomodoro). */
  goldenAura(x: number, y: number, width: number, count = 14): void {
    const rng = this.rng
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + randRange(rng, -width / 2, width / 2),
        y: y - randRange(rng, 0, 10),
        vx: randRange(rng, -6, 6),
        vy: randRange(rng, -70, -35),
        size: randInt(rng, 2, 3),
        color: i % 3 === 0 ? '#fff7cc' : '#facc15',
        life: randRange(rng, 0.6, 1.1),
        gravity: -15,
        bounce: 0,
      })
    }
  }

  /** Aliento de dragón: cono de partículas hacia la izquierda (fuego o hielo). */
  breath(x: number, y: number, colors: readonly string[], count = 10): void {
    const rng = this.rng
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + randRange(rng, -2, 2),
        y: y + randRange(rng, -3, 3),
        vx: randRange(rng, -170, -90),
        vy: randRange(rng, -25, 25),
        size: randInt(rng, 2, 4),
        color: colors[i % colors.length] ?? '#ffffff',
        life: randRange(rng, 0.3, 0.55),
        gravity: 0,
        bounce: 0,
      })
    }
  }

  /** Pequeña nube de partículas (estela de bola de fuego, quemadura...). */
  puff(x: number, y: number, colors: readonly string[], count: number, spread = 3): void {
    const rng = this.rng
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + randRange(rng, -spread, spread),
        y: y + randRange(rng, -spread, spread),
        vx: randRange(rng, -15, 15),
        vy: randRange(rng, -40, -10),
        size: randInt(rng, 2, 3),
        color: colors[i % colors.length] ?? '#ffffff',
        life: randRange(rng, 0.2, 0.45),
        gravity: -10,
        bounce: 0,
      })
    }
  }

  update(dt: number): void {
    let write = 0
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i]
      if (!p) continue
      p.age += dt
      if (p.age >= p.life) {
        this.pool.push(p)
        continue
      }
      p.vy += p.gravity * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      const floor = this.groundY - p.size
      if (p.bounce > 0 && p.y > floor && p.vy > 0) {
        p.y = floor
        p.vy = -p.vy * p.bounce
        p.vx *= 0.7
      }
      this.particles[write++] = p
    }
    this.particles.length = write

    let s = 0
    for (let i = 0; i < this.slashes.length; i++) {
      const sl = this.slashes[i]
      if (!sl) continue
      sl.age += dt
      if (sl.age < sl.life) this.slashes[s++] = sl
    }
    this.slashes.length = s
  }

  /** Desplaza todo con el scroll del mundo (cuando el héroe "camina" anclado). */
  scroll(dx: number): void {
    for (const p of this.particles) p.x -= dx
    for (const s of this.slashes) s.x -= dx
  }
}
