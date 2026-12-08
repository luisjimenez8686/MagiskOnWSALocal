import { t } from '../i18n'
import { asObj } from './ExpansionState'

/**
 * Votos del Reino (Ascensión): hasta 3 retos opcionales que se eligen para la siguiente partida y
 * duran hasta la próxima Ascensión. Al Ascender con Votos activos se cobran sus Fragmentos extra y
 * se gana su insignia (se dibuja junto al Rango del héroe). Lógica pura.
 */
export type VowId = 'iron' | 'purist' | 'haste'
export const VOW_IDS: readonly VowId[] = ['iron', 'purist', 'haste']

export const VOWS = {
  iron: { enemyHpMult: 1.25, enemyDamageMult: 1.25, soulsPct: 0.4, color: '#94a3b8' },
  purist: { soulsPct: 0.3, rarityPct: 0.15, color: '#fde68a' },
  haste: { wavePause: 1.0, waveHealRatio: 0.2, masteryXpPct: 0.25, soulsPct: 0.25, color: '#f472b6' },
} as const

export interface VowState {
  /** Votos de la partida en curso. */
  active: VowId[]
  /** Votos elegidos para la siguiente partida (se activan al Ascender). */
  pending: VowId[]
  /** Insignias ganadas (un Voto cumplido al menos una vez). */
  badges: VowId[]
}

export function newVowState(): VowState {
  return { active: [], pending: [], badges: [] }
}

export function vowActive(s: VowState, id: VowId): boolean {
  return s.active.includes(id)
}

export function togglePendingVow(s: VowState, id: VowId): void {
  const i = s.pending.indexOf(id)
  if (i >= 0) s.pending.splice(i, 1)
  else s.pending.push(id)
}

/** Multiplicador de Fragmentos de Alma por los Votos activos (aditivo). */
export function vowSoulsMult(s: VowState): number {
  let pct = 0
  for (const id of s.active) pct += VOWS[id].soulsPct
  return 1 + pct
}

/** Al Ascender: insignias por los Votos cumplidos y los pendientes pasan a activos. */
export function applyVowsOnAscend(s: VowState): VowId[] {
  const done = s.active.slice()
  for (const id of done) if (!s.badges.includes(id)) s.badges.push(id)
  s.active = s.pending.slice()
  return done
}

export function vowName(id: VowId): string {
  return t(`vow.${id}.name`)
}

export function vowDesc(id: VowId): string {
  return t(`vow.${id}.desc`)
}

function parseIds(v: unknown): VowId[] {
  if (!Array.isArray(v)) return []
  const out: VowId[] = []
  for (const x of v) if (typeof x === 'string' && (VOW_IDS as readonly string[]).includes(x) && !out.includes(x as VowId)) out.push(x as VowId)
  return out
}

export function parseVows(v: unknown): VowState {
  const o = asObj(v)
  return { active: parseIds(o['active']), pending: parseIds(o['pending']), badges: parseIds(o['badges']) }
}
