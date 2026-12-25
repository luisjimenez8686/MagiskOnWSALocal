import { MINE } from '../../game/config'
import { mulberry } from '../../game/world/AtlasSystem'
import type { PlayableBiomeId } from '../../game/world/biomes'
import { zoneOf, type MineZone } from '../../game/world/Levels'
import { BONE, CAVE_KINDS, colAt, floorY, inMine, MINE_TILES, mineIndex, PLAIN, type CaveKind, type MineCave, type MineField } from '../../game/world/Mine'
import { clamp, haze, hex, mix, ramp, rgb, type Ramp, type RGB } from '../art/Painter'
import { MATS } from '../destinations/kit'
import { skeletonMount } from '../LabArt'
import { createCanvas, ctx2d, type Ctx2D } from '../sprites/pixelArt'
import { crumbs, fossil, FOSSILS, vein } from './stamps'

/**
 * El terreno de la mina, píxel a píxel: estratos ondulados con tierra, piedra o roca dura, la pared del fondo de lo ya
 * excavado, el suelo pisado y los huesos que van quedando al aire. Se hornea en trozos de 10 × 5 casillas, repartido en
 * varios fotogramas, y al picar solo se rehace lo que cambia.
 */
const T = MINE.tile
export const CHUNK_W = T * 10
export const CHUNK_H = T * 5
/** Primera columna de casillas del primer trozo, y trozos a lo ancho y a lo hondo. */
const FIRST = -90
const COLS = 18
const ROWS = MINE.rows / 5
/** Hasta dónde se nota en el dibujo una casilla recién abierta (px). */
const REACH = 32
/** Trozos en memoria: dos pantallas anchas. */
const KEEP = 44
/** Hombro del pozo: sus paredes van entibadas, rectas. */
const SHAFT = MINE.shaft * T + T / 2

// ---------------------------------------------------------------- ruido

const N = 256
const GRAIN = new Float32Array(N * N)
{
  const rng = mulberry(0x51a7e)
  for (let i = 0; i < GRAIN.length; i++) GRAIN[i] = rng()
}
const at = (i: number, j: number, s: number): number => GRAIN[(((j + s * 71) & 255) << 8) | ((i + s * 113) & 255)] ?? 0

/** Ruido suave (0–1). */
function noise(x: number, y: number, s: number): number {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const u = x - i
  const v = y - j
  const a = u * u * (3 - 2 * u)
  const b = v * v * (3 - 2 * v)
  return (at(i, j, s) * (1 - a) + at(i + 1, j, s) * a) * (1 - b) + (at(i, j + 1, s) * (1 - a) + at(i + 1, j + 1, s) * a) * b
}

/** Resultado de `cell`: distancias a los dos centros más cercanos, desvío hasta el primero y su número. */
const F = { d1: 0, d2: 0, dx: 0, dy: 0, id: 0 }
/** Bloques irregulares: a cuál pertenece el píxel y lo cerca que está de la junta. */
function cell(x: number, y: number, size: number, s: number): void {
  const gx = x / size
  const gy = y / size
  const ci = Math.floor(gx)
  const cj = Math.floor(gy)
  let d1 = 1e9
  let d2 = 1e9
  for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
    const dx = gx - (i + 0.12 + at(i, j, s) * 0.76)
    const dy = (gy - (j + 0.12 + at(i, j, s + 1) * 0.76)) * 1.25
    const d = dx * dx + dy * dy
    if (d < d1) {
      d2 = d1
      d1 = d
      F.dx = dx
      F.dy = dy
      F.id = at(i, j, s + 2)
    } else if (d < d2) d2 = d
  }
  F.d1 = Math.sqrt(d1) * size
  F.d2 = Math.sqrt(d2) * size
}

// ---------------------------------------------------------------- colores

