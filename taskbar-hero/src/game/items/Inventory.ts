import { LIMITS } from '../config'
import { RARITY_ORDER, rarityIndex, type Item, type ItemSlot, type Rarity } from './ItemCatalog'

/**
 * Bóveda del jugador: 3 ranuras equipadas + inventario acotado. Funciones puras sobre los datos.
 */
export interface InventoryState {
  equipped: Record<ItemSlot, Item | null>
  items: Item[]
  /** Siguiente número de serie local para Legendarios/Míticos. */
  nextSerial: number
  /** Rarezas vistas alguna vez (Colección). */
  discovered: Rarity[]
  /** Míticos únicos conseguidos (defId). */
  mythicsFound: number[]
}

export function newInventory(): InventoryState {
  return { equipped: { weapon: null, armor: null, tool: null }, items: [], nextSerial: 1, discovered: [], mythicsFound: [] }
}

export function equippedList(inv: InventoryState): (Item | null)[] {
  return [inv.equipped.weapon, inv.equipped.armor, inv.equipped.tool]
}

export type AddResult = { added: true } | { added: false; soldFor: number }

/**
 * Registra un objeto recién obtenido: número de serie y candado automático en Legendario/Mítico,
 * rarezas descubiertas. No lo añade a la bóveda.
 */
export function stampNewItem(inv: InventoryState, item: Item): void {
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

/** Equipa un objeto de la bóveda en su ranura; el que estaba vuelve a la bóveda (intercambio). */
export function equipItem(inv: InventoryState, instanceId: string): boolean {
  const idx = inv.items.findIndex((w) => w.instanceId === instanceId)
  const item = inv.items[idx]
  if (!item) return false
  inv.items.splice(idx, 1)
  const prev = inv.equipped[item.slot]
  if (prev) inv.items.splice(idx, 0, prev)
  inv.equipped[item.slot] = item
  return true
}

export function unequipSlot(inv: InventoryState, slot: ItemSlot): boolean {
  const item = inv.equipped[slot]
  if (!item || inv.items.length >= LIMITS.inventory) return false
  inv.items.push(item)
  inv.equipped[slot] = null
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
  const item = inv.items.find((w) => w.instanceId === instanceId) ?? equippedList(inv).find((w) => w?.instanceId === instanceId)
  if (!item) return false
  item.locked = !item.locked
  return true
}

export function findItem(inv: InventoryState, instanceId: string): Item | null {
  return inv.items.find((w) => w.instanceId === instanceId) ?? equippedList(inv).find((w) => w?.instanceId === instanceId) ?? null
}

export { RARITY_ORDER }
