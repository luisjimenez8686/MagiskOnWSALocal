import { CLASS_IDS, type ClassId } from './ClassRegistry'
import type { TalentBonuses } from './TalentSystem'

/**
 * Maestría por héroe: cada clase sube su propia Maestría (1–20) combatiendo con ella.
 * - Cada nivel: +1.5% vida y ataque para ESA clase.
 * - Niveles 5/10/15/20: una ventaja única que define su estilo (tanque, tirador, hechicero).
 * - Legado: cada nivel de Maestría de cualquier clase da +0.5% vida y ataque a TODOS los héroes,
 *   así que vale la pena subir a los tres.
 * Se gana solo jugando (sin pay-to-win). Lógica pura (sin DOM).
 */

export const MASTERY_MAX = 20
export const MASTERY_PER_LEVEL = 0.015
export const LEGACY_PER_LEVEL = 0.005
/** Experiencia de Maestría por baja. */
export const MASTERY_XP = { normal: 1, elite: 4, boss: 15 } as const

/** Experiencia para pasar de `level` a `level + 1`. */
export function masteryNeed(level: number): number {
  return Math.round(60 * Math.pow(1.2, Math.max(0, level)))
}

export type MasteryEffect =
  | { kind: 'hpPct' | 'atkPct' | 'aspdPct' | 'critDmg' | 'defense' | 'eliteDmg' | 'burnPct' | 'lifesteal'; value: number }
  /** Probabilidad de bloquear por completo un golpe enemigo. */
  | { kind: 'block'; value: number }
  /** Regenera esta fracción de la vida máx. por segundo en combate. */
  | { kind: 'regen'; value: number }
  /** Cada golpe alcanza también al siguiente de la fila con esta fracción. */
  | { kind: 'cleave'; value: number }

export interface MasteryPerk {
  level: number
  name: string
  icon: string
  text: string
  effect: MasteryEffect
}

export interface ClassIdentity {
  role: string
  /** Puntuaciones 1–5 para comparar de un vistazo. */
  rating: { hp: number; attack: number; speed: number; range: number }
}

export const CLASS_IDENTITY: Readonly<Record<ClassId, ClassIdentity>> = {
  warrior: { role: 'Tanque cuerpo a cuerpo: mucha vida, se cura golpeando y bloquea', rating: { hp: 5, attack: 3, speed: 2, range: 1 } },
  archer: { role: 'Tirador veloz: ataques rápidos, críticos y flechas dobles', rating: { hp: 3, attack: 2, speed: 5, range: 4 } },
  mage: { role: 'Hechicero de ráfaga: golpes enormes, quemaduras y daño en área', rating: { hp: 2, attack: 5, speed: 1, range: 5 } },
}

export const MASTERY_PERKS: Readonly<Record<ClassId, readonly MasteryPerk[]>> = {
  warrior: [
    { level: 5, name: 'Muro de Escudos', icon: '🛡️', text: '12% de bloquear un golpe por completo', effect: { kind: 'block', value: 0.12 } },
    { level: 10, name: 'Coraza Bendita', icon: '⛨', text: '+10% de defensa', effect: { kind: 'defense', value: 0.1 } },
    { level: 15, name: 'Aura de Fe', icon: '✨', text: 'Regenera 1% de vida por segundo en combate', effect: { kind: 'regen', value: 0.01 } },
    { level: 20, name: 'Juramento Inquebrantable', icon: '👑', text: '+30% de vida máx.', effect: { kind: 'hpPct', value: 0.3 } },
  ],
  archer: [
    { level: 5, name: 'Ojo de Halcón', icon: '🦅', text: '+40% de daño crítico', effect: { kind: 'critDmg', value: 0.4 } },
    { level: 10, name: 'Cazador de Élites', icon: '🎯', text: '+25% de daño a Élites y Jefes', effect: { kind: 'eliteDmg', value: 0.25 } },
    { level: 15, name: 'Flecha Perforante Mayor', icon: '➶', text: 'Cada flecha alcanza al siguiente de la fila (50%)', effect: { kind: 'cleave', value: 0.5 } },
    { level: 20, name: 'Lluvia Incesante', icon: '🌧️', text: '+30% de velocidad de ataque', effect: { kind: 'aspdPct', value: 0.3 } },
  ],
  mage: [
    { level: 5, name: 'Barrera Arcana', icon: '🔷', text: '+15% de defensa', effect: { kind: 'defense', value: 0.15 } },
    { level: 10, name: 'Onda Arcana', icon: '💥', text: 'Cada hechizo alcanza al siguiente de la fila (70%)', effect: { kind: 'cleave', value: 0.7 } },
    { level: 15, name: 'Llama Eterna', icon: '🔥', text: '+60% de daño de quemadura', effect: { kind: 'burnPct', value: 0.6 } },
    { level: 20, name: 'Sobrecarga', icon: '☄️', text: '+30% de ataque', effect: { kind: 'atkPct', value: 0.3 } },
  ],
}

