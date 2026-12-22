import { toonPass } from './backgrounds/toonPass'
import { shrink } from './SanctuaryArt'
import { dinoSheets } from './sprites/HdDinosaurs'
import { fill, ooval, orect, otri, oval, stroke, tri } from './sprites/hdDraw'
import { createCanvas, ctx2d, px, type Ctx2D } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'

/**
 * (L3·31) Decoraciones del Parque compradas con Medallas de Campo, horneadas UNA vez y a escala:
 *  - Primer plano (Safari): una persona mide 62 px. La estatua es un T. rex a tamaño natural sobre
 *    pedestal, el arco deja pasar el Rover (100 px) y el farol mide algo más que una persona y media.
 *  - Fondo (Parque clásico): un visitante mide 16 px y las mismas piezas se reducen en proporción.
 */

const STONE = '#d8ccb0'
const STONE_L = '#f1e8d2'
const STONE_D = '#ab9a75'
const BRONZE = '#7c4a1e'
const BRONZE_L = '#c08340'
const WOOD = '#8a5a2b'
const WOOD_L = '#b07a3e'
const WOOD_D = '#5f3a18'
const IRON = '#334155'
const IRON_L = '#64748b'
const AMBER = '#f59e0b'
const AMBER_L = '#fde68a'

export const STATUE_W = 132
export const STATUE_H = 112
export const ARCH_W = 262
export const ARCH_H = 122
export const LANTERN_W = 26
export const LANTERN_H = 96

/** Rampa de resina: sombra cobriza → ámbar → brillo miel (según la luz del sprite). */
function resin(src: HTMLCanvasElement): void {
  const g = ctx2d(src)
  const img = g.getImageData(0, 0, src.width, src.height)
  const d = img.data
  const w = src.width
  for (let i = 0; i < d.length; i += 4) {
    if ((d[i + 3] ?? 0) === 0) continue
    const lum = (0.299 * (d[i] ?? 0) + 0.587 * (d[i + 1] ?? 0) + 0.114 * (d[i + 2] ?? 0)) / 255
    if (lum < 0.16) {
      // Contorno: marrón de resina quemada (se despega del dinosaurio vivo).
      d[i] = 74
      d[i + 1] = 34
      d[i + 2] = 10
      continue
    }
    const x = (i / 4) % w
    const y = Math.floor(i / 4 / w)
    // Veta diagonal de luz dentro de la resina.
    const vein = (x + y * 2) % 23 < 3 ? 0.14 : 0
    const k = Math.min(1, lum * 1.05 + vein)
    d[i] = Math.round(150 + 105 * Math.min(1, k * 1.5))
    d[i + 1] = Math.round(64 + 160 * k)
    d[i + 2] = Math.round(8 + 130 * k * k)
  }
  g.putImageData(img, 0, 0)
}

/** Sello de amonita de bronce de Amber Frontier. */
function seal(g: Ctx2D, cx: number, cy: number, r: number): void {
  ooval(g, cx, cy, r, r, AMBER)
  oval(g, cx - 1, cy - 1, r - 2, r - 2, '#fbbf24')
  for (let a = 0; a < 11; a += 0.25) px(g, Math.round(cx + Math.cos(a) * (r - 1) * (1 - a / 12)), Math.round(cy + Math.sin(a) * (r - 1) * (1 - a / 12)), '#92400e')
}

