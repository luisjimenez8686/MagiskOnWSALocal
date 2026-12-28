import { FIELD_PROPS } from '../../game/config'
import { AMBER, ball, bar, crate, DARK_STEEL, GLASS, LIT, OAK, STEEL, WHITE } from '../art/build'
import { bayer, Painter, rgb, tone } from '../art/Painter'
import { crest } from '../Crest'
import { CREAM, RED, TEAL } from '../park/parkKit'
import { driverArt, DRIVER_HIP } from '../people/drivers'
import { HIDE, seat } from './kit'
import { coat, type Livery } from './livery'

/**
 * Submarino de investigación, 4,7 m: casco de presión, cabina de burbuja acrílica con quien pilota dentro, torreta,
 * patines, cesta de muestras y brazo articulado. La hélice va aparte. (L4·17) Nivel 1: más focos; 2: cuadernas y
 * cajas estancas; 3: sonda de fósiles en la pinza.
 */
export const { w: SUB_W, h: SUB_H } = FIELD_PROPS.sub
/** Eje de la hélice y tamaño de su lámina. */
export const PROP = { x: 9, y: 38, w: 9, h: 30 } as const
export const SUB_LAMP = { x: 125, y: 10 } as const
export const SUB_PROBE = { x: 160, y: 73 } as const
export const SUB_CY = 38
const CY = SUB_CY
const BX = 128
const BR = 26

export const bubble = (x: number, y: number): number => Math.hypot(x - BX, y - CY) / BR
/** Media altura del casco en cada columna. */
export const hullHalf = (x: number): number => (x < 14 || x > 116 ? -1 : 23 * Math.pow(Math.min(1, (x - 13) / 56), 0.62) * (x > 96 ? 1 - Math.pow((x - 96) / 60, 2) : 1))

/** Plaza de quien pilota: eje de la persona y borde superior de su dibujo. */
export const SUB_HELM = { x: 122, top: CY + 13 - DRIVER_HIP.y } as const

export function subArt(f: number, level: number, l: Livery): HTMLCanvasElement {
  const p = new Painter(SUB_W, SUB_H)
  bulkhead(p)
  fittings(p, f)
  dome(p, 102)
  hull(p, level, l)
  return p.canvas()
}

/** Las capas del submarino por separado, para dar la vuelta: casco sin burbuja, fondo de la cabina, lo que lleva dentro y el vidrio. */
export function subShell(level: number, l: Livery): HTMLCanvasElement {
  const p = new Painter(SUB_W, SUB_H)
  hull(p, level, l)
  return p.canvas()
}
export function subCabin(): HTMLCanvasElement {
  const p = new Painter(SUB_W, SUB_H)
  bulkhead(p)
  return p.canvas()
}
export function subRoom(): HTMLCanvasElement {
  const p = new Painter(SUB_W, SUB_H)
  fittings(p, null)
  return p.canvas()
}
/** (L5·69) Con el líder a los mandos se pinta por capas: el fondo de la burbuja, él, la consola y lo de fuera. */
export function subInside(): HTMLCanvasElement {
  const p = new Painter(SUB_W, SUB_H)
  bulkhead(p)
  fittings(p, null)
  return p.canvas()
}
export function subDesk(): HTMLCanvasElement {
  const p = new Painter(SUB_W, SUB_H)
  desk(p)
  return p.canvas()
}
export function subOutside(level: number, l: Livery): HTMLCanvasElement {
  const p = new Painter(SUB_W, SUB_H)
  dome(p, 102)
  hull(p, level, l)
  return p.canvas()
}
export function subGlass(): HTMLCanvasElement {
  const p = new Painter(SUB_W, SUB_H)
  dome(p, 0)
  return p.canvas()
}

/** Interior de la burbuja: mamparo y suelo. */
function bulkhead(p: Painter): void {
  p.area(BX - BR, CY - BR, BX + BR + 1, CY + BR + 1, (x, y) => (bubble(x, y) > 0.98 ? null : tone(TEAL, -0.45 - (y - CY) * 0.012 + (bayer(x, y) - 0.5) * 0.1)))
  p.area(BX - BR, CY + 11, BX + BR, CY + BR, (x, y) => (bubble(x, y) > 0.98 ? null : tone(DARK_STEEL, 0.1 - (y - CY - 11) * 0.06)))
}

