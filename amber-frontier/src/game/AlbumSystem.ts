import { asRec, posInt } from './ExpeditionSystem'
import type { DinoPose } from './ExpeditionSystem'
import { perSpecies, SPECIES_IDS, type SpeciesId } from './speciesCatalog'
import { bits, REGION_IDS, SPECIAL_MORPHS } from './sanctuary/Genome'
import { herdBit, herdMask, type HerdKind } from './HerdScene'
import { canCharge } from './Standoff'
import { ALL_STUDIES, STUDY_KINDS, type StudyKind } from './StudyActs'
import { NOTE_MAX } from './config'
import { parsePaid } from './continents'
import { newFloraState, parseFlora, type FloraState } from './paleoFlora'
import { parseShots, type SafariShot } from './SafariStrip'
import { cleanText } from './text'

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
  /** (16) Sellos de morfo descubiertos (bitmask de SPECIAL_MORPHS) y (L4·52) de adaptación regional (REGION_IDS). */
  morphs: number
  regions: number
  /** (Combate F2) Ejemplares sometidos en combate (Élite +2, Jefe Apex +15). */
  defeats: number
  /** (F6·47) Mejor puntuación de foto: 0 (sin foto) a 3 estrellas. */
  stars: number
  /** «El Acecho»: lo que se ha llegado a presenciar de esta especie (bitmask de STUDY_KINDS). */
  studies: number
  /** (L5·22) Escenas de manada fotografiadas (bitmask de HERD_KINDS). */
  scenes: number
  /** Veces que se le ha plantado cara y se ha calmado. */
  faced: number
  /** (L5·23) Rescates dobles: veces que se ha puesto a salvo a una madre con su cría. */
  family: number
}

export interface AlbumState {
  entries: Record<SpeciesId, AlbumEntry>
  totalPhotos: number
  /** (L5·70) Fotos de tres estrellas de toda la partida. */
  threeStar: number
  photoFunds: number
  /** (L5·56) Medalla cobrada en cada continente (0–3), en el orden de CONTINENT_IDS. */
  continents: number[]
  /** (L5·57) Cómo fueron los mejores retratos de tres estrellas. */
  shots: SafariShot[]
  /** (L5·59) Lo que se ha apuntado de cada especie. */
  notes: Partial<Record<SpeciesId, string>>
  /** (L5·60) Plantas encontradas e indicios de las demás. */
  flora: FloraState
}

function newEntry(): AlbumEntry {
  return { seen: false, photos: 0, bestPhoto: 0, bestMoment: 'idle', rescued: 0, hatched: 0, moments: 0, morphs: 0, regions: 0, defeats: 0, stars: 0, studies: 0, scenes: 0, faced: 0, family: 0 }
}

export function newAlbumState(): AlbumState {
  return {
    entries: perSpecies(newEntry),
    totalPhotos: 0,
    threeStar: 0,
    photoFunds: 0,
    continents: parsePaid(null),
    shots: [],
    notes: {},
    flora: newFloraState(),
  }
}

