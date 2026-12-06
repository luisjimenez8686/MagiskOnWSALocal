import type { Rng } from '../types'
import { generateWeapon, RARITY_ORDER, type Enchant, type InventoryState, type Rarity, type Weapon } from './WeaponSystem'

export const FORGE = {
  fuseCount: 3,
  /** Coste base de fusión por rareza de origen (se escala con la oleada). */
  fuseBaseCost: { common: 20, rare: 60, epic: 180 } as Readonly<Record<Exclude<Rarity, 'legendary'>, number>>,
  enchantBaseCost: 150,
  /** Escalado del coste por oleada. */
  costPerWave: 0.2,
} as const

export interface EnchantDef {
  id: Enchant
  name: string
  description: string
  color: string
  particles: readonly string[]
}

export const ENCHANTS: Readonly<Record<Enchant, EnchantDef>> = {
  fire: {
    id: 'fire',
    name: 'Fuego',
    description: 'Quema al enemigo',
    color: '#f97316',
    particles: ['#fb923c', '#f97316', '#fde047'],
  },
  ice: {
    id: 'ice',
    name: 'Hielo',
    description: 'Enemigo −25% vel. de ataque',
    color: '#38bdf8',
    particles: ['#e0f2fe', '#7dd3fc', '#38bdf8'],
  },
  lightning: {
    id: 'lightning',
    name: 'Rayo',
    description: '25% de golpe extra instantáneo',
    color: '#facc15',
    particles: ['#fef9c3', '#fde047', '#facc15'],
  },
}

export const ENCHANT_IDS = Object.keys(ENCHANTS) as Enchant[]

/** Efectos de combate de los encantamientos. */
export const ENCHANT_EFFECTS = {
  fire: { damageRatio: 0.2, ticks: 3, duration: 3 },
  ice: { attackSpeedMult: 0.75, duration: 3 },
  lightning: { chance: 0.25, damageRatio: 0.6 },
} as const

export type FusableRarity = Exclude<Rarity, 'legendary'>
export const FUSABLE: readonly FusableRarity[] = ['common', 'rare', 'epic']

function waveCost(base: number, wave: number): number {
  return Math.round(base * (1 + Math.max(0, wave - 1) * FORGE.costPerWave))
}

/** `costMult`: descuento de la Herrería del Bastión (0.9 = −10%). */
export function fuseCost(rarity: FusableRarity, wave: number, costMult = 1): number {
  return Math.max(1, Math.round(waveCost(FORGE.fuseBaseCost[rarity], wave) * costMult))
}

export function enchantCost(wave: number, costMult = 1): number {
  return Math.max(1, Math.round(waveCost(FORGE.enchantBaseCost, wave) * costMult))
}

export function nextRarity(r: FusableRarity): Rarity {
  return RARITY_ORDER[RARITY_ORDER.indexOf(r) + 1] ?? 'legendary'
}

/** Armas NO equipadas de esa rareza (el equipo nunca se consume). */
export function fusableCount(inv: InventoryState, rarity: FusableRarity): number {
  return inv.items.filter((w) => w.rarity === rarity).length
}

/**
 * Fusiona las 3 armas más débiles de una rareza en una de la rareza siguiente.
 * Devuelve el arma nueva (ya añadida al inventario) o null si no hay suficientes.
 */
export function fuse(inv: InventoryState, rarity: FusableRarity, wave: number, rng: Rng): Weapon | null {
  const candidates = inv.items
    .filter((w) => w.rarity === rarity)
    .sort((a, b) => (a.stats.attack ?? 0) - (b.stats.attack ?? 0))
    .slice(0, FORGE.fuseCount)
  if (candidates.length < FORGE.fuseCount) return null
  const ids = new Set(candidates.map((w) => w.id))
  inv.items = inv.items.filter((w) => !ids.has(w.id))
  const level = Math.max(wave, ...candidates.map((w) => w.wave))
  const result = generateWeapon(rng, level, nextRarity(rarity))
  inv.items.push(result)
  return result
}

/** Encanta el arma equipada. Devuelve false si no hay arma o ya tiene ese encantamiento. */
export function enchantEquipped(inv: InventoryState, enchant: Enchant): boolean {
  const w = inv.equipped
  if (!w || w.enchant === enchant) return false
  w.enchant = enchant
  return true
}
