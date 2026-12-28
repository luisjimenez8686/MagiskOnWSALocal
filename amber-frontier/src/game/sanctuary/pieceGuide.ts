import { DESTINATION, ISLAND, LAB, TERRAIN } from '../config'
import { demoBiomeAllowed } from '../demo'
import { livesIn, SPECIES } from '../speciesCatalog'
import { PLAYABLE_BIOMES, type PlayableBiomeId } from '../world/biomes'
import { islandOf, lairsOf } from '../world/Island'
import { MineField, newMineIsle, type MineIsle } from '../world/Mine'
import { TERRAIN_KINDS } from '../world/TerrainSystem'
import type { LabSystem, SkeletonId } from './Lab'

/**
 * (L5·53) Guía de Búsqueda de Piezas: dónde conviene buscar lo que le falta a un esqueleto en este mundo, con la probabilidad de
 * verdad de cada sitio. Lógica pura.
 */
export type PieceSource = 'buried' | 'pit' | 'bone' | 'lair' | 'tarpit' | 'apex' | 'fossil'

export interface PieceLead {
  source: PieceSource
  biome: PlayableBiomeId
  /** De cada vez que se hace, cuántas trae una pieza de este esqueleto (0–1). */
  chance: number
  /** Galería de la mina (solo `buried`). */
  gallery: number
}

const SOURCES: readonly { source: PieceSource; chance: number; there(biome: PlayableBiomeId, seed: number): boolean }[] = [
  { source: 'pit', chance: DESTINATION.pitSkeleton, there: (b, seed) => lairsOf(b).includes('pit') && hasPit(b, seed) },
  { source: 'bone', chance: TERRAIN.boneSkeleton, there: (b) => TERRAIN_KINDS[b].includes('bone') },
  { source: 'lair', chance: LAB.skeletonChance.destination, there: () => true },
  { source: 'tarpit', chance: LAB.skeletonChance.tarpit, there: (b) => TERRAIN_KINDS[b].includes('tarpit') },
  { source: 'apex', chance: LAB.skeletonChance.boss, there: () => true },
  { source: 'fossil', chance: LAB.skeletonChance.fossil, there: () => true },
]

function hasPit(b: PlayableBiomeId, seed: number): boolean {
  const isle = islandOf(b, seed)
  for (let n = 0; n < ISLAND.regions; n++) if (isle.lairKind(n) === 'pit') return true
  return false
}

/** Galería más alta en la que hay un esqueleto de esta especie aún sin desenterrar, o −1. */
export function buriedAt(id: SkeletonId, biome: PlayableBiomeId, seed: number, isle: MineIsle | undefined): number {
  const f = new MineField(biome, isle ?? newMineIsle(islandOf(biome, seed).seed))
  let best = -1
  for (const b of f.bones) if (b.id === id && f.bonesLeft(b) > 0 && (best < 0 || b.gallery < best)) best = b.gallery
  return best
}

/** Isla donde más conviene buscarlo: en la que vivió, si se puede ir; si no, la primera de las suyas. */
export function pieceHome(id: SkeletonId, open: (b: PlayableBiomeId) => boolean): PlayableBiomeId | null {
  const homes = PLAYABLE_BIOMES.filter((b) => demoBiomeAllowed(b) && livesIn(SPECIES[id], b))
  return homes.find(open) ?? homes[0] ?? null
}

/** Los mejores sitios de una isla para este esqueleto, de más a menos probable. */
export function pieceLeads(id: SkeletonId, biome: PlayableBiomeId, lab: LabSystem, seed: number, isle: MineIsle | undefined, max = 3): PieceLead[] {
  if (lab.complete(id)) return []
  const share = lab.pieceShare(id, biome)
  const out: PieceLead[] = SOURCES.filter((s) => s.there(biome, seed)).map((s) => ({ source: s.source, biome, chance: s.chance * share, gallery: -1 }))
  const gallery = buriedAt(id, biome, seed, isle)
  // Lo enterrado da siempre una pieza de quien está enterrado.
  if (gallery >= 0) out.push({ source: 'buried', biome, chance: 1, gallery })
  return out.sort((a, b) => b.chance - a.chance).slice(0, max)
}