/** Estatua de ámbar: T. rex a tamaño natural tallado en resina sobre pedestal de piedra. */
export function amberStatueArt(): HTMLCanvasElement {
  const c = createCanvas(STATUE_W, STATUE_H)
  const g = ctx2d(c)
  const B = STATUE_H
  // Pedestal de tres escalones con placa de bronce.
  orect(g, 14, B - 7, STATUE_W - 28, 7, STONE_D)
  orect(g, 20, B - 20, STATUE_W - 40, 13, STONE)
  fill(g, 20, B - 20, STATUE_W - 40, 2, STONE_L)
  for (let x = 34; x < STATUE_W - 24; x += 17) fill(g, x, B - 17, 1, 9, STONE_D)
  orect(g, 17, B - 23, STATUE_W - 34, 3, STONE_L)
  orect(g, STATUE_W / 2 - 17, B - 17, 34, 8, BRONZE_L)
  for (let k = 0; k < 7; k++) fill(g, STATUE_W / 2 - 13 + k * 4, B - 14, 3, 1, BRONZE)
  fill(g, STATUE_W / 2 - 9, B - 12, 18, 1, BRONZE)
  toonPass(c, 'mid')
  // T. rex: el mismo sprite del juego, así conserva su escala real.
  const sheet = dinoSheets('trex').normal
  const row = sheet.rows['idle'] ?? 0
  const s = createCanvas(sheet.frameWidth, sheet.frameHeight)
  ctx2d(s).drawImage(sheet.canvas, 0, row * sheet.frameHeight, s.width, s.height, 0, 0, s.width, s.height)
  resin(s)
  const k = Math.min(1, (B - 24) / s.height, STATUE_W / s.width)
  const fig = k < 1 ? shrink(s, Math.round(s.width * k), Math.round(s.height * k)) : s
  const fx = Math.round((STATUE_W - fig.width) / 2)
  const fy = B - 22 - fig.height
  g.drawImage(fig, fx, fy)
  // Inclusión: un insecto fósil atrapado en el pecho.
  const ix = fx + Math.round(fig.width * 0.52)
  const iy = fy + Math.round(fig.height * 0.52)
  fill(g, ix, iy, 4, 2, '#451a03')
  px(g, ix - 1, iy - 1, '#451a03')
  px(g, ix + 4, iy + 2, '#451a03')
  px(g, ix + 1, iy - 2, '#78350f')
  px(g, ix + 3, iy - 2, '#78350f')
  return c
}

/** Arco de entrada: dos torres de piedra y troncos, dintel con letrero, sello y antorchas eléctricas. */
export function entranceArchArt(lit: boolean): HTMLCanvasElement {
  const c = createCanvas(ARCH_W, ARCH_H)
  const g = ctx2d(c)
  const B = ARCH_H
  const TW = 24
  for (const x of [2, ARCH_W - TW - 2]) {
    // Zócalo y sillares alternos.
    orect(g, x - 1, B - 10, TW + 2, 10, STONE_D)
    orect(g, x + 1, B - 62, TW - 2, 52, STONE)
    for (let y = B - 60, r = 0; y < B - 12; y += 8, r++) {
      fill(g, x + 1, y + 7, TW - 2, 1, STONE_D)
      fill(g, x + (r % 2 ? 8 : 15), y, 1, 7, STONE_D)
      fill(g, x + 2, y, 4, 1, STONE_L)
    }
    // Troncos gemelos sobre la piedra, atados con cuerda.
    for (const dx of [3, 13]) {
      orect(g, x + dx, 24, 8, B - 86, WOOD)
      fill(g, x + dx + 1, 24, 2, B - 86, WOOD_L)
      fill(g, x + dx + 6, 24, 1, B - 86, WOOD_D)
    }
    for (const y of [36, 50]) for (let k = 0; k < 3; k++) fill(g, x + 2, y + k * 2, TW - 4, 1, k % 2 ? '#d6b98a' : '#a78655')
    // Tejadillo a dos aguas.
    otri(g, x - 5, 24, x + TW / 2, 9, x + TW + 4, 24, '#7c2d12')
    stroke(g, x - 3, 23, x + TW / 2, 11, 1, '#c2571f')
    // Farola lateral de la torre.
    const lx = x < 40 ? x + TW + 3 : x - 9
    fill(g, x < 40 ? x + TW - 1 : x - 4, B - 58, 6, 2, IRON)
    orect(g, lx, B - 57, 7, 10, lit ? '#fef3c7' : AMBER_L)
    fill(g, lx + 2, B - 54, 3, 5, AMBER)
  }
  // Dintel de tronco y viga curva de madera (deja 84 px de luz bajo el letrero para el Rover).
  orect(g, 14, 25, ARCH_W - 28, 7, WOOD)
  fill(g, 14, 25, ARCH_W - 28, 2, WOOD_L)
  for (let x = 30; x < ARCH_W - 30; x += 21) fill(g, x, 28, 9, 1, WOOD_D)
  // Letrero colgante con el nombre del parque en relieve ámbar.
  const sw = 132
  const sx = (ARCH_W - sw) / 2
  orect(g, sx, 16, sw, 19, WOOD_D)
  orect(g, sx + 3, 18, sw - 6, 15, '#1a2421')
  g.font = 'bold 11px "Courier New", monospace'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#78350f'
  g.fillText('AMBER FRONTIER', ARCH_W / 2 + 1, 27)
  g.fillStyle = lit ? '#fff7d6' : '#fbbf24'
  g.fillText('AMBER FRONTIER', ARCH_W / 2, 26)
  seal(g, ARCH_W / 2, 9, 7)
  // Garras de T. rex en bronce a ambos lados del letrero.
  for (const [cx, dir] of [[sx - 12, -1], [sx + sw + 12, 1]] as const) {
    for (let k = -1; k <= 1; k++) tri(g, cx + k * 5 - 2, 24, cx + k * 5 + 2, 24, cx + k * 5 + dir * 2, 14, BRONZE_L)
    fill(g, cx - 7, 24, 14, 2, BRONZE)
  }
  // Enredadera en la torre izquierda y mata al pie de cada torre.
  for (let k = 0; k < 16; k++) {
    const vy = 34 + k * 5
    oval(g, 4 + Math.round(Math.sin(k * 1.1) * 3), vy, 2, 1, k % 3 ? '#4d7c0f' : '#84cc16')
  }
  for (const bx of [8, ARCH_W - 10]) {
    ooval(g, bx, B - 4, 8, 4, '#3f6212', B - 1)
    oval(g, bx - 2, B - 6, 4, 2, '#65a30d')
  }
  toonPass(c, 'mid')
  return c
}

