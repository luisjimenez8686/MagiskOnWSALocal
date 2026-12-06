import { CLASS_IDS, type ClassId } from './ClassRegistry'
import { CLASS_WEAPON_KIND, ITEM_DEFS, weaponKindOf, type ItemDef, type Rarity } from '../items/ItemCatalog'

/**
 * Camino del Héroe: lo que se desbloquea JUGANDO al subir de nivel (sin pay-to-win).
 * - Habilidades de combate por clase (derivadas del nivel: no hace falta guardarlas).
 * - Armas de la clase garantizadas en ciertos niveles (se guarda cuáles ya se entregaron).
 * Lógica pura (sin DOM).
 */

/** Efecto de combate de una habilidad. */
export type SkillEffect =
  /** El primer golpe a cada enemigo hace `mult` veces el daño. */
  | { kind: 'opening'; mult: number }
  /** Cada `n` ataques, un golpe extra del `ratio` del ataque. */
  | { kind: 'everyNth'; n: number; ratio: number }
  /** Más daño a enemigos por debajo de `below` de vida. */
  | { kind: 'execute'; below: number; mult: number }
  /** Por debajo de `below` de vida se cura `heal` de la vida máx. (cada `cooldown` s). */
  | { kind: 'secondWind'; below: number; heal: number; cooldown: number }
  /** Cada `n` ataques retrasa el siguiente ataque enemigo `delay` s. */
  | { kind: 'stagger'; n: number; delay: number }
  /** Cada golpe alcanza también al siguiente enemigo de la fila con el `ratio` del daño. */
  | { kind: 'cleave'; ratio: number }

export interface SkillDef {
  id: string
  name: string
  icon: string
  level: number
  text: string
  effect: SkillEffect
}

/** Niveles de las 5 habilidades de cada clase. */
export const SKILL_LEVELS = [3, 6, 10, 15, 22] as const

export const CLASS_SKILLS: Readonly<Record<ClassId, readonly SkillDef[]>> = {
  warrior: [
    { id: 'charge', name: 'Carga del Juramento', icon: '🐎', level: 3, text: 'El primer golpe a cada enemigo hace x1.8 de daño.', effect: { kind: 'opening', mult: 1.8 } },
    { id: 'shield_bash', name: 'Golpe de Escudo', icon: '🛡️', level: 6, text: 'Cada 4 ataques aturde al enemigo 0.8 s.', effect: { kind: 'stagger', n: 4, delay: 0.8 } },
    { id: 'second_wind', name: 'Segundo Aliento', icon: '💨', level: 10, text: 'Bajo el 30% de vida se cura un 25% (cada 40 s).', effect: { kind: 'secondWind', below: 0.3, heal: 0.25, cooldown: 40 } },
    { id: 'sweep', name: 'Tajo Amplio', icon: '🌀', level: 15, text: 'Cada golpe alcanza al siguiente de la fila (35%).', effect: { kind: 'cleave', ratio: 0.35 } },
    { id: 'final_judgement', name: 'Juicio Final', icon: '⚖️', level: 22, text: 'x1.6 de daño a enemigos bajo el 25% de vida.', effect: { kind: 'execute', below: 0.25, mult: 1.6 } },
  ],
  archer: [
    { id: 'first_shot', name: 'Primer Disparo', icon: '🎯', level: 3, text: 'La primera flecha a cada enemigo hace x2 de daño.', effect: { kind: 'opening', mult: 2 } },
    { id: 'piercing', name: 'Flecha Perforante', icon: '➶', level: 6, text: 'Cada flecha atraviesa al siguiente de la fila (40%).', effect: { kind: 'cleave', ratio: 0.4 } },
    { id: 'true_shot', name: 'Tiro Certero', icon: '🏹', level: 10, text: 'Cada 5 disparos, un tiro extra del 150%.', effect: { kind: 'everyNth', n: 5, ratio: 1.5 } },
    { id: 'roll', name: 'Rodar y Esquivar', icon: '🍃', level: 15, text: 'Bajo el 30% de vida se cura un 20% (cada 45 s).', effect: { kind: 'secondWind', below: 0.3, heal: 0.2, cooldown: 45 } },
    { id: 'mercy', name: 'Tiro de Gracia', icon: '💀', level: 22, text: 'x1.7 de daño a enemigos bajo el 30% de vida.', effect: { kind: 'execute', below: 0.3, mult: 1.7 } },
  ],
  mage: [
    { id: 'arcane_burst', name: 'Descarga Arcana', icon: '✨', level: 3, text: 'Cada 4 hechizos, una descarga extra del 120%.', effect: { kind: 'everyNth', n: 4, ratio: 1.2 } },
    { id: 'frost', name: 'Escarcha', icon: '❄️', level: 6, text: 'Cada 3 hechizos congela al enemigo 0.6 s.', effect: { kind: 'stagger', n: 3, delay: 0.6 } },
    { id: 'blast', name: 'Explosión Ígnea', icon: '💥', level: 10, text: 'Cada hechizo salpica al siguiente de la fila (50%).', effect: { kind: 'cleave', ratio: 0.5 } },
    { id: 'mana_shield', name: 'Escudo de Maná', icon: '🔷', level: 15, text: 'Bajo el 25% de vida se cura un 30% (cada 50 s).', effect: { kind: 'secondWind', below: 0.25, heal: 0.3, cooldown: 50 } },
    { id: 'ignition', name: 'Ignición', icon: '☄️', level: 22, text: 'x1.8 de daño a enemigos bajo el 30% de vida.', effect: { kind: 'execute', below: 0.3, mult: 1.8 } },
  ],
}

