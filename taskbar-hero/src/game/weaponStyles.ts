import { t } from '../i18n'
import type { ClassId } from './classes/ClassRegistry'
import type { Item } from './items/ItemCatalog'

/**
 * Familias de arma: cada arma pertenece a una familia de su clase, que cambia la cadencia, el daño
 * por golpe y añade UNA mecánica propia. Lógica pura (la lee el combate y el Índice de Poder).
 *
 * Producto velocidad × daño ≈ 1 en todas (0,99–1,07): ninguna familia es "la mejor", solo distinta.
 */

export type WeaponFamily =
  | 'light_sword'
  | 'greatsword'
  | 'axe'
  | 'hammer'
  | 'shortbow'
  | 'longbow'
  | 'crossbow'
  | 'wand'
  | 'staff'
  | 'grimoire'

export type WeaponMechanic =
  /** Espada ligera: probabilidad de desviar un golpe enemigo y contraatacar. */
  | { kind: 'parry'; chance: number; counterRatio: number }
  /** Mandoble: cada `n` golpes, golpe pesado que además alcanza al siguiente de la fila. */
  | { kind: 'heavy'; n: number; mult: number; cleaveRatio: number }
  /** Hacha: cada golpe añade una carga de sangrado (daño por segundo del ataque) hasta `maxStacks`. */
  | { kind: 'bleed'; perStack: number; maxStacks: number; duration: number }
  /** Martillo: cada `n` golpes aturde y rompe parte del escudo enemigo. */
  | { kind: 'quake'; n: number; stun: number; shieldBreak: number }
  /** Arco corto: probabilidad de una segunda flecha. */
  | { kind: 'double'; chance: number; ratio: number }
  /** Arco largo: la flecha atraviesa al siguiente de la fila. */
  | { kind: 'pierce'; ratio: number }
  /** Ballesta: el virote hace daño extra al escudo y deja al enemigo expuesto. */
  | { kind: 'shieldbreaker'; shieldMult: number; exposedMult: number; exposedTime: number }
  /** Varita: golpes seguidos al mismo enemigo suben el daño hasta un tope. */
  | { kind: 'flow'; perHit: number; max: number }
  /** Báculo: probabilidad de un arco voltaico sobre el siguiente de la fila (o el mismo). */
  | { kind: 'arc'; chance: number; ratio: number }
  /** Grimorio: cada `n` hechizos planta una runa que estalla al cabo de `delay` s. */
  | { kind: 'rune'; n: number; ratio: number; delay: number }

export interface WeaponFamilyDef {
  id: WeaponFamily
  classId: ClassId
  name: string
  /** Multiplicador de la velocidad de ataque. */
  speedMult: number
  /** Multiplicador del daño por golpe. */
  damageMult: number
  mechanicName: string
  text: string
  mechanic: WeaponMechanic
}

