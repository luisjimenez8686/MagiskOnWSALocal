import { APEX_BOSSES, DUO } from '../config'
import type { SpeciesId } from '../speciesCatalog'
import type { PlayableBiomeId } from '../world/biomes'
import { apexOf } from './Combat'

/** (L4·4) Eventos en plena oleada. */
export type WaveEventKind = 'stampede' | 'ambush' | 'guard' | 'meteors'
export const WAVE_EVENT_KINDS: readonly WaveEventKind[] = ['stampede', 'ambush', 'guard', 'meteors']

/** (L4·6) ¿El Jefe de este nivel es un Dúo de Caza? (10, 13, 16…). */
export function isDuoLevel(level: number): boolean {
  return level >= DUO.fromLevel && (level - DUO.fromLevel) % DUO.every === 0
}

/**
 * Pareja del Jefe Apex: alterna dos Alfa de la misma especie con el siguiente Jefe de la rotación del bioma.
 * Empieza por la pareja mixta (Nv. 10), sigue con la de la misma especie (Nv. 13), y así.
 */
export function duoPartner(biome: PlayableBiomeId, level: number): SpeciesId {
  const lead = apexOf(biome, level)
  if (Math.floor((level - DUO.fromLevel) / DUO.every) % 2 === 1) return lead
  const list: readonly SpeciesId[] = APEX_BOSSES[biome]
  return list[(list.indexOf(lead) + 1) % list.length] ?? lead
}
