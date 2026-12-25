/**
 * (L5·8) Código `PARQUE-XXXX`: una Reserva entera en una línea de texto, para enseñársela a otra persona sin servidor. Lleva el
 * emblema, el nivel, el museo y hasta seis recintos (especie, apodo, morfo, adaptación, hábitat y cerca). Es solo datos: números
 * de lista y un apodo limpio, con una suma de control. Cualquier texto que no salga exactamente de aquí se rechaza entero.
 */
import { NICKNAME_MAX, PARK, VISIT } from './config'
import { cleanNickname, HABITAT_IDS, type HabitatId } from './ParkSystem'
import { CREST_COLORS, CREST_ICONS, SHIELD_IDS, type Crest } from './progression/Livery'
import { MORPH_IDS, REGION_IDS, type MorphId, type RegionId } from './sanctuary/Genome'
import { SKELETON_IDS } from './sanctuary/Lab'
import { SPECIES_IDS, type SpeciesId } from './speciesCatalog'

/** Un recinto que se enseña. */
export interface VisitPen {
  readonly species: SpeciesId
  readonly nickname: string
  readonly morph: MorphId
  readonly region: RegionId | null
  readonly habitat: HabitatId
  /** Nivel de la cerca (1–`PARK.maxFence`). */
  readonly fence: number
}

export interface ParkCard {
  readonly crest: Crest
  readonly level: number
  /** Esqueletos expuestos, como máscara (orden de SKELETON_IDS). */
  readonly museum: number
  readonly pens: readonly VisitPen[]
}

/** 32 signos sin los que se confunden al leerlos (0 y O, 1 e I). */
const DIGITS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const VERSION = 1
/** Letras corrientes de los apodos, en 6 bits; el 63 anuncia un carácter cualquiera (21 bits). */
const LETTERS = ' abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
const OTHER = 63
/** Bits de cada campo. */
const B = { version: 3, shield: 2, icon: 3, color: 4, level: 4, museum: 12, count: 3, species: 8, morph: 3, region: 2, habitat: 3, fence: 3, name: 4, sum: 20 } as const

class BitWriter {
  readonly bits: number[] = []
  put(v: number, n: number): void {
    for (let i = n - 1; i >= 0; i--) this.bits.push(Math.floor(v / 2 ** i) % 2)
  }
}

class BitReader {
  at = 0
  constructor(private readonly bits: readonly number[]) {}
  /** −1 si ya no quedan bits. */
  get(n: number): number {
    if (this.at + n > this.bits.length) {
      this.at = this.bits.length + 1
      return -1
    }
    let v = 0
    for (let i = 0; i < n; i++) v = v * 2 + (this.bits[this.at++] ?? 0)
    return v
  }
  get done(): boolean {
    return this.at === this.bits.length
  }
}

/** Suma de control (FNV-1a sobre los bits, plegada a 20). */
function sumOf(bits: readonly number[]): number {
  let h = 0x811c9dc5
  for (const b of bits) h = Math.imul(h ^ (b + 1), 0x01000193) >>> 0
  h ^= bits.length
  return ((h >>> 20) ^ h) & (2 ** B.sum - 1)
}

/** Quien juega ve `PARQUE-…`; siempre el mismo texto para la misma Reserva. */
export function encodePark(card: ParkCard): string {
  const w = new BitWriter()
  w.put(VERSION, B.version)
  w.put(SHIELD_IDS.indexOf(card.crest.shield), B.shield)
  w.put(CREST_ICONS.indexOf(card.crest.icon), B.icon)
  w.put(card.crest.field, B.color)
  w.put(card.crest.mark, B.color)
  w.put(card.level, B.level)
  w.put(card.museum, B.museum)
  const pens = card.pens.slice(0, VISIT.pens)
  w.put(pens.length, B.count)
  for (const p of pens) {
    w.put(SPECIES_IDS.indexOf(p.species), B.species)
    w.put(MORPH_IDS.indexOf(p.morph), B.morph)
    w.put(p.region ? REGION_IDS.indexOf(p.region) + 1 : 0, B.region)
    w.put(HABITAT_IDS.indexOf(p.habitat), B.habitat)
    w.put(p.fence, B.fence)
    const name = [...cleanNickname(p.nickname)]
    w.put(name.length, B.name)
    for (const ch of name) {
      const i = LETTERS.indexOf(ch)
      w.put(i < 0 ? OTHER : i, 6)
      if (i < 0) w.put(ch.codePointAt(0) ?? 32, 21)
    }
  }
  w.put(sumOf(w.bits), B.sum)
  let out = VISIT.prefix
  for (let i = 0; i < w.bits.length; i += 5) {
    let v = 0
    for (let k = 0; k < 5; k++) v = v * 2 + (w.bits[i + k] ?? 0)
    out += DIGITS[v] ?? '2'
  }
  return out
}

/** Del código (sin el prefijo) a la Reserva; null a la primera cosa que no cuadre. */
function decode(code: string): ParkCard | null {
  const all: number[] = []
  for (const ch of code) {
    const v = DIGITS.indexOf(ch)
    if (v < 0) return null
    for (let i = 4; i >= 0; i--) all.push((v >> i) & 1)
  }
  const r = new BitReader(all)
  if (r.get(B.version) !== VERSION) return null
  const shield = SHIELD_IDS[r.get(B.shield)]
  const icon = CREST_ICONS[r.get(B.icon)]
  const field = r.get(B.color)
  const mark = r.get(B.color)
  const level = r.get(B.level)
  const museum = r.get(B.museum)
  const count = r.get(B.count)
  if (!shield || !icon || field < 0 || field >= CREST_COLORS.length || mark < 0 || mark >= CREST_COLORS.length || field === mark) return null
  if (level < 1 || level > PARK.maxParkLevel || museum < 0 || museum >= 2 ** SKELETON_IDS.length || count < 1 || count > VISIT.pens) return null
  const pens: VisitPen[] = []
  for (let i = 0; i < count; i++) {
    const species = SPECIES_IDS[r.get(B.species)]
    const morph = MORPH_IDS[r.get(B.morph)]
    const reg = r.get(B.region)
    const habitat = HABITAT_IDS[r.get(B.habitat)]
    const fence = r.get(B.fence)
    const len = r.get(B.name)
    if (!species || !morph || reg < 0 || reg > REGION_IDS.length || !habitat || fence < 1 || fence > PARK.maxFence || len < 0 || len > NICKNAME_MAX) return null
    if (pens.some((p) => p.species === species)) return null
    let nickname = ''
    for (let k = 0; k < len; k++) {
      const v = r.get(6)
      const point = v === OTHER ? r.get(21) : 0
      if (v < 0 || point < 0 || point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff)) return null
      nickname += v === OTHER ? String.fromCodePoint(point) : LETTERS[v] ?? ''
    }
    if (cleanNickname(nickname) !== nickname) return null
    pens.push({ species, nickname, morph, region: REGION_IDS[reg - 1] ?? null, habitat, fence })
  }
  if (r.get(B.sum) < 0) return null
  return { crest: { shield, icon, field, mark }, level, museum, pens }
}

/** Busca un código en un texto pegado (vale el mensaje entero). Lo que no se escribiría exactamente igual no entra. */
export function readPark(text: string): ParkCard | null {
  const m = /PARQUE-([0-9A-Z]{8,600})(?![0-9A-Z])/.exec(text.slice(0, VISIT.maxText).toUpperCase())
  const code = m?.[1]
  if (code === undefined) return null
  const card = decode(code)
  return card && encodePark(card) === VISIT.prefix + code ? card : null
}
