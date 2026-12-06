import { EXPEDITION } from '../config'
import type { Rng } from '../types'
import { REGIONS, type LootSlot, type PlayableRegionId } from '../world/RegionRegistry'
import { generateItem, RARITY_ORDER, rarityIndex, type Item, type ItemSlot, type Rarity, type WeaponKind } from './ItemCatalog'

/**
 * Motor de probabilidades piramidales y drops. Lógica pura.
 * Decide si cae algo, la rareza (tabla exacta por fuente), el SLOT según la región y el nivel.
 */

export type DropSource = 'normal' | 'boss' | 'pomodoro' | 'treasure' | 'merchant' | 'chest'

/** Tablas base en %. Normal: 20% de drop. Jefe / Pomodoro / Goblin: 100%. */
export const RARITY_TABLES: Readonly<Record<DropSource, Readonly<Record<Rarity, number>>>> = {
  normal: { common: 62, uncommon: 24, rare: 9.5, epic: 3.5, legendary: 0.95, mythic: 0.05, celestial: 0 },
  boss: { common: 0, uncommon: 45, rare: 35, epic: 15.5, legendary: 4.35, mythic: 0.15, celestial: 0 },
  pomodoro: { common: 0, uncommon: 45, rare: 35, epic: 15.5, legendary: 4.35, mythic: 0.15, celestial: 0 },
  treasure: { common: 0, uncommon: 45, rare: 35, epic: 15.5, legendary: 4.35, mythic: 0.15, celestial: 0 },
  /** El mercader solo vende Épicos y Legendarios (nunca Míticos). */
  merchant: { common: 0, uncommon: 0, rare: 0, epic: 70, legendary: 30, mythic: 0, celestial: 0 },
  /** Cofres de hito (con `minRarity`). */
  chest: { common: 0, uncommon: 0, rare: 64.8, epic: 30, legendary: 5, mythic: 0.2, celestial: 0 },
}

/**
 * Celestiales (super legendarios): no están en las tablas; se tiran aparte solo en jefes.
 * Región: `lootBias.celestialChance` (Costa Abisal / Ciudadela Astral). Jefe Pomodoro: global.
 */
export const CELESTIAL_POMODORO_CHANCE = 0.003

export const DROP_CHANCE: Readonly<Record<DropSource, number>> = {
  normal: 0.2,
  boss: 1,
  pomodoro: 1,
  treasure: 1,
  merchant: 1,
  chest: 1,
}

/**
 * Tira la rareza. `luck` > 1 multiplica el peso de Raro y superiores (Común y Poco Común no cambian).
 * `minRarity` descarta lo que quede por debajo (cofres garantizados).
 */
export function rollRarity(rng: Rng, source: DropSource, luck = 1, minRarity: Rarity = 'common'): Rarity {
  const base = RARITY_TABLES[source]
  const min = rarityIndex(minRarity)
  const weight = (r: Rarity): number => {
    const i = rarityIndex(r)
    if (i < min) return 0
    return i >= rarityIndex('rare') ? base[r] * luck : base[r]
  }
  let total = 0
  for (const r of RARITY_ORDER) total += weight(r)
  if (total <= 0) return minRarity
  let roll = rng() * total
  for (const r of RARITY_ORDER) {
    roll -= weight(r)
    if (roll < 0) return r
  }
  return minRarity
}

export interface LootContext {
  regionId: PlayableRegionId
  expeditionTier: number
  /** Nivel de poder actual (oleada equivalente): nivel del objeto. */
  itemLevel: number
  isDailyCrisis: boolean
  /** Tipo de arma de la clase actual (sesga los nombres de arma que caen). */
  weaponKind?: WeaponKind | undefined
}

export interface CombatDrop {
  slot: LootSlot
  item: Item
}

/** Elige el slot del drop con los pesos de la región. */
export function rollLootSlot(rng: Rng, regionId: PlayableRegionId): ItemSlot {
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
 * `luck` (perks/mascotas/equipo) escala rarezas; `chanceMult` (noche, equipo) y la Crisis del Día
 * (+15%) escalan la probabilidad de drop.
 */
export function rollCombatDrop(
  rng: Rng,
  source: DropSource,
  ctx: LootContext,
  now: number,
  luck = 1,
  chanceMult = 1,
): CombatDrop | null {
  const crisis = ctx.isDailyCrisis ? EXPEDITION.crisisDropMult : 1
  if (rng() >= Math.min(1, DROP_CHANCE[source] * chanceMult * crisis * luck)) return null
  const slot = rollLootSlot(rng, ctx.regionId)
  const celestialChance =
    source === 'boss' ? (REGIONS[ctx.regionId].lootBias.celestialChance ?? 0) : source === 'pomodoro' ? CELESTIAL_POMODORO_CHANCE : 0
  const rarity: Rarity =
    celestialChance > 0 && rng() < celestialChance * luck ? 'celestial' : rollRarity(rng, source, luck * regionRarityMult(ctx.regionId, source))
  return { slot, item: generateItem(rng, slot, Math.max(1, ctx.itemLevel), rarity, now, undefined, ctx.weaponKind) }
}

/** Drop garantizado con rareza mínima (cofres de hito, Cofre del Gremio). */
export function rollGuaranteedDrop(
  rng: Rng,
  regionId: PlayableRegionId,
  level: number,
  now: number,
  minRarity: Rarity,
  luck = 1,
  weaponKind?: WeaponKind,
): Item {
  const rarity = rollRarity(rng, 'chest', luck, minRarity)
  return generateItem(rng, rollLootSlot(rng, regionId), Math.max(1, level), rarity, now, undefined, weaponKind)
}
