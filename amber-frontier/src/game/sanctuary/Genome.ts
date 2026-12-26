import { GENOME } from '../config'
import { asRec } from '../ExpeditionSystem'
import { perSpecies, SPECIES, SPECIES_IDS, type SpeciesId } from '../speciesCatalog'
import { t } from '../../i18n'
import type { PlayableBiomeId } from '../world/biomes'

/** (16) Morfos raros. `normal` no se guarda: los recintos cuentan solo los especiales. (L4·51) El quinto es el mítico. */
export type MorphId = 'normal' | 'albino' | 'melanistic' | 'amber_gold' | 'feathered' | 'amber_crystal'
export const MORPH_IDS: readonly MorphId[] = ['normal', 'albino', 'melanistic', 'amber_gold', 'feathered', 'amber_crystal']
/** Morfos especiales en el orden de `EnclosureState.morphs` y de los bits del sello del Álbum: añadir solo al final. */
export const SPECIAL_MORPHS: readonly MorphId[] = ['albino', 'melanistic', 'amber_gold', 'feathered', 'amber_crystal']
/** Los que salen en una tirada normal y los que pide el refinado: el Ámbar Cristalino va aparte. */
export const COMMON_MORPHS: readonly MorphId[] = SPECIAL_MORPHS.slice(0, 4)
export const COMMON_MORPH_MASK = (1 << COMMON_MORPHS.length) - 1

/** (L4·52) Adaptaciones regionales: marcas de quien se incubó con el clima de otra isla. El orden es estable. */
export const REGION_IDS = ['polar', 'basalt', 'luminous'] as const
export type RegionId = (typeof REGION_IDS)[number]
const REGION_OF: Readonly<Partial<Record<PlayableBiomeId, RegionId>>> = {
  frost_plateau: 'polar', ash_peaks: 'basalt', coral_lagoon: 'luminous', geothermal_rift: 'luminous',
  golden_grove: 'polar', twilight_deep: 'luminous',
}
/** Adaptación que puede salir al incubar `id` con la Cámara en `chamber` (null en su isla de origen o sin sintonizar). */
export function regionFor(id: SpeciesId, chamber: PlayableBiomeId | null): RegionId | null {
  return chamber === null || SPECIES[id].biome === chamber ? null : REGION_OF[chamber] ?? null
}
export function regionName(r: RegionId): string {
  return t(`region.${r}.name`)
}

/** Cuántos bits hay puestos (sellos de morfo o de adaptación). */
export function bits(mask: number): number {
  let n = 0
  for (let m = mask; m > 0; m >>>= 1) n += m & 1
  return n
}

export function morphName(m: MorphId): string {
  return t(`morph.${m}`)
}

/** (18) Rasgos genómicos. */
export type TraitId = 'resilient' | 'social' | 'bright' | 'efficient' | 'docile' | 'vigorous' | 'pack' | 'glow' | 'silent'
  | 'alpinist' | 'amphibian' | 'majestic' | 'quickhatch' | 'livingfossil' | 'poise'
/**
 * (L3·10) Vigoroso, Instinto de Manada, Bioluminiscente y Cazador Silencioso se suman a los 5 de antes; (L4·54) y
 * Alpinista, Anfibio, Majestuoso, Incubación Rápida, Fósil Vivo y Aplomo.
 */
export const TRAIT_IDS: readonly TraitId[] = ['docile', 'bright', 'social', 'resilient', 'efficient', 'vigorous', 'pack', 'glow', 'silent',
  'alpinist', 'amphibian', 'majestic', 'quickhatch', 'livingfossil', 'poise']
/** (L4·54) Islas altas o frías donde rinde el Alpinista. */
export const HIGH_BIOMES: ReadonlySet<PlayableBiomeId> = new Set<PlayableBiomeId>(['frost_plateau', 'ash_peaks', 'mirror_salt'])

