import { t, type TranslationKey } from '../i18n'
import type { BiomeId } from './world/biomes'

/** Catálogo inicial de 6 especies. Los ids son estables (se guardan en la partida). */
export const SPECIES_IDS = ['triceratops', 'velociraptor', 'brachiosaurus', 'stegosaurus', 'pteranodon', 'trex'] as const
export type SpeciesId = (typeof SPECIES_IDS)[number]

export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary'
export const RARITIES: readonly Rarity[] = ['common', 'uncommon', 'rare', 'legendary']
export type Diet = 'herbivore' | 'carnivore' | 'flyer'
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

export const SPECIES: Readonly<Record<SpeciesId, SpeciesDef>> = {
  triceratops: def({ id: 'triceratops', rarity: 'common', diet: 'herbivore', biome: 'fern_valley', appeal: 6, fenceReq: 1, calmResist: 1, dnaForEgg: 8, incubationMinutes: 15, weight: 40, size: 'large', walkSpeed: 9 }),
  velociraptor: def({ id: 'velociraptor', rarity: 'uncommon', diet: 'carnivore', biome: 'fern_valley', appeal: 8, fenceReq: 2, calmResist: 1.25, dnaForEgg: 12, incubationMinutes: 20, weight: 30, size: 'small', walkSpeed: 18 }),
  brachiosaurus: def({ id: 'brachiosaurus', rarity: 'rare', diet: 'herbivore', biome: 'fern_valley', appeal: 14, fenceReq: 2, calmResist: 1.6, dnaForEgg: 20, incubationMinutes: 35, weight: 12, size: 'huge', walkSpeed: 6 }),
  stegosaurus: def({ id: 'stegosaurus', rarity: 'common', diet: 'herbivore', biome: 'amber_canyon', appeal: 7, fenceReq: 1, calmResist: 1.1, dnaForEgg: 9, incubationMinutes: 16, weight: 40, size: 'large', walkSpeed: 8 }),
  pteranodon: def({ id: 'pteranodon', rarity: 'uncommon', diet: 'flyer', biome: 'amber_canyon', appeal: 9, fenceReq: 3, calmResist: 1.3, dnaForEgg: 14, incubationMinutes: 22, weight: 30, size: 'medium', walkSpeed: 22 }),
  trex: def({ id: 'trex', rarity: 'legendary', diet: 'carnivore', biome: 'amber_canyon', appeal: 24, fenceReq: 4, calmResist: 2.2, dnaForEgg: 30, incubationMinutes: 50, weight: 6, size: 'huge', walkSpeed: 10 }),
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
