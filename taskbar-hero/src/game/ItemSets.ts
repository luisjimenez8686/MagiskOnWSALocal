import type { Item } from './items/ItemCatalog'
import { attunement, isPurchased } from './items/PurchaseRules'
import type { PlayableRegionId } from './world/RegionRegistry'

/**
 * Sets de Equipo: piezas con el mismo emblema que, equipadas en el MISMO héroe (arma, armadura,
 * herramienta), activan bonos a 2 y 3 piezas. Cada plantilla pertenece como mucho a un set.
 * Ventaja limitada: un objeto comprado que aún no rinde al 100% (o con la pasiva dormida) no cuenta.
 */
export type ItemSetId = 'oak_frontier' | 'dragon_forge' | 'tide_frost' | 'astral_chronicler'

export const ITEM_SET_IDS: readonly ItemSetId[] = ['oak_frontier', 'dragon_forge', 'tide_frost', 'astral_chronicler']

/** Bonos sumados de todos los sets activos (0 = sin bono). */
export interface SetBonuses {
  /** % de oro solo en las regiones indicadas. */
  regionGoldPct: number
  regionGold: readonly PlayableRegionId[]
  eliteDmg: number
  aspdPct: number
  burnPct: number
  atkPct: number
  crit: number
  defense: number
  /** Reducción del escudo de escarcha enemigo (Tundra) y del hielo. */
  frostResist: number
  hpPct: number
  lifestealPct: number
  xpPct: number
  energyPct: number
  luckPct: number
  ultPct: number
}

export interface ItemSetDef {
  id: ItemSetId
  /** Clave i18n del nombre: `set.<id>`. Bonos: `set.<id>.two` / `set.<id>.three`. */
  pieces: readonly number[]
  two: Partial<SetBonuses>
  three: Partial<SetBonuses>
}

export const ITEM_SETS: Readonly<Record<ItemSetId, ItemSetDef>> = {
  oak_frontier: {
    id: 'oak_frontier',
    pieces: [1002, 1013, 1017, 2001, 2003, 3001, 3002, 9007, 9507],
    two: { regionGoldPct: 0.12, regionGold: ['forest', 'catacombs'] },
    three: { eliteDmg: 0.15, aspdPct: 0.1 },
  },
  dragon_forge: {
    id: 'dragon_forge',
    pieces: [1008, 1016, 1018, 9003, 2005, 2006, 9005, 3004],
    two: { burnPct: 0.2 },
    three: { atkPct: 0.15, crit: 0.1 },
  },
  tide_frost: {
    id: 'tide_frost',
    pieces: [1011, 1012, 1014, 1015, 1007, 2002, 2004, 9004, 9505, 3006, 9508],
    two: { defense: 0.15, frostResist: 0.35 },
    three: { hpPct: 0.12, lifestealPct: 0.15 },
  },
  astral_chronicler: {
    id: 'astral_chronicler',
    pieces: [1019, 1006, 1005, 9001, 9501, 9502, 9503, 2007, 2008, 9504, 9006, 3003, 3007, 3008, 9008, 9009, 9506],
    two: { xpPct: 0.15, energyPct: 0.15 },
    three: { luckPct: 0.1, ultPct: 0.2 },
  },
}

const SET_OF = new Map<number, ItemSetId>()
for (const id of ITEM_SET_IDS) for (const d of ITEM_SETS[id].pieces) SET_OF.set(d, id)

/** Set al que pertenece una plantilla (o null). */
export function setOfDef(defId: number): ItemSetId | null {
  return SET_OF.get(defId) ?? null
}

export const NO_SET_BONUSES: SetBonuses = {
  regionGoldPct: 0,
  regionGold: [],
  eliteDmg: 0,
  aspdPct: 0,
  burnPct: 0,
  atkPct: 0,
  crit: 0,
  defense: 0,
  frostResist: 0,
  hpPct: 0,
  lifestealPct: 0,
  xpPct: 0,
  energyPct: 0,
  luckPct: 0,
  ultPct: 0,
}

/** ¿Esta pieza cuenta para su set? (comprada sin sintonía completa o con pasiva dormida: no). */
export function countsForSet(item: Item, heroLevel: number, powerLevel: number): boolean {
  if (!isPurchased(item)) return true
  const a = attunement(item, heroLevel, powerLevel)
  return a.factor >= 1 && a.passives
}

export type SetCounts = Readonly<Record<ItemSetId, number>>

/** Piezas válidas de cada set entre las 3 ranuras de un héroe. */
export function countSetPieces(slots: readonly (Item | null)[], heroLevel: number, powerLevel: number): SetCounts {
  const out: Record<ItemSetId, number> = { oak_frontier: 0, dragon_forge: 0, tide_frost: 0, astral_chronicler: 0 }
  for (const it of slots) {
    if (!it) continue
    const s = setOfDef(it.defId)
    if (s && countsForSet(it, heroLevel, powerLevel)) out[s]++
  }
  return out
}

/** Bonos sumados de los sets activos de un héroe. */
export function setBonuses(counts: SetCounts): SetBonuses {
  let out: SetBonuses | null = null
  for (const id of ITEM_SET_IDS) {
    const n = counts[id]
    if (n < 2) continue
    const def = ITEM_SETS[id]
    out ??= { ...NO_SET_BONUSES }
    addBonuses(out, def.two)
    if (n >= 3) addBonuses(out, def.three)
  }
  return out ?? NO_SET_BONUSES
}

function addBonuses(out: SetBonuses, b: Partial<SetBonuses>): void {
  for (const [k, v] of Object.entries(b) as [keyof SetBonuses, SetBonuses[keyof SetBonuses]][]) {
    if (k === 'regionGold') out.regionGold = v as readonly PlayableRegionId[]
    else (out[k] as number) += v as number
  }
}

/** Sets completos (3 piezas) de un héroe: para logros/estadística del guardado. */
export function completedSets(counts: SetCounts): ItemSetId[] {
  return ITEM_SET_IDS.filter((id) => counts[id] >= 3)
}

/** Estado guardado (v14): sets completados alguna vez (3 piezas válidas en un mismo héroe). */
export interface ItemSetState {
  completed: ItemSetId[]
}

export function isItemSetId(v: unknown): v is ItemSetId {
  return typeof v === 'string' && (ITEM_SET_IDS as readonly string[]).includes(v)
}

export function parseItemSets(raw: unknown): ItemSetState {
  const list = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>)['completed'] : undefined
  const completed = Array.isArray(list) ? list.filter(isItemSetId) : []
  return { completed: [...new Set(completed)] }
}
