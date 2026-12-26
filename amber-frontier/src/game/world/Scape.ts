import { ISLAND, SCAPE } from '../config'
import type { Rng } from '../types'
import { mulberry } from './AtlasSystem'
import type { PlayableBiomeId } from './biomes'
import { ISLAND_LENGTH, mod, type Island } from './Island'

/**
 * El paisaje de la isla. A lo largo de la costa se suceden zonas (una arboleda, un claro, un roquedo, una ribera…), cada una
 * con su mezcla de árboles, rocas y matas, y de una a otra se pasa poco a poco. Todo se planta una vez, con la semilla de la
 * isla: el mismo mundo tiene siempre el mismo árbol en el mismo sitio, y ningún tramo se repite. Lógica pura: qué es cada
 * planta y cómo se pinta lo sabe el render (`render/scape/`).
 */
export type ZoneId =
  | 'grove' | 'ferns' | 'glade' | 'crags' | 'shore' | 'mesas' | 'needles' | 'scrub' | 'amber' | 'deadwood' | 'mangrove' | 'reeds' | 'tar'
  | 'pines' | 'snowfield' | 'ice' | 'kelp' | 'reef' | 'sandbar' | 'seeps' | 'basalt' | 'burnt' | 'lava' | 'sulfur' | 'fungi' | 'crystals'
  | 'dunes' | 'oasis' | 'bones' | 'giants' | 'blossom' | 'scaletrees' | 'horsetails' | 'geysers' | 'saltworks' | 'mirror' | 'rosesalt'
  | 'golden' | 'redwoods' | 'mere' | 'lilies' | 'sponges' | 'bonefall'

/** Zonas por isla. */
export const ZONES_PER_BIOME = 5
/** Las cinco de cada isla. El orden es el de los pesos con que cada planta sale en cada una (`render/scape/`). */
export const ZONES: Readonly<Record<PlayableBiomeId, readonly ZoneId[]>> = {
  fern_valley: ['grove', 'ferns', 'glade', 'crags', 'shore'],
  amber_canyon: ['mesas', 'needles', 'scrub', 'amber', 'deadwood'],
  tar_marsh: ['mangrove', 'reeds', 'tar', 'deadwood', 'ferns'],
  frost_plateau: ['pines', 'snowfield', 'ice', 'crags', 'deadwood'],
  coral_lagoon: ['kelp', 'reef', 'sandbar', 'crags', 'seeps'],
  ash_peaks: ['basalt', 'burnt', 'lava', 'sulfur', 'crags'],
  geothermal_rift: ['fungi', 'crystals', 'basalt', 'lava', 'crags'],
  ochre_dunes: ['dunes', 'needles', 'oasis', 'bones', 'scrub'],
  primordial_canopy: ['giants', 'ferns', 'glade', 'fungi', 'shore'],
  magnolia_vale: ['blossom', 'glade', 'shore', 'ferns', 'crags'],
  permian_basin: ['scaletrees', 'horsetails', 'geysers', 'mesas', 'crystals'],
  mirror_salt: ['saltworks', 'crystals', 'mirror', 'rosesalt', 'crags'],
  golden_grove: ['golden', 'redwoods', 'mere', 'glade', 'crags'],
  twilight_deep: ['lilies', 'sponges', 'bonefall', 'crags', 'seeps'],
}

/** Una zona: cuál de las cinco, dónde empieza y cuánto dura (partes de la vuelta a la isla). */
export interface Zone {
  readonly kind: number
  readonly at: number
  readonly span: number
}

/** Algo que crece en el paisaje: lo que ocupa (px) y cuánto sale en cada zona. */
export interface Growth {
  readonly w: number
  readonly at: readonly number[]
  /** Hitos del horizonte: salen solo estas veces en toda la isla, en las zonas que les tocan. */
  readonly few?: number
}

/** Una planta en su sitio: cuál es, su centro (px del plano), su variedad y su turno al dibujar (0–1). */
export interface Planted {
  readonly kind: number
  readonly x: number
  readonly pick: number
  readonly z: number
}

export class Scape {
  readonly zones: readonly Zone[]
  readonly ids: readonly ZoneId[]
  private readonly seed: number

  constructor(isle: Pick<Island, 'seed' | 'biome'>) {
    this.seed = (isle.seed ^ 0x3c6ef35f) >>> 0
    this.ids = ZONES[isle.biome]
    this.zones = drawZones(mulberry(this.seed))
  }

  /** Zona en la que cae `t` (parte de la vuelta). */
  zoneAt(t: number): Zone {
    const q = mod(t, 1)
    for (const z of this.zones) if (mod(q - z.at, 1) < z.span) return z
    return this.zones[0] ?? { kind: 0, at: 0, span: 1 }
  }

  idAt(t: number): ZoneId {
    return this.ids[this.zoneAt(t).kind] ?? 'glade'
  }

  /** Cuánto hay de cada zona en `t`: cerca de un límite, las dos se mezclan. */
  mixAt(t: number, out: number[]): void {
    for (let i = 0; i < ZONES_PER_BIOME; i++) out[i] = 0
    const q = mod(t, 1)
    const n = this.zones.length
    for (let i = 0; i < n; i++) {
      const z = this.zones[i]
      if (!z) continue
      const d = mod(q - z.at, 1)
      if (d >= z.span) continue
      const half = SCAPE.blend / 2
      const next = this.zones[(i + 1) % n]
      const prev = this.zones[(i + n - 1) % n]
      // En el límite manda la mitad cada una; a media transición, ya es toda suya.
      const a = d < half && prev ? 0.5 - (d / half) * 0.5 : 0
      const b = z.span - d < half && next ? 0.5 - ((z.span - d) / half) * 0.5 : 0
      out[z.kind] = 1 - a - b
      if (prev && a > 0) out[prev.kind] = (out[prev.kind] ?? 0) + a
      if (next && b > 0) out[next.kind] = (out[next.kind] ?? 0) + b
      return
    }
  }

