import { t } from '../../i18n'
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
  // --- Rama B (Grimorio) ---
  /** Refleja el `ratio` del daño recibido. */
  | { kind: 'thorns'; ratio: number }
  /** Cada `n` ataques deja al enemigo expuesto (`mult` de daño recibido) `seconds` s. */
  | { kind: 'sunder'; n: number; mult: number; seconds: number }
  /** Cada `cooldown` s, al golpear, gana un escudo del `ratio` de la vida máx. */
  | { kind: 'faithShield'; ratio: number; cooldown: number }
  /** Cada golpe seguido al mismo enemigo +`perHit` de daño (hasta `max`). */
  | { kind: 'ramp'; perHit: number; max: number }
  /** Un golpe mortal le deja a 1 PV y cura `heal` (cada `cooldown` s). */
  | { kind: 'lastStand'; heal: number; cooldown: number }
  /** Cada golpe marca al enemigo: recibe `mult` de daño de todo el grupo. */
  | { kind: 'mark'; mult: number }
  /** Cada `n` ataques aplica un veneno: `ratio` del ataque por tick, `ticks` en `duration` s. */
  | { kind: 'poison'; n: number; ratio: number; ticks: number; duration: number }
  /** Ralentiza al enemigo con escarcha cada `n` ataques y lo retrasa `delay` s. */
  | { kind: 'frostTrap'; n: number; delay: number }
  /** Cada `n` ataques se cura `heal` de la vida máx. */
  | { kind: 'regen'; n: number; heal: number }
  /** Los críticos hacen `mult` veces más daño. */
  | { kind: 'critBoost'; mult: number }
  /** Energía extra de Definitiva por ataque. */
  | { kind: 'energy'; perHit: number }
  /** Quemadura de clase más fuerte. */
  | { kind: 'burnBoost'; mult: number }
  /** Robo de vida extra. */
  | { kind: 'lifesteal'; ratio: number }
  /** Probabilidad de esquivar un golpe enemigo. */
  | { kind: 'dodge'; chance: number }
  /** Cada `n` ataques, una descarga del `ratio` del ataque (independiente de «cada N» de la rama A). */
  | { kind: 'burst'; n: number; ratio: number }

export interface SkillDef {
  id: string
  name: string
  icon: string
  level: number
  text: string
  effect: SkillEffect
}

/** Rama del Camino elegida en cada nivel (A = original, B = alternativa del Grimorio). */
export type PathBranch = 'A' | 'B'

/** Niveles de las 5 habilidades de cada clase. */
export const SKILL_LEVELS = [3, 6, 10, 15, 22] as const

