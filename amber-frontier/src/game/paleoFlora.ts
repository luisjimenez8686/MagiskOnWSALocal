import { PLANT_HUNT } from './config'
import { demoBiomeAllowed } from './demo'
import { asRec, posInt } from './ExpeditionSystem'
import { PALEO_FACTS } from './paleoFacts'
import type { SpeciesId } from './speciesCatalog'
import { mulberry } from './world/AtlasSystem'
import type { BiomeId } from './world/biomes'

/**
 * (L5·60) Paleobotánica: doce plantas que existieron de verdad. Se encuentran siguiendo sus indicios en cada isla (parajes, destinos,
 * raíces de la mina y arboledas del cielo) y se plantan en los recintos. El orden es estable (se guarda por posición): añadir solo al final.
 */
export const PLANT_IDS = [
  'ginkgo', 'leptocycas', 'araucaria', 'calamites', 'lepidodendron', 'psaronius',
  'metasequoia', 'archaeanthus', 'cycadeoidea', 'glossopteris', 'archaeopteris', 'nypa',
] as const
export type PlantId = (typeof PLANT_IDS)[number]

/** A qué se parece más entre las plantas de hoy (el rótulo está en `plantGroup.*`). */
export type PlantGroup = 'ginkgo' | 'cycad' | 'conifer' | 'horsetail' | 'clubmoss' | 'fern' | 'flower' | 'bennettite' | 'seedfern' | 'progymnosperm' | 'palm'

export interface PlantFacts {
  sci: string
  group: PlantGroup
  /** Edad en millones de años: [más antigua, más reciente]; 0 = sigue viva. */
  ma: readonly [number, number]
  /** Altura máxima estimada en metros; null = no se sabe. */
  metres: number | null
  /** Dónde se han hallado sus fósiles: códigos ISO 3166 de país. */
  at: readonly string[]
  /** Islas del archipiélago donde crece. */
  homes: readonly BiomeId[]
}

const f = (sci: string, group: PlantGroup, from: number, to: number, metres: number | null, at: string, homes: readonly BiomeId[]): PlantFacts =>
  ({ sci, group, ma: [from, to], metres, at: at.split(' '), homes })

export const PLANTS: Readonly<Record<PlantId, PlantFacts>> = {
  // El ginkgo nace de cualquier semilla de las raíces de la mina: no hay que buscarlo.
  ginkgo: f('Ginkgo', 'ginkgo', 170, 0, 35, 'CN GB US', ['golden_grove']),
  leptocycas: f('Leptocycas gracilis', 'cycad', 237, 201, null, 'US CN', ['fern_valley', 'amber_canyon']),
  araucaria: f('Araucaria mirabilis', 'conifer', 165, 155, 100, 'AR', ['ash_peaks', 'fern_valley']),
  calamites: f('Calamites', 'horsetail', 359, 280, 20, 'GB DE US CA', ['tar_marsh']),
  lepidodendron: f('Lepidodendron', 'clubmoss', 359, 252, 30, 'GB US DE CN', ['tar_marsh', 'primordial_canopy']),
  psaronius: f('Psaronius', 'fern', 323, 252, 10, 'DE FR US CN', ['primordial_canopy', 'geothermal_rift']),
  metasequoia: f('Metasequoia', 'conifer', 100, 0, 50, 'CN US CA RU', ['frost_plateau', 'golden_grove']),
  archaeanthus: f('Archaeanthus linnenbergeri', 'flower', 102, 97, null, 'US', ['magnolia_vale']),
  cycadeoidea: f('Cycadeoidea', 'bennettite', 145, 72, null, 'US GB CA', ['ochre_dunes', 'amber_canyon']),
  glossopteris: f('Glossopteris', 'seedfern', 299, 252, 30, 'IN AU ZA AQ BR AR', ['permian_basin']),
  archaeopteris: f('Archaeopteris', 'progymnosperm', 385, 323, 30, 'US CA BE MA', ['mirror_salt', 'geothermal_rift']),
  nypa: f('Nypa', 'palm', 75, 0, 9, 'IN ES EG US BR', ['coral_lagoon', 'twilight_deep']),
}

/** Las que se pueden encontrar en esta edición del juego (la demo solo tiene dos islas). */
export const plantAllowed = (id: PlantId): boolean => id === 'ginkgo' || PLANTS[id].homes.some(demoBiomeAllowed)

/** ¿Llegaron a coincidir en el tiempo esta planta y esta especie? */
export function sameEra(plant: PlantId, id: SpeciesId): boolean {
  const [a, b] = PLANTS[plant].ma
  const [from, to] = PALEO_FACTS[id].ma
  return a >= to && from >= b
}

/** Planta de una arboleda: el recinto guarda su número (1 = ginkgo); 0 = sin plantar. */
export const plantOf = (flora: number): PlantId | null => PLANT_IDS[flora - 1] ?? null
export const floraOf = (id: PlantId): number => PLANT_IDS.indexOf(id) + 1

export interface FloraState {
  /** Plantas encontradas (bits de PLANT_IDS). El ginkgo cuenta siempre. */
  known: number
  /** Indicios reunidos de cada una. */
  clues: number[]
}

export const newFloraState = (): FloraState => ({ known: 1, clues: PLANT_IDS.map(() => 0) })

/** Indicios que hacen falta para dar con una planta en este mundo: los decide su semilla. */
export function cluesNeeded(id: PlantId, seed: number): number {
  const [lo, hi] = PLANT_HUNT.need
  return lo + Math.floor(mulberry((seed ^ Math.imul(PLANT_IDS.indexOf(id) + 1, 0x9e3779b1) ^ PLANT_HUNT.salt) >>> 0)() * (hi - lo + 1))
}

export const knowsPlant = (s: FloraState, id: PlantId): boolean => id === 'ginkgo' || (s.known & (1 << PLANT_IDS.indexOf(id))) !== 0

export function plantCount(s: FloraState): number {
  let n = 0
  for (const id of PLANT_IDS) if (knowsPlant(s, id)) n++
  return n
}

/** La planta de la que hay indicios en una isla: la primera de allí que falte. */
export function plantTrail(s: FloraState, biome: BiomeId): PlantId | null {
  for (const id of PLANT_IDS) if (!knowsPlant(s, id) && PLANTS[id].homes.includes(biome)) return id
  return null
}

/** Suma indicios en una isla. Devuelve la planta si con ellos se ha dado con ella. */
export function followTrail(s: FloraState, biome: BiomeId, clues: number, seed: number): PlantId | null {
  const id = plantTrail(s, biome)
  if (id === null || clues <= 0) return null
  const i = PLANT_IDS.indexOf(id)
  const n = (s.clues[i] ?? 0) + clues
  s.clues[i] = n
  if (n < cluesNeeded(id, seed)) return null
  s.known |= 1 << i
  return id
}

export function parseFlora(v: unknown): FloraState {
  const base = newFloraState()
  const o = asRec(v)
  base.known = posInt(o['known'], 1, 0, (1 << PLANT_IDS.length) - 1) | 1
  const raw = Array.isArray(o['clues']) ? o['clues'] : []
  PLANT_IDS.forEach((_, i) => { base.clues[i] = posInt(raw[i], 0, 0, PLANT_HUNT.need[1] + 99) })
  return base
}
