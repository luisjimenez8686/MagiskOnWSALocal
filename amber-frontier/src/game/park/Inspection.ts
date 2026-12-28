import { INSPECTION, SURPRISE } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'
import type { ParkSystem } from '../ParkSystem'
import { randRange, type Rng } from '../types'
import { HABITAT_IDS } from './Habitat'

/** (L4·65) Rangos de la visita, de menos a más. */
export const INSPECT_RANKS = ['C', 'B', 'A', 'S'] as const
export type InspectRank = (typeof INSPECT_RANKS)[number]
export type InspectCriterion = 'welfare' | 'fences' | 'habitats'
export const INSPECT_CRITERIA: readonly InspectCriterion[] = ['welfare', 'fences', 'habitats']

/** (L5·48) Objetivo sorpresa: ver un recinto vacunado, visitar la Guardería o pasear por un Distrito Temático. */
export const SURPRISES = ['vaccine', 'nursery', 'district'] as const
export type Surprise = (typeof SURPRISES)[number]

export interface InspectionState {
  /** Último día local con visita por calendario. */
  day: number
  /** Contratos cobrados cuando llegó la última visita (−1: aún no se sabe). */
  contracts: number
  /** Veces que se logró cada rango (C, B, A, S) y último resultado (−1: ninguno). */
  wins: number[]
  last: number
}

export function newInspectionState(): InspectionState {
  return { day: 0, contracts: -1, wins: INSPECT_RANKS.map(() => 0), last: -1 }
}

export function parseInspection(v: unknown): InspectionState {
  const base = newInspectionState()
  const o = asRec(v)
  base.day = posInt(o['day'], 0, 0, 10_000_000)
  base.contracts = posInt(o['contracts'], -1, -1, 1e9)
  const wins = Array.isArray(o['wins']) ? o['wins'] : []
  base.wins = base.wins.map((_, i) => posInt(wins[i], 0, 0, 1e9))
  base.last = posInt(o['last'], -1, -1, INSPECT_RANKS.length - 1)
  return base
}

/** Lo que miden ahora mismo: valor de cada criterio, sus puntos (0–3) y el rango que darían. */
export interface InspectionReport {
  readonly value: Record<InspectCriterion, number>
  readonly points: Record<InspectCriterion, number>
  score: number
  rank: number
}

const grade = (v: number, steps: readonly number[]): number => {
  let n = 0
  for (const s of steps) if (v >= s - 1e-6) n++
  return n
}

/** Un inspector del grupo que recorre el paseo. */
export interface Inspector {
  x: number
  dir: 1 | -1
  phase: number
}

/**
 * (L4·65) Visita de Inspectores: miércoles y sábado, o tras cobrar tres contratos. Durante tres minutos recorren el
 * parque y al irse puntúan tres cosas a la vista: bienestar medio, cercas al día y variedad de hábitats. Lo que se
 * mejore mientras están dentro cuenta.
 */
export class InspectionSystem {
  /** Segundos que quedan de visita (0 = no hay). */
  left = 0
  /** El grupo está parado tomando notas. */
  noting = 0
  private nextNote = 0
  /** (L5·48) Lo que quieren ver además hoy (null si no toca), cuánto llevan mirándolo y si ya lo han visto. */
  surprise: Surprise | null = null
  look = 0
  met = false
  readonly crew: readonly Inspector[] = Array.from({ length: INSPECTION.crew }, () => ({ x: 0, dir: 1 as 1 | -1, phase: 0 }))
  readonly report: InspectionReport = { value: { welfare: 0, fences: 0, habitats: 0 }, points: { welfare: 0, fences: 0, habitats: 0 }, score: 0, rank: 0 }

  constructor(public state: InspectionState, private readonly rng: Rng) {}

  get active(): boolean {
    return this.left > 0
  }

  /** ¿Es día de visita? (0 = lunes) */
  static visitDay(weekday: number): boolean {
    return (INSPECTION.days as readonly number[]).includes(weekday)
  }

  /** Días que faltan para la próxima visita de calendario (0 = hoy, si aún no ha venido). */
  daysLeft(day: number, weekday: number): number {
    for (let d = 0; d < 7; d++) if (InspectionSystem.visitDay((weekday + d) % 7) && day + d !== this.state.day) return d
    return 7
  }

  /** Contratos por cobrar para que vengan antes. */
  contractsLeft(completed: number): number {
    return this.state.contracts < 0 ? INSPECTION.contracts : Math.max(0, INSPECTION.contracts - (completed - this.state.contracts))
  }

  /** Comprueba el calendario y los contratos (1 Hz); empieza la visita si toca. */
  check(day: number, weekday: number, completed: number, park: ParkSystem): boolean {
    const s = this.state
    if (s.contracts < 0 || s.contracts > completed) s.contracts = completed
    if (this.active || park.speciesCount < INSPECTION.minSpecies) return false
    const today = InspectionSystem.visitDay(weekday) && s.day !== day
    if (!today && completed - s.contracts < INSPECTION.contracts) return false
    if (today) s.day = day
    s.contracts = completed
    this.start(park, InspectionSystem.visitDay(weekday) ? InspectionSystem.surpriseOf(day, park) : null)
    return true
  }

  /** (L5·48) El objetivo de ese día, entre los que este parque puede enseñar (null si ninguno). Siempre el mismo para el mismo día. */
  static surpriseOf(day: number, park: ParkSystem): Surprise | null {
    let n = 0
    for (const g of SURPRISES) if (InspectionSystem.canShow(g, park)) n++
    if (n === 0) return null
    let k = ((Math.imul(day, 2654435761) >>> 16) + day) % n
    for (const g of SURPRISES) if (InspectionSystem.canShow(g, park) && k-- === 0) return g
    return null
  }

