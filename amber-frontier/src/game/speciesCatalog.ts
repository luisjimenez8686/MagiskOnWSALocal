import { t, type TranslationKey } from '../i18n'
import type { BiomeId } from './world/biomes'

/**
 * Catálogo de 43 especies: 33 dinosaurios y pterosaurios (Valle y Cañón) y 10 reptiles marinos y
 * peces acorazados de la Laguna de Coral. Los ids son estables (se guardan
 * en la partida): nunca renombrar, solo añadir al final.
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

function def(d: Omit<SpeciesDef, 'name' | 'fact'>): SpeciesDef {
  const nameKey = `species.${d.id}.name` as TranslationKey
  const factKey = `species.${d.id}.fact` as TranslationKey
  return {
    ...d,
    get name() { return t(nameKey) },
    get fact() { return t(factKey) },
  }
}

type Row = [SpeciesId, Rarity, Diet, 'fern_valley' | 'amber_canyon' | 'coral_lagoon', BodySize, number, number]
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
]

/** Valores por rareza: [peso de aparición, ADN por huevo, minutos de incubación, resistencia]. */
const BY_RARITY: Readonly<Record<Rarity, readonly [number, number, number, number]>> = {
  common: [36, 9, 15, 1],
  uncommon: [24, 13, 21, 1.3],
  rare: [11, 20, 33, 1.65],
  legendary: [5, 30, 50, 2.2],
}

function fromRow([id, rarity, diet, biome, size, appeal, walkSpeed]: Row): SpeciesDef {
  const [weight, dnaForEgg, incubationMinutes, calmResist] = BY_RARITY[rarity]
  const tier = RARITIES.indexOf(rarity)
  // Cercas: herbívoros 1–3; carnívoros, voladores y nadadores piden una más (4 los legendarios).
  const fenceReq = Math.min(4, (diet === 'herbivore' ? 1 : 2) + Math.max(0, tier - 1))
  return def({ id, rarity, diet, biome, appeal, fenceReq, calmResist, dnaForEgg, incubationMinutes, weight, size, walkSpeed })
}

const BASE: Readonly<Record<'triceratops' | 'velociraptor' | 'brachiosaurus' | 'stegosaurus' | 'pteranodon' | 'trex', SpeciesDef>> = {
  triceratops: def({ id: 'triceratops', rarity: 'common', diet: 'herbivore', biome: 'fern_valley', appeal: 6, fenceReq: 1, calmResist: 1, dnaForEgg: 8, incubationMinutes: 15, weight: 40, size: 'large', walkSpeed: 9 }),
  velociraptor: def({ id: 'velociraptor', rarity: 'uncommon', diet: 'carnivore', biome: 'fern_valley', appeal: 8, fenceReq: 2, calmResist: 1.25, dnaForEgg: 12, incubationMinutes: 20, weight: 30, size: 'small', walkSpeed: 18 }),
  brachiosaurus: def({ id: 'brachiosaurus', rarity: 'rare', diet: 'herbivore', biome: 'fern_valley', appeal: 14, fenceReq: 2, calmResist: 1.6, dnaForEgg: 20, incubationMinutes: 35, weight: 12, size: 'huge', walkSpeed: 6 }),
  stegosaurus: def({ id: 'stegosaurus', rarity: 'common', diet: 'herbivore', biome: 'amber_canyon', appeal: 7, fenceReq: 1, calmResist: 1.1, dnaForEgg: 9, incubationMinutes: 16, weight: 40, size: 'large', walkSpeed: 8 }),
  pteranodon: def({ id: 'pteranodon', rarity: 'uncommon', diet: 'flyer', biome: 'amber_canyon', appeal: 9, fenceReq: 3, calmResist: 1.3, dnaForEgg: 14, incubationMinutes: 22, weight: 30, size: 'medium', walkSpeed: 22 }),
  trex: def({ id: 'trex', rarity: 'legendary', diet: 'carnivore', biome: 'amber_canyon', appeal: 24, fenceReq: 4, calmResist: 2.2, dnaForEgg: 30, incubationMinutes: 50, weight: 6, size: 'huge', walkSpeed: 10 }),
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

export function isSpeciesId(v: unknown): v is SpeciesId {
  return typeof v === 'string' && (SPECIES_IDS as readonly string[]).includes(v)
}

export function rarityName(r: Rarity): string {
  return t(`rarity.${r}` as TranslationKey)
}

export function dietName(d: Diet): string {
  return t(`diet.${d}` as TranslationKey)
}

export const RARITY_COLOR: Readonly<Record<Rarity, string>> = {
  common: '#d6d3c4',
  uncommon: '#4ade80',
  rare: '#60a5fa',
  legendary: '#f59e0b',
}

// ---------------------------------------------------------------- temperamento y vida social (Fase 1)

/** Temperamento: decide cómo responden la calma y el estrés en un encuentro. */
export type Temperament = 'docile' | 'territorial' | 'elusive' | 'apex'
export const TEMPERAMENTS: readonly Temperament[] = ['docile', 'territorial', 'elusive', 'apex']

/** Herbívoros con armas (cuernos, mazas, púas): territoriales aunque coman plantas. */
const ARMED_HERBIVORES: ReadonlySet<SpeciesId> = new Set<SpeciesId>([
  'triceratops', 'styracosaurus', 'ankylosaurus', 'pachycephalosaurus', 'kentrosaurus', 'pachyrhinosaurus', 'chasmosaurus', 'stegosaurus',
])

/** Especies que viven en grupo (manadas, bandadas, cardúmenes). */
const SOCIAL_SPECIES: ReadonlySet<SpeciesId> = new Set<SpeciesId>([
  'triceratops', 'velociraptor', 'parasaurolophus', 'compsognathus', 'gallimimus', 'iguanodon', 'protoceratops', 'corythosaurus',
  'deinonychus', 'troodon', 'diplodocus', 'styracosaurus', 'edmontosaurus', 'pachyrhinosaurus', 'chasmosaurus', 'apatosaurus',
  'brachiosaurus', 'utahraptor', 'pteranodon', 'dimorphodon', 'ichthyosaurus', 'nothosaurus',
])

export const TEMPERAMENT_OF: Readonly<Record<SpeciesId, Temperament>> = perSpecies((id) => {
  const d = SPECIES[id]
  if (d.diet === 'carnivore' || (d.diet === 'swimmer' && d.rarity !== 'common' && id !== 'archelon')) {
    return d.rarity === 'legendary' || (d.size === 'huge' && d.rarity === 'rare') ? 'apex' : 'territorial'
  }
  if (d.diet === 'flyer' || d.diet === 'swimmer' || (d.size === 'small' && d.diet === 'herbivore')) return 'elusive'
  return ARMED_HERBIVORES.has(id) ? 'territorial' : 'docile'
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
  return t(`temperament.${t0}` as TranslationKey)
}
