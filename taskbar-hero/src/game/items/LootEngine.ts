import { EXPEDITION } from '../config'
import type { Rng } from '../types'
import { REGIONS, type LootSlot, type PlayableRegionId } from '../world/RegionRegistry'
import { DROP_CHANCE, generateWeapon, rollRarity, type DropSource, type Weapon } from './WeaponSystem'

/**
 * Botín especializado por región. Lógica pura.
 * Decide el SLOT del objeto según `region.lootBias.slotWeights`, escala el nivel del objeto con
 * el nivel de expedición y aplica el bonus de rareza de las regiones de élite.
 */

export interface LootContext {
  regionId: PlayableRegionId
  expeditionTier: number
  /** Nivel de poder actual (oleada equivalente): nivel del objeto. */
  itemLevel: number
  isDailyCrisis: boolean
}

export interface CombatDrop {
  slot: LootSlot
  /**
   * Objeto generado. Hoy el inventario solo admite armas: los slots de armadura y herramienta se
   * deciden aquí y se entregan como arma hasta que exista el catálogo unificado de objetos.
   */
  item: Weapon
}

/** Elige el slot del drop con los pesos de la región. */
export function rollLootSlot(rng: Rng, regionId: PlayableRegionId): LootSlot {
  const w = REGIONS[regionId].lootBias.slotWeights
  const total = w.weapon + w.armor + w.tool
  let roll = rng() * total
  for (const slot of ['weapon', 'armor', 'tool'] as const) {
    roll -= w[slot]
    if (roll < 0) return slot
  }
  return 'weapon'
}

/** Multiplicador de suerte de rareza de la región (Ciudadela: +25% solo en jefes). */
export function regionRarityMult(regionId: PlayableRegionId, source: DropSource): number {
  const bias = REGIONS[regionId].lootBias
  const isBoss = source === 'boss' || source === 'pomodoro'
  return bias.rarityBonusBossOnly && !isBoss ? 1 : bias.rarityBonusMultiplier
}

/**
 * Tirada de botín de combate con contexto de expedición. Devuelve null si no cae nada.
 * `luck` (perks/mascotas) y `chanceMult` (noche) se suman a la Crisis del Día (+15% de drop).
 */
export function rollCombatDrop(
  rng: Rng,
  source: DropSource,
  ctx: LootContext,
  luck = 1,
  chanceMult = 1,
): CombatDrop | null {
  const crisis = ctx.isDailyCrisis ? EXPEDITION.crisisDropMult : 1
  if (rng() >= Math.min(1, DROP_CHANCE[source] * chanceMult * crisis * luck)) return null
  const rarity = rollRarity(rng, source, luck * regionRarityMult(ctx.regionId, source))
  const slot = rollLootSlot(rng, ctx.regionId)
  return { slot, item: generateWeapon(rng, Math.max(1, ctx.itemLevel), rarity) }
}