export const WEAPON_FAMILIES: Readonly<Record<WeaponFamily, WeaponFamilyDef>> = {
  light_sword: {
    id: 'light_sword', classId: 'warrior', get name() { return t('wf.light_sword.name') }, speedMult: 1.15, damageMult: 0.9,
    get mechanicName() { return t('wf.light_sword.mechanicName') }, get text() { return t('wf.light_sword.text') },
    mechanic: { kind: 'parry', chance: 0.12, counterRatio: 0.6 },
  },
  greatsword: {
    id: 'greatsword', classId: 'warrior', get name() { return t('wf.greatsword.name') }, speedMult: 0.8, damageMult: 1.3,
    get mechanicName() { return t('wf.greatsword.mechanicName') }, get text() { return t('wf.greatsword.text') },
    mechanic: { kind: 'heavy', n: 3, mult: 1.6, cleaveRatio: 0.4 },
  },
  axe: {
    id: 'axe', classId: 'warrior', get name() { return t('wf.axe.name') }, speedMult: 0.95, damageMult: 1.1,
    get mechanicName() { return t('wf.axe.mechanicName') }, get text() { return t('wf.axe.text') },
    mechanic: { kind: 'bleed', perStack: 0.06, maxStacks: 3, duration: 4 },
  },
  hammer: {
    id: 'hammer', classId: 'warrior', get name() { return t('wf.hammer.name') }, speedMult: 0.75, damageMult: 1.4,
    get mechanicName() { return t('wf.hammer.mechanicName') }, get text() { return t('wf.hammer.text') },
    mechanic: { kind: 'quake', n: 4, stun: 1, shieldBreak: 0.25 },
  },
  shortbow: {
    id: 'shortbow', classId: 'archer', get name() { return t('wf.shortbow.name') }, speedMult: 1.25, damageMult: 0.85,
    get mechanicName() { return t('wf.shortbow.mechanicName') }, get text() { return t('wf.shortbow.text') },
    mechanic: { kind: 'double', chance: 0.2, ratio: 0.5 },
  },
  longbow: {
    id: 'longbow', classId: 'archer', get name() { return t('wf.longbow.name') }, speedMult: 0.9, damageMult: 1.2,
    get mechanicName() { return t('wf.longbow.mechanicName') }, get text() { return t('wf.longbow.text') },
    mechanic: { kind: 'pierce', ratio: 0.5 },
  },
  crossbow: {
    id: 'crossbow', classId: 'archer', get name() { return t('wf.crossbow.name') }, speedMult: 0.7, damageMult: 1.45,
    get mechanicName() { return t('wf.crossbow.mechanicName') }, get text() { return t('wf.crossbow.text') },
    mechanic: { kind: 'shieldbreaker', shieldMult: 2, exposedMult: 1.15, exposedTime: 3 },
  },
  wand: {
    id: 'wand', classId: 'mage', get name() { return t('wf.wand.name') }, speedMult: 1.2, damageMult: 0.88,
    get mechanicName() { return t('wf.wand.mechanicName') }, get text() { return t('wf.wand.text') },
    mechanic: { kind: 'flow', perHit: 0.05, max: 0.25 },
  },
  staff: {
    id: 'staff', classId: 'mage', get name() { return t('wf.staff.name') }, speedMult: 0.9, damageMult: 1.15,
    get mechanicName() { return t('wf.staff.mechanicName') }, get text() { return t('wf.staff.text') },
    mechanic: { kind: 'arc', chance: 0.25, ratio: 0.4 },
  },
  grimoire: {
    id: 'grimoire', classId: 'mage', get name() { return t('wf.grimoire.name') }, speedMult: 0.8, damageMult: 1.25,
    get mechanicName() { return t('wf.grimoire.mechanicName') }, get text() { return t('wf.grimoire.text') },
    mechanic: { kind: 'rune', n: 4, ratio: 1.2, delay: 1.5 },
  },
}

/** Familia de cada arma del catálogo por `defId` (estable). */
const FAMILY_BY_DEF: Readonly<Record<number, WeaponFamily>> = {
  1001: 'light_sword', 1002: 'light_sword', 1009: 'light_sword', 9001: 'light_sword',
  1005: 'greatsword', 1012: 'greatsword', 9501: 'greatsword',
  1008: 'axe', 1010: 'axe',
  1011: 'hammer',
  1003: 'shortbow', 1006: 'shortbow', 1013: 'shortbow',
  1015: 'longbow', 1016: 'longbow', 9002: 'longbow', 9502: 'longbow',
  1014: 'crossbow',
  1004: 'wand', 1017: 'wand', 1018: 'wand',
  1007: 'staff', 9003: 'staff', 9503: 'staff',
  1019: 'grimoire',
}

/** Familia con la que pelea cada clase sin arma (o con un arma futura sin entrada). */
export const DEFAULT_FAMILY: Readonly<Record<ClassId, WeaponFamily>> = { warrior: 'light_sword', archer: 'shortbow', mage: 'staff' }

export function familyOfDef(defId: number): WeaponFamily | null {
  return FAMILY_BY_DEF[defId] ?? null
}

/** Familia del arma de un héroe (la de su clase si no lleva arma o no es de su clase). */
export function weaponFamily(weapon: Item | null, classId: ClassId): WeaponFamilyDef {
  const f = weapon ? familyOfDef(weapon.defId) : null
  const def = f ? WEAPON_FAMILIES[f] : null
  return def && def.classId === classId ? def : WEAPON_FAMILIES[DEFAULT_FAMILY[classId]]
}

/** Peso de la familia en el Índice de Poder: velocidad × daño × 1,05 por su mecánica. */
export const MECHANIC_POWER = 1.05

export function familyPowerMult(f: WeaponFamilyDef): number {
  return f.speedMult * f.damageMult * MECHANIC_POWER
}
