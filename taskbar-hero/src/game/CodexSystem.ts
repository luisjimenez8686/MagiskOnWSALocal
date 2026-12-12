import type { TranslationKey } from '../i18n'
import { asObj } from './ExpansionState'
import { BOOK_ONE_REGIONS, type PlayableRegionId } from './world/RegionRegistry'
import type { Rng } from './types'

/**
 * Códice de Fray Ondo: 6 fichas guía (siempre visibles) y 12 Páginas Perdidas, 2 por región clásica.
 * Las páginas caen raramente de Élites y Jefes, nunca se repiten, persisten al Ascender y revelan lore.
 * Con las 2 páginas de una región: +5 % de XP permanente en esa región. Lógica pura.
 */
export const CODEX = {
  eliteChance: 0.03,
  bossChance: 0.12,
  regionXpPct: 0.05,
} as const

export type CodexGuideId = 'shields' | 'caps' | 'reactions' | 'runes' | 'fairplay' | 'ascension'
export const CODEX_GUIDES: readonly CodexGuideId[] = ['shields', 'caps', 'reactions', 'runes', 'fairplay', 'ascension']

/** Regiones que esconden Páginas Perdidas (las 6 regiones del Libro Primero). */
export const CODEX_REGIONS: readonly PlayableRegionId[] = BOOK_ONE_REGIONS

export interface CodexPage {
  id: string
  region: PlayableRegionId
  index: 1 | 2
}

export const CODEX_PAGES: readonly CodexPage[] = CODEX_REGIONS.flatMap((region) => [
  { id: `${region}.1`, region, index: 1 as const },
  { id: `${region}.2`, region, index: 2 as const },
])

const PAGE_IDS = new Set(CODEX_PAGES.map((p) => p.id))

export interface CodexState {
  pages: string[]
}

export function newCodexState(): CodexState {
  return { pages: [] }
}

export function parseCodex(v: unknown): CodexState {
  const raw = asObj(v)['pages']
  const pages: string[] = []
  if (Array.isArray(raw)) for (const x of raw) if (typeof x === 'string' && PAGE_IDS.has(x) && !pages.includes(x)) pages.push(x)
  return { pages }
}

export function guideTitleKey(id: CodexGuideId): TranslationKey {
  return `codex.guide.${id}.title` as TranslationKey
}
export function guideTextKey(id: CodexGuideId): TranslationKey {
  return `codex.guide.${id}.text` as TranslationKey
}
export function pageTitleKey(p: CodexPage): TranslationKey {
  return `codex.page.${p.id}.title` as TranslationKey
}
export function pageTextKey(p: CodexPage): TranslationKey {
  return `codex.page.${p.id}.text` as TranslationKey
}

/** Tirada de página tras una baja de Élite/Jefe en `region`. Devuelve la página nueva o null. */
export function rollCodexPage(c: CodexState, region: PlayableRegionId, kind: 'elite' | 'boss', rng: Rng): CodexPage | null {
  const missing = CODEX_PAGES.filter((p) => p.region === region && !c.pages.includes(p.id))
  if (missing.length === 0) return null
  if (rng() >= (kind === 'boss' ? CODEX.bossChance : CODEX.eliteChance)) return null
  const page = missing[0]
  if (!page) return null
  c.pages.push(page.id)
  return page
}

export function regionComplete(c: CodexState, region: PlayableRegionId): boolean {
  return CODEX_PAGES.every((p) => p.region !== region || c.pages.includes(p.id))
}

/** +5 % de XP en la región si sus 2 páginas están en el Códice. */
export function codexXpPct(c: CodexState, region: PlayableRegionId): number {
  return CODEX_REGIONS.includes(region) && regionComplete(c, region) ? CODEX.regionXpPct : 0
}