/** Luces, asiento, consola y quien pilota (`f`: gesto; null = sin nadie). */
function fittings(p: Painter, f: number | null): void {
  for (let y = CY - 22; y < CY + 12; y += 5) p.rect(105, y, 3, 2, tone(y % 2 ? AMBER : GLASS, 0.5))
  seat(p, 110, CY + 14, HIDE)
  if (f !== null) p.paste(driverArt('sub', f), SUB_HELM.x - DRIVER_HIP.x, SUB_HELM.top)
  p.clear((x, y) => bubble(x, y) > 1)
  desk(p)
}

/** La consola, por delante de quien pilota. */
function desk(p: Painter): void {
  p.begin()
  p.area(136, CY + 1, 151, CY + 18, (x, y) => (x < 139 + (y - CY) * -0.15 || bubble(x, y) > 0.94 ? null : tone(DARK_STEEL, 0.4 - (y - CY) * 0.03)))
  p.end({ ink: 0.55, shadow: 0 })
  p.rect(141, CY + 4, 7, 4, tone(GLASS, 0.6))
  p.rect(142, CY + 5, 4, 1, rgb('#ffffff'))
  for (const [x, r] of [[141, RED], [144, AMBER], [147, LIT]] as const) p.rect(x, CY + 10, 2, 1, tone(r, 0.8))
  p.line(135, CY + 13, 134, CY + 4, 1, tone(STEEL, 0.6))
}

/** Vidrio desde la columna `from` (el casco tapa el resto): velo, brillos en arco y canto claro. */
function dome(p: Painter, from: number): void {
  for (let y = CY - BR - 1; y <= CY + BR + 1; y++) for (let x = Math.max(from, BX - BR - 1); x <= BX + BR + 1; x++) {
    const d = bubble(x, y)
    if (d > 1.02) continue
    const a = Math.atan2(y - CY, x - BX)
    const s = (d > 0.76 && d < 0.86 && a > -2.5 && a < -1.5) || (d > 0.82 && d < 0.88 && a > 0.2 && a < 0.9)
    p.put(x, y, rgb('#e8fbff'), d > 0.95 ? 0.75 : s ? 0.7 : 0.06 + d * d * 0.12)
  }
  p.begin()
  for (let y = CY - BR - 1; y <= CY + BR + 1; y++) for (let x = Math.max(from, BX - BR - 1); x <= BX + BR + 1; x++) if (bubble(x, y) <= 1.02 && bubble(x, y) > 0.985) p.put(x, y, tone(STEEL, 0.75))
  p.end({ ink: 0.6, shadow: 0 })
}