/** Farol ámbar: poste de hierro forjado con voluta y linterna hexagonal. */
export function amberLanternArt(lit: boolean): HTMLCanvasElement {
  const c = createCanvas(LANTERN_W, LANTERN_H)
  const g = ctx2d(c)
  const B = LANTERN_H
  const cx = LANTERN_W / 2
  orect(g, cx - 7, B - 5, 14, 5, IRON)
  orect(g, cx - 4, B - 13, 8, 8, IRON)
  fill(g, cx - 4, B - 13, 2, 8, IRON_L)
  orect(g, cx - 2, 24, 4, B - 37, IRON)
  fill(g, cx - 2, 24, 1, B - 37, IRON_L)
  for (const y of [B - 34, 40]) orect(g, cx - 3, y, 6, 3, BRONZE_L)
  // Volutas bajo la linterna.
  for (const d of [-1, 1]) {
    stroke(g, cx + d * 2, 32, cx + d * 8, 26, 2, IRON)
    px(g, cx + d * 8, 24, IRON_L)
  }
  // Linterna de cristal ámbar con armazón y remate.
  orect(g, cx - 7, 8, 14, 16, lit ? '#fef3c7' : '#fbbf24')
  fill(g, cx - 5, 10, 10, 12, lit ? '#fffbeb' : AMBER)
  fill(g, cx - 5, 10, 3, 7, lit ? '#ffffff' : AMBER_L)
  fill(g, cx - 1, 8, 1, 16, BRONZE)
  otri(g, cx - 10, 8, cx, 1, cx + 9, 8, IRON)
  fill(g, cx - 1, 0, 2, 2, BRONZE_L)
  fill(g, cx - 8, 24, 16, 1, OUTLINE)
  toonPass(c, 'mid')
  return c
}

/** Versión de fondo (Parque clásico): misma pieza reducida con suavizado y silueta nítida. */
export function decorSmall(src: HTMLCanvasElement, h: number): HTMLCanvasElement {
  return shrink(src, src.width, h)
}
