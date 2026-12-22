import { DISTRICTS } from '../../game/config'
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../../game/speciesCatalog'
import { createCanvas } from './pixelArt'
import type { AnimRow, BakedSheet } from './sheet'
import { colorTable, TONE_COUNT } from './dino/palette'
import { Raster } from './dino/Raster'
import { Frame, type Pose } from './dino/rig'
import { ART, type SpeciesArt } from './dino/speciesArt'

/**
 * (L4·31) Las 108 especies a resolución de 1 píxel, como las personas, los vehículos y los biomas.
 *
 * Cada animal es una piel continua sobre una espina, con volumen, vientre, dibujo de piel propio, patas
 * articuladas y una cabeza de su familia (`dino/rig.ts`). Los planos corporales están en `dino/plans.ts`
 * (bípedo, cuadrúpedo, volador, nadador) y las proporciones y colores de cada especie en `dino/speciesArt.ts`.
 *
 * Escala única: 62 px = 1,75 m. Hasta la altura de una persona, la talla crece rápido; por encima se comprime
 * para que un saurópodo de 13 m quepa en 140 px sin dejar de ser el más alto. Nunca se cruzan: el animal más
 * grande de verdad siempre se dibuja más grande.
 *
 * Se hornea perezosamente una vez por especie (y la variante rara, solo si aparece); nunca por frame.
 */
export const DINO_ROWS: readonly AnimRow[] = [
  { name: 'idle', count: 4 },
  { name: 'walk', count: 6 },
  { name: 'roar', count: 3 },
  { name: 'eat', count: 4 },
  // (L3·34) Beber: el hocico baja al agua (los saurópodos doblan todo el cuello).
  { name: 'drink', count: 2 },
]
/** Los voladores añaden una fila: posados, con las alas plegadas y los pies en el borde inferior de la celda. */
const FLYER_ROWS: readonly AnimRow[] = [...DINO_ROWS, { name: 'perch', count: 4 }]
const rowsOf = (id: SpeciesId): readonly AnimRow[] => (SPECIES[id].diet === 'flyer' ? FLYER_ROWS : DINO_ROWS)
const COLS = 6

/** Alto máximo de una hoja: por encima, el escenario de 140 px no la mostraría entera. */
const MAX_H = 98
const PERSON_PX = 62
const PERSON_M = 1.75

/** Píxeles de una talla real en metros (alto, envergadura o largo según el animal). Siempre creciente. */
export function dinoPixels(by: SpeciesArt['by'], metres: number): number {
  const k = metres / PERSON_M
  if (by === 'stature') return PERSON_PX * Math.pow(k, k < 1 ? 0.5 : 0.2)
  return PERSON_PX * Math.pow(k, 0.4)
}

// ---------------------------------------------------------------- posturas

const TAU = Math.PI * 2
const ROAR: readonly (readonly [number, number])[] = [[7, 0.35], [17, 0.85], [20, 1]]
/** Comer: muerde abajo, levanta el bocado y mastica. [cabeza abajo, boca, lleva comida] */
const EAT: readonly (readonly [number, number, boolean])[] = [[0.92, 0.6, false], [0.6, 0.3, true], [0.32, 0.5, true], [0.44, 0.12, true]]

function poseOf(anim: string, i: number): Pose {
  const p: Pose = { phase: -1, breathe: 0, sway: 0, headUp: 0, jaw: 0, low: 0, blink: false, food: false }
  if (anim === 'idle' || anim === 'perch') {
    p.perched = anim === 'perch'
    p.breathe = Math.sin((i / 4) * TAU)
    p.sway = Math.cos((i / 4) * TAU) * 0.9
    p.headUp = p.breathe * 1.4
    p.blink = i === 3
  } else if (anim === 'walk') {
    p.phase = i / 6
    p.sway = Math.sin((i / 6) * TAU + 0.6)
    p.headUp = Math.cos((i / 6) * TAU * 2) * 1.6
  } else if (anim === 'roar') {
    const r = ROAR[i] ?? [0, 0]
    p.headUp = r[0]
    p.jaw = r[1]
    p.breathe = 1
    p.sway = i - 1
  } else if (anim === 'eat') {
    const e = EAT[i] ?? [0, 0, false]
    p.low = e[0]
    p.jaw = e[1]
    p.food = e[2]
    p.sway = Math.sin((i / 4) * TAU) * 0.7
  } else {
    p.low = 1
    p.jaw = i === 0 ? 0.12 : 0.26
    p.sway = i === 0 ? -0.4 : 0.4
  }
  return p
}