  private static canShow(g: Surprise, park: ParkSystem): boolean {
    if (g === 'vaccine') return park.state.clinic
    if (g === 'nursery') return park.state.nursery
    for (const p of park.plots()) if (p.id !== null && park.districtOf(p.id) !== null) return true
    return false
  }

  /** (L5·48) ¿Se ve desde `x` lo que piden? */
  static shows(g: Surprise, park: ParkSystem, x: number): boolean {
    for (const p of park.plots()) {
      if (x < p.left || x > p.right) continue
      if (g === 'nursery') return p.kind === 'nursery'
      if (p.id === null) return false
      if (g === 'district') return park.districtOf(p.id) !== null
      return (park.enclosure(p.id)?.vaccine ?? 0) > 0 || (p.mate !== null && (park.enclosure(p.mate)?.vaccine ?? 0) > 0)
    }
    return false
  }

  /** (L5·48) Centro del tramo más cercano que lo enseña (px del parque), o NaN si aún no hay ninguno. */
  static where(g: Surprise, park: ParkSystem): number {
    let best = NaN
    const mid = park.camera.x + park.width / 2
    for (const p of park.plots()) {
      const x = (p.left + p.right) / 2
      if (InspectionSystem.shows(g, park, x) && !(Math.abs(x - mid) >= Math.abs(best - mid))) best = x
    }
    return best
  }

  /** (L5·48) Cuenta lo que llevan parados ante lo que querían ver. */
  private inspect(dt: number, park: ParkSystem): void {
    if (this.surprise === null || this.met) return
    const x = this.crew[0]?.x ?? 0
    // Solo cuenta lo que ven con el grupo a la vista.
    const seen = x > park.camera.x && x < park.camera.x + park.width && InspectionSystem.shows(this.surprise, park, x)
    this.look = seen ? this.look + dt : Math.max(0, this.look - dt)
    if (this.look >= SURPRISE.look) this.met = true
  }

  start(park: ParkSystem, surprise: Surprise | null = null): void {
    this.left = INSPECTION.seconds
    this.surprise = surprise
    this.look = 0
    this.met = false
    this.noting = 0
    this.nextNote = 3
    const x = park.camera.x + park.width * 0.72
    this.crew.forEach((c, i) => {
      c.x = x + i * INSPECTION.gap
      c.dir = -1
      c.phase = i * 1.7
    })
    this.measure(park)
  }

  /** Mide los tres criterios en `report`. */
  measure(park: ParkSystem): InspectionReport {
    const r = this.report
    let mask = 0
    for (const id of park.exhibited()) {
      const e = park.enclosure(id)
      if (e) mask |= 1 << HABITAT_IDS.indexOf(e.habitat)
    }
    let habitats = 0
    for (let m = mask; m !== 0; m >>>= 1) habitats += m & 1
    r.value.welfare = park.averageWelfare()
    r.value.fences = park.securityRatio()
    r.value.habitats = habitats
    r.points.welfare = grade(r.value.welfare, INSPECTION.welfare)
    r.points.fences = grade(r.value.fences, INSPECTION.fences)
    r.points.habitats = grade(r.value.habitats, INSPECTION.habitats)
    r.score = r.points.welfare + r.points.fences + r.points.habitats
    r.rank = grade(r.score, INSPECTION.ranks)
    return r
  }

  /** Avanza la visita. Devuelve el rango cuando termina (−1 si sigue o no hay). */
  update(dt: number, park: ParkSystem): number {
    if (!this.active) return -1
    this.left = Math.max(0, this.left - dt)
    this.stroll(dt, park)
    this.inspect(dt, park)
    if (this.left > 0) return -1
    const rank = this.measure(park).rank
    this.state.last = rank
    this.state.wins[rank] = (this.state.wins[rank] ?? 0) + 1
    return rank
  }

  /** Van juntos por el paseo, sin perder de vista lo que mira la cámara, y se paran a tomar notas. */
  private stroll(dt: number, park: ParkSystem): void {
    for (const c of this.crew) c.phase += dt
    if (this.noting > 0) {
      this.noting -= dt
      return
    }
    this.nextNote -= dt
    if (this.nextNote <= 0) {
      this.nextNote = randRange(this.rng, INSPECTION.noteEvery[0], INSPECTION.noteEvery[1])
      this.noting = INSPECTION.noteSeconds
      return
    }
    const lead = this.crew[0]
    if (!lead) return
    const lo = park.promenadeFrom + 20
    const hi = park.worldWidth - 80
    const from = Math.max(lo, park.camera.x + park.width * 0.12)
    const to = Math.min(hi, park.camera.x + park.width * 0.84)
    // Si la cámara se ha ido lejos, reaparecen por el lado del que viene.
    if (lead.x < park.camera.x - 160 || lead.x > park.camera.x + park.width + 160) {
      const left = lead.x < park.camera.x
      const at = Math.min(hi, Math.max(lo, left ? park.camera.x - 40 : park.camera.x + park.width + 20))
      this.crew.forEach((c, i) => { c.x = at + (left ? -i : i) * INSPECTION.gap })
    }
    if (lead.x <= from) for (const c of this.crew) c.dir = 1
    else if (lead.x >= to) for (const c of this.crew) c.dir = -1
    this.crew.forEach((c, i) => {
      // Cada cual a su distancia del primero, por detrás según se camina.
      const goal = i === 0 ? c.x + c.dir * INSPECTION.walk * dt : lead.x - c.dir * i * INSPECTION.gap
      const step = INSPECTION.walk * 1.7 * dt
      c.x += Math.max(-step, Math.min(step, goal - c.x))
    })
  }
}
