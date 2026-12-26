import { LIMITS } from '../config'
import { randRange, type Rng } from '../types'

/**
 * Partículas ambientales del lugar (máx. 15, aparte de las 60 de efectos): esporas y luciérnagas
 * en el Valle de Helechos, polvo de ámbar en el Cañón, burbujas en la Laguna, mariposas en el Parque.
 * Pool fijo.
 */
/** (L4) `petals`: pétalos de magnolia que caen; `glints`: destellos de sal; `leaves`: hojas de ginkgo que caen dando vueltas; `marine`: nieve marina, lo que baja despacio desde la superficie. (F3·23) `snow`: copos en el Bosque Boreal; `embers`: brasas que suben en la Caldera. */
export type AmbientKind = 'spores' | 'dust' | 'butterflies' | 'bubbles' | 'snow' | 'embers' | 'petals' | 'glints' | 'leaves' | 'marine'

export interface AmbientMote {
  x: number
  y: number
  vx: number
  vy: number
  phase: number
}

export class AmbientParticles {
  readonly motes: AmbientMote[] = []
  kind: AmbientKind = 'spores'
  private width = 1280

  constructor(private readonly rng: Rng, private readonly height: number) {
    for (let i = 0; i < LIMITS.ambientParticles; i++) this.motes.push({ x: 0, y: 0, vx: 0, vy: 0, phase: 0 })
    this.reseed()
  }

  setKind(kind: AmbientKind): void {
    if (kind === this.kind) return
    this.kind = kind
    this.reseed()
  }

  resize(width: number): void {
    this.width = width
    this.reseed()
  }

  private reseed(): void {
    for (const m of this.motes) this.place(m, randRange(this.rng, 0, this.width))
  }

  private place(m: AmbientMote, x: number): void {
    m.x = x
    // Las mariposas van a la altura de las flores, no por el cielo.
    m.y = randRange(this.rng, this.top(), this.height - 20)
    m.phase = this.rng() * Math.PI * 2
    m.vx = this.kind === 'dust' ? randRange(this.rng, 8, 18) : randRange(this.rng, -6, 6)
    m.vy = this.kind === 'spores' ? randRange(this.rng, -4, -1) : this.kind === 'bubbles' ? randRange(this.rng, -12, -5) : randRange(this.rng, -2, 2)
    if (this.kind === 'bubbles') m.vx = randRange(this.rng, -2, 2)
    if (this.kind === 'snow') m.vy = randRange(this.rng, 6, 12)
    if (this.kind === 'embers') m.vy = randRange(this.rng, -14, -6)
    if (this.kind === 'petals') {
      m.vx = randRange(this.rng, -14, -4)
      m.vy = randRange(this.rng, 5, 10)
    }
    if (this.kind === 'leaves') {
      m.vx = randRange(this.rng, -11, -2)
      m.vy = randRange(this.rng, 6, 12)
    }
    if (this.kind === 'marine') {
      m.vx = randRange(this.rng, -3, 1)
      m.vy = randRange(this.rng, 2, 5)
    }
    if (this.kind === 'glints') m.vx = m.vy = 0
  }

  private top(): number {
    return this.kind === 'butterflies' ? 66 : 30
  }

  update(dt: number, scroll: number): void {
    for (const m of this.motes) {
      m.phase += dt * (this.kind === 'butterflies' ? 6 : 1.5)
      m.x += m.vx * dt - scroll
      m.y += m.vy * dt + Math.sin(m.phase) * 0.15
      if (m.x < -8) this.place(m, this.width + 4)
      else if (m.x > this.width + 8) this.place(m, -4)
      // Las burbujas suben hasta la superficie y renacen en el fondo.
      if ((this.kind === 'bubbles' || this.kind === 'embers') && m.y < 28) m.y = this.height - 18
      else if ((this.kind === 'snow' || this.kind === 'petals' || this.kind === 'leaves' || this.kind === 'marine') && m.y > this.height - 12) m.y = 30
      else if (m.y < this.top() - 4 || m.y > this.height - 10) m.y = randRange(this.rng, this.top() + 10, this.height - 24)
    }
  }
}