/** Huecos de rasgo según la pureza (50 / 75 / 100 %). */
export function slotsFor(purity: number): number {
  return (purity >= GENOME.slot1 ? 1 : 0) + (purity >= GENOME.slot2 ? 1 : 0) + (purity >= GENOME.slot3 ? 1 : 0)
}

export function traitName(id: TraitId): string {
  return t(`trait.${id}.name`)
}
export function traitText(id: TraitId): string {
  return t(`trait.${id}.text`)
}

export interface GenomeEntry {
  /** Pureza 0–100 %. */
  purity: number
  traits: TraitId[]
}
export type GenomeState = Record<SpeciesId, GenomeEntry>

export function newGenome(): GenomeState {
  return perSpecies(() => ({ purity: 0, traits: [] }))
}

/** Pureza genómica por especie: crece con cada muestra de ADN y abre rasgos en los tiers 50 y 100. */
export class GenomeSystem {
  constructor(public state: GenomeState) {}

  purity(id: SpeciesId): number {
    return this.state[id].purity
  }

  /** Tier alcanzado (0, 25, 50, 75 o 100). */
  tier(id: SpeciesId): number {
    const p = this.state[id].purity
    let tier = 0
    for (const v of GENOME.tiers) if (p >= v) tier = v
    return tier
  }

  /** Suma ADN; devuelve el tier nuevo si se cruza uno (o 0). */
  addDna(id: SpeciesId, samples: number): number {
    const e = this.state[id]
    const before = this.tier(id)
    e.purity = Math.min(100, e.purity + samples * GENOME.perDna * (9 / SPECIES[id].dnaForEgg))
    const after = this.tier(id)
    return after > before ? after : 0
  }

  slots(id: SpeciesId): number {
    return slotsFor(this.state[id].purity)
  }

  /** Especies con el rasgo (para bonos globales). */
  count(trait: TraitId, filter: (id: SpeciesId) => boolean): number {
    let n = 0
    for (const id of SPECIES_IDS) if (this.state[id].traits.includes(trait) && filter(id)) n++
    return n
  }

  has(id: SpeciesId, trait: TraitId): boolean {
    return this.state[id].traits.includes(trait)
  }

  /** Activa o quita un rasgo (si hay hueco). Devuelve true si cambió. */
  toggle(id: SpeciesId, trait: TraitId): boolean {
    const list = this.state[id].traits
    const i = list.indexOf(trait)
    if (i >= 0) {
      list.splice(i, 1)
      return true
    }
    if (list.length >= this.slots(id)) return false
    list.push(trait)
    return true
  }

  /** (L4·53) Pone de golpe una combinación guardada (los rasgos que quepan). Devuelve true si cambió algo. */
  apply(id: SpeciesId, traits: readonly TraitId[]): boolean {
    const list = this.state[id].traits
    const n = Math.min(traits.length, this.slots(id))
    if (n === 0 || (list.length === n && traits.slice(0, n).every((x) => list.includes(x)))) return false
    list.length = 0
    for (let i = 0; i < n; i++) {
      const x = traits[i]
      if (x) list.push(x)
    }
    return true
  }

  /** Especies con algo de pureza (para la Tableta). */
  get started(): number {
    let n = 0
    for (const id of SPECIES_IDS) if (this.state[id].purity > 0) n++
    return n
  }
}

export function isTraitId(v: unknown): v is TraitId {
  return typeof v === 'string' && (TRAIT_IDS as readonly string[]).includes(v)
}

export function parseGenome(v: unknown): GenomeState {
  const base = newGenome()
  const o = asRec(v)
  for (const id of SPECIES_IDS) {
    const e = asRec(o[id])
    const p = e['purity']
    base[id].purity = typeof p === 'number' && Number.isFinite(p) ? Math.min(100, Math.max(0, p)) : 0
    const tr = Array.isArray(e['traits']) ? e['traits'] : []
    for (const x of tr) {
      if (isTraitId(x) && !base[id].traits.includes(x)) base[id].traits.push(x)
    }
    base[id].traits.length = Math.min(base[id].traits.length, slotsFor(base[id].purity))
  }
  return base
}
