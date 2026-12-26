import type { Recipe } from '../biomeKit'
import type { Place } from '../ProceduralBackgrounds'
import { ARCHIPELAGO } from './archipelago'
import { CANOPY } from './canopy'
import { CANYON } from './canyon'
import { DEEP } from './deep'
import { DUNES } from './dunes'
import { FROST } from './frost'
import { GOLDEN } from './golden'
import { LAGOON } from './lagoon'
import { MAGNOLIA } from './magnolia'
import { MARSH } from './marsh'
import { PARK } from './park'
import { PEAKS } from './peaks'
import { PERMIAN } from './permian'
import { RIFT } from './rift'
import { SALT_FLAT } from './salt'
import { VALLEY } from './valley'

/** Receta de cada lugar. */
export const RECIPES: Readonly<Record<Place, Recipe>> = {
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
  mirror_salt: SALT_FLAT,
  golden_grove: GOLDEN,
  twilight_deep: DEEP,
  park: PARK,
  archipelago: ARCHIPELAGO,
}
