import { FESTIVAL_COLORS, type FestivalId } from '../game/park/Sanctuary'
import { toonPass } from './backgrounds/toonPass'
import { fill, ooval, orect, otri, tri } from './sprites/hdDraw'
import { createCanvas, ctx2d, px, type Ctx2D } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'

/**
 * (L3·17–20) Arte del Santuario profundo, horneado UNA vez por estado (nunca por frame):
 * Museo de Esqueletos (gran salón neoclásico del Safari y fachada compacta del Parque clásico, con
 * los esqueletos restaurados tras sus ventanales), esqueletos montados sobre pedestal, tren del
 * monorraíl (día y noche), puestos de visitantes por nivel, banderines de festival y el escudo cálido
 * de la Cúpula de Refugio Climático.
 */

const AMBER = '#f59e0b'
const AMBER_L = '#fde68a'
// ------------------------------------------------------------------ esqueletos a escala

/**
 * Reduce con suavizado de alta calidad y luego umbraliza el alfa para conservar la silueta nítida del
 * pixel art (sin halos grises). Mantiene la proporción y cabe en `maxW`×`maxH`.
 */
export function shrink(src: HTMLCanvasElement, maxW: number, maxH: number): HTMLCanvasElement {
  const k = Math.min(maxW / src.width, maxH / src.height, 1)
  const w = Math.max(1, Math.round(src.width * k))
  const h = Math.max(1, Math.round(src.height * k))
  // Dos pasos para que las líneas finas (costillas, varillas) no desaparezcan.
  const mid = createCanvas(Math.max(w, Math.round(src.width * Math.sqrt(k))), Math.max(h, Math.round(src.height * Math.sqrt(k))))
  const mg = ctx2d(mid)
  mg.imageSmoothingEnabled = true
  mg.imageSmoothingQuality = 'high'
  mg.drawImage(src, 0, 0, mid.width, mid.height)
  const c = createCanvas(w, h)
  const g = ctx2d(c)
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  g.drawImage(mid, 0, 0, w, h)
  const img = g.getImageData(0, 0, w, h)
  const d = img.data
  for (let i = 3; i < d.length; i += 4) {
    const a = d[i] ?? 0
    if (a < 70) d[i] = 0
    else {
      // Recupera el brillo del hueso que el suavizado mezcló con el aire.
      const f = 255 / Math.max(a, 1)
      d[i - 3] = Math.min(255, Math.round((d[i - 3] ?? 0) * Math.min(f, 1.25)))
      d[i - 2] = Math.min(255, Math.round((d[i - 2] ?? 0) * Math.min(f, 1.25)))
      d[i - 1] = Math.min(255, Math.round((d[i - 1] ?? 0) * Math.min(f, 1.25)))
      d[i] = 255
    }
  }
  g.putImageData(img, 0, 0)
  return c
}

// ------------------------------------------------------------------ monorraíl

export const TRAIN_W = 74
export const TRAIN_H = 14

/** Tren del monorraíl (morro hacia la derecha): dos coches aerodinámicos con franja ámbar. */
export function trainArt(night: boolean): HTMLCanvasElement {
  const c = createCanvas(TRAIN_W, TRAIN_H + 2)
  const g = ctx2d(c)
  const body = night ? '#9aa7b8' : '#f1f5f9'
  const shade = night ? '#64748b' : '#cbd5e1'
  const glass = night ? '#fde68a' : '#7dd3fc'
  // Coche trasero y delantero (el delantero con morro redondeado).
  orect(g, 1, 2, 34, 9, body)
  orect(g, 37, 2, 30, 9, body)
  ooval(g, 66, 6, 6, 4, body)
  fill(g, 37, 2, 34, 9, body)
  // Techo y franja.
  fill(g, 1, 2, 70, 1, night ? '#cbd5e1' : '#ffffff')
  fill(g, 1, 8, 72, 2, AMBER)
  fill(g, 1, 10, 70, 1, shade)
  // Ventanillas.
  for (let x = 4; x < 32; x += 6) fill(g, x, 4, 4, 3, glass)
  for (let x = 40; x < 62; x += 6) fill(g, x, 4, 4, 3, glass)
  fill(g, 64, 4, 6, 3, night ? '#fef3c7' : '#0ea5e9')
  // Fuelle entre coches y bogies que abrazan la viga.
  fill(g, 35, 4, 2, 6, '#475569')
  for (const bx of [8, 26, 44, 60]) orect(g, bx, 11, 5, 3, '#334155')
  // Faro.
  fill(g, 72, 7, 1, 1, night ? '#ffffff' : '#fef9c3')
  toonPass(c, 'far')
  return c
}

/** Marcador dorado del Tour VIP (estrella con cinta), dos fotogramas. */
export function tourMarkerArt(frame: number): HTMLCanvasElement {
  const c = createCanvas(15, 15)
  const g = ctx2d(c)
  const s = frame === 0 ? 6 : 7
  otri(g, 7 - s, 6, 7, 6 - s, 7 + s, 6, AMBER_L)
  otri(g, 7 - s, 6, 7, 6 + s, 7 + s, 6, AMBER)
  fill(g, 6, 5, 3, 3, '#fffbeb')
  return c
}

// ------------------------------------------------------------------ puestos de visitantes

