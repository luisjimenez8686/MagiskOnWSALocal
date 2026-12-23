import { clamp, ramp, rgb, tone, type Painter, type Ramp, type RGB } from '../art/Painter'

/**
 * Maquetas de la carta: cada isla es un relieve en planta (X, Z en unidades de suelo) que se mira en oblicuo.
 * El suelo se proyecta de delante atrás, columna a columna: lo alto tapa lo que tiene detrás y los cortes
 * enseñan su pared. Encima van los árboles, torres y rocas, ordenados por profundidad.
 */
export interface Isle { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number }

/** Escorzo: píxeles de pantalla por unidad de fondo. */
export const TILT = 0.44

/** Sitio del relieve: X (derecha) y Z (hacia quien mira) desde el centro; `e` = distancia a la costa (0 en la orilla). */
export interface Spot { X: number; Z: number; e: number; z: number }

export interface Prop { readonly X: number; readonly Z: number; draw(p: Painter, x: number, y: number): void }

export interface Model {
  readonly seed: number
  /** Recorte de la costa: bahías, canales y lagunas (se resta a `e`). */
  cut?(X: number, Z: number, n: Noise): number
  /** Alto del suelo en píxeles. */
  rise(s: Spot, n: Noise): number
  /** Suelo visto desde arriba; `l` = luz ya calculada. */
  top(s: Spot, l: number, n: Noise): RGB
  /** Pared de un corte a la altura `h`. */
  wall(s: Spot, h: number, l: number, n: Noise): RGB
  props?(isle: Isle, n: Noise): readonly Prop[]
}

export type Noise = (x: number, z: number, size: number, seed: number) => number

export const SAND = ramp('#ecd193', 0.9, '#8a5a4a', '#fffbe6')
export const LEAF = ramp('#5aa03e', 1, '#123a40', '#f4ffa0')
export const DEEP = ramp('#3c7f45', 1, '#0e2c3a', '#d8f090')
export const FERN = ramp('#7cb84a', 1, '#1c4a40', '#ffffb0')
export const BARK = ramp('#7c5236', 1, '#24182c', '#ffdca0')
export const REDW = ramp('#9c4e34', 1, '#2c1428', '#ffc890')
export const STONE = ramp('#8f8a88', 1, '#2c2a48', '#fff6e2')
export const SNOW = ramp('#dfeaf8', 0.8, '#4a68a8', '#ffffff')
export const RIVER = ramp('#48b4dc', 0.9, '#164c86', '#f0ffff')
export const WHITE = rgb('#ffffff')

/** Contorno de la costa: elipse con cabos y ensenadas. Positivo dentro; 0 en la orilla. */
export function shore(s: Isle, seed: number, x: number, y: number): number {
  const u = (x - s.cx) / s.rx
  const v = (y - s.cy) / s.ry
  const a = Math.atan2(v, u)
  const wob = 0.87 + 0.055 * Math.sin(a * 3 + seed * 1.7) + 0.05 * Math.sin(a * 5 + seed) + 0.03 * Math.sin(a * 9 + seed * 2.3)
  return wob - Math.hypot(u, v)
}

