import { t } from '../i18n'
import { EXPANSION, UNLOCK_BALANCE } from './config'
import { packOf, type BiomeId } from './world/biomes'

/**
 * Catálogo de 108 especies: dinosaurios y pterosaurios de Valle, Cañón, Marisma, Meseta y Picos; reptiles
 * marinos y peces de la Laguna de Coral; y (L4·31–34) la fauna nativa de Dunas de Ocre, Dosel Primordial y
 * Cuenca del Pérmico. Los ids son estables (se guardan en la partida): nunca renombrar, solo añadir al final, en el tramo de cada
 * ampliación (`EXPANSION`, L5·100): el sitio en la lista es su número en los códigos que se comparten.
 */
export const SPECIES_IDS = [
  'triceratops', 'velociraptor', 'brachiosaurus', 'stegosaurus', 'pteranodon', 'trex',
  // Valle de Helechos
  'parasaurolophus', 'compsognathus', 'gallimimus', 'iguanodon', 'protoceratops', 'dilophosaurus',
  'corythosaurus', 'deinonychus', 'troodon', 'dimorphodon', 'diplodocus', 'styracosaurus', 'spinosaurus',
  // Cañón de Ámbar
  'ankylosaurus', 'pachycephalosaurus', 'kentrosaurus', 'edmontosaurus', 'nodosaurus', 'oviraptor',
  'pachyrhinosaurus', 'chasmosaurus', 'allosaurus', 'carnotaurus', 'apatosaurus', 'utahraptor',
  'quetzalcoatlus', 'giganotosaurus',
  // Laguna de Coral (acuáticos)
  'ichthyosaurus', 'nothosaurus', 'archelon', 'plesiosaurus', 'dunkleosteus', 'elasmosaurus',
  'tylosaurus', 'liopleurodon', 'kronosaurus', 'mosasaurus',
  // Fase 2
  'baryonyx', 'therizinosaurus',
  // (L2·9) Marisma de Brea
  'ouranosaurus', 'maiasaura', 'psittacosaurus', 'irritator', 'lambeosaurus', 'tupandactylus', 'suchomimus', 'postosuchus', 'deinocheirus',
  // (L2·9) Meseta Helada
  'leaellynasaura', 'ugrunaaluk', 'ornithomimus', 'alaskacephale', 'edmontonia', 'cryolophosaurus', 'nanuqsaurus', 'muttaburrasaurus', 'yutyrannus',
  // (L2·9) Picos de Ceniza
  'amargasaurus', 'majungasaurus', 'torvosaurus', 'hatzegopteryx', 'mapusaurus', 'saurophaganax', 'dreadnoughtus', 'carcharodontosaurus', 'argentinosaurus',
  // (L4·32) Dunas de Ocre
  'shuvuuia', 'khaan', 'prenocephale', 'citipati', 'mononykus', 'saichania', 'alioramus', 'nemegtosaurus', 'conchoraptor', 'pinacosaurus', 'gigantoraptor', 'tarbosaurus',
  // (L4·33) Dosel Primordial
  'sinosauropteryx', 'caudipteryx', 'microraptor', 'archaeopteryx', 'yi_qi', 'jeholopterus', 'confuciusornis', 'beipiaosaurus', 'sinornithosaurus', 'concavenator', 'austroraptor', 'acrocanthosaurus',
  // (L4·34) Cuenca del Pérmico y aguas antiguas
  'lystrosaurus', 'diplocaulus', 'eryops', 'scutosaurus', 'moschops', 'edaphosaurus', 'dimetrodon', 'inostrancevia', 'koolasuchus', 'sarcosuchus', 'helicoprion', 'deinosuchus',
] as const
export type SpeciesId = (typeof SPECIES_IDS)[number]

export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary'
export const RARITIES: readonly Rarity[] = ['common', 'uncommon', 'rare', 'legendary']
/** `swimmer`: acuático; nada a media agua en la Laguna y vive en un tanque en el Parque. */
export type Diet = 'herbivore' | 'carnivore' | 'flyer' | 'swimmer'
/** Tamaño de dibujo: decide la escala del sprite HD (siluetas legibles en 140 px). */
export type BodySize = 'small' | 'medium' | 'large' | 'huge'

export interface SpeciesDef {
  readonly id: SpeciesId
  readonly rarity: Rarity
  readonly diet: Diet
  readonly biome: BiomeId
  /** Atractivo para los visitantes (fondos/min por individuo con bienestar 100 %). */
  readonly appeal: number
  /** Nivel de cerca mínimo (1–5); por debajo baja el bienestar. */
  readonly fenceReq: number
  /** Resistencia al vínculo: multiplica la calma necesaria. */
  readonly calmResist: number
  /** Muestras de ADN para preparar un huevo en el laboratorio. */
  readonly dnaForEgg: number
  /** Minutos reales de enfoque para incubar. */
  readonly incubationMinutes: number
  /** Peso de aparición en su bioma. */
  readonly weight: number
  readonly size: BodySize
  /** Velocidad al pasear por el parque (px/s). */
  readonly walkSpeed: number
  readonly name: string
  readonly fact: string
}

/**
 * (F3·23) Especies que además habitan los biomas nuevos. Su bioma de origen (Álbum, ficha) no cambia;
 * solo amplía dónde aparecen en la expedición.
 * (L5·100) Cerrada entre especies e islas del juego base: de aquí salen también las manadas de cada semilla. Una especie de siempre
 * que llegue a otra isla lo hace con una ampliación (`world/Expansion.ts`).
 */
