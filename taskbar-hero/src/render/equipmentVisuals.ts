import type { ClassId } from '../game/classes/ClassRegistry'
import type { Enchant, Item } from '../game/items/ItemCatalog'

/**
 * Paper-Doll: cómo se VE cada arma y armadura sobre los héroes chibi HD. Solo presentación: el
 * combate nunca lee esto. Se indexa por `defId` (estable, compatible con Steam); un objeto sin
 * entrada usa el estilo de su tipo y, si no hay objeto, el aspecto base de la clase.
 */

export type WeaponStyle =
  | 'dagger'
  | 'sword'
  | 'greatsword'
  | 'axe'
  | 'greataxe'
  | 'hammer'
  | 'runeblade'
  | 'shortbow'
  | 'longbow'
  | 'elven_bow'
  | 'crossbow'
  | 'wand'
  | 'staff'
  | 'scepter'
  | 'tome'

export type ArmorStyle =
  | 'cloth_tunic'
  | 'chainmail'
  | 'ranger_leather'
  | 'kingdom_plate'
  | 'obsidian_plate'
  | 'wyvern_scales'
  | 'archmage_robe'
  | 'royal_aegis'

/** Paleta de una pieza: principal, secundario, acento (filo, gema, ribete) y brillo. */
export interface GearPalette {
  primary: string
  secondary: string
  accent: string
  glow: string
}

export interface WeaponVisual {
  /** Id estable para la clave de caché (defId del objeto o `base:<clase>`). */
  id: string
  style: WeaponStyle
  palette: GearPalette
}

export interface ArmorVisual {
  id: string
  style: ArmorStyle
  palette: GearPalette
}

const pal = (primary: string, secondary: string, accent: string, glow: string): GearPalette => ({ primary, secondary, accent, glow })

const STEEL = pal('#e2e8f0', '#94a3b8', '#eab308', '#ffffff')
const IRON = pal('#cbd5e1', '#64748b', '#a16207', '#f1f5f9')
const RUST = pal('#b45309', '#78350f', '#a8a29e', '#fdba74')
const WOOD = pal('#a16207', '#78350f', '#e5e7eb', '#fde68a')
const ELVEN = pal('#84cc16', '#3f6212', '#fde68a', '#ecfccb')
const OAK = pal('#92400e', '#451a03', '#22c55e', '#bbf7d0')
const ARCANE = pal('#92400e', '#451a03', '#22d3ee', '#a5f3fc')
const OBSIDIAN = pal('#4c1d95', '#1e1b4b', '#c084fc', '#f5d0fe')
const RUNE = pal('#a5b4fc', '#4338ca', '#22d3ee', '#e0e7ff')
const DRAGON = pal('#dc2626', '#7f1d1d', '#fbbf24', '#fde68a')
const GOLD = pal('#fde047', '#ca8a04', '#ffffff', '#fef9c3')
const STORM = pal('#a5b4fc', '#3730a3', '#facc15', '#e0f2fe')
const STAR = pal('#e0f2fe', '#6366f1', '#fde68a', '#ffffff')
const TOME = pal('#7f1d1d', '#450a0a', '#facc15', '#fef3c7')

const WEAPONS: Readonly<Record<number, { style: WeaponStyle; palette: GearPalette }>> = {
  1001: { style: 'dagger', palette: RUST },
  1002: { style: 'sword', palette: IRON },
  1003: { style: 'shortbow', palette: WOOD },
  1004: { style: 'wand', palette: OAK },
  1005: { style: 'greatsword', palette: STEEL },
  1006: { style: 'elven_bow', palette: ELVEN },
  1007: { style: 'staff', palette: ARCANE },
  1008: { style: 'greataxe', palette: DRAGON },
  1009: { style: 'sword', palette: STEEL },
  1010: { style: 'axe', palette: IRON },
  1011: { style: 'hammer', palette: IRON },
  1012: { style: 'runeblade', palette: RUNE },
  1013: { style: 'shortbow', palette: WOOD },
  1014: { style: 'crossbow', palette: IRON },
  1015: { style: 'longbow', palette: ELVEN },
  1016: { style: 'longbow', palette: DRAGON },
  1017: { style: 'wand', palette: OAK },
  1018: { style: 'scepter', palette: OBSIDIAN },
  1019: { style: 'tome', palette: TOME },
  9001: { style: 'sword', palette: GOLD },
  9002: { style: 'longbow', palette: STORM },
  9003: { style: 'staff', palette: DRAGON },
  9501: { style: 'greatsword', palette: STAR },
  9502: { style: 'elven_bow', palette: STAR },
  9503: { style: 'staff', palette: STAR },
}

