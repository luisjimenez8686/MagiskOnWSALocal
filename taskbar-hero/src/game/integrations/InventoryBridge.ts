import { fuseItems } from '../items/ForgeSystem'
import { addToInventory, stampNewItem, type AddResult, type InventoryState } from '../items/Inventory'
import { CELESTIAL_DEFS, ITEM_DEFS, MYTHIC_DEFS, RARITIES, type Item, type ItemDef, type MythicDef, type Rarity } from '../items/ItemCatalog'
import { rollCombatDrop, rollGuaranteedDrop, type DropSource, type LootContext } from '../items/LootEngine'
import type { Rng } from '../types'

/**
 * Capa desacoplada entre el juego y el ORIGEN real de los objetos.
 * Hoy: `LocalMockInventoryProvider` (LootEngine local + SaveSystem).
 * Mañana: `SteamInventoryProvider` (Steam Inventory Service vía steamworks.js), sin tocar el gameplay.
 * Lógica pura: sin DOM ni Electron.
 */

export interface DropContext extends LootContext {
  /** Multiplicador de suerte de rareza (perks, mascotas, equipo). */
  luck: number
  /** Multiplicador de probabilidad de drop (noche, equipo). */
  chanceMult: number
}

export interface GrantedItem {
  item: Item
  /** Resultado de guardarlo en la bóveda (lleno → vendido). */
  stored: AddResult
}

export interface IInventoryProvider {
  readonly id: 'local' | 'steam'
  /** Tirada de botín de combate; null si no cae nada. */
  rollCombatDrop(source: DropSource, context: DropContext): GrantedItem | null
  /** Drop garantizado con rareza mínima (cofres de hito). */
  grantGuaranteed(context: DropContext, minRarity: Rarity): GrantedItem
  /** Drop por tiempo jugado validado por el servidor (Steam `TriggerItemDrop`). */
  requestPlaytimeMarketDrop(): GrantedItem | null
  /** Intercambio 3 → 1 de la rareza siguiente (Forja ↔ Steam `ExchangeItems`). */
  exchangeItems(instanceIds: readonly string[], targetRarity: Rarity, wave: number): Item | null
  getOwnedItems(): readonly Item[]
  isMarketEnabled(): boolean
  /** Objeto comprado o recibido en el Mercado/tienda: se marca `origin: 'market'` (ventaja limitada). */
  receiveMarketItem(item: Item): GrantedItem
}

/** Proveedor local (activo por defecto): LootEngine + guardado en SaveSystem. */
export class LocalMockInventoryProvider implements IInventoryProvider {
  readonly id = 'local' as const

  constructor(
    private readonly inventory: () => InventoryState,
    private readonly rng: Rng,
    private readonly now: () => number,
  ) {}

  private store(item: Item): GrantedItem {
    const inv = this.inventory()
    stampNewItem(inv, item, this.rng)
    return { item, stored: addToInventory(inv, item) }
  }

  rollCombatDrop(source: DropSource, ctx: DropContext): GrantedItem | null {
    const drop = rollCombatDrop(this.rng, source, ctx, this.now(), ctx.luck, ctx.chanceMult)
    return drop ? this.store(drop.item) : null
  }

  grantGuaranteed(ctx: DropContext, minRarity: Rarity): GrantedItem {
    return this.store(rollGuaranteedDrop(this.rng, ctx.regionId, ctx.itemLevel, this.now(), minRarity, ctx.luck, ctx.weaponKind))
  }

  /** En local no hay drops de mercado (los decide el servidor de Steam). */
  requestPlaytimeMarketDrop(): GrantedItem | null {
    return null
  }

  exchangeItems(instanceIds: readonly string[], targetRarity: Rarity, wave: number): Item | null {
    const inv = this.inventory()
    const item = fuseItems(inv, instanceIds, wave, this.rng, this.now())
    if (!item) return null
    if (item.rarity !== targetRarity) throw new Error(`exchange: ${item.rarity} ≠ ${targetRarity}`)
    stampNewItem(inv, item, this.rng)
    return item
  }

  getOwnedItems(): readonly Item[] {
    return this.inventory().items
  }

  isMarketEnabled(): boolean {
    return false
  }

  receiveMarketItem(item: Item): GrantedItem {
    return this.store({ ...item, origin: 'market', locked: false })
  }
}

/**
 * Stub documentado de Steam Inventory Service (listo para `steamworks.js`).
 * Correspondencia prevista:
 *  - `requestPlaytimeMarketDrop` → `client.inventory.triggerItemDrop(PLAYTIME_GENERATOR_DEFID)`:
 *    Steam valida el tiempo jugado y aplica su anti-bot; el resultado llega como SteamInventoryResult.
 *  - `exchangeItems` → `client.inventory.exchangeItems(generate=[targetDefId], destroy=instanceIds)` con la
 *    receta `exchange` publicada en los itemdefs (ver `exportSteamItemDefsJson`).
 *  - `getOwnedItems` → `client.inventory.getAllItems()` mapeando `itemdefid` → `ItemCatalog`.
 * Los drops de combate seguirían siendo locales (cosméticos/progreso) salvo que se publiquen
 * generadores propios. Mientras no esté conectado, delega en el proveedor local.
 */