export const ALSO_IN: Readonly<Partial<Record<BiomeId, readonly SpeciesId[]>>> = {
  tar_marsh: ['spinosaurus', 'baryonyx', 'parasaurolophus', 'corythosaurus', 'compsognathus', 'dimorphodon', 'iguanodon', 'deinonychus', 'edmontosaurus', 'brachiosaurus', 'sarcosuchus'],
  frost_plateau: ['edmontosaurus', 'pachyrhinosaurus', 'troodon', 'nodosaurus', 'gallimimus', 'oviraptor', 'therizinosaurus', 'utahraptor', 'quetzalcoatlus', 'trex', 'koolasuchus'],
  ash_peaks: ['ankylosaurus', 'carnotaurus', 'giganotosaurus', 'kentrosaurus', 'pachycephalosaurus', 'allosaurus', 'dilophosaurus', 'quetzalcoatlus', 'stegosaurus', 'chasmosaurus'],
  // (L3·27) Sima Geotérmica: variantes Ancestrales de especies de todo el archipiélago (ninguna nativa).
  geothermal_rift: ['trex', 'triceratops', 'velociraptor', 'stegosaurus', 'ankylosaurus', 'allosaurus', 'carnotaurus', 'therizinosaurus', 'pachycephalosaurus', 'dilophosaurus', 'styracosaurus', 'utahraptor', 'deinocheirus', 'quetzalcoatlus', 'torvosaurus', 'cryolophosaurus'],
  // (L4·21, 32) Dunas de Ocre: además de sus doce nativas, vecinas reales del desierto cretácico.
  ochre_dunes: ['protoceratops', 'velociraptor', 'oviraptor', 'gallimimus', 'psittacosaurus', 'therizinosaurus', 'quetzalcoatlus', 'deinocheirus'],
  // (L4·22, 33) Dosel Primordial: sus nativas emplumadas conviven con gigantes que ramonean las copas.
  primordial_canopy: ['compsognathus', 'deinonychus', 'troodon', 'dimorphodon', 'tupandactylus', 'brachiosaurus', 'utahraptor', 'therizinosaurus', 'yutyrannus'],
  // (L4·ampliación) Valle de las Magnolias: grandes manadas de herbívoros entre las primeras flores.
  magnolia_vale: ['triceratops', 'maiasaura', 'parasaurolophus', 'ornithomimus', 'corythosaurus', 'lambeosaurus', 'chasmosaurus', 'pachyrhinosaurus', 'styracosaurus', 'muttaburrasaurus', 'baryonyx', 'confuciusornis', 'deinosuchus', 'trex'],
  // (L4·23, 34) Cuenca del Pérmico: fauna anterior a los dinosaurios y cazadores de sus ríos.
  permian_basin: ['postosuchus', 'dimorphodon', 'irritator', 'suchomimus', 'baryonyx'],
  // (L4·ampliación) Salar Espejo: gigantes y voladores que cruzan la llanura.
  mirror_salt: ['amargasaurus', 'ouranosaurus', 'gallimimus', 'ugrunaaluk', 'hatzegopteryx', 'mapusaurus', 'apatosaurus', 'quetzalcoatlus', 'dreadnoughtus', 'carcharodontosaurus', 'giganotosaurus', 'austroraptor', 'argentinosaurus'],
  // Bosque Dorado: fauna de los bosques polares (Alaska, Australia y la Antártida del Cretácico) cuando cae la hoja.
  golden_grove: ['leaellynasaura', 'ugrunaaluk', 'edmontosaurus', 'pachyrhinosaurus', 'ornithomimus', 'alaskacephale', 'maiasaura', 'muttaburrasaurus', 'beipiaosaurus', 'therizinosaurus', 'troodon', 'cryolophosaurus', 'nanuqsaurus', 'allosaurus', 'yutyrannus',
    'archaeopteryx', 'quetzalcoatlus', 'koolasuchus'],
  // Jardín Abisal: los que bajan a cazar donde apenas hay luz.
  twilight_deep: ['ichthyosaurus', 'plesiosaurus', 'archelon', 'dunkleosteus', 'helicoprion', 'elasmosaurus', 'tylosaurus', 'liopleurodon', 'kronosaurus', 'mosasaurus'],
}

/** (L4·26) Especies emplumadas: el Nido Colgante del Dosel guarda su ADN o su huevo. */
export const FEATHERED: readonly SpeciesId[] = ['velociraptor', 'deinonychus', 'troodon', 'utahraptor', 'oviraptor', 'gallimimus', 'ornithomimus', 'therizinosaurus', 'deinocheirus', 'yutyrannus', 'compsognathus', 'leaellynasaura',
  'shuvuuia', 'khaan', 'citipati', 'mononykus', 'conchoraptor', 'gigantoraptor', 'sinosauropteryx', 'caudipteryx', 'microraptor', 'archaeopteryx', 'yi_qi', 'confuciusornis', 'beipiaosaurus', 'sinornithosaurus', 'austroraptor']

/** ¿Aparece esta especie en la expedición de este bioma? */
export function livesIn(s: SpeciesDef, biome: BiomeId): boolean {
  if (s.biome === biome) return true
  const extra = ALSO_IN[biome]
  return extra !== undefined && extra.includes(s.id)
}

function def(d: Omit<SpeciesDef, 'name' | 'fact' | 'dnaForEgg'>): SpeciesDef {
  const nameKey = `species.${d.id}.name` as const
  const factKey = `species.${d.id}.fact` as const
  return {
    ...d,
    dnaForEgg: UNLOCK_BALANCE.dnaPerEgg[d.rarity],
    get name() { return t(nameKey) },
    get fact() { return t(factKey) },
  }
}

