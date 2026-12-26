import { hash } from '../sprites/dino/Raster'
import { limb } from './nature'
import { LX, tone, type Painter, type Ramp } from './Painter'

/** Lo que vive donde ya no llega el sol (solo se hornea). Todo se apoya en `base`. */

/** Un tubo de red de sílice, curvado, con la boca abierta (o cerrada en cúpula) y el hueco a la vista. `half(t)` va de 0 a 1. */
function vessel(p: Painter, x: number, base: number, w: number, h: number, r: Ramp, bend: number, half: (t: number) => number, dome: boolean, seed: number): void {
  const g = w < 9 ? 3 : w < 15 ? 4 : 5
  p.begin()
  p.area(x - w - Math.abs(bend), base - h - w * 0.5 - 2, x + w + Math.abs(bend) + 1, base + 1, (px, py) => {
    const t = (base - py) / h
    if (t < 0) return null
    const hw = Math.max(1, (w / 2) * half(Math.min(1, t)) * (0.94 + p.noise(px < x ? 3 : 40, py, 6, seed) * 0.12))
    const dx = (px - x - bend * t * t) / hw
    if (Math.abs(dx) > 1) return null
    const e = Math.sqrt(1 - dx * dx)
    // Boca: una elipse clara con el hueco oscuro, o la cúpula que la tapa como un colador.
    const top = 1 + (e * hw * (dome ? 0.75 : 0.26)) / h
    if (t > top) return null
    const lip = 1 - (e * hw * 0.26) / h
    if (!dome && t > lip) return t > top - 1.4 / h || Math.abs(dx) > 0.84 || t < lip + 1.2 / h ? tone(r, 0.95 - dx * 0.3) : tone(r, -1.05)
    const u = Math.round(Math.asin(dx) * hw * 1.1)
    // Las hebras suben en espiral, a un lado y al otro.
    const v = Math.round(base - py + e * 1.6)
    const a = (((u + v) % (g * 2)) + g * 2) % (g * 2)
    const b = (((u - v) % (g * 2)) + g * 2) % (g * 2)
    const l = dx * LX * 1.15 + (t - 0.45) * 0.5
    if (Math.abs(dx) > 0.86) return tone(r, 0.05 + l)
    if (dome && t > 1) return tone(r, (u + Math.round(py)) % 2 ? 0.6 + l : -0.35 + l)
    if (a === 0 || b === 0) return tone(r, 0.62 + l)
    // Reflejo a lo largo, del lado de la luz: es vidrio.
    return tone(r, Math.abs(dx + 0.46) < 0.13 ? 0.35 + l * 0.6 : -0.62 + l * 0.9 + p.noise(px, py, 5, seed + 3) * 0.3)
  })
  p.end({ ink: 0.34, shadow: 0.12 })
}

/** Esponja de cristal: canasta de Venus (tubo curvo con cúpula), trompeta de borde abierto o candelabro de varios dedos. */
export function glassSponge(p: Painter, x: number, base: number, w: number, h: number, r: Ramp, seed: number): void {
  const kind = Math.floor(hash(seed, 7) * 3)
  const bend = (hash(seed, 1) - 0.5) * h * 0.42
  // Raíz de fibras con la que se agarra al limo.
  for (const d of [-2, -1, 0, 1, 2]) p.line(x + d * 0.5, base - h * 0.08, x + d * Math.max(1, w * 0.13), base + 1, 1, r[3], 0.85)
  if (kind === 0) vessel(p, x, base, w * 0.8, h, r, bend, (t) => 0.34 + 0.72 * Math.sin(Math.min(1, 0.12 + t * 0.8) * Math.PI * 0.62), true, seed)
  else if (kind === 1) vessel(p, x, base, w * 1.35, h * 0.86, r, bend * 0.6, (t) => 0.2 + 0.26 * t + 0.56 * Math.pow(t, 3.2), false, seed)
  else {
    const n = w > 13 ? 5 : 3
    for (let k = 0; k < n; k++) {
      // Los de atrás primero: los de fuera son más bajos y se abren.
      const u = ((k * 2) % n) / (n - 1) - 0.5
      const l = h * (1 - Math.abs(u) * 0.75) * (0.84 + hash(seed, k + 11) * 0.2)
      vessel(p, x + u * w * 0.5, base, Math.max(5, w * 0.42), l, r, u * h * 0.55 + bend * 0.25, (t) => 0.5 + 0.5 * t, false, seed + k)
    }
  }
}

