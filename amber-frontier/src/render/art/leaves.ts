import { hash } from '../sprites/dino/Raster'
import { clamp, LX, LY, tone, type Painter, type Ramp, type RGB } from './Painter'

/**
 * Hojas y flores sueltas con las que se montan las plantas (solo se hornean). Se pintan dentro de una pieza ya abierta
 * (`begin()`/`end()`), así que muchas comparten contorno y sombra. `l` = luz de la hoja (−1…1); `a` en radianes (−π/2 = arriba).
 */

/** Hoja en abanico (ginkgo): se abre desde el pecíolo, con su muesca en medio. */
export function fan(p: Painter, x: number, y: number, s: number, a: number, r: Ramp, l: number): void {
  for (let j = -Math.ceil(s); j <= s; j++) for (let i = -Math.ceil(s); i <= s; i++) {
    const d = Math.hypot(i, j)
    if (d > s) continue
    let q = Math.atan2(j, i) - a
    q = Math.atan2(Math.sin(q), Math.cos(q))
    if (Math.abs(q) > 0.95 && d > 0.8) continue
    if (Math.abs(q) < 0.16 && d > s * 0.62) continue
    p.put(x + i, y + j, tone(r, l + (d / s - 0.55) * 0.75 - q * 0.3))
  }
}

/** Hoja larga en lengua, con el nervio claro (glossopteris, laurel, protea). */
export function tongue(p: Painter, x: number, y: number, a: number, len: number, w: number, r: Ramp, l: number): void {
  const c = Math.cos(a)
  const s = Math.sin(a)
  for (let i = 0; i <= len; i++) {
    const t = i / len
    const half = Math.max(0, w * 0.5 * Math.sin(Math.min(1, t * 1.05 + 0.12) * Math.PI) ** 0.8)
    const n = Math.max(1, Math.ceil(half * 2))
    for (let k = -n; k <= n; k++) {
      const v = (k / n) * half
      const vein = Math.abs(v) < 0.45 && w > 2
      p.put(x + c * i - s * v, y + s * i + c * v, tone(r, l + (vein ? 0.4 : 0) + (v * (c > 0 ? 1 : -1) > 0 ? -0.28 : 0.12) - t * 0.12))
    }
  }
}

/** Hoja en cinta que sale recta y se dobla por su peso. */
export function strap(p: Painter, x: number, y: number, a: number, len: number, droop: number, w: number, r: Ramp, l = 0): void {
  const dir = Math.cos(a) >= 0 ? 1 : -1
  let px = x
  let py = y
  for (let i = 0; i <= len; i++) {
    const t = i / len
    const q = a + dir * droop * t * t
    px += Math.cos(q)
    py += Math.sin(q)
    const half = (w / 2) * (1 - t * 0.8)
    const n = Math.ceil(half)
    const lit = Math.sin(q) < 0.15 ? 0.3 : -0.2
    for (let k = -n; k <= n; k++) {
      const v = n === 0 ? 0 : (k / n) * half
      p.put(px - Math.sin(q) * v, py + Math.cos(q) * v, tone(r, l + lit - (v > 0.2 ? 0.4 : 0) + (1 - t) * 0.1))
    }
  }
}

/** Hoja redonda de un solo pie (gunnera, loto): disco inclinado de nervios que salen del centro y borde ondulado. */
export function disc(p: Painter, x: number, y: number, rx: number, ry: number, r: Ramp, l: number, o: { ribs?: number; lobes?: number; dish?: number; seed?: number } = {}): void {
  const ribs = o.ribs ?? 8
  const lobes = o.lobes ?? 0
  const seed = o.seed ?? 1
  p.area(x - rx - 1, y - ry - 2, x + rx + 2, y + ry + 2, (px, py) => {
    const dx = (px - x) / rx
    const dy = (py - y) / ry
    const a = Math.atan2(dy, dx)
    const edge = 1 - (lobes ? (0.5 + 0.5 * Math.cos(a * lobes + seed)) * 0.2 : 0) - hash(Math.round(a * 7), seed) * 0.05
    const d = Math.hypot(dx, dy)
    if (d > edge) return null
    const rib = Math.abs(((((a + Math.PI) / (Math.PI * 2)) * ribs) % 1) - 0.5)
    // Cóncava: la luz da en el borde de atrás y se pierde hacia el centro.
    const bowl = o.dish ?? 0.5
    return tone(r, l - dy * bowl + dx * LX * 0.5 + (rib > 0.42 && d > 0.15 ? 0.4 : 0) - (d > edge - 0.12 && dy > 0 ? 0.4 : 0))
  })
}

/** Flor de pétalos vista de lado: copa abierta (loto, magnolia, protea). */
export function cup(p: Painter, x: number, y: number, s: number, r: Ramp, heart: RGB, l = 0.2): void {
  for (const [a, k, dl] of [[-2.75, 0.95, -0.35], [-0.39, 0.95, -0.5], [-2.3, 1.1, 0], [-0.85, 1.1, -0.2], [-1.57, 1.15, 0.35]] as const) tongue(p, x, y, a, s * k, s * 0.62, r, l + dl)
  p.put(x, y - 1, heart)
  if (s > 4) p.put(x - 1, y - 1, heart)
}

/** Flor en estrella vista de frente. */
export function star(p: Painter, x: number, y: number, s: number, r: Ramp, heart: RGB, n = 6): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2
    const lit = Math.cos(a) * LX + Math.sin(a) * LY
    for (let k = 1; k <= s; k++) {
      p.put(x + Math.cos(a) * k, y + Math.sin(a) * k, tone(r, 0.25 + lit * 0.5))
      if (k < s && s > 3) p.put(x + Math.cos(a) * k - Math.sin(a) * 0.7, y + Math.sin(a) * k + Math.cos(a) * 0.7, tone(r, lit * 0.5))
    }
  }
  p.put(x, y, heart)
  if (s > 3) p.put(x + 1, y, heart)
}

/** Fruto o cono redondo con brillo. */
export function bead(p: Painter, x: number, y: number, s: number, r: Ramp): void {
  p.area(x - s, y - s, x + s + 1, y + s + 1, (px, py) => {
    const dx = (px - x) / (s + 0.3)
    const dy = (py - y) / (s + 0.3)
    return dx * dx + dy * dy > 1 ? null : tone(r, clamp(dx * LX + dy * LY, -1, 1) * 1.1 + 0.1)
  })
}
