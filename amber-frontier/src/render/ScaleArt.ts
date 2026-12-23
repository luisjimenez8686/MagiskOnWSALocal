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

interface Shape {
  img: HTMLCanvasElement
  box: Box
  /** Alto en metros con ese largo. */
  tall: number
  floats: boolean
}

/** Silueta lisa del animal en el color de su rareza (o el que se pida). */
function shapeOf(id: SpeciesId, metres: number, color = RARITY_COLOR[SPECIES[id].rarity]): Shape {
  const sheet = dinoSheets(id).normal
  const src = ctx2d(createCanvas(sheet.frameWidth, sheet.frameHeight))
  src.drawImage(sheet.canvas, 0, (sheet.rows['idle'] ?? 0) * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, 0, 0, sheet.frameWidth, sheet.frameHeight)
  const box = contentBox(src, 0, 0, sheet.frameWidth, sheet.frameHeight)
  src.globalCompositeOperation = 'source-in'
  src.fillStyle = color
  src.fillRect(0, 0, sheet.frameWidth, sheet.frameHeight)
  const diet = SPECIES[id].diet
  return { img: src.canvas, box, tall: (metres * box.h) / box.w, floats: diet === 'flyer' || diet === 'swimmer' }
}

/** Cuadrícula en metros (cada 5 m si no caben), altura de la persona de lado a lado, suelo y regla. */
function ruler(g: CanvasRenderingContext2D, k: number): void {
  const step = k >= 9 ? 1 : 5
  for (let m = 0; m * k < SCALE_W; m += step) fill(g, Math.round(m * k), 0, 1, FLOOR, m % 5 === 0 ? 'rgba(251,191,36,0.16)' : 'rgba(255,255,255,0.06)')
  for (let m = step; m * k < FLOOR; m += step) fill(g, 0, Math.round(FLOOR - m * k), SCALE_W, 1, m % 5 === 0 ? 'rgba(251,191,36,0.16)' : 'rgba(255,255,255,0.06)')
  const py = Math.round(FLOOR - PERSON_M * k)
  for (let x = 0; x < SCALE_W; x += 8) fill(g, x, py, 4, 1, 'rgba(232,217,176,0.55)')
  fill(g, 0, FLOOR, SCALE_W, 2, '#7c5f3c')
  for (let m = 0; m * k < SCALE_W; m += step) fill(g, Math.round(m * k), FLOOR + 2, 1, m % 5 === 0 ? 9 : 5, '#c7a874')
}

function place(g: CanvasRenderingContext2D, s: Shape, metres: number, x: number, k: number): void {
  const w = metres * k
  const h = s.tall * k
  g.imageSmoothingEnabled = w < s.box.w
  g.drawImage(s.img, s.box.x, s.box.y, s.box.w, s.box.h, Math.round(x), Math.round(FLOOR - h - (s.floats ? Math.min(6, FLOOR - h - 2) : 0)), Math.round(w), Math.round(h))
}

export function scaleChart(id: SpeciesId, metres: number): HTMLCanvasElement {
  const c = createCanvas(SCALE_W, SCALE_H)
  const g = ctx2d(c)
  const s = shapeOf(id, metres)
  // Escala común: entran el animal, la persona y su aire; ni el lomo ni la cabeza salen por arriba.
  const k = Math.min((SCALE_W - 24) / (metres + 2.2), (FLOOR - 8) / Math.max(s.tall, PERSON_M))
  ruler(g, k)
  place(g, s, metres, 8 + 1.8 * k, k)
  person(g, 6 + 0.5 * k, PERSON_M * k, '#e8d9b0')
  return c
}

function tiny(g: CanvasRenderingContext2D, x: number, h: number, w: number, c: string): void {
  if (w > 26) return
  const y = Math.round(FLOOR - h - 14)
  for (let i = 0; i < 5; i++) fill(g, Math.round(x) - 4 + i, y + i, 9 - i * 2, 1, c)
  fill(g, Math.round(x) - 1, y - 6, 3, 6, c)
}

/** Colores de la pareja comparada: ámbar para la ficha abierta y turquesa para la otra (también en la tabla). */
export const COMPARE_COLOR = ['#fbbf24', '#5eead4'] as const

/** (L4·56) Dos animales y una persona a la misma escala: la persona va en medio, para medirse con ambos. */
export function compareChart(a: SpeciesId, ma: number, b: SpeciesId, mb: number): HTMLCanvasElement {
  const c = createCanvas(SCALE_W, SCALE_H)
  const g = ctx2d(c)
  const sa = shapeOf(a, ma, COMPARE_COLOR[0])
  const sb = shapeOf(b, mb, COMPARE_COLOR[1])
  const gap = 1.9
  const k = Math.min((SCALE_W - 20) / (ma + mb + gap), (FLOOR - 8) / Math.max(sa.tall, sb.tall, PERSON_M))
  ruler(g, k)
  const x = Math.round((SCALE_W - (ma + mb + gap) * k) / 2)
  place(g, sa, ma, x, k)
  person(g, x + (ma + gap / 2) * k, PERSON_M * k, '#f5e9c8')
  // El segundo mira al primero: se encaran con la persona en medio.
  g.save()
  g.translate(x + (ma + gap + mb) * k, 0)
  g.scale(-1, 1)
  place(g, sb, mb, 0, k)
  g.restore()
  // Lo que a esta escala casi no se ve lleva una flecha de su color.
  tiny(g, x + (ma * k) / 2, sa.tall * k, ma * k, COMPARE_COLOR[0])
  tiny(g, x + (ma + gap + mb / 2) * k, sb.tall * k, mb * k, COMPARE_COLOR[1])
  return c
}
