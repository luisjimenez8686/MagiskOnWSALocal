import { CAREER, MINE, PX_PER_METRE } from '../config'
import type { GameWorld } from '../GameWorld'
import { bondLevel } from '../park/Care'
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../speciesCatalog'
import { PLAYABLE_BIOMES, type PlayableBiomeId } from '../world/biomes'
import { mineLevel, skyLevel, skyMetres } from '../world/Levels'
import { floorY, type MineIsle } from '../world/Mine'
import type { SkyIsle } from '../world/Sky'

/** (L5·99) Resumen de Carrera: lo que cuenta la tarjeta, sacado de la partida. Lógica pura, sin guardar nada nuevo. */
export interface BelovedDino {
  readonly species: SpeciesId
  readonly rare: boolean
  /** Apodo, si lo tiene. */
  readonly nickname: string | null
  /** Vínculo (0–5). */
  readonly bond: number
  readonly favorite: boolean
}

/** El nivel más hondo (o más alto) al que se ha llegado, a cuántos metros y en qué isla; nivel 0 si aún no se ha ido. */
export interface LevelRecord<T> {
  readonly level: number
  readonly metres: number
  readonly biome: PlayableBiomeId | null
  readonly isle: T | null
}

export interface Career {
  readonly loved: readonly BelovedDino[]
  readonly species: number
  readonly speciesAll: number
  readonly wonders: number
  readonly wondersAll: number
  readonly focusSeconds: number
  readonly mine: LevelRecord<MineIsle>
  readonly sky: LevelRecord<SkyIsle>
}

/**
 * Los más queridos: manda la confianza ganada con los cuidados; el Favorito parte con ventaja y, a igualdad, el que más gusta al
 * público. Solo los que viven en el Parque.
 */
export function beloved(world: GameWorld, max: number = CAREER.loved): BelovedDino[] {
  const { favorite, enclosures } = world.park.state
  const love = (id: SpeciesId): number => (enclosures[id]?.trust ?? 0) * (id === favorite ? CAREER.favorite : 1) + (id === favorite ? 1 : 0)
  return SPECIES_IDS.filter((id) => (enclosures[id]?.count ?? 0) > 0)
    .sort((a, b) => love(b) - love(a) || SPECIES[b].appeal - SPECIES[a].appeal)
    .slice(0, max)
    .map((id) => ({
      species: id,
      rare: (enclosures[id]?.rare ?? 0) > 0,
      nickname: world.park.nickname(id),
      bond: bondLevel(enclosures[id]?.trust ?? 0),
      favorite: id === favorite,
    }))
}

export function careerOf(world: GameWorld): Career {
  let deep: LevelRecord<MineIsle> = { level: 0, metres: 0, biome: null, isle: null }
  let high: LevelRecord<SkyIsle> = { level: 0, metres: 0, biome: null, isle: null }
  for (const b of PLAYABLE_BIOMES) {
    const m = world.mine.islands[b]
    // Una mina agotada empieza otra veta desde arriba: ya se llegó al fondo.
    const g = m ? (m.cycle > 0 ? MINE.galleries : m.deep) : 0
    if (m && g > -deep.level) deep = { level: mineLevel(g - 1), metres: Math.round(floorY(g - 1) / PX_PER_METRE), biome: b, isle: g === m.deep ? m : { ...m, deep: g } }
    const s = world.sky.islands[b]
    if (s && s.high > high.level) high = { level: skyLevel(s.high - 1), metres: skyMetres(s.high - 1), biome: b, isle: s }
  }
  return {
    loved: beloved(world),
    species: world.album.seenCount,
    speciesAll: SPECIES_IDS.length,
    wonders: world.atlas.wonders(),
    wondersAll: PLAYABLE_BIOMES.length,
    // El archivo sobrevive a cada Nueva Reserva; la incubadora cuenta la de ahora.
    focusSeconds: Math.max(world.endgame.archive.focusSeconds, world.incubator.state.focusSeconds),
    mine: deep,
    sky: high,
  }
}
