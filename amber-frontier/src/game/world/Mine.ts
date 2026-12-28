import { EXPANSION, MINE, VAULT } from '../config'
import { SKELETON_IDS, type SkeletonId } from '../sanctuary/Lab'
import type { Rng } from '../types'
import { mulberry } from './AtlasSystem'
import { PLAYABLE_BIOMES, isSea, type PlayableBiomeId } from './biomes'
import { bare, depthsOf, type Depths } from './Depths'
import { zoneOf } from './Levels'
import { BIOME_MINERALS, MINERAL_IDS, MINERAL_TIER, type MineralId } from './Minerals'

/**
 * El subsuelo de cada isla: un corte del terreno en casillas de 24 px bajo la bocamina. Diez galerías a los dos lados de
 * un pozo, cada una en su estrato, con vetas de ámbar y de minerales, cavidades naturales y un esqueleto entero esperando.
 * Todo sale de la semilla de la isla: solo se guarda qué casillas están abiertas. Lógica pura.
 *
 * Coordenadas propias: x = 0 en el centro del pozo (px, hacia el este) e y = px por debajo de la línea del suelo.
 */
export const MINE_COLS = MINE.half * 2 + 1
export const MINE_TILES = MINE_COLS * MINE.rows
const T = MINE.tile

export const mineIndex = (c: number, r: number): number => r * MINE_COLS + c + MINE.half
export const colOf = (i: number): number => (i % MINE_COLS) - MINE.half
export const rowOf = (i: number): number => Math.floor(i / MINE_COLS)
export const colAt = (x: number): number => Math.floor(x / T + 0.5)
export const inMine = (c: number, r: number): boolean => c >= -MINE.half && c <= MINE.half && r >= 0 && r < MINE.rows
/** Primera fila abierta de una galería, fila de su suelo y a qué profundidad se pisa (px). */
export const topRow = (g: number): number => MINE.first + MINE.pitch * g
export const floorRow = (g: number): number => topRow(g) + MINE.tall
export const floorY = (g: number): number => floorRow(g) * T
/** Galería a la que pertenece una fila: la suya, la roca de encima y el suelo. */
export const galleryOf = (r: number): number => Math.max(0, Math.min(MINE.galleries - 1, Math.floor((r - MINE.first + 1) / MINE.pitch)))

export type RockKind = 'soft' | 'stone' | 'hard'
export const ROCKS: readonly RockKind[] = ['soft', 'stone', 'hard']
/** Lo que esconde una casilla: nada, ámbar, un hueso o uno de los cinco minerales de la isla (3–7). */
export const PLAIN = 0
export const AMBER_VEIN = 1
export const BONE = 2
export const ORE = 3

export const CAVE_KINDS = ['crystal', 'fungi', 'spring', 'ember', 'lake', 'amber'] as const
export type CaveKind = (typeof CAVE_KINDS)[number]
export interface MineCave {
  readonly kind: CaveKind
  readonly gallery: number
  /** Primera columna, ancho y cuántas del medio tienen el techo una casilla más alto. */
  readonly c: number
  readonly w: number
  readonly raise: number
}
export interface MineBones {
  readonly id: SkeletonId
  readonly gallery: number
  readonly c: number
  readonly r: number
}

/** Lo que se guarda de una mina: casillas abiertas (1 por casilla), antorchas y entibado (casilla de cada uno) y galerías a las que llega el pozo. */
export interface MineIsle {
  seed: number
  /** Veces que se ha agotado: cada una es una veta nueva. */
  cycle: number
  deep: number
  dug: Uint8Array
  torches: number[]
  frames: number[]
  /** (L5·12) Bóveda sellada: bajadas en las que se ha tenido delante, golpes que lleva y si ya dio lo suyo. */
  vault: { seen: number; wear: number; open: boolean }
  /** (L5·13, 17) Fósiles de los lagos y raíces ya recogidos: un bit cada uno, por su orden. */
  lakes: number
  roots: number
}

