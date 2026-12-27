import type { SpecialistId } from '../game/SpecialistSystem'
import { isSea, type PlayableBiomeId } from '../game/world/biomes'
import { SKETCH_KINDS, type LandmarkKind } from '../game/world/Landmarks'
import { clamp, mix, Painter, rgb, type RGB } from './art/Painter'
import { RECIPES } from './backgrounds/biomes'
import { drawDestinationArt } from './destinations'
import type { LiveDestination } from './destinations/Stage'
import { landmarkSteps } from './landmarks'
import { AXIS, CELL_H, CELL_W, SOLE } from './people/Figure'
import { kitOf } from './people/kits'
import { poseOf, type Move } from './people/moves'
import { drawSpecialist } from './people/specialists'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/**
 * (L5·26) Cuaderno de campo: cada paraje, a plumilla y con una aguada muy ligera, en su isla y a la misma escala que en el
 * juego (35 px por metro), con alguien del equipo al lado para hacerse idea del tamaño. No es otro dibujo: sale del propio
 * paraje, pasado a contornos y rayados, así que cada isla tiene su versión.
 */
export const SKETCH_W = 312
export const SKETCH_H = 156
/** Fila del suelo y px por metro. */
const GROUND = 130
const METRE = 35
/** La página en pequeño, para el índice. */
export const THUMB_W = 78
export const THUMB_H = 39

const PAPER = rgb('#f2e8d0')
const STAIN = rgb('#dfcda2')
const LINE = rgb('#c9d3cf')
const INK = rgb('#33241a')
const SOFT = rgb('#7a5f43')
const WATER = rgb('#a9d3d8')

/** Quién posa en cada lámina y qué hace: una acción que venga a cuento. [gesto, fotograma] */
const POSES: Readonly<Record<LandmarkKind, readonly [SpecialistId, Move, number]>> = {
  log: ['ranger', 'measure', 6], spring: ['vet', 'drink', 4], arch: ['photographer', 'snap', 3], boneyard: ['paleontologist', 'note', 4], grove: ['tracker', 'point', 3],
  nests: ['vet', 'note', 3], camp: ['engineer', 'inspect', 3], outcrop: ['paleontologist', 'measure', 6], tracks: ['tracker', 'measure', 7], pools: ['vet', 'note', 5],
  lookout: ['ranger', 'point', 3], pillars: ['photographer', 'snap', 4], reef: ['photographer', 'snap', 3], kelp: ['vet', 'point', 3], bow: ['engineer', 'inspect', 3],
  clams: ['vet', 'measure', 6], skeleton: ['paleontologist', 'note', 4], vents: ['engineer', 'measure', 7], sponges: ['photographer', 'point', 4],
}

interface Grey {
  readonly data: Uint8ClampedArray
  /** Claridad (0–1) de cada píxel, y la misma emborronada, que da el tono del rayado. */
  readonly lum: Float32Array
  readonly tone: Float32Array
}

function grey(c: HTMLCanvasElement): Grey {
  const w = c.width
  const h = c.height
  const data = ctx2d(c).getImageData(0, 0, w, h).data
  const lum = new Float32Array(w * h)
  for (let i = 0; i < lum.length; i++) lum[i] = ((data[i * 4] ?? 0) * 0.3 + (data[i * 4 + 1] ?? 0) * 0.59 + (data[i * 4 + 2] ?? 0) * 0.11) / 255
  // Media de lo que hay alrededor, sin contar lo transparente.
  const tone = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0
    let n = 0
    for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) {
      const q = (y + j) * w + x + k
      if (y + j < 0 || y + j >= h || x + k < 0 || x + k >= w || (data[q * 4 + 3] ?? 0) < 128) continue
      s += lum[q] ?? 0
      n++
    }
    tone[y * w + x] = n > 0 ? s / n : 1
  }
  // Se estira hasta usar toda la gama: ni parajes claros sin sombra ni oscuros sin luz.
  const vals: number[] = []
  for (let i = 0; i < tone.length; i += 7) if ((data[i * 4 + 3] ?? 0) >= 128) vals.push(tone[i] ?? 0)
  vals.sort((a, b) => a - b)
  const lo = vals[Math.floor(vals.length * 0.06)] ?? 0
  const hi = Math.max(lo + 0.12, vals[Math.floor(vals.length * 0.92)] ?? 1)
  for (let i = 0; i < tone.length; i++) tone[i] = clamp(((tone[i] ?? 0) - lo) / (hi - lo), 0, 1)
  return { data, lum, tone }
}