/** Habilidades activas: la combinación de todas las desbloqueadas (lo que lee el combate). */
export interface SkillSet {
  openingMult: number
  everyNth: { n: number; ratio: number } | null
  execute: { below: number; mult: number } | null
  secondWind: { below: number; heal: number; cooldown: number; name: string } | null
  stagger: { n: number; delay: number } | null
  cleaveRatio: number
}

export const NO_SKILLS: Readonly<SkillSet> = { openingMult: 1, everyNth: null, execute: null, secondWind: null, stagger: null, cleaveRatio: 0 }

export function unlockedSkills(classId: ClassId, level: number): SkillDef[] {
  return CLASS_SKILLS[classId].filter((s) => level >= s.level)
}

export function skillSet(classId: ClassId, level: number): SkillSet {
  const set: SkillSet = { ...NO_SKILLS }
  for (const s of unlockedSkills(classId, level)) {
    const e = s.effect
    switch (e.kind) {
      case 'opening':
        set.openingMult = Math.max(set.openingMult, e.mult)
        break
      case 'everyNth':
        set.everyNth = { n: e.n, ratio: e.ratio }
        break
      case 'execute':
        set.execute = { below: e.below, mult: e.mult }
        break
      case 'secondWind':
        set.secondWind = { below: e.below, heal: e.heal, cooldown: e.cooldown, name: s.name }
        break
      case 'stagger':
        set.stagger = { n: e.n, delay: e.delay }
        break
      case 'cleave':
        set.cleaveRatio = Math.max(set.cleaveRatio, e.ratio)
        break
    }
  }
  return set
}

// ---------- Armas del Camino ----------

export interface PathWeapon {
  level: number
  rarity: Rarity
  /** Posición entre las 5 mejores armas de la clase (0 = la más modesta). */
  index: number
}

/** Armas garantizadas por nivel: mejor rareza y modelo según se avanza. */
export const PATH_WEAPONS: readonly PathWeapon[] = [
  { level: 4, rarity: 'uncommon', index: 0 },
  { level: 8, rarity: 'rare', index: 1 },
  { level: 12, rarity: 'epic', index: 2 },
  { level: 18, rarity: 'epic', index: 3 },
  { level: 25, rarity: 'legendary', index: 4 },
]

/** Armas de la clase ordenadas por escalón. */
export function classWeaponDefs(classId: ClassId): ItemDef[] {
  const kind = CLASS_WEAPON_KIND[classId]
  return ITEM_DEFS.filter((d) => d.slot === 'weapon' && weaponKindOf(d) === kind).sort((a, b) => a.tier - b.tier || a.defId - b.defId)
}

/** Modelo del arma de un hito: recorre las 5 mejores armas de la clase, de menor a mayor. */
export function pathWeaponDef(classId: ClassId, w: PathWeapon): ItemDef | null {
  const defs = classWeaponDefs(classId)
  const start = Math.max(0, defs.length - PATH_WEAPONS.length)
  return defs[Math.min(start + w.index, defs.length - 1)] ?? null
}

export interface HeroPathState {
  /** Niveles cuyas armas ya se entregaron, por clase. */
  claimed: Record<ClassId, number[]>
}

export function newHeroPathState(): HeroPathState {
  return { claimed: { warrior: [], archer: [], mage: [] } }
}

/** Armas pendientes de entregar a esta clase con este nivel. */
export function pendingWeapons(state: HeroPathState, classId: ClassId, level: number): PathWeapon[] {
  return PATH_WEAPONS.filter((w) => level >= w.level && !state.claimed[classId].includes(w.level))
}

export function parseHeroPath(raw: unknown): HeroPathState {
  const s = newHeroPathState()
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return s
  const claimed = (raw as Record<string, unknown>)['claimed']
  if (typeof claimed !== 'object' || claimed === null) return s
  for (const cls of CLASS_IDS) {
    const list = (claimed as Record<string, unknown>)[cls]
    if (!Array.isArray(list)) continue
    for (const v of list) if (typeof v === 'number' && PATH_WEAPONS.some((w) => w.level === v) && !s.claimed[cls].includes(v)) s.claimed[cls].push(v)
  }
  return s
}