/** Tono de cada galería: tierra, piedra y roca dura. Se mezclan con los de la isla. */
const SOFT = ['#7a5236', '#8a5538', '#6f6156', '#4f5468', '#483a52', '#4c4270', '#54342e', '#4a2628', '#5c4526', '#6a4e1e'] as const
const STONE = ['#8b8078', '#8d6c58', '#6b7682', '#575f86', '#50446c', '#6450a0', '#5c4144', '#4e2f36', '#6b5034', '#7a5a2c'] as const
const HARD = ['#6c6c7a', '#605f70', '#4c5c74', '#3f4a76', '#3a3056', '#43357c', '#39262e', '#2c1a22', '#43301f', '#4c3418'] as const
const DARK = '#130e1b'
export const CAVE_TINT: Readonly<Record<CaveKind, string>> = { crystal: '#8f6ae0', fungi: '#3fae7a', spring: '#3f8fd0', ember: '#e0602c', lake: '#2fb8c8', amber: '#e89a2c' }
/** Lo que corre por las grietas de cada zona: raicillas y cuarzo arriba; amatista, lava o ámbar más abajo. */
export const ZONE_GLOW: Readonly<Partial<Record<MineZone, string>>> = { crystal: '#a884ff', ember: '#ff6a24', amber: '#ffb43c' }
const GLOWS: readonly MineZone[] = ['crystal', 'ember', 'amber']

/** Bajo la Laguna la roca está empapada: todo tira al azul verdoso. */
const WET = '#2f8aa0'

const blend = (a: RGB, b: string, t: number): string => hex(mix(a, rgb(b), t))

/** Rampas de una isla, en una tabla: [estrato × 4 + (tierra, piedra, dura, pared del fondo)] y, después, una pared por tipo de cavidad y lo que brilla en cada zona. */
const BANDS = MINE.galleries + 1
const CAVE_SET = BANDS * 4
const GLOW_SET = CAVE_SET + CAVE_KINDS.length
const SETS = GLOW_SET + GLOWS.length
function palette(biome: PlayableBiomeId): Uint8Array {
  const m = MATS[biome]
  const wet = biome === 'coral_lagoon'
  const soak = (c: string, t: number): string => (wet ? blend(rgb(c), WET, t) : c)
  const out = new Uint8Array(SETS * 21)
  const set = (k: number, r: Ramp): void => r.forEach((c, i) => out.set(c.map(Math.round), k * 21 + i * 3))
  for (let s = 0; s < BANDS; s++) {
    const g = Math.max(0, s - 1)
    const band = m.strata?.[(s + 1) % m.strata.length] ?? m.rock
    const soft = ramp(soak(s === 0 ? blend(m.soil[3], '#3f2a20', 0.22) : blend(m.soil[3], SOFT[g] ?? SOFT[0], Math.min(0.86, 0.42 + g * 0.1)), 0.34), 0.95)
    const stone = ramp(soak(blend(band[3], STONE[g] ?? STONE[0], Math.min(0.86, 0.4 + g * 0.1)), 0.4), 0.95, '#15132e')
    const hard = ramp(soak(blend(m.rock[3], HARD[g] ?? HARD[0], Math.min(0.94, 0.55 + g * 0.09)), 0.3), 1, '#0e0e2a', '#e4ecff')
    set(s * 4, soft)
    set(s * 4 + 1, stone)
    set(s * 4 + 2, hard)
    set(s * 4 + 3, haze(ramp(blend(mix(soft[3], stone[3], 0.55), wet ? '#2a7a98' : '#5a4a58', wet ? 0.45 : 0.2), 0.72), wet ? '#062030' : DARK, 0.5))
  }
  CAVE_KINDS.forEach((k, i) => set(CAVE_SET + i, haze(ramp(blend(m.rock[3], CAVE_TINT[k], 0.3), 0.95), DARK, 0.48)))
  GLOWS.forEach((z, i) => set(GLOW_SET + i, ramp(ZONE_GLOW[z] ?? '#ffffff', 1, z === 'crystal' ? '#2a1466' : '#4a1408', '#fff4d8')))
  return out
}