export const MINE_TOOLS = ['pick', 'lamp', 'cart', 'props'] as const
export type MineToolId = (typeof MINE_TOOLS)[number]

export interface MineState {
  /** Bajan solos cuando pasan por la bocamina. */
  auto: boolean
  /** s de juego que faltan para la próxima bajada automática. */
  wait: number
  /** Piezas de cada mineral: en el almacén y encontradas en total. */
  minerals: Record<MineralId, number>
  found: Record<MineralId, number>
  tools: Record<MineToolId, number>
  /** Recuentos de toda la partida. */
  tiles: number
  amber: number
  caves: number
  skeletons: number
  /** (L5·12, 13) Bóvedas abiertas y fósiles marinos sacados de los lagos. */
  vaults: number
  lakes: number
  /** (L5·17) Semillas de plantas antiguas por plantar en el Parque. */
  seeds: number
  /** (L5·19) Montado el puesto de relevo del nivel −5. */
  relay: boolean
  islands: Partial<Record<PlayableBiomeId, MineIsle>>
}

const zeros = <K extends string>(ids: readonly K[]): Record<K, number> => {
  const o = {} as Record<K, number>
  for (const id of ids) o[id] = 0
  return o
}

export function newMineState(): MineState {
  return { auto: true, wait: MINE.auto.first, minerals: zeros(MINERAL_IDS), found: zeros(MINERAL_IDS), tools: zeros(MINE_TOOLS), tiles: 0, amber: 0, caves: 0, skeletons: 0, vaults: 0, lakes: 0, seeds: 0, relay: false, islands: {} }
}

export function newMineIsle(seed: number, cycle = 0): MineIsle {
  return { seed, cycle, deep: 1, dug: new Uint8Array(MINE_TILES), torches: [], frames: [], vault: { seen: 0, wear: 0, open: false }, lakes: 0, roots: 0 }
}

/** Fondo de una casilla dentro del ruido suave de la roca (0–1). */
function grain(seed: number, x: number, y: number): number {
  const at = (i: number, j: number): number => {
    let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ seed
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
  }
  const i = Math.floor(x)
  const j = Math.floor(y)
  const u = x - i
  const v = y - j
  const a = u * u * (3 - 2 * u)
  const b = v * v * (3 - 2 * v)
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
}

/** Un esqueleto de la isla: bajo la laguna, solo animales de agua. */
const WATER_BONES: readonly SkeletonId[] = ['mosasaurus', 'sarcosuchus', 'spinosaurus']
/** (L5·100) Los diez del juego base: un esqueleto nuevo no cambia lo que hay enterrado en las minas de siempre. */
const LAND_BONES: readonly SkeletonId[] = SKELETON_IDS.slice(0, EXPANSION.skeletons.base).filter((id) => id !== 'mosasaurus')

/** Qué hay en una cavidad de los cinco primeros niveles, según una suerte entre 0 y 1… */
function shallow(g: number, hot: boolean, r: number): CaveKind {
  if ((hot && r < 0.4) || (g === MINE.band - 1 && r < 0.3)) return 'ember'
  if (g < 2) return r < 0.6 ? 'fungi' : 'spring'
  return r < 0.55 ? 'crystal' : r < 0.8 ? 'spring' : 'fungi'
}

/** …y en las de más abajo, donde manda el terreno: cristal, brasas o ámbar, con algún lago que brilla solo. */
function deep(g: number, r: number): CaveKind {
  switch (zoneOf(g)) {
    case 'ember': return r < 0.6 ? 'ember' : r < 0.85 ? 'lake' : 'crystal'
    case 'amber': return r < 0.62 ? 'amber' : r < 0.88 ? 'lake' : 'ember'
    default: return r < 0.55 ? 'crystal' : r < 0.9 ? 'lake' : 'spring'
  }
}

