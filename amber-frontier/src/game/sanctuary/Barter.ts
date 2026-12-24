import { BARTER } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'
import { SUPPLY_IDS, type SupplyId } from '../combat/FieldSupplies'
import { mulberry } from '../world/AtlasSystem'

/**
 * (L4·72) Barco de Suministros: cada 2 h de computadora en uso atraca con 3 trueques, los mismos para el mismo bloque. Uno es
 * de materiales, otro de ciencia y otro de intendencia; cada uno se hace una vez. Nada se compra con dinero real.
 * Con protección contra el retroceso del reloj, igual que los contratos. Lógica pura.
 */
export type BarterGood = 'funds' | 'wood' | 'stone' | 'rations' | 'fossils' | 'amber' | SupplyId

export interface BarterSide {
  good: BarterGood
  n: number
}

export interface BarterOffer {
  give: BarterSide
  get: BarterSide
}

export interface BarterState {
  block: number
  lastSeen: number
  /** Nivel del Parque y fondos por minuto al llegar el barco: fijan las cantidades hasta que se va. */
  park: number
  income: number
  /** Trueques ya hechos en este bloque (un bit por hueco). */
  taken: number
  /** Trueques hechos en total. */
  trades: number
}

export function newBarter(): BarterState {
  return { block: -1, lastSeen: 0, park: 1, income: 0, taken: 0, trades: 0 }
}

/** `m` = material, `s` = ciencia, `1` = tal cual. */
type Rate = readonly [BarterGood, number, 'm' | 's' | '1']
const MATERIALS: readonly (readonly [Rate, Rate])[] = [
  [['wood', 40, 'm'], ['stone', 62, 'm']],
  [['stone', 60, 'm'], ['wood', 36, 'm']],
  [['rations', 30, '1'], ['wood', 14, 'm']],
  [['rations', 30, '1'], ['stone', 20, 'm']],
]
const SCIENCE: readonly (readonly [Rate, Rate])[] = [
  [['fossils', 10, 's'], ['amber', 5, 's']],
  [['amber', 6, 's'], ['fossils', 9, 's']],
  [['stone', 90, 'm'], ['fossils', 5, 's']],
  [['wood', 60, 'm'], ['fossils', 5, 's']],
]
/** Cargas de cada insumo por las que se cambian los fondos. */
const CRATES: Readonly<Record<SupplyId, number>> = { darts: 3, lure: 2, extraction: 2, battery: 2, repair: 2 }

/** Redondea a una cifra que se lea bien (2 significativas a partir de 100). */
function tidy(n: number): number {
  const v = Math.max(1, Math.round(n))
  const step = v >= 100 ? Math.pow(10, Math.floor(Math.log10(v)) - 1) : 1
  return Math.round(v / step) * step
}

/** Los 3 trueques de un bloque: deterministas para el mismo bloque, nivel de Parque e ingresos. */
export function offersFor(block: number, park: number, income: number): readonly BarterOffer[] {
  const r = mulberry((Math.imul(block, 2654435761) ^ 0xb04) >>> 0)
  const at = (list: readonly number[]): number => list[Math.max(0, Math.min(list.length, park) - 1)] ?? 1
  const k = { m: at(BARTER.material), s: at(BARTER.science), 1: 1 }
  const side = ([good, n, by]: Rate): BarterSide => ({ good, n: tidy(n * k[by]) })
  const pick = (list: readonly (readonly [Rate, Rate])[]): BarterOffer => {
    const [give, get] = list[Math.floor(r() * list.length)] ?? (list[0] as readonly [Rate, Rate])
    return { give: side(give), get: side(get) }
  }
  const goods = pick(MATERIALS)
  const science = pick(SCIENCE)
  const price = (minutes: number): number => tidy(Math.max(BARTER.fundsMin * k.m, income * minutes))
  // La intendencia: 4 de cada 5 veces, una caja de insumos; si no, un cargamento de madera.
  const crate = SUPPLY_IDS[Math.floor(r() * SUPPLY_IDS.length)] ?? 'lure'
  const stores: BarterOffer = r() < 0.8
    ? { give: { good: 'funds', n: price(BARTER.supplyMinutes) }, get: { good: crate, n: CRATES[crate] } }
    : { give: { good: 'funds', n: price(BARTER.woodMinutes) }, get: side(['wood', 45, 'm']) }
  return [goods, science, stores]
}

/** Comprueba el reloj (1 Hz). Devuelve true si ha llegado un barco nuevo. */
export function tickBarter(s: BarterState, now: number, park: number, income: number): boolean {
  if (now < s.lastSeen - BARTER.rollbackToleranceMs) return false
  s.lastSeen = Math.max(s.lastSeen, now)
  const block = Math.floor(s.lastSeen / BARTER.rotateMs)
  if (block <= s.block) return false
  s.block = block
  s.park = park
  s.income = Math.floor(income)
  s.taken = 0
  return true
}

/** Milisegundos hasta el próximo barco. */
export function barterLeft(s: BarterState, now: number): number {
  return Math.max(0, (s.block + 1) * BARTER.rotateMs - Math.max(now, s.lastSeen))
}

export function isTaken(s: BarterState, i: number): boolean {
  return (s.taken & (1 << i)) !== 0
}

/** ¿Le queda algo por cambiar? Con los 3 trueques hechos, el barco zarpa hasta el bloque siguiente. */
export function docked(s: BarterState): boolean {
  return s.block >= 0 && s.taken !== (1 << BARTER.slots) - 1
}

export function parseBarter(v: unknown): BarterState {
  const o = asRec(v)
  const seen = o['lastSeen']
  return {
    block: typeof o['block'] === 'number' && Number.isFinite(o['block']) ? Math.max(-1, Math.floor(o['block'])) : -1,
    lastSeen: typeof seen === 'number' && Number.isFinite(seen) && seen > 0 ? seen : 0,
    park: posInt(o['park'], 1, 1, BARTER.material.length),
    income: posInt(o['income'], 0, 0, 1e15),
    taken: posInt(o['taken'], 0, 0, (1 << BARTER.slots) - 1),
    trades: posInt(o['trades'], 0, 0, 1e9),
  }
}