/** Apaga un color hacia la acuarela: menos saturado y más claro. */
function washOf(r: number, g: number, b: number): RGB {
  const l = r * 0.3 + g * 0.59 + b * 0.11
  return [l + (r - l) * 0.8 + 30, l + (g - l) * 0.8 + 28, l + (b - l) * 0.8 + 20]
}

/** Pasa una banda de filas a tinta sobre `p`. `a` = fuerza de la aguada. */
function inkRows(p: Painter, src: Grey, w: number, h: number, dx: number, dy: number, y0: number, y1: number, a: number, seed: number, flip: boolean): void {
  const { data, lum, tone } = src
  const solid = (x: number, y: number): boolean => x >= 0 && x < w && y >= 0 && y < h && (data[(y * w + x) * 4 + 3] ?? 0) >= 128
  const l = (x: number, y: number): number => (solid(x, y) ? (lum[y * w + x] ?? 0) : 1)
  for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) {
    if (!solid(x, y)) continue
    const i = y * w + x
    const px = dx + (flip ? w - 1 - x : x)
    const py = dy + y
    p.put(px, py, washOf(data[i * 4] ?? 0, data[i * 4 + 1] ?? 0, data[i * 4 + 2] ?? 0), a)
    // El contorno: entero, con la mano que aprieta más o menos.
    if (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || (!solid(x, y + 1) && y < h - 1)) {
      p.put(px, py, INK, 0.72 + p.noise(px, py, 9, seed) * 0.28)
      continue
    }
    // Las líneas de dentro: donde el dibujo ya tiene su trazo o cambia de golpe.
    const v = lum[i] ?? 0
    const gx = l(x + 1, y) - l(x - 1, y)
    const gy = l(x, y + 1) - l(x, y - 1)
    const edge = Math.hypot(gx, gy)
    const dark = v < 0.2 && v + 0.05 < Math.max(l(x - 2, y), l(x + 2, y), l(x, y - 2), l(x, y + 2))
    if (dark || (edge > 0.26 && v <= Math.min(l(x + 1, y), l(x - 1, y), l(x, y + 1), l(x, y - 1)) + 0.02)) {
      p.put(px, py, INK, clamp(0.45 + edge, 0.5, 0.9))
      continue
    }
    // Rayado: una trama en diagonal en la media sombra, cruzada en la sombra y otra más en lo hondo.
    const d = 1 - (tone[i] ?? 1)
    const lift = p.noise(px, py, 6, seed + 3)
    if (lift < 0.2) continue
    const one = (px + py) % 4 === 0
    const two = (px - py + 512) % 5 === 0
    const three = (px + py) % 4 === 2
    if ((d > 0.42 && one) || (d > 0.66 && two) || (d > 0.85 && three)) p.put(px, py, INK, 0.26 + d * 0.3)
  }
}

/** El papel: grano, humedad, renglones muy tenues, el cosido de la izquierda y una esquina doblada. */
function page(p: Painter, seed: number): void {
  p.area(0, 0, SKETCH_W, SKETCH_H, (x, y) => mix(PAPER, STAIN, Math.max(0, p.fbm(x, y, 52, seed) - 0.42) * 0.9 + (p.noise(x, y, 1.4, 3) - 0.5) * 0.07 + Math.max(0, 1 - Math.min(x, y, SKETCH_W - 1 - x, SKETCH_H - 1 - y) / 7) * 0.3))
  for (let y = 12; y < SKETCH_H - 4; y += 12) p.rect(9, y, SKETCH_W - 12, 1, LINE, 0.42)
  // Cosido: puntadas de hilo en el lomo.
  p.rect(6, 0, 1, SKETCH_H, SOFT, 0.35)
  for (let y = 9; y < SKETCH_H - 6; y += 14) {
    p.rect(2, y, 7, 2, SOFT, 0.75)
    p.put(9, y + 1, INK, 0.8)
    p.rect(2, y + 2, 7, 1, INK, 0.16)
  }
}

