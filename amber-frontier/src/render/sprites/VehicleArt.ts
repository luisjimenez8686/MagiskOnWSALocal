import { toonPass } from '../backgrounds/toonPass'
import { fill, ooval, orect, ostroke, otri, oval } from './hdDraw'
import { createCanvas, ctx2d, px, type Ctx2D } from './pixelArt'

/**
 * «Ámbar Rover»: el 4×4 de safari icónico de Amber Frontier (diseño propio). Carrocería arena-ámbar,
 * franja turquesa con filete ámbar, emblema de gota de ámbar con helecho en la puerta, techo abierto
 * con barra antivuelco y barra de luces, rueda de repuesto, esnórquel y antena con banderín.
 * Se hornea una vez por fotograma/variante (nunca por frame) a resolución nativa y se amplía ×2.
 */
export const ROVER_W = 118
export const ROVER_H = 50
/** Centros (px nativos) de los 4 asientos en hilera, de atrás hacia delante (18 px entre cabezas). */
export const ROVER_SEATS: readonly number[] = [23, 41, 59, 77]
/** Altura (px nativos desde arriba) del borde de la puerta: lo que asoma por encima se ve sentado. */
export const ROVER_DOOR_Y = 29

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
  const b = f === 1 ? 1 : 0
  const D = ROVER_DOOR_Y + b
  // Antena con banderín ámbar.
  fill(ctx, 9, 3 + b, 1, 18, STEEL)
  fill(ctx, 10, 3 + b, 4, 3, AMBER)
  // Rueda de repuesto trasera.
  ooval(ctx, 4, D + 4, 4, 6, TIRE)
  fill(ctx, 3, D + 3, 2, 3, STEEL_L)
  // Barra antivuelco alta (por encima de las cabezas) con barra de luces; techo abierto.
  orect(ctx, 12, 4 + b, 3, D - 2 - b, STEEL)
  orect(ctx, 89, 4 + b, 3, D - 2 - b, STEEL)
  orect(ctx, 11, 3 + b, 82, 3, STEEL)
  for (let i = 0; i < 7; i++) orect(ctx, 22 + i * 9, b, 5, 3, lights ? '#fef3c7' : AMBER, '#7c2d12')
  // Respaldos de los 4 asientos en hilera.
  for (const x of ROVER_SEATS) orect(ctx, x + 5, D - 7, 3, 8, '#7c4a2d', '#3b2414')
  // Parabrisas abatible y esnórquel.
  ostroke(ctx, 94, D + 1, 97, D - 9, 2, STEEL)
  otri(ctx, 95, D, 98, D - 8, 99, D, GLASS, '#0e7490')
  ostroke(ctx, 92, D + 5, 92, D - 7, 2, '#2d3340')
  // Carrocería larga: caja, puertas y capó inclinado.
  orect(ctx, 6, D, 93, 12, SAND, SAND_E)
  otri(ctx, 98, D, 98, D + 12, 113, D + 12, SAND, SAND_E)
  orect(ctx, 98, D + 2, 14, 10, SAND, SAND_E)
  fill(ctx, 99, D + 2, 13, 1, '#f8dca6')
  fill(ctx, 7, D + 1, 91, 1, '#f8dca6')
  // Juntas de las puertas (una por asiento).
  for (const x of [32, 50, 68, 86]) fill(ctx, x, D + 2, 1, 9, SAND_D)
  // Franja turquesa con filete ámbar.
  fill(ctx, 7, D + 6, 105, 3, TEAL)
  fill(ctx, 7, D + 9, 105, 1, AMBER)
  fill(ctx, 7, D + 5, 105, 1, TEAL_E)
  // Emblema: gota de ámbar con helecho.
  ooval(ctx, 59, D + 3, 3, 3, AMBER, Infinity, '#7c2d12')
  px(ctx, 58, D + 2, '#fde68a')
  px(ctx, 59, D + 4, '#3f7d20')
  px(ctx, 60, D + 3, '#3f7d20')
  // Rejilla, parachoques con cabrestante y faro redondo.
  orect(ctx, 111, D + 3, 3, 8, STEEL, '#1f2430')
  for (let y = 4; y < 10; y += 2) px(ctx, 112, D + y, '#1f2430')
  orect(ctx, 108, D + 11, 8, 3, STEEL_L, '#3b4250')
  ooval(ctx, 109, D + 4, 2, 2, lights ? '#fffbeb' : '#fde047', Infinity, '#713f12')
  // Pasos de rueda y barro.
  ooval(ctx, 20, D + 12, 9, 5, SAND_D, D + 12, SAND_E)
  ooval(ctx, 98, D + 12, 9, 5, SAND_D, D + 12, SAND_E)
  for (const [x, y] of [[9, 11], [34, 10], [48, 11], [72, 10], [84, 11], [106, 10]] as const) px(ctx, x, D + y, '#8a5a2b')
  // Ruedas.
  wheel(ctx, 20, ROVER_DOOR_Y + 13, f)
  wheel(ctx, 98, ROVER_DOOR_Y + 13, f)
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

