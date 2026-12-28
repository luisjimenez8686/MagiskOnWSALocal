import { createCanvas } from './pixelArt'
import type { BakedSheet } from './sheet'

/** Contorno de un animal en su primera postura de una animación (mira a la izquierda), en px de su lámina. */
export interface BodyMap {
  readonly w: number
  readonly h: number
  /** Primera fila pintada de cada columna (−1: nada). */
  readonly top: Int16Array
  readonly bottom: Int16Array
  /** Columnas del morro y de la punta de la cola. */
  readonly nose: number
  readonly tail: number
  /** Fila del morro, y lo más alto de la cabeza (cuernos, cresta). */
  readonly noseY: number
  readonly crownX: number
  readonly crownY: number
}

const maps = new WeakMap<HTMLCanvasElement, Map<number, BodyMap>>()

/** Se lee de la lámina una sola vez por animación. */
export function bodyMap(sheet: BakedSheet, anim: string): BodyMap {
  let list = maps.get(sheet.canvas)
  if (!list) maps.set(sheet.canvas, list = new Map())
  const row = sheet.rows[anim] ?? 0
  let map = list.get(row)
  if (!map) list.set(row, map = read(sheet, row))
  return map
}

function read(sheet: BakedSheet, row: number): BodyMap {
  const w = sheet.frameWidth
  const h = sheet.frameHeight
  const top = new Int16Array(w).fill(-1)
  const bottom = new Int16Array(w).fill(-1)
  const g = createCanvas(w, h).getContext('2d', { willReadFrequently: true })
  let nose = w >> 2
  let tail = w - (w >> 2)
  if (g) {
    g.drawImage(sheet.canvas, 0, row * h, w, h, 0, 0, w, h)
    const d = g.getImageData(0, 0, w, h).data
    let first = -1
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
      if ((d[(y * w + x) * 4 + 3] ?? 0) < 120) continue
      if (top[x] === -1) top[x] = y
      bottom[x] = y
      if (first < 0) first = x
      tail = x
    }
    if (first >= 0) nose = first
  }
  // El morro está arriba: si lo que más asoma es una pata, se busca en la mitad alta.
  for (let x = nose; x < w; x++) if ((top[x] ?? -1) >= 0 && (top[x] ?? 0) < h * 0.62) {
    nose = x
    break
  }
  const noseY = ((top[Math.min(w - 1, nose + 1)] ?? 0) + Math.min(h * 0.66, bottom[Math.min(w - 1, nose + 1)] ?? 0)) / 2
  let crownX = nose
  let crownY = h
  const end = nose + (tail - nose) * 0.22
  for (let x = nose; x <= end; x++) {
    const y = top[x] ?? -1
    if (y >= 0 && y < crownY) {
      crownY = y
      crownX = x
    }
  }
  return { w, h, top, bottom, nose, tail, noseY, crownX, crownY }
}

/** Columna a la fracción `u` del cuerpo (0 = morro, 1 = punta de la cola). */
export const columnAt = (m: BodyMap, u: number): number => Math.max(0, Math.min(m.w - 1, Math.round(m.nose + (m.tail - m.nose) * u)))