/** El terreno de una mina y lo que ya está abierto en él. */
export class MineField {
  /** 0 tierra blanda, 1 piedra, 2 roca dura. */
  readonly rock = new Uint8Array(MINE_TILES)
  readonly what = new Uint8Array(MINE_TILES)
  /** Cavidad a la que pertenece cada casilla (1…; 0 = ninguna). */
  readonly room = new Uint8Array(MINE_TILES)
  /** Golpes que lleva cada casilla a medio picar. */
  readonly wear = new Float32Array(MINE_TILES)
  readonly caves: readonly MineCave[]
  readonly bones: readonly MineBones[]
  readonly ores: readonly MineralId[]
  /** (L5·12–17) Bóveda, lagos y raíces fosilizadas. */
  readonly depths: Depths
  /** Lago al que se acaba de llegar con el último `dig` (−1 = ninguno), y vetas que han quedado sueltas con él. */
  breached = -1
  readonly freed: number[] = []
  /** Última columna abierta del todo a cada lado del pozo, por galería. */
  readonly west: number[] = []
  readonly east: number[] = []
  /** Cambia cada vez que se abre algo: el dibujo rehace solo lo que toca. */
  version = 0

  constructor(readonly biome: PlayableBiomeId, readonly isle: MineIsle) {
    this.ores = BIOME_MINERALS[biome]
    const seed = (isle.seed ^ Math.imul(isle.cycle + 1, 0x9e3779b1)) >>> 0
    const rng = mulberry(seed)
    for (let r = 0; r < MINE.rows; r++) {
      const [soft, hard] = MINE.rock[galleryOf(r)] ?? [0.3, 0.2]
      for (let c = -MINE.half; c <= MINE.half; c++) {
        // Ruido en manchas alargadas, como los estratos; se reparte casi uniforme entre 0 y 1.
        const n = grain(seed, c / 5.2, r / 2.1) * 0.62 + grain(seed + 7, c / 1.7, r / 1.3) * 0.38
        const u = Math.max(0, Math.min(1, (n - 0.5) * 1.7 + 0.5))
        this.rock[mineIndex(c, r)] = u < soft ? 0 : u > 1 - hard ? 2 : 1
      }
    }
    const bones: MineBones[] = []
    const caves: MineCave[] = []
    this.bones = bones
    this.caves = caves
    // Por tandas, cada una con su propia racha de suertes: ampliar la mina hacia abajo no mueve lo de arriba.
    for (let from = 0; from < MINE.galleries; from += MINE.band) {
      const to = Math.min(MINE.galleries, from + MINE.band)
      const luck = from === 0 ? rng : mulberry((seed + from) >>> 0)
      this.placeBones(biome, luck, from, to, bones)
      this.placeCaves(biome, luck, from, to, caves)
      this.placeVeins(biome, luck, from, to)
    }
    this.depths = depthsOf(this)
    for (let g = 0; g < isle.deep; g++) this.openStation(g)
    for (let g = 0; g < MINE.galleries; g++) this.measure(g)
    // Una galería que ya pasaba por donde ahora hay un lago: se ve entero, con su techo.
    for (const q of this.depths.lakes) if (bare(this, q)) this.flood(q)
    if (bare(this, this.depths.vault)) this.strip(this.depths.vault, 1)
    this.freed.length = 0
  }

  // ---------------------------------------------------------------- terreno