// ---------------------------------------------------------------- dibujo indexado

const RW = 340
const RH = 230
const OX = 176
let shared: Raster | null = null
function raster(): Raster {
  shared ??= new Raster(RW, RH)
  return shared
}

function render(a: SpeciesArt, s: number, anim: string, i: number): Raster {
  const r = raster()
  r.clear()
  const land = a.by === 'stature'
  const oy = land ? RH - 3 : RH / 2
  r.floor = land ? oy : RH - 1
  a.draw(new Frame(r, OX, oy, s), poseOf(anim, i))
  return r
}

interface Box { x0: number; y0: number; x1: number; y1: number }

function boxOf(r: Raster, b: Box): void {
  for (let y = 0; y < RH; y++) {
    const row = y * RW
    for (let x = 0; x < RW; x++) {
      if (r.mat[row + x] === 0) continue
      if (x < b.x0) b.x0 = x
      if (x > b.x1) b.x1 = x
      if (y < b.y0) b.y0 = y
      if (y > b.y1) b.y1 = y
    }
  }
}
const emptyBox = (): Box => ({ x0: RW, y0: RH, x1: -1, y1: -1 })

const scales = new Map<SpeciesId, number>()

/** Escala de dibujo que deja al animal en su talla real (se mide parado; los contornos cuentan). */
function scaleOf(id: SpeciesId): number {
  const known = scales.get(id)
  if (known !== undefined) return known
  const a = ART[id]
  const target = Math.min(dinoPixels(a.by, a.size), a.by === 'stature' ? MAX_H - 3 : 400)
  let s = 0.8
  for (let k = 0; k < 3; k++) {
    const b = emptyBox()
    boxOf(render(a, s, 'idle', 0), b)
    s *= target / Math.max(4, a.by === 'stature' ? b.y1 - b.y0 + 1 : b.x1 - b.x0 + 1)
  }
  scales.set(id, s)
  return s
}

/** Todas las celdas de una especie en índices (material × 7 + tono), con un recorte común. */
interface Cells { w: number; h: number; data: Uint8Array; rows: readonly AnimRow[] }

/** `k` dibuja al animal más pequeño (otro plano de la escena) con el mismo trazo limpio. */
function cellsOf(id: SpeciesId, k = 1, only?: readonly string[]): Cells {
  const a = ART[id]
  const rows = only ? rowsOf(id).filter((r) => only.includes(r.name)) : rowsOf(id)
  let s = scaleOf(id) * k
  let b = emptyBox()
  // Cada celda se dibuja una vez y se guarda con su propio recorte; al final todas comparten el común.
  let parts: { b: Box; d: Uint8Array }[] = []
  for (let pass = 0; pass < 3; pass++) {
    b = emptyBox()
    parts = []
    let ground = -1
    for (const row of rows) for (let i = 0; i < row.count; i++) {
      const r = render(a, s, row.name, i)
      const q = emptyBox()
      boxOf(r, q)
      const pw = q.x1 - q.x0 + 1
      const d = new Uint8Array(pw * (q.y1 - q.y0 + 1))
      for (let y = q.y0, n = 0; y <= q.y1; y++) for (let x = q.x0; x <= q.x1; x++, n++) {
        const m = r.mat[y * RW + x] ?? 0
        if (m !== 0) d[n] = m * TONE_COUNT + (r.tone[y * RW + x] ?? 0)
      }
      if (row.name === 'perch') {
        // Los pies, en el borde inferior común; el ancho se centra en el de vuelo.
        if (ground < 0) ground = q.y1
        const dy = b.y1 - ground
        const dx = Math.round((b.x0 + b.x1 - q.x0 - q.x1) / 2)
        q.y0 += dy
        q.y1 += dy
        q.x0 += dx
        q.x1 += dx
      }
      parts.push({ b: q, d })
      b.x0 = Math.min(b.x0, q.x0); b.y0 = Math.min(b.y0, q.y0); b.x1 = Math.max(b.x1, q.x1); b.y1 = Math.max(b.y1, q.y1)
    }
    // Si alguna postura (el rugido de un gigante) no cabe en el escenario, se ajusta el conjunto.
    const h = (b.y1 - b.y0 + 1) / k
    if (h <= MAX_H) break
    s *= (MAX_H - 0.5) / h
    scales.set(id, s / k)
  }
  const w = b.x1 - b.x0 + 1
  const h = b.y1 - b.y0 + 1
  const data = new Uint8Array(w * h * rows.reduce((n, r) => n + r.count, 0))
  parts.forEach((q, i) => {
    const pw = q.b.x1 - q.b.x0 + 1
    for (let y = q.b.y0; y <= q.b.y1; y++) {
      data.set(q.d.subarray((y - q.b.y0) * pw, (y - q.b.y0 + 1) * pw), i * w * h + (y - b.y0) * w + q.b.x0 - b.x0)
    }
  })
  return { w, h, data, rows }
}