export interface ClassMasteryEntry {
  level: number
  xp: number
}

export type MasteryState = Record<ClassId, ClassMasteryEntry>

export function newMasteryState(): MasteryState {
  return { warrior: { level: 0, xp: 0 }, archer: { level: 0, xp: 0 }, mage: { level: 0, xp: 0 } }
}

/** Suma de niveles de Maestría de todas las clases (Legado). */
export function legacyLevels(s: MasteryState): number {
  return CLASS_IDS.reduce((sum, id) => sum + s[id].level, 0)
}

export interface MasteryBonuses extends TalentBonuses {
  block: number
  regen: number
  cleave: number
}

export function masteryBonuses(s: MasteryState, classId: ClassId): MasteryBonuses {
  const lv = s[classId].level
  const legacy = legacyLevels(s) * LEGACY_PER_LEVEL
  const b: MasteryBonuses = {
    hpPct: lv * MASTERY_PER_LEVEL + legacy,
    atkPct: lv * MASTERY_PER_LEVEL + legacy,
    aspdPct: 0,
    critDmg: 0,
    defense: 0,
    eliteDmg: 0,
    burnPct: 0,
    lifesteal: 0,
    block: 0,
    regen: 0,
    cleave: 0,
  }
  for (const p of MASTERY_PERKS[classId]) if (lv >= p.level) b[p.effect.kind] += p.effect.value
  return b
}

export interface MasteryGain {
  levelsGained: number
  /** Ventajas desbloqueadas en esta subida. */
  perks: MasteryPerk[]
}

/** Suma experiencia de Maestría a una clase. */
export function addMasteryXp(s: MasteryState, classId: ClassId, xp: number): MasteryGain {
  const e = s[classId]
  const gain: MasteryGain = { levelsGained: 0, perks: [] }
  if (e.level >= MASTERY_MAX) return gain
  e.xp += Math.max(0, xp)
  while (e.level < MASTERY_MAX && e.xp >= masteryNeed(e.level)) {
    e.xp -= masteryNeed(e.level)
    e.level++
    gain.levelsGained++
    for (const p of MASTERY_PERKS[classId]) if (p.level === e.level) gain.perks.push(p)
  }
  if (e.level >= MASTERY_MAX) e.xp = 0
  return gain
}

export function parseMastery(raw: unknown): MasteryState {
  const s = newMasteryState()
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return s
  for (const id of CLASS_IDS) {
    const e = (raw as Record<string, unknown>)[id]
    if (typeof e !== 'object' || e === null) continue
    const o = e as Record<string, unknown>
    const lv = typeof o['level'] === 'number' && Number.isFinite(o['level']) ? Math.floor(o['level']) : 0
    const xp = typeof o['xp'] === 'number' && Number.isFinite(o['xp']) ? o['xp'] : 0
    s[id].level = Math.max(0, Math.min(MASTERY_MAX, lv))
    s[id].xp = s[id].level >= MASTERY_MAX ? 0 : Math.max(0, Math.min(xp, masteryNeed(s[id].level) - 1))
  }
  return s
}