export class SteamInventoryProvider implements IInventoryProvider {
  readonly id = 'steam' as const
  /** defId del generador de drops por tiempo jugado (itemdef `playtimegenerator`). */
  static readonly PLAYTIME_GENERATOR_DEFID = 100

  constructor(private readonly fallback: IInventoryProvider) {}

  rollCombatDrop(source: DropSource, ctx: DropContext): GrantedItem | null {
    return this.fallback.rollCombatDrop(source, ctx)
  }

  grantGuaranteed(ctx: DropContext, minRarity: Rarity): GrantedItem {
    return this.fallback.grantGuaranteed(ctx, minRarity)
  }

  requestPlaytimeMarketDrop(): GrantedItem | null {
    // TODO(steamworks.js): client.inventory.triggerItemDrop(SteamInventoryProvider.PLAYTIME_GENERATOR_DEFID)
    return null
  }

  exchangeItems(instanceIds: readonly string[], targetRarity: Rarity, wave: number): Item | null {
    // TODO(steamworks.js): client.inventory.exchangeItems(...)
    return this.fallback.exchangeItems(instanceIds, targetRarity, wave)
  }

  getOwnedItems(): readonly Item[] {
    // TODO(steamworks.js): client.inventory.getAllItems()
    return this.fallback.getOwnedItems()
  }

  receiveMarketItem(item: Item): GrantedItem {
    // TODO(steamworks.js): llega con SteamInventoryResult tras una compra o intercambio.
    return this.fallback.receiveMarketItem(item)
  }

  isMarketEnabled(): boolean {
    return false
  }
}

// ------------------------------------------------------------------ Exportación de itemdefs

interface SteamItemDef {
  itemdefid: number
  type: 'item' | 'playtimegenerator'
  name: string
  description: string
  tradable: boolean
  marketable: boolean
  tags: string
  name_color?: string
  exchange?: string
  bundle?: string
}

function hex(color: string): string {
  return color.replace('#', '').toUpperCase()
}

/** Las variantes de rareza de una plantilla usan ids derivados: defId * 10 + índice de rareza. */
export function rarityVariantId(defId: number, rarityIdx: number): number {
  return defId * 10 + rarityIdx
}

const NORMAL_RARITIES: readonly Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary']

/**
 * Genera el JSON de itemdefs con el esquema de Steam Inventory Service a partir de ItemCatalog.
 * Cada plantilla normal produce 5 variantes (una por rareza) con receta `exchange` 3 → 1 hasta
 * Legendario; los Míticos son únicos y nunca tienen receta.
 */
export function exportSteamItemDefsJson(): string {
  const items: SteamItemDef[] = []
  const describe = (d: ItemDef): string => `${d.name} (${d.slot})`
  for (const def of ITEM_DEFS) {
    NORMAL_RARITIES.forEach((rarity, idx) => {
      const entry: SteamItemDef = {
        itemdefid: rarityVariantId(def.defId, idx),
        type: 'item',
        name: `${def.name} [${RARITIES[rarity].label}]`,
        description: describe(def),
        tradable: def.tradable,
        marketable: def.marketable,
        tags: [...def.steamTags, `rarity:${rarity}`].join(';'),
        name_color: hex(RARITIES[rarity].color),
      }
      if (idx > 0) {
        const prev = rarityVariantId(def.defId, idx - 1)
        entry.exchange = `${prev}x3`
      }
      items.push(entry)
    })
  }
  for (const def of MYTHIC_DEFS as readonly MythicDef[]) {
    items.push({
      itemdefid: def.defId,
      type: 'item',
      name: def.name,
      description: `${def.lore} — ${def.passiveText}`,
      tradable: def.tradable,
      marketable: def.marketable,
      tags: [...def.steamTags, 'rarity:mythic'].join(';'),
      name_color: hex(RARITIES.mythic.color),
    })
  }
  for (const def of CELESTIAL_DEFS) {
    items.push({
      itemdefid: def.defId,
      type: 'item',
      name: def.name,
      description: `${def.lore} — ${def.passiveText}`,
      tradable: def.tradable,
      marketable: def.marketable,
      tags: [...def.steamTags, 'rarity:celestial'].join(';'),
      name_color: hex(RARITIES.celestial.color),
    })
  }
  // Generador de drops por tiempo jugado: rarezas piramidales sin Míticos garantizados.
  const bundle = ITEM_DEFS.map((d) => `${rarityVariantId(d.defId, 0)}x62;${rarityVariantId(d.defId, 2)}x9`).join(';')
  items.push({
    itemdefid: SteamInventoryProvider.PLAYTIME_GENERATOR_DEFID,
    type: 'playtimegenerator',
    name: 'Botín por Tiempo Jugado',
    description: 'Drop periódico validado por Steam',
    tradable: false,
    marketable: false,
    tags: '',
    bundle,
  })
  return JSON.stringify({ appid: 0, items }, null, 2)
}
