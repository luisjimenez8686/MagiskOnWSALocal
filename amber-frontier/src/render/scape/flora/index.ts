import type { PlayableBiomeId } from '../../../game/world/biomes'
import type { PlaneId, Tier } from '../scapeKit'
import { CANYON, DUNES, PEAKS, PERMIAN, SALT } from './dry'
import { CANOPY, MAGNOLIA, MARSH, VALLEY } from './green'
import { DEEP, GOLDEN } from './late'
import { FROST, LAGOON, RIFT } from './strange'

/**
 * La flora de cada isla: hileras que se suman a las de su paisaje. Van siempre detrás de las que ya había en cada plano, y como
 * cada hilera se planta con su propio sorteo, en un mundo ya empezado no se mueve ni un árbol: solo crece más bosque.
 */
export type Flora = Readonly<Partial<Record<PlaneId, readonly Tier[]>>>

export const FLORA: Readonly<Record<PlayableBiomeId, Flora>> = {
  fern_valley: VALLEY,
  amber_canyon: CANYON,
  tar_marsh: MARSH,
  frost_plateau: FROST,
  coral_lagoon: LAGOON,
  ash_peaks: PEAKS,
  geothermal_rift: RIFT,
  ochre_dunes: DUNES,
  primordial_canopy: CANOPY,
  magnolia_vale: MAGNOLIA,
  permian_basin: PERMIAN,
  mirror_salt: SALT,
  golden_grove: GOLDEN,
  twilight_deep: DEEP,
}
