import { pedestalFar } from '../../game/park/ParkMap'
import { PIECE_IDS, type PieceId } from '../../game/park/Pedestals'
import { ball, bar, DARK_STEEL, OAK, post } from '../art/build'
import { fernBush } from '../art/flora'
import { clump, tuft } from '../art/nature'
import { bayer, Painter, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'
import { trophyArt } from '../TrophyArt'
import { BRONZE, BULB, FERN, FOAM, LEAF, PINK, SAND, STONE, WATER, YEL } from './parkKit'

/**
 * (L5·10) Los cuatro pedestales de la plaza, en el plano de la fuente (35 px por metro): un zócalo de piedra de sesenta
 * centímetros con su placa y, encima, la pieza que se haya puesto; los vacíos llevan una jardinera.
 */
export const PLINTH_W = 44
export const PLINTH_H = 24
/** Lienzo de una pieza suelta (con el pie en la última fila), para la Tableta. */
export const PIECE_W = 52
export const PIECE_H = 58

const SLATE = ramp('#4e4c62', 0.95, '#1c1830', '#a8a4c4')
/** Ámbar visto a contraluz: del pardo del borde al dorado del centro. */
const RESIN = ramp('#e88a1c', 1, '#5a1c10', '#ffe9a0')
const FROND = rgb('#4a1f0a')
const GLASS_EDGE = rgb('#e8fbff')
/** Una isla de la maqueta por bioma, en el orden del archipiélago: suelo y relieve. */
const ISLES: readonly (readonly [Ramp, Ramp])[] = [
  ['#5a9a3e', '#2f7a3a'], ['#e2cd98', '#5a9a3e'], ['#8a5a44', '#d8483c'], ['#4a7a4a', '#2f5a4a'],
  ['#e8f2f6', '#9ac4dc'], ['#e2b46a', '#b8603c'], ['#c8643c', '#e8923c'], ['#79ad44', '#c8b848'],
  ['#9ab86a', '#b3a690'], ['#7c9a8a', '#5a6a8a'], ['#2f9f96', '#ec7aa4'], ['#6a5a8a', '#9a62d6'],
].map(([a, b]) => [ramp(a ?? '#5a9a3e'), ramp(b ?? '#2f7a3a')] as const)

/** Zócalo: basa, dado con placa de bronce y cornisa. `base` = primera fila de suelo. */
function plinth(p: Painter, cx: number, base: number, seed: number): void {
  p.begin()
  p.area(cx - 22, base - PLINTH_H, cx + 22, base, (x, y) => {
    const j = y - (base - PLINTH_H)
    const hw = j < 4 ? 21 : j < 6 ? 19 : j > 20 ? 22 : j > 18 ? 20 : 17
    const u = (x + 0.5 - cx) / hw
    if (Math.abs(u) > 1) return null
    const edge = j === 0 || j === 19 || j === 21 ? 0.55 : j === 4 || j === 5 ? -0.55 : j === 6 ? -0.35 : 0
    return tone(STONE, 0.28 - u * 0.42 + edge + p.relief(x, y, 5, seed) * 0.55 + (hash(x, y, seed) > 0.94 ? -0.22 : 0))
  })
  p.end({ ink: 0.62, shadow: 0.35 })
  // Placa con dos renglones grabados.
  p.begin()
  p.rect(cx - 9, base - 15, 18, 8, tone(BRONZE, 0.25))
  p.rect(cx - 9, base - 15, 18, 1, tone(BRONZE, 0.85))
  p.end({ ink: 0.5, shadow: 0.1 })
  p.rect(cx - 6, base - 12, 12, 1, tone(BRONZE, -0.55))
  p.rect(cx - 4, base - 10, 8, 1, tone(BRONZE, -0.55))
  for (const d of [-20, 20]) tuft(p, cx + d, base + 1, 5, 4, LEAF, seed + d, { spread: 0.8 })
}

/** Jardinera de un pedestal vacío. */
function planter(p: Painter, cx: number, base: number, seed: number): void {
  p.begin()
  p.area(cx - 13, base - 9, cx + 13, base, (x, y) => {
    const j = y - base + 9
    const hw = j < 2 ? 13 : 11.5 - (j - 2) * 0.35
    const u = (x + 0.5 - cx) / hw
    return Math.abs(u) > 1 ? null : tone(STONE, 0.4 - u * 0.5 + (j === 0 ? 0.4 : j === 2 ? -0.5 : 0) + ((x - cx + 40) % 5 === 0 && j > 3 ? -0.3 : 0))
  })
  p.end({ ink: 0.55, shadow: 0.25 })
  fernBush(p, cx, base - 8, 17, FERN, seed)
  clump(p, cx, base - 11, 11, 5, LEAF, seed + 4, { leaf: 3, ragged: 0.8, dots: seed % 2 ? PINK : YEL, dotAmount: 0.35 })
}

/** Gota de ámbar de medio metro sobre una taza de piedra oscura, con un brote de helecho dentro. */
function amberFountain(p: Painter, cx: number, base: number, on: boolean): void {
  // Pie y taza.
  p.begin()
  p.area(cx - 24, base - 15, cx + 24, base, (x, y) => {
    const j = y - base + 15
    const hw = j < 3 ? 23 : j < 8 ? 21.5 - (j - 3) * (j - 3) * 0.75 : j > 12 ? 10 : 6
    const u = (x + 0.5 - cx) / Math.max(1, hw)
    return Math.abs(u) > 1 ? null : tone(SLATE, 0.3 - u * 0.5 + (j === 0 ? 0.6 : j === 3 ? -0.45 : 0) + p.relief(x, y, 4, 31) * 0.4)
  })
  p.end({ ink: 0.6, shadow: 0.3 })
  p.area(cx - 20, base - 16, cx + 20, base - 13, (x, y) => (Math.abs(x + 0.5 - cx) > 20 - (y === base - 16 ? 2 : 0) ? null : tone(WATER, 0.35 + (hash(x >> 1, y, 5) - 0.5) * 0.7)))
  // La gota: más densa en el borde, encendida por dentro.
  const top = base - 51
  const h = 36
  p.begin()
  p.area(cx - 13, top, cx + 14, top + h, (x, y) => {
    const v = (y - top) / h
    const hw = v < 0.62 ? 12.5 * Math.pow(v / 0.62, 0.72) : 12.5 * Math.sqrt(Math.max(0, 1 - Math.pow((v - 0.62) / 0.4, 2)))
    const u = (x + 0.5 - cx) / Math.max(0.6, hw)
    if (Math.abs(u) > 1) return null
    const core = 1 - Math.hypot(u, (v - 0.6) * 1.5)
    const swirl = Math.sin(u * 3 + v * 9 + p.noise(x, y, 7, 11) * 4) * 0.14
    return tone(RESIN, -0.45 + core * 1.25 + swirl - u * 0.22 + (on ? 0.22 : 0) + (bayer(x, y) - 0.5) * 0.1)
  })
  p.end({ ink: 0.55, shadow: 0.1 })
  // Un brote de helecho de hace cien millones de años: tallo curvo, foliolos que menguan y la punta enrollada.
  for (let k = 0; k <= 22; k++) {
    const q = k / 22
    const x = cx + 2 - Math.sin(q * 2.4) * 3.4
    const y = top + 31 - k
    p.put(x, y, FROND)
    if (k < 3 || k > 20) continue
    const len = Math.round(5.6 * Math.sin(Math.PI * Math.min(1, 0.16 + q * 0.86)))
    if (k % 2 === 0) for (let i = 1; i <= len; i++) {
      p.put(x - i, y - (i >> 1), FROND, i === len ? 0.5 : 0.85)
      p.put(x + i, y - (i >> 1), FROND, i === len ? 0.4 : 0.7)
    }
  }
  for (const [dx, dy] of [[-1, 8], [0, 7], [1, 7], [2, 8], [2, 9], [1, 10]] as const) p.put(cx + dx, top + dy + 1, FROND, 0.85)
  // Destello del pulido y burbujas.
  for (const [dx, dy, a] of [[-5, 9, 0.95], [-6, 11, 0.95], [-7, 13, 0.8], [-7, 15, 0.55], [-4, 8, 0.7], [6, 28, 0.4], [4, 30, 0.35]] as const) p.put(cx + dx, top + dy, FOAM, a)
}

/** Maqueta del archipiélago: todas las islas en su mar, en una mesa de roble y bajo una vitrina. */
function model(p: Painter, cx: number, base: number, on: boolean): void {
  // Mesa.
  for (const d of [-17, 17]) post(p, cx + d, base - 7, base, 3, OAK)
  p.begin()
  p.rect(cx - 23, base - 11, 46, 5, tone(OAK, 0.1))
  p.rect(cx - 23, base - 11, 46, 1, tone(OAK, 0.75))
  p.end({ ink: 0.6, shadow: 0.35 })
  // Mar en perspectiva, con su orilla clara alrededor de cada isla.
  const y0 = base - 27
  const y1 = base - 11
  const half = (y: number): number => 16.5 + ((y - y0) / (y1 - y0)) * 5
  p.area(cx - 23, y0, cx + 23, y1, (x, y) => (Math.abs(x + 0.5 - cx) > half(y) ? null : tone(WATER, 0.12 + (p.noise(x, y * 2, 5, 9) > 0.62 ? 0.4 : 0) - ((y - y0) / (y1 - y0)) * 0.2)))
  const lights: (readonly [number, number])[] = []
  ISLES.forEach(([land, peak], i) => {
    const row = Math.floor(i / 4)
    const y = y0 + 3 + row * 5
    const x = Math.round(cx + (((i % 4) - 1.5) / 2 + (row === 1 ? 0.12 : -0.08)) * half(y) * 1.12)
    const w = 2 + (i % 3 === 1 ? 1 : 0)
    p.rect(x - w - 1, y + 1, w * 2 + 2, 1, tone(WATER, 0.9))
    p.rect(x - w, y, w * 2, 1, tone(i % 4 === 1 ? SAND : land, 0.35))
    p.rect(x - w + 1, y - 1, w * 2 - 2, 1, tone(peak, 0.45))
    p.put(x - (i % 2), y - 2, tone(peak, 0.75))
    lights.push([x, y - 1])
  })
  // Vitrina: aristas de latón, cristal con dos reflejos y tapa.
  const top = base - 46
  for (const d of [-17, 17]) p.line(cx + d, top + 3, cx + d, y0, 1, tone(BRONZE, 0.1), 0.8)
  for (let y = top + 3; y < y1; y++) for (let x = cx - 21; x < cx + 21; x++) {
    const s = (x - cx) * 0.9 + (y - top)
    p.put(x, y, GLASS_EDGE, (s > 2 && s < 7) || (s > 10 && s < 12) ? 0.4 : 0.1)
  }
  if (on) for (const [x, y] of lights) p.put(x, y, BULB)
  p.begin()
  for (const d of [-22, 21]) p.rect(cx + d, top + 2, 1, y1 - top - 2, tone(BRONZE, d < 0 ? 0.7 : 0.1))
  p.rect(cx - 23, top, 46, 3, tone(BRONZE, 0.35))
  p.rect(cx - 23, top, 46, 1, tone(BRONZE, 0.95))
  p.rect(cx - 3, top - 2, 6, 2, tone(BRONZE, 0.6))
  p.end({ ink: 0.5, shadow: 0 })
}

/** Armazón de la campana: dos pies de roble con herrajes y su travesaño. */
function belfry(p: Painter, cx: number, base: number): void {
  for (const d of [-1, 1]) {
    bar(p, cx + d * 20, base - 1, cx + d * 14, base - 13, 2, OAK, { ink: 0.5, shadow: 0 })
    post(p, cx + d * 17, base - 46, base, 4, OAK, { bands: 2 })
    ball(p, cx + d * 17, base - 48, 2.6, 2.4, BRONZE, { gloss: 0.7 })
  }
  p.begin()
  p.rect(cx - 21, base - 45, 42, 5, tone(OAK, 0.15))
  p.rect(cx - 21, base - 45, 42, 1, tone(OAK, 0.8))
  p.rect(cx - 4, base - 46, 8, 7, tone(DARK_STEEL, 0.1))
  p.end({ ink: 0.6, shadow: 0.35 })
}

/** La campana de bronce, colgada del travesaño (su lámina va aparte: se mece). */
function bell(p: Painter, cx: number, base: number): void {
  const top = base - 40
  p.rect(cx - 1, top - 1, 3, 4, tone(DARK_STEEL, -0.1))
  // Badajo, asomando.
  p.rect(cx, base - 11, 2, 4, tone(DARK_STEEL, -0.2))
  ball(p, cx + 0.5, base - 7, 2.4, 2.2, DARK_STEEL, { gloss: 0.5 })
  p.begin()
  p.area(cx - 14, top + 2, cx + 15, base - 9, (x, y) => {
    const v = (y - top - 2) / 28
    const hw = v < 0.16 ? 8 * Math.sqrt(v / 0.16) : v < 0.74 ? 8 + (v - 0.16) * 3.4 : 10 + Math.pow((v - 0.74) / 0.26, 1.6) * 3.6
    const u = (x + 0.5 - cx - 0.5) / Math.max(0.6, hw)
    if (Math.abs(u) > 1) return null
    const ring = Math.abs(v - 0.24) < 0.02 || Math.abs(v - 0.7) < 0.02 ? 0.5 : Math.abs(v - 0.28) < 0.02 || Math.abs(v - 0.66) < 0.02 ? -0.45 : 0
    return tone(BRONZE, 0.42 - u * 0.72 - v * 0.12 + ring + (Math.abs(u + 0.42) < 0.13 ? 0.55 : 0) + (v > 0.94 ? 0.3 : 0) + p.relief(x, y, 5, 17) * 0.25)
  })
  p.end({ ink: 0.62, shadow: 0.1 })
  // Relieve: la gota de ámbar de la Reserva entre dos ramas.
  for (const [dx, dy, l] of [[0, -4, -0.5], [-1, -3, -0.5], [1, -3, 0.7], [-2, -1, -0.5], [2, -1, 0.7], [-2, 1, -0.5], [2, 1, 0.7], [-1, 3, -0.5], [0, 3, 0.7], [1, 3, 0.7], [0, 0, 0.9], [-5, 2, -0.5], [-4, 3, -0.5], [5, 2, 0.6], [4, 3, 0.6], [-5, 0, -0.4], [5, 0, 0.5]] as const) p.put(cx + dx, top + 16 + dy, tone(BRONZE, l))
}

function piece(p: Painter, id: PieceId, cx: number, base: number, on: boolean, whole: boolean): void {
  switch (id) {
    case 'trophy': p.paste(trophyArt('S', true), cx - 22, base - 51); break
    case 'fountain': amberFountain(p, cx, base, on); break
    case 'model': model(p, cx, base, on); break
    case 'bell':
      belfry(p, cx, base)
      if (whole) bell(p, cx, base)
      break
  }
}

/** Una pieza suelta, para la Tableta. */
export function pieceArt(id: PieceId): HTMLCanvasElement {
  const p = new Painter(PIECE_W, PIECE_H)
  piece(p, id, PIECE_W / 2, PIECE_H - 2, false, true)
  return p.canvas()
}

export interface PedestalSheets {
  /** Dónde está la campana, para su lámina aparte; −1 si no está puesta. */
  readonly bell: number
}

/** Los cuatro pedestales con lo que lleven, pintados en la lámina de la fuente. `xs` = sus centros. */
export function pedestals(p: Painter, xs: readonly number[], slots: readonly (PieceId | null)[], base: number, on: boolean, seed: number): PedestalSheets {
  let hung = -1
  xs.forEach((x, i) => {
    const top = base - PLINTH_H
    const id = slots[i] ?? null
    plinth(p, x, base, seed + i * 3)
    if (id === null) {
      planter(p, x, top + 1, seed + i)
      return
    }
    piece(p, id, x, top + 1, on, false)
    if (id === 'bell') hung = x
    if (id === 'fountain') {
      for (const d of [-1, 1]) p.life.push(motion('jet', x + d * 18, top - 14, -d * 9, 9, '#f4feff', { s: i * 5 + d }))
      p.life.push(motion('glint', x - 18, top - 16, 36, 3, '#f4feff', { s: seed + i }), motion('sparkle', x - 9, top - 44, 18, 22, '#fff2b0', { s: i }))
    }
    if (id === 'trophy') p.life.push(motion('sparkle', x - 12, top - 48, 24, 26, '#fff2b0', { s: seed + i }))
    if (id === 'model') p.life.push(motion('sparkle', x - 18, top - 42, 36, 14, '#ffffff', { s: seed + i }))
  })
  return { bell: hung }
}

/** Lámina de la campana sola: cuelga del travesaño y se mece. */
export function bellSheet(w: number, h: number, x: number, base: number): { readonly p: Painter; readonly hook: number } {
  const p = new Painter(w, h)
  const top = base - PLINTH_H + 1
  bell(p, x, top)
  return { p, hook: top - 41 }
}

/** Luz propia de noche: la gota de ámbar encendida, la maqueta y un baño cálido sobre las demás. */
export function pedestalGlow(p: Painter, xs: readonly number[], slots: readonly (PieceId | null)[], base: number): void {
  xs.forEach((x, i) => {
    const id = slots[i] ?? null
    if (id === null) return
    const y = base - PLINTH_H - 24
    p.glow(x, y, 30, 34, rgb(id === 'fountain' ? '#ffb040' : id === 'model' ? '#bfeaff' : '#ffd98a'), id === 'fountain' ? 0.4 : 0.3)
    if (id === 'fountain') p.life.push(motion('glow', x, y, 58, 58, '#ffae3c', { s: 4 + i }))
  })
}

/** Centros de los pedestales a los lados de la fuente: por fuera de los puestos y sin pisar el quiosco ni el tiovivo. */
export function pedestalSpots(w: number, stallL: number, stallR: number): readonly number[] {
  const cx = Math.round(w / 2)
  const pair = (stall: number): readonly [number, number] => {
    const far = pedestalFar(w, stall)
    return [far - 62, far]
  }
  const [la, lb] = pair(stallL)
  const [ra, rb] = pair(stallR)
  return [cx - lb, cx - la, cx + ra, cx + rb]
}

export const pieceIndex = (id: PieceId | null | undefined): number => (id ? PIECE_IDS.indexOf(id) + 1 : 0)
