import { DISTRICTS } from '../../game/config'
import { attackStyle, SPECIES, SPECIES_IDS, type SpeciesId } from '../../game/speciesCatalog'
import { angleOf, DINO_ANGLES, setTurn } from './dinoTurn'
import { createCanvas } from './pixelArt'
import type { AnimRow, BakedSheet } from './sheet'
import { canvasBytes, SheetCache } from './SheetCache'
import { colorTable, TONE_COUNT, turnTable } from './dino/palette'
import { Raster } from './dino/Raster'
import { Frame, REST, type Pose } from './dino/rig'
import { ART, type SpeciesArt } from './dino/speciesArt'
import { STRIKE_ROWS, strikePose } from './dino/strikes'
import { TurnRaster } from './dino/TurnRaster'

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
/** (L4·44) Los herbívoros, otra: ramonear del comedero con la cabeza a media altura. */
const BROWSER_ROWS: readonly AnimRow[] = [...DINO_ROWS, { name: 'browse', count: 4 }]
const rowsOf = (id: SpeciesId): readonly AnimRow[] => (SPECIES[id].diet === 'flyer' ? FLYER_ROWS : SPECIES[id].diet === 'herbivore' ? BROWSER_ROWS : DINO_ROWS)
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

/** Ramonear: tira de la rama, la arranca y mastica. [cuello estirado, ángulo de la cabeza, boca, lleva hojas] */
const BROWSE: readonly (readonly [number, number, number, boolean])[] = [[0.62, 8, 0.6, false], [0.5, 14, 0.2, true], [0.3, 4, 0.42, true], [0.3, 2, 0.08, true]]

function poseOf(anim: string, i: number): Pose {
  const p: Pose = { ...REST }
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
  } else if (anim === 'browse') {
    const e = BROWSE[i] ?? BROWSE[0] ?? [0, 0, 0, false]
    p.reach = e[0]
    p.aim = e[1]
    p.jaw = e[2]
    p.food = e[3]
    p.sway = Math.cos((i / 4) * TAU) * 0.8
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

function render(a: SpeciesArt, s: number, anim: string, i: number, alpha = false): Raster {
  const p = poseOf(anim, i)
  p.alpha = alpha
  return renderPose(a, s, p)
}

function renderPose(a: SpeciesArt, s: number, pose: Pose): Raster {
  const r = raster()
  r.clear()
  const land = a.by === 'stature'
  const oy = land ? RH - 3 : RH / 2
  r.floor = land ? oy : RH - 1
  a.draw(new Frame(r, OX, oy, s), pose)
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
interface Cells { w: number; h: number; data: Uint8Array; rows: readonly AnimRow[]; box: Box; s: number }

/** `k` dibuja al animal más pequeño (otro plano de la escena) con el mismo trazo limpio. */
function cellsOf(id: SpeciesId, k = 1, only?: readonly string[], alpha = false): Cells {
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
      const { b: q, d } = cut(render(a, s, row.name, i, alpha), row.name === 'perch' ? emptyBox() : b)
      if (row.name === 'perch') {
        // Los pies, en el borde inferior común; el ancho se centra en el de vuelo.
        if (ground < 0) ground = q.y1
        const dy = b.y1 - ground
        const dx = Math.round((b.x0 + b.x1 - q.x0 - q.x1) / 2)
        q.y0 += dy
        q.y1 += dy
        q.x0 += dx
        q.x1 += dx
        b.x0 = Math.min(b.x0, q.x0); b.y0 = Math.min(b.y0, q.y0); b.x1 = Math.max(b.x1, q.x1); b.y1 = Math.max(b.y1, q.y1)
      }
      parts.push({ b: q, d })
    }
    // Si alguna postura (el rugido de un gigante) no cabe en el escenario, se ajusta el conjunto.
    const h = (b.y1 - b.y0 + 1) / k
    if (h <= MAX_H) break
    s *= (MAX_H - 0.5) / h
    // El penacho del Alfa no cambia la talla de los demás.
    if (!alpha) scales.set(id, s / k)
  }
  return pack(parts, b, rows, s)
}

