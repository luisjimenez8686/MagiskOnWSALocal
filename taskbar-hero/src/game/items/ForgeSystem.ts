import { t } from '../../i18n'
import type { ClassId } from '../classes/ClassRegistry'
import type { Rng } from '../types'
import { generateItem, RARITY_ORDER, type Enchant, type Item, type ItemSlot, type Rarity } from './ItemCatalog'
import type { InventoryState } from './Inventory'

export const FORGE = {
  fuseCount: 3,
  /** Coste base de fusión por rareza de origen (se escala con la oleada). */
  fuseBaseCost: { common: 20, uncommon: 40, rare: 60, epic: 180 } as Readonly<Record<FusableRarity, number>>,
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
    get name() {
      return t('enchant.fire.name')
    },
    get description() {
      return t('enchant.fire.description')
    },
    color: '#f97316',
    particles: ['#fb923c', '#f97316', '#fde047'],
  },
  ice: {
    id: 'ice',
    get name() {
      return t('enchant.ice.name')
    },
    get description() {
      return t('enchant.ice.description')
    },
    color: '#38bdf8',
    particles: ['#e0f2fe', '#7dd3fc', '#38bdf8'],
  },
  lightning: {
    id: 'lightning',
    get name() {
      return t('enchant.lightning.name')
    },
    get description() {
      return t('enchant.lightning.description')
    },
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

/** La fusión llega como máximo a Legendario: los Míticos NUNCA se forjan. */
export type FusableRarity = 'common' | 'uncommon' | 'rare' | 'epic'
export const FUSABLE: readonly FusableRarity[] = ['common', 'uncommon', 'rare', 'epic']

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
  const next = RARITY_ORDER[RARITY_ORDER.indexOf(r) + 1] ?? 'legendary'
  return next === 'mythic' ? 'legendary' : next
}

/** Objetos de la bóveda (no equipados ni bloqueados) de ese slot y rareza. */
function candidates(inv: InventoryState, slot: ItemSlot, rarity: FusableRarity): Item[] {
  return inv.items.filter((w) => w.slot === slot && w.rarity === rarity && !w.locked)
}

export function fusableCount(inv: InventoryState, slot: ItemSlot, rarity: FusableRarity): number {
  return candidates(inv, slot, rarity).length
}

/** Ids de los 3 objetos más débiles que se fusionarían. */
export function fuseSelection(inv: InventoryState, slot: ItemSlot, rarity: FusableRarity): string[] {
  return candidates(inv, slot, rarity)
    .sort((a, b) => a.sellValue - b.sellValue)
    .slice(0, FORGE.fuseCount)
    .map((w) => w.instanceId)
}

/**
 * Fusiona 3 objetos (mismo slot y rareza, sin bloquear) en uno del mismo slot y la rareza siguiente.
 * Devuelve el objeto nuevo (ya añadido a la bóveda) o null si no hay suficientes.
 */
export function fuseItems(inv: InventoryState, instanceIds: readonly string[], wave: number, rng: Rng, now: number): Item | null {
  const picked = inv.items.filter((w) => instanceIds.includes(w.instanceId))
  const first = picked[0]
  if (!first || picked.length !== FORGE.fuseCount) return null
  if (first.rarity === 'legendary' || first.rarity === 'mythic' || first.rarity === 'celestial') return null
  if (picked.some((w) => w.locked || w.slot !== first.slot || w.rarity !== first.rarity)) return null
  const rarity = first.rarity
  const ids = new Set(picked.map((w) => w.instanceId))
  inv.items = inv.items.filter((w) => !ids.has(w.instanceId))
  const level = Math.max(wave, ...picked.map((w) => w.itemLevel))
  const result = generateItem(rng, first.slot, level, nextRarity(rarity), now)
  // Fusionar algo comprado da un objeto comprado (no se "blanquea" en la Forja).
  if (picked.some((w) => w.origin === 'market')) result.origin = 'market'
  inv.items.push(result)
  return result
}

/** Encanta el arma equipada de un héroe. Devuelve false si no hay arma o ya tiene ese encantamiento. */
export function enchantEquipped(inv: InventoryState, enchant: Enchant, classId: ClassId): boolean {
  const w = inv.equippedByClass[classId].weapon
  if (!w || w.enchant === enchant) return false
  w.enchant = enchant
  return true
}