  private placeBones(biome: PlayableBiomeId, rng: Rng, from: number, to: number, out: MineBones[]): void {
    const B = MINE.bones
    const all = isSea(biome) ? WATER_BONES : LAND_BONES
    // Mientras queden sin salir, ninguno se repite.
    const pool = all.filter((id) => !out.some((b) => b.id === id))
    let side = rng() < 0.5 ? -1 : 1
    for (let g = from; g < to; g++) {
      if (pool.length === 0) pool.push(...all)
      const id = pool.splice(Math.floor(rng() * pool.length), 1)[0] ?? 'trex'
      // Uno a cada lado; el primero, cerca del pozo.
      const near = B.from + Math.floor(rng() * (g === 0 ? 6 : B.to - B.from))
      const c = side > 0 ? near : -near - B.w + 1
      side = -side
      const r = topRow(g) - 1
      out.push({ id, gallery: g, c, r })
      for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) this.what[mineIndex(c + x, r + y)] = BONE
    }
  }

  private placeCaves(biome: PlayableBiomeId, rng: Rng, from: number, to: number, out: MineCave[]): void {
    const hot = biome === 'ash_peaks' || biome === 'geothermal_rift'
    for (let g = from; g < to; g++) {
      const n = MINE.caves[0] + (rng() < 0.5 ? MINE.caves[1] - MINE.caves[0] : 0)
      for (let k = 0; k < n; k++) for (let tries = 0; tries < 12; tries++) {
        const w = MINE.cave[0] + Math.floor(rng() * (MINE.cave[1] - MINE.cave[0] + 1))
        const side = (k + g) % 2 === 0 ? 1 : -1
        const near = 14 + Math.floor(rng() * (MINE.half - w - 18))
        const c = side > 0 ? near : -near - w + 1
        if (!this.free(g, c - 3, w + 6)) continue
        const r = rng()
        const kind = g < MINE.band ? shallow(g, hot, r) : deep(g, r)
        out.push({ kind, gallery: g, c, w, raise: Math.max(2, w - 4) })
        this.carve(out.length, g, c, w, Math.max(2, w - 4))
        break
      }
    }
  }

  private free(g: number, c: number, w: number): boolean {
    for (let x = c; x < c + w; x++) {
      if (x < -MINE.half || x > MINE.half) return false
      const i = mineIndex(x, topRow(g))
      if (this.what[i] !== PLAIN || this.room[i] !== 0) return false
    }
    return true
  }

  private carve(id: number, g: number, c: number, w: number, raise: number): void {
    const from = Math.floor((w - raise) / 2)
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < MINE.tall; y++) this.room[mineIndex(c + x, topRow(g) + y)] = id
      if (x >= from && x < from + raise) this.room[mineIndex(c + x, topRow(g) - 1)] = id
    }
  }

  private placeVeins(biome: PlayableBiomeId, rng: Rng, from: number, to: number): void {
    const share = MINE.amberShare * (biome === 'amber_canyon' ? 2 : 1)
    const low = topRow(from) - 1
    const high = floorRow(to - 1)
    for (let g = from; g < to; g++) {
      const tiers = MINE.tiers[g] ?? [1, 0, 0]
      const amber = share * (zoneOf(g) === 'amber' ? MINE.amberDeep : 1)
      for (const side of [-1, 1]) {
        for (let at = MINE.shaft + MINE.station + 2 + rng() * 4; at < MINE.half - 2; at += MINE.veinEvery * (0.5 + rng())) {
          const what = rng() < amber ? AMBER_VEIN : ORE + this.pick(tiers, rng)
          // Los preciosos vienen en vetas cortas.
          const [lo, hi] = MINE.vein
          const n = Math.max(1, lo + Math.floor(rng() * (hi - lo + 1)) - (what >= ORE + 4 ? 2 : 0))
          this.vein(what, side * Math.round(at), topRow(g) + Math.floor(rng() * 4.4) - 0.7, n, rng, low, high)
        }
      }
    }
    // Las cavidades crían minerales en el techo y en las paredes.
    for (const v of this.caves) {
      if (v.gallery < from) continue
      const tiers = MINE.tiers[v.gallery] ?? [1, 0, 0]
      for (let k = 0; k < 3; k++) {
        const c = v.c + (k === 0 ? -1 : k === 1 ? v.w : Math.floor(v.w / 2 + (rng() - 0.5) * 3))
        const r = k === 2 ? floorRow(v.gallery) : topRow(v.gallery) + Math.floor(rng() * MINE.tall)
        const i = mineIndex(c, r)
        if (inMine(c, r) && this.what[i] === PLAIN && this.room[i] === 0) this.what[i] = v.kind === 'amber' ? AMBER_VEIN : ORE + this.pick(tiers, rng)
      }
    }
  }

  /** Cuál de los cinco minerales: categoría por su peso y, dentro de ella, a suertes. */
  private pick(w: readonly [number, number, number], rng: Rng): number {
    let k = rng() * (w[0] + w[1] + w[2])
    if ((k -= w[0]) < 0) return rng() < 0.5 ? 0 : 1
    if ((k -= w[1]) < 0) return rng() < 0.5 ? 2 : 3
    return 4
  }

  private vein(what: number, c0: number, r0: number, n: number, rng: Rng, low: number, high: number): void {
    let c = c0
    let r = Math.floor(r0)
    const dir = rng() < 0.5 ? -1 : 1
    for (let k = 0, tries = 0; k < n && tries < 20; tries++) {
      const i = mineIndex(c, r)
      const g = galleryOf(r)
      if (inMine(c, r) && r >= low && r <= high && Math.abs(c) > MINE.shaft + MINE.station && r >= topRow(g) - 1 && r <= floorRow(g) && this.what[i] === PLAIN && this.room[i] === 0) {
        this.what[i] = what
        k++
      }
      if (rng() < 0.6) c += dir
      else r += rng() < 0.5 ? 1 : -1
    }
  }

  // ---------------------------------------------------------------- lo abierto

  open(c: number, r: number): boolean {
    return inMine(c, r) && this.isle.dug[mineIndex(c, r)] === 1
  }

  /** Sin picar y con el aire al lado (hacia arriba, abajo o los costados). */
  exposed(c: number, r: number): boolean {
    return inMine(c, r) && !this.open(c, r) && this.lakeAt(c, r) < 0 && (this.open(c - 1, r) || this.open(c + 1, r) || this.open(c, r - 1) || this.open(c, r + 1))
  }

  /** Lago ya descubierto que hay en una casilla de galería o de su suelo (−1 si ninguno). */
  lakeAt(c: number, r: number): number {
    const g = galleryOf(r)
    if (r < topRow(g)) return -1
    return this.depths.lakes.findIndex((q) => q.gallery === g && c >= q.c && c < q.c + q.w && bare(this, q))
  }

  /** Mineral que hay en una casilla (null si no es de mineral). */
  mineral(i: number): MineralId | null {
    return this.ores[(this.what[i] ?? 0) - ORE] ?? null
  }

  /** Golpes de pico que aguanta. */
  strength(i: number): number {
    const w = this.what[i] ?? 0
    const H = MINE.hits
    const base = w === AMBER_VEIN ? H.amber : w === BONE ? H.bone : w >= ORE ? H.ore : H[ROCKS[this.rock[i] ?? 1] ?? 'stone']
    return base * (MINE.tough[galleryOf(rowOf(i))] ?? 1)
  }

  /** El pozo y el anchurón de una galería a la que acaba de llegar. */
  private openStation(g: number): void {
    const dug = this.isle.dug
    for (let r = g === 0 ? 0 : floorRow(g - 1); r < floorRow(g); r++) for (let c = -MINE.shaft; c <= MINE.shaft; c++) dug[mineIndex(c, r)] = 1
    for (let r = topRow(g); r < floorRow(g); r++) for (let c = -MINE.shaft - MINE.station; c <= MINE.shaft + MINE.station; c++) dug[mineIndex(c, r)] = 1
  }

  /** Hasta dónde se puede andar por una galería. */
  private measure(g: number): void {
    const clear = (c: number): boolean => {
      for (let r = topRow(g); r < floorRow(g); r++) if (!this.open(c, r)) return false
      return true
    }
    let c = this.west[g] ?? 0
    while (clear(c - 1)) c--
    this.west[g] = c
    c = this.east[g] ?? 0
    while (clear(c + 1)) c++
    this.east[g] = c
  }

  /** Abre una casilla. Devuelve la cavidad a la que se ha llegado (índice) o −1. */
  dig(i: number): number {
    const c = colOf(i)
    const r = rowOf(i)
    this.isle.dug[i] = 1
    this.wear[i] = 0
    let found = -1
    for (let k = 0; k < 4; k++) {
      const x = c + (k === 0 ? 1 : k === 1 ? -1 : 0)
      const y = r + (k === 2 ? 1 : k === 3 ? -1 : 0)
      if (!inMine(x, y)) continue
      const id = this.room[mineIndex(x, y)] ?? 0
      if (id === 0 || this.open(x, y)) continue
      for (let j = 0; j < MINE_TILES; j++) if (this.room[j] === id) this.isle.dug[j] = 1
      found = id - 1
    }
    this.breached = this.breach(c, r)
    this.measure(galleryOf(r))
    this.version++
    return found
  }

  /** (L5·13) Si la casilla (c, r) toca un lago, la caverna entera queda al aire. */
  private breach(c: number, r: number): number {
    const g = galleryOf(r)
    if (r < topRow(g) || r >= floorRow(g)) return -1
    const k = this.depths.lakes.findIndex((q) => q.gallery === g && c >= q.c - 1 && c <= q.c + q.w)
    const q = this.depths.lakes[k]
    if (!q || bare(this, q)) return -1
    this.flood(q)
    return k
  }

  /** Abre una caverna de agua entera: el techo sube una casilla, menos en las orillas. */
  private flood(q: { readonly gallery: number; readonly c: number; readonly w: number }): void {
    this.freed.length = 0
    const g = q.gallery
    for (let x = q.c; x < q.c + q.w; x++) for (let y = topRow(g) - 1; y < floorRow(g); y++) {
      if (y < topRow(g) && (x < q.c + 1 || x > q.c + q.w - 2)) continue
      const i = mineIndex(x, y)
      if (this.isle.dug[i] !== 1 && (this.what[i] ?? 0) !== PLAIN) this.freed.push(i)
      this.isle.dug[i] = 1
    }
    this.strip(q, 0)
  }

  /** Quita el entibado y las antorchas de un tramo (y de `pad` casillas a cada lado): estorban a lo que hay detrás. */
  private strip(q: { readonly gallery: number; readonly c: number; readonly w: number }, pad: number): void {
    const out = (i: number): boolean => galleryOf(rowOf(i)) !== q.gallery || colOf(i) < q.c - pad || colOf(i) >= q.c + q.w + pad
    this.isle.torches = this.isle.torches.filter(out)
    this.isle.frames = this.isle.frames.filter(out)
  }

  /** ¿Está el pozo listo para llegar a la galería siguiente? */
  get ripe(): boolean {
    const g = this.isle.deep - 1
    return this.advance(g) >= (MINE.unlock[g] ?? Infinity)
  }

  /** Un pozo más hondo: se abre la galería siguiente. */
  deepen(): number {
    const g = this.isle.deep
    if (g >= MINE.galleries) return -1
    this.isle.deep = g + 1
    this.openStation(g)
    this.measure(g)
    this.version++
    return g
  }

  /** Columnas ganadas en una galería, sin contar el anchurón. */
  advance(g: number): number {
    return Math.max(0, (this.east[g] ?? 0) - (this.west[g] ?? 0) - 2 * (MINE.shaft + MINE.station))
  }

  /** ¿No queda frente por ningún lado? */
  finished(g: number): boolean {
    return (this.east[g] ?? 0) >= MINE.half && (this.west[g] ?? 0) <= -MINE.half
  }

  get spent(): boolean {
    if (this.isle.deep < MINE.galleries) return false
    for (let g = 0; g < MINE.galleries; g++) if (!this.finished(g)) return false
    return true
  }

  /** Huesos que quedan por descubrir de un esqueleto. */
  bonesLeft(b: MineBones): number {
    let n = 0
    for (let y = 0; y < MINE.bones.h; y++) for (let x = 0; x < MINE.bones.w; x++) if (!this.open(b.c + x, b.r + y)) n++
    return n
  }

  bonesAt(i: number): MineBones | null {
    if (this.what[i] !== BONE) return null
    const c = colOf(i)
    const g = galleryOf(rowOf(i))
    for (const b of this.bones) if (b.gallery === g && c >= b.c && c < b.c + MINE.bones.w) return b
    return null
  }

  /** Lo excavado de una galería y de toda la mina (0–1). */
  progress(g: number): number {
    return Math.min(1, this.advance(g) / (2 * (MINE.half - MINE.shaft - MINE.station)))
  }
}

