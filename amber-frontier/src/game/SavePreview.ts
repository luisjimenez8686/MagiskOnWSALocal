import { SPECIES_IDS } from './speciesCatalog'
import type { ArchiveState } from './endgame/Endgame'
import type { LiveryState } from './progression/Livery'
import { parseSaveText, type LoadedGame } from './SaveSystem'

/**
 * (L3·47) Resumen de una partida para comparar antes de importarla. Lógica pura: trabaja sobre la partida
 * ya validada por `parseSaveText`, así que lo que se enseña es exactamente lo que se cargaría.
 */
export interface SavePreview {
  /** Versión del formato con la que se guardó. */
  version: number
  savedAt: number
  funds: number
  species: number
  parkLevel: number
  deepest: number
  focusHours: number
}

/** Versión declarada en el texto (la partida ya validada no la conserva); 0 si no se puede leer. */
export function saveVersionOf(text: string): number {
  try {
    const o = JSON.parse(text) as unknown
    if (typeof o !== 'object' || o === null) return 0
    const v = (o as Record<string, unknown>)['version']
    return typeof v === 'number' && Number.isFinite(v) ? v : 0
  } catch {
    return 0
  }
}

export function previewOf(g: LoadedGame, version: number): SavePreview {
  let species = 0
  for (const id of SPECIES_IDS) if (g.album.entries[id].seen) species++
  let deepest = 0
  for (const lvl of Object.values(g.expedition.level)) deepest = Math.max(deepest, lvl)
  return {
    version,
    savedAt: g.lastSavedTimestamp,
    funds: g.funds,
    species,
    parkLevel: g.park.level,
    deepest,
    focusHours: g.endgame.archive.focusSeconds / 3600,
  }
}

/** (L5·92) Lo que se enseña de cada ranura: el emblema, la semilla y las especies, y hasta dónde llega. */
export interface SlotCard extends SavePreview {
  livery: LiveryState
  archive: ArchiveState
  seed: number
}

/** null: ranura libre o una partida que esta versión no sabe leer. */
export function slotCard(text: string | null): SlotCard | null {
  const g = parseSaveText(text)
  if (g === null || text === null) return null
  return { ...previewOf(g, saveVersionOf(text)), livery: g.livery, archive: g.endgame.archive, seed: g.expedition.seed }
}

export type PreviewWarning = 'older' | 'lessProgress'

/** Avisos al sustituir `current` por `next`: es más antigua o tiene menos especies descubiertas. */
export function previewWarnings(current: SavePreview, next: SavePreview): PreviewWarning[] {
  const out: PreviewWarning[] = []
  if (next.savedAt < current.savedAt - 60_000) out.push('older')
  if (next.species < current.species || (next.species === current.species && next.parkLevel < current.parkLevel)) out.push('lessProgress')
  return out
}
