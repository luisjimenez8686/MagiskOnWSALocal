import { AMBER, ball, bar, crate, DARK_STEEL, GLASS, LIT, OAK, STEEL, WHITE } from '../art/build'
import { bayer, LX, LY, LZ, Painter, rgb, tone } from '../art/Painter'
import { CREAM, RED, TEAL } from '../park/parkKit'
import { mirror, sitter } from './JeepEnds'
import { coat, type Livery } from './livery'
import { bubble, hullHalf, PROP, SUB_CY as CY, SUB_H, SUB_LAMP } from './SubArt'

/** El submarino de frente (la burbuja, con quien pilota) y por detrás (casco, timones en cruz y hélice carenada). */
export const SUB_WIDE = 60
const C = SUB_WIDE / 2 - 0.5
/** Radio de la burbuja y del casco. */
const BR = 26
const HR = 23

/** Patines, lastres y sus riostras: iguales por los dos lados. */
function skids(p: Painter, level: number): void {
  bar(p, 18, CY + 18, 11, CY + 38, 3, STEEL)
  p.begin()
  p.area(5, CY + 37, 16, CY + 41, (_x, y) => tone(DARK_STEEL, 0.55 - (y - CY - 37) * 0.3))
  p.end({ ink: 0.55, shadow: 0 })
  ball(p, 14, CY + 28, 5.4, 5, WHITE, { end: { ink: 0.6, shadow: 0 } })
  p.rect(13, CY + 27, 2, 2, tone(DARK_STEEL, 0.1))
  if (level >= 2) crate(p, 19, CY + 40, 9, 8, OAK, 3)
}

function turret(p: Painter, l: Livery): void {
  p.begin()
  p.area(18, 7, C + 1, 17, (x, y) => (Math.pow((C - x) / 11, 6) + Math.pow(Math.max(0, 16 - y) / 9.4, 4) > 1 ? null : tone(l.hull, 0.7 - (y - 7) * 0.1 - (C - x) * 0.02)))
  p.end({ ink: 0.6, shadow: 0 })
  p.rect(20, 12, C - 19, 2, tone(l.stripe, 0.3))
  p.begin()
  p.area(22, 4, C + 1, 8, (_x, y) => tone(STEEL, 0.8 - (y - 4) * 0.25))
  p.end({ ink: 0.55, shadow: 0 })
}

export function subFace(level: number, lit: boolean, l: Livery): HTMLCanvasElement {
  const p = new Painter(SUB_WIDE, SUB_H)
  turret(p, l)
  skids(p, level)
  const d = (x: number, y: number): number => Math.hypot(x - C, y - CY) / BR
  // Dentro de la burbuja: mamparo, luces de la cabina, piloto y consola.
  p.area(0, CY - BR, C + 1, CY + BR + 1, (x, y) => (d(x, y) > 0.99 ? null : tone(TEAL, -0.45 - (y - CY) * 0.012 + (bayer(x, y) - 0.5) * 0.1)))
  for (let y = CY - 18; y < CY + 8; y += 6) if (d(8, y) < 0.92) p.rect(9, y, 3, 2, tone(y % 4 ? AMBER : GLASS, 0.5))
  p.area(0, CY + 12, C + 1, CY + BR, (x, y) => (d(x, y) > 0.98 ? null : tone(DARK_STEEL, 0.3 - (y - CY - 12) * 0.06)))
  mirror(p)
  sitter(p, Math.round(C), CY - 4, 2, false)
  p.area(13, CY + 9, C + 1, CY + 18, (x, y) => (d(x, y) > 0.95 ? null : tone(DARK_STEEL, 0.45 - (y - CY - 9) * 0.05)))
  p.rect(18, CY + 11, 8, 4, tone(GLASS, 0.6))
  p.rect(19, CY + 12, 5, 1, rgb('#ffffff'))
  // Vidrio y aro de unión.
  for (let y = CY - BR - 2; y <= CY + BR + 2; y++) for (let x = 0; x <= C; x++) {
    const k = d(x, y)
    if (k > 1.02) continue
    const a = Math.atan2(y - CY, x - C)
    p.put(x, y, rgb('#e8fbff'), k > 0.95 ? 0.75 : k > 0.76 && k < 0.86 && a > -2.6 && a < -1.7 ? 0.7 : 0.06 + k * k * 0.12)
  }
  p.begin()
  for (let y = CY - BR - 3; y <= CY + BR + 3; y++) for (let x = 0; x <= C; x++) if (d(x, y) > 0.985 && d(x, y) < 1.1) p.put(x, y, tone(STEEL, 0.7 - (y - CY + BR) * 0.015))
  p.end({ ink: 0.6, shadow: 0 })
  // Foco de la torreta y cesta con muestras.
  bar(p, C, 12, C, SUB_LAMP.y, 2.4, STEEL)
  ball(p, C, SUB_LAMP.y, 5, 4.6, DARK_STEEL, { end: { ink: 0.55, shadow: 0 } })
  p.area(C - 4, SUB_LAMP.y - 4, C + 1, SUB_LAMP.y + 5, (x, y) => (Math.hypot(x - C, y - SUB_LAMP.y) < 3.6 ? tone(LIT, lit ? 1 : 0.8) : null))
  p.begin()
  p.area(21, CY + 29, C + 1, CY + 38, (x, y) => (y === CY + 29 || y === CY + 37 || x % 4 === 0 ? tone(STEEL, 0.5) : tone(DARK_STEEL, -0.7)))
  p.end({ ink: 0.55, shadow: 0 })
  if (level >= 1) {
    ball(p, 7, CY + 22, 4, 4, DARK_STEEL, { end: { ink: 0.55, shadow: 0 } })
    p.area(3, CY + 18, 12, CY + 27, (x, y) => (Math.hypot(x - 7, y - CY - 22) < 2.8 ? tone(LIT, 0.95) : null))
  }
  mirror(p)
  return p.canvas()
}