export function smooth(a: number, b: number, v: number): number {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Loma redonda de radio `r` y alto `h`. */
export const hill = (s: Spot, X: number, Z: number, r: number, h: number): number => h * smooth(1, 0, Math.hypot(s.X - X, s.Z - Z) / r)

/** Pico: cono con aristas que bajan desde la cumbre. */
export function peak(s: Spot, X: number, Z: number, r: number, h: number, ribs: number, seed: number): number {
  const d = Math.hypot(s.X - X, s.Z - Z) / r
  if (d >= 1) return 0
  const a = Math.atan2(s.Z - Z, s.X - X)
  const rib = Math.abs(Math.sin(a * ribs * 0.5 + seed + d * 1.6))
  return h * Math.pow(1 - d, 1.15) * (0.8 + 0.2 * rib * smooth(0, 0.35, d)) + (d < 0.98 ? 0 : 0)
}

const WX = 128
const WZ = 128

/** Pinta el relieve de una isla y sus piezas en el lienzo de la carta. */
export function paintIsle(p: Painter, s: Isle, m: Model): void {
  const n: Noise = (x, z, size, seed) => p.fbm(x + 400, z + 400, size, m.seed * 31 + seed)
  const w = s.rx + 6
  const d = Math.ceil((s.ry + 3) / TILT)
  const map = new Float32Array(WX * WZ).fill(-1)
  const spot: Spot = { X: 0, Z: 0, e: 0, z: 0 }
  const at = (X: number, Z: number): number => map[(clamp(Math.round(Z) + 64, 0, WZ - 1)) * WX + clamp(Math.round(X) + 64, 0, WX - 1)] ?? -1
  const edge = (X: number, Z: number): number => shore(s, m.seed, s.cx + X, s.cy + Z * TILT) - (m.cut?.(X, Z, n) ?? 0)
  for (let Z = -d; Z <= d; Z++) for (let X = -w; X <= w; X++) {
    const e = edge(X, Z)
    if (e <= 0) continue
    spot.X = X
    spot.Z = Z
    spot.e = e
    map[(Z + 64) * WX + X + 64] = Math.max(1, m.rise(spot, n))
  }
  for (let X = -w; X <= w; X++) {
    let low = 1e9
    let gap = true
    for (let row = Math.ceil(d * TILT); row >= -d * TILT; row--) {
      const Z = row / TILT
      const e = edge(X, Z)
      if (e <= 0) {
        gap = true
        continue
      }
      const z = at(X, Z)
      if (z < 0) continue
      const top = Math.round(s.cy + row - z)
      if (top >= low) continue
      spot.X = X
      spot.Z = Z
      spot.e = e
      spot.z = z
      // Luz de arriba a la izquierda: brilla lo que sube hacia la derecha; lo alto a la izquierda da sombra.
      const gx = (at(X + 1, Z) - at(X - 1, Z)) / 2
      const gz = (at(X, Z + 2) - at(X, Z - 2)) / 4
      let l = 0.12 + clamp(gx, -1.4, 1.4) * 0.62 + clamp(gz, -1.2, 1.2) * 0.3
      for (let k = 2; k < 18; k += 2) if (at(X - k, Z - k * 0.5) > z + k * 0.85 + 1) {
        l -= 0.42
        break
      }
      const bottom = Math.min(low - 1, s.cy + Math.ceil(d * TILT))
      const ground = Math.round(s.cy + row)
      // Tras un brazo de agua, la pared acaba en la orilla; en una ladera suave no hay pared, sigue el suelo.
      const end = gap ? Math.min(ground, bottom) : bottom
      gap = false
      const soft = end - top < 4 && z > 2.5
      p.put(s.cx + X, top, m.top(spot, l, n))
      for (let y = top + 1; y <= end; y++) p.put(s.cx + X, y, soft ? m.top(spot, l - 0.06, n) : m.wall(spot, z - (y - top), 0.02 + clamp(gx, -1, 1) * 0.45 - (y - top) * 0.02, n))
      low = top
    }
  }
  const props = [...(m.props?.(s, n) ?? [])].sort((a, b) => a.Z - b.Z)
  for (const q of props) {
    if (edge(q.X, q.Z) <= 0.02) continue
    q.draw(p, Math.round(s.cx + q.X), Math.round(s.cy + q.Z * TILT - Math.max(0, at(q.X, q.Z))))
  }
}

// ------------------------------------------------------------------ piezas en miniatura

/** Copa redonda sobre un tronco corto. */
export function tree(p: Painter, x: number, y: number, r: number, c: Ramp, seed: number, trunk = 2): void {
  p.begin()
  p.rect(x, y - trunk, 1, trunk + 1, tone(BARK, -0.2))
  const cy = y - trunk - r * 0.7
  p.area(x - r - 1, cy - r, x + r + 2, cy + r + 1, (px, py) => {
    const dx = (px - x) / (r + 0.3)
    const dy = (py - cy) / (r * 0.86 + 0.3)
    if (dx * dx + dy * dy > 1) return null
    return tone(c, -dx * 0.42 - dy * 0.55 + 0.05 + (p.noise(px, py, 2, seed) - 0.5) * 0.7)
  })
  p.end({ ink: 0.55, shadow: 0.3 })
}

export function pine(p: Painter, x: number, y: number, h: number, c: Ramp, snow: boolean): void {
  p.begin()
  p.rect(x, y - 1, 1, 2, tone(BARK, -0.4))
  for (let i = 0; i < h; i++) {
    const half = Math.round(((i % 3) / 3 + i / h) * h * 0.17)
    for (let k = -half; k <= half; k++) {
      const l = 0.25 - (k / (half + 1)) * 0.6 - (i % 3 === 2 ? 0.25 : 0)
      p.put(x + k, y - 1 - h + i, snow && (i % 3 === 0 || (k < 0 && i % 3 === 1)) ? tone(SNOW, l + 0.15) : tone(c, l))
    }
  }
  p.end({ ink: 0.55, shadow: 0.3 })
}

const FAN = [[-4, 1], [-3, -1], [-1, -2], [1, -2], [3, -1], [4, 1]] as const
export function palm(p: Painter, x: number, y: number, h: number, c: Ramp, lean = 1): void {
  p.begin()
  for (let i = 0; i <= h; i++) p.put(x + Math.round(Math.pow(i / h, 2) * lean * 2), y - i, tone(BARK, 0.3 - (i % 2) * 0.4))
  const tx = x + lean * 2
  for (const [i, [dx, dy]] of FAN.entries()) p.line(tx, y - h, tx + dx, y - h + dy + (Math.abs(dx) > 2 ? 1 : 0), 1, tone(c, 0.5 - i * 0.14))
  p.put(tx, y - h, tone(c, 0.7))
  p.end({ ink: 0.55, shadow: 0.25 })
}

/** Secuoya: fuste rojo y copa en pisos. */
export function redwood(p: Painter, x: number, y: number, h: number, c: Ramp, seed: number): void {
  p.begin()
  for (let i = 0; i < h; i++) for (let k = 0; k < 2; k++) p.put(x + k, y - i, tone(REDW, (k ? -0.45 : 0.35) - (i % 4 === 0 ? 0.25 : 0)))
  p.put(x - 1, y, tone(REDW, 0.2))
  p.put(x + 2, y, tone(REDW, -0.5))
  p.end({ ink: 0.55, shadow: 0.3 })
  for (let k = 0; k < 4; k++) {
    const r = 3.4 - k * 0.62
    const cy = y - h * 0.42 - k * h * 0.19
    const cx = x + 0.5 + (k % 2 ? 0.8 : -0.8)
    p.begin()
    p.area(cx - r - 1, cy - r, cx + r + 2, cy + r, (px, py) => {
      const dx = (px - cx) / r
      const dy = (py - cy) / (r * 0.62)
      return dx * dx + dy * dy > 1 ? null : tone(c, -dx * 0.4 - dy * 0.5 + 0.1 + (p.noise(px, py, 2, seed + k) - 0.5) * 0.6)
    })
    p.end({ ink: 0.5, shadow: 0.25 })
  }
}

/** Montón cónico: sal, termitero, cono volcánico, chimenea. */
export function cone(p: Painter, x: number, y: number, r: number, h: number, c: Ramp, seed = 0): void {
  p.begin()
  p.area(x - r, y - h, x + r + 1, y + 1, (px, py) => {
    const t = (y + 0.5 - py) / h
    const half = r * (1 - t) + 0.5
    const dx = px - x
    return Math.abs(dx) > half ? null : tone(c, 0.25 - (dx / (half + 0.4)) * 0.7 + (p.noise(px, py, 2, seed) - 0.5) * 0.4)
  })
  p.end({ ink: 0.5, shadow: 0.3 })
}

/** Casita con tejado a un agua vista de frente. */
export function hut(p: Painter, x: number, y: number, w: number, h: number, wall: Ramp, roof: Ramp, stilts = 0): void {
  p.begin()
  if (stilts > 0) for (const dx of [0, w - 1]) p.rect(x + dx, y - stilts, 1, stilts, tone(BARK, -0.3))
  p.area(x, y - stilts - h, x + w, y - stilts, (px) => tone(wall, px < x + w * 0.6 ? 0.35 : -0.2))
  p.rect(x + Math.floor(w / 2), y - stilts - 3, 1, 3, tone(BARK, -0.7))
  p.area(x - 1, y - stilts - h - 3, x + w + 1, y - stilts - h, (px, py) => (Math.abs(px - x - (w - 1) / 2) > (w / 2 + 0.6) * ((py - (y - stilts - h - 4)) / 3) ? null : tone(roof, px < x + w / 2 ? 0.4 : -0.25)))
  p.end({ ink: 0.6, shadow: 0.3 })
}

/** Puntos repartidos sin amontonarse, deterministas. */
export function scatter(n: Noise, count: number, R: number, seed: number): readonly (readonly [number, number, number])[] {
  const out: (readonly [number, number, number])[] = []
  const rnd = (k: number): number => {
    const v = Math.sin((k + 1) * 127.1 + seed * 311.7) * 43758.5453
    return v - Math.floor(v)
  }
  for (let i = 0, tries = 0; out.length < count && tries < count * 14; tries++) {
    const a = rnd(tries * 3) * Math.PI * 2
    const r = Math.sqrt(rnd(tries * 3 + 1)) * R
    const X = Math.cos(a) * r
    const Z = Math.sin(a) * r * 0.86
    if (out.some(([x, z]) => Math.hypot(x - X, z - Z) < R * 0.62 / Math.sqrt(count) * 1.7)) continue
    out.push([X, Z, rnd(tries * 3 + 2 + i)])
    i++
  }
  void n
  return out
}
