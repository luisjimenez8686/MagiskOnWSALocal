import { ATLAS, EXPANSION } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'
import { SPECIES, SPECIES_IDS, isSpeciesId, rosterOf, type SpeciesId } from '../speciesCatalog'
import { appearsIn, demoBiomeAllowed } from '../demo'
import type { Rng } from '../types'
import { BASE_BIOMES, BIOME_IDS, PLAYABLE_BIOMES, type BiomeId, type PlayableBiomeId } from './biomes'
import { supplyBonus } from './SeaRoutes'
import { LANDMARKS, LANDMARKS_PER_BIOME, SKETCH_GIFT, SKETCH_KINDS, type LandmarkKind, type SketchGift } from './Landmarks'

/**
 * (F4·31–37) Atlas del archipiélago. Lógica pura: niebla de guerra por sectores (4 por bioma), pulsos
 * de avistamiento en vivo (15 min), campamentos base, Crónica Científica de la Dra. Mar Arce y el
 * «Sector Inexplorado» sembrado por código (p. ej. AMBAR-4092).
 */
export type Decision = 'none' | 'conservation' | 'genomics' | 'outreach'
export const DECISIONS: readonly Exclude<Decision, 'none'>[] = ['conservation', 'genomics', 'outreach']

/** Modificador de un sector sembrado. */
export type SectorMod = 'rich' | 'wild' | 'calm' | 'ancient'
export const SECTOR_MODS: readonly SectorMod[] = ['rich', 'wild', 'calm', 'ancient']

export interface Sighting {
  biome: BiomeId
  species: SpeciesId
  sector: number
  /** Segundos restantes. */
  left: number
}

export interface AtlasState {
  explored: Record<BiomeId, number>
  camps: Record<BiomeId, number>
  /** Parajes descubiertos de cada isla: un bit por cada uno de `LANDMARKS`. */
  landmarks: Record<BiomeId, number>
  /** (L5·26) Parajes estudiados con la lupa: los que tienen su lámina a tinta. Los mismos bits. */
  sketches: Record<BiomeId, number>
  /** Islas cuya maravilla ya se ha visto. */
  wonders: Record<BiomeId, boolean>
  sightings: Sighting[]
  sightTimer: number
  /** Capítulos desbloqueados (1–9) y notas de campo de las seis primeras islas (0–12); las otras salen de su cartografía. */
  chapters: number
  notes: number
  decision: Decision
  /** (L4·91) La Dra. Mar Arce ha cerrado el cuaderno. */
  epilogue: boolean
  /** Código sembrado activo (0–9999) y segundos restantes; -1 sin sector. */
  sectorCode: number
  sectorLeft: number
  /** (L5·29) Lo que las líneas de suministro tienen a medio cargar: fracciones de ración, de madera y de piedra. */
  freight: Freight
}

export interface Freight {
  rations: number
  wood: number
  stone: number
}

export interface SeededSector {
  code: number
  biome: BiomeId
  mod: SectorMod
  species: SpeciesId
}

/** Datos del resto del juego que deciden los capítulos de la Crónica. */
export interface ChronicleCtx {
  species: number
  parkLevel: number
}

/** La Crónica principal acaba con una decisión; después (L4·91) siguen las islas de fuera y el epílogo. */
export const MAIN_CHAPTERS = 6
export const CHAPTERS = 9
/** Isla de la que habla cada capítulo de la segunda parte. */
export const LATE_CHAPTERS: readonly BiomeId[] = ['ochre_dunes', 'primordial_canopy', 'permian_basin']
/** Dos notas por isla. Las de las seis primeras llegan con la cartografía total y las demás, con la de su isla. */
export const NOTES = BIOME_IDS.length * 2
const BASE_NOTES = BASE_BIOMES.length * 2
export const SECTORS = 4

function perBiome<T>(v: T): Record<BiomeId, T> {
  return { fern_valley: v, amber_canyon: v, tar_marsh: v, frost_plateau: v, coral_lagoon: v, ash_peaks: v, geothermal_rift: v, ochre_dunes: v, primordial_canopy: v, magnolia_vale: v, permian_basin: v, mirror_salt: v, golden_grove: v, twilight_deep: v }
}