export function subTail(level: number, l: Livery): HTMLCanvasElement {
  const p = new Painter(SUB_WIDE, SUB_H)
  turret(p, l)
  skids(p, level)
  // Timones horizontales, detrás del casco; los verticales, por delante.
  p.begin()
  p.area(2, CY - 2, 14, CY + 2, (x, y) => tone(l.fin, y < CY ? 0.5 : -0.2 - (14 - x) * 0.01))
  p.end({ ink: 0.6, shadow: 0 })
  p.begin()
  p.area(C - HR - 1, CY - HR - 1, C + 1, CY + HR + 2, (x, y) => {
    const u = (x - C) / HR
    const v = (y - CY) / HR
    const q = u * u + v * v
    if (q > 1) return null
    if (y >= CY + 5 && y < CY + 10) return tone(l.stripe, 0.35 - (y - CY - 5) * 0.14 - q * 0.3)
    if (y === CY + 10) return tone(CREAM, 0.6)
    return coat(l, l.hull, p, x, y, (Math.abs(u) * LX * -0.5 + v * LY + Math.sqrt(1 - q) * LZ) * 1.1 - 0.1 - (q > 0.72 && q < 0.78 ? 0.4 : 0))
  })
  p.end({ ink: 0.62, shadow: 0 })
  for (const s of [-1, 1] as const) {
    p.begin()
    p.rect(C - 1, s < 0 ? CY - 24 : CY + 12, 2, 13, tone(l.fin, s < 0 ? 0.5 : -0.1))
    p.end({ ink: 0.6, shadow: 0 })
  }
  mirror(p)
  // Hélice de tres palas dentro de su carena.
  const R = PROP.h / 2 + 2
  p.area(C - R, CY - R, C + R + 1, CY + R + 1, (x, y) => (Math.hypot(x - C, y - CY) < R - 2 ? tone(DARK_STEEL, -0.75) : null))
  p.begin()
  p.area(C - R, CY - R, C + R + 1, CY + R + 1, (x, y) => {
    const q = Math.hypot(x - C, y - CY)
    const a = ((Math.atan2(y - CY, x - C) + q * 0.05 + Math.PI * 2.5) / ((Math.PI * 2) / 3)) % 1
    return q > R - 3.5 || q < 2 || Math.abs(a - 0.5) > 0.2 ? null : tone(STEEL, 0.75 - a * 1.1)
  })
  p.end({ ink: 0.5, shadow: 0 })
  ball(p, C, CY, 3.4, 3.4, AMBER, { end: { ink: 0.55, shadow: 0 } })
  p.begin()
  p.area(C - R - 1, CY - R - 1, C + R + 2, CY + R + 2, (x, y) => {
    const q = Math.hypot(x - C, y - CY)
    return q > R + 0.6 || q < R - 2.4 ? null : tone(STEEL, 0.6 - (y - CY + R) * 0.03)
  })
  p.end({ ink: 0.6, shadow: 0 })
  p.rect(Math.round(C), 1, 1, 4, tone(STEEL, 0.4))
  p.rect(Math.round(C) - 1, 0, 2, 2, tone(RED, 0.9))
  return p.canvas()
}

/** La cabina, para que quien pilota no se parta en dos al girar. */
export const SUB_GLOBE = { x: 128, y: CY, r: BR } as const
const dome = (x: number, v: number): number => Math.sqrt(Math.max(1, 818 - (x - 128) * (x - 128) - v * v))

/** El casco y la burbuja son redondos; torreta, timones, focos y brazo van por el centro. Lo demás, como se ve de frente. */
export function subSection(x: number, y: number): number {
  const v = y - CY
  if (bubble(x, y) <= 1.02) return dome(x, v)
  const h = hullHalf(x)
  if (h > 0 && Math.abs(v) <= h + 1) return Math.sqrt(Math.max(1, h * h - v * v))
  if (bubble(x, y) <= 1.1) return dome(x, v)
  if (x < 17 && Math.abs(v) < 18) return Math.sqrt(Math.max(1, 300 - v * v))
  if ((x < 46 && Math.abs(v) < 24) || (x < 30 && Math.abs(v) < 30)) return 1.5
  if (y < 18) return x < 99 && x > 63 ? 11 * Math.sqrt(Math.max(0.02, 1 - Math.pow((x - 81) / 17.5, 2))) : 4
  if (x > 133 && v > 10) return x > 149 && v > 27 ? 6 : 3
  return -1
}