/** Junta las celdas sueltas en una tira con el recorte común `b`. */
function pack(parts: readonly { b: Box; d: Uint8Array }[], b: Box, rows: readonly AnimRow[], s: number): Cells {
  const w = b.x1 - b.x0 + 1
  const h = b.y1 - b.y0 + 1
  const data = new Uint8Array(w * h * rows.reduce((n, r) => n + r.count, 0))
  parts.forEach((q, i) => {
    const pw = q.b.x1 - q.b.x0 + 1
    for (let y = q.b.y0; y <= q.b.y1; y++) {
      data.set(q.d.subarray((y - q.b.y0) * pw, (y - q.b.y0 + 1) * pw), i * w * h + (y - b.y0) * w + q.b.x0 - b.x0)
    }
  })
  return { w, h, data, rows, box: b, s }
}

/** (L4·41) Las seis celdas de ataque, a la misma escala que la hoja normal y con su propio recorte. */
function strikeCells(id: SpeciesId, k: number, alpha: boolean): Cells {
  const a = ART[id]
  const s = scaleOf(id) * k
  const style = attackStyle(id)
  const parts: { b: Box; d: Uint8Array }[] = []
  const b = emptyBox()
  for (const row of STRIKE_ROWS) for (let i = 0; i < row.count; i++) {
    const p = strikePose(style, row.name, i)
    p.alpha = alpha
    parts.push(cut(renderPose(a, s, p), b))
  }
  return pack(parts, b, STRIKE_ROWS, s)
}

