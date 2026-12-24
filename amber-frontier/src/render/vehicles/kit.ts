import { AMBER, DARK_STEEL, STEEL } from '../art/build'
import { bayer, Painter, ramp, rgb, tone, type Ramp } from '../art/Painter'

/** Piezas comunes de los vehículos de campo: pinturas, ruedas, asientos y haces de luz. */
export const SAND = ramp('#efc070', 1, '#7a3f34', '#fff6d0')
export const OLIVE = ramp('#8a9c4a', 1, '#2c3440', '#f0f4b0')
export const HIDE = ramp('#a8623a', 1, '#3e1c26', '#ffd9a8')
export const RUBBER = ramp('#4a4d5e', 1, '#191a28', '#a8b0c4')
export const MUD = ramp('#9a6a40')
export const HULL = ramp('#f5b23c', 1, '#8a3a24', '#fff6c4')

/** Posiciones de giro antes de que la rueda vuelva a encajar (tacos cada 30°, radios cada 60°). */
export const WHEEL_STEPS = 6

/** Fotograma de una rueda de radio `r` tras `px` recorridos. */
export function rollFrame(px: number, r: number): number {
  const k = Math.floor((px / (2 * Math.PI * r)) * 6 * WHEEL_STEPS)
  return ((k % WHEEL_STEPS) + WHEEL_STEPS) % WHEEL_STEPS
}

/** Rueda todoterreno de radio `r`: tacos, flanco, llanta de seis radios y buje. */
export function wheel(r: number, k: number, rim: Ramp = STEEL): HTMLCanvasElement {
  const size = r * 2 + 4
  const p = new Painter(size, size)
  const c = size / 2 - 0.5
  const turn = ((k / WHEEL_STEPS) * Math.PI) / 3
  p.begin()
  p.area(0, 0, size, size, (x, y) => {
    const d = Math.hypot(x - c, y - c)
    const a = (Math.atan2(y - c, x - c) - turn + Math.PI * 4) / Math.PI
    const lug = (a * 6) % 1
    if (d > r + 0.4 || (d > r - 0.9 && lug < 0.34)) return null
    const l = 0.15 - (x - c + y - c) * (0.5 / r)
    if (d > r * 0.66) return tone(RUBBER, l + (d > r * 0.84 && lug < 0.5 ? 0.35 : 0) - (Math.abs(d - r * 0.72) < 0.5 ? 0.5 : 0))
    if (d > r * 0.56) return tone(rim, l + 0.6)
    if (d < r * 0.2) return tone(AMBER, 0.6 + l * 0.5)
    return Math.abs(((a * 3) % 1) - 0.5) < 0.24 && d > r * 0.27 ? tone(DARK_STEEL, -0.7) : tone(rim, l + 0.35)
  })
  p.end({ ink: 0.6, shadow: 0 })
  return p.canvas()
}

/** Asiento de cuero con reposacabezas: `x` es la espalda y `base` la altura de la banqueta. */
/** `low`: banco sin reposacabezas, con el respaldo a media espalda. */
export function seat(p: Painter, x: number, base: number, r: Ramp = HIDE, low = false): void {
  p.begin()
  p.area(x - 4, base - 27, x + 16, base + 5, (px, y) => {
    if (low && y < base - 11) return null
    const u = px - x + (y - base) * 0.16
    if (y < base - 21) return u < 0 || u > 5 ? null : tone(r, 0.6 - u * 0.12)
    if (y < base - 20) return u > 1 && u < 4 ? tone(DARK_STEEL, 0.2) : null
    if (y < base - 4) return u < -1 || u > 5.6 ? null : tone(r, 0.5 - u * 0.09 - ((y - base) % 5 === 0 ? 0.4 : 0))
    return px < x - 1 || px > x + 15 ? null : tone(r, 0.35 - (y - base + 4) * 0.08)
  })
  p.end({ ink: 0.55, shadow: 0.2 })
}

/** Barro salpicado: devuelve su tono, o nada, para un punto de la chapa. `h` = altura sobre los bajos (px). */
export function splash(p: Painter, x: number, y: number, h: number): number | null {
  const n = p.noise(x, y, 5, 3)
  return h < 9 && n > 0.38 + h * 0.05 ? 0.15 + (n - 0.5) * 0.6 : null
}

/** Dos o tres bidones con asa y tapón. */
export function jerrycans(p: Painter, x: number, y: number, n: number, r: Ramp, h = 9): void {
  for (let i = 0; i < n; i++) {
    p.begin()
    p.area(x + i * 8, y, x + i * 8 + 7, y + h, (px, py) => {
      const u = px - x - i * 8
      const v = py - y
      if (v < 2) return u > 0 && u < 6 ? (v === 1 && u > 1 && u < 5 ? null : tone(r, 0.5)) : null
      return tone(r, 0.5 - u * 0.1 - (Math.abs(u - 3) === Math.abs(v - Math.ceil(h / 2)) ? 0.5 : 0))
    })
    p.end({ ink: 0.55, shadow: 0.1 })
  }
}

/** Rollo de lona con correas. */
export function bedroll(p: Painter, x: number, y: number, w: number, h: number, r: Ramp): void {
  p.begin()
  p.area(x, y, x + w, y + h, (px, py) => {
    const u = (px - x) / (w - 1)
    const v = (py - y) / (h - 1)
    if ((u < 0.04 || u > 0.96) && (v < 0.2 || v > 0.8)) return null
    if (Math.abs(u - 0.25) < 0.035 || Math.abs(u - 0.75) < 0.035) return tone(HIDE, 0.4 - v)
    return tone(r, 0.8 - v * 1.3 + (u > 0.94 ? -0.3 : 0))
  })
  p.end({ ink: 0.55, shadow: 0.15 })
}

export const BEAM_W = 190
export const BEAM_H = 66
/** Fila del haz que sale del faro. */
export const BEAM_Y = 26
/** Haz de los faros: abre hacia delante y se deshace en trama. */
export function beamArt(color: string): HTMLCanvasElement {
  const p = new Painter(BEAM_W, BEAM_H)
  const c = rgb(color)
  for (let x = 0; x < BEAM_W; x++) for (let y = 0; y < BEAM_H; y++) {
    const u = x / BEAM_W
    const d = Math.abs(y - BEAM_Y - u * 10) / (4 + u * 26)
    if (d >= 1) continue
    const a = (1 - u) * (1 - d * d) * 0.5
    const q = Math.floor(a * 14 + bayer(x, y)) / 14
    if (q > 0) p.put(x, y, c, q)
  }
  return p.canvas()
}

export const HALO = 46
/** Un faro visto de cara: núcleo claro y resplandor tramado. */
export function haloArt(color: string): HTMLCanvasElement {
  const p = new Painter(HALO, HALO)
  const c = rgb(color)
  for (let y = 0; y < HALO; y++) for (let x = 0; x < HALO; x++) {
    const d = Math.hypot(x - HALO / 2 + 0.5, y - HALO / 2 + 0.5) / (HALO / 2)
    if (d >= 1) continue
    const q = Math.floor((1 - d) * (1 - d) * 0.8 * 14 + bayer(x, y)) / 14
    if (d < 0.14) p.put(x, y, rgb('#fffdf0'))
    else if (q > 0) p.put(x, y, c, q)
  }
  return p.canvas()
}
