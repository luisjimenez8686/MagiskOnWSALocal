import { FESTIVAL_COLORS, type FestivalId } from '../game/park/Sanctuary'
import type { DayPhase } from '../game/world/DayNightSystem'
import { AMBER, ball, bar, DARK_STEEL, GLASS, LIT, post, STEEL } from './art/build'
import { bayer, Painter, ramp, rgb, tone } from './art/Painter'
import { gradeLit } from './backgrounds/biomeKit'
import { BARK, BRONZE, BULB, isLit, LIGHTS, RED, TEAL } from './park/parkKit'
import { hash } from './sprites/dino/Raster'
import { fill } from './sprites/hdDraw'
import { createCanvas, ctx2d, type Ctx2D } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'

/**
 * (L3·17–20) Arte del Santuario profundo, horneado UNA vez por estado (nunca por frame): reducción de piezas
 * para el fondo, tren del monorraíl, medalla del Tour VIP, guirnaldas de festival, la Cúpula de Refugio Climático
 * (emisor y escudo) y las esquinas del visor.
 */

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
const SHELL = ramp('#eef2f4', 0.9, '#5a6c9c', '#ffffff')

/** Tren del monorraíl (morro hacia la derecha): tres coches de cristal corrido con su gente y franja ámbar. */
export function trainArt(phase: DayPhase): HTMLCanvasElement {
  const p = new Painter(TRAIN_W, TRAIN_H + 2)
  const on = isLit(phase)
  // Faldón que abraza la viga y bogies.
  p.begin()
  for (const x of [5, 18, 30, 43, 55, 66]) p.rect(x, 10, 4, 5, tone(DARK_STEEL, -0.2))
  p.end({ ink: 0.55, shadow: 0 })
  p.begin()
  p.area(0, 1, TRAIN_W, 13, (x, y) => {
    // Cola recta y morro en cuña redondeada.
    const nose = x > 60 ? Math.pow((x - 60) / 13.5, 2.4) : 0
    const tail = x < 3 ? (3 - x) * 0.7 : 0
    if (y < 1 + nose * 7 + tail || y > 12 - nose * 2 - tail * 0.5) return null
    if (x === 24 || x === 25 || x === 48 || x === 49) return tone(DARK_STEEL, y % 2 ? 0.1 : -0.4)
    if (y === 9 || y === 10) return tone(AMBER, y === 9 ? 0.75 : 0.2)
    if (y > 10) return tone(SHELL, -0.45)
    const cabin = x > 61
    if (y >= 4 && y <= 7 && (cabin ? x < 71 : x % 24 > 2 && x % 24 < 23)) {
      // Un viajero cada pocos píxeles tras el cristal.
      const seat = (x + 1) % 5
      const head = !cabin && seat < 2 && hash(Math.floor((x + 1) / 5), 3, 7) > 0.3 && y > 4
      if (on) return head ? tone(LIT, -0.75) : tone(LIT, 0.65 - (y - 4) * 0.12)
      return head ? tone(GLASS, -0.8) : tone(GLASS, (x + y) % 9 < 2 ? 0.95 : 0.35 - (y - 4) * 0.18)
    }
    return tone(SHELL, y < 3 ? 0.9 : 0.35 - (y - 3) * 0.06)
  })
  p.end({ ink: 0.62, shadow: 0 })
  p.rect(71, 9, 2, 1, BULB)
  p.rect(1, 9, 1, 2, rgb('#f0503c'))
  gradeLit(p, phase, LIGHTS, 0.8)
  return p.canvas()
}

/** Medalla dorada del Tour VIP (estrella con cinta), dos fotogramas de destello. */
export function tourMarkerArt(frame: number): HTMLCanvasElement {
  const p = new Painter(17, 19)
  p.begin()
  for (const s of [-1, 1]) for (let y = 10; y < 18; y++) for (let x = 0; x < 3; x++) if (y < 17 || x !== 1) p.put(8 + s * (2 + (y - 10) * 0.35) + x - 1, y, tone(s < 0 ? RED : TEAL, 0.4 - x * 0.2))
  p.end({ ink: 0.65, shadow: 0 })
  p.begin()
  p.area(0, 0, 17, 17, (x, y) => {
    const dx = x - 8
    const dy = y - 8
    const d = Math.hypot(dx, dy)
    const a = Math.atan2(dy, dx) + Math.PI / 2
    const lobe = Math.abs((((a / (Math.PI * 2)) * 5 + 10.5) % 1) - 0.5) * 2
    if (d > 4 + (1 - lobe) * 4) return null
    const shine = frame === 1 && Math.abs(dx + dy + 1) < 1.6
    return shine ? tone(AMBER, 1) : tone(AMBER, 0.5 - (dx + dy) * 0.07 + (d < 2.4 ? 0.4 : 0))
  })
  p.end({ ink: 0.75, shadow: 0 })
  return p.canvas()
}

// ------------------------------------------------------------------ festival

/**
 * Guirnalda del festival colgada de una cuerda en catenaria. `span` es el vano entre apoyos y `size` el alto del
 * banderín; `sway` lo inclina (−1…1) para los fotogramas que ondean.
 */
