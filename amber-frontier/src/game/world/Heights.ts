import { OBSERVATORY, SKY, THERMAL, ZIPLINE } from '../config'
import type { SpeciesId } from '../speciesCatalog'
import { mulberry } from './AtlasSystem'
import { flyersOf, type SkyField } from './Sky'

/**
 * (L5·15, 16, 18) Lo que hay entre los pilares del cielo: columnas de aire caliente que suben por el vacío, nidos
 * escondidos en las cornisas a los que solo se llega volando, el observatorio que se puede restaurar y cómo se cruza cada
 * vacío: por un puente colgante o por un canopy. Sale de la semilla con su propia racha de suertes: los
 * pilares de siempre no se mueven. Lógica pura.
 */
export interface Thermal {
  readonly tier: number
  /** Vacío en el que sube (el que hay entre la cima `gap` y la siguiente) y x de su eje. */
  readonly gap: number
  readonly x: number
  /** Cornisa con el nido: en qué cima, a qué lado de ella (1 = al este) y de qué especie. */
  readonly peak: number
  readonly side: 1 | -1
  readonly species: SpeciesId
}

/** Cómo se cruza un vacío. Nunca de las dos maneras. */
export type Way = 'bridge' | 'zip'

/** Un canopy: el cable va de la torre del oeste a la del este. */
export interface Cable {
  readonly gap: number
  readonly west: number
  readonly east: number
}

export interface Heights {
  readonly thermals: readonly Thermal[]
  /** Altura en la que están las ruinas del observatorio. */
  readonly dome: number
  /** De cada altura, cómo se cruza cada vacío (se van alternando) y dónde están sus canopys. */
  readonly ways: readonly (readonly Way[])[]
  readonly cables: readonly (readonly Cable[])[]
}

export function heightsOf(f: SkyField): Heights {
  const rng = mulberry((f.isle.seed ^ 0x6b43a9b5) >>> 0)
  const flyers = flyersOf(f.biome)
  const thermals: Thermal[] = []
  const dome = OBSERVATORY.tiers[Math.floor(rng() * OBSERVATORY.tiers.length)] ?? 3
  let turn = Math.floor(rng() * flyers.length)
  for (let tier = THERMAL.from; tier < SKY.levels; tier++) {
    const gaps = f.row(tier).peaks.length - 1
    const n = Math.min(gaps, rng() < 0.5 ? 1 : 2)
    const used: number[] = []
    for (let k = 0, tries = 0; k < n && tries < 20; tries++) {
      const gap = Math.floor(rng() * gaps)
      if (used.includes(gap)) continue
      used.push(gap)
      k++
      const [a, b] = f.gap(tier, gap)
      const side: 1 | -1 = rng() < 0.5 ? 1 : -1
      thermals.push({
        tier,
        gap,
        x: Math.round((a + b) / 2 + (rng() - 0.5) * 40),
        peak: side === 1 ? gap : gap + 1,
        side,
        species: flyers[turn++ % flyers.length] ?? 'pteranodon',
      })
    }
  }
  // Un vacío se cruza por puente, el siguiente por canopy, y así. Con cuál se empieza lo dice la semilla, en su propia racha.
  const coin = mulberry((f.isle.seed ^ 0x39d1c7e3) >>> 0)
  const ways = f.rows.map((r) => {
    const odd = coin() < 0.5 ? 0 : 1
    return r.peaks.slice(1).map((_, g): Way => (g % 2 === odd ? 'zip' : 'bridge'))
  })
  const cables = ways.map((row, tier) => row.flatMap((way, gap): Cable[] => {
    if (way !== 'zip') return []
    const [a, b] = f.gap(tier, gap)
    return [{ gap, west: Math.round(a) - ZIPLINE.stand, east: Math.round(b) + ZIPLINE.stand }]
  }))
  return { thermals, dome, ways, cables }
}

/** Dónde está el nido de una corriente: x de la cornisa. */
export function ledgeX(f: SkyField, q: Thermal): number {
  const p = f.peak(q.tier, q.peak)
  return p ? p.x + q.side * (p.w / 2 - THERMAL.ledge) : 0
}

/** Lo que empuja el aire en un punto del vuelo (1 = nada). */
export function draft(f: SkyField, tier: number, x: number): number {
  for (const q of f.heights.thermals) if (q.tier === tier && Math.abs(x - q.x) < THERMAL.half) return THERMAL.boost
  return 1
}

/** (L5·18) Cómo se cruza un vacío. */
export const wayOf = (f: SkyField, tier: number, gap: number): Way => f.heights.ways[tier]?.[gap] ?? 'bridge'

/** Cuántos canopys hay ya tendidos en una altura. */
export function cablesUp(f: SkyField, tier: number): number {
  let n = 0
  if (tier < f.isle.high) for (const q of f.heights.cables[tier] ?? []) if (f.bridge(tier, q.gap) >= 100) n++
  return n
}

/** Alto del cable de un canopy sobre el suelo (px) en un punto; `top`: alto en las torres; `taut` 0–1: lo tenso que está ya. */
export function cableAt(q: Cable, x: number, top: number = ZIPLINE.mast, taut = 1): number {
  const len = q.east - q.west
  const u = Math.max(0, Math.min(1, (x - q.west) / Math.max(1, len)))
  return top - 4 * u * (1 - u) * (ZIPLINE.sag + ZIPLINE.slack * (1 - taut)) * Math.min(1, len / 400)
}
