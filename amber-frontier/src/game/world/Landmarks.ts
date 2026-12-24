import { LANDMARK } from '../config'
import { randRange, type Rng } from '../types'
import type { PlayableBiomeId } from './biomes'

/**
 * Parajes del camino: lugares que el equipo encuentra entre estación y estación, clavados en el suelo como todo lo
 * demás. Cada isla tiene los suyos, unos frecuentes y otros raros; pasar por uno deja algo de ADN y fondos, y la primera
 * vez queda anotado en el Atlas. Pool fijo y lógica pura: el render solo lee `spots`.
 */
export type LandmarkKind =
  | 'log' | 'spring' | 'arch' | 'boneyard' | 'grove' | 'nests' | 'camp' | 'outcrop' | 'tracks' | 'pools' | 'lookout' | 'pillars'
  | 'reef' | 'kelp' | 'bow' | 'clams' | 'skeleton' | 'vents'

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
}
/** Parajes por isla. */
export const LANDMARKS_PER_BIOME = 6

export interface LandmarkSpot {
  active: boolean
  kind: LandmarkKind
  /** Lugar que ocupa en la lista de la isla (0–5): su casilla del Atlas. */
  bit: number
  /** Borde izquierdo en pantalla (px) y ancho. */
  x: number
  w: number
  /** Opacidad: solo sube desde 0 si ha aparecido ya a la vista. */
  fade: number
  /** Distingue a este paraje de cualquier otro que se vea. */
  serial: number
  /** El equipo ya ha pasado por él / ya se ha estudiado con un clic. */
  passed: boolean
  studied: boolean
}

export class LandmarkTrail {
  readonly spots: readonly LandmarkSpot[] = Array.from({ length: LANDMARK.max }, () => ({ active: false, kind: 'log' as LandmarkKind, bit: 0, x: 0, w: 0, fade: 1, serial: -1, passed: false, studied: false }))
  private gap = 0
  private serial = 0
  private fresh = true
  /** Los dos últimos no se repiten. */
  private last = -1
  private prev = -1

  constructor(private readonly rng: Rng) {}

  /**
   * `step` = px que ha pasado el suelo; `front` = dónde va el grupo; `lair` = borde izquierdo de la guarida si ya está en
   * el camino y `past` = borde derecho de la que se deja atrás (los parajes les dejan sitio). Devuelve el paraje por el que se acaba de pasar, si lo hay.
   */
  update(dt: number, step: number, width: number, biome: PlayableBiomeId, front: number, lair: number, past: number): LandmarkSpot | null {
    if (this.fresh) this.seed(width, biome, front, lair)
    let met: LandmarkSpot | null = null
    for (const s of this.spots) {
      if (!s.active) continue
      s.x -= step
      if (s.fade < 1) s.fade = Math.min(1, s.fade + dt / LANDMARK.mist)
      // Los que ya estaban plantados donde ha aparecido la guarida se retiran antes de que se vean.
      if (s.x + s.w < -LANDMARK.behind || (s.x > width && s.x + s.w + LANDMARK.lairRoom > lair)) s.active = false
      else if (!s.passed && s.x + s.w * 0.5 < front) {
        s.passed = true
        met = s
      }
    }
    if (step <= 0) return met
    this.gap -= step
    const at = width + LANDMARK.ahead
    if (this.gap <= 0) {
      if (at < past + LANDMARK.lairRoom) this.gap = past + LANDMARK.lairRoom - at
      else this.plant(at, biome, lair, 1)
    }
    return met
  }

  /** Isla nueva: el camino ya tiene algo a la vista. */
  private seed(width: number, biome: PlayableBiomeId, front: number, lair: number): void {
    this.fresh = false
    this.last = this.prev = -1
    let x = front + randRange(this.rng, LANDMARK.first[0], LANDMARK.first[1])
    while (x < width + LANDMARK.ahead && this.plant(x, biome, lair, 0)) x += this.gap
    this.gap = Math.max(0, x - width - LANDMARK.ahead)
  }

  private plant(x: number, biome: PlayableBiomeId, lair: number, fade: number): boolean {
    const bit = this.choose()
    const kind = LANDMARKS[biome][bit]
    if (!kind) return false
    const w = LANDMARK.span[kind]
    // La guarida se ve sola al final del camino: no se le pone nada delante ni pegado.
    if (x + w + LANDMARK.lairRoom > lair) {
      this.gap = LANDMARK.gap[0]
      return false
    }
    for (const s of this.spots) {
      if (s.active) continue
      s.active = true
      s.kind = kind
      s.bit = bit
      s.x = x
      s.w = w
      s.fade = fade
      s.serial = this.serial++
      s.passed = s.studied = false
      this.prev = this.last
      this.last = bit
      this.gap = w + randRange(this.rng, LANDMARK.gap[0], LANDMARK.gap[1])
      return true
    }
    this.gap = LANDMARK.gap[0]
    return false
  }

  /** Sorteo por frecuencia, sin repetir los dos últimos. */
  private choose(): number {
    let total = 0
    for (let i = 0; i < LANDMARKS_PER_BIOME; i++) if (i !== this.last && i !== this.prev) total += LANDMARK.weights[i] ?? 0
    let r = this.rng() * total
    let pick = 0
    for (let i = 0; i < LANDMARKS_PER_BIOME; i++) {
      if (i === this.last || i === this.prev) continue
      pick = i
      r -= LANDMARK.weights[i] ?? 0
      if (r <= 0) break
    }
    return pick
  }

  /** ¿Se puede estudiar? Se ve entero (o casi) y nadie lo ha hecho aún. */
  static open(s: LandmarkSpot, width: number): boolean {
    return s.active && !s.studied && s.fade >= 1 && s.x + s.w * 0.5 < width - 20 && s.x + s.w * 0.5 > 20
  }

  /** Centro del distintivo: el del paraje, o a un lado del cartel (`sign`, NaN si no hay) para no taparlo. */
  static pinX(s: LandmarkSpot, sign: number): number {
    const x = s.x + s.w / 2
    if (!(Math.abs(x - sign) < LANDMARK.pinSign)) return x
    return x < sign ? sign - LANDMARK.pinSign : sign + LANDMARK.pinSign
  }

  /** El que el equipo tiene más a mano para acercarse a mirar: por delante o a su altura. */
  near(from: number, to: number): LandmarkSpot | null {
    let best: LandmarkSpot | null = null
    for (const s of this.spots) {
      if (!s.active || s.fade < 1) continue
      const c = s.x + s.w * 0.5
      if (c < from || c > to || (best && c >= best.x + best.w * 0.5)) continue
      best = s
    }
    return best
  }

  /** Otra isla (o una incursión): camino nuevo. */
  clear(): void {
    for (const s of this.spots) s.active = false
    this.gap = 0
    this.fresh = true
  }
}