// ---------------------------------------------------------------- guardado

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

/** Casillas abiertas, a 6 por letra; lo que queda por debajo de lo último excavado no se escribe. */
function pack(dug: Uint8Array): string {
  let out = ''
  for (let i = 0; i < dug.length; i += 6) {
    let v = 0
    for (let k = 0; k < 6; k++) if (dug[i + k] === 1) v |= 1 << k
    out += B64[v] ?? 'A'
  }
  return out.replace(/A+$/, '')
}

function unpack(text: string): Uint8Array {
  const dug = new Uint8Array(MINE_TILES)
  for (let i = 0; i < text.length; i++) {
    const v = B64.indexOf(text[i] ?? 'A')
    for (let k = 0; k < 6; k++) if (v > 0 && v & (1 << k) && i * 6 + k < MINE_TILES) dug[i * 6 + k] = 1
  }
  return dug
}

export interface MineSave {
  auto: boolean
  wait: number
  minerals: Record<MineralId, number>
  found: Record<MineralId, number>
  tools: Record<MineToolId, number>
  count: readonly number[]
  seeds: number
  relay: boolean
  islands: Partial<Record<PlayableBiomeId, { seed: number; cycle: number; deep: number; dug: string; torches: readonly number[]; frames: readonly number[]; vault?: readonly [number, number, number]; lakes?: number; roots?: number }>>
}