// ---------------------------------------------------------------- trozos

interface Chunk {
  readonly i: number
  readonly j: number
  readonly canvas: HTMLCanvasElement
  readonly g: Ctx2D
  /** Listo para verse (aunque le falte rehacer algo). */
  ready: boolean
  /** Lo que falta por rehacer, en px del trozo (x1 ≤ x0 = nada). */
  x0: number
  y0: number
  x1: number
  y1: number
  used: number
}

/** Láminas del montaje de un esqueleto, para enseñarlo solo donde ya está excavado. */
interface Bones {
  readonly data: Uint8ClampedArray
  readonly w: number
  readonly h: number
}

export class StrataBaker {
  private field: MineField | null = null
  private colors: Uint8Array = new Uint8Array(0)
  private biome: PlayableBiomeId | null = null
  private version = -1
  private readonly dug = new Uint8Array(MINE_TILES)
  private readonly chunks = new Map<number, Chunk>()
  private tick = 0
  private readonly bones = new Map<string, Bones>()
  private readonly img = new ImageData(CHUNK_W, CHUNK_H)
  /** Trozo que se está pintando y la fila por la que va. */
  private job: Chunk | null = null
  private row = 0
  private rect = { x0: 0, y0: 0, x1: 0, y1: 0 }
  /** Cavidades a la altura de la fila que se está pintando. */
  private readonly near: MineCave[] = []

  /** Prepara el terreno de una isla: si es otro, se empieza de cero; si han picado, se apunta qué rehacer. */
  use(f: MineField): void {
    if (this.field !== f) {
      this.field = f
      this.version = f.version
      this.dug.set(f.isle.dug)
      this.chunks.clear()
      this.job = null
      if (this.biome !== f.biome) this.colors = palette(f.biome)
      this.biome = f.biome
      return
    }
    if (this.version === f.version) return
    this.version = f.version
    const now = f.isle.dug
    for (let k = 0; k < MINE_TILES; k++) if (now[k] !== this.dug[k]) {
      this.dug[k] = now[k] ?? 0
      const c = (k % (MINE.half * 2 + 1)) - MINE.half
      const r = Math.floor(k / (MINE.half * 2 + 1))
      this.dirty(c * T - T / 2 - REACH, r * T - REACH, c * T + T / 2 + REACH, (r + 1) * T + REACH)
    }
  }

  private dirty(x0: number, y0: number, x1: number, y1: number): void {
    for (const k of this.chunks.values()) {
      const [ox, oy] = [this.left(k.i), k.j * CHUNK_H]
      const a = Math.max(0, x0 - ox)
      const b = Math.max(0, y0 - oy)
      const c = Math.min(CHUNK_W, x1 - ox)
      const d = Math.min(CHUNK_H, y1 - oy)
      if (a >= c || b >= d) continue
      if (k.x1 <= k.x0) [k.x0, k.y0, k.x1, k.y1] = [a, b, c, d]
      else [k.x0, k.y0, k.x1, k.y1] = [Math.min(k.x0, a), Math.min(k.y0, b), Math.max(k.x1, c), Math.max(k.y1, d)]
    }
  }

  private left(i: number): number {
    return (FIRST + i * 10) * T - T / 2
  }

  /** Primer y último trozo que tocan un tramo. */
  private span(x0: number, x1: number): [number, number] {
    const a = Math.floor((x0 - this.left(0)) / CHUNK_W)
    const b = Math.floor((x1 - this.left(0)) / CHUNK_W)
    return [Math.max(0, a), Math.min(COLS - 1, b)]
  }

