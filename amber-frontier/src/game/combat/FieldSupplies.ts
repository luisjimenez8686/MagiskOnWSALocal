import { FIELD_SUPPLIES } from '../config'

/**
 * (L3·5) Insumos de Campo fabricados con Madera, Piedra y Raciones. Lógica pura.
 * - Dardos de Ámbar: +20 % de daño contra un Jefe Apex (se gasta 1 al empezar cada combate de Jefe).
 * - Señuelo Acústico: +15 % de aparición de Élites durante 1 expedición.
 * - Bengala de Extracción: +25 % de ADN durante 1 expedición.
 * - (L4·19) Batería de Sobrecarga: +40 % de energía al instante. Kit de Reparación: +30 % de vida.
 * Señuelo y Bengala se gastan al completar la expedición (al vencer al Jefe Apex).
 */
export type SupplyId = 'darts' | 'lure' | 'extraction' | 'battery' | 'repair'
export const SUPPLY_IDS: readonly SupplyId[] = ['darts', 'lure', 'extraction', 'battery', 'repair']

export type SuppliesState = Record<SupplyId, number>

export interface Stock {
  wood: number
  stone: number
  rations: number
}

export function newSupplies(): SuppliesState {
  return { darts: 0, lure: 0, extraction: 0, battery: 0, repair: 0 }
}

export function supplyCost(id: SupplyId): Stock {
  const c = FIELD_SUPPLIES[id]
  return { wood: c.wood, stone: c.stone, rations: c.rations }
}

export type CraftResult = 'ok' | 'max' | 'materials'

/** Fabrica una carga gastando del almacén `res` (lo modifica). */
export function craftSupply(s: SuppliesState, id: SupplyId, res: Stock): CraftResult {
  if (s[id] >= FIELD_SUPPLIES.max) return 'max'
  const c = FIELD_SUPPLIES[id]
  if (res.wood < c.wood || res.stone < c.stone || res.rations < c.rations) return 'materials'
  res.wood -= c.wood
  res.stone -= c.stone
  res.rations -= c.rations
  s[id]++
  return 'ok'
}

/** Gasta una carga si la hay. */
export function useSupply(s: SuppliesState, id: SupplyId): boolean {
  if (s[id] <= 0) return false
  s[id]--
  return true
}

export function parseSupplies(v: unknown): SuppliesState {
  const s = newSupplies()
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return s
  const o = v as Record<string, unknown>
  for (const id of SUPPLY_IDS) {
    const n = o[id]
    if (typeof n === 'number' && Number.isFinite(n)) s[id] = Math.max(0, Math.min(FIELD_SUPPLIES.max, Math.floor(n)))
  }
  return s
}
