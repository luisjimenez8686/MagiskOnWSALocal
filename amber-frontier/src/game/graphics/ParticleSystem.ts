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
  /** Vaivén de lo que cae planeando (px/s a cada lado). */
  sway: number
  look: ParticleLook
}
/** Un cuadradito, un pétalo que gira al caer o una gota de ámbar. */
export type ParticleLook = 'dot' | 'petal' | 'amber'

/**
 * Partículas cuadradas pixeladas con física simple. Pool fijo: nunca más de LIMITS.particles vivas
 * y sin asignaciones por frame (se reciclan los objetos).
 */
export class ParticleSystem {
  readonly particles: Particle[] = []
  private readonly pool: Particle[] = []
  groundY = 0

  constructor(private readonly rng: Rng) {}

  private spawn(p: Omit<Particle, 'age' | 'sway' | 'look'>, sway = 0, look: ParticleLook = 'dot'): void {
    if (this.particles.length >= LIMITS.particles) return
    const obj = this.pool.pop() ?? ({} as Particle)
    Object.assign(obj, p)
    obj.age = 0
    obj.sway = sway
    obj.look = look
    this.particles.push(obj)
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

  /** Aura vertical de píxeles dorados ascendiendo (subida de nivel, eclosión, Pomodoro). */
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

  /** Pequeña nube de partículas (polvo de pasos, chispas de ADN, hojas). */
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

  /** Destellos de ADN (hélice ámbar) que suben desde un hallazgo. */
  dnaSparkle(x: number, y: number, count = 8): void {
    this.goldenAura(x, y, 10, count)
  }

  /** (L5·87) Pétalos (o ámbar) que caen planeando, sin prisa, y se posan: cada uno sale un poco más arriba que el anterior. */
  petals(x: number, y: number, spread: number, colors: readonly string[], count: number, look: ParticleLook = 'petal'): void {
    const rng = this.rng
    const amber = look === 'amber'
    for (let i = 0; i < count; i++) {
      const top = y - randRange(rng, 0, 34)
      const vy = amber ? randRange(rng, 24, 34) : randRange(rng, 17, 26)
      const size = amber ? 4 : 3
      this.spawn({
        x: x + randRange(rng, -spread, spread),
        y: top,
        vx: randRange(rng, -3, 5),
        vy,
        size,
        color: colors[i % colors.length] ?? '#ffffff',
        // Lo justo para llegar al suelo y quedarse posado un momento.
        life: Math.max(1, (this.groundY - size - top) / vy) + randRange(rng, 0.7, 1.5),
        gravity: 0,
        bounce: 0,
      }, amber ? randRange(rng, 2, 5) : randRange(rng, 9, 17), look)
    }
  }

  /** Corazones/píxeles verdes al rescatar (vínculo logrado). */
  bond(x: number, y: number): void {
    this.puff(x, y, ['#86efac', '#4ade80', '#fef3c7'], 12, 8)
    this.goldenAura(x, y, 24, 10)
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
      p.x += (p.sway > 0 ? p.vx + p.sway * Math.sin(p.age * 2.1 + p.life * 7) : p.vx) * dt
      p.y += p.vy * dt
      const floor = this.groundY - p.size
      if (p.sway > 0 && p.y > floor) {
        // El pétalo se posa y ahí se queda hasta que se borra.
        p.y = floor
        p.vx = p.vy = p.sway = 0
      }
      if (p.bounce > 0 && p.y > floor && p.vy > 0) {
        p.y = floor
        p.vy = -p.vy * p.bounce
        p.vx *= 0.7
      }
      this.particles[write++] = p
    }
    this.particles.length = write

  }

  /** Desplaza todo con el scroll de la expedición (el equipo camina anclado). */
  scroll(dx: number, dy = 0): void {
    for (const p of this.particles) {
      p.x -= dx
      p.y -= dy
    }
  }

  /** Esquirlas de roca al picar: saltan hacia el lado de quien pica, caen y rebotan en el suelo de la galería. */
  chips(x: number, y: number, colors: readonly string[], count: number, dir: number): void {
    const rng = this.rng
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + randRange(rng, -5, 5),
        y: y + randRange(rng, -8, 8),
        vx: dir * randRange(rng, 8, 62) + randRange(rng, -14, 14),
        vy: randRange(rng, -92, -18),
        size: randInt(rng, 1, 3),
        color: colors[i % colors.length] ?? '#ffffff',
        life: randRange(rng, 0.45, 0.95),
        gravity: 420,
        bounce: 0.32,
      })
    }
  }
}