/**
 * Banderines del festival entre `x0` y `x1` colgando de una cuerda en catenaria a la altura `y`
 * (se hornean en la capa delantera del Parque).
 */
export function bunting(g: Ctx2D, x0: number, x1: number, y: number, fest: FestivalId, span = 48): void {
  const [a, b, accent] = FESTIVAL_COLORS[fest]
  for (let s = x0; s < x1; s += span) {
    const e = Math.min(x1, s + span)
    const len = e - s
    for (let x = s; x < e; x++) {
      const t = (x - s) / len
      px(g, x, Math.round(y + Math.sin(t * Math.PI) * 5), '#3b2414')
    }
    for (let k = 0, x = s + 4; x < e - 4; x += 7, k++) {
      const t = (x - s) / len
      const yy = Math.round(y + Math.sin(t * Math.PI) * 5) + 1
      const c = k % 3 === 2 ? accent : k % 2 ? b : a
      tri(g, x - 2, yy, x + 2, yy, x, yy + 5, c)
      px(g, x - 1, yy, '#ffffff')
    }
    // Poste con gallardete en cada apoyo.
    fill(g, s - 1, y - 10, 2, 12, '#78350f')
    tri(g, s + 1, y - 10, s + 1, y - 5, s + 7, y - 8, a)
  }
}

/** Escudo cálido de la Cúpula (semielipse translúcida con retícula hexagonal), horneado por tamaño. */
export function domeShieldArt(w: number, h: number): HTMLCanvasElement {
  const c = createCanvas(Math.max(2, w), Math.max(2, h))
  const g = ctx2d(c)
  const cx = w / 2
  for (let y = 0; y < h; y++) {
    const t = 1 - y / h
    const half = (w / 2) * Math.sqrt(Math.max(0, 1 - t * t))
    g.globalAlpha = 0.2 + 0.16 * (1 - t)
    fill(g, Math.round(cx - half), y, Math.round(half * 2), 1, '#fdba74')
  }
  // Retícula: paralelos y meridianos suaves, y borde brillante.
  g.globalAlpha = 0.55
  for (const f of [0.35, 0.65, 0.88]) {
    const y = Math.round(h * (1 - f))
    const half = (w / 2) * Math.sqrt(Math.max(0, 1 - f * f))
    for (let x = Math.round(cx - half); x < cx + half; x += 3) px(g, x, y, '#fed7aa')
  }
  for (let k = -4; k <= 4; k++) {
    for (let y = 0; y < h; y += 3) {
      const t = 1 - y / h
      const half = (w / 2) * Math.sqrt(Math.max(0, 1 - t * t))
      px(g, Math.round(cx + half * (k / 5)), y, '#fed7aa')
    }
  }
  // Borde: halo exterior de 3 px y filo brillante.
  for (let k = 0; k < 3; k++) {
    g.globalAlpha = 0.5 - k * 0.15
    for (let a = 0; a <= Math.PI; a += 0.004) px(g, Math.round(cx + Math.cos(a) * (w / 2 - 1 - k)), Math.round(h - Math.sin(a) * (h - 1 - k)), k === 0 ? '#fff7ed' : '#fb923c')
  }
  g.globalAlpha = 1
  for (let a = 0; a <= Math.PI; a += 0.004) px(g, Math.round(cx + Math.cos(a) * (w / 2 - 2)), Math.round(h - Math.sin(a) * (h - 2)), '#fdba74')
  g.globalAlpha = 1
  return c
}

/** Emisor de la Cúpula: mástil con farol cálido (se dibuja en las islas y entre recintos). */
export function domeLampArt(): HTMLCanvasElement {
  const c = createCanvas(12, 34)
  const g = ctx2d(c)
  orect(g, 5, 8, 2, 25, '#334155')
  orect(g, 2, 31, 8, 2, '#475569')
  orect(g, 2, 2, 8, 7, '#fdba74')
  fill(g, 3, 3, 2, 5, '#fff7ed')
  fill(g, 1, 1, 10, 1, '#1f2937')
  fill(g, 4, 0, 4, 1, '#1f2937')
  return c
}

/** Una esquina del visor (dos barras de 2 px). */
function corner(ctx: Ctx2D, x: number, y: number, dx: 1 | -1, dy: 1 | -1, len: number, c: string): void {
  fill(ctx, dx === 1 ? x : x - len + 2, y, len, 2, c)
  fill(ctx, x, dy === 1 ? y : y - len + 2, 2, len, c)
}

function cornerInk(ctx: Ctx2D, x: number, y: number, dx: 1 | -1, dy: 1 | -1, len: number): void {
  corner(ctx, x + dx, y + dy, dx, dy, len, OUTLINE)
  corner(ctx, x, y, dx, dy, len, '#fef3c7')
}

/** Esquinas del visor panorámico con contorno (por frame: solo fillRect, sin asignar memoria). */
export function viewfinder(ctx: Ctx2D, x0: number, y0: number, x1: number, y1: number, len: number): void {
  cornerInk(ctx, x0, y0, 1, 1, len)
  cornerInk(ctx, x1, y0, -1, 1, len)
  cornerInk(ctx, x0, y1, 1, -1, len)
  cornerInk(ctx, x1, y1, -1, -1, len)
}
