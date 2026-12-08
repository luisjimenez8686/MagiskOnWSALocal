import { CLASS_IDS, type ClassId } from '../classes/ClassRegistry'
import type { EnemyTypeId } from '../entities/EnemyRegistry'
import { CLASS_WEAPON_KIND, getItemDef, itemName, weaponKindOf, type Item } from '../items/ItemCatalog'
import { isPurchased, MARKET_RULES } from '../items/PurchaseRules'
import type { PlayableRegionId } from '../world/RegionRegistry'

/**
 * Guardarropa cosmético: SOLO apariencia, cero estadísticas. Transfiguración (transmog) de arma y
 * armadura con cualquier objeto ya registrado, capas, tintes y ocultar yelmo/brillo, por héroe.
 * El combate siempre usa el arma REAL equipada. Lógica pura (sin DOM); persiste al Ascender.
 */

export const CAPE_IDS = [
  'cloak_traveler',
  'cloak_oak',
  'cloak_oath',
  'cloak_ember',
  'cloak_frost',
  'cloak_tide',
  'cloak_astral',
  'cloak_veteran',
] as const
export type CapeId = (typeof CAPE_IDS)[number]

export const DYE_IDS = [
  'dye_royal_blue',
  'dye_forest_emerald',
  'dye_crimson_dragon',
  'dye_obsidian_gold',
  'dye_glacial_silver',
  'dye_abyssal_teal',
  'dye_eclipse_violet',
  'dye_golden_focus',
] as const
export type DyeId = (typeof DYE_IDS)[number]

/** Colores de una capa: tela, sombra y ribete. */
export interface CapeDef {
  id: CapeId
  primary: string
  shadow: string
  trim: string
}

/** Tinte: sustituye la paleta de tela/metal de la armadura (nunca contorno, piel, ojos, pelo ni arma). */
export interface DyeDef {
  id: DyeId
  primary: string
  shadow: string
  highlight: string
  trim: string
}

export const CAPES: Readonly<Record<CapeId, CapeDef>> = {
  cloak_traveler: { id: 'cloak_traveler', primary: '#92400e', shadow: '#5c2a0b', trim: '#d6a35c' },
  cloak_oak: { id: 'cloak_oak', primary: '#15803d', shadow: '#14532d', trim: '#a16207' },
  cloak_oath: { id: 'cloak_oath', primary: '#e2e8f0', shadow: '#94a3b8', trim: '#7c3aed' },
  cloak_ember: { id: 'cloak_ember', primary: '#dc2626', shadow: '#7f1d1d', trim: '#fb923c' },
  cloak_frost: { id: 'cloak_frost', primary: '#7dd3fc', shadow: '#0369a1', trim: '#f0f9ff' },
  cloak_tide: { id: 'cloak_tide', primary: '#0e7490', shadow: '#164e63', trim: '#5eead4' },
  cloak_astral: { id: 'cloak_astral', primary: '#4338ca', shadow: '#1e1b4b', trim: '#fde68a' },
  cloak_veteran: { id: 'cloak_veteran', primary: '#7f1d1d', shadow: '#450a0a', trim: '#facc15' },
}

export const DYES: Readonly<Record<DyeId, DyeDef>> = {
  dye_royal_blue: { id: 'dye_royal_blue', primary: '#2563eb', shadow: '#1e3a8a', highlight: '#93c5fd', trim: '#facc15' },
  dye_forest_emerald: { id: 'dye_forest_emerald', primary: '#059669', shadow: '#064e3b', highlight: '#6ee7b7', trim: '#d97706' },
  dye_crimson_dragon: { id: 'dye_crimson_dragon', primary: '#dc2626', shadow: '#7f1d1d', highlight: '#fca5a5', trim: '#fbbf24' },
  dye_obsidian_gold: { id: 'dye_obsidian_gold', primary: '#292524', shadow: '#0c0a09', highlight: '#78716c', trim: '#f59e0b' },
  dye_glacial_silver: { id: 'dye_glacial_silver', primary: '#cbd5e1', shadow: '#64748b', highlight: '#f8fafc', trim: '#38bdf8' },
  dye_abyssal_teal: { id: 'dye_abyssal_teal', primary: '#0f766e', shadow: '#134e4a', highlight: '#5eead4', trim: '#a5f3fc' },
  dye_eclipse_violet: { id: 'dye_eclipse_violet', primary: '#6d28d9', shadow: '#2e1065', highlight: '#c4b5fd', trim: '#fde68a' },
  dye_golden_focus: { id: 'dye_golden_focus', primary: '#eab308', shadow: '#854d0e', highlight: '#fef08a', trim: '#ffffff' },
}

export const STARTER_CAPE: CapeId = 'cloak_traveler'
export const STARTER_DYE: DyeId = 'dye_royal_blue'