/** Recorta lo dibujado, lo guarda en índices y ensancha el recorte común. */
function cut(r: Raster, b: Box): { b: Box; d: Uint8Array } {
  const q = emptyBox()
  boxOf(r, q)
  const pw = q.x1 - q.x0 + 1
  const d = new Uint8Array(pw * (q.y1 - q.y0 + 1))
  for (let y = q.y0, n = 0; y <= q.y1; y++) for (let x = q.x0; x <= q.x1; x++, n++) {
    const m = r.mat[y * RW + x] ?? 0
    if (m !== 0) d[n] = m * TONE_COUNT + (r.tone[y * RW + x] ?? 0)
  }
  b.x0 = Math.min(b.x0, q.x0)
  b.y0 = Math.min(b.y0, q.y0)
  b.x1 = Math.max(b.x1, q.x1)
  b.y1 = Math.max(b.y1, q.y1)
  return { b: q, d }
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

// ---------------------------------------------------------------- de tres cuartos y de frente

let turner: TurnRaster | null = null
/** Paso de cada ángulo: al girar va moviendo las patas (de frente, plantado; los voladores, el ala: 1 arriba, -1 abajo). */
const TURN_PHASE = [0, 0.1, 0.32, 0.56, 0.8, -1] as const
const TURN_FLAP = [0, 0.95, 0.5, 0, -0.35, 0.35] as const

export interface Pixels { w: number; h: number; data: Uint8ClampedArray }

/** El animal de la hoja `c` girado al ángulo `k` (1–5), con su centro inferior en el mismo sitio que la celda de perfil. */
function turnedPixels(id: SpeciesId, c: Pick<Cells, 'box' | 's'>, table: Uint8Array, alpha: boolean, k: number): Pixels {
  const a = ART[id]
  const r = (turner ??= new TurnRaster(RW, RH))
  const phi = angleOf(k)
  const land = a.by === 'stature'
  const oy = land ? RH - 3 : RH / 2
  r.aim(phi, (c.box.x0 + c.box.x1) / 2)
  r.floor = land ? oy : RH - 1
  const pose: Pose = { ...REST, phase: a.by === 'length' && k === 5 ? 0 : TURN_PHASE[k] ?? 0, alpha }
  pose.sway = Math.sin(pose.phase * TAU + 0.6)
  if (a.by === 'span') pose.wing = TURN_FLAP[k] ?? 0
  a.draw(new Frame(r, OX, oy, c.s), pose)
  const b = emptyBox()
  boxOf(r, b)
  // Simétrico respecto al eje: quien lo dibuja lo centra.
  const half = Math.max(r.axis - b.x0, b.x1 - r.axis, 1)
  const w = half * 2 + 1
  const y0 = Math.min(b.y0, c.box.y1)
  const h = c.box.y1 - y0 + 1
  const data = new Uint8ClampedArray(w * h * 4)
  r.paint(turnTable(table, Math.sin(phi)), data, r.axis - half, y0, w, h)
  return { w, h, data }
}

function turnedCell(id: SpeciesId, c: Pick<Cells, 'box' | 's'>, table: Uint8Array, alpha: boolean, k: number): HTMLCanvasElement {
  const p = turnedPixels(id, c, table, alpha, k)
  const canvas = createCanvas(p.w, p.h)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D no disponible')
  const img = ctx.createImageData(p.w, p.h)
  img.data.set(p.data)
  ctx.putImageData(img, 0, 0)
  return canvas
}

/** Los píxeles de una especie, sin lienzo (para las pruebas): de perfil en reposo y en cada ángulo de la vuelta. */
export function turnPixels(id: SpeciesId, rare: boolean): Pixels[] {
  const a = ART[id]
  const c = cellsOf(id, 1)
  const table = colorTable(rare ? a.r : a.n)
  const r = render(a, c.s, a.by === 'span' ? 'walk' : 'idle', 0)
  const data = new Uint8ClampedArray(c.w * c.h * 4)
  r.paint(table, data, c.box.x0, c.box.y0, c.w, c.h)
  const out: Pixels[] = [{ w: c.w, h: c.h, data }]
  for (let k = 1; k <= DINO_ANGLES; k++) out.push(turnedPixels(id, c, table, false, k))
  return out
}

// ---------------------------------------------------------------- API

export interface DinoSheets {
  readonly normal: BakedSheet
  /** Se hornea la primera vez que se pide. */
  readonly rare: BakedSheet
}

class LazySheets implements DinoSheets {
  readonly normal: BakedSheet
  /** Recorte de la hoja normal: la de ataque se coloca respecto a él. */
  readonly box: Box
  private rareSheet: BakedSheet | null = null

  constructor(private readonly id: SpeciesId, private readonly k: number, private readonly alpha = false) {
    const c = cellsOf(id, k, undefined, alpha)
    this.box = c.box
    this.normal = this.paint(c, false)
  }

  get rare(): BakedSheet {
    if (!this.rareSheet) {
      this.rareSheet = this.paint(cellsOf(this.id, this.k, undefined, this.alpha), true)
      sheets.trim()
    }
    return this.rareSheet
  }

  get bytes(): number {
    return canvasBytes(this.normal.canvas) + (this.rareSheet ? canvasBytes(this.rareSheet.canvas) : 0)
  }

  private paint(c: Cells, rare: boolean): BakedSheet {
    const table = colorTable(rare ? ART[this.id].r : ART[this.id].n)
    const sheet = paintSheet(c, table)
    // Solo hacen falta las medidas: las celdas no se guardan.
    const size = { box: c.box, s: c.s }
    setTurn(sheet.canvas, (k) => turnedCell(this.id, size, table, this.alpha, k))
    return sheet
  }
}

/** (L4·95) Memoria para las hojas de todas las especies y para las de ataque. Caben las 108 a la escala del Parque. */
const SHEET_BUDGET = 104 * 1024 * 1024
const STRIKE_BUDGET = 24 * 1024 * 1024
/** Por especie, tres hojas: a su talla (0), a la escala del Parque (1) y Alfa (2). */
const sheets = new SheetCache<LazySheets>(SHEET_BUDGET, (s) => s.bytes)

/** Hojas de una especie (se hornean la primera vez que aparece; después es una búsqueda en un Map). `park` = a la escala de los recintos. */
export function dinoSheets(id: SpeciesId, park = false): DinoSheets {
  return lazy(id, park)
}

/** (L4·43) El Alfa de un recinto: su cresta, sus cicatrices y su porte, a la escala del Parque. */
export function alphaSheets(id: SpeciesId): DinoSheets {
  return alphaLazy(id)
}

function alphaLazy(id: SpeciesId): LazySheets {
  const key = SPECIES_IDS.indexOf(id) * 3 + 2
  return sheets.get(key) ?? sheets.set(key, new LazySheets(id, DISTRICTS.scale, true))
}

function lazy(id: SpeciesId, park: boolean): LazySheets {
  const key = SPECIES_IDS.indexOf(id) * 3 + (park ? 1 : 0)
  return sheets.get(key) ?? sheets.set(key, new LazySheets(id, park ? DISTRICTS.scale : 1))
}

/** Hoja de ataque: (`ax`, `ay`) lleva el centro inferior de su celda desde el de la hoja normal. */
export interface StrikeSheet extends BakedSheet {
  readonly ax: number
  readonly ay: number
}

/** Por especie, en ocho casillas: rara (1), a la escala del Parque (2) y Alfa (4). */
const strikes = new SheetCache<StrikeSheet>(STRIKE_BUDGET, (s) => canvasBytes(s.canvas))

/** (L4·41) Preparación y golpe de una especie (se hornea la primera vez que entra en combate). */
export function strikeSheet(id: SpeciesId, rare = false, park = false, alpha = false): StrikeSheet {
  const key = SPECIES_IDS.indexOf(id) * 8 + (rare ? 1 : 0) + (park ? 2 : 0) + (alpha ? 4 : 0)
  let s = strikes.get(key)
  if (!s) {
    const base = (alpha ? alphaLazy(id) : lazy(id, park)).box
    const c = strikeCells(id, park ? DISTRICTS.scale : 1, alpha)
    s = { ...paintSheet(c, colorTable(rare ? ART[id].r : ART[id].n)), ax: (c.box.x0 + c.box.x1 - base.x0 - base.x1) / 2, ay: c.box.y1 - base.y1 }
    strikes.set(key, s)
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

/** Una sola celda recortada (retratos, paneles y estatuas): no hornea la hoja entera. */
export function dinoPortrait(id: SpeciesId, rare = false, anim = 'idle', cell = 0, alpha = false): HTMLCanvasElement {
  const a = ART[id]
  const r = render(a, scaleOf(id), anim, cell, alpha)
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

/** Lienzo de las láminas: más ancho que el de las hojas, para dibujar en grande al animal más largo. */
const PLATE_RW = 640
const PLATE_RH = 330

/** El animal dibujado de nuevo a gran tamaño (no ampliado) para que llene `maxW` × `maxH` px: láminas de la Enciclopedia. */
export function dinoDrawing(id: SpeciesId, maxW: number, maxH: number, rare = false): HTMLCanvasElement {
  const a = ART[id]
  const r = new Raster(PLATE_RW, PLATE_RH)
  const land = a.by === 'stature'
  const oy = land ? PLATE_RH - 3 : PLATE_RH / 2
  r.floor = land ? oy : PLATE_RH - 1
  const pose = poseOf('idle', 0)
  let s = scaleOf(id)
  let b = emptyBox()
  for (let k = 0; k < 4; k++) {
    r.clear()
    a.draw(new Frame(r, PLATE_RW / 2, oy, s), pose)
    b = { x0: PLATE_RW, y0: PLATE_RH, x1: -1, y1: -1 }
    for (let y = 0; y < PLATE_RH; y++) for (let x = 0; x < PLATE_RW; x++) {
      if (r.mat[y * PLATE_RW + x] === 0) continue
      b.x0 = Math.min(b.x0, x)
      b.x1 = Math.max(b.x1, x)
      b.y0 = Math.min(b.y0, y)
      b.y1 = Math.max(b.y1, y)
    }
    const fit = Math.min(maxW / (b.x1 - b.x0 + 1), maxH / (b.y1 - b.y0 + 1))
    // La última pasada solo mide: el dibujo ya está a su tamaño.
    if (k === 3 || (fit >= 1 && fit < 1.02)) break
    s *= fit * 0.995
  }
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