/** (L5·59) Una nota lista para guardar: texto corrido, sin caracteres de control y con tope. */
export const cleanNote = (v: string): string => cleanText(v, NOTE_MAX)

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
  if (pose === 'breach') return 'breach'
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
    if (stars >= 3) this.state.threeStar++
    this.state.photoFunds += value
    return isNew
  }

  note(id: SpeciesId): string {
    return this.state.notes[id] ?? ''
  }

  /** (L5·59) Apunta algo de una especie (vacío lo borra). */
  setNote(id: SpeciesId, text: string): void {
    const clean = cleanNote(text)
    if (clean) this.state.notes[id] = clean
    else delete this.state.notes[id]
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

  /** (L4·52) Sello de adaptación regional; true si es nuevo. */
  region(id: SpeciesId, bit: number): boolean {
    const e = this.state.entries[id]
    const m = 1 << Math.max(0, bit)
    if (e.regions & m) return false
    e.regions |= m
    return true
  }

  /** Estudio único de un depredador; true si es la primera vez que se presencia. */
  study(id: SpeciesId, kind: StudyKind): boolean {
    this.see(id)
    const e = this.state.entries[id]
    const m = 1 << STUDY_KINDS.indexOf(kind)
    if (e.studies & m) return false
    e.studies |= m
    return true
  }

  /** (L5·22) Escena de manada; true si es la primera vez que se fotografía. */
  scene(id: SpeciesId, kind: HerdKind): boolean {
    this.see(id)
    const e = this.state.entries[id]
    const m = herdBit(kind)
    if (e.scenes & m) return false
    e.scenes |= m
    return true
  }

  /** Le han aguantado las cargas; true si es la primera vez con esta especie. */
  face(id: SpeciesId): boolean {
    this.see(id)
    return this.state.entries[id].faced++ === 0
  }

  /** (L5·23) Una madre y su cría, a salvo. */
  reunite(id: SpeciesId): void {
    this.see(id)
    this.state.entries[id].family++
  }

  get sceneCount(): number {
    let n = 0
    for (const id of SPECIES_IDS) n += bits(this.state.entries[id].scenes)
    return n
  }

  /** Estudios únicos reunidos, y los que hay por reunir. */
  get studyCount(): number {
    let n = 0
    for (const id of SPECIES_IDS) n += bits(this.state.entries[id].studies)
    return n
  }

  /** (L4·51–52) Especies con el sello mítico y con alguna adaptación regional. */
  get crystalCount(): number {
    const m = 1 << SPECIAL_MORPHS.indexOf('amber_crystal')
    let n = 0
    for (const id of SPECIES_IDS) if (this.state.entries[id].morphs & m) n++
    return n
  }

  get regionalCount(): number {
    let n = 0
    for (const id of SPECIES_IDS) if (this.state.entries[id].regions > 0) n++
    return n
  }

  /** (L4·60) Morfos que ya tiene en el Álbum. */
  morphCount(id: SpeciesId): number {
    return bits(this.state.entries[id].morphs)
  }

  /** (L4·60) Vista, pero con algún morfo por descubrir. */
  morphsPending(id: SpeciesId): boolean {
    return this.state.entries[id].seen && this.morphCount(id) < SPECIAL_MORPHS.length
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
      moments: posInt(e['moments'], 0, 0, (1 << PHOTO_MOMENTS.length) - 1),
      morphs: posInt(e['morphs'], 0, 0, (1 << SPECIAL_MORPHS.length) - 1),
      regions: posInt(e['regions'], 0, 0, (1 << REGION_IDS.length) - 1),
      defeats: posInt(e['defeats'], 0, 0, 1e9),
      studies: posInt(e['studies'], 0, 0, ALL_STUDIES),
      scenes: posInt(e['scenes'], 0, 0, 255) & herdMask(id),
      faced: canCharge(id) ? posInt(e['faced'], 0, 0, 1e6) : 0,
      family: posInt(e['family'], 0, 0, 1e6),
      // Fotos de antes de la Fase 6: valen 1 estrella.
      stars: posInt(e['stars'], posInt(e['photos'], 0, 0, 1e9) > 0 ? 1 : 0, 0, 3),
    }
  }
  base.totalPhotos = posInt(o['totalPhotos'], 0, 0, 1e12)
  // Antes no se contaban: al menos, una por cada especie que ya la tiene.
  let three = 0
  for (const id of SPECIES_IDS) if (base.entries[id].stars >= 3) three++
  base.threeStar = Math.max(three, posInt(o['threeStar'], 0, 0, 1e12))
  base.photoFunds = posInt(o['photoFunds'], 0, 0, 1e15)
  base.continents = parsePaid(o['continents'])
  base.shots = parseShots(o['shots'])
  const notes = asRec(o['notes'])
  for (const id of SPECIES_IDS) {
    const text = notes[id]
    const clean = typeof text === 'string' ? cleanNote(text) : ''
    if (clean) base.notes[id] = clean
  }
  base.flora = parseFlora(o['flora'])
  return base
}