export interface CosmeticLoadout {
  /** null = se ve el arma equipada. */
  weaponTransmogDefId: number | null
  /** null = se ve la armadura equipada. */
  armorTransmogDefId: number | null
  capeId: CapeId | null
  /** null = colores originales. */
  dyeId: DyeId | null
  hideHelm: boolean
  hideEnchantGlow: boolean
}

export interface WardrobeState {
  /** defIds de armas y armaduras registradas (aspecto disponible para transfigurar). */
  unlockedDefIds: number[]
  unlockedCapes: CapeId[]
  unlockedDyes: DyeId[]
  loadoutByClass: Record<ClassId, CosmeticLoadout>
}

export function emptyLoadout(): CosmeticLoadout {
  return { weaponTransmogDefId: null, armorTransmogDefId: null, capeId: null, dyeId: null, hideHelm: false, hideEnchantGlow: false }
}

export function newWardrobeState(): WardrobeState {
  const loadoutByClass = {} as Record<ClassId, CosmeticLoadout>
  for (const id of CLASS_IDS) loadoutByClass[id] = emptyLoadout()
  return { unlockedDefIds: [], unlockedCapes: [STARTER_CAPE], unlockedDyes: [STARTER_DYE], loadoutByClass }
}

/** ¿Este objeto puede registrarse ya? Lo comprado Mítico/Celestial duerme hasta Nv.28/34 también aquí. */
export function canRegister(item: Item, heroLevel: number): boolean {
  if (item.slot !== 'weapon' && item.slot !== 'armor') return false
  if (!isPurchased(item)) return true
  const need = MARKET_RULES.passiveLevel[item.rarity] ?? 1
  return heroLevel >= need
}

/** ¿El aspecto `defId` vale como transfiguración de `slot` para esta clase? (arma = mismo tipo de arma). */
export function transmogValid(defId: number, slot: 'weapon' | 'armor', classId: ClassId): boolean {
  const def = getItemDef(defId)
  if (!def || def.slot !== slot) return false
  if (slot === 'armor') return true
  const kind = weaponKindOf(def)
  return kind === null || kind === CLASS_WEAPON_KIND[classId]
}

/** Lo que el Guardarropa necesita saber de la partida para sus desbloqueos (sin depender de GameWorld). */
export interface WardrobeContext {
  heroLevel: number
  /** Objetos poseídos (bóveda + equipados de los 3 héroes). */
  items: readonly Item[]
  sealed(region: PlayableRegionId): boolean
  tierCleared(region: PlayableRegionId): number
  cityLevel(region: PlayableRegionId): number
  bossKills(id: EnemyTypeId): number
  totalBosses: number
  pomodoros: number
  hasAchievement(id: string): boolean
  ascensions: number
  longestStreak: number
}

const CAPE_RULES: Readonly<Record<CapeId, (c: WardrobeContext) => boolean>> = {
  cloak_traveler: () => true,
  cloak_oak: (c) => c.sealed('forest'),
  cloak_oath: (c) => c.sealed('catacombs'),
  cloak_ember: (c) => c.sealed('volcano'),
  cloak_frost: (c) => c.sealed('tundra'),
  cloak_tide: (c) => c.sealed('abyssal_coast'),
  cloak_astral: (c) => c.sealed('astral_citadel'),
  cloak_veteran: (c) => c.ascensions >= 1 || c.longestStreak >= 30,
}

const DYE_RULES: Readonly<Record<DyeId, (c: WardrobeContext) => boolean>> = {
  dye_royal_blue: () => true,
  dye_forest_emerald: (c) => c.cityLevel('forest') >= 1 || c.tierCleared('forest') >= 2,
  dye_crimson_dragon: (c) => c.bossKills('dragon_crimson') >= 1,
  dye_obsidian_gold: (c) => c.totalBosses >= 25 || c.hasAchievement('legendary'),
  dye_glacial_silver: (c) => c.bossKills('dragon_frost') >= 1,
  dye_abyssal_teal: (c) => c.bossKills('abyssal_leviathan') >= 1,
  dye_eclipse_violet: (c) => c.bossKills('eclipse_king') >= 1,
  dye_golden_focus: (c) => c.pomodoros >= 5 || c.hasAchievement('pomodoro_10'),
}

export type WardrobeUnlock =
  | { kind: 'item'; defId: number; name: string }
  | { kind: 'cape'; id: CapeId }
  | { kind: 'dye'; id: DyeId }

/**
 * Registra los objetos poseídos y comprueba capas y tintes. Idempotente: se puede llamar cuando se
 * quiera (al cargar, cada segundo). Devuelve lo que se desbloqueó en esta llamada (para el aviso).
 */
