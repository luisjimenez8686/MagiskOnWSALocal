import { MINE, PX_PER_METRE } from '../config'
import { SPECIES } from '../speciesCatalog'
import type { PlayableBiomeId } from './biomes'
import { Island } from './Island'
import { AMBER_VEIN, MineField, newMineIsle } from './Mine'
import { newSkyIsle, SkyField } from './Sky'

/**
 * (L5·94) Seis mundos elegidos entre los primeros miles de semillas porque cada uno destaca en algo que se puede contar. Lo
 * que se dice de ellos se cuenta en el terreno al enseñarlos, y `test:sim` comprueba que siguen destacando: un cambio en el
 * generador que los moviera cambiaría también las partidas empezadas.
 */
export const CURATED_IDS = ['giants', 'ring', 'bones', 'polar', 'nests', 'abyss'] as const
export type CuratedId = (typeof CURATED_IDS)[number]

export interface CuratedSeed {
  readonly seed: number
  /** La isla que enseña lo suyo. */
  readonly biome: PlayableBiomeId
}
export const CURATED: Readonly<Record<CuratedId, CuratedSeed>> = {
  giants: { seed: 3875, biome: 'fern_valley' },
  ring: { seed: 7582, biome: 'amber_canyon' },
  bones: { seed: 4713, biome: 'ochre_dunes' },
  polar: { seed: 3612, biome: 'frost_plateau' },
  nests: { seed: 1497, biome: 'primordial_canopy' },
  abyss: { seed: 2256, biome: 'twilight_deep' },
}

export function curatedOf(seed: number): CuratedId | null {
  return CURATED_IDS.find((id) => CURATED[id].seed === seed) ?? null
}

const isle = (biome: PlayableBiomeId, seed: number): Island => new Island(biome, seed)
const mine = (biome: PlayableBiomeId, seed: number): MineField => new MineField(biome, newMineIsle(isle(biome, seed).seed))
const lakes = (f: MineField): number => f.caves.filter((c) => c.kind === 'lake').length + f.depths.lakes.length

/** Las dos cifras de lo que hace especial a un mundo así (de cualquier semilla: es como se comparan). Tarda unos milisegundos. */
export function curatedFacts(id: CuratedId, seed: number = CURATED[id].seed): readonly [number, number] {
  const { biome } = CURATED[id]
  switch (id) {
    case 'giants': {
      // Manadas de animales grandes y cuántas especies distintas.
      const big = isle(biome, seed).herds.filter((h) => SPECIES[h.species].size === 'large' || SPECIES[h.species].size === 'huge')
      return [big.length, new Set(big.map((h) => h.species)).size]
    }
    case 'ring': {
      // Vetas que asoman en la isla y ámbar de su mina.
      let n = 0
      for (const w of mine(biome, seed).what) if (w === AMBER_VEIN) n++
      return [isle(biome, seed).forks.length, n]
    }
    case 'bones': {
      // Esqueletos de la mina y metros del pozo al más alejado.
      const { bones } = mine(biome, seed)
      const far = Math.max(...bones.map((b) => Math.min(Math.abs(b.c), Math.abs(b.c + MINE.bones.w - 1))))
      return [bones.length, Math.ceil((far * MINE.tile) / PX_PER_METRE)]
    }
    case 'polar': {
      // Cimas sobre las nubes y las que tienen manantial.
      const peaks = new SkyField(biome, newSkyIsle(isle(biome, seed).seed)).rows.flatMap((r) => r.peaks)
      return [peaks.length, peaks.filter((p) => p.kind === 'spring').length]
    }
    case 'nests': {
      // Nidos en las cimas y en las cornisas.
      const f = new SkyField(biome, newSkyIsle(isle(biome, seed).seed))
      return [f.rows.flatMap((r) => r.peaks).filter((p) => p.kind === 'nest').length, f.heights.thermals.length]
    }
    case 'abyss':
      // Lagos subterráneos de los dos mares.
      return [lakes(mine(biome, seed)), lakes(mine('coral_lagoon', seed))]
  }
}
