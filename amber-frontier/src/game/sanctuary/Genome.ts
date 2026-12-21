import { GENOME } from '../config'
import { asRec } from '../ExpeditionSystem'
import { perSpecies, SPECIES, SPECIES_IDS, type SpeciesId } from '../speciesCatalog'
import { t, type TranslationKey } from '../../i18n'

/** (16) Morfos raros. `normal` no se guarda: los recintos cuentan solo los 4 especiales. */
export type MorphId = 'normal' | 'albino' | 'melanistic' | 'amber_gold' | 'feathered'
export const MORPH_IDS: readonly MorphId[] = ['normal', 'albino', 'melanistic', 'amber_gold', 'feathered']
/** Morfos especiales en el orden de `EnclosureState.morphs` y de los bits del sello del Álbum. */
export const SPECIAL_MORPHS: readonly MorphId[] = ['albino', 'melanistic', 'amber_gold', 'feathered']

export function morphName(m: MorphId): string {
  return t(`morph.${m}` as TranslationKey)
}

/** (18) Rasgos genómicos. */
export type TraitId = 'resilient' | 'social' | 'bright' | 'efficient' | 'docile' | 'vigorous' | 'pack' | 'glow' | 'silent'
/** (L3·10) Vigoroso, Instinto de Manada, Bioluminiscente y Cazador Silencioso se suman a los 5 de antes. */
export const TRAIT_IDS: readonly TraitId[] = ['docile', 'bright', 'social', 'resilient', 'efficient', 'vigorous', 'pack', 'glow', 'silent']

/** Huecos de rasgo según la pureza (50 / 75 / 100 %). */
export function slotsFor(purity: number): number {
  return (purity >= GENOME.slot1 ? 1 : 0) + (purity >= GENOME.slot2 ? 1 : 0) + (purity >= GENOME.slot3 ? 1 : 0)
}

export function traitName(id: TraitId): string {
  return t(`trait.${id}.name` as TranslationKey)
}
export function traitText(id: TraitId): string {
  return t(`trait.${id}.text` as TranslationKey)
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

  /** Especies con algo de pureza (para la Tableta). */
  get started(): number {
    let n = 0
    for (const id of SPECIES_IDS) if (this.state[id].purity > 0) n++
    return n
  }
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
      if (typeof x === 'string' && (TRAIT_IDS as readonly string[]).includes(x) && !base[id].traits.includes(x as TraitId)) base[id].traits.push(x as TraitId)
    }
    base[id].traits.length = Math.min(base[id].traits.length, slotsFor(base[id].purity))
  }
  return base
}
