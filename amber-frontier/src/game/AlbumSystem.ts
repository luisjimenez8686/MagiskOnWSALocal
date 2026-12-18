import { asRec, posInt } from './ExpeditionSystem'
import type { DinoPose } from './ExpeditionSystem'
import { perSpecies, SPECIES_IDS, type SpeciesId } from './speciesCatalog'

/**
 * Álbum de Campo: enciclopedia de especies vistas, mejor foto de cada una y estadísticas.
 * Una especie se descubre al encontrarla en expedición, al rescatarla o al incubarla.
 */
export type PhotoMoment = 'idle' | 'eat' | 'roar' | 'rain' | 'breach'
export const PHOTO_MOMENTS: readonly PhotoMoment[] = ['idle', 'eat', 'roar', 'rain', 'breach']

export interface AlbumEntry {
  seen: boolean
  photos: number
  bestPhoto: number
  bestMoment: PhotoMoment
  rescued: number
  hatched: number
  /** Momentos distintos fotografiados (bitmask de PHOTO_MOMENTS). */
  moments: number
  /** (16) Sellos de morfo descubiertos (bitmask de SPECIAL_MORPHS). */
  morphs: number
  /** (Combate F2) Ejemplares sometidos en combate (Élite +2, Jefe Apex +15). */
  defeats: number
  /** (F6·47) Mejor puntuación de foto: 0 (sin foto) a 3 estrellas. */
  stars: number
}

export interface AlbumState {
  entries: Record<SpeciesId, AlbumEntry>
  totalPhotos: number
  photoFunds: number
}

function newEntry(): AlbumEntry {
  return { seen: false, photos: 0, bestPhoto: 0, bestMoment: 'idle', rescued: 0, hatched: 0, moments: 0, morphs: 0, defeats: 0, stars: 0 }
}

export function newAlbumState(): AlbumState {
  return {
    entries: perSpecies(newEntry),
    totalPhotos: 0,
    photoFunds: 0,
  }
}

/**
 * (F6·47, L2·48) Estrellas de una foto (1–3). Puntos: rugido, lluvia o salto fuera del agua = 2;
 * comer = 1; en calma = 0. Suman +1 la luz dorada (amanecer/atardecer o Ráfaga) y +1 un ejemplar
 * raro (variante o morfo). Estrellas = 1 + mín(2, puntos).
 */
export function photoStars(moment: PhotoMoment, goldenLight: boolean, rare = false): number {
  const m = moment === 'idle' ? 0 : moment === 'eat' ? 1 : 2
  return 1 + Math.min(2, m + (goldenLight ? 1 : 0) + (rare ? 1 : 0))
}

export function momentOf(pose: DinoPose, raining: boolean, swimmer = false): PhotoMoment {
  if (raining) return 'rain'
  // (L2·48) Un nadador que «ruge» está saltando fuera del agua.
  if (pose === 'roar' && swimmer) return 'breach'
  return pose === 'eat' ? 'eat' : pose === 'roar' ? 'roar' : 'idle'
}

export class AlbumSystem {
  constructor(public state: AlbumState) {}

  /** Devuelve true si la especie es nueva en el álbum. */
  see(id: SpeciesId): boolean {
    const e = this.state.entries[id]
    if (e.seen) return false
    e.seen = true
    return true
  }

  photo(id: SpeciesId, value: number, moment: PhotoMoment, stars = 1): boolean {
    const e = this.state.entries[id]
    const isNew = this.see(id)
    e.photos++
    if (stars > e.stars) e.stars = Math.min(3, stars)
    const bit = PHOTO_MOMENTS.indexOf(moment)
    if (bit >= 0) e.moments |= 1 << bit
    if (value > e.bestPhoto) {
      e.bestPhoto = value
      e.bestMoment = moment
    }
    this.state.totalPhotos++
    this.state.photoFunds += value
    return isNew
  }

  rescued(id: SpeciesId): void {
    this.see(id)
    this.state.entries[id].rescued++
  }

  hatched(id: SpeciesId): void {
    this.see(id)
    this.state.entries[id].hatched++
  }

  /** (16) Sello de morfo; true si es nuevo. */
  morph(id: SpeciesId, bit: number): boolean {
    const e = this.state.entries[id]
    const m = 1 << Math.max(0, bit)
    if (e.morphs & m) return false
    e.morphs |= m
    return true
  }

  /** Suma bajas; devuelve el total nuevo. */
  defeat(id: SpeciesId, n: number): number {
    this.see(id)
    const e = this.state.entries[id]
    e.defeats += n
    return e.defeats
  }

  /** Especies con foto de 3 estrellas. */
  get threeStarCount(): number {
    let n = 0
    for (const id of SPECIES_IDS) if (this.state.entries[id].stars >= 3) n++
    return n
  }

  get seenCount(): number {
    let n = 0
    for (const id of SPECIES_IDS) if (this.state.entries[id].seen) n++
    return n
  }
}

export function parseAlbum(v: unknown): AlbumState {
  const base = newAlbumState()
  const o = asRec(v)
  const entries = asRec(o['entries'])
  for (const id of SPECIES_IDS) {
    const e = asRec(entries[id])
    const m = e['bestMoment']
    base.entries[id] = {
      seen: e['seen'] === true,
      photos: posInt(e['photos'], 0, 0, 1e9),
      bestPhoto: posInt(e['bestPhoto'], 0, 0, 1e12),
      bestMoment: typeof m === 'string' && (PHOTO_MOMENTS as readonly string[]).includes(m) ? (m as PhotoMoment) : 'idle',
      rescued: posInt(e['rescued'], 0, 0, 1e9),
      hatched: posInt(e['hatched'], 0, 0, 1e9),
      moments: posInt(e['moments'], 0, 0, 15),
      morphs: posInt(e['morphs'], 0, 0, 15),
      defeats: posInt(e['defeats'], 0, 0, 1e9),
      // Fotos de antes de la Fase 6: valen 1 estrella.
      stars: posInt(e['stars'], posInt(e['photos'], 0, 0, 1e9) > 0 ? 1 : 0, 0, 3),
    }
  }
  base.totalPhotos = posInt(o['totalPhotos'], 0, 0, 1e12)
  base.photoFunds = posInt(o['photoFunds'], 0, 0, 1e15)
  return base
}
