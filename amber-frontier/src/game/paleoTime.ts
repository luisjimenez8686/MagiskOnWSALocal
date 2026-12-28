import { PALEO_FACTS, TIMELINE, TIMELINE_START } from './paleoFacts'
import { PLANT_IDS, PLANTS, sameEra, type PlantId } from './paleoFlora'
import { SPECIES_IDS, type SpeciesId } from './speciesCatalog'

/**
 * (L5·55) La línea del tiempo del Álbum: del Devónico al final del Cretácico, con quién vivía en cada momento y quién coincidió
 * de verdad con quién. Lógica pura.
 */
export const TIME_FROM = TIMELINE_START
export const TIME_TO = 66
/**
 * Antes del Pérmico solo vivieron dos de las 108: esa parte ocupa poco sitio y el resto se reparte a escala. Cada tramo va
 * de una edad a otra (en millones de años) y ocupa su parte del ancho.
 */
const BEND = 299
const EARLY = 0.08

/** Sitio de una edad en la barra: 0 = la más antigua, 1 = el final del Cretácico. */
export function timeSpot(ma: number): number {
  const m = Math.min(TIME_FROM, Math.max(TIME_TO, ma))
  return m > BEND ? (EARLY * (TIME_FROM - m)) / (TIME_FROM - BEND) : EARLY + ((1 - EARLY) * (BEND - m)) / (BEND - TIME_TO)
}

/** Edad (en millones de años, sin decimales) que hay en un punto de la barra. */
export function timeAt(spot: number): number {
  const s = Math.min(1, Math.max(0, spot))
  return Math.round(s < EARLY ? TIME_FROM - (s / EARLY) * (TIME_FROM - BEND) : BEND - ((s - EARLY) / (1 - EARLY)) * (BEND - TIME_TO))
}

export type PeriodKey = (typeof TIMELINE)[number][0]
/** Periodo de una edad; en la frontera, el más reciente (el final del Cretácico es aún Cretácico). */
export function periodAt(ma: number): PeriodKey {
  if (ma <= TIME_TO) return 'cretaceous'
  for (const [name, from, to] of TIMELINE) if (ma <= from && ma > to) return name
  return 'devonian'
}

export const aliveAt = (ma: number, pool: readonly SpeciesId[] = SPECIES_IDS): SpeciesId[] =>
  pool.filter((id) => PALEO_FACTS[id].ma[0] >= ma && PALEO_FACTS[id].ma[1] <= ma)

export const plantsAt = (ma: number): PlantId[] => PLANT_IDS.filter((id) => PLANTS[id].ma[0] >= ma && PLANTS[id].ma[1] <= ma)

/** Cuántas de `pool` vivían en cada una de las `n` rayas en que se parte la barra. */
export function crowd(n: number, pool: readonly SpeciesId[] = SPECIES_IDS): number[] {
  return Array.from({ length: n }, (_, i) => {
    const ma = timeAt((i + 0.5) / n)
    return aliveAt(ma, pool).length
  })
}

/** El momento con más especies del catálogo vivas a la vez, para empezar por algo que ver. */
export function busiest(pool: readonly SpeciesId[] = SPECIES_IDS): number {
  let best = TIME_TO
  let most = -1
  for (let ma = TIME_TO; ma <= TIME_FROM; ma++) {
    const n = aliveAt(ma, pool).length
    if (n > most) {
      most = n
      best = ma
    }
  }
  return best
}

export interface Contemporary {
  id: SpeciesId
  /** Millones de años que coincidieron. */
  shared: number
  /** Además se han hallado en el mismo país. */
  near: boolean
}

/** Con quién compartió el mundo: primero los del mismo país y, entre ellos, los que más tiempo coincidieron. */
export function contemporaries(id: SpeciesId, pool: readonly SpeciesId[] = SPECIES_IDS): Contemporary[] {
  const a = PALEO_FACTS[id]
  const out: Contemporary[] = []
  for (const other of pool) {
    if (other === id) continue
    const b = PALEO_FACTS[other]
    const from = Math.min(a.ma[0], b.ma[0])
    const to = Math.max(a.ma[1], b.ma[1])
    if (from < to) continue
    out.push({ id: other, shared: from - to, near: a.at.some((c) => b.at.includes(c)) })
  }
  return out.sort((x, y) => Number(y.near) - Number(x.near) || y.shared - x.shared)
}

export const plantsWith = (id: SpeciesId): PlantId[] => PLANT_IDS.filter((p) => sameEra(p, id))
