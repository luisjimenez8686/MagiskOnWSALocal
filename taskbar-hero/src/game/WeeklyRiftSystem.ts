import { t } from '../i18n'
import type { EnemyMods } from './entities/Enemy'
import { ELITE_AFFIXES } from './entities/EliteAffixes'
import type { BiomeId } from './world/BiomeSystem'
import { PLAYABLE_REGIONS, REGIONS, type PlayableRegionId } from './world/RegionRegistry'
import { asObj, int, str } from './ExpansionState'

/**
 * Fisuras del Vacío: cada lunes (semana ISO) un Jefe de Región desbloqueada vuelve mutado con 2
 * afijos de Élite combinados. Recompensa una vez por semana; guarda el mejor tiempo.
 * Lógica pura (sin DOM). Antirretroceso como la Crisis del Día: una semana anterior nunca reemplaza a la actual.
 */
export const RIFT = {
  /** Multiplicadores base del jefe mutado (además de sus 2 afijos). */
  hpMult: 1.8,
  damageMult: 1.2,
  /** Emblemas de Valor de la recompensa semanal. */
  emblems: 12,
  /** Grado mínimo de la runa garantizada (1 = Mayor). */
  runeMinGrade: 1 as const,
  /** Piedras de Reino de la recompensa. */
  stone: 1,
} as const

export interface RiftState {
  /** Semana ISO vigente (`2026-W50`); '' = nunca. */
  week: string
  region: PlayableRegionId | null
  affixes: BiomeId[]
  /** Semana cuya recompensa ya se cobró. */
  claimedWeek: string
  /** Mejor tiempo de esta semana y de siempre (segundos, 0 = sin marca). */
  weekBest: number
  bestTime: number
  kills: number
}

export function newRiftState(): RiftState {
  return { week: '', region: null, affixes: [], claimedWeek: '', weekBest: 0, bestTime: 0, kills: 0 }
}

/** Semana ISO 8601 en hora local: lunes a domingo, `AAAA-Www` (comparable como texto). */
export function isoWeekKey(ms: number): string {
  const d = new Date(ms)
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
  const day = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - day)
  const year = date.getUTCFullYear()
  const week = Math.ceil(((date.getTime() - Date.UTC(year, 0, 1)) / 86_400_000 + 1) / 7)
  return `${year}-W${String(week).padStart(2, '0')}`
}

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

const AFFIX_BIOMES: readonly BiomeId[] = ['forest', 'catacombs', 'volcano', 'tundra', 'coast', 'astral']

/** Rota la Fisura si empezó una semana nueva. Devuelve true si cambió. */
export function ensureRiftWeek(s: RiftState, week: string, unlocked: readonly PlayableRegionId[]): boolean {
  if (s.week !== '' && week <= s.week && s.region !== null) return false
  const pool = unlocked.length > 0 ? unlocked : (['forest'] as const)
  const h = hash(`rift:${week}`)
  s.week = week
  s.region = pool[h % pool.length] ?? 'forest'
  const a = h % AFFIX_BIOMES.length
  const b = (a + 1 + ((h >>> 8) % (AFFIX_BIOMES.length - 1))) % AFFIX_BIOMES.length
  s.affixes = [AFFIX_BIOMES[a] ?? 'forest', AFFIX_BIOMES[b] ?? 'volcano']
  s.weekBest = 0
  return true
}

export function riftClaimed(s: RiftState): boolean {
  return s.week !== '' && s.claimedWeek === s.week
}

/** Modificadores del jefe mutado: base de la Fisura + los dos afijos combinados. */
export function riftMods(s: RiftState): EnemyMods {
  const m: EnemyMods = { hpMult: RIFT.hpMult, attackSpeedMult: 1, regenRatio: 0, shieldRatio: 0, damageMult: RIFT.damageMult, critChance: 0 }
  for (const biome of s.affixes) {
    const a = ELITE_AFFIXES[biome].mods
    m.hpMult *= a.hpMult ?? 1
    m.attackSpeedMult *= a.attackSpeedMult ?? 1
    m.regenRatio = Math.max(m.regenRatio, a.regenRatio ?? 0)
    m.shieldRatio += a.shieldRatio ?? 0
    m.damageMult *= a.damageMult ?? 1
    m.critChance += a.critChance ?? 0
  }
  return m
}

/** Registra una victoria; devuelve si es récord (semanal o absoluto) y si da recompensa. */
export function recordRiftKill(s: RiftState, seconds: number): { reward: boolean; record: boolean } {
  const secs = Math.max(1, Math.round(seconds))
  const record = s.bestTime === 0 || secs < s.bestTime
  if (record) s.bestTime = secs
  if (s.weekBest === 0 || secs < s.weekBest) s.weekBest = secs
  s.kills++
  const reward = !riftClaimed(s)
  if (reward) s.claimedWeek = s.week
  return { reward, record }
}

export function riftAffixNames(s: RiftState): string {
  return s.affixes.map((b) => ELITE_AFFIXES[b].name).join(' + ')
}

export function riftRegionName(s: RiftState): string {
  return s.region ? REGIONS[s.region].name : ''
}

export function formatRiftTime(secs: number): string {
  if (secs <= 0) return t('rift.noTime')
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`
}

const WEEK_RE = /^\d{4}-W\d{2}$/

export function parseRift(v: unknown): RiftState {
  const o = asObj(v)
  const region = str(o['region'])
  const affixes = Array.isArray(o['affixes']) ? o['affixes'].filter((b): b is BiomeId => typeof b === 'string' && (AFFIX_BIOMES as readonly string[]).includes(b)).slice(0, 2) : []
  const week = str(o['week'])
  const claimed = str(o['claimedWeek'])
  return {
    week: WEEK_RE.test(week) ? week : '',
    region: (PLAYABLE_REGIONS as readonly string[]).includes(region) ? (region as PlayableRegionId) : null,
    affixes,
    claimedWeek: WEEK_RE.test(claimed) ? claimed : '',
    weekBest: int(o['weekBest'], 0),
    bestTime: int(o['bestTime'], 0),
    kills: int(o['kills'], 0),
  }
}