/** Aguada de cielo (o de agua), que se deshace en los bordes como una mancha. */
function wash(p: Painter, biome: PlayableBiomeId, seed: number): void {
  const wet = isSea(biome)
  const stops = RECIPES[biome].sky.day
  const top = wet ? WATER : rgb(stops[0]?.[1] ?? '#cfe0dc')
  const low = wet ? mix(WATER, PAPER, 0.3) : rgb(stops[stops.length - 1]?.[1] ?? '#f4e8cd')
  for (let y = 6; y < GROUND; y++) for (let x = 14; x < SKETCH_W - 6; x++) {
    const d = Math.min((x - 14) / 34, (SKETCH_W - 6 - x) / 30, (y - 6) / 18, wet ? 1 : (GROUND + 6 - y) / 20) + (p.fbm(x, y, 17, seed + 5) - 0.5) * 1.1
    if (d <= 0) continue
    // El borde de la mancha, algo más cargado, como cuando se seca.
    const rim = d < 0.12 ? 0.1 : 0
    p.put(x, y, mix(top, low, y / GROUND), (Math.min(1, d) * 0.3 + rim) * (0.75 + p.fbm(x, y, 11, seed + 8) * 0.5))
  }
}

/** Suelo: la línea a mano alzada, un poco de tierra debajo y matas sueltas (o burbujas, bajo el agua). */
function ground(p: Painter, biome: PlayableBiomeId, seed: number): void {
  const wet = isSea(biome)
  const soil = wet ? rgb('#e2d3a4') : rgb('#cbb38a')
  for (let x = 14; x < SKETCH_W - 6; x++) {
    const e = Math.min(1, (x - 14) / 20, (SKETCH_W - 6 - x) / 20)
    const deep = 5 + p.fbm(x, 4, 21, seed + 11) * 9
    for (let j = 1; j < deep; j++) p.put(x, GROUND + j, soil, 0.5 * e * (1 - j / deep))
    if (p.noise(x, 1, 7, seed + 2) > 0.16) p.put(x, GROUND, INK, 0.75 * e)
    // Rayitas bajo el suelo.
    if ((x + seed) % 5 === 0 && p.noise(x, 9, 12, seed + 6) > 0.5) for (let j = 2; j < 6; j++) p.put(x - j, GROUND + j, INK, 0.3 * e)
  }
  if (wet) for (let i = 0; i < 7; i++) {
    const x = 26 + ((i * 61 + seed * 17) % (SKETCH_W - 60))
    const y = 16 + ((i * 37 + seed * 11) % 46)
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]] as const) p.put(x + dx, y + dy, INK, 0.4)
  }
}

/** Regla de cinco metros, con un metro de cada dos relleno. */
function scale(p: Painter): void {
  const y = SKETCH_H - 14
  const x = SKETCH_W - 14 - METRE * 5
  for (let m = 0; m < 5; m++) {
    const x0 = x + m * METRE
    p.rect(x0, y, METRE, 1, INK, 0.8)
    p.rect(x0, y + 3, METRE, 1, INK, 0.8)
    if (m % 2 === 0) p.rect(x0, y + 1, METRE, 2, INK, 0.62)
  }
  for (let m = 0; m <= 5; m++) p.rect(x + m * METRE, y - (m % 5 === 0 ? 3 : 1), 1, m % 5 === 0 ? 7 : 5, INK, 0.85)
}

/** Dónde cabe mejor la persona: el lado en el que el paraje es más bajo. */
function lowSide(src: Grey, w: number, h: number): 'left' | 'right' {
  const tall = (x0: number, x1: number): number => {
    let s = 0
    for (let x = x0; x < x1; x++) for (let y = 0; y < h; y++) if ((src.data[(y * w + x) * 4 + 3] ?? 0) >= 128) {
      s += h - y
      break
    }
    return s
  }
  return tall(20, 74) <= tall(w - 62, w - 8) ? 'left' : 'right'
}

