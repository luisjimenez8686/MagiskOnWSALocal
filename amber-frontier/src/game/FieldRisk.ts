import { ATTACK, HURT } from './config'
import { isSpeciesId, type SpeciesId } from './speciesCatalog'
import { SPECIALIST_IDS, type SpecialistId } from './SpecialistSystem'

/**
 * Los dinosaurios también ganan. Lo que el equipo va recogiendo en una salida (`Haul`) no está a salvo hasta que la termina: si un
 * animal los alcanza, una parte se queda por el camino. Y a quien hiere le toca una temporada de vendas: sigue con el
 * grupo, pero rinde menos hasta curarse. Aquí solo están las cuentas; quién ataca y a quién lo deciden `Standoff`, `StalkSystem` y `GameWorld`.
 *
 * Nunca se pierde más de lo recogido en esa salida: lo de antes ya está en la base.
 */
export interface Haul {
  funds: number
  wood: number
  stone: number
  dna: Partial<Record<SpeciesId, number>>
}

/** Cómo los ha alcanzado: de un golpe los derriba, hiere a alguien, se lleva parte de la carga del vehículo o tumba a todo el grupo. */
export type Blow = 'knock' | 'wound' | 'cargo' | 'rout'
export const lossOf = (b: Blow): number => HURT.loss[b]

export interface Loss {
  funds: number
  wood: number
  stone: number
  dna: number
}

export interface FieldRiskState {
  /** s de juego que le faltan a cada uno para estar como nuevo (0 = bien), y quién lo hirió. */
  hurt: Record<SpecialistId, number>
  by: Record<SpecialistId, SpeciesId | null>
  haul: Haul
  /** Mochilas rotas: parte (0–1) que se queda por el camino hasta volver a la base, y lo que ya se ha ido dejando así, en fondos. */
  torn: number
  owed: number
  /** Veces que un dinosaurio se ha salido con la suya. */
  beaten: number
}

const each = <T>(v: T): Record<SpecialistId, T> => {
  const out = {} as Record<SpecialistId, T>
  for (const id of SPECIALIST_IDS) out[id] = v
  return out
}

export function newFieldRisk(): FieldRiskState {
  return { hurt: each(0), by: each<SpeciesId | null>(null), haul: { funds: 0, wood: 0, stone: 0, dna: {} }, torn: 0, owed: 0, beaten: 0 }
}

const rec = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const amount = (v: unknown, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : 0)

/** Nunca lanza: lo que no se entiende se queda como si no hubiera pasado nada. */
export function parseFieldRisk(raw: unknown): FieldRiskState {
  const out = newFieldRisk()
  const o = rec(raw)
  const hurt = rec(o['hurt'])
  const by = rec(o['by'])
  let n = 0
  for (const id of SPECIALIST_IDS) {
    const left = amount(hurt[id], HURT.heal)
    if (left <= 0 || n >= HURT.max) continue
    n++
    out.hurt[id] = left
    const who = by[id]
    out.by[id] = isSpeciesId(who) ? who : null
  }
  const h = rec(o['haul'])
  out.haul.funds = amount(h['funds'], 1e15)
  out.haul.wood = amount(h['wood'], 1e9)
  out.haul.stone = amount(h['stone'], 1e9)
  for (const [id, v] of Object.entries(rec(h['dna']))) {
    const dna = Math.floor(amount(v, 99999))
    if (isSpeciesId(id) && dna > 0) out.haul.dna[id] = dna
  }
  out.torn = amount(o['torn'], HURT.torn)
  out.owed = out.torn > 0 ? amount(o['owed'], out.haul.funds) : 0
  out.beaten = Math.floor(amount(o['beaten'], 1e9))
  return out
}

export class FieldRisk {
  /** Lo que se ha perdido en el último golpe (siempre el mismo objeto). */
  readonly loss: Loss = { funds: 0, wood: 0, stone: 0, dna: 0 }
  /** Rinde cada uno (1 = del todo): lo lee el cálculo del escuadrón. */
  readonly fit: Record<SpecialistId, number> = each(1)

  constructor(public state: FieldRiskState) {
    this.assess()
  }

  load(state: FieldRiskState): void {
    this.state = state
    this.assess()
  }

  private assess(): void {
    for (const id of SPECIALIST_IDS) this.fit[id] = this.state.hurt[id] > 0 ? HURT.fit : 1
  }

  // ---------------------------------------------------------------- el morral de la salida

  gather(funds: number, wood = 0, stone = 0): void {
    const h = this.state.haul
    h.funds += Math.max(0, funds)
    this.state.owed += Math.max(0, funds) * this.state.torn
    h.wood += Math.max(0, wood)
    h.stone += Math.max(0, stone)
  }

  sample(id: SpeciesId, n: number): void {
    if (n > 0) this.state.haul.dna[id] = (this.state.haul.dna[id] ?? 0) + n
  }

