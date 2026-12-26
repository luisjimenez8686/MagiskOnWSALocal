import { OBSERVATORY, SKY, THERMAL, ZIPLINE } from '../config'
import type { SpeciesId } from '../speciesCatalog'
import { mulberry } from './AtlasSystem'
import { flyersOf, type SkyField } from './Sky'

/**
 * (L5·15, 16, 18) Lo que hay entre los pilares del cielo: columnas de aire caliente que suben por el vacío, nidos
 * escondidos en las cornisas a los que solo se llega volando, el observatorio que se puede restaurar y las tirolinas que
 * quedan tendidas cuando una altura tiene todos sus puentes. Sale de la semilla con su propia racha de suertes: los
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

export interface Heights {
  readonly thermals: readonly Thermal[]
  /** Altura en la que están las ruinas del observatorio. */
  readonly dome: number
  /** Postes de la tirolina de cada altura, de oeste a este. */
  readonly masts: readonly (readonly number[])[]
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
  // Dos postes por cima, a un paso de cada borde: el cable pasa por encima de los puentes.
  const masts = f.rows.map((r) => r.peaks.flatMap((p, i) => [...(i > 0 ? [p.x - p.w / 2 + 34] : []), ...(i < r.peaks.length - 1 ? [p.x + p.w / 2 - 34] : [])]))
  return { thermals, dome, masts }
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

/** (L5·18) Con todos los puentes de una altura tendidos, queda puesta la tirolina de regreso. */
export function zipped(f: SkyField, tier: number): boolean {
  if (tier >= f.isle.high) return false
  for (let g = 0; g < f.row(tier).peaks.length - 1; g++) if (f.bridge(tier, g) < 100) return false
  return true
}

/** Poste en el que acaba la tirolina en la cima del helicóptero, viniendo del oeste (`face` 1) o del este (−1). */
export function landing(f: SkyField, tier: number, face: 1 | -1): number {
  const r = f.row(tier)
  const p = r.peaks[r.home]
  return p ? p.x - face * (p.w / 2 - 34) : r.pad
}

/** Alto del cable de la tirolina sobre el suelo en un punto (px); 0 donde no hay. En la cima del helicóptero no pasa. */
export function cableAt(f: SkyField, tier: number, x: number): number {
  const m = f.heights.masts[tier]
  if (!m) return 0
  const west = landing(f, tier, 1)
  const east = landing(f, tier, -1)
  if (x > west && x < east) return 0
  for (let i = 1; i < m.length; i++) {
    const a = m[i - 1] ?? 0
    const b = m[i] ?? 0
    if (x < a || x > b || (a === west && b === east)) continue
    const u = (x - a) / Math.max(1, b - a)
    const from = a === east ? ZIPLINE.low : ZIPLINE.mast
    const to = b === west ? ZIPLINE.low : ZIPLINE.mast
    return from + (to - from) * u - 4 * u * (1 - u) * ZIPLINE.sag * Math.min(1, (b - a) / 420)
  }
  return 0
}