type Row = [SpeciesId, Rarity, Diet, BiomeId, BodySize, number, number]
/** id, rareza, dieta, bioma, tamaño, atractivo, velocidad de paseo. El resto sale de la rareza. */
const ROWS: readonly Row[] = [
  ['parasaurolophus', 'common', 'herbivore', 'fern_valley', 'large', 7, 9],
  ['compsognathus', 'common', 'carnivore', 'fern_valley', 'small', 5, 20],
  ['gallimimus', 'common', 'herbivore', 'fern_valley', 'medium', 6, 24],
  ['iguanodon', 'common', 'herbivore', 'fern_valley', 'large', 6, 8],
  ['protoceratops', 'common', 'herbivore', 'fern_valley', 'small', 5, 11],
  ['dilophosaurus', 'uncommon', 'carnivore', 'fern_valley', 'medium', 9, 15],
  ['corythosaurus', 'uncommon', 'herbivore', 'fern_valley', 'large', 9, 9],
  ['deinonychus', 'uncommon', 'carnivore', 'fern_valley', 'medium', 10, 19],
  ['troodon', 'uncommon', 'carnivore', 'fern_valley', 'small', 8, 21],
  ['dimorphodon', 'uncommon', 'flyer', 'fern_valley', 'small', 8, 24],
  ['diplodocus', 'rare', 'herbivore', 'fern_valley', 'huge', 15, 6],
  ['styracosaurus', 'rare', 'herbivore', 'fern_valley', 'large', 13, 9],
  ['spinosaurus', 'legendary', 'carnivore', 'fern_valley', 'huge', 25, 9],
  ['ankylosaurus', 'uncommon', 'herbivore', 'amber_canyon', 'large', 9, 6],
  ['pachycephalosaurus', 'common', 'herbivore', 'amber_canyon', 'medium', 6, 13],
  ['kentrosaurus', 'common', 'herbivore', 'amber_canyon', 'medium', 6, 9],
  ['edmontosaurus', 'common', 'herbivore', 'amber_canyon', 'large', 6, 9],
  ['nodosaurus', 'common', 'herbivore', 'amber_canyon', 'medium', 5, 6],
  ['oviraptor', 'uncommon', 'herbivore', 'amber_canyon', 'small', 8, 20],
  ['pachyrhinosaurus', 'uncommon', 'herbivore', 'amber_canyon', 'large', 9, 8],
  ['chasmosaurus', 'uncommon', 'herbivore', 'amber_canyon', 'large', 9, 8],
  ['allosaurus', 'rare', 'carnivore', 'amber_canyon', 'large', 14, 12],
  ['carnotaurus', 'rare', 'carnivore', 'amber_canyon', 'large', 14, 14],
  ['apatosaurus', 'rare', 'herbivore', 'amber_canyon', 'huge', 15, 6],
  ['utahraptor', 'rare', 'carnivore', 'amber_canyon', 'medium', 13, 18],
  ['quetzalcoatlus', 'rare', 'flyer', 'amber_canyon', 'large', 15, 18],
  ['giganotosaurus', 'legendary', 'carnivore', 'amber_canyon', 'huge', 24, 10],
  ['ichthyosaurus', 'common', 'swimmer', 'coral_lagoon', 'medium', 7, 22],
  ['nothosaurus', 'common', 'swimmer', 'coral_lagoon', 'medium', 6, 16],
  ['archelon', 'uncommon', 'swimmer', 'coral_lagoon', 'large', 10, 8],
  ['plesiosaurus', 'uncommon', 'swimmer', 'coral_lagoon', 'large', 10, 12],
  ['dunkleosteus', 'uncommon', 'swimmer', 'coral_lagoon', 'large', 9, 10],
  ['elasmosaurus', 'rare', 'swimmer', 'coral_lagoon', 'huge', 15, 10],
  ['tylosaurus', 'rare', 'swimmer', 'coral_lagoon', 'huge', 14, 14],
  ['liopleurodon', 'rare', 'swimmer', 'coral_lagoon', 'large', 14, 13],
  ['kronosaurus', 'legendary', 'swimmer', 'coral_lagoon', 'huge', 23, 11],
  ['mosasaurus', 'legendary', 'swimmer', 'coral_lagoon', 'huge', 26, 13],
  ['baryonyx', 'rare', 'carnivore', 'fern_valley', 'large', 14, 12],
  ['therizinosaurus', 'rare', 'herbivore', 'amber_canyon', 'large', 14, 7],
  // (L2·9) Marisma de Brea
  ['ouranosaurus', 'common', 'herbivore', 'tar_marsh', 'large', 7, 8],
  ['maiasaura', 'common', 'herbivore', 'tar_marsh', 'large', 6, 8],
  ['psittacosaurus', 'common', 'herbivore', 'tar_marsh', 'small', 5, 12],
  ['irritator', 'uncommon', 'carnivore', 'tar_marsh', 'medium', 9, 14],
  ['lambeosaurus', 'uncommon', 'herbivore', 'tar_marsh', 'large', 9, 9],
  ['tupandactylus', 'uncommon', 'flyer', 'tar_marsh', 'medium', 10, 20],
  ['suchomimus', 'rare', 'carnivore', 'tar_marsh', 'large', 14, 12],
  ['postosuchus', 'rare', 'carnivore', 'tar_marsh', 'large', 13, 13],
  ['deinocheirus', 'legendary', 'herbivore', 'tar_marsh', 'huge', 24, 7],
  // (L2·9) Meseta Helada
  ['leaellynasaura', 'common', 'herbivore', 'frost_plateau', 'small', 6, 18],
  ['ugrunaaluk', 'common', 'herbivore', 'frost_plateau', 'large', 6, 8],
  ['ornithomimus', 'common', 'herbivore', 'frost_plateau', 'medium', 6, 24],
  ['alaskacephale', 'uncommon', 'herbivore', 'frost_plateau', 'medium', 8, 13],
  ['edmontonia', 'uncommon', 'herbivore', 'frost_plateau', 'large', 9, 6],
  ['cryolophosaurus', 'uncommon', 'carnivore', 'frost_plateau', 'medium', 10, 15],
  ['nanuqsaurus', 'rare', 'carnivore', 'frost_plateau', 'large', 14, 13],
  ['muttaburrasaurus', 'rare', 'herbivore', 'frost_plateau', 'large', 13, 8],
  ['yutyrannus', 'legendary', 'carnivore', 'frost_plateau', 'huge', 25, 10],
  // (L2·9) Picos de Ceniza
  ['amargasaurus', 'common', 'herbivore', 'ash_peaks', 'large', 7, 7],
  ['majungasaurus', 'common', 'carnivore', 'ash_peaks', 'medium', 7, 14],
  ['torvosaurus', 'uncommon', 'carnivore', 'ash_peaks', 'large', 10, 12],
  ['hatzegopteryx', 'uncommon', 'flyer', 'ash_peaks', 'large', 11, 18],
  ['mapusaurus', 'uncommon', 'carnivore', 'ash_peaks', 'large', 10, 13],
  ['saurophaganax', 'rare', 'carnivore', 'ash_peaks', 'large', 14, 12],
  ['dreadnoughtus', 'rare', 'herbivore', 'ash_peaks', 'huge', 15, 5],
  ['carcharodontosaurus', 'rare', 'carnivore', 'ash_peaks', 'huge', 15, 11],
  ['argentinosaurus', 'legendary', 'herbivore', 'ash_peaks', 'huge', 26, 5],
  // (L4·32) Dunas de Ocre
  ['shuvuuia', 'common', 'carnivore', 'ochre_dunes', 'small', 6, 23],
  ['khaan', 'common', 'herbivore', 'ochre_dunes', 'small', 6, 20],
  ['prenocephale', 'common', 'herbivore', 'ochre_dunes', 'small', 6, 13],
  ['citipati', 'uncommon', 'herbivore', 'ochre_dunes', 'medium', 10, 18],
  ['mononykus', 'uncommon', 'carnivore', 'ochre_dunes', 'small', 8, 24],
  ['saichania', 'uncommon', 'herbivore', 'ochre_dunes', 'large', 10, 6],
  ['alioramus', 'uncommon', 'carnivore', 'ochre_dunes', 'large', 10, 15],
  ['nemegtosaurus', 'rare', 'herbivore', 'ochre_dunes', 'huge', 14, 6],
  ['conchoraptor', 'common', 'herbivore', 'ochre_dunes', 'small', 6, 21],
  ['pinacosaurus', 'common', 'herbivore', 'ochre_dunes', 'medium', 7, 7],
  ['gigantoraptor', 'rare', 'herbivore', 'ochre_dunes', 'large', 15, 17],
  ['tarbosaurus', 'legendary', 'carnivore', 'ochre_dunes', 'huge', 25, 10],
  // (L4·33) Dosel Primordial
  ['sinosauropteryx', 'common', 'carnivore', 'primordial_canopy', 'small', 7, 22],
  ['caudipteryx', 'common', 'herbivore', 'primordial_canopy', 'small', 6, 21],
  ['microraptor', 'uncommon', 'flyer', 'primordial_canopy', 'small', 11, 24],
  ['archaeopteryx', 'common', 'flyer', 'primordial_canopy', 'small', 8, 24],
  ['yi_qi', 'uncommon', 'flyer', 'primordial_canopy', 'small', 10, 22],
  ['jeholopterus', 'common', 'flyer', 'primordial_canopy', 'small', 6, 22],
  ['confuciusornis', 'common', 'flyer', 'primordial_canopy', 'small', 7, 25],
  ['beipiaosaurus', 'uncommon', 'herbivore', 'primordial_canopy', 'medium', 9, 10],
  ['sinornithosaurus', 'uncommon', 'carnivore', 'primordial_canopy', 'small', 9, 20],
  ['concavenator', 'rare', 'carnivore', 'primordial_canopy', 'large', 14, 14],
  ['austroraptor', 'rare', 'carnivore', 'primordial_canopy', 'large', 14, 16],
  ['acrocanthosaurus', 'legendary', 'carnivore', 'primordial_canopy', 'huge', 25, 10],
  // (L4·34) Cuenca del Pérmico y aguas antiguas (el Helicoprion nada en la Laguna: es un pez de mar)
  ['lystrosaurus', 'common', 'herbivore', 'permian_basin', 'small', 6, 8],
  ['diplocaulus', 'common', 'carnivore', 'permian_basin', 'small', 7, 7],
  ['eryops', 'common', 'carnivore', 'permian_basin', 'medium', 6, 7],
  ['scutosaurus', 'common', 'herbivore', 'permian_basin', 'large', 7, 6],
  ['moschops', 'uncommon', 'herbivore', 'permian_basin', 'large', 9, 7],
  ['edaphosaurus', 'uncommon', 'herbivore', 'permian_basin', 'medium', 10, 7],
  ['dimetrodon', 'uncommon', 'carnivore', 'permian_basin', 'medium', 12, 10],
  ['inostrancevia', 'rare', 'carnivore', 'permian_basin', 'large', 14, 13],
  ['koolasuchus', 'uncommon', 'carnivore', 'permian_basin', 'large', 10, 7],
  ['sarcosuchus', 'rare', 'carnivore', 'permian_basin', 'huge', 15, 8],
  ['helicoprion', 'rare', 'swimmer', 'coral_lagoon', 'large', 15, 15],
  ['deinosuchus', 'legendary', 'carnivore', 'permian_basin', 'huge', 26, 8],
]

