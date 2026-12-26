import type { BiomeId } from '../game/world/biomes'
import type { IconId } from '../render/IconArt'

/** Icono de cada isla. */
export const BIOME_ICON: Readonly<Record<BiomeId, IconId>> = {
  fern_valley: 'biome_fern', amber_canyon: 'biome_canyon', tar_marsh: 'biome_marsh', frost_plateau: 'biome_boreal', coral_lagoon: 'biome_lagoon',
  ash_peaks: 'biome_caldera', geothermal_rift: 'biome_rift', ochre_dunes: 'biome_dunes', primordial_canopy: 'biome_canopy',
  magnolia_vale: 'biome_magnolia', permian_basin: 'biome_permian', mirror_salt: 'biome_salt',
  golden_grove: 'biome_golden', twilight_deep: 'biome_deep',
}