const ARMORS: Readonly<Record<number, { style: ArmorStyle; palette: GearPalette }>> = {
  2001: { style: 'cloth_tunic', palette: pal('#d6d3d1', '#a8a29e', '#78716c', '#f5f5f4') },
  2002: { style: 'chainmail', palette: pal('#94a3b8', '#64748b', '#a16207', '#e2e8f0') },
  2003: { style: 'ranger_leather', palette: pal('#92400e', '#78350f', '#4d7c0f', '#d97706') },
  2004: { style: 'kingdom_plate', palette: pal('#cbd5e1', '#94a3b8', '#2563eb', '#f1f5f9') },
  2005: { style: 'obsidian_plate', palette: pal('#6d28d9', '#3b0764', '#f59e0b', '#c4b5fd') },
  2006: { style: 'wyvern_scales', palette: pal('#15803d', '#14532d', '#facc15', '#86efac') },
  2007: { style: 'archmage_robe', palette: pal('#7c3aed', '#4c1d95', '#facc15', '#c4b5fd') },
  2008: { style: 'royal_aegis', palette: pal('#e2e8f0', '#a16207', '#facc15', '#ffffff') },
  9004: { style: 'royal_aegis', palette: pal('#fde68a', '#ca8a04', '#ffffff', '#fef9c3') },
  9005: { style: 'wyvern_scales', palette: pal('#dc2626', '#7f1d1d', '#fb923c', '#fecaca') },
  9006: { style: 'obsidian_plate', palette: pal('#7e22ce', '#3b0764', '#e879f9', '#f5d0fe') },
  9504: { style: 'royal_aegis', palette: pal('#e0f2fe', '#6366f1', '#fde68a', '#ffffff') },
  9505: { style: 'wyvern_scales', palette: pal('#0e7490', '#164e63', '#5eead4', '#ccfbf1') },
}

/** Estilo genérico por tipo de clase si el arma no está en la tabla (defIds futuros). */
const FALLBACK_WEAPON: Readonly<Record<ClassId, WeaponStyle>> = { warrior: 'sword', archer: 'shortbow', mage: 'staff' }

/** Visual del arma equipada; null = arma base de la clase (el dibujo original del héroe). */
export function weaponVisualFor(item: Item | null, classId: ClassId): WeaponVisual | null {
  return item ? weaponVisualForDef(item.defId, classId) : null
}

/** Visual de un arma por su `defId` (Guardarropa: transfiguración sin el objeto en la mano). */
export function weaponVisualForDef(defId: number, classId: ClassId): WeaponVisual {
  const v = WEAPONS[defId]
  return v ? { id: String(defId), ...v } : { id: `f${defId}`, style: FALLBACK_WEAPON[classId], palette: STEEL }
}

/** Visual de la armadura equipada; null = ropa base de la clase. */
export function armorVisualFor(item: Item | null): ArmorVisual | null {
  return item ? armorVisualForDef(item.defId) : null
}

/** Visual de una armadura por su `defId`. */
export function armorVisualForDef(defId: number): ArmorVisual {
  const v = ARMORS[defId]
  return v ? { id: String(defId), ...v } : { id: `f${defId}`, style: 'chainmail', palette: pal('#94a3b8', '#64748b', '#a16207', '#e2e8f0') }
}

/** Superposición del encantamiento (brillo en el filo/cabezal y estela de proyectiles). */
export const ENCHANT_OVERLAY: Readonly<Record<Enchant, { core: string; edge: string; spark: string }>> = {
  fire: { core: '#fb923c', edge: '#ef4444', spark: '#fde047' },
  ice: { core: '#38bdf8', edge: '#e0f2fe', spark: '#ffffff' },
  lightning: { core: '#fde047', edge: '#facc15', spark: '#ffffff' },
}

/** Estilos que disparan virotes (ballesta) en vez de flechas. */
export function isCrossbow(style: WeaponStyle | null): boolean {
  return style === 'crossbow'
}
