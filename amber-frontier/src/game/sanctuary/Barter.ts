import { BARTER, SURPLUS } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'
import { SUPPLY_IDS, type SupplyId } from '../combat/FieldSupplies'
import { mulberry } from '../world/AtlasSystem'

/**
 * (L4·72) Barco de Suministros: cada 2 h de computadora en uso atraca con 3 trueques, los mismos para el mismo bloque. Uno es
 * de materiales, otro de ciencia y otro de intendencia; cada uno se hace una vez. Nada se compra con dinero real.
 * Con protección contra el retroceso del reloj, igual que los contratos. Lógica pura.
 */
export type BarterGood = 'funds' | 'wood' | 'stone' | 'rations' | 'fossils' | 'amber' | SupplyId | SurplusGood | SurplusPrize
/** (L5·47) Lo que sobra y se puede entregar (el ADN, el de las especies con el genoma al 100 %), y lo que da el Lote de Excedentes. */
export const SURPLUS_GOODS = ['wood', 'stone', 'dna'] as const
export type SurplusGood = (typeof SURPLUS_GOODS)[number]
export const SURPLUS_PRIZES = ['piece', 'inclusion'] as const
export type SurplusPrize = (typeof SURPLUS_PRIZES)[number]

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
  /** Trueques ya hechos en este bloque (un bit por hueco; el siguiente a los normales es el del lote). */
  taken: number
  /** (L5·47) Lote Especial de Excedentes de este barco, si lo trae. */
  lot: BarterOffer | null
  /** Trueques hechos en total. */
  trades: number
}

export function newBarter(): BarterState {
  return { block: -1, lastSeen: 0, park: 1, income: 0, taken: 0, lot: null, trades: 0 }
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

/** (L5·47) Lo que hay de sobra de cada cosa y lo que aún falta por encontrar. */
export interface SurplusStock extends Readonly<Record<SurplusGood, number>> {
  readonly piece: boolean
  readonly inclusion: boolean
}

/**
 * (L5·47) Lote Especial de Excedentes: algunos barcos se llevan lo que más te sobra (madera, piedra o ADN de genomas completos) y
 * dejan una pieza de esqueleto que te falta o una inclusión de ámbar. Su azar va aparte: los tres trueques de siempre no cambian.
 */
export function surplusLot(block: number, park: number, have: SurplusStock): BarterOffer | null {
  const r = mulberry((Math.imul(block, 0x9e3779b1) ^ 0x4707) >>> 0)
  const comes = r() < SURPLUS.chance
  const rare = r() < SURPLUS.piece
  if (!comes || !(have.piece || have.inclusion)) return null
  const at = (list: readonly number[]): number => list[Math.max(0, Math.min(list.length, park) - 1)] ?? 1
  let give: BarterSide | null = null
  let most = 0
  for (const good of SURPLUS_GOODS) {
    const min = SURPLUS.min[good] * (good === 'dna' ? 1 : at(BARTER.material))
    const over = have[good] / min
    // Pide lo que más sobra, en proporción a lo que vale.
    if (over < SURPLUS.over || over <= most) continue
    most = over
    give = { good, n: tidy(Math.max(min, have[good] * SURPLUS.share)) }
  }
  if (!give) return null
  return { give, get: { good: have.piece && (rare || !have.inclusion) ? 'piece' : 'inclusion', n: 1 } }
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
  s.lot = null
  return true
}

/** Milisegundos hasta el próximo barco. */
export function barterLeft(s: BarterState, now: number): number {
  return Math.max(0, (s.block + 1) * BARTER.rotateMs - Math.max(now, s.lastSeen))
}

export function isTaken(s: BarterState, i: number): boolean {
  return (s.taken & (1 << i)) !== 0
}

/** ¿Le queda algo por cambiar? Con todos los trueques hechos, el barco zarpa hasta el bloque siguiente. */
export function docked(s: BarterState): boolean {
  return s.block >= 0 && s.taken !== (1 << (BARTER.slots + (s.lot ? 1 : 0))) - 1
}

function parseLot(v: unknown): BarterOffer | null {
  const o = asRec(v)
  const give = asRec(o['give'])
  const good = SURPLUS_GOODS.find((g) => g === give['good'])
  const prize = SURPLUS_PRIZES.find((g) => g === asRec(o['get'])['good'])
  const n = posInt(give['n'], 0, 0, 1e12)
  return good && prize && n > 0 ? { give: { good, n }, get: { good: prize, n: 1 } } : null
}

export function parseBarter(v: unknown): BarterState {
  const o = asRec(v)
  const seen = o['lastSeen']
  // L5·47: lote de excedentes (las partidas anteriores siguen con sus tres trueques).
  const lot = parseLot(o['lot'])
  return {
    block: typeof o['block'] === 'number' && Number.isFinite(o['block']) ? Math.max(-1, Math.floor(o['block'])) : -1,
    lastSeen: typeof seen === 'number' && Number.isFinite(seen) && seen > 0 ? seen : 0,
    park: posInt(o['park'], 1, 1, BARTER.material.length),
    income: posInt(o['income'], 0, 0, 1e15),
    taken: posInt(o['taken'], 0, 0, (1 << (BARTER.slots + 1)) - 1) & ((1 << (BARTER.slots + (lot ? 1 : 0))) - 1),
    lot,
    trades: posInt(o['trades'], 0, 0, 1e9),
  }
}
