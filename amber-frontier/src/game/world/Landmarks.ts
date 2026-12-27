import { ISLAND, LANDMARK, WONDER } from '../config'
import type { PlayableBiomeId } from './biomes'
import { around, ISLAND_LENGTH, type Island } from './Island'

/**
 * Parajes de la isla: lugares que el equipo encuentra entre estación y estación, siempre en el mismo sitio
 * (`world/Island.ts`). Unos son frecuentes y otros raros; pasar por uno deja algo de ADN y fondos, y la primera vez queda
 * anotado en el Atlas. Lógica pura: el render solo lee `spots`.
 */
export type LandmarkKind =
  | 'log' | 'spring' | 'arch' | 'boneyard' | 'grove' | 'nests' | 'camp' | 'outcrop' | 'tracks' | 'pools' | 'lookout' | 'pillars'
  | 'reef' | 'kelp' | 'bow' | 'clams' | 'skeleton' | 'vents' | 'sponges'

/** Los seis de cada isla, de más a menos frecuente. El orden se guarda en el Atlas: no se cambia. */
export const LANDMARKS: Readonly<Record<PlayableBiomeId, readonly LandmarkKind[]>> = {
  fern_valley: ['log', 'spring', 'nests', 'grove', 'camp', 'boneyard'],
  amber_canyon: ['arch', 'tracks', 'outcrop', 'boneyard', 'lookout', 'spring'],
  tar_marsh: ['log', 'grove', 'pools', 'lookout', 'boneyard', 'camp'],
  frost_plateau: ['pillars', 'spring', 'boneyard', 'camp', 'arch', 'outcrop'],
  coral_lagoon: ['reef', 'kelp', 'clams', 'vents', 'bow', 'skeleton'],
  ash_peaks: ['pillars', 'pools', 'log', 'tracks', 'outcrop', 'nests'],
  geothermal_rift: ['pools', 'pillars', 'arch', 'outcrop', 'boneyard', 'spring'],
  ochre_dunes: ['arch', 'boneyard', 'tracks', 'nests', 'camp', 'pillars'],
  primordial_canopy: ['grove', 'log', 'lookout', 'spring', 'nests', 'outcrop'],
  magnolia_vale: ['grove', 'nests', 'spring', 'tracks', 'log', 'lookout'],
  permian_basin: ['pillars', 'boneyard', 'pools', 'tracks', 'arch', 'camp'],
  mirror_salt: ['pillars', 'pools', 'tracks', 'boneyard', 'arch', 'camp'],
  golden_grove: ['grove', 'log', 'spring', 'nests', 'camp', 'tracks'],
  twilight_deep: ['sponges', 'skeleton', 'vents', 'reef', 'clams', 'bow'],
}
/** La maravilla de cada isla: solo hay una en todo el archipiélago. */
export type WonderKind = 'veil' | 'amberRiver' | 'flames' | 'iceVault' | 'jellies' | 'lavafall' | 'crystalHall' | 'oasis' | 'motherTree' | 'lilies' | 'geyser' | 'prism' | 'goldenElder' | 'lilyRaft'
export const WONDERS: Readonly<Record<PlayableBiomeId, WonderKind>> = {
  fern_valley: 'veil',
  amber_canyon: 'amberRiver',
  tar_marsh: 'flames',
  frost_plateau: 'iceVault',
  coral_lagoon: 'jellies',
  ash_peaks: 'lavafall',
  geothermal_rift: 'crystalHall',
  ochre_dunes: 'oasis',
  primordial_canopy: 'motherTree',
  magnolia_vale: 'lilies',
  permian_basin: 'geyser',
  mirror_salt: 'prism',
  golden_grove: 'goldenElder',
  twilight_deep: 'lilyRaft',
}
export function isWonder(kind: LandmarkKind | WonderKind): kind is WonderKind {
  return !(kind in LANDMARK.span)
}
/** Clave de su nombre. */
export function sightKey(kind: LandmarkKind | WonderKind): `landmark.${LandmarkKind}` | `wonder.${WonderKind}` {
  return isWonder(kind) ? `wonder.${kind}` : `landmark.${kind}`
}
/** Parajes por isla. */
export const LANDMARKS_PER_BIOME = 6