/** Valores por rareza: [peso de aparición, minutos de incubación, resistencia]. El ADN por huevo está en `UNLOCK_BALANCE`. */
const BY_RARITY: Readonly<Record<Rarity, readonly [number, number, number]>> = {
  common: [36, 90, 1],
  uncommon: [24, 150, 1.3],
  rare: [11, 240, 1.65],
  legendary: [5, 480, 2.2],
}

function fromRow([id, rarity, diet, biome, size, appeal, walkSpeed]: Row): SpeciesDef {
  const [weight, incubationMinutes, calmResist] = BY_RARITY[rarity]
  const tier = RARITIES.indexOf(rarity)
  // Cercas: herbívoros 1–3; carnívoros, voladores y nadadores piden una más (4 los legendarios).
  const fenceReq = Math.min(4, (diet === 'herbivore' ? 1 : 2) + Math.max(0, tier - 1))
  return def({ id, rarity, diet, biome, appeal, fenceReq, calmResist, incubationMinutes, weight, size, walkSpeed })
}

const BASE: Readonly<Record<'triceratops' | 'velociraptor' | 'brachiosaurus' | 'stegosaurus' | 'pteranodon' | 'trex', SpeciesDef>> = {
  triceratops: def({ id: 'triceratops', rarity: 'common', diet: 'herbivore', biome: 'fern_valley', appeal: 6, fenceReq: 1, calmResist: 1, incubationMinutes: 60, weight: 40, size: 'large', walkSpeed: 9 }),
  velociraptor: def({ id: 'velociraptor', rarity: 'uncommon', diet: 'carnivore', biome: 'fern_valley', appeal: 8, fenceReq: 2, calmResist: 1.25, incubationMinutes: 90, weight: 30, size: 'small', walkSpeed: 18 }),
  brachiosaurus: def({ id: 'brachiosaurus', rarity: 'rare', diet: 'herbivore', biome: 'fern_valley', appeal: 14, fenceReq: 2, calmResist: 1.6, incubationMinutes: 150, weight: 12, size: 'huge', walkSpeed: 6 }),
  stegosaurus: def({ id: 'stegosaurus', rarity: 'common', diet: 'herbivore', biome: 'amber_canyon', appeal: 7, fenceReq: 1, calmResist: 1.1, incubationMinutes: 60, weight: 40, size: 'large', walkSpeed: 8 }),
  pteranodon: def({ id: 'pteranodon', rarity: 'uncommon', diet: 'flyer', biome: 'amber_canyon', appeal: 9, fenceReq: 3, calmResist: 1.3, incubationMinutes: 90, weight: 30, size: 'medium', walkSpeed: 22 }),
  trex: def({ id: 'trex', rarity: 'legendary', diet: 'carnivore', biome: 'amber_canyon', appeal: 24, fenceReq: 4, calmResist: 2.2, incubationMinutes: 240, weight: 6, size: 'huge', walkSpeed: 10 }),
}

