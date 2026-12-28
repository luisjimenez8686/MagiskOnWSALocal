import type { VocalFamily } from '../events/FxEvents'
import { vocalFamily, type SpeciesId } from '../speciesCatalog'

/** Familias por lo lejos que llega su voz. Los peces no llaman a nadie. */
const CARRY: readonly VocalFamily[] = ['sauropod', 'hadrosaur', 'theropod', 'marine', 'ceratopsian', 'pterosaur', 'thyreophoran', 'crocodilian', 'synapsid', 'raptor', 'glider']
/** Cuántas familias distintas se oyen en un mismo sitio: más sería un corral. */
export const FAR_FAMILIES = 3

/** (L5·81) Quiénes se oyen a lo lejos en un sitio donde viven estas especies: las voces que más llegan, como mucho tres. */
export function farVoices(ids: Iterable<SpeciesId>): VocalFamily[] {
  const here = new Set<VocalFamily>()
  for (const id of ids) here.add(vocalFamily(id))
  return CARRY.filter((f) => here.has(f)).slice(0, FAR_FAMILIES)
}
