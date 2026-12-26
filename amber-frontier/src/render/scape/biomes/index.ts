import type { PlayableBiomeId } from '../../../game/world/biomes'
import { FLORA } from '../flora'
import type { Layer } from '../scapeKit'
import { CANOPY_SCAPE } from './canopy'
import { CANYON_SCAPE } from './canyon'
import { DEEP_SCAPE } from './deep'
import { DUNES_SCAPE } from './dunes'
import { FROST_SCAPE } from './frost'
import { GOLDEN_SCAPE } from './golden'
import { LAGOON_SCAPE } from './lagoon'
import { MAGNOLIA_SCAPE } from './magnolia'
import { MARSH_SCAPE } from './marsh'
import { PEAKS_SCAPE } from './peaks'
import { PERMIAN_SCAPE } from './permian'
import { RIFT_SCAPE } from './rift'
import { SALT_SCAPE } from './salt'
import { VALLEY_SCAPE } from './valley'

/** El terreno de cada isla y lo primero que se plantó en él. Las hileras no se tocan: los mundos empezados cuentan con ellas. */
export const LAND: Readonly<Record<PlayableBiomeId, readonly Layer[]>> = {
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
  golden_grove: GOLDEN_SCAPE,
  twilight_deep: DEEP_SCAPE,
}

const grown = (biome: PlayableBiomeId): readonly Layer[] => LAND[biome].map((l) => {
  const more = FLORA[biome][l.plane]
  return more ? { ...l, tiers: [...l.tiers, ...more] } : l
})

/** Los planos del paisaje de cada isla, con toda su flora. */
export const SCAPES: Readonly<Record<PlayableBiomeId, readonly Layer[]>> = {
  fern_valley: grown('fern_valley'),
  amber_canyon: grown('amber_canyon'),
  tar_marsh: grown('tar_marsh'),
  frost_plateau: grown('frost_plateau'),
  coral_lagoon: grown('coral_lagoon'),
  ash_peaks: grown('ash_peaks'),
  geothermal_rift: grown('geothermal_rift'),
  ochre_dunes: grown('ochre_dunes'),
  primordial_canopy: grown('primordial_canopy'),
  magnolia_vale: grown('magnolia_vale'),
  permian_basin: grown('permian_basin'),
  mirror_salt: grown('mirror_salt'),
  golden_grove: grown('golden_grove'),
  twilight_deep: grown('twilight_deep'),
}