export const CLASS_SKILLS: Readonly<Record<ClassId, readonly SkillDef[]>> = {
  warrior: [
    { id: 'charge', get name() { return t('skill.charge.name') }, icon: '🐎', level: 3, get text() { return t('skill.charge.text') }, effect: { kind: 'opening', mult: 1.8 } },
    { id: 'shield_bash', get name() { return t('skill.shield_bash.name') }, icon: '🛡️', level: 6, get text() { return t('skill.shield_bash.text') }, effect: { kind: 'stagger', n: 4, delay: 0.8 } },
    { id: 'second_wind', get name() { return t('skill.second_wind.name') }, icon: '💨', level: 10, get text() { return t('skill.second_wind.text') }, effect: { kind: 'secondWind', below: 0.3, heal: 0.25, cooldown: 40 } },
    { id: 'sweep', get name() { return t('skill.sweep.name') }, icon: '🌀', level: 15, get text() { return t('skill.sweep.text') }, effect: { kind: 'cleave', ratio: 0.35 } },
    { id: 'final_judgement', get name() { return t('skill.final_judgement.name') }, icon: '⚖️', level: 22, get text() { return t('skill.final_judgement.text') }, effect: { kind: 'execute', below: 0.25, mult: 1.6 } },
  ],
  archer: [
    { id: 'first_shot', get name() { return t('skill.first_shot.name') }, icon: '🎯', level: 3, get text() { return t('skill.first_shot.text') }, effect: { kind: 'opening', mult: 2 } },
    { id: 'piercing', get name() { return t('skill.piercing.name') }, icon: '➶', level: 6, get text() { return t('skill.piercing.text') }, effect: { kind: 'cleave', ratio: 0.4 } },
    { id: 'true_shot', get name() { return t('skill.true_shot.name') }, icon: '🏹', level: 10, get text() { return t('skill.true_shot.text') }, effect: { kind: 'everyNth', n: 5, ratio: 1.5 } },
    { id: 'roll', get name() { return t('skill.roll.name') }, icon: '🍃', level: 15, get text() { return t('skill.roll.text') }, effect: { kind: 'secondWind', below: 0.3, heal: 0.2, cooldown: 45 } },
    { id: 'mercy', get name() { return t('skill.mercy.name') }, icon: '💀', level: 22, get text() { return t('skill.mercy.text') }, effect: { kind: 'execute', below: 0.3, mult: 1.7 } },
  ],
  mage: [
    { id: 'arcane_burst', get name() { return t('skill.arcane_burst.name') }, icon: '✨', level: 3, get text() { return t('skill.arcane_burst.text') }, effect: { kind: 'everyNth', n: 4, ratio: 1.2 } },
    { id: 'frost', get name() { return t('skill.frost.name') }, icon: '❄️', level: 6, get text() { return t('skill.frost.text') }, effect: { kind: 'stagger', n: 3, delay: 0.6 } },
    { id: 'blast', get name() { return t('skill.blast.name') }, icon: '💥', level: 10, get text() { return t('skill.blast.text') }, effect: { kind: 'cleave', ratio: 0.5 } },
    { id: 'mana_shield', get name() { return t('skill.mana_shield.name') }, icon: '🔷', level: 15, get text() { return t('skill.mana_shield.text') }, effect: { kind: 'secondWind', below: 0.25, heal: 0.3, cooldown: 50 } },
    { id: 'ignition', get name() { return t('skill.ignition.name') }, icon: '☄️', level: 22, get text() { return t('skill.ignition.text') }, effect: { kind: 'execute', below: 0.3, mult: 1.8 } },
  ],
}