/** Mata de gusanos de tubo: tubos blancos anillados con un penacho rojo que asoma. */
export function tubeWorms(p: Painter, x: number, base: number, h: number, tube: Ramp, plume: Ramp, seed: number, n = 7): void {
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5
    const l = h * (0.6 + hash(i, seed) * 0.42) * (1 - Math.abs(u) * 0.5)
    const bx = x + u * h * 0.5
    const tx = bx + u * h * 0.62 + (hash(i, seed + 2) - 0.5) * 3
    const ty = base - l
    limb(p, [[bx, base + 1], [bx + (tx - bx) * 0.3, base - l * 0.55], [tx, ty]], Math.max(2, h * 0.1), Math.max(1.6, h * 0.085), tube, seed + i, { rings: 3, bark: 0.2, end: { ink: 0.45, shadow: 0.15 } })
    p.begin()
    const s = Math.max(2, h * 0.13)
    p.area(tx - s, ty - s * 2, tx + s + 1, ty + 1, (px, py) => {
      const q = (ty - py) / (s * 1.9)
      const d = (px - tx) / (s * (0.5 + Math.sin(Math.min(1, q + 0.15) * 2.6) * 0.5))
      return q < 0 || q > 1 || Math.abs(d) > 1 ? null : tone(plume, 0.35 - d * 0.5 + ((px + py) % 2 ? -0.35 : 0.1))
    })
    p.end({ ink: 0.45, shadow: 0 })
  }
}

/**
 * Esqueleto de un gigante marino que se hundió: el cráneo de hocico largo, las costillas clavadas en el limo y la cola de vértebras.
 * `len` es lo que mide tendido.
 */
export function boneFall(p: Painter, x: number, base: number, len: number, bone: Ramp, seed: number): void {
  const far: Ramp = [bone[0], bone[0], bone[1], bone[1], bone[2], bone[2], bone[3]]
  const x0 = x - len * 0.24
  const rib = len * 0.2
  const th = Math.max(1.6, len * 0.02)
  const arch = (u: number): number => Math.sin(Math.min(1, 0.16 + u * 0.9) * Math.PI * 0.92)
  const N = Math.max(6, Math.round(len / 15))
  const ribs = (r: Ramp, dx: number, k: number): void => {
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1)
      const rx = x0 + u * len * 0.42 + dx
      const hh = rib * arch(u) * k
      if (hh < 3) continue
      limb(p, [[rx - hh * 0.06, base - hh * 0.96], [rx + hh * 0.4, base - hh * 0.72], [rx + hh * 0.36, base - hh * 0.22], [rx + hh * 0.12, base + 1]], th, th * 0.6, r, seed + i, { bark: 0.15, end: { ink: 0.5, shadow: 0.15 } })
    }
  }
  ribs(far, len * 0.05, 0.9)
  // Espinazo: vértebras de la nuca a la cola, que se hunde poco a poco.
  const V = Math.round(len / 5)
  for (let i = 0; i <= V; i++) {
    const u = i / V
    const vx = x0 - len * 0.06 + u * len * 0.8
    const k = u < 0.6 ? arch(u / 0.6) : Math.max(0, 0.36 * (1 - (u - 0.6) / 0.42))
    const s = Math.max(1.4, len * 0.02 * (1 - u * 0.55))
    const vy = base - Math.max(s * 0.4, rib * k)
    p.begin()
    p.area(vx - s - 1, vy - s * 2.4, vx + s + 2, vy + s + 1, (px, py) => {
      const d = Math.hypot((px - vx) / s, (py - vy) / s)
      if (d < 1) return tone(bone, 0.4 - (px - vx) / s * 0.3 - (py - vy) / s * 0.4)
      return Math.abs(px - vx) < 0.8 && py < vy && py > vy - s * 2.2 && u < 0.62 ? tone(bone, 0.2) : null
    })
    p.end({ ink: 0.45, shadow: 0.1 })
  }
  ribs(bone, 0, 1)
  // Cráneo: caja, órbita honda y un hocico largo de dientes, apoyado en el limo.
  const hx = x0 - len * 0.1
  const hl = len * 0.24
  const hh = len * 0.075
  p.begin()
  p.area(hx - hl, base - hh * 1.5, hx + hh, base + 1, (px, py) => {
    const u = (hx - px) / hl
    const v = (base - py) / hh
    if (u < -0.24 || u > 1 || (u > 0.94 && v > 0.42)) return null
    const top = u < 0.26 ? 1.12 * Math.sqrt(Math.max(0, 1 - ((u - 0.1) / 0.36) ** 2)) : Math.max(0.2, 1 - (u - 0.26) * 2.2) * 0.42 + 0.34 - u * 0.2
    if (v > top || v < 0) return null
    if (Math.hypot((u - 0.2) * 4.2, (v - 0.74) * 1.5) < 0.34) return bone[0]
    const mouth = 0.3 - u * 0.1
    if (u > 0.08 && Math.abs(v - mouth) < 0.09) return Math.round(px) % 3 === 0 ? bone[6] : bone[0]
    return tone(bone, 0.45 - u * 0.1 - (top - v) * 0.8 + (p.noise(px, py, 4, seed) - 0.5) * 0.5)
  })
  p.end({ ink: 0.55, shadow: 0.25 })
}
