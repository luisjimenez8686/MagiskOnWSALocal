import { hash } from '../sprites/dino/Raster'
import { ball, bar, PINE, STEEL, WHITE } from '../art/build'
import { limb } from '../art/nature'
import { ramp, rgb, tone, type Painter, type Ramp } from '../art/Painter'

/** Paleta y desgaste de las construcciones abandonadas. */
export const BRICK = ramp('#a8644a')
export const RED = ramp('#b8443a')
export const GREEN = ramp('#5f7f6a')
export const HAZARD = ramp('#f0b429')
export const ROPE = rgb('#d8b478')
export const LAMP = rgb('#ffd27a')
export const RUBBER = ramp('#3a3a48', 1, '#0f0f1c', '#c0c8dc')

/** Grieta quebrada en un paramento, con su labio iluminado. */
export function crack(p: Painter, x: number, y: number, n: number, seed: number, r: Ramp): void {
  for (let k = 0; k < n; k++) {
    x += Math.round((hash(k, seed) - 0.42) * 2.6)
    p.put(x, y + k, tone(r, -1))
    p.put(x + 1, y + k, tone(r, 0.55))
    if (hash(k, seed + 3) > 0.86) for (let q = 1; q < 5; q++) p.put(x - q, y + k + q, tone(r, -0.8))
  }
}

/** Chorretones de óxido o humedad bajo un punto. */
export function stain(p: Painter, x: number, y: number, w: number, h: number, c: string): void {
  p.glaze(x, y, w, h, rgb(c), (px, py) => (p.noise(px, 0, 2, x) > 0.35 ? 0.42 * (1 - (py - y) / (h * (0.4 + p.noise(px, 3, 2, x) * 0.7))) : 0))
}

/** Franja de peligro amarilla y negra. */
export function hazard(p: Painter, x0: number, x1: number, y: number, h: number): void {
  p.area(x0, y, x1, y + h, (x, yy) => (((x + yy) % 10) < 5 ? tone(HAZARD, yy === y ? 0.5 : 0) : tone(RUBBER, -0.2)))
}

/** Tablones clavados sobre un hueco. */
export function boarded(p: Painter, x: number, y: number, w: number, h: number): void {
  for (const [a, b] of [[0.12, 0.2], [0.55, 0.42], [0.78, 0.95]] as const) limb(p, [[x - 3, y + h * a], [x + w + 3, y + h * b]], 5, 5, PINE, Math.round(x + a * 9), { end: { ink: 0.6, shadow: 0.35 } })
}

/** Antena parabólica de perfil, abierta hacia `dir`. */
export function dishArt(p: Painter, x: number, y: number, rx: number, ry: number, dir: 1 | -1): void {
  bar(p, x + dir * 2, y, x - dir * 12, y + 4, 3, STEEL)
  ball(p, x, y, rx * 0.62, ry, WHITE, { l: -0.15 })
  ball(p, x + dir * 2.4, y, rx * 0.46, ry * 0.9, ramp('#b7bfca', 1, '#3a4668', '#ffffff'), { bare: true, tex: (_x, _y, dx, dy) => (dx * dir > 0 ? 0.25 : -0.5) + dy * 0.6 })
  bar(p, x + dir * 2, y, x + dir * 13, y - 2, 1.2, STEEL)
  ball(p, x + dir * 14, y - 2, 2.2, 2.2, RED)
}
