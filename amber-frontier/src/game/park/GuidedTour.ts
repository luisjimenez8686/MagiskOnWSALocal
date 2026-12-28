import { GUIDE } from '../config'
import type { ParkSystem, VisitorProfile } from '../ParkSystem'
import { randRange, type Rng } from '../types'

/** Quien va en la visita: el guía es el primero. */
export interface TourMember {
  x: number
  dir: 1 | -1
  phase: number
  profile: VisitorProfile
  /** Puesto dentro de los de su perfil. */
  look: number
  /** Dónde se coloca en la parada (px desde el guía) y segundos que le quedan a su reacción. */
  seat: number
  react: number
  /** Está parado. */
  still: boolean
}

export type TourStop = 'museum' | 'district'

/** Lo que cobra una parada: propina del grupo y dónde. */
export interface TourPay {
  amount: number
  x: number
  stop: TourStop
}

/** Perfiles que se apuntan a la visita, por orden. */
const JOIN: readonly VisitorProfile[] = ['family', 'photographer', 'scientist', 'family', 'photographer', 'vip']
const NEVER = -1

/**
 * (L5·42) Visita guiada a pie: desde el nivel 5 un guía lleva a tres o cuatro visitantes por los Distritos Temáticos y el Museo.
 * En cada parada explica lo que hay, el grupo se asombra por turnos y deja una propina. Se mueven por donde mira la cámara, sin
 * apariciones: entran por un lado de la vista y, al acabar, salen por el otro. Lógica pura.
 */
export class GuidedTour {
  on = false
  /** Explicación en curso (s que le quedan). */
  talk = 0
  /** Cuántos van, con el guía. */
  size = 0
  readonly crew: readonly TourMember[] = Array.from({ length: GUIDE.guests[1] + 1 }, () => ({
    x: 0, dir: 1 as 1 | -1, phase: 0, profile: 'family' as VisitorProfile, look: 0, seat: 0, react: 0, still: false,
  }))
  /** Parada a la que van: dónde, qué es y qué tramo del plano (−1 = ninguna: se marchan). */
  stopX = 0
  stopKind: TourStop = 'district'
  private stopAt = NEVER
  private wait: number = GUIDE.first
  private left = 0
  /** Tramos ya visitados en esta vuelta, un bit por parada elegida (por su x). */
  private readonly seen: number[] = []
  private readonly pay: TourPay = { amount: 0, x: 0, stop: 'district' }

  constructor(private readonly rng: Rng) {}

  /** ¿Hay algo que enseñar en este parque? */
  static ready(park: ParkSystem): boolean {
    if (park.state.level < GUIDE.level) return false
    if (park.museum > 0) return true
    for (const p of park.plots()) if (p.id !== null && park.districtOf(p.id) !== null) return true
    return false
  }

  /** Avanza la visita. Devuelve lo que cobra la parada que acaba de terminar, o null (objeto reutilizado). */
  update(dt: number, park: ParkSystem, open: boolean): TourPay | null {
    if (!this.on) {
      if (this.wait > 0) this.wait -= dt
      if (this.wait <= 0 && open && !this.begin(park)) this.wait = 5
      return null
    }
    const guide = this.crew[0]
    if (!guide) return null
    for (let i = 0; i < this.size; i++) {
      const m = this.crew[i]
      if (!m) continue
      m.phase += dt
      if (m.react > 0) m.react -= dt
    }
    // La cámara saltó a otra parte del parque: esta visita sigue sin que se la vea, y la siguiente empezará allí.
    if (guide.x < park.camera.x - park.width * 0.6 || guide.x > park.camera.x + park.width * 1.6) {
      this.finish(GUIDE.first)
      return null
    }
    if (this.talk > 0) return this.explain(dt, park)
    if (this.walk(dt)) {
      this.talk = GUIDE.talk
      for (let i = 1; i < this.size; i++) {
        const m = this.crew[i]
        if (m) m.dir = m.x <= guide.x ? 1 : -1
      }
      guide.dir = 1
      return null
    }
    // Se van: terminan al salir de la vista.
    if (this.stopAt === NEVER && (guide.x < park.camera.x - 90 || guide.x > park.camera.x + park.width + 90)) this.finish(GUIDE.every)
    return null
  }