/**
 * «Ámbar Nautilo»: submarino de investigación (diseño propio) para las lagunas marinas del safari.
 * Casco ámbar con franja turquesa, cúpula de cristal larga (se ve a los 4 sentados), ojos de buey,
 * periscopio, foco delantero y hélice trasera (2 fotogramas). Mismo ancho y asientos que el Rover.
 */
export const SUB_HULL_Y = 27

function drawSub(ctx: Ctx2D, f: number): void {
  const H = SUB_HULL_Y
  // Hélice trasera.
  fill(ctx, 1, H + 6, 4, 2, STEEL)
  if (f === 0) {
    orect(ctx, 0, H, 2, 7, STEEL_L)
    orect(ctx, 0, H + 8, 2, 7, STEEL_L)
  } else {
    orect(ctx, 0, H + 4, 2, 7, STEEL_L)
  }
  // Timones.
  otri(ctx, 6, H - 4, 14, H + 2, 6, H + 2, TEAL)
  otri(ctx, 6, H + 18, 14, H + 12, 6, H + 12, TEAL)
  // Casco.
  ooval(ctx, 58, H + 9, 54, 12, AMBER)
  oval(ctx, 58, H + 6, 50, 5, '#fbbf24')
  fill(ctx, 10, H + 11, 96, 3, TEAL)
  fill(ctx, 10, H + 14, 96, 1, TEAL_E)
  // Ojos de buey.
  for (const x of [30, 50, 70, 90]) {
    ooval(ctx, x, H + 4, 3, 3, STEEL)
    oval(ctx, x, H + 4, 2, 2, GLASS)
    px(ctx, x - 1, H + 3, '#ffffff')
  }
  // Cúpula de cristal (translúcida: deja ver a los que van sentados).
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, ROVER_W, H)
  ctx.clip()
  ctx.globalAlpha = 0.3
  oval(ctx, 52, H, 44, 18, GLASS)
  ctx.globalAlpha = 1
  ctx.strokeStyle = '#1a1c2c'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.ellipse(52, H, 44, 18, 0, Math.PI, 0)
  ctx.stroke()
  ctx.restore()
  for (const x of [32, 50, 68]) fill(ctx, x, H - 16, 1, 16, '#64748b')
  fill(ctx, 20, H - 12, 3, 2, '#ffffffaa')
  // Periscopio y foco.
  fill(ctx, 96, H - 12, 2, 12, STEEL)
  orect(ctx, 96, H - 14, 6, 3, STEEL)
  ooval(ctx, 112, H + 8, 3, 3, '#fef3c7')
  // Emblema de gota de ámbar.
  ooval(ctx, 58, H + 12, 3, 3, '#fde68a')
}

/** Fotograma 0/1 del submarino, ampliado ×2. */
export function submarineSprite(frame: number): HTMLCanvasElement {
  const c = createCanvas(ROVER_W, ROVER_H)
  drawSub(ctx2d(c), frame)
  toonPass(c, 'mid')
  const out = createCanvas(ROVER_W * 2, ROVER_H * 2)
  const o = ctx2d(out)
  o.imageSmoothingEnabled = false
  o.drawImage(c, 0, 0, out.width, out.height)
  return out
}
