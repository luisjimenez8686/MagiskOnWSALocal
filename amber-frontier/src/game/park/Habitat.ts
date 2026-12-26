import { AMPHIBIOUS, SPECIES, type SpeciesId } from '../speciesCatalog'

/** (F3·29) Hábitats personalizables por recinto. */
export type HabitatId = 'forest' | 'plains' | 'swamp' | 'rocky' | 'snow' | 'water'
export const HABITAT_IDS: readonly HabitatId[] = ['forest', 'plains', 'swamp', 'rocky', 'snow', 'water']

const HABITAT_OF_BIOME = {
  fern_valley: 'forest', amber_canyon: 'plains', tar_marsh: 'swamp',
  frost_plateau: 'snow', ash_peaks: 'rocky', coral_lagoon: 'water', geothermal_rift: 'rocky',
  ochre_dunes: 'plains', primordial_canopy: 'forest', magnolia_vale: 'forest', permian_basin: 'rocky', mirror_salt: 'plains',
  golden_grove: 'forest', twilight_deep: 'water',
} as const satisfies Record<string, HabitatId>

/** Hábitat preferido: acuáticos en agua, voladores en roquedal y el resto según su bioma de origen. */
export function preferredHabitat(id: SpeciesId): HabitatId {
  const def = SPECIES[id]
  if (def.diet === 'swimmer') return 'water'
  if (def.diet === 'flyer') return 'rocky'
  // (L4·38) Los semiacuáticos quieren orilla y agua: marisma, sea cual sea su bioma.
  if (AMPHIBIOUS.has(id)) return 'swamp'
  return HABITAT_OF_BIOME[def.biome]
}

export function isHabitat(v: unknown): v is HabitatId {
  return typeof v === 'string' && (HABITAT_IDS as readonly string[]).includes(v)
}

/** (L4·61) Distritos temáticos. El de los voladores tiene nombre propio: viven en el Gran Aviario. */
export type DistrictId = HabitatId | 'sky'
export const DISTRICT_IDS: readonly DistrictId[] = [...HABITAT_IDS, 'sky']

export const districtId = (id: SpeciesId): DistrictId => (SPECIES[id].diet === 'flyer' ? 'sky' : preferredHabitat(id))
