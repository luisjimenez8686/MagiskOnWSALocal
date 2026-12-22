import { livesIn, RARITIES, SPECIES, SPECIES_IDS, type SpeciesId } from './speciesCatalog'
import { BIOME_IDS } from './world/biomes'

/** (L3·46) Búsqueda y orden de especies en Parque, Laboratorio y Álbum. Lógica pura. */
export type SpeciesSort = 'rarity' | 'welfare' | 'defeats' | 'genome' | 'biome'
export const SPECIES_SORTS: readonly SpeciesSort[] = ['rarity', 'welfare', 'defeats', 'genome', 'biome']

/** Lo que cada pestaña sabe de una especie. */
export interface SpeciesFacts {
  /** null = sin recinto: siempre al final al ordenar por bienestar. */
  welfare(id: SpeciesId): number | null
  defeats(id: SpeciesId): number
  genome(id: SpeciesId): number
}

/** Sin mayúsculas ni tildes: «pteranodon» encuentra «Pteranodón». */
export function foldText(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export function matchesQuery(query: string, ...names: readonly string[]): boolean {
  const q = foldText(query)
  return q === '' || names.some((n) => foldText(n).includes(q))
}

const CATALOG_INDEX: ReadonlyMap<SpeciesId, number> = new Map(SPECIES_IDS.map((id, i) => [id, i]))
function biomeRank(id: SpeciesId): number {
  const i = BIOME_IDS.findIndex((b) => livesIn(SPECIES[id], b))
  return i < 0 ? BIOME_IDS.length : i
}

/**
 * Orden estable (los empates siguen el catálogo). Rareza: legendarias primero. Bienestar: el peor primero,
 * que es el que pide atención. Bajas y genoma: de más a menos. Bioma: el orden del mapa.
 */
export function sortSpecies(ids: readonly SpeciesId[], sort: SpeciesSort, f: SpeciesFacts): SpeciesId[] {
  const key = (id: SpeciesId): number => {
    switch (sort) {
      case 'rarity': return -RARITIES.indexOf(SPECIES[id].rarity)
      case 'welfare': return f.welfare(id) ?? Infinity
      case 'defeats': return -f.defeats(id)
      case 'genome': return -f.genome(id)
      case 'biome': return biomeRank(id)
    }
  }
  const keys = new Map(ids.map((id) => [id, key(id)]))
  return [...ids].sort((a, b) => {
    const ka = keys.get(a) ?? 0
    const kb = keys.get(b) ?? 0
    return ka === kb ? (CATALOG_INDEX.get(a) ?? 0) - (CATALOG_INDEX.get(b) ?? 0) : ka < kb ? -1 : 1
  })
}