function hull(p: Painter, level: number, l: Livery): void {
  // Lastres, patines y cesta con muestras.
  for (const x of [46, 98]) bar(p, x, CY + 20, x, CY + 38, 3, STEEL)
  p.begin()
  p.area(32, CY + 24, 116, CY + 33, (x, y) => (Math.pow(Math.abs((x - 74) / 41), 8) + Math.pow((y - CY - 28) / 4.4, 2) > 1 ? null : tone(WHITE, 0.6 - (y - CY - 24) * 0.14 - (x % 21 === 0 ? 0.6 : 0))))
  p.end({ ink: 0.6, shadow: 0 })
  p.begin()
  p.area(24, CY + 37, 126, CY + 41, (x, y) => (x < 27 && y > CY + 38 ? null : tone(DARK_STEEL, 0.55 - (y - CY - 37) * 0.3)))
  p.end({ ink: 0.55, shadow: 0 })
  p.begin()
  p.area(114, CY + 29, 134, CY + 38, (x, y) => (y === CY + 29 || y === CY + 37 || (x - 114) % 4 === 0 ? tone(STEEL, 0.5) : tone(DARK_STEEL, -0.7)))
  p.end({ ink: 0.55, shadow: 0 })
  ball(p, 121, CY + 29, 3, 3, AMBER, { base: CY + 30, end: { ink: 0.45, shadow: 0 } })
  ball(p, 128, CY + 29, 2.6, 2.4, CREAM, { base: CY + 30, end: { ink: 0.45, shadow: 0 } })
  // Timones y carena de la hélice.
  for (const s of [-1, 1]) {
    p.begin()
    p.area(12, CY - 26, 46, CY + 27, (x, y) => {
      const v = (y - CY) * s
      return v < 4 || v > 24 || x < 14 + v * 0.25 || x > 44 - v * 0.9 ? null : tone(l.fin, 0.45 - v * 0.02 * s - (x === 26 ? 0.6 : 0))
    })
    p.end({ ink: 0.6, shadow: 0 })
  }
  // Casco en gota con franja, juntas remachadas y panza en sombra.
  p.begin()
  p.area(13, CY - 25, 117, CY + 26, (x, y) => {
    const h = hullHalf(x)
    // El casco abraza la burbuja con un borde cóncavo.
    if (Math.abs(y - CY) > h || bubble(x, y) < 1.02) return null
    const v = (y - CY) / 23
    if (y >= CY + 5 && y < CY + 10) return tone(l.stripe, 0.4 - (y - CY - 5) * 0.14)
    if (y === CY + 10) return tone(CREAM, 0.7)
    const seam = x === 50 || x === 92 ? -0.55 : (x === 53 || x === 89) && y % 5 === 0 ? 0.5 : 0
    return coat(l, l.hull, p, x, y, 0.5 - v * 0.75 + (v > -0.75 && v < -0.5 ? 0.25 : 0) + seam + (bayer(x, y) - 0.5) * 0.14)
  })
  p.end({ ink: 0.62, shadow: 0 })
  // Aro de unión con la burbuja.
  p.begin()
  for (let y = CY - 23; y <= CY + 23; y++) for (let x = 98; x < 118; x++) {
    const d = bubble(x, y)
    if (d > 1 && d < 1.14 && Math.abs(y - CY) < 22) p.put(x, y, tone(STEEL, y % 6 === 0 ? -0.2 : 0.7 - (y - CY + 22) * 0.015))
  }
  p.end({ ink: 0.55, shadow: 0 })
  // Torreta con escotilla, mástil, baliza y sonar.
  p.begin()
  p.area(64, 7, 98, 17, (x, y) => (Math.pow(Math.abs((x - 81) / 16.5), 6) + Math.pow(Math.max(0, 16 - y) / 9.4, 4) > 1 ? null : tone(l.hull, 0.75 - (y - 7) * 0.1)))
  p.end({ ink: 0.6, shadow: 0 })
  p.rect(70, 12, 22, 2, tone(l.stripe, 0.3))
  p.begin()
  p.area(71, 4, 91, 8, (x, y) => tone(STEEL, 0.8 - (y - 4) * 0.25 - (x % 6 === 0 ? 0.4 : 0)))
  p.end({ ink: 0.55, shadow: 0 })
  bar(p, 77, 2, 85, 2, 1.4, DARK_STEEL)
  bar(p, 67, 9, 67, 1, 1.4, STEEL)
  p.rect(66, 0, 2, 2, tone(RED, 0.9))
  // Ojos de buey de la bodega, emblema y propulsor orientable.
  for (const x of [64, 82]) {
    ball(p, x, CY - 5, 6.4, 6.4, STEEL, { end: { ink: 0.55, shadow: 0 } })
    p.area(x - 5, CY - 10, x + 6, CY + 1, (px, y) => (Math.hypot(px - x, y - CY + 5) < 4.4 ? tone(GLASS, 0.7 - (y - CY + 9) * 0.16 + (px - x + y - CY + 5 === -3 ? 0.4 : 0)) : null))
    for (let k = 0; k < 6; k++) p.put(Math.round(x + Math.cos(k * 1.05) * 5.6), Math.round(CY - 5 + Math.sin(k * 1.05) * 5.6), tone(DARK_STEEL, 0))
  }
  crest(p, 73, CY + 12, 8)
  ball(p, 37, CY, 8.6, 8.6, DARK_STEEL, { end: { ink: 0.6, shadow: 0 } })
  p.area(30, CY - 7, 45, CY + 8, (x, y) => {
    const d = Math.hypot(x - 37, y - CY)
    if (d > 6.2) return null
    if (d < 1.8) return tone(AMBER, 0.7)
    return Math.abs(((Math.atan2(y - CY, x - 37) / Math.PI) * 2 + 4) % 1 - 0.5) < 0.2 ? tone(STEEL, 0.6) : tone(DARK_STEEL, -0.9)
  })
  // Foco de la torreta y brazo con pinza.
  bar(p, 100, 17, 112, 9, 2, STEEL)
  lampHead(p, 112, SUB_LAMP.y - 4)
  bar(p, 114, CY + 27, 138, CY + 30, 3.2, l.hull)
  bar(p, 138, CY + 30, 153, CY + 24, 2.8, l.hull)
  ball(p, 138, CY + 30, 3, 3, STEEL, { end: { ink: 0.5, shadow: 0 } })
  ball(p, 153, CY + 24, 2.4, 2.4, STEEL, { end: { ink: 0.5, shadow: 0 } })
  p.line(155, CY + 23, 161, CY + 19, 1, tone(DARK_STEEL, 0.5))
  p.line(155, CY + 25, 162, CY + 27, 1, tone(DARK_STEEL, 0.5))
  if (level >= 1) {
    lampHead(p, 92, 0)
    lampHead(p, 138, CY + 21)
    p.rect(27, CY + 40, 98, 1, tone(AMBER, 0.6))
  }
  if (level >= 2) {
    for (const x of [57, 96]) {
      const h = Math.round(hullHalf(x)) + 1
      p.begin()
      for (let y = -h; y <= h; y++) p.rect(x - 1, CY + y, 3, 1, tone(STEEL, 0.6 - ((y + h) / (h * 2)) * 0.9 - (y % 6 === 0 ? 0.4 : 0)))
      p.end({ ink: 0.55, shadow: 0 })
    }
    for (const [x, s] of [[42, 3], [60, 5], [86, 7]] as const) crate(p, x, CY + 32, 14, 9, OAK, s)
  }
  if (level >= 3) {
    p.begin()
    p.area(150, CY + 28, 165, CY + 36, (x, y) => (Math.hypot((x - 157) / 7, (y - CY - 31) / 4) > 1 ? null : tone(DARK_STEEL, 0.4 - (y - CY - 28) * 0.12)))
    p.end({ ink: 0.55, shadow: 0 })
    p.rect(152, CY + 34, 11, 1, rgb('#3ce0f0'))
  }
}

