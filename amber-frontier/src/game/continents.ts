import { CONTINENT } from './config'
import { PALEO_FACTS } from './paleoFacts'
import { SPECIES_IDS, type SpeciesId } from './speciesCatalog'
import { CONTINENT_IDS, continentOf, type ContinentId } from './worldMap'

/**
 * (L5·56) Medallas por Continente: qué parte de las especies halladas en cada continente se conoce ya. Una especie con yacimientos en
 * varios cuenta en todos ellos. Lógica pura.
 */
export const CONTINENT_SPECIES: Readonly<Record<ContinentId, readonly SpeciesId[]>> = (() => {
  const out: Record<ContinentId, SpeciesId[]> = { america: [], europe: [], asia: [], africa: [], oceania: [] }
  for (const id of SPECIES_IDS) for (const c of new Set(PALEO_FACTS[id].at.map(continentOf))) if (c) out[c].push(id)
  return out
})()

export interface ContinentView {
  seen: number
  total: number
  /** Escalones alcanzados: 0 (ninguno) a 3 (oro). */
  rank: number
}

/** Especies que hay que haber visto para cada escalón. */
export const continentNeed = (total: number, rank: number): number => Math.max(1, Math.ceil(total * (CONTINENT.steps[rank - 1] ?? 1)))

export function continentView(c: ContinentId, seen: (id: SpeciesId) => boolean, allowed: (id: SpeciesId) => boolean): ContinentView {
  const list = CONTINENT_SPECIES[c].filter(allowed)
  const n = list.filter(seen).length
  let rank = 0
  if (list.length > 0) while (rank < CONTINENT.steps.length && n >= continentNeed(list.length, rank + 1)) rank++
  return { seen: n, total: list.length, rank }
}

/** Medallas que faltan por dar entre lo cobrado y lo alcanzado. */
export function continentMedals(paid: number, rank: number): number {
  let n = 0
  for (let k = paid; k < rank; k++) n += CONTINENT.medals[k] ?? 0
  return n
}

export const parsePaid = (v: unknown): number[] =>
  CONTINENT_IDS.map((_, i) => {
    const x: unknown = Array.isArray(v) ? v[i] : 0
    return typeof x === 'number' && Number.isInteger(x) && x > 0 ? Math.min(CONTINENT.steps.length, x) : 0
  })