export function reconcileUnlocks(state: WardrobeState, c: WardrobeContext): WardrobeUnlock[] {
  const out: WardrobeUnlock[] = []
  for (const item of c.items) {
    if (!canRegister(item, c.heroLevel) || state.unlockedDefIds.includes(item.defId)) continue
    state.unlockedDefIds.push(item.defId)
    out.push({ kind: 'item', defId: item.defId, name: itemName(item) })
  }
  for (const id of CAPE_IDS) {
    if (state.unlockedCapes.includes(id)) continue
    if (CAPE_RULES[id](c)) {
      state.unlockedCapes.push(id)
      out.push({ kind: 'cape', id })
    }
  }
  for (const id of DYE_IDS) {
    if (state.unlockedDyes.includes(id)) continue
    if (DYE_RULES[id](c)) {
      state.unlockedDyes.push(id)
      out.push({ kind: 'dye', id })
    }
  }
  return out
}

export type WardrobeResult = 'ok' | 'locked' | 'invalid'

/** Cambia una pieza del aspecto de un héroe. `null` vuelve al equipo real / sin capa / colores originales. */
export function setTransmog(state: WardrobeState, classId: ClassId, slot: 'weapon' | 'armor', defId: number | null): WardrobeResult {
  const l = state.loadoutByClass[classId]
  if (defId !== null) {
    if (!state.unlockedDefIds.includes(defId)) return 'locked'
    if (!transmogValid(defId, slot, classId)) return 'invalid'
  }
  if (slot === 'weapon') l.weaponTransmogDefId = defId
  else l.armorTransmogDefId = defId
  return 'ok'
}

export function setCape(state: WardrobeState, classId: ClassId, id: CapeId | null): WardrobeResult {
  if (id !== null && !state.unlockedCapes.includes(id)) return 'locked'
  state.loadoutByClass[classId].capeId = id
  return 'ok'
}

export function setDye(state: WardrobeState, classId: ClassId, id: DyeId | null): WardrobeResult {
  if (id !== null && !state.unlockedDyes.includes(id)) return 'locked'
  state.loadoutByClass[classId].dyeId = id
  return 'ok'
}

/** Defs registradas que valen para este héroe y ranura (para la cuadrícula del Guardarropa). */
export function transmogOptions(state: WardrobeState, classId: ClassId, slot: 'weapon' | 'armor'): number[] {
  return state.unlockedDefIds.filter((d) => transmogValid(d, slot, classId)).sort((a, b) => a - b)
}

function isCapeId(v: unknown): v is CapeId {
  return typeof v === 'string' && (CAPE_IDS as readonly string[]).includes(v)
}

function isDyeId(v: unknown): v is DyeId {
  return typeof v === 'string' && (DYE_IDS as readonly string[]).includes(v)
}

function parseLoadout(raw: unknown, classId: ClassId, unlocked: readonly number[], capes: readonly CapeId[], dyes: readonly DyeId[]): CosmeticLoadout {
  const o = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const def = (v: unknown, slot: 'weapon' | 'armor'): number | null =>
    typeof v === 'number' && Number.isInteger(v) && unlocked.includes(v) && transmogValid(v, slot, classId) ? v : null
  const cape = o['capeId']
  const dye = o['dyeId']
  return {
    weaponTransmogDefId: def(o['weaponTransmogDefId'], 'weapon'),
    armorTransmogDefId: def(o['armorTransmogDefId'], 'armor'),
    capeId: isCapeId(cape) && capes.includes(cape) ? cape : null,
    dyeId: isDyeId(dye) && dyes.includes(dye) ? dye : null,
    hideHelm: o['hideHelm'] === true,
    hideEnchantGlow: o['hideEnchantGlow'] === true,
  }
}

/** Lee el Guardarropa de un guardado (≤12 no lo trae: se crea vacío y se rellena al reconciliar). */
export function parseWardrobe(raw: unknown): WardrobeState {
  const base = newWardrobeState()
  if (typeof raw !== 'object' || raw === null) return base
  const o = raw as Record<string, unknown>
  const defs = Array.isArray(o['unlockedDefIds'])
    ? [...new Set(o['unlockedDefIds'].filter((d): d is number => typeof d === 'number' && Number.isInteger(d) && getItemDef(d) !== undefined))]
    : []
  const capes = Array.isArray(o['unlockedCapes']) ? [...new Set(o['unlockedCapes'].filter(isCapeId))] : []
  const dyes = Array.isArray(o['unlockedDyes']) ? [...new Set(o['unlockedDyes'].filter(isDyeId))] : []
  if (!capes.includes(STARTER_CAPE)) capes.unshift(STARTER_CAPE)
  if (!dyes.includes(STARTER_DYE)) dyes.unshift(STARTER_DYE)
  const lo = (typeof o['loadoutByClass'] === 'object' && o['loadoutByClass'] !== null ? o['loadoutByClass'] : {}) as Record<string, unknown>
  const loadoutByClass = {} as Record<ClassId, CosmeticLoadout>
  for (const id of CLASS_IDS) loadoutByClass[id] = parseLoadout(lo[id], id, defs, capes, dyes)
  return { unlockedDefIds: defs, unlockedCapes: capes, unlockedDyes: dyes, loadoutByClass }
}