function lampHead(p: Painter, x: number, y: number): void {
  p.begin()
  p.area(x, y, x + 12, y + 9, (px, py) => (Math.abs(py - y - 4) > 2.4 + (px - x) * 0.16 ? null : tone(DARK_STEEL, 0.5 - (py - y) * 0.08)))
  p.rect(x + 11, y, 2, 8, tone(LIT, 0.95))
  p.end({ ink: 0.55, shadow: 0 })
}

/** Hélice carenada en tres posiciones: las palas se ven de canto. */
export function subProp(k: number): HTMLCanvasElement {
  const p = new Painter(PROP.w, PROP.h)
  const c = PROP.h / 2
  p.begin()
  for (let y = 1; y < PROP.h - 1; y++) {
    const v = Math.abs(y - c) / (c - 1)
    const w = [1, 3, 5][k] ?? 1
    const blade = v > 0.12 && v < 0.94
    if (blade) p.rect(4 - (w >> 1), y, w, 1, tone(STEEL, 0.7 - v * 0.5 - (y > c ? 0.35 : 0)))
  }
  p.end({ ink: 0.55, shadow: 0 })
  ball(p, 4, c, 3, 3, AMBER, { end: { ink: 0.55, shadow: 0 } })
  return p.canvas()
}

/** Carena circular vista de lado, por delante de la hélice. */
export function subShroud(): HTMLCanvasElement {
  const p = new Painter(PROP.w + 4, PROP.h + 4)
  for (const x of [1, PROP.w - 1]) {
    p.begin()
    p.area(x, 0, x + 3, PROP.h + 4, (px, y) => tone(DARK_STEEL, 0.5 - (px - x) * 0.2 - y * 0.015))
    p.end({ ink: 0.55, shadow: 0 })
  }
  for (const y of [0, PROP.h + 1]) {
    p.begin()
    p.rect(1, y, PROP.w + 1, 3, tone(STEEL, y ? 0 : 0.7))
    p.end({ ink: 0.55, shadow: 0 })
  }
  return p.canvas()
}