export const SPECIES: Readonly<Record<SpeciesId, SpeciesDef>> = (() => {
  const out: Partial<Record<SpeciesId, SpeciesDef>> = { ...BASE }
  for (const r of ROWS) out[r[0]] = fromRow(r)
  for (const id of SPECIES_IDS) if (!out[id]) throw new Error(`Falta la especie ${id}`)
  return out as Record<SpeciesId, SpeciesDef>
})()

/** Un registro con un valor nuevo por especie (estado inicial del álbum, ADN…). */
export function perSpecies<T>(make: (id: SpeciesId) => T): Record<SpeciesId, T> {
  const out = {} as Record<SpeciesId, T>
  for (const id of SPECIES_IDS) out[id] = make(id)
  return out
}

export const ALL_SPECIES: readonly SpeciesDef[] = SPECIES_IDS.map((id) => SPECIES[id])

/** (L5·100) Las 108 del juego base: las únicas que caben en un código `RETO-`. */
export const V1_SPECIES: readonly SpeciesDef[] = ALL_SPECIES.slice(0, EXPANSION.species.base)
/**
 * (L5·100) Las especies que existían al salir una isla. Todo lo que la semilla reparte en ella (manadas, animales de sus lagos
 * enterrados, nidos del cielo, sectores con código) sale de aquí y no del catálogo entero, que crece.
 */
export function rosterOf(biome: BiomeId): readonly SpeciesDef[] {
  const pack = packOf(biome)
  return pack === 0 ? V1_SPECIES : ALL_SPECIES.slice(0, EXPANSION.species.base + EXPANSION.species.pack * pack)
}

export function isSpeciesId(v: unknown): v is SpeciesId {
  return typeof v === 'string' && (SPECIES_IDS as readonly string[]).includes(v)
}

/**
 * (F6·50) Modo daltónico: cada rareza lleva además una forma (círculo, triángulo, cuadrado, rombo,
 * estrella), así no depende solo del color. Lo activa la UI desde Ajustes.
 */
export const RARITY_MARK: Readonly<Record<Rarity, string>> = { common: '\u25CB', uncommon: '\u25B3', rare: '\u25C7', legendary: '\u2605' }
let rarityMarks = false
export function setRarityMarks(on: boolean): void {
  rarityMarks = on
}
export function rarityMarksOn(): boolean {
  return rarityMarks
}

export function rarityName(r: Rarity): string {
  const name = t(`rarity.${r}`)
  return rarityMarks ? `${RARITY_MARK[r]} ${name}` : name
}

export function dietName(d: Diet): string {
  return t(`diet.${d}`)
}

export const RARITY_COLOR: Readonly<Record<Rarity, string>> = {
  common: '#d6d3c4',
  uncommon: '#4ade80',
  rare: '#60a5fa',
  legendary: '#f59e0b',
}

// ---------------------------------------------------------------- temperamento y vida social (Fase 1)

/** Temperamento: decide cómo responden la calma y el estrés en un encuentro. */
export type Temperament = 'docile' | 'curious' | 'territorial' | 'elusive' | 'apex'
export const TEMPERAMENTS: readonly Temperament[] = ['docile', 'curious', 'territorial', 'elusive', 'apex']

/** (L2·20) Especies curiosas: se acercan al equipo (omnívoros de pico y herbívoros pequeños inquietos). */
const CURIOUS: ReadonlySet<SpeciesId> = new Set<SpeciesId>([
  'oviraptor', 'gallimimus', 'ornithomimus', 'troodon', 'therizinosaurus', 'deinocheirus', 'leaellynasaura', 'protoceratops',
  'psittacosaurus', 'archelon', 'tupandactylus', 'dimorphodon', 'ichthyosaurus',
  'khaan', 'citipati', 'conchoraptor', 'caudipteryx', 'confuciusornis', 'beipiaosaurus', 'lystrosaurus',
])