export function saveMine(s: MineState): MineSave {
  const islands: MineSave['islands'] = {}
  for (const b of PLAYABLE_BIOMES) {
    const i = s.islands[b]
    if (!i) continue
    const v = i.vault
    islands[b] = {
      seed: i.seed, cycle: i.cycle, deep: i.deep, dug: pack(i.dug), torches: i.torches, frames: i.frames,
      ...(v.seen > 0 ? { vault: [v.seen, Math.round(v.wear * 10) / 10, v.open ? 1 : 0] as const } : {}),
      ...(i.lakes > 0 ? { lakes: i.lakes } : {}),
      ...(i.roots > 0 ? { roots: i.roots } : {}),
    }
  }
  return { auto: s.auto, wait: Math.round(s.wait), minerals: s.minerals, found: s.found, tools: s.tools, count: [s.tiles, s.amber, s.caves, s.skeletons, s.vaults, s.lakes], seeds: s.seeds, relay: s.relay, islands }
}

const whole = (v: unknown, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0)
const tiles = (v: unknown, max: number): number[] => {
  if (!Array.isArray(v)) return []
  const seen = new Set<number>()
  for (const n of v) if (typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < MINE_TILES && seen.size < max) seen.add(n)
  return [...seen]
}

/** Lee la mina de una partida guardada: lo que no cuadre se queda en su valor inicial. */
export function parseMine(raw: unknown): MineState {
  const s = newMineState()
  if (typeof raw !== 'object' || raw === null) return s
  const o = raw as Record<string, unknown>
  s.auto = o['auto'] !== false
  if (typeof o['wait'] === 'number' && Number.isFinite(o['wait'])) s.wait = Math.max(0, Math.min(MINE.auto.first + MINE.auto.every, o['wait']))
  const own = (o['minerals'] ?? {}) as Record<string, unknown>
  const all = (o['found'] ?? {}) as Record<string, unknown>
  for (const id of MINERAL_IDS) {
    s.minerals[id] = whole(own[id], 1e7)
    s.found[id] = Math.max(s.minerals[id], whole(all[id], 1e8))
  }
  const tools = (o['tools'] ?? {}) as Record<string, unknown>
  for (const id of MINE_TOOLS) s.tools[id] = whole(tools[id], MINE.tools.max)
  const count: readonly unknown[] = Array.isArray(o['count']) ? o['count'] : []
  s.tiles = whole(count[0], 1e9)
  s.amber = whole(count[1], 1e9)
  s.caves = whole(count[2], 1e9)
  s.skeletons = whole(count[3], 1e9)
  s.vaults = whole(count[4], 1e9)
  s.lakes = whole(count[5], 1e9)
  s.seeds = whole(o['seeds'], 1e6)
  s.relay = o['relay'] === true
  const islands = (o['islands'] ?? {}) as Record<string, unknown>
  for (const b of PLAYABLE_BIOMES) {
    const raw2 = islands[b]
    if (typeof raw2 !== 'object' || raw2 === null) continue
    const q = raw2 as Record<string, unknown>
    if (typeof q['seed'] !== 'number' || typeof q['dug'] !== 'string') continue
    const vault: readonly unknown[] = Array.isArray(q['vault']) ? q['vault'] : []
    const wear = vault[1]
    s.islands[b] = {
      seed: whole(q['seed'], 4294967295),
      cycle: whole(q['cycle'], 1e6),
      deep: Math.max(1, whole(q['deep'], MINE.galleries)),
      dug: unpack(q['dug']),
      torches: tiles(q['torches'], MINE.maxTorches),
      frames: tiles(q['frames'], MINE.maxTorches),
      vault: { seen: whole(vault[0], 99), wear: typeof wear === 'number' && Number.isFinite(wear) ? Math.max(0, Math.min(VAULT.hits, wear)) : 0, open: vault[2] === 1 },
      lakes: whole(q['lakes'], 255),
      roots: whole(q['roots'], 65535),
    }
  }
  return s
}

