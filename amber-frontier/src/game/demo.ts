import { APEX_BOSSES, DEMO } from './config'
import type { BiomeId, PlayableBiomeId } from './world/biomes'
import { livesIn, SPECIES, type SpeciesDef, type SpeciesId } from './speciesCatalog'

/**
 * (F6·50) Versión demo. La constante la fija Vite al compilar (`AF_DEMO=1 npm run build`); en
 * desarrollo y en la versión completa es false. La demo guarda en el mismo formato con
 * `demo: true`, así la versión completa carga esa partida tal cual (transferencia).
 */
declare const __AF_DEMO__: boolean | undefined
export const DEMO_MODE: boolean = typeof __AF_DEMO__ !== 'undefined' && __AF_DEMO__ === true

const DEMO_BIOMES: readonly string[] = DEMO.biomes
const DEMO_SPECIES: readonly string[] = DEMO.species

export function demoBiomeAllowed(biome: BiomeId): boolean {
  return !DEMO_MODE || DEMO_BIOMES.includes(biome)
}

export function demoSpeciesAllowed(id: SpeciesId): boolean {
  return !DEMO_MODE || DEMO_SPECIES.includes(id)
}

/** ¿Aparece la especie en la expedición de este bioma? (en la demo: solo las 8, en sus 2 biomas). */
export function appearsIn(s: SpeciesDef, biome: BiomeId): boolean {
  if (!DEMO_MODE) return livesIn(s, biome)
  if (!DEMO_SPECIES.includes(s.id) || !DEMO_BIOMES.includes(biome)) return false
  if (livesIn(s, biome)) return true
  const extra: Readonly<Partial<Record<string, readonly string[]>>> = DEMO.extra
  return extra[biome]?.includes(s.id) === true
}

/** Los ejemplares de los Hitos Apex de una isla, por orden de aparición. */
export function apexList(biome: PlayableBiomeId): readonly SpeciesId[] {
  const own: Readonly<Partial<Record<PlayableBiomeId, readonly SpeciesId[]>>> = DEMO.apex
  return (DEMO_MODE ? own[biome] : undefined) ?? APEX_BOSSES[biome]
}

/**
 * Quien ocupa en la demo el sitio de una especie que no está en ella: otra de la misma isla que viva igual. El mundo
 * de la semilla no cambia (en la versión completa, la misma partida enseña ahí a la de verdad).
 */
export function demoStandIn(id: SpeciesId, biome: BiomeId, turn = 0): SpeciesId {
  if (demoSpeciesAllowed(id)) return id
  const like = DEMO.species.filter((x) => SPECIES[x].diet === SPECIES[id].diet)
  const near = like.filter((x) => appearsIn(SPECIES[x], biome))
  const pool = near.length > 0 ? near : like
  return pool[turn % Math.max(1, pool.length)] ?? 'triceratops'
}