/** Pinta una lámina por pasos: el paraje (lo que más cuesta), el papel, la tinta y la persona. */
export function* sketchSteps(kind: LandmarkKind, biome: PlayableBiomeId): Generator<void, HTMLCanvasElement> {
  const bake = landmarkSteps(kind, biome, 'day')
  let r = bake.next()
  while (!r.done) {
    yield
    r = bake.next()
  }
  yield
  const seed = SKETCH_KINDS.indexOf(kind) + 1
  const img = inked(r.value, isSea(biome))
  const src = grey(img)
  yield
  const p = new Painter(SKETCH_W, SKETCH_H)
  page(p, seed)
  yield
  wash(p, biome, seed)
  ground(p, biome, seed)
  yield
  const h = img.height
  for (let y = 0; y < h; y += 32) {
    inkRows(p, src, SKETCH_W, h, 0, GROUND - h + 1, y, Math.min(h, y + 32), 0.44, seed, false)
    yield
  }
  scale(p)
  // La persona, delante: un cerco de papel para que se separe del fondo y más color que el resto.
  const [who, move, frame] = POSES[kind]
  const cell = new Painter(CELL_W, CELL_H)
  drawSpecialist(cell, who, { gear: 1, outfit: 1, gadget: 1, palette: 0, hideHat: false }, kitOf(biome), poseOf(who, move, frame), move)
  const body = cell.canvas()
  const fig = grey(body)
  const right = lowSide(src, SKETCH_W, h) === 'right'
  const dx = (right ? SKETCH_W - 38 : 46) - AXIS
  const dy = GROUND + 7 - SOLE
  yield
  const at = (x: number): number => dx + (right ? CELL_W - 1 - x : x)
  for (let y = 0; y < CELL_H; y++) for (let x = 0; x < CELL_W; x++) {
    if ((fig.data[(y * CELL_W + x) * 4 + 3] ?? 0) < 128) continue
    for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) if (Math.abs(j) + Math.abs(k) < 4) p.put(at(x + k), dy + y + j, PAPER, 0.42)
  }
  for (let x = -17; x <= 17; x++) for (let j = -2; j <= 2; j++) if (Math.hypot(x / 17, j / 2.4) < 1 && (x + j) % 2 === 0) p.put(dx + AXIS + x, GROUND + 7 + j, INK, 0.35)
  inkRows(p, fig, CELL_W, CELL_H, dx, dy, 0, CELL_H, 0.72, seed + 20, right)
  return p.canvas()
}

/** El paraje entero y quieto en el ancho de la página, con todo lo que se mueve en su sitio. */
function inked(art: LiveDestination, wet: boolean): HTMLCanvasElement {
  const c = createCanvas(SKETCH_W, art.img.height)
  const g = ctx2d(c)
  // Centrado: el lienzo del paraje lleva su aire a los lados.
  const span = art.img.width - 80
  g.translate(Math.round((SKETCH_W + 6 - span) / 2), 0)
  drawDestinationArt(g, art, 1, 21.3, wet ? 0.6 : 1)
  g.setTransform(1, 0, 0, 1, 0, 0)
  return c
}

/** Página en blanco: papel, cosido y el hueco del dibujo a lápiz. */
export function blankPage(): HTMLCanvasElement {
  const p = new Painter(SKETCH_W, SKETCH_H)
  page(p, 0)
  for (let x = 24; x < SKETCH_W - 16; x++) if (x % 8 < 5) for (const y of [16, GROUND]) p.put(x, y, SOFT, 0.45)
  for (let y = 16; y < GROUND; y++) if (y % 8 < 5) for (const x of [24, SKETCH_W - 17]) p.put(x, y, SOFT, 0.45)
  return p.canvas()
}

/** La misma página, en pequeño y bien promediada. */
export function thumbOf(page: HTMLCanvasElement): HTMLCanvasElement {
  const half = createCanvas(SKETCH_W / 2, SKETCH_H / 2)
  const a = ctx2d(half)
  a.imageSmoothingEnabled = true
  a.imageSmoothingQuality = 'high'
  a.drawImage(page, 0, 0, half.width, half.height)
  const c = createCanvas(THUMB_W, THUMB_H)
  const b = ctx2d(c)
  b.imageSmoothingEnabled = true
  b.imageSmoothingQuality = 'high'
  b.drawImage(half, 0, 0, THUMB_W, THUMB_H)
  return c
}
