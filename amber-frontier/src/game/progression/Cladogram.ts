import { CLADE } from '../config'
import { PLAN_OF, SPECIES_IDS, type SpeciesId } from '../speciesCatalog'

/**
 * (L4·55) Cladograma evolutivo: las 108 especies en ocho ramas. Estudiar la mitad de una rama, y luego la rama
 * entera, da bonos permanentes que se suman. Lógica pura: GameWorld decide qué especies están estudiadas.
 */
export const CLADE_IDS = ['theropod', 'sauropod', 'ceratopsian', 'thyreophoran', 'ornithopod', 'pterosaur', 'marine', 'permian'] as const
export type CladeId = (typeof CLADE_IDS)[number]

/** Con pico y cadera de ave que andan a dos patas: los hadrosaurios y sus parientes pequeños. */
const ORNITHOPODS: ReadonlySet<SpeciesId> = new Set<SpeciesId>([
  'parasaurolophus', 'iguanodon', 'corythosaurus', 'edmontosaurus', 'ouranosaurus', 'maiasaura', 'lambeosaurus',
  'leaellynasaura', 'ugrunaaluk', 'muttaburrasaurus',
])
/** Los de cabeza de domo son el grupo hermano de los ceratopsios (juntos, los marginocéfalos). */
const DOMES: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['pachycephalosaurus', 'prenocephale', 'alaskacephale'])

export function cladeOf(id: SpeciesId): CladeId {
  if (ORNITHOPODS.has(id)) return 'ornithopod'
  if (DOMES.has(id)) return 'ceratopsian'
  const plan = PLAN_OF[id]
  switch (plan) {
    case 'sauropod': case 'ceratopsian': case 'thyreophoran': case 'pterosaur': return plan
    case 'marine': case 'fish': return 'marine'
    case 'crocodilian': case 'synapsid': return 'permian'
    // Los planeadores emplumados y los bípedos de pico sin dientes también son terópodos.
    case 'glider': case 'biped': return 'theropod'
  }
}

/** Especies de cada rama, en el orden del catálogo. */
export const CLADE_SPECIES: Readonly<Record<CladeId, readonly SpeciesId[]>> = (() => {
  const out: Record<CladeId, SpeciesId[]> = { theropod: [], sauropod: [], ceratopsian: [], thyreophoran: [], ornithopod: [], pterosaur: [], marine: [], permian: [] }
  for (const id of SPECIES_IDS) out[cladeOf(id)].push(id)
  return out
})()

/** Especie que da la cara por cada rama. */
export const CLADE_FACE: Readonly<Record<CladeId, SpeciesId>> = {
  theropod: 'trex', sauropod: 'brachiosaurus', ceratopsian: 'triceratops', thyreophoran: 'stegosaurus',
  ornithopod: 'parasaurolophus', pterosaur: 'pteranodon', marine: 'mosasaurus', permian: 'dimetrodon',
}

export type CladeBonus = 'atk' | 'hp' | 'crit' | 'def' | 'funds' | 'xp' | 'dna' | 'hatch'
export const CLADE_BONUS: Readonly<Record<CladeId, CladeBonus>> = {
  theropod: 'atk', sauropod: 'hp', ceratopsian: 'crit', thyreophoran: 'def', ornithopod: 'funds', pterosaur: 'xp', marine: 'dna', permian: 'hatch',
}

export type CladeFx = Record<CladeBonus, number>
export const newCladeFx = (): CladeFx => ({ atk: 0, hp: 0, crit: 0, def: 0, funds: 0, xp: 0, dna: 0, hatch: 0 })

/** Escalón de una rama: 0 (empezada), 1 (la mitad) o 2 (completa). */
export type CladeTier = 0 | 1 | 2
export function cladeTier(have: number, total: number): CladeTier {
  return total > 0 && have >= total ? 2 : have >= Math.ceil(total * CLADE.half) ? 1 : 0
}

/** Bono de una rama en un escalón. */
export function cladeBonusAt(id: CladeId, tier: CladeTier): number {
  return CLADE.step[CLADE_BONUS[id]] * tier
}

/** Recuento de una rama, y de todas a la vez en listas reutilizadas (una vez por segundo, sin asignar). */
export class Cladogram {
  readonly have: Record<CladeId, number> = { theropod: 0, sauropod: 0, ceratopsian: 0, thyreophoran: 0, ornithopod: 0, pterosaur: 0, marine: 0, permian: 0 }
  readonly fx: CladeFx = newCladeFx()

  tier(id: CladeId): CladeTier {
    return cladeTier(this.have[id], CLADE_SPECIES[id].length)
  }

  /** Suma de escalones de todas las ramas (0–16). */
  get steps(): number {
    let n = 0
    for (const id of CLADE_IDS) n += this.tier(id)
    return n
  }

  /** Ramas con al menos ese escalón. */
  atLeast(tier: CladeTier): number {
    let n = 0
    for (const id of CLADE_IDS) if (this.tier(id) >= tier) n++
    return n
  }

  /** Vuelve a contar; devuelve la rama que acaba de subir de escalón (la última, si son varias) o null. */
  refresh(studied: (id: SpeciesId) => boolean): CladeId | null {
    let up: CladeId | null = null
    for (const b of Object.values(CLADE_BONUS)) this.fx[b] = 0
    for (const id of CLADE_IDS) {
      const before = this.tier(id)
      let n = 0
      for (const s of CLADE_SPECIES[id]) if (studied(s)) n++
      this.have[id] = n
      const now = this.tier(id)
      if (now > before) up = id
      this.fx[CLADE_BONUS[id]] += cladeBonusAt(id, now)
    }
    return up
  }
}

/** Especies de una rama por edad geológica y, dentro de ella, por el orden del catálogo. */
export function cladeOrder(ids: readonly SpeciesId[], age: (id: SpeciesId) => number): SpeciesId[] {
  return ids.map((id, i) => ({ id, i, a: age(id) })).sort((x, y) => x.a - y.a || x.i - y.i).map((x) => x.id)
}
