import { RARITY_COLOR, SPECIES, type SpeciesId } from '../game/speciesCatalog'
import { dinoSheets } from './sprites/HdDinosaurs'
import { fill } from './sprites/hdDraw'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/**
 * (L4·36) Lámina de escala de la ficha: la silueta real del animal junto a una persona de 1,7 m, con regla
 * en metros. Se hornea al abrir la ficha (400 × 104, se muestra a la mitad).
 */
export const SCALE_W = 400
export const SCALE_H = 104
const PERSON_M = 1.7
const FLOOR = SCALE_H - 14

interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** Caja de lo pintado dentro de un fotograma. */
function contentBox(g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number): Box {
  const d = g.getImageData(x0, y0, w, h).data
  let minX = w
  let minY = h
  let maxX = 0
  let maxY = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if ((d[(y * w + x) * 4 + 3] ?? 0) < 96) continue
    minX = Math.min(minX, x)
    maxX = Math.max(maxX, x)
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y)
  }
  return maxX < minX ? { x: 0, y: 0, w, h } : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
}

/** Silueta de una persona de pie (cabeza, hombros, brazos y piernas) de `h` px de alto. */
function person(g: CanvasRenderingContext2D, cx: number, h: number, c: string): void {
  g.fillStyle = c
  g.strokeStyle = c
  g.lineCap = 'round'
  const at = (k: number): number => FLOOR - h * k
  g.beginPath()
  g.arc(cx, at(0.92), Math.max(1, h * 0.075), 0, Math.PI * 2)
  g.fill()
  g.lineWidth = Math.max(1, h * 0.2)
  g.beginPath()
  g.moveTo(cx, at(0.74))
  g.lineTo(cx, at(0.55))
  g.stroke()
  g.lineWidth = Math.max(1, h * 0.085)
  for (const s of [-1, 1] as const) {
    g.beginPath()
    g.moveTo(cx + s * h * 0.05, at(0.5))
    g.lineTo(cx + s * h * 0.07, FLOOR - g.lineWidth / 2)
    g.moveTo(cx + s * h * 0.11, at(0.78))
    g.lineTo(cx + s * h * 0.15, at(0.46))
    g.stroke()
  }
}

export function scaleChart(id: SpeciesId, metres: number): HTMLCanvasElement {
  const c = createCanvas(SCALE_W, SCALE_H)
  const g = ctx2d(c)
  const sheet = dinoSheets(id).normal
  const row = (sheet.rows['idle'] ?? 0) * sheet.frameHeight
  const src = ctx2d(createCanvas(sheet.frameWidth, sheet.frameHeight))
  src.drawImage(sheet.canvas, 0, row, sheet.frameWidth, sheet.frameHeight, 0, 0, sheet.frameWidth, sheet.frameHeight)
  const box = contentBox(src, 0, 0, sheet.frameWidth, sheet.frameHeight)
  // Escala común: entran el animal, la persona y su aire; ni el lomo ni la cabeza salen por arriba.
  const tall = (metres * box.h) / box.w
  const k = Math.min((SCALE_W - 24) / (metres + 2.2), (FLOOR - 8) / Math.max(tall, PERSON_M))
  // Cuadrícula en metros (cada 5 m si no caben).
  const step = k >= 9 ? 1 : 5
  for (let m = 0; m * k < SCALE_W; m += step) fill(g, Math.round(m * k), 0, 1, FLOOR, m % 5 === 0 ? 'rgba(251,191,36,0.16)' : 'rgba(255,255,255,0.06)')
  for (let m = step; m * k < FLOOR; m += step) fill(g, 0, Math.round(FLOOR - m * k), SCALE_W, 1, m % 5 === 0 ? 'rgba(251,191,36,0.16)' : 'rgba(255,255,255,0.06)')
  // Altura de la persona, de lado a lado.
  const py = Math.round(FLOOR - PERSON_M * k)
  for (let x = 0; x < SCALE_W; x += 8) fill(g, x, py, 4, 1, 'rgba(232,217,176,0.55)')
  // Silueta del animal a su largo real.
  src.globalCompositeOperation = 'source-in'
  src.fillStyle = RARITY_COLOR[SPECIES[id].rarity]
  src.fillRect(0, 0, sheet.frameWidth, sheet.frameHeight)
  const px = 8 + 1.1 * k
  const w = metres * k
  const h = tall * k
  g.imageSmoothingEnabled = w < box.w
  const floats = SPECIES[id].diet === 'flyer' || SPECIES[id].diet === 'swimmer'
  g.drawImage(src.canvas, box.x, box.y, box.w, box.h, Math.round(px + 0.7 * k), Math.round(FLOOR - h - (floats ? Math.min(6, FLOOR - h - 2) : 0)), Math.round(w), Math.round(h))
  person(g, 6 + 0.5 * k, PERSON_M * k, '#e8d9b0')
  // Suelo y regla.
  fill(g, 0, FLOOR, SCALE_W, 2, '#7c5f3c')
  for (let m = 0; m * k < SCALE_W; m += step) fill(g, Math.round(m * k), FLOOR + 2, 1, m % 5 === 0 ? 9 : 5, '#c7a874')
  return c
}