export function newAtlasState(): AtlasState {
  return {
    explored: perBiome(0), camps: perBiome(0), landmarks: perBiome(0), sketches: perBiome(0), wonders: perBiome(false), sightings: [], sightTimer: ATLAS.sightingEvery * 0.5,
    chapters: 1, notes: 0, decision: 'none', epilogue: false, sectorCode: -1, sectorLeft: 0, freight: { rations: 0, wood: 0, stone: 0 },
  }
}

/** PRNG determinista (mulberry32). */
export function mulberry(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Un código siempre da el mismo sector: bioma, modificador y especie destacada. */
export function seededSector(code: number): SeededSector {
  const r = mulberry(code * 2654435761 + 4092)
  // Solo los 6 biomas base: los códigos existentes siguen dando el mismo sector (L3·27).
  const biome = BASE_BIOMES[Math.floor(r() * BASE_BIOMES.length)] ?? 'fern_valley'
  // (L5·100) Y solo lo que había cuando se repartieron: ni un modificador ni una especie nueva mueve un código ya compartido.
  const mod = SECTOR_MODS[Math.floor(r() * EXPANSION.sectorMods)] ?? 'rich'
  const pool = rosterOf(biome).filter((s) => appearsIn(s, biome))
  const species = pool[Math.floor(r() * pool.length)]?.id ?? 'triceratops'
  return { code, biome, mod, species }
}

export function sectorCodeText(code: number): string {
  return `AMBAR-${String(code).padStart(4, '0')}`
}

/** «AMBAR-4092», «ambar 4092» o «4092» → 4092; null si no es válido. */
export function parseSectorCode(text: string): number | null {
  const m = /^\s*(?:ambar\s*-?\s*)?(\d{1,4})\s*$/i.exec(text)
  if (!m || m[1] === undefined) return null
  return Number(m[1])
}

/** (L5·26) Islas donde está un paraje: en cada una se puede dibujar. */
export function sketchIsles(kind: LandmarkKind): PlayableBiomeId[] {
  return PLAYABLE_BIOMES.filter((b) => demoBiomeAllowed(b) && LANDMARKS[b].includes(kind))
}
/** Láminas que tiene el cuaderno, en su orden (en la demo, solo las de sus islas). */
export const SKETCH_PLATES: readonly LandmarkKind[] = SKETCH_KINDS.filter((k) => sketchIsles(k).length > 0)

export class AtlasSystem {
  constructor(public state: AtlasState, private readonly rng: Rng) {}

  /** Sectores revelados (0–4) de un bioma. */
  sectors(b: BiomeId): number {
    const m = this.state.explored[b]
    let n = 0
    for (const need of ATLAS.sectorMeters) if (m >= need) n++
    return n
  }

  totalSectors(): number {
    let n = 0
    for (const b of BIOME_IDS) n += this.sectors(b)
    return n
  }

  /** Progreso (0–1) hacia el siguiente sector de un bioma; 1 si ya está todo revelado. */
  nextSectorProgress(b: BiomeId): number {
    const n = this.sectors(b)
    const next = ATLAS.sectorMeters[n]
    if (next === undefined) return 1
    const prev = n > 0 ? (ATLAS.sectorMeters[n - 1] ?? 0) : 0
    return Math.max(0, Math.min(1, (this.state.explored[b] - prev) / Math.max(1, next - prev)))
  }

  /** Suma metros recorridos; devuelve true si se reveló un sector nuevo. */
  explore(b: BiomeId, meters: number): boolean {
    const before = this.sectors(b)
    this.state.explored[b] = Math.min(1e9, this.state.explored[b] + meters)
    if (this.sectors(b) <= before) return false
    const target = noteCountFor(this.totalSectors())
    if (target > this.state.notes) this.state.notes = target
    return true
  }

  /** ¿Está escrita la nota `i` (0–27)? Las islas van en el orden de `BIOME_IDS`, dos notas cada una. */
  noteOpen(i: number): boolean {
    if (i < BASE_NOTES) return i < this.state.notes
    const b = BIOME_IDS[i >> 1]
    return b !== undefined && this.sectors(b) >= (ATLAS.outerNotes[i & 1] ?? SECTORS)
  }

  /** Notas escritas en total (0–24). */
  noteCount(): number {
    let n = this.state.notes
    for (let i = BASE_NOTES; i < NOTES; i++) if (this.noteOpen(i)) n++
    return n
  }

  /** ¿Están las dos notas de una isla? (dan ADN en ella) */
  studied(b: BiomeId): boolean {
    const i = BIOME_IDS.indexOf(b) * 2
    return this.noteOpen(i) && this.noteOpen(i + 1)
  }

  /** Parajes descubiertos (0–6) de una isla. */
  landmarks(b: BiomeId): number {
    return ones(this.state.landmarks[b])
  }

  /** (L5·26) Dibuja un paraje de una isla; `true` si aún no se tenía ahí. */
  sketch(b: BiomeId, bit: number): boolean {
    const m = 1 << bit
    if (bit < 0 || bit >= LANDMARKS_PER_BIOME || (this.state.sketches[b] & m) !== 0) return false
    this.state.sketches[b] |= m
    return true
  }

  /** Bocetos (0–6) hechos en una isla. */
  sketches(b: BiomeId): number {
    return ones(this.state.sketches[b])
  }

  /** Lo que suman a una isla sus bocetos (0–1), en fondos o en ADN. */
  sketchBonus(b: BiomeId, gift: SketchGift): number {
    const list = LANDMARKS[b]
    let n = 0
    for (let m = this.state.sketches[b], i = 0; m > 0; m >>= 1, i++) {
      const kind = list[i]
      if ((m & 1) !== 0 && kind !== undefined && SKETCH_GIFT[kind] === gift) n++
    }
    return n * ATLAS.sketchGift
  }

  /** ¿Está dibujado este paraje en esa isla? */
  sketchedIn(kind: LandmarkKind, b: BiomeId): boolean {
    const i = LANDMARKS[b].indexOf(kind)
    return i >= 0 && ((this.state.sketches[b] >> i) & 1) === 1
  }

  /** ¿Tiene lámina en el cuaderno? Basta con haberlo estudiado en una isla. */
  hasPlate(kind: LandmarkKind): boolean {
    for (const b of BIOME_IDS) if (this.sketchedIn(kind, b)) return true
    return false
  }

  /** Láminas del cuaderno que ya no están en blanco. */
  plates(): number {
    let n = 0
    for (const k of SKETCH_PLATES) if (this.hasPlate(k)) n++
    return n
  }

  /** Anota un paraje; `true` si no se conocía. */
  discover(b: BiomeId, bit: number): boolean {
    const m = 1 << bit
    if ((this.state.landmarks[b] & m) !== 0) return false
    this.state.landmarks[b] |= m
    return true
  }

  /** Maravillas vistas en todo el archipiélago (0–12). */
  wonders(): number {
    let n = 0
    for (const b of BIOME_IDS) if (this.state.wonders[b]) n++
    return n
  }

  /** Anota la maravilla de una isla; `true` si es la primera vez que se ve. */
  behold(b: BiomeId): boolean {
    if (this.state.wonders[b]) return false
    this.state.wonders[b] = true
    return true
  }

  /** Avance de avistamientos y del sector sembrado. Devuelve el avistamiento nuevo, si aparece. */
  update(dt: number, unlocked: (b: BiomeId) => boolean): { spawned: Sighting | null; changed: boolean } {
    let changed = false
    const list = this.state.sightings
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i]
      if (!s) continue
      s.left -= dt
      if (s.left <= 0) {
        list.splice(i, 1)
        changed = true
      }
    }
    if (this.state.sectorCode >= 0) {
      this.state.sectorLeft -= dt
      if (this.state.sectorLeft <= 0) {
        this.state.sectorCode = -1
        this.state.sectorLeft = 0
        changed = true
      }
    }
    let spawned: Sighting | null = null
    this.state.sightTimer -= dt
    if (this.state.sightTimer <= 0) {
      this.state.sightTimer = ATLAS.sightingEvery
      if (list.length < ATLAS.maxSightings) {
        spawned = this.spawnSighting(unlocked)
        if (spawned) changed = true
      }
    }
    return { spawned, changed }
  }

  spawnSighting(unlocked: (b: BiomeId) => boolean): Sighting | null {
    const open = BIOME_IDS.filter((b) => unlocked(b) && this.sectors(b) > 0 && !this.state.sightings.some((s) => s.biome === b))
    const biome = open[Math.floor(this.rng() * open.length)]
    if (!biome) return null
    const pool = SPECIES_IDS.filter((id) => appearsIn(SPECIES[id], biome))
    const species = pool[Math.floor(this.rng() * pool.length)]
    if (!species) return null
    const s: Sighting = { biome, species, sector: Math.floor(this.rng() * this.sectors(biome)), left: ATLAS.sightingLife }
    this.state.sightings.push(s)
    return s
  }

  sightingIn(b: BiomeId): Sighting | null {
    for (const s of this.state.sightings) if (s.biome === b) return s
    return null
  }

  campCost(b: BiomeId): { funds: number; wood: number; stone: number } | null {
    const lv = this.state.camps[b]
    if (lv >= ATLAS.campMax) return null
    return { funds: ATLAS.campFunds[lv] ?? 0, wood: ATLAS.campWood[lv] ?? 0, stone: ATLAS.campStone[lv] ?? 0 }
  }

  /** ¿Hay sectores suficientes para el siguiente nivel de campamento? */
  campReady(b: BiomeId): boolean {
    return this.sectors(b) >= this.state.camps[b] + 1
  }

  buildCamp(b: BiomeId): boolean {
    if (this.state.camps[b] >= ATLAS.campMax || !this.campReady(b)) return false
    this.state.camps[b]++
    return true
  }

  /** (L5·29) Lo que suman las líneas de suministro a los recursos de una isla. */
  supplyBonus(b: BiomeId): number {
    return supplyBonus(this.state.camps, b)
  }

  /** Lo que traen de más por una carga de `n`: unidades enteras; el pico se queda para la siguiente. */
  freight(good: keyof Freight, n: number, b: BiomeId): number {
    const k = this.supplyBonus(b)
    if (k <= 0 || n <= 0) return 0
    const f = this.state.freight
    const sum = f[good] + n * k
    // Una millonésima de margen: 20 × 0,05 tiene que ser 1.
    const whole = Math.floor(sum + 1e-6)
    f[good] = Math.max(0, sum - whole)
    return whole
  }

  campCount(): number {
    let n = 0
    for (const b of BIOME_IDS) if (this.state.camps[b] > 0) n++
    return n
  }

  /** Capítulos que deberían estar desbloqueados con el progreso actual. */
  chaptersFor(ctx: ChronicleCtx): number {
    let n = 1
    if (ctx.species >= ATLAS.chapterSpecies) n = 2
    if (n === 2 && this.totalSectors() >= ATLAS.chapterSectors) n = 3
    if (n === 3 && this.campCount() >= ATLAS.chapterCamps) n = 4
    if (n === 4 && ctx.parkLevel >= ATLAS.chapterParkLevel) n = 5
    if (n === 5 && ctx.species >= ATLAS.chapterFinalSpecies && BASE_BIOMES.every((b) => this.sectors(b) > 0)) n = 6
    if (this.state.decision === 'none') return n
    // (L4·91) La segunda parte no depende de lo que haya ahora en el Parque: una Nueva Reserva no la corta.
    n = MAIN_CHAPTERS
    for (const b of LATE_CHAPTERS) {
      if (this.sectors(b) < ATLAS.lateSectors) break
      n++
    }
    return n
  }

  /** Islas con la cartografía que pide el epílogo (0–12). */
  epilogueIsles(): number {
    let n = 0
    for (const b of BIOME_IDS) if (this.sectors(b) >= ATLAS.lateSectors) n++
    return n
  }

  /** (L4·91) Cierra el cuaderno la primera vez que se cumple todo; `true` solo entonces. */
  closeBook(): boolean {
    if (this.state.epilogue || this.state.chapters < CHAPTERS || this.epilogueIsles() < BIOME_IDS.length) return false
    this.state.epilogue = true
    return true
  }

  /** Sube los capítulos; devuelve el número del nuevo capítulo o 0. */
  advanceChronicle(ctx: ChronicleCtx): number {
    const notes = noteCountFor(this.totalSectors())
    if (notes > this.state.notes) this.state.notes = notes
    const n = this.chaptersFor(ctx)
    if (n <= this.state.chapters) return 0
    // La segunda parte se lee capítulo a capítulo, aunque ya se cumplan los tres.
    this.state.chapters = this.state.chapters >= MAIN_CHAPTERS ? this.state.chapters + 1 : n
    if (this.state.chapters < n) return this.state.chapters
    return n
  }

  get canDecide(): boolean {
    return this.state.chapters >= MAIN_CHAPTERS && this.state.decision === 'none'
  }

  get complete(): boolean {
    return this.state.decision !== 'none'
  }

  decide(d: Exclude<Decision, 'none'>): boolean {
    if (!this.canDecide) return false
    this.state.decision = d
    return true
  }

  activeSector(): SeededSector | null {
    return this.state.sectorCode >= 0 ? seededSector(this.state.sectorCode) : null
  }

  startSector(code: number): void {
    this.state.sectorCode = Math.max(0, Math.min(9999, Math.floor(code)))
    this.state.sectorLeft = ATLAS.sectorLife
  }

  /** Nueva Reserva: la cartografía y la Crónica se conservan; campamentos y sucesos no. */
  resetForPrestige(): void {
    for (const b of BIOME_IDS) this.state.camps[b] = 0
    this.state.sightings.length = 0
    this.state.sectorCode = -1
    this.state.sectorLeft = 0
    this.state.freight = { rations: 0, wood: 0, stone: 0 }
  }
}