// ---------------------------------------------------------------- mejoras

/** Piezas de una categoría en el almacén. */
export function stock(s: MineState, tier: number): number {
  let n = 0
  for (const id of MINERAL_IDS) if (MINERAL_TIER[id] === tier) n += s.minerals[id]
  return n
}

export function toolCost(s: MineState, id: MineToolId): { tiers: readonly [number, number, number]; funds: number } | null {
  const lv = s.tools[id]
  const tiers = MINE.tools.cost[lv]
  const funds = MINE.tools.funds[lv]
  return tiers === undefined || funds === undefined ? null : { tiers, funds }
}

export function canUpgrade(s: MineState, id: MineToolId, funds: number): boolean {
  const c = toolCost(s, id)
  return c !== null && funds >= c.funds && c.tiers.every((n, tier) => stock(s, tier) >= n)
}

/** Paga la mejora con lo que más haya de cada categoría. Los fondos los cobra quien llama. */
export function upgradeTool(s: MineState, id: MineToolId): void {
  const c = toolCost(s, id)
  if (!c) return
  spendMinerals(s, c.tiers)
  s.tools[id]++
}

/** Gasta piezas de cada categoría, de lo que más haya. */
export function spendMinerals(s: MineState, tiers: readonly [number, number, number]): void {
  tiers.forEach((n, tier) => {
    for (let left = n; left > 0; left--) {
      let top: MineralId | null = null
      for (const m of MINERAL_IDS) if (MINERAL_TIER[m] === tier && s.minerals[m] > (top === null ? 0 : s.minerals[top])) top = m
      if (top === null) break
      s.minerals[top]--
    }
  })
}
