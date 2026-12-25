import type { PlayableBiomeId } from '../../../game/world/biomes'
import type { Layer } from '../scapeKit'
import { CANOPY_SCAPE } from './canopy'
import { CANYON_SCAPE } from './canyon'
import { DUNES_SCAPE } from './dunes'
import { FROST_SCAPE } from './frost'
import { LAGOON_SCAPE } from './lagoon'
import { MAGNOLIA_SCAPE } from './magnolia'
import { MARSH_SCAPE } from './marsh'
import { PEAKS_SCAPE } from './peaks'
import { PERMIAN_SCAPE } from './permian'
import { RIFT_SCAPE } from './rift'
import { SALT_SCAPE } from './salt'
import { VALLEY_SCAPE } from './valley'

/** Los planos del paisaje de cada isla. */
export const SCAPES: Readonly<Record<PlayableBiomeId, readonly Layer[]>> = {
  fern_valley: VALLEY_SCAPE,
  amber_canyon: CANYON_SCAPE,
  tar_marsh: MARSH_SCAPE,
  frost_plateau: FROST_SCAPE,
  coral_lagoon: LAGOON_SCAPE,
  ash_peaks: PEAKS_SCAPE,
  geothermal_rift: RIFT_SCAPE,
  ochre_dunes: DUNES_SCAPE,
  primordial_canopy: CANOPY_SCAPE,
  magnolia_vale: MAGNOLIA_SCAPE,
  permian_basin: PERMIAN_SCAPE,
  mirror_salt: SALT_SCAPE,
}
