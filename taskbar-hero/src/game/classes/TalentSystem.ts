import { CLASS_IDS, type ClassId } from './ClassRegistry'

/**
 * Talentos de clase: 4 por clase, 10 rangos cada uno, pagados con Emblemas de Valor (los
 * sueltan las Élites y los Jefes). Son la vía para superar niveles que las Mejoras de oro ya no
 * alcanzan. Persisten entre Ascensiones. Lógica pura (sin DOM).
 */

export type TalentEffect = 'hpPct' | 'atkPct' | 'aspdPct' | 'critDmg' | 'defense' | 'eliteDmg' | 'burnPct' | 'lifesteal'

export interface TalentDef {
  id: string
  name: string
  icon: string
  effect: TalentEffect
  /** Valor por rango (fracción: 0.06 = +6%). */
  perRank: number
}

/** Rangos 1–10: aprendiz. 11–20: maestría (más caros). */
export const TALENT_MAX_RANK = 20
export const TALENT_MASTERY_FROM = 10

/** Texto del efecto con `ranks` rangos. */
export function describeTalent(def: TalentDef, ranks: number): string {
  const v = Math.round(def.perRank * ranks * 1000) / 10
  switch (def.effect) {
    case 'hpPct':
      return `+${v}% vida máx.`
    case 'atkPct':
      return `+${v}% ataque`
    case 'aspdPct':
      return `+${v}% vel. de ataque`
    case 'critDmg':
      return `+${v}% daño crítico`
    case 'defense':
      return `-${v}% daño recibido`
    case 'eliteDmg':
      return `+${v}% daño a Élites y Jefes`
    case 'burnPct':
      return `+${v}% daño de quemadura`
    case 'lifesteal':
      return `+${v}% robo de vida`
  }
}

export const CLASS_TALENTS: Readonly<Record<ClassId, readonly TalentDef[]>> = {
  warrior: [
    { id: 'faith', name: 'Fe Inquebrantable', icon: '💛', effect: 'hpPct', perRank: 0.06 },
    { id: 'justice', name: 'Brazo Justiciero', icon: '🗡️', effect: 'atkPct', perRank: 0.06 },
    { id: 'aegis', name: 'Égida Bendita', icon: '🛡️', effect: 'defense', perRank: 0.02 },
    { id: 'judgement', name: 'Juicio Divino', icon: '⚖️', effect: 'eliteDmg', perRank: 0.08 },
  ],
  archer: [
    { id: 'hawkeye', name: 'Ojo de Halcón', icon: '🦅', effect: 'critDmg', perRank: 0.1 },
    { id: 'quickshot', name: 'Tiro Veloz', icon: '🏹', effect: 'aspdPct', perRank: 0.04 },
    { id: 'deadly', name: 'Puntería Letal', icon: '🎯', effect: 'atkPct', perRank: 0.06 },
    { id: 'hunter', name: 'Cazador de Élites', icon: '🐺', effect: 'eliteDmg', perRank: 0.08 },
  ],
  mage: [
    { id: 'arcane', name: 'Poder Arcano', icon: '🔮', effect: 'atkPct', perRank: 0.06 },
    { id: 'combustion', name: 'Combustión', icon: '🔥', effect: 'burnPct', perRank: 0.15 },
    { id: 'barrier', name: 'Barrera Arcana', icon: '💠', effect: 'hpPct', perRank: 0.07 },
    { id: 'siphon', name: 'Sifón de Maná', icon: '🩸', effect: 'lifesteal', perRank: 0.006 },
  ],
}

export interface TalentState {
  /** Emblemas de Valor disponibles. */
  emblems: number
  /** Emblemas ganados en total (estadística). */
  lifetimeEmblems: number
  /** Élites derrotadas en total (estadística y logros). */
  elitesKilled: number
  /** Rangos por clase y talento. */
  ranks: Record<ClassId, Record<string, number>>
}

export function newTalentState(): TalentState {
  return { emblems: 0, lifetimeEmblems: 0, elitesKilled: 0, ranks: { warrior: {}, archer: {}, mage: {} } }
}

/** Coste del siguiente rango: 2, 4 ... 20 Emblemas; la maestría (11–20) suma 4 por rango. */
export function talentCost(rank: number): number {
  return 2 * (rank + 1) + Math.max(0, rank - TALENT_MASTERY_FROM + 1) * 4
}