export function festoon(p: Painter, x0: number, x1: number, y: number, fest: FestivalId, span: number, size: number, sway = 0): void {
  const cols = FESTIVAL_COLORS[fest].map((c) => ramp(c, 0.95))
  const sag = size * 0.95
  const at = (x: number): number => y + Math.sin((((x - x0) % span) / span) * Math.PI) * sag
  for (let x = x0; x < x1; x++) p.put(x, at(x), tone(BARK, 0.1))
  const gap = Math.round(size * 1.35)
  const wide = size * 0.5
  for (let x = x0 + gap / 2, k = 0; x < x1 - wide; x += gap, k++) {
    const r = cols[k % cols.length] ?? AMBER
    const top = Math.round(at(x)) + 1
    const lean = sway * Math.sin(k * 1.7) * size * 0.28
    p.begin()
    for (let j = 0; j < size; j++) {
      const t = j / size
      const hw = wide * (1 - t)
      for (let i = -Math.round(hw); i <= Math.round(hw); i++) p.put(x + i + lean * t * t, top + j, tone(r, 0.55 - t * 0.5 - (i / wide) * 0.25 + (j === 0 ? 0.35 : 0)))
    }
    p.end({ ink: 0.55, shadow: 0.15 })
  }
  // Escarapela en cada apoyo.
  for (let x = x0; x <= x1; x += span) ball(p, x, y, size * 0.32, size * 0.32, cols[2] ?? AMBER, { gloss: 1, end: { ink: 0.6, shadow: 0.15 } })
}

// ------------------------------------------------------------------ Cúpula de Refugio Climático

/** Escudo cálido: celdas hexagonales sobre una semielipse, casi invisible en el centro y encendida en el borde. */
export function domeShieldArt(w: number, h: number): HTMLCanvasElement {
  w = Math.max(2, w)
  h = Math.max(2, h)
  const c = createCanvas(w, h)
  const g = ctx2d(c)
  const img = g.createImageData(w, h)
  const S = 13
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x - w / 2 + 0.5) / (w / 2)
    const v = (h - y - 0.5) / h
    const r = Math.hypot(u, v)
    if (r > 1) continue
    // El grosor aparente del campo crece hacia el borde (incidencia rasante).
    const edge = Math.pow(r, 9)
    // Distancia a la arista de la celda hexagonal más próxima.
    const q = x / S
    const o = Math.floor(q)
    let near = 9
    let far = 9
    for (let i = o - 1; i <= o + 2; i++) for (let j = -1; j <= 1; j++) {
      const cy = (Math.round(y / S - (i & 1) * 0.5) + j + (i & 1) * 0.5) * S
      const d = Math.hypot((x - i * S) * 1.1, y - cy) / S
      if (d < near) {
        far = near
        near = d
      } else if (d < far) far = d
    }
    const line = far - near < 0.13 ? 1 : 0
    const lens = Math.max(0, 1 - Math.hypot(u + 0.52, (v - 0.62) * 0.9) * 3.4)
    const rim = r > 1 - 3.2 / h
    const a = rim ? 0.95 : 0.09 + edge * 0.45 + line * (0.1 + edge * 0.5 + lens * 0.35) + lens * 0.16
    const step = Math.round(a * 16 + (bayer(x, y) - 0.5) * 0.9) / 16
    const i = (y * w + x) * 4
    const hot = rim || line === 1 ? 1 : edge
    img.data[i] = 255
    img.data[i + 1] = Math.round(168 + 58 * hot)
    img.data[i + 2] = Math.round(76 + 76 * hot * hot)
    img.data[i + 3] = Math.round(Math.max(0, Math.min(1, step)) * 235)
  }
  g.putImageData(img, 0, 0)
  return c
}

export const DOME_LAMP_W = 24
export const DOME_LAMP_H = 50

/** Emisor de la Cúpula (1,4 m): trípode de acero, bobina de bronce y un cristal de ámbar suspendido. */
export function domeLampArt(phase: DayPhase): HTMLCanvasElement {
  const p = new Painter(DOME_LAMP_W, DOME_LAMP_H)
  const cx = 11.5
  const B = DOME_LAMP_H - 1
  for (const s of [-1, 1]) bar(p, cx, B - 16, cx + s * 9, B - 1, 2, STEEL)
  post(p, cx, 17, B - 4, 4, DARK_STEEL, { bands: 9 })
  p.begin()
  p.rect(cx - 5, B - 20, 11, 7, tone(SHELL, 0.4))
  p.rect(cx - 5, B - 15, 11, 2, tone(SHELL, -0.3))
  p.rect(cx - 3, B - 18, 3, 2, BULB)
  p.rect(cx + 2, B - 18, 2, 2, rgb('#5ce0a0'))
  p.end({ ink: 0.6, shadow: 0.2 })
  // Horquilla y bobinas que sujetan el cristal, que alumbra por sí solo a cualquier hora.
  for (const s of [-1, 1]) bar(p, cx + s * 3, 18, cx + s * 8, 5, 1.8, STEEL)
  for (const y of [15, 18]) {
    p.begin()
    p.area(4, y, 20, y + 3, (x, yy) => tone(BRONZE, 0.55 - (yy - y) * 0.4 - Math.abs(x - 8) * 0.05))
    p.end({ ink: 0.55, shadow: 0 })
  }
  gradeLit(p, phase, LIGHTS)
  p.begin()
  p.area(5, 0, 19, 17, (x, y) => {
    const dy = y - 8
    const hw = dy < 0 ? 5 * (1 + dy / 8.5) : 5 * (1 - dy / 9)
    return Math.abs(x - cx) > hw || y > 14 ? null : x < cx - hw * 0.2 ? tone(AMBER, 0.95 - (dy + 8) * 0.03) : tone(AMBER, 0.45 - (dy + 8) * 0.05)
  })
  p.end({ ink: 0.65, shadow: 0 })
  return p.canvas()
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