function paintSheet(c: Cells, table: Uint8Array): BakedSheet {
  const { w, h } = c
  const canvas = createCanvas(w * COLS, h * c.rows.length)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D no disponible')
  const img = ctx.createImageData(canvas.width, canvas.height)
  const out = new Uint32Array(img.data.buffer)
  // Color empaquetado (little endian: ABGR).
  const rgba = new Uint32Array(table.length / 3)
  for (let i = 0; i < rgba.length; i++) rgba[i] = ((255 << 24) | ((table[i * 3 + 2] ?? 0) << 16) | ((table[i * 3 + 1] ?? 0) << 8) | (table[i * 3] ?? 0)) >>> 0
  const frames: Record<string, number> = {}
  const rows: Record<string, number> = {}
  let n = 0
  c.rows.forEach((row, ri) => {
    frames[row.name] = row.count
    rows[row.name] = ri
    for (let i = 0; i < row.count; i++) {
      for (let y = 0; y < h; y++) {
        const to = (ri * h + y) * canvas.width + i * w
        for (let x = 0; x < w; x++) {
          const v = c.data[n + y * w + x] ?? 0
          if (v !== 0) out[to + x] = rgba[v] ?? 0
        }
      }
      n += w * h
    }
  })
  ctx.putImageData(img, 0, 0)
  return { canvas, frameWidth: w, frameHeight: h, frames, rows }
}

// ---------------------------------------------------------------- API

export interface DinoSheets {
  readonly normal: BakedSheet
  /** Se hornea la primera vez que se pide. */
  readonly rare: BakedSheet
}

class LazySheets implements DinoSheets {
  readonly normal: BakedSheet
  private rareSheet: BakedSheet | null = null

  constructor(private readonly id: SpeciesId, private readonly k: number) {
    this.normal = paintSheet(cellsOf(id, k), colorTable(ART[id].n))
  }

  get rare(): BakedSheet {
    this.rareSheet ??= paintSheet(cellsOf(this.id, this.k), colorTable(ART[this.id].r))
    return this.rareSheet
  }
}

const sheets = new Map<SpeciesId, DinoSheets>()
const parkSheets = new Map<SpeciesId, DinoSheets>()

/** Hojas de una especie (se hornean la primera vez que aparece; después es una búsqueda en un Map). `park` = a la escala de los recintos. */
export function dinoSheets(id: SpeciesId, park = false): DinoSheets {
  const m = park ? parkSheets : sheets
  let s = m.get(id)
  if (!s) {
    s = new LazySheets(id, park ? DISTRICTS.scale : 1)
    m.set(id, s)
  }
  return s
}

/** Versión lejana de una especie (fondo de los biomas): solo anda y pasta. Quien la pide la guarda ya teñida. */
export function dinoMini(id: SpeciesId, k: number): BakedSheet {
  const s = scaleOf(id)
  const sheet = paintSheet(cellsOf(id, k, ['walk', 'idle', 'eat']), colorTable(ART[id].n))
  // El redondeo de un dibujo tan pequeño no debe cambiar la talla de la especie en primer plano.
  scales.set(id, s)
  return sheet
}

/** Hornea todas las especies de golpe (pruebas y hoja de contacto). */
export function bakeAllDinosaurs(): void {
  for (const id of SPECIES_IDS) dinoSheets(id)
}

/** Una sola celda recortada (retratos, paneles y estatuas): no hornea la hoja entera. */
export function dinoPortrait(id: SpeciesId, rare = false, anim = 'idle', cell = 0): HTMLCanvasElement {
  const a = ART[id]
  const r = render(a, scaleOf(id), anim, cell)
  const b = emptyBox()
  boxOf(r, b)
  const w = b.x1 - b.x0 + 1
  const h = b.y1 - b.y0 + 1
  const c = createCanvas(w, h)
  const ctx = c.getContext('2d')
  if (ctx) {
    const img = ctx.createImageData(w, h)
    r.paint(colorTable(rare ? a.r : a.n), img.data, b.x0, b.y0, w, h)
    ctx.putImageData(img, 0, 0)
  }
  return c
}

/** Color de la cáscara del huevo de cada especie (incubadora). */
export function dinoEggColor(id: SpeciesId): string {
  return ART[id].n.belly
}