  /** Muestras de ADN que se llevan encima, de todas las especies. */
  get samples(): number {
    let n = 0
    const d = this.state.haul.dna
    for (const id in d) n += d[id as SpeciesId] ?? 0
    return n
  }

  /** ¿Hay algo que perder? */
  get loaded(): boolean {
    const h = this.state.haul
    return h.funds >= 1 || h.wood >= 1 || h.stone >= 1 || this.samples > 0
  }

  /** Salida terminada: todo lo recogido llega a la base. */
  secure(): void {
    const h = this.state.haul
    h.funds = h.wood = h.stone = 0
    h.dna = {}
    this.state.torn = this.state.owed = 0
  }

  /** Un golpe rompe las mochilas: desde ahora también se pierde esa parte de lo que recojan, hasta que vuelvan. */
  tear(share: number): void {
    const s = this.state
    const k = Math.max(0, Math.min(1, share))
    s.owed = Math.min(s.haul.funds, s.owed * (1 - k))
    s.torn = Math.min(HURT.torn, 1 - (1 - s.torn) * (1 - k))
  }

  /** Lo que falta al volver con las mochilas rotas, como parte de todo lo que traen. */
  get leaked(): number {
    const s = this.state
    if (s.torn <= 0) return 0
    return s.haul.funds > 0 ? Math.min(HURT.torn, s.owed / s.haul.funds) : s.torn
  }

  /**
   * Se pierde esa parte de lo que llevan encima. `spare`: de cada cosa, lo que de verdad queda por perder (puede haberse gastado
   * ya). Quien llama descuenta `loss` y, especie a especie, lo que recibe en `drop`.
   */
  spill(share: number, spare: Pick<Loss, 'funds' | 'wood' | 'stone'>, stock: (id: SpeciesId) => number, drop: (id: SpeciesId, n: number) => void): Loss {
    const h = this.state.haul
    const l = this.loss
    const k = Math.max(0, Math.min(1, share))
    l.funds = Math.min(Math.floor(h.funds * k), Math.floor(Math.max(0, spare.funds)))
    l.wood = Math.min(Math.floor(h.wood * k), Math.floor(Math.max(0, spare.wood)))
    l.stone = Math.min(Math.floor(h.stone * k), Math.floor(Math.max(0, spare.stone)))
    h.funds -= l.funds
    h.wood -= l.wood
    h.stone -= l.stone
    l.dna = 0
    for (const key in h.dna) {
      const id = key as SpeciesId
      const have = h.dna[id] ?? 0
      // Con pocas muestras también se nota: se redondea hacia arriba.
      const n = Math.min(Math.ceil(have * k), Math.floor(stock(id)))
      if (n <= 0) continue
      h.dna[id] = have - n
      if (have - n <= 0) delete h.dna[id]
      l.dna += n
      drop(id, n)
    }
    return l
  }

  // ---------------------------------------------------------------- los heridos

  isHurt(id: SpecialistId): boolean {
    return this.state.hurt[id] > 0
  }

  get wounded(): number {
    let n = 0
    for (const id of SPECIALIST_IDS) if (this.state.hurt[id] > 0) n++
    return n
  }

  /** Hiere a alguien. false si ya lo estaba o si ya hay demasiados: entonces todo queda en el susto. */
  wound(id: SpecialistId, by: SpeciesId): boolean {
    const s = this.state
    if (s.hurt[id] > 0 || this.wounded >= HURT.max) return false
    s.hurt[id] = HURT.heal
    s.by[id] = by
    this.assess()
    return true
  }

  /** Pasa el tiempo. Devuelve a quien acaba de curarse (uno por paso), o null. */
  mend(dt: number): SpecialistId | null {
    const s = this.state
    let well: SpecialistId | null = null
    for (const id of SPECIALIST_IDS) {
      if (s.hurt[id] <= 0) continue
      s.hurt[id] = Math.max(0, s.hurt[id] - dt)
      if (s.hurt[id] > 0) continue
      if (well !== null) {
        s.hurt[id] = 0.01
        continue
      }
      well = id
      s.by[id] = null
    }
    if (well !== null) this.assess()
    return well
  }

  /** Raciones que cuesta una cura completa ahora mismo. */
  cureCost(id: SpecialistId): number {
    return Math.max(1, Math.ceil((HURT.cure * this.state.hurt[id]) / HURT.heal))
  }

  /** Lo cura del todo (botiquín, o un buen descanso). */
  cure(id: SpecialistId): boolean {
    if (this.state.hurt[id] <= 0) return false
    this.state.hurt[id] = 0
    this.state.by[id] = null
    this.assess()
    return true
  }
}

/** ¿Los alcanza en la huida? Cuanto mejor preparado va el equipo, más difícil. `edge`: preparación para este nivel (1 = la justa). */
export function catchChance(edge: number): number {
  const c = ATTACK.catch
  return Math.max(c.min, Math.min(c.max, c.base - c.ahead * (Math.min(ATTACK.stop.edgeMax, edge) - 1)))
}
