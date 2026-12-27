import { CALIBRATION, SPECIALIST } from '../config'
import { GEAR_SLOTS, gearUpgradeCost, SPECIALIST_IDS, type GearSlot, type SpecialistId, type SpecialistState, type TeamState } from '../SpecialistSystem'

/**
 * (Extra·4) Calibración: con una pieza en su nivel máximo, los fondos siguen sirviendo. Cada calibración da un poco
 * más de daño, vida o precisión, y cada cinco sube un rango del módulo de la pieza (dos a elegir, sin coste al cambiar).
 */
export type ModuleChoice = 1 | 2
export const MODULE_CHOICES: readonly ModuleChoice[] = [1, 2]

/** Efecto de cada módulo por rango: [refuerzo A, refuerzo B] de herramienta, vestimenta y accesorio. */
export type ModuleFx = 'big' | 'aps' | 'def' | 'heal' | 'dna' | 'energy'
export const MODULE_FX: Readonly<Record<GearSlot, readonly [ModuleFx, ModuleFx]>> = {
  gear: ['big', 'aps'],
  outfit: ['def', 'heal'],
  gadget: ['dna', 'energy'],
}

export function moduleFx(slot: GearSlot, choice: ModuleChoice): ModuleFx {
  return MODULE_FX[slot][choice - 1] ?? MODULE_FX[slot][0]
}

/** Rango del módulo de una pieza (0 = aún sin módulo). */
export function moduleRank(cal: number): number {
  return Math.floor(cal / CALIBRATION.perRank)
}

/** (L5·30) Sellos que luce una pieza: 0 ninguno, 1 herrajes pulidos (C20), 2 ámbar incrustado (C50), 3 ámbar vivo (C100). */
export function calSeal(cal: number): number {
  let n = 0
  for (const at of CALIBRATION.seals) if (cal >= at) n++
  return n
}

/** Con qué nivel se dibuja una pieza: el suyo y, ya al máximo, uno más por cada sello. */
export function shownTier(tier: number, cal: number): number {
  return tier >= SPECIALIST.maxGearTier ? SPECIALIST.maxGearTier + calSeal(cal) : tier
}

export interface UpgradeCost {
  funds: number
  stone: number
}

/** Coste de la siguiente mejora de una pieza (nivel o calibración), o null si ya no queda ninguna. Escribe en `out`. */
export function nextCost(m: SpecialistState, slot: GearSlot, out: UpgradeCost): UpgradeCost | null {
  const tier = m.gear[slot]
  if (tier < SPECIALIST.maxGearTier) {
    out.funds = gearUpgradeCost(tier)
    out.stone = 0
    return out
  }
  const cal = m.cal[slot]
  if (cal >= CALIBRATION.max) return null
  out.funds = Math.round(CALIBRATION.costBase * Math.pow(CALIBRATION.costGrowth, cal))
  // El rango nuevo del módulo pide además piedra.
  out.stone = (cal + 1) % CALIBRATION.perRank === 0 ? CALIBRATION.stonePerRank * moduleRank(cal + 1) : 0
  return out
}

export interface NextPiece extends UpgradeCost {
  id: SpecialistId
  slot: GearSlot
}

const scratch: UpgradeCost = { funds: 0, stone: 0 }

/** La mejora más barata del equipo entero con la piedra disponible (escribe en `out`); null si no queda ninguna. */
export function cheapestUpgrade(team: TeamState, stone: number, out: NextPiece): NextPiece | null {
  let best = Infinity
  for (const id of SPECIALIST_IDS) {
    const m = team.members[id]
    for (const slot of GEAR_SLOTS) {
      const c = nextCost(m, slot, scratch)
      if (c === null || c.stone > stone || c.funds >= best) continue
      best = c.funds
      out.id = id
      out.slot = slot
      out.funds = c.funds
      out.stone = c.stone
    }
  }
  return best === Infinity ? null : out
}

/** Suma de un efecto de módulo en todo el equipo (fracción). */
export function moduleSum(team: TeamState, fx: ModuleFx): number {
  let ranks = 0
  for (const id of SPECIALIST_IDS) {
    const m = team.members[id]
    for (const slot of GEAR_SLOTS) if (moduleFx(slot, m.mod[slot]) === fx) ranks += moduleRank(m.cal[slot])
  }
  return ranks * CALIBRATION.module[fx]
}

/** Calibración media de las 18 piezas. */
export function meanCalibration(team: TeamState): number {
  let n = 0
  for (const id of SPECIALIST_IDS) for (const slot of GEAR_SLOTS) n += team.members[id].cal[slot]
  return n / (SPECIALIST_IDS.length * GEAR_SLOTS.length)
}
