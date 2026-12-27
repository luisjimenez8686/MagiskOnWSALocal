import { ATLAS } from '../config'
import { demoBiomeAllowed } from '../demo'
import { BIOME_IDS, type BiomeId } from './biomes'

/** (L2·50) Rutas de navegación de la carta, en orden de exploración: dos islas son vecinas si las une una de ellas. */
export const SEA_ROUTES: ReadonlyArray<readonly [BiomeId, BiomeId]> = [
  ['fern_valley', 'amber_canyon'], ['fern_valley', 'coral_lagoon'], ['fern_valley', 'tar_marsh'], ['fern_valley', 'primordial_canopy'],
  ['amber_canyon', 'geothermal_rift'], ['amber_canyon', 'ash_peaks'], ['geothermal_rift', 'frost_plateau'], ['frost_plateau', 'ash_peaks'],
  ['frost_plateau', 'mirror_salt'], ['primordial_canopy', 'ash_peaks'], ['primordial_canopy', 'magnolia_vale'], ['ash_peaks', 'permian_basin'],
  ['permian_basin', 'mirror_salt'], ['coral_lagoon', 'tar_marsh'], ['tar_marsh', 'magnolia_vale'], ['magnolia_vale', 'ochre_dunes'],
  ['ochre_dunes', 'permian_basin'], ['primordial_canopy', 'ochre_dunes'],
  ['coral_lagoon', 'twilight_deep'], ['twilight_deep', 'golden_grove'], ['tar_marsh', 'golden_grove'], ['golden_grove', 'magnolia_vale'],
]

const NEIGHBOURS: ReadonlyMap<BiomeId, readonly BiomeId[]> = new Map(BIOME_IDS.map((b) => [
  b, SEA_ROUTES.flatMap(([p, q]) => (p === b ? [q] : q === b ? [p] : [])).filter(demoBiomeAllowed),
]))

/** Islas a las que se llega en una sola travesía. */
export function neighbours(b: BiomeId): readonly BiomeId[] {
  return NEIGHBOURS.get(b) ?? []
}

type Camps = Readonly<Record<BiomeId, number>>

/** (L5·29) ¿Hay línea de suministro por esta ruta? La abren dos campamentos base al nivel máximo, uno en cada punta. */
export function supplyOpen(camps: Camps, route: number): boolean {
  const r = SEA_ROUTES[route]
  return r !== undefined && linked(camps, r[0], r[1])
}

function linked(camps: Camps, a: BiomeId, b: BiomeId): boolean {
  return camps[a] >= ATLAS.supply.camp && camps[b] >= ATLAS.supply.camp && demoBiomeAllowed(a) && demoBiomeAllowed(b)
}

/** Líneas de suministro que llegan a una isla. */
export function supplyLines(camps: Camps, b: BiomeId): number {
  let n = 0
  for (const x of neighbours(b)) if (linked(camps, b, x)) n++
  return n
}

/** Lo que rinden de más la madera, la piedra y las raciones de esa isla (0,05 = +5 %). */
export function supplyBonus(camps: Camps, b: BiomeId): number {
  return Math.min(ATLAS.supply.max, supplyLines(camps, b) * ATLAS.supply.bonus)
}