  /**
   * Planta un plano de `length` px. `salt` separa unos planos de otros y `gap` es lo que se deja entre una cosa y la siguiente en cada zona,
   * en anchos de lo plantado (menos de 1 = se solapan).
   */
  plant(length: number, salt: number, kinds: readonly Growth[], gap: readonly number[]): Planted[] {
    const rng = mulberry((this.seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0)
    const mix: number[] = []
    const out: Planted[] = []
    const kept: (readonly [number, number])[] = []
    kinds.forEach((k, kind) => {
      for (let i = 0; i < (k.few ?? 0); i++) {
        const x = this.site(length, k, kept, rng)
        if (x === null) return
        kept.push([x - k.w * 0.3, x + k.w * 0.3])
        out.push({ kind, x, pick: rng(), z: rng() })
      }
    })
    let last = -1
    for (let x = rng() * 24; x < length;) {
      this.mixAt(x / length, mix)
      const kind = this.draw(kinds, mix, last, rng)
      if (kind < 0) {
        x += 24
        continue
      }
      last = kind
      const w = kinds[kind]?.w ?? 24
      let air = 0
      for (let i = 0; i < ZONES_PER_BIOME; i++) air += (gap[i] ?? 1) * (mix[i] ?? 0)
      const c = x + w / 2
      const pick = rng()
      const z = rng()
      x += w * air * (0.7 + rng() * 0.6)
      if (c + w * 0.4 > length + 12 || kept.some(([a, b]) => c > a && c < b)) continue
      out.push({ kind, x: Math.round(c), pick, z })
    }
    return out
  }

  /** Sitio para un hito: en una de sus zonas y lejos de los demás. */
  private site(length: number, k: Growth, kept: readonly (readonly [number, number])[], rng: Rng): number | null {
    const mine = this.zones.filter((z) => (k.at[z.kind] ?? 0) > 0)
    for (let i = 0; i < 40; i++) {
      const z = mine[Math.floor(rng() * mine.length)]
      if (!z) return null
      const x = Math.round(mod(z.at + z.span * (0.25 + rng() * 0.5), 1) * length)
      if (x > k.w / 2 && x < length - k.w / 2 && kept.every(([a, b]) => x < a - k.w || x > b + k.w)) return x
    }
    return null
  }

  /** Sortea qué sale; lo último que ha salido, la mitad de probable. */
  private draw(kinds: readonly Growth[], mix: readonly number[], last: number, rng: Rng): number {
    let total = 0
    const weight = (i: number): number => {
      const k = kinds[i]
      if (!k || k.few) return 0
      let w = 0
      for (let j = 0; j < ZONES_PER_BIOME; j++) w += (k.at[j] ?? 0) * (mix[j] ?? 0)
      return i === last ? w * 0.5 : w
    }
    for (let i = 0; i < kinds.length; i++) total += weight(i)
    if (total <= 0) return -1
    let r = rng() * total
    for (let i = 0; i < kinds.length; i++) {
      r -= weight(i)
      if (r < 0) return i
    }
    return -1
  }
}

/** Reparte la vuelta entre diez y doce zonas de largo distinto: salen las cinco, y nunca dos iguales seguidas (tampoco al cerrar). */
function drawZones(rng: Rng): Zone[] {
  const [lo, hi] = SCAPE.zones
  const n = lo + Math.floor(rng() * (hi - lo + 1))
  const kinds: number[] = []
  for (;;) {
    kinds.length = 0
    while (kinds.length < n) {
      const bag = Array.from({ length: ZONES_PER_BIOME }, (_, i) => i)
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1))
        const a = bag[i] ?? 0
        bag[i] = bag[j] ?? 0
        bag[j] = a
      }
      kinds.push(...bag)
    }
    kinds.length = n
    if (kinds.every((k, i) => k !== kinds[(i + 1) % n])) break
  }
  const len = kinds.map(() => 1 + (rng() * 2 - 1) * SCAPE.uneven)
  const total = len.reduce((a, b) => a + b, 0)
  let at = rng()
  return kinds.map((kind, i) => {
    const span = (len[i] ?? 1) / total
    const z = { kind, at: mod(at, 1), span }
    at += span
    return z
  })
}

const scapes = new WeakMap<Island, Scape>()
/** El paisaje de una isla (se guarda mientras se use la isla). */
export function scapeOf(isle: Island): Scape {
  let s = scapes.get(isle)
  if (!s) scapes.set(isle, (s = new Scape(isle)))
  return s
}

/**
 * Parte de la vuelta que corresponde a la zona que se ve en el centro de una vista de `width` px cuyo borde izquierdo está en `x`
 * (px del mundo): la del plano medio, que es el que da carácter al paisaje.
 */
export function zoneSpot(x: number, width: number): number {
  return mod(x * SCAPE.plane.mid + width / 2, ISLAND_LENGTH * SCAPE.plane.mid) / (ISLAND_LENGTH * SCAPE.plane.mid)
}

/** Largo en px de un plano del paisaje: el de la isla a su velocidad. */
export function planeLength(plane: keyof typeof SCAPE.plane): number {
  return Math.round(ISLAND.region * ISLAND.regions * SCAPE.plane[plane])
}