export function talentRank(state: TalentState, classId: ClassId, id: string): number {
  return state.ranks[classId][id] ?? 0
}

export type TalentBuyResult = { ok: true; cost: number } | { ok: false; reason: 'emblems' | 'maxed' | 'unknown' }

export function tryBuyTalent(state: TalentState, classId: ClassId, id: string): TalentBuyResult {
  if (!CLASS_TALENTS[classId].some((t) => t.id === id)) return { ok: false, reason: 'unknown' }
  const rank = talentRank(state, classId, id)
  if (rank >= TALENT_MAX_RANK) return { ok: false, reason: 'maxed' }
  const cost = talentCost(rank)
  if (state.emblems < cost) return { ok: false, reason: 'emblems' }
  state.emblems -= cost
  state.ranks[classId][id] = rank + 1
  return { ok: true, cost }
}

export type TalentBonuses = Record<TalentEffect, number>

export function talentBonuses(state: TalentState, classId: ClassId): TalentBonuses {
  const b: TalentBonuses = { hpPct: 0, atkPct: 0, aspdPct: 0, critDmg: 0, defense: 0, eliteDmg: 0, burnPct: 0, lifesteal: 0 }
  for (const t of CLASS_TALENTS[classId]) b[t.effect] += t.perRank * talentRank(state, classId, t.id)
  return b
}

/** Rangos totales de la clase (definen el Rango del héroe). */
export function totalRanks(state: TalentState, classId: ClassId): number {
  return CLASS_TALENTS[classId].reduce((sum, t) => sum + talentRank(state, classId, t.id), 0)
}

export interface HeroRank {
  /** 0..5 (insignias doradas sobre el héroe). */
  tier: number
  title: string
  /** Rangos de talento comprados en esta clase. */
  total: number
  /** Rangos de talento para el siguiente título (null en el máximo). */
  next: number | null
  /** Siguiente título (null en el máximo). */
  nextTitle: string | null
}

const RANKS: ReadonlyArray<{ at: number; title: string }> = [
  { at: 0, title: 'Recluta' },
  { at: 6, title: 'Escudero' },
  { at: 15, title: 'Caballero' },
  { at: 30, title: 'Campeón' },
  { at: 48, title: 'Héroe del Reino' },
  { at: 70, title: 'Leyenda' },
]

export function heroRank(state: TalentState, classId: ClassId): HeroRank {
  const total = totalRanks(state, classId)
  let tier = 0
  for (let i = 0; i < RANKS.length; i++) if (total >= (RANKS[i]?.at ?? Infinity)) tier = i
  return { tier, title: RANKS[tier]?.title ?? 'Recluta', total, next: RANKS[tier + 1]?.at ?? null, nextTitle: RANKS[tier + 1]?.title ?? null }
}

/** Emblemas de una Élite: 1, +1 cada 4 niveles de expedición. */
export function eliteEmblems(tier: number): number {
  return 1 + Math.floor((Math.max(1, tier) - 1) / 4)
}

/** Emblemas del Jefe de la Región: 3 + nivel/2, el doble la primera vez. */
export function bossEmblems(tier: number, firstClear: boolean): number {
  const base = 3 + Math.floor(Math.max(1, tier) / 2)
  return firstClear ? base * 2 : base
}

export function parseTalents(raw: unknown): TalentState {
  const s = newTalentState()
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return s
  const o = raw as Record<string, unknown>
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0)
  s.emblems = num(o['emblems'])
  s.lifetimeEmblems = Math.max(s.emblems, num(o['lifetimeEmblems']))
  s.elitesKilled = num(o['elitesKilled'])
  const ranks = o['ranks']
  if (typeof ranks === 'object' && ranks !== null) {
    for (const cls of CLASS_IDS) {
      const r = (ranks as Record<string, unknown>)[cls]
      if (typeof r !== 'object' || r === null) continue
      for (const t of CLASS_TALENTS[cls]) {
        const v = num((r as Record<string, unknown>)[t.id])
        if (v > 0) s.ranks[cls][t.id] = Math.min(TALENT_MAX_RANK, v)
      }
    }
  }
  return s
}