/** (L4·36) Cazadores de insectos y presas diminutas, y anfibios que se entierran: huyen antes que plantar cara. */
const SHY_HUNTERS: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['shuvuuia', 'mononykus', 'sinosauropteryx', 'diplocaulus'])

/** Herbívoros con armas (cuernos, mazas, púas): territoriales aunque coman plantas. */
const ARMED_HERBIVORES: ReadonlySet<SpeciesId> = new Set<SpeciesId>([
  'triceratops', 'styracosaurus', 'ankylosaurus', 'pachycephalosaurus', 'kentrosaurus', 'pachyrhinosaurus', 'chasmosaurus', 'stegosaurus',
  'edmontonia', 'alaskacephale', 'psittacosaurus',
  'prenocephale', 'saichania', 'pinacosaurus', 'gigantoraptor', 'scutosaurus', 'moschops',
])

/** Rapaces que corren en manada (escena emergente del parque). */
export const PACK_HUNTERS: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['velociraptor', 'deinonychus', 'utahraptor', 'troodon', 'compsognathus', 'sinornithosaurus'])
/** Saurópodos que estiran el cuello hacia las copas. */
export const TREETOP_BROWSERS: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['brachiosaurus', 'diplodocus', 'apatosaurus', 'therizinosaurus', 'deinocheirus', 'dreadnoughtus', 'argentinosaurus', 'amargasaurus', 'nemegtosaurus'])
/** Ceratopsios que juegan con los cuernos y cabezas de domo que se empujan. */
export const HORN_PLAYERS: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['triceratops', 'styracosaurus', 'protoceratops', 'pachyrhinosaurus', 'chasmosaurus', 'pachycephalosaurus', 'psittacosaurus', 'alaskacephale', 'prenocephale', 'moschops'])
/** Activos de noche (no duermen). */
export const NOCTURNAL: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['troodon', 'velociraptor', 'compsognathus', 'deinonychus', 'leaellynasaura', 'shuvuuia', 'mononykus', 'jeholopterus', 'sinornithosaurus'])

/** Especies que viven en grupo (manadas, bandadas, cardúmenes). */
const SOCIAL_SPECIES: ReadonlySet<SpeciesId> = new Set<SpeciesId>([
  'triceratops', 'velociraptor', 'parasaurolophus', 'compsognathus', 'gallimimus', 'iguanodon', 'protoceratops', 'corythosaurus',
  'deinonychus', 'troodon', 'diplodocus', 'styracosaurus', 'edmontosaurus', 'pachyrhinosaurus', 'chasmosaurus', 'apatosaurus',
  'brachiosaurus', 'utahraptor', 'pteranodon', 'dimorphodon', 'ichthyosaurus', 'nothosaurus',
  'ouranosaurus', 'maiasaura', 'psittacosaurus', 'lambeosaurus', 'leaellynasaura', 'ugrunaaluk', 'ornithomimus', 'mapusaurus',
  'amargasaurus', 'dreadnoughtus', 'argentinosaurus',
  'khaan', 'conchoraptor', 'pinacosaurus', 'nemegtosaurus', 'caudipteryx', 'confuciusornis', 'lystrosaurus', 'diplocaulus', 'scutosaurus', 'moschops',
])

export const TEMPERAMENT_OF: Readonly<Record<SpeciesId, Temperament>> = perSpecies((id) => {
  if (CURIOUS.has(id)) return 'curious'
  if (SHY_HUNTERS.has(id)) return 'elusive'
  const d = SPECIES[id]
  if (d.diet === 'carnivore' || (d.diet === 'swimmer' && d.rarity !== 'common' && id !== 'archelon')) {
    return d.rarity === 'legendary' || (d.size === 'huge' && d.rarity === 'rare') ? 'apex' : 'territorial'
  }
  if (d.diet === 'flyer' || d.diet === 'swimmer' || (d.size === 'small' && d.diet === 'herbivore' && !ARMED_HERBIVORES.has(id))) return 'elusive'
  return ARMED_HERBIVORES.has(id) ? 'territorial' : 'docile'
})

/**
 * Cómo se toma cada especie que se le acerque gente. Sociable: se deja estudiar de cerca, sin esconderse, y hasta se
 * arrima a curiosear. Prudente: hay que ir a escondidas y quedarse quietos cuando mira. Esquiva: sin sigilo es casi
 * imposible; al menor ruido desaparece o, si es un gran cazador, se echa encima.
 */
export type Trust = 'sociable' | 'wary' | 'elusive'
/** De la más confiada a la más recelosa. */
export const TRUSTS: readonly Trust[] = ['sociable', 'wary', 'elusive']

/** Rapaces de manada: listas y siempre alerta; nadie las pilla por sorpresa. */
const SLY: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['velociraptor', 'deinonychus', 'utahraptor', 'sinornithosaurus'])

export const TRUST_OF: Readonly<Record<SpeciesId, Trust>> = perSpecies((id) => {
  const temper = TEMPERAMENT_OF[id]
  if (temper === 'docile' || temper === 'curious') return 'sociable'
  return temper === 'elusive' || temper === 'apex' || SLY.has(id) ? 'elusive' : 'wary'
})

export function isSocial(id: SpeciesId): boolean {
  return SOCIAL_SPECIES.has(id)
}

/** Herbívoro pacífico (dócil o esquivo, de tierra): convive feliz con otros iguales. */
export function isPeacefulHerbivore(id: SpeciesId): boolean {
  return SPECIES[id].diet === 'herbivore' && TEMPERAMENT_OF[id] !== 'territorial'
}

/** Carnívoro rival: territorial o ápex que come carne o caza en el agua. */
export function isRivalCarnivore(id: SpeciesId): boolean {
  const d = SPECIES[id].diet
  return (d === 'carnivore' || d === 'swimmer') && (TEMPERAMENT_OF[id] === 'territorial' || TEMPERAMENT_OF[id] === 'apex')
}