/** (L5·26) Las láminas del cuaderno, en su orden: primero las de tierra y después las del mar. */
export const SKETCH_KINDS: readonly LandmarkKind[] = [
  'log', 'spring', 'arch', 'boneyard', 'grove', 'nests', 'camp', 'outcrop', 'tracks', 'pools', 'lookout', 'pillars',
  'reef', 'kelp', 'bow', 'clams', 'skeleton', 'vents', 'sponges',
]
export type SketchGift = 'funds' | 'dna'
/** Lo que aporta a su isla tener dibujado cada paraje: donde hay vida o restos, ADN; lo demás, fondos. */
export const SKETCH_GIFT: Readonly<Record<LandmarkKind, SketchGift>> = {
  log: 'funds', spring: 'funds', arch: 'funds', boneyard: 'dna', grove: 'dna', nests: 'dna', camp: 'funds', outcrop: 'dna', tracks: 'dna',
  pools: 'funds', lookout: 'funds', pillars: 'funds', reef: 'dna', kelp: 'dna', bow: 'funds', clams: 'funds', skeleton: 'dna', vents: 'funds', sponges: 'dna',
}

export interface LandmarkSpot {
  /** Está cerca de lo que se ve: hay que pintarlo. */
  active: boolean
  readonly kind: LandmarkKind | WonderKind
  /** Lugar que ocupa en la lista de la isla (0–5): su casilla del Atlas (−1 = la maravilla). */
  readonly bit: number
  /** Borde izquierdo en pantalla (px, con la vista en el equipo) y ancho. */
  x: number
  readonly w: number
  /** Su número en la isla (`Island.sight`). */
  readonly serial: number
  /** El equipo ya ha pasado por él / ya se ha estudiado. Se olvida cuando queda lejos. */
  passed: boolean
  studied: boolean
  /** A qué lado del frente del equipo estaba. */
  side: number
}

/** Un salto mayor que esto (px) no es andar: es que se ha llegado a otro sitio. */
const LEAP = 600

export class LandmarkTrail {
  spots: readonly LandmarkSpot[] = []
  private island: Island | null = null
  private last = 0

  /**
   * `distance` = px del mundo en el borde izquierdo de la pantalla con la vista en el equipo; `off` = lo que se ha apartado
   * la vista; `front` = dónde va el grupo en pantalla. Devuelve el paraje por el que se acaba de pasar, si lo hay.
   */
  update(island: Island, distance: number, off: number, width: number, front: number): LandmarkSpot | null {
    const fresh = island !== this.island
    if (fresh) {
      this.island = island
      this.spots = [...island.marks, { ...island.wonder, bit: -1 }].map((m, i) => ({ active: false, kind: m.kind, bit: m.bit, x: 0, w: m.w, serial: i, passed: false, studied: false, side: 0 }))
    }
    const leap = fresh || Math.abs(distance - this.last) > LEAP
    this.last = distance
    const mid = distance + off + width / 2
    let met: LandmarkSpot | null = null
    for (const s of this.spots) {
      const m = island.sight(s.serial)
      if (!m) continue
      const c = m.x + m.w / 2
      s.x = width / 2 + off + around(mid, c) - m.w / 2
      s.active = s.x - off < width + LANDMARK.ahead && s.x + s.w - off > -LANDMARK.ahead
      const gap = around(distance + front, c)
      const side = gap < 0 ? -1 : 1
      if (Math.abs(gap) > ISLAND_LENGTH * ISLAND.forget) s.passed = s.studied = false
      else if (leap) s.passed = side < 0 && s.passed
      else if (side !== s.side && !s.passed) {
        s.passed = true
        met = s
      }
      s.side = side
    }
    return met
  }

  /** ¿Se puede estudiar? Se ve entero (o casi) y nadie lo ha hecho aún. `off` = lo que se ha apartado la vista. */
  static open(s: LandmarkSpot, width: number, off = 0): boolean {
    const c = s.x + s.w * (isWonder(s.kind) ? WONDER.pin : 0.5) - off
    return s.active && !s.studied && c < width - 20 && c > 20
  }

  /** Centro del distintivo: el del paraje, o a un lado del cartel (`sign`, NaN si no hay) para no taparlo. */
  static pinX(s: LandmarkSpot, sign: number): number {
    const x = s.x + s.w * (isWonder(s.kind) ? WONDER.pin : 0.5)
    if (!(Math.abs(x - sign) < LANDMARK.pinSign)) return x
    return x < sign ? sign - LANDMARK.pinSign : sign + LANDMARK.pinSign
  }

  /** El que el equipo tiene más a mano para acercarse a mirar: por delante o a su altura. */
  near(from: number, to: number): LandmarkSpot | null {
    let best: LandmarkSpot | null = null
    for (const s of this.spots) {
      if (!s.active) continue
      const c = s.x + s.w * 0.5
      if (c < from || c > to || (best && c >= best.x + best.w * 0.5)) continue
      best = s
    }
    return best
  }

  /** Mundo nuevo: se empieza a contar otra vez. */
  clear(): void {
    this.island = null
  }
}
