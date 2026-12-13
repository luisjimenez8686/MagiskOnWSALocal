import { toonPass } from '../backgrounds/toonPass'
import { fill, ooval, orect, ostroke, otri, oval } from './hdDraw'
import { createCanvas, ctx2d, px, type Ctx2D } from './pixelArt'

/**
 * «Ámbar Rover»: el 4×4 de safari icónico de Amber Frontier (diseño propio). Carrocería arena-ámbar,
 * franja turquesa con filete ámbar, emblema de gota de ámbar con helecho en la puerta, techo abierto
 * con barra antivuelco y barra de luces, rueda de repuesto, esnórquel y antena con banderín.
 * Se hornea una vez por fotograma/variante (nunca por frame) a resolución nativa y se amplía ×2.
 */
export const ROVER_W = 66
export const ROVER_H = 38

const SAND = '#ecc47c'
const SAND_D = '#c9954d'
const SAND_E = '#7a4f22'
const TEAL = '#0f9488'
const TEAL_E = '#064e47'
const AMBER = '#f59e0b'
const STEEL = '#58606e'
const STEEL_L = '#9aa3b2'
const TIRE = '#262833'
const GLASS = '#a5f3fc'

function wheel(ctx: Ctx2D, cx: number, cy: number, f: number): void {
  ooval(ctx, cx, cy, 7, 7, TIRE)
  oval(ctx, cx, cy, 4, 4, STEEL_L)
  oval(ctx, cx, cy, 2, 2, STEEL)
  // Radios: giran entre fotogramas.
  if (f === 0) {
    px(ctx, cx - 3, cy, STEEL)
    px(ctx, cx + 3, cy, STEEL)
    px(ctx, cx, cy - 3, STEEL)
    px(ctx, cx, cy + 3, STEEL)
  } else {
    px(ctx, cx - 2, cy - 2, STEEL)
    px(ctx, cx + 2, cy + 2, STEEL)
    px(ctx, cx + 2, cy - 2, STEEL)
    px(ctx, cx - 2, cy + 2, STEEL)
  }
  // Tacos del neumático.
  for (const [dx, dy] of [[-6, -3], [6, 3], [-3, 6], [3, -6]] as const) px(ctx, cx + (f ? -dy : dx), cy + (f ? dx : dy), '#41444f')
}

function draw(ctx: Ctx2D, f: number, lights: boolean): void {
  const bob = f === 1 ? 1 : 0
  // Antena con banderín ámbar.
  fill(ctx, 9, 1 + bob, 1, 14, STEEL)
  fill(ctx, 10, 1 + bob, 4, 3, AMBER)
  // Rueda de repuesto trasera.
  ooval(ctx, 4, 20 + bob, 4, 6, TIRE)
  fill(ctx, 3, 19 + bob, 2, 3, STEEL_L)
  // Barra antivuelco con barra de luces.
  orect(ctx, 15, 7 + bob, 3, 12, STEEL)
  orect(ctx, 35, 7 + bob, 3, 12, STEEL)
  orect(ctx, 14, 5 + bob, 25, 3, STEEL)
  for (let i = 0; i < 4; i++) orect(ctx, 17 + i * 5, 2 + bob, 4, 3, lights ? '#fef3c7' : AMBER, '#7c2d12')
  // Asientos.
  orect(ctx, 20, 12 + bob, 5, 7, '#7c4a2d', '#3b2414')
  orect(ctx, 30, 12 + bob, 5, 7, '#7c4a2d', '#3b2414')
  // Parabrisas abatible y esnórquel.
  ostroke(ctx, 43, 18 + bob, 46, 8 + bob, 2, STEEL)
  otri(ctx, 44, 17 + bob, 47, 9 + bob, 48, 17 + bob, GLASS, '#0e7490')
  ostroke(ctx, 41, 22 + bob, 41, 10 + bob, 2, '#2d3340')
  // Carrocería: caja trasera, puerta y capó inclinado.
  orect(ctx, 6, 17 + bob, 42, 12, SAND, SAND_E)
  otri(ctx, 47, 17 + bob, 47, 29 + bob, 62, 29 + bob, SAND, SAND_E)
  orect(ctx, 47, 19 + bob, 14, 10, SAND, SAND_E)
  fill(ctx, 48, 19 + bob, 13, 1, '#f8dca6')
  fill(ctx, 7, 18 + bob, 40, 1, '#f8dca6')
  // Franja turquesa con filete ámbar.
  fill(ctx, 7, 23 + bob, 54, 3, TEAL)
  fill(ctx, 7, 26 + bob, 54, 1, AMBER)
  fill(ctx, 7, 22 + bob, 54, 1, TEAL_E)
  // Emblema: gota de ámbar con helecho.
  ooval(ctx, 30, 20 + bob, 3, 3, AMBER, Infinity, '#7c2d12')
  px(ctx, 29, 19 + bob, '#fde68a')
  px(ctx, 30, 21 + bob, '#3f7d20')
  px(ctx, 31, 20 + bob, '#3f7d20')
  // Rejilla, parachoques con cabrestante y faro redondo.
  orect(ctx, 60, 20 + bob, 3, 8, STEEL, '#1f2430')
  for (let y = 21; y < 27; y += 2) px(ctx, 61, y + bob, '#1f2430')
  orect(ctx, 57, 28 + bob, 8, 3, STEEL_L, '#3b4250')
  ooval(ctx, 58, 21 + bob, 2, 2, lights ? '#fffbeb' : '#fde047', Infinity, '#713f12')
  // Pasos de rueda oscuros y barro.
  ooval(ctx, 16, 29 + bob, 9, 5, SAND_D, 29 + bob, SAND_E)
  ooval(ctx, 50, 29 + bob, 9, 5, SAND_D, 29 + bob, SAND_E)
  for (const [x, y] of [[9, 28], [24, 27], [37, 28], [56, 27], [44, 28]] as const) px(ctx, x, y + bob, '#8a5a2b')
  // Ruedas.
  wheel(ctx, 16, 30, f)
  wheel(ctx, 50, 30, f)
}

/** Fotograma 0/1 del Rover (luces encendidas de noche). Ampliado ×2. */
export function roverSprite(frame: number, lights: boolean): HTMLCanvasElement {
  const c = createCanvas(ROVER_W, ROVER_H)
  draw(ctx2d(c), frame, lights)
  toonPass(c, 'mid')
  const out = createCanvas(ROVER_W * 2, ROVER_H * 2)
  const o = ctx2d(out)
  o.imageSmoothingEnabled = false
  o.drawImage(c, 0, 0, out.width, out.height)
  return out
}

/** Haz de faros horneado (se dibuja delante del Rover de noche). */
export function headlightBeam(): HTMLCanvasElement {
  const c = createCanvas(140, 40)
  const ctx = ctx2d(c)
  const g = ctx.createLinearGradient(0, 0, 140, 0)
  g.addColorStop(0, 'rgba(254,243,199,0.55)')
  g.addColorStop(1, 'rgba(254,243,199,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(0, 16)
  ctx.lineTo(140, 0)
  ctx.lineTo(140, 40)
  ctx.lineTo(0, 24)
  ctx.closePath()
  ctx.fill()
  return c
}