export function temperamentName(t0: Temperament): string {
  return t(`temperament.${t0}`)
}

// ---------------------------------------------------------------- ficha paleontológica (Fase 2)

export type Period = 'devonian' | 'permian' | 'triassic' | 'jurassic' | 'cretaceous'
/** (L4·31) Cuatro planos nuevos: cocodrilo o anfibio gigante, planeador emplumado, sinápsido pérmico y pez. */
export type BodyPlanFamily = 'biped' | 'sauropod' | 'ceratopsian' | 'thyreophoran' | 'pterosaur' | 'marine' | 'crocodilian' | 'glider' | 'synapsid' | 'fish'

/** (22) Periodo geológico y longitud real aproximada en metros (envergadura en los voladores). */
export const PALEO: Readonly<Record<SpeciesId, readonly [Period, number]>> = {
  triceratops: ['cretaceous', 9], velociraptor: ['cretaceous', 2], brachiosaurus: ['jurassic', 22], stegosaurus: ['jurassic', 9],
  pteranodon: ['cretaceous', 7], trex: ['cretaceous', 12], parasaurolophus: ['cretaceous', 10], compsognathus: ['jurassic', 1],
  gallimimus: ['cretaceous', 6], iguanodon: ['cretaceous', 10], protoceratops: ['cretaceous', 2], dilophosaurus: ['jurassic', 7],
  corythosaurus: ['cretaceous', 9], deinonychus: ['cretaceous', 3.4], troodon: ['cretaceous', 2.4], dimorphodon: ['jurassic', 1.4],
  diplodocus: ['jurassic', 26], styracosaurus: ['cretaceous', 5.5], spinosaurus: ['cretaceous', 14], ankylosaurus: ['cretaceous', 8],
  pachycephalosaurus: ['cretaceous', 4.5], kentrosaurus: ['jurassic', 4.5], edmontosaurus: ['cretaceous', 12], nodosaurus: ['cretaceous', 6],
  oviraptor: ['cretaceous', 1.8], pachyrhinosaurus: ['cretaceous', 8], chasmosaurus: ['cretaceous', 5], allosaurus: ['jurassic', 9.5],
  carnotaurus: ['cretaceous', 8], apatosaurus: ['jurassic', 22], utahraptor: ['cretaceous', 6], quetzalcoatlus: ['cretaceous', 10],
  giganotosaurus: ['cretaceous', 13], ichthyosaurus: ['jurassic', 2], nothosaurus: ['triassic', 4], archelon: ['cretaceous', 4.5],
  plesiosaurus: ['jurassic', 3.5], dunkleosteus: ['devonian', 4], elasmosaurus: ['cretaceous', 10], tylosaurus: ['cretaceous', 13],
  liopleurodon: ['jurassic', 7], kronosaurus: ['cretaceous', 10], mosasaurus: ['cretaceous', 13], baryonyx: ['cretaceous', 9],
  therizinosaurus: ['cretaceous', 10],
  ouranosaurus: ['cretaceous', 8], maiasaura: ['cretaceous', 9], psittacosaurus: ['cretaceous', 2], irritator: ['cretaceous', 7],
  lambeosaurus: ['cretaceous', 9], tupandactylus: ['cretaceous', 4], suchomimus: ['cretaceous', 10], postosuchus: ['triassic', 5],
  deinocheirus: ['cretaceous', 11], leaellynasaura: ['cretaceous', 2], ugrunaaluk: ['cretaceous', 9], ornithomimus: ['cretaceous', 3.8],
  alaskacephale: ['cretaceous', 2.5], edmontonia: ['cretaceous', 6], cryolophosaurus: ['jurassic', 6.5], nanuqsaurus: ['cretaceous', 6],
  muttaburrasaurus: ['cretaceous', 8], yutyrannus: ['cretaceous', 9], amargasaurus: ['cretaceous', 10], majungasaurus: ['cretaceous', 7],
  torvosaurus: ['jurassic', 10], hatzegopteryx: ['cretaceous', 11], mapusaurus: ['cretaceous', 11], saurophaganax: ['jurassic', 11],
  dreadnoughtus: ['cretaceous', 26], carcharodontosaurus: ['cretaceous', 12], argentinosaurus: ['cretaceous', 35],
  shuvuuia: ['cretaceous', 1], khaan: ['cretaceous', 1.2], prenocephale: ['cretaceous', 2.4], citipati: ['cretaceous', 2.5],
  mononykus: ['cretaceous', 1], saichania: ['cretaceous', 5.2], alioramus: ['cretaceous', 5.5], nemegtosaurus: ['cretaceous', 13],
  conchoraptor: ['cretaceous', 1.5], pinacosaurus: ['cretaceous', 5], gigantoraptor: ['cretaceous', 8], tarbosaurus: ['cretaceous', 10],
  sinosauropteryx: ['cretaceous', 1.1], caudipteryx: ['cretaceous', 0.9], microraptor: ['cretaceous', 0.9], archaeopteryx: ['jurassic', 0.7],
  yi_qi: ['jurassic', 0.6], jeholopterus: ['jurassic', 0.9], confuciusornis: ['cretaceous', 0.7], beipiaosaurus: ['cretaceous', 2.2],
  sinornithosaurus: ['cretaceous', 1.2], concavenator: ['cretaceous', 6], austroraptor: ['cretaceous', 6], acrocanthosaurus: ['cretaceous', 11.5],
  lystrosaurus: ['permian', 1], diplocaulus: ['permian', 1], eryops: ['permian', 2], scutosaurus: ['permian', 2.8],
  moschops: ['permian', 2.7], edaphosaurus: ['permian', 3.2], dimetrodon: ['permian', 3.3], inostrancevia: ['permian', 3.5],
  koolasuchus: ['cretaceous', 4], sarcosuchus: ['cretaceous', 9.5], helicoprion: ['permian', 7], deinosuchus: ['cretaceous', 10.5],
}

