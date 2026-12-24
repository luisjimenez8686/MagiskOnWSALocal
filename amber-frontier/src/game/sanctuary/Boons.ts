import { BUDGET, ENDGAME, TECH } from '../config'
import { budgetCount, budgetReached } from '../progression/Budget'
import type { TechId } from './TechTree'

/**
 * (L4·71, 78 y 79) Suma de las mejoras permanentes: tecnologías del Centro de I+D, hitos de presupuesto y la rama
 * «Santuario y Visitantes» del Árbol de Patentes. GameWorld la recalcula al cambiar y la reparte por los sistemas.
 */
export interface Boons {
  /** Consumo de energía y de alimento del Parque (multiplicadores ≤ 1). */
  powerUse: number
  foodUse: number
  /** Incidentes del Parque (multiplicador ≤ 1). */
  incidents: number
  /** Tope de suministros del Parque y de raciones del Rover (multiplicadores ≥ 1). */
  supplyCap: number
  rationCap: number
  /** Raciones extra antes de multiplicar. */
  rations: number
  /** Huecos extra en la cola de huevos. */
  eggs: number
  /** Puntos de bienestar y de reputación. */
  welfare: number
  reputation: number
  // Fracciones que se suman a cada bono.
  funds: number
  incubation: number
  dna: number
  breed: number
  speed: number
  damage: number
  hp: number
  xp: number
  tips: number
  safari: number
}

export function newBoons(): Boons {
  return {
    powerUse: 1, foodUse: 1, incidents: 1, supplyCap: 1, rationCap: 1, rations: 0, eggs: 0, welfare: 0, reputation: 0,
    funds: 0, incubation: 0, dna: 0, breed: 0, speed: 0, damage: 0, hp: 0, xp: 0, tips: 0, safari: 0,
  }
}

/** Recalcula en `out` (sin asignar). `visit` = rango de la rama Santuario y Visitantes. */
export function computeBoons(tech: readonly TechId[], totalFunds: number, visit: number, out: Boons): Boons {
  const reached = budgetReached(totalFunds)
  const storage = BUDGET.storage * budgetCount(reached, 'storage')
  const has = (id: TechId, v: number): number => (tech.includes(id) ? v : 0)
  out.powerUse = 1 - has('solar', TECH.solar)
  out.foodUse = 1 - has('water', TECH.water)
  out.incidents = 1 - has('fence', TECH.fence)
  out.supplyCap = 1 + has('feeders', TECH.feeders) + storage
  out.rationCap = 1 + storage
  out.rations = has('depot', TECH.depot)
  out.eggs = has('cryo', TECH.cryo) + BUDGET.queue * budgetCount(reached, 'queue')
  out.welfare = has('telemetry', TECH.telemetry)
  out.reputation = ENDGAME.visitReputation * visit
  out.funds = has('grid', TECH.grid)
  out.incubation = has('thermal', TECH.thermal)
  out.dna = has('biobank', TECH.biobank)
  out.breed = has('nests', TECH.nests) + ENDGAME.visitBreed * visit
  out.speed = has('mapping', TECH.mapping) + BUDGET.speed * budgetCount(reached, 'speed')
  out.damage = has('ballistics', TECH.ballistics)
  out.hp = has('medic', TECH.medic)
  out.xp = has('airlift', TECH.airlift)
  out.tips = ENDGAME.visitTips * visit
  out.safari = ENDGAME.visitSafari * visit
  return out
}

/** Huecos extra que puede llegar a tener la cola de huevos (para validar una partida guardada). */
export const MAX_EXTRA_EGGS = TECH.cryo + BUDGET.queue * budgetCount(BUDGET.marks.length, 'queue')
/** Tope más alto de los suministros del Parque respecto al básico. */
export const MAX_SUPPLY_CAP = 1 + TECH.feeders + BUDGET.storage * budgetCount(BUDGET.marks.length, 'storage')
