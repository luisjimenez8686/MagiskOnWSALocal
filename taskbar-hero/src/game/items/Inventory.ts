import type { Rng } from '../types'
import { rollSockets } from '../RuneSystem'
import { CLASS_IDS, type ClassId } from '../classes/ClassRegistry'
import { LIMITS } from '../config'
import { CLASS_WEAPON_KIND, getItemDef, RARITY_ORDER, rarityIndex, weaponKindOf, type Item, type ItemSlot, type Rarity } from './ItemCatalog'

/** Las 3 ranuras equipadas de un héroe. */
export type Loadout = Record<ItemSlot, Item | null>

/**
 * Bóveda del jugador: cada uno de los 3 héroes tiene sus 3 ranuras equipadas (`equippedByClass`)
 * y comparten un inventario acotado. Funciones puras sobre los datos.
 */
export interface InventoryState {
  equippedByClass: Record<ClassId, Loadout>
  items: Item[]
  /** Siguiente número de serie local para Legendarios/Míticos. */
  nextSerial: number
  /** Rarezas vistas alguna vez (Colección). */
  discovered: Rarity[]
  /** Míticos únicos conseguidos (defId). */
  mythicsFound: number[]
}

export function emptyLoadout(): Loadout {
  return { weapon: null, armor: null, tool: null }
}

export function newInventory(): InventoryState {
  return {
    equippedByClass: { warrior: emptyLoadout(), archer: emptyLoadout(), mage: emptyLoadout() },
    items: [],
    nextSerial: 1,
    discovered: [],
    mythicsFound: [],
  }
}

export function loadoutOf(inv: InventoryState, classId: ClassId): Loadout {
  return inv.equippedByClass[classId]
}

/** Arma, armadura y herramienta de un héroe. */
export function equippedList(inv: InventoryState, classId: ClassId): (Item | null)[] {
  const l = inv.equippedByClass[classId]
  return [l.weapon, l.armor, l.tool]
}

/** Todo lo equipado por los 3 héroes (para candados, búsquedas y la Ascensión). */
export function allEquipped(inv: InventoryState): (Item | null)[] {
  const out: (Item | null)[] = []
  for (const id of CLASS_IDS) out.push(...equippedList(inv, id))
  return out
}

/**
 * ¿Puede este héroe usar el objeto? Armaduras y herramientas, todos. Armas: solo las de su tipo
 * (Paladín cuerpo a cuerpo, Montaraz a distancia, Archimago mágica); los Míticos sin tipo, cualquiera.
 */
export function canEquip(item: Item, classId: ClassId): boolean {
  if (item.slot !== 'weapon') return true
  const def = getItemDef(item.defId)
  const kind = def ? weaponKindOf(def) : null
  return kind === null || kind === CLASS_WEAPON_KIND[classId]
}

export type AddResult = { added: true } | { added: false; soldFor: number }

/**
 * Registra un objeto recién obtenido: número de serie y candado automático en Legendario/Mítico,
 * rarezas descubiertas. No lo añade a la bóveda.
 */
/** Marca un objeto recién obtenido: serie, rarezas descubiertas y (con `rng`) sus ranuras de runa. */
export function stampNewItem(inv: InventoryState, item: Item, rng?: Rng): void {
  if (rng) rollSockets(item, rng)
  if (rarityIndex(item.rarity) >= rarityIndex('legendary')) {
    item.serial ??= inv.nextSerial++
    item.locked = true
  }
  if (!inv.discovered.includes(item.rarity)) {
    inv.discovered.push(item.rarity)
    inv.discovered.sort((a, b) => rarityIndex(a) - rarityIndex(b))
  }
  // Colección de únicos (Míticos 9001+ y Celestiales 9501+).
  if ((item.rarity === 'mythic' || item.rarity === 'celestial') && !inv.mythicsFound.includes(item.defId)) inv.mythicsFound.push(item.defId)
}

export function addToInventory(inv: InventoryState, item: Item): AddResult {
  if (inv.items.length >= LIMITS.inventory) {
    // Nunca se pierde un objeto bloqueado: se cambia por el desbloqueado más débil si lo hay.
    if (item.locked) {
      const victim = weakestUnlocked(inv)
      if (victim) {
        inv.items.splice(inv.items.indexOf(victim), 1)
        inv.items.push(item)
        return { added: false, soldFor: victim.sellValue }
      }
    }
    return { added: false, soldFor: item.sellValue }
  }
  inv.items.push(item)
  return { added: true }
}

function weakestUnlocked(inv: InventoryState): Item | null {
  let best: Item | null = null
  for (const it of inv.items) {
    if (it.locked) continue
    if (!best || rarityIndex(it.rarity) < rarityIndex(best.rarity) || (it.rarity === best.rarity && it.sellValue < best.sellValue)) best = it
  }
  return best
}

/**
 * Equipa un objeto de la bóveda en la ranura de un héroe; el que estaba vuelve a la bóveda
 * (intercambio). Falla si el arma no es del tipo de su clase.
 */
export function equipItem(inv: InventoryState, instanceId: string, classId: ClassId): boolean {
  const idx = inv.items.findIndex((w) => w.instanceId === instanceId)
  const item = inv.items[idx]
  if (!item || !canEquip(item, classId)) return false
  const loadout = inv.equippedByClass[classId]
  inv.items.splice(idx, 1)
  const prev = loadout[item.slot]
  if (prev) inv.items.splice(idx, 0, prev)
  loadout[item.slot] = item
  return true
}

export function unequipSlot(inv: InventoryState, slot: ItemSlot, classId: ClassId): boolean {
  const loadout = inv.equippedByClass[classId]
  const item = loadout[slot]
  if (!item || inv.items.length >= LIMITS.inventory) return false
  inv.items.push(item)
  loadout[slot] = null
  return true
}

/** Vende un objeto de la bóveda (nunca equipado ni bloqueado). Devuelve el oro obtenido. */
export function sellItem(inv: InventoryState, instanceId: string): number {
  const idx = inv.items.findIndex((w) => w.instanceId === instanceId)
  const item = inv.items[idx]
  if (!item || item.locked) return 0
  inv.items.splice(idx, 1)
  return item.sellValue
}

/** Vende los objetos no bloqueados de las rarezas indicadas. */
/** Rarezas que vende la Venta rápida: nunca Raro o superior. */
export const QUICK_SELL_RARITIES: readonly Rarity[] = ['common', 'uncommon']

/** Oro exacto que daría vender esas rarezas de la bóveda (sin candados ni equipados). */
export function sellValueByRarity(inv: InventoryState, rarities: readonly Rarity[]): number {
  let gold = 0
  for (const w of inv.items) if (!w.locked && rarities.includes(w.rarity)) gold += w.sellValue
  return gold
}

export function sellByRarity(inv: InventoryState, rarities: readonly Rarity[]): number {
  let gold = 0
  inv.items = inv.items.filter((w) => {
    if (w.locked || !rarities.includes(w.rarity)) return true
    gold += w.sellValue
    return false
  })
  return gold
}

export function toggleLock(inv: InventoryState, instanceId: string): boolean {
  const item = inv.items.find((w) => w.instanceId === instanceId) ?? allEquipped(inv).find((w) => w?.instanceId === instanceId)
  if (!item) return false
  item.locked = !item.locked
  return true
}

export function findItem(inv: InventoryState, instanceId: string): Item | null {
  return inv.items.find((w) => w.instanceId === instanceId) ?? allEquipped(inv).find((w) => w?.instanceId === instanceId) ?? null
}

export { RARITY_ORDER }