/** Notas de las seis primeras islas con `sectors` sectores revelados (la nota k pide ≈1,75·k sectores). */
export function noteCountFor(sectors: number): number {
  let n = 0
  for (let k = 1; k <= BASE_NOTES; k++) if (sectors >= Math.ceil(1 + 1.75 * (k - 1))) n = k
  return n
}

/** Bits encendidos. */
function ones(mask: number): number {
  let n = 0
  for (let m = mask; m > 0; m &= m - 1) n++
  return n
}

function num(v: unknown, fallback: number, min: number, max: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback
}

export function parseAtlas(raw: unknown): AtlasState {
  const base = newAtlasState()
  const o = asRec(raw)
  const ex = asRec(o['explored'])
  const ca = asRec(o['camps'])
  const la = asRec(o['landmarks'])
  const sk = asRec(o['sketches'])
  const wo = asRec(o['wonders'])
  for (const b of BIOME_IDS) {
    base.explored[b] = num(ex[b], 0, 0, 1e9)
    base.camps[b] = posInt(ca[b], 0, 0, ATLAS.campMax)
    base.landmarks[b] = posInt(la[b], 0, 0, (1 << LANDMARKS_PER_BIOME) - 1)
    base.sketches[b] = posInt(sk[b], 0, 0, (1 << LANDMARKS_PER_BIOME) - 1)
    base.wonders[b] = wo[b] === true
  }
  if (Array.isArray(o['sightings'])) {
    for (const r of o['sightings'].slice(0, ATLAS.maxSightings)) {
      const s = asRec(r)
      const biome = BIOME_IDS.find((b) => b === s['biome'])
      const sp = s['species']
      if (!biome || !isSpeciesId(sp)) continue
      base.sightings.push({ biome, species: sp, sector: posInt(s['sector'], 0, 0, SECTORS - 1), left: num(s['left'], 0, 0, ATLAS.sightingLife) })
    }
  }
  base.sightTimer = num(o['sightTimer'], base.sightTimer, 0, ATLAS.sightingEvery)
  base.chapters = posInt(o['chapters'], 1, 1, CHAPTERS)
  base.notes = posInt(o['notes'], 0, 0, BASE_NOTES)
  const d = o['decision']
  base.decision = d === 'conservation' || d === 'genomics' || d === 'outreach' ? d : 'none'
  base.epilogue = o['epilogue'] === true && base.chapters >= CHAPTERS
  base.sectorCode = posInt(o['sectorCode'], -1, -1, 9999)
  base.sectorLeft = base.sectorCode >= 0 ? num(o['sectorLeft'], 0, 0, ATLAS.sectorLife) : 0
  const fr = asRec(o['freight'])
  base.freight = { rations: num(fr['rations'], 0, 0, 1), wood: num(fr['wood'], 0, 0, 1), stone: num(fr['stone'], 0, 0, 1) }
  return base
}