export function periodName(p: Period): string {
  return t(`period.${p}`)
}

/** Segundo dato curioso de la ficha. */
export function speciesFact2(id: SpeciesId): string {
  return t(`species.${id}.fact2`)
}

const SAUROPODS: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['brachiosaurus', 'diplodocus', 'apatosaurus', 'amargasaurus', 'dreadnoughtus', 'argentinosaurus', 'nemegtosaurus'])
const CERATOPSIANS: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['triceratops', 'styracosaurus', 'protoceratops', 'pachyrhinosaurus', 'chasmosaurus', 'psittacosaurus'])
const THYREOPHORANS: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['stegosaurus', 'ankylosaurus', 'kentrosaurus', 'nodosaurus', 'edmontonia', 'saichania', 'pinacosaurus'])
/** (L4·31) Parientes de los cocodrilos y anfibios gigantes: cuerpo bajo, cola larga y andar reptante. */
const CROCODILIANS: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['postosuchus', 'sarcosuchus', 'deinosuchus', 'koolasuchus', 'eryops', 'diplocaulus'])
const GLIDERS: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['microraptor', 'archaeopteryx', 'yi_qi', 'confuciusornis'])
/** Sinápsidos (y el pareiasaurio, su vecino acorazado del Pérmico). */
const SYNAPSIDS: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['lystrosaurus', 'moschops', 'edaphosaurus', 'dimetrodon', 'inostrancevia', 'scutosaurus'])
const FISHES: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['dunkleosteus', 'helicoprion'])

/** (L4·38) Semiacuáticas: su recinto tiene orilla de piedra y poza, y alternan entre caminar y sumergirse. */
export const AMPHIBIOUS: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['sarcosuchus', 'deinosuchus', 'koolasuchus', 'spinosaurus', 'baryonyx', 'suchomimus', 'eryops', 'diplocaulus'])

/** (21) Familia de voz de una especie. */
export function vocalFamily(id: SpeciesId): 'theropod' | 'raptor' | 'hadrosaur' | 'sauropod' | 'ceratopsian' | 'thyreophoran' | 'pterosaur' | 'marine' | 'crocodilian' | 'glider' | 'synapsid' | 'fish' {
  const plan = PLAN_OF[id]
  if (plan !== 'biped') return plan
  const d = SPECIES[id]
  if (d.diet !== 'carnivore') return 'hadrosaur'
  return d.size === 'small' || d.size === 'medium' ? 'raptor' : 'theropod'
}

/** (L4·41) Cómo golpea cada especie: su cuerpo decide el ataque. */
export type AttackStyle = 'bite' | 'snap' | 'leap' | 'stomp' | 'butt' | 'claw' | 'kick' | 'charge' | 'tail' | 'dive' | 'wave'

const BUTTERS: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['pachycephalosaurus', 'prenocephale', 'alaskacephale', 'moschops', 'scutosaurus'])
const CLAWS: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['therizinosaurus', 'deinocheirus', 'beipiaosaurus', 'mononykus', 'shuvuuia'])
const RUNNERS: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['gallimimus', 'ornithomimus', 'oviraptor', 'khaan', 'citipati', 'conchoraptor', 'gigantoraptor', 'leaellynasaura', 'psittacosaurus'])

export function attackStyle(id: SpeciesId): AttackStyle {
  if (BUTTERS.has(id)) return 'butt'
  if (CLAWS.has(id)) return 'claw'
  if (RUNNERS.has(id)) return 'kick'
  if (AMPHIBIOUS.has(id)) return 'snap'
  switch (vocalFamily(id)) {
    case 'pterosaur': case 'glider': return 'dive'
    case 'marine': case 'fish': return 'wave'
    case 'sauropod': case 'thyreophoran': return 'tail'
    case 'ceratopsian': return 'charge'
    case 'hadrosaur': return 'stomp'
    case 'raptor': return 'leap'
    case 'theropod': case 'crocodilian': case 'synapsid': return 'bite'
  }
}

/** (L5·21) Lo que asoma primero en el yacimiento de cada especie: su pieza más reconocible. */
export type FossilFind = 'skull' | 'claw' | 'ammonite' | 'vertebra'
export const FOSSIL_FINDS: readonly FossilFind[] = ['skull', 'claw', 'ammonite', 'vertebra']

export function fossilFind(id: SpeciesId): FossilFind {
  if (CLAWS.has(id) || RUNNERS.has(id)) return 'claw'
  const { size } = SPECIES[id]
  switch (vocalFamily(id)) {
    case 'raptor': case 'glider': case 'pterosaur': return 'claw'
    // Con los nadadores pequeños salen amonitas; los grandes dejan un cráneo de dientes cónicos.
    case 'fish': return 'ammonite'
    case 'marine': return size === 'small' || size === 'medium' ? 'ammonite' : 'skull'
    case 'sauropod': case 'thyreophoran': return 'vertebra'
    case 'theropod': case 'ceratopsian': case 'hadrosaur': case 'crocodilian': case 'synapsid': return 'skull'
  }
}

/** (21) Plano corporal de cada especie (vocalizaciones por familia). */
export const PLAN_OF: Readonly<Record<SpeciesId, BodyPlanFamily>> = perSpecies((id) => {
  const d = SPECIES[id].diet
  if (CROCODILIANS.has(id)) return 'crocodilian'
  if (GLIDERS.has(id)) return 'glider'
  if (SYNAPSIDS.has(id)) return 'synapsid'
  if (FISHES.has(id)) return 'fish'
  if (d === 'flyer') return 'pterosaur'
  if (d === 'swimmer') return 'marine'
  if (SAUROPODS.has(id)) return 'sauropod'
  if (CERATOPSIANS.has(id)) return 'ceratopsian'
  if (THYREOPHORANS.has(id)) return 'thyreophoran'
  return 'biped'
})
