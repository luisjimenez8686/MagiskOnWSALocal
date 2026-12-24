import { RECYCLE } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'
import { supplyCost, type SuppliesState, type SupplyId } from '../combat/FieldSupplies'

/**
 * (L4·77) Seguro de Expedición y Reciclaje: los insumos que sobran vuelven a ser madera y piedra, y las raciones que
 * no caben en el Rover se cambian solas por material o por fondos de emergencia. Lógica pura.
 */
export const INSURANCE_MODES = ['materials', 'funds', 'off'] as const
export type InsuranceMode = (typeof INSURANCE_MODES)[number]

export interface RecycleState {
  /** Qué hace el Seguro con lo que no cabe. */
  mode: InsuranceMode
  /** Raciones sobrantes que aún no llegan a un lote. */
  scrap: number
  /** Recuperado en total. */
  wood: number
  stone: number
  funds: number
}

export function newRecycle(): RecycleState {
  return { mode: 'materials', scrap: 0, wood: 0, stone: 0, funds: 0 }
}

/** Material que devuelve una carga de insumo. */
export function salvageOf(id: SupplyId): { wood: number; stone: number } {
  const c = supplyCost(id)
  return { wood: Math.floor(c.wood * RECYCLE.supply), stone: Math.floor(c.stone * RECYCLE.supply) }
}

/** Desmonta una carga. Devuelve el material, o null si no hay ninguna. */
export function salvage(s: SuppliesState, id: SupplyId): { wood: number; stone: number } | null {
  if (s[id] <= 0) return null
  s[id]--
  return salvageOf(id)
}

/** Fondos de emergencia por un lote de raciones. */
export function rationFunds(fundsPerMinute: number): number {
  return Math.max(RECYCLE.fundsMin, Math.round((fundsPerMinute / 60) * RECYCLE.fundsSeconds))
}

/** Apunta raciones que no han cabido; devuelve los lotes completos que salen. */
export function addScrap(s: RecycleState, n: number): number {
  s.scrap += n
  const lots = Math.floor(s.scrap / RECYCLE.batch)
  s.scrap -= lots * RECYCLE.batch
  return lots
}

export function parseRecycle(v: unknown): RecycleState {
  const o = asRec(v)
  return {
    mode: INSURANCE_MODES.find((m) => m === o['mode']) ?? 'materials',
    scrap: posInt(o['scrap'], 0, 0, RECYCLE.batch - 1),
    wood: posInt(o['wood'], 0, 0, 1e12),
    stone: posInt(o['stone'], 0, 0, 1e12),
    funds: posInt(o['funds'], 0, 0, 1e15),
  }
}