  /** Reúne al grupo a un lado de la vista. */
  private begin(park: ParkSystem): boolean {
    if (park.state.level < GUIDE.level) return false
    this.seen.length = 0
    this.left = GUIDE.stops
    if (!this.next(park, park.camera.x + park.width * 0.5)) return false
    const from = this.stopX - park.camera.x > park.width * 0.45 ? -1 : 1
    const lo = park.promenadeFrom + 14
    const hi = park.worldWidth - 60
    const x = Math.min(hi, Math.max(lo, from < 0 ? park.camera.x - 30 : park.camera.x + park.width + 30))
    this.size = 1 + GUIDE.guests[0] + Math.floor(this.rng() * (GUIDE.guests[1] - GUIDE.guests[0] + 1))
    const turn = Math.floor(this.rng() * JOIN.length)
    for (let i = 0; i < this.size; i++) {
      const m = this.crew[i]
      if (!m) continue
      m.dir = from < 0 ? 1 : -1
      m.x = x - m.dir * i * GUIDE.gap * 1.2
      m.phase = this.rng() * 9
      m.profile = JOIN[(turn + i) % JOIN.length] ?? 'family'
      m.look = Math.floor(this.rng() * 6)
      m.react = 0
      // Alrededor de quien explica, a los dos lados y a distinta distancia.
      m.seat = i === 0 ? 0 : (i % 2 ? -1 : 1) * (GUIDE.gap * Math.ceil(i / 2) + 5 + this.rng() * 5)
    }
    this.on = true
    this.talk = 0
    return true
  }

  /** Elige la parada más cercana a `from` de las que se ven y aún no ha enseñado. */
  private next(park: ParkSystem, from: number): boolean {
    this.stopAt = NEVER
    if (this.left <= 0) return false
    const lo = park.camera.x + GUIDE.reach
    const hi = park.camera.x + park.width - GUIDE.reach
    let best = Infinity
    const plots = park.plots()
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i]
      if (!p) continue
      let x = NaN
      let kind: TourStop = 'district'
      if (p.kind === 'entrance' && park.museum > 0) {
        // El Museo va detrás del pórtico.
        x = p.stops[2] ?? NaN
        kind = 'museum'
      } else if (p.id !== null && park.districtOf(p.id) !== null) x = (p.left + p.right) / 2
      if (Number.isNaN(x) || x < lo || x > hi || this.seen.includes(i)) continue
      const d = Math.abs(x - from)
      if (d >= best) continue
      best = d
      this.stopAt = i
      this.stopX = Math.round(x)
      this.stopKind = kind
    }
    return this.stopAt !== NEVER
  }

  /** Todos andan: el guía delante y los demás detrás, cada uno a su paso. Devuelve si el guía ha llegado a la parada. */
  private walk(dt: number): boolean {
    const guide = this.crew[0]
    if (!guide) return false
    let there = false
    if (this.stopAt !== NEVER) {
      const d = this.stopX - guide.x
      guide.dir = d >= 0 ? 1 : -1
      const step = GUIDE.walk * dt
      there = Math.abs(d) <= step
      guide.x += there ? d : guide.dir * step
    } else guide.x += guide.dir * GUIDE.walk * dt
    guide.still = there
    // El guía espera a que lleguen todos.
    let settled = there
    for (let i = 1; i < this.size; i++) {
      const m = this.crew[i]
      if (!m) continue
      // Al llegar se abren en corro; de camino, van detrás.
      const near = this.stopAt !== NEVER && Math.abs(this.stopX - guide.x) < GUIDE.gap * 2
      const goal = near ? this.stopX + m.seat : guide.x - guide.dir * i * GUIDE.gap * (1 + Math.sin(m.phase * 0.5 + i) * 0.12)
      const d = goal - m.x
      const step = GUIDE.walk * (Math.abs(d) > GUIDE.gap ? 1.6 : 1) * dt
      if (Math.abs(d) > 0.5) m.dir = Math.abs(d) > 2 ? (d >= 0 ? 1 : -1) : m.dir
      m.x += Math.max(-step, Math.min(step, d))
      m.still = Math.abs(d) < 0.6
      if (near && Math.abs(goal - m.x) > 1.5) settled = false
    }
    return settled
  }

  /** Explica; el grupo se asombra por turnos y al final deja su propina. */
  private explain(dt: number, park: ParkSystem): TourPay | null {
    const before = GUIDE.talk - this.talk
    this.talk = Math.max(0, this.talk - dt)
    const t = GUIDE.talk - this.talk
    for (let i = 1; i < this.size; i++) {
      const m = this.crew[i]
      const at = 1 + i * 1.1
      if (m && before < at && t >= at) m.react = 2.2
    }
    if (this.talk > 0) return null
    const guide = this.crew[0]
    this.seen.push(this.stopAt)
    this.left--
    const pay = this.pay
    pay.amount = Math.max(1, Math.round(GUIDE.tip * (this.size - 1) * park.state.level * (1 + park.tipBonus)))
    pay.x = this.stopX
    pay.stop = this.stopKind
    // Sin más paradas a la vista, sigue por donde iba hasta perderse.
    if (guide && !this.next(park, guide.x)) guide.dir = randRange(this.rng, 0, 1) < 0.5 ? 1 : -1
    return pay
  }

  private finish(wait: number): void {
    this.on = false
    this.talk = 0
    this.size = 0
    this.wait = wait
  }
}