/** Rama B: alternativa en cada nivel. Se cambia gratis en el Grimorio (no durante un Jefe de Región). */
export const CLASS_SKILLS_B: Readonly<Record<ClassId, readonly SkillDef[]>> = {
  warrior: [
    { id: 'thorn_vow', get name() { return t('skill.thorn_vow.name') }, icon: '🌹', level: 3, get text() { return t('skill.thorn_vow.text') }, effect: { kind: 'thorns', ratio: 0.2 } },
    { id: 'guard_breaker', get name() { return t('skill.guard_breaker.name') }, icon: '🔨', level: 6, get text() { return t('skill.guard_breaker.text') }, effect: { kind: 'sunder', n: 3, mult: 1.2, seconds: 4 } },
    { id: 'faith_mantle', get name() { return t('skill.faith_mantle.name') }, icon: '✝️', level: 10, get text() { return t('skill.faith_mantle.text') }, effect: { kind: 'faithShield', ratio: 0.15, cooldown: 20 } },
    { id: 'crusader_fervor', get name() { return t('skill.crusader_fervor.name') }, icon: '🔥', level: 15, get text() { return t('skill.crusader_fervor.text') }, effect: { kind: 'ramp', perHit: 0.04, max: 0.24 } },
    { id: 'unbroken_martyr', get name() { return t('skill.unbroken_martyr.name') }, icon: '👼', level: 22, get text() { return t('skill.unbroken_martyr.text') }, effect: { kind: 'lastStand', heal: 0.3, cooldown: 90 } },
  ],
  archer: [
    { id: 'tracker_mark', get name() { return t('skill.tracker_mark.name') }, icon: '🎯', level: 3, get text() { return t('skill.tracker_mark.text') }, effect: { kind: 'mark', mult: 1.12 } },
    { id: 'venom_arrow', get name() { return t('skill.venom_arrow.name') }, icon: '🐍', level: 6, get text() { return t('skill.venom_arrow.text') }, effect: { kind: 'poison', n: 2, ratio: 0.3, ticks: 3, duration: 3 } },
    { id: 'frost_trap', get name() { return t('skill.frost_trap.name') }, icon: '🧊', level: 10, get text() { return t('skill.frost_trap.text') }, effect: { kind: 'frostTrap', n: 4, delay: 1 } },
    { id: 'forest_breeze', get name() { return t('skill.forest_breeze.name') }, icon: '🍃', level: 15, get text() { return t('skill.forest_breeze.text') }, effect: { kind: 'regen', n: 3, heal: 0.02 } },
    { id: 'sniper_eye', get name() { return t('skill.sniper_eye.name') }, icon: '👁️', level: 22, get text() { return t('skill.sniper_eye.text') }, effect: { kind: 'critBoost', mult: 1.35 } },
  ],
  mage: [
    { id: 'mana_overload', get name() { return t('skill.mana_overload.name') }, icon: '🔋', level: 3, get text() { return t('skill.mana_overload.text') }, effect: { kind: 'energy', perHit: 2 } },
    { id: 'living_fire', get name() { return t('skill.living_fire.name') }, icon: '🔥', level: 6, get text() { return t('skill.living_fire.text') }, effect: { kind: 'burnBoost', mult: 1.6 } },
    { id: 'elemental_siphon', get name() { return t('skill.elemental_siphon.name') }, icon: '🌀', level: 10, get text() { return t('skill.elemental_siphon.text') }, effect: { kind: 'lifesteal', ratio: 0.04 } },
    { id: 'arcane_mirage', get name() { return t('skill.arcane_mirage.name') }, icon: '🪞', level: 15, get text() { return t('skill.arcane_mirage.text') }, effect: { kind: 'dodge', chance: 0.15 } },
    { id: 'cataclysm', get name() { return t('skill.cataclysm.name') }, icon: '🌋', level: 22, get text() { return t('skill.cataclysm.text') }, effect: { kind: 'burst', n: 6, ratio: 2.5 } },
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
  // Rama B
  thorns: number
  sunder: { n: number; mult: number; seconds: number } | null
  faithShield: { ratio: number; cooldown: number } | null
  ramp: { perHit: number; max: number } | null
  lastStand: { heal: number; cooldown: number; name: string } | null
  markMult: number
  poison: { n: number; ratio: number; ticks: number; duration: number } | null
  frostTrap: { n: number; delay: number } | null
  regen: { n: number; heal: number } | null
  critBoost: number
  energyPerHit: number
  burnMult: number
  lifesteal: number
  dodge: number
  burst: { n: number; ratio: number } | null
}

export const NO_SKILLS: Readonly<SkillSet> = {
  openingMult: 1,
  everyNth: null,
  execute: null,
  secondWind: null,
  stagger: null,
  cleaveRatio: 0,
  thorns: 0,
  sunder: null,
  faithShield: null,
  ramp: null,
  lastStand: null,
  markMult: 1,
  poison: null,
  frostTrap: null,
  regen: null,
  critBoost: 1,
  energyPerHit: 0,
  burnMult: 1,
  lifesteal: 0,
  dodge: 0,
  burst: null,
}

/** Elecciones A/B de una clase (5 niveles); 'A' por defecto. */
export type PathChoices = Record<ClassId, PathBranch[]>

export function defaultChoices(): PathChoices {
  return { warrior: ['A', 'A', 'A', 'A', 'A'], archer: ['A', 'A', 'A', 'A', 'A'], mage: ['A', 'A', 'A', 'A', 'A'] }
}

/** Habilidad de un nivel según la rama elegida. */
export function skillAt(classId: ClassId, index: number, branch: PathBranch): SkillDef | null {
  return (branch === 'B' ? CLASS_SKILLS_B : CLASS_SKILLS)[classId][index] ?? null
}

export function unlockedSkills(classId: ClassId, level: number, choices: readonly PathBranch[] = []): SkillDef[] {
  const out: SkillDef[] = []
  for (let i = 0; i < SKILL_LEVELS.length; i++) {
    const s = skillAt(classId, i, choices[i] ?? 'A')
    if (s && level >= s.level) out.push(s)
  }
  return out
}

export function skillSet(classId: ClassId, level: number, choices: readonly PathBranch[] = []): SkillSet {
  const set: SkillSet = { ...NO_SKILLS }
  for (const s of unlockedSkills(classId, level, choices)) {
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
      case 'thorns':
        set.thorns = e.ratio
        break
      case 'sunder':
        set.sunder = { n: e.n, mult: e.mult, seconds: e.seconds }
        break
      case 'faithShield':
        set.faithShield = { ratio: e.ratio, cooldown: e.cooldown }
        break
      case 'ramp':
        set.ramp = { perHit: e.perHit, max: e.max }
        break
      case 'lastStand':
        set.lastStand = { heal: e.heal, cooldown: e.cooldown, name: s.name }
        break
      case 'mark':
        set.markMult = e.mult
        break
      case 'poison':
        set.poison = { n: e.n, ratio: e.ratio, ticks: e.ticks, duration: e.duration }
        break
      case 'frostTrap':
        set.frostTrap = { n: e.n, delay: e.delay }
        break
      case 'regen':
        set.regen = { n: e.n, heal: e.heal }
        break
      case 'critBoost':
        set.critBoost = e.mult
        break
      case 'energy':
        set.energyPerHit = e.perHit
        break
      case 'burnBoost':
        set.burnMult = e.mult
        break
      case 'lifesteal':
        set.lifesteal = e.ratio
        break
      case 'dodge':
        set.dodge = e.chance
        break
      case 'burst':
        set.burst = { n: e.n, ratio: e.ratio }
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
  /** Rama A/B elegida en cada uno de los 5 niveles, por clase (guardado v12; 'A' por defecto). */
  heroPathChoices: PathChoices
  /** Definitiva elegida por clase (guardado v12; 'A' por defecto). */
  selectedUltimate: Record<ClassId, PathBranch>
}

export function newHeroPathState(): HeroPathState {
  return {
    claimed: { warrior: [], archer: [], mage: [] },
    heroPathChoices: defaultChoices(),
    selectedUltimate: { warrior: 'A', archer: 'A', mage: 'A' },
  }
}

const isBranch = (v: unknown): v is PathBranch => v === 'A' || v === 'B'

/** Armas pendientes de entregar a esta clase con este nivel. */
export function pendingWeapons(state: HeroPathState, classId: ClassId, level: number): PathWeapon[] {
  return PATH_WEAPONS.filter((w) => level >= w.level && !state.claimed[classId].includes(w.level))
}

export function parseHeroPath(raw: unknown): HeroPathState {
  const s = newHeroPathState()
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return s
  const r = raw as Record<string, unknown>
  const choices = r['heroPathChoices']
  const ult = r['selectedUltimate']
  for (const cls of CLASS_IDS) {
    const list = typeof choices === 'object' && choices !== null ? (choices as Record<string, unknown>)[cls] : null
    if (Array.isArray(list)) for (let i = 0; i < SKILL_LEVELS.length; i++) if (isBranch(list[i])) s.heroPathChoices[cls][i] = list[i] as PathBranch
    const u = typeof ult === 'object' && ult !== null ? (ult as Record<string, unknown>)[cls] : null
    if (isBranch(u)) s.selectedUltimate[cls] = u
  }
  const claimed = r['claimed']
  if (typeof claimed !== 'object' || claimed === null) return s
  for (const cls of CLASS_IDS) {
    const list = (claimed as Record<string, unknown>)[cls]
    if (!Array.isArray(list)) continue
    for (const v of list) if (typeof v === 'number' && PATH_WEAPONS.some((w) => w.level === v) && !s.claimed[cls].includes(v)) s.claimed[cls].push(v)
  }
  return s
}