  private chunk(i: number, j: number): Chunk {
    const key = j * COLS + i
    let k = this.chunks.get(key)
    if (!k) {
      if (this.chunks.size >= KEEP) {
        let old: Chunk | null = null
        for (const c of this.chunks.values()) if (c !== this.job && (old === null || c.used < old.used)) old = c
        if (old) this.chunks.delete(old.j * COLS + old.i)
      }
      const canvas = createCanvas(CHUNK_W, CHUNK_H)
      k = { i, j, canvas, g: ctx2d(canvas), ready: false, x0: 0, y0: 0, x1: CHUNK_W, y1: CHUNK_H, used: 0 }
      this.chunks.set(key, k)
    }
    k.used = this.tick
    return k
  }

  /**
   * Pinta lo que falte en una ventana (px de la mina) durante `ms` como mucho. Devuelve true si ya está todo listo.
   */
  bake(x0: number, y0: number, x1: number, y1: number, ms: number): boolean {
    if (!this.field) return false
    this.tick++
    const until = performance.now() + ms
    const [i0, i1] = this.span(x0, x1)
    const j0 = Math.max(0, Math.floor(y0 / CHUNK_H))
    const j1 = Math.min(ROWS - 1, Math.floor(y1 / CHUNK_H))
    for (;;) {
      if (!this.job) {
        // Primero lo que cambia (están picando ahí); después, los trozos por estrenar.
        let next: Chunk | null = null
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const k = this.chunk(i, j)
          if (k.x1 > k.x0 && (next === null || (k.ready && !next.ready))) next = k
        }
        if (!next) return true
        this.job = next
        this.rect.x0 = next.x0
        this.rect.y0 = next.y0
        this.rect.x1 = next.x1
        this.rect.y1 = next.y1
        next.x1 = next.x0
        this.row = this.rect.y0
      }
      const k = this.job
      const q = this.rect
      while (this.row < q.y1) {
        this.paint(k, q.x0, q.x1, this.row++)
        if (performance.now() > until) return false
      }
      k.g.putImageData(this.img, 0, 0, q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0)
      this.stamps(k, q.x0, q.y0, q.x1, q.y1)
      k.ready = true
      this.job = null
    }
  }

  draw(ctx: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number): void {
    const [i0, i1] = this.span(x0, x0 + w)
    const j0 = Math.max(0, Math.floor(y0 / CHUNK_H))
    const j1 = Math.min(ROWS - 1, Math.floor((y0 + h) / CHUNK_H))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = this.chunks.get(j * COLS + i)
      if (k?.ready) ctx.drawImage(k.canvas, this.left(i), j * CHUNK_H)
    }
  }

  // ---------------------------------------------------------------- un píxel

  private open(c: number, r: number): boolean {
    if (r < 0) return c >= -MINE.shaft && c <= MINE.shaft
    return inMine(c, r) && this.dug[mineIndex(c, r)] === 1
  }

  private mount(f: MineField, id: MineField['bones'][number]['id']): Bones {
    const key = `${f.biome}:${id}`
    let b = this.bones.get(key)
    if (!b) {
      const c = skeletonMount(id, false)
      b = { data: ctx2d(c).getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }
      this.bones.set(key, b)
    }
    return b
  }

  private paint(k: Chunk, x0: number, x1: number, row: number): void {
    const f = this.field
    if (!f) return
    const d = this.img.data
    const pal = this.colors
    const ox = this.left(k.i)
    const y = k.j * CHUNK_H + row
    // El suelo de las galerías se pisa: ahí el borde va recto.
    let level = 1
    for (let g = 0; g < MINE.galleries; g++) level = Math.min(level, clamp((Math.abs(y - floorY(g)) - 3) / 10, 0, 1))
    // Las cavidades son obra del agua, no del pico: paredes mucho más irregulares.
    let caves = 0
    for (const v of f.caves) if (Math.abs(y - floorY(v.gallery) + T * 2) < T * 3.6) this.near[caves++] = v
    for (let col = x0; col < x1; col++) {
      const x = ox + col
      let wild = 1
      for (let q = 0; q < caves; q++) {
        const v = this.near[q]
        if (v) wild = Math.max(wild, 1 + 1.15 * clamp(1.6 - Math.abs(x - (v.c + v.w / 2 - 0.5) * T) / T + v.w / 2, 0, 1))
      }
      const plumb = clamp((Math.abs(Math.abs(x) - SHAFT) - 2) / 12, 0, 1)
      const ex = ((noise(x / 10, y / 9, 1) - 0.5) * 11 + (noise(x / 3.6, y / 3.6, 2) - 0.5) * 4.5) * plumb * wild
      const ey = ((noise(x / 10, y / 9, 3) - 0.5) * 10 + (noise(x / 3.6, y / 3.6, 4) - 0.5) * 4.5) * level * wild
      const wx = x + ex
      const wy = y + ey
      const c = colAt(wx)
      const r = Math.floor(wy / T)
      const open = this.open(c, r)
      // A qué distancia queda el borde entre roca y hueco, y hacia dónde.
      const u = wx - (c * T - T / 2)
      const v = wy - r * T
      let near: number = T
      let side = 0
      if (this.open(c, r - 1) !== open && v < near) [near, side] = [v, 1]
      if (this.open(c, r + 1) !== open && T - v < near) [near, side] = [T - v, 2]
      if (this.open(c - 1, r) !== open && u < near) [near, side] = [u, 3]
      if (this.open(c + 1, r) !== open && T - u < near) [near, side] = [T - u, 4]
      for (let q = 0; q < 4; q++) {
        const sx = q & 1 ? 1 : -1
        const sy = q & 2 ? 1 : -1
        const px = sx < 0 ? u : T - u
        const py = sy < 0 ? v : T - v
        if (px >= near || py >= near || this.open(c + sx, r + sy) === open) continue
        const e = Math.sqrt(px * px + py * py)
        if (e < near) [near, side] = [e, py > px ? (sy < 0 ? 1 : 2) : sx < 0 ? 3 : 4]
      }
      // Estrato: bancos ondulados que siguen la pendiente del terreno.
      const sy = y + (noise(x / 70, 0.5, 6) - 0.5) * 30 + (noise(x / 19, y / 40, 7) - 0.5) * 7
      const s = sy < 50 ? 0 : clamp(1 + Math.floor((sy - 50) / (MINE.pitch * T)), 1, MINE.galleries)
      let set: number
      let l: number
      if (open) {
        const room = f.room[inMine(c, r) ? mineIndex(c, r) : 0] ?? 0
        const cave = room > 0 ? f.caves[room - 1] : undefined
        set = cave ? CAVE_SET + CAVE_KINDS.indexOf(cave.kind) : s * 4 + 3
        cell(x, y, cave ? 22 : 17, 11)
        l = (cave ? 0.12 + (noise(x / 26, y / 20, 9) - 0.5) * 1.1 : 0.02) + (F.id - 0.5) * 0.42 - F.dy * 0.3 - F.dx * 0.16 + (noise(x / 3, y / 3, 12) - 0.5) * 0.5
        if (F.d2 - F.d1 < 1.1) l -= 0.42
        // Golpes de pico en la pared, en diagonal.
        else if (!cave && ((x * 0.8 + y * 1.5 + noise(x / 11, y / 11, 13) * 40) % 13) < 1.3 && noise(x / 8, y / 8, 14) > 0.52) l += 0.3
        // Banco del estrato, apenas insinuado.
        if (!cave && ((sy + 400) % 19) < 1.2) l -= 0.3
        if (near < 14) l -= (1 - near / 14) * (side === 1 ? 0.95 : side === 2 ? 0.3 : 0.6)
        // Cantos caídos al pie de la pared.
        if (side === 2 && near < 5 + noise(x / 9, 1.5, 15) * 9 - 5 && at(Math.floor(x / 3), Math.floor(y / 2.5), 16) > 0.42) {
          set = s * 4 + 1
          l = -0.35 - (y % 3) * 0.16
        }
        const b = this.skeleton(f, x, y)
        if (b > 0) {
          if (near >= 1.2) {
            this.put(d, col, row, (b >> 16) & 255, (b >> 8) & 255, b & 255)
            continue
          }
        } else if (b < 0) l -= 0.55
        if (near < 1.1) l = -1.2
      } else {
        const kx = colAt(x + (noise(x / 15, y / 15, 17) - 0.5) * 30)
        const ky = Math.floor((y + (noise(x / 15, y / 15, 18) - 0.5) * 26) / T)
        const kind = s === 0 ? 0 : inMine(kx, ky) ? f.rock[mineIndex(kx, ky)] ?? 1 : 1
        set = s * 4 + kind
        if (kind === 0) {
          // Tierra: grano fino, capas y cantos sueltos con su luz.
          l = (noise(x / 5, y / 4, 19) - 0.5) * 0.7 + (at(x, y, 20) - 0.5) * 0.42
          const bank = Math.floor((sy + 400) / 8.5)
          l += (at(bank, 3, 21) - 0.5) * 0.5
          cell(x, y, 11, 22)
          const size = 1.4 + F.id * 2.6
          if (F.id > 0.55 && F.d1 < size) {
            set = s * 4 + 1
            l = 0.3 - (F.dy * 1.1 + F.dx * 0.8) * 2.4 - (F.d1 > size - 1 ? 0.45 : 0)
          }
        } else {
          // Piedra: bloques con su cara y su junta; la dura, en losas grandes y con aristas vivas.
          cell(x, y * (kind === 2 ? 1 : 1.15), kind === 2 ? 23 : 15, kind === 2 ? 26 : 23)
          const gap = F.d2 - F.d1
          l = (F.id - 0.5) * (kind === 2 ? 0.75 : 0.6) - F.dy * 0.62 - F.dx * 0.34 + (at(x, y, 25) - 0.5) * 0.24 + (noise(x / 4, y / 4, 27) - 0.5) * 0.3
          if (gap < 1.2) l -= 0.75
          else if (gap < 2.6 && F.dy + F.dx * 0.6 < 0) l += 0.45
          if (kind === 2 && at(x, y, 28) > 0.994) l = 1
        }
        // Vetillas claras que cruzan los estratos hondos.
        const glow = s >= 5 ? GLOWS.indexOf(zoneOf(s - 1)) : -1
        const thread = Math.abs(noise(x / 34, y / 21, 29) - 0.5)
        if (s >= 2 && thread < 0.006 + noise(x / 9, y / 9, 30) * 0.007) {
          l += 0.7
          if (glow >= 0) [set, l] = [GLOW_SET + glow, 0.35 + (at(x, y, 33) - 0.5) * 0.5]
        } else if (glow >= 0 && near > 3) {
          // Abajo del todo la roca está preñada: alrededor de cada hilo, un halo, y en las juntas, lo que se filtra.
          if (thread < 0.022) l += 0.3
          else if (noise(x / 27, y / 19, 34) > 0.7 && F.d2 - F.d1 < 1.3) [set, l] = [GLOW_SET + glow, -0.25 + (noise(x / 5, y / 5, 35) - 0.5) * 0.9]
        }
        // Junta entre un estrato y el siguiente.
        const seam = (sy - 50) % (MINE.pitch * T)
        if (sy > 48 && Math.min(Math.abs(seam), MINE.pitch * T - Math.abs(seam)) < 1.1) l -= 0.45
        if (side === 1 && near < 8) {
          // Suelo pisado: tierra apretada, más clara arriba.
          set = s * 4
          l = near < 1.6 ? 0.72 : near < 3 ? 0.42 : 0.12 + (at(x, y, 31) - 0.5) * 0.5 - (near - 3) * 0.04
        } else if (near < 1.1) l = -1.25
        else if (near < 5) l += side === 2 ? -0.12 : 0.42
        else if (near < 11) l += side === 2 ? -0.05 : 0.14
        else l -= Math.min(0.24, (near - 11) * 0.02)
      }
      const q = (set * 7 + clamp(Math.round(3 + l * 3 + (at(x & 3, y & 3, 32) - 0.5) * 0.35), 0, 6)) * 3
      this.put(d, col, row, pal[q] ?? 0, pal[q + 1] ?? 0, pal[q + 2] ?? 0)
    }
  }

  private put(d: Uint8ClampedArray, x: number, y: number, r: number, g: number, b: number): void {
    const o = (y * CHUNK_W + x) * 4
    d[o] = r
    d[o + 1] = g
    d[o + 2] = b
    d[o + 3] = 255
  }

  /** Color del hueso que asoma en un punto (0 = nada; −1 = la sombra que deja en la pared). */
  private skeleton(f: MineField, x: number, y: number): number {
    for (const b of f.bones) {
      const u = x - (b.c * T - T / 2)
      const v = y - b.r * T
      if (u < 0 || v < 0 || u >= MINE.bones.w * T || v >= MINE.bones.h * T) continue
      const m = this.mount(f, b.id)
      const o = (v * m.w + u) * 4
      if ((m.data[o + 3] ?? 0) > 120) return ((m.data[o] ?? 0) << 16) | ((m.data[o + 1] ?? 0) << 8) | (m.data[o + 2] ?? 0) | 0x1000000
      const p = ((v - 2) * m.w + u - 2) * 4
      return u >= 2 && v >= 2 && (m.data[p + 3] ?? 0) > 120 ? -1 : 0
    }
    return 0
  }

  /** Lo que hay metido en la roca: vetas, ámbar, esquirlas de hueso y algún fósil pequeño. */
  private stamps(k: Chunk, x0: number, y0: number, x1: number, y1: number): void {
    const f = this.field
    if (!f) return
    const ox = this.left(k.i)
    const oy = k.j * CHUNK_H
    const g = k.g
    g.save()
    g.beginPath()
    g.rect(x0, y0, x1 - x0, y1 - y0)
    g.clip()
    const c0 = Math.floor((ox + x0) / T + 0.5) - 1
    const c1 = Math.floor((ox + x1) / T + 0.5) + 1
    const r0 = Math.floor((oy + y0) / T) - 1
    const r1 = Math.floor((oy + y1) / T) + 1
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (!inMine(c, r) || this.open(c, r)) continue
      const i = mineIndex(c, r)
      const what = f.what[i] ?? 0
      const x = c * T - ox
      const y = r * T + T / 2 - oy
      const roll = at(c + 500, r, 40)
      if (what === PLAIN) {
        // De vez en cuando, un fósil pequeño en la roca blanda.
        if (r > 1 && f.rock[i] !== 2 && (f.room[i] ?? 0) === 0 && roll > 0.972) g.drawImage(fossil(Math.floor(at(c, r, 41) * FOSSILS)), x - 9, y - 9)
        continue
      }
      if (what === BONE) {
        if (roll > 0.35) g.drawImage(crumbs(Math.floor(roll * 31) % 4), x - 12, y - 12)
        continue
      }
      const id = f.mineral(i) ?? 'amber'
      g.drawImage(vein(id, Math.floor(roll * 97) % 4), x - 14, y - 14)
      // La veta sigue de una casilla a otra.
      for (const [dx, dy] of LINKS) {
        const n = inMine(c + dx, r + dy) ? mineIndex(c + dx, r + dy) : -1
        if (n >= 0 && f.what[n] === what && !this.open(c + dx, r + dy)) g.drawImage(vein(id, 4 + (dx > 0 ? 0 : 1)), x - 14 + dx * 12, y - 14 + dy * 12)
      }
    }
    g.restore()
  }
}

const LINKS: readonly (readonly [number, number])[] = [[1, 0], [0, 1]]
