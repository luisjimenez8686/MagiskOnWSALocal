import { hash } from '../sprites/dino/Raster'
import { bead, strap } from './leaves'
import { limb } from './nature'
import { LX, LY, tone, type Painter, type Ramp } from './Painter'

/**
 * Lo que crece en un arrecife de la era de los reptiles marinos (solo se hornea): lirios de mar, rudistas, corales de mesa,
 * esponjas, plumas de mar y algas. Todo se apoya en `base`.
 */
const UP = -Math.PI / 2
const shade = (r: Ramp): Ramp => [r[0], r[0], r[1], r[1], r[2], r[2], r[3]]

/** Lirio de mar (crinoideo): tallo de anillos y una corona de brazos plumosos. */
export function seaLily(p: Painter, x: number, base: number, h: number, arm: Ramp, stalk: Ramp, seed: number): void {
  const lean = (hash(seed, 1) - 0.4) * h * 0.24
  const tx = x + lean
  const ty = base - h * 0.62
  p.begin()
  const n = Math.round(h * 0.62)
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const cx = x + lean * t * t
    p.put(cx, base - i, tone(stalk, i % 3 === 0 ? -0.6 : 0.4))
    p.put(cx + 1, base - i, tone(stalk, i % 3 === 0 ? -0.8 : -0.1))
    if (i > n * 0.25 && i % 7 === 0) for (const s of [-1, 1]) p.line(cx, base - i, cx + s * 3, base - i - 1, 1, stalk[3])
  }
  for (const s of [-1, 1]) p.line(x, base - 1, x + s * 3, base + 1, 1, stalk[2])
  p.end({ ink: 0.45, shadow: 0.15 })
  const arms = 11
  for (let i = 0; i < arms; i++) {
    // Primero los brazos de atrás, en sombra; los de delante, sueltos y con su contorno.
    const j = i < 5 ? i * 2 + 1 : (i - 5) * 2
    const u = (j + 0.5) / arms - 0.5
    const l = h * (0.42 + hash(j, seed) * 0.08) * (i < 5 ? 1.08 : 0.94)
    const r = i < 5 ? shade(arm) : arm
    let px = tx
    let py = ty
    p.begin()
    for (let k = 0; k < l; k++) {
      const t = k / l
      // Se abren y las puntas vuelven a cerrarse.
      const a = UP + u * 2.7 + u * 1.3 * Math.sin(t * 2.6) - u * t * 2.4
      px += Math.cos(a)
      py += Math.sin(a)
      p.put(px, py, tone(r, 0.6 - u * 0.8))
      const q = Math.round(1.9 * Math.sin(t * 2.7 + 0.35))
      for (let d = 1; d <= q; d++) for (const s of [-1, 1]) p.put(px - Math.sin(a) * s * d, py + Math.cos(a) * s * d, tone(r, (k % 2 ? 0.1 : -0.5) - s * 0.2 - u * 0.4))
    }
    p.end({ ink: 0.44, shadow: 0.16 })
  }
  p.begin()
  bead(p, tx, ty, Math.max(1.6, h * 0.05), stalk)
  p.end({ ink: 0.5, shadow: 0.1 })
}

/** Coral de mesa: pie corto y platos anchos, uno sobre otro, con el borde claro. */
export function tableCoral(p: Painter, x: number, base: number, w: number, h: number, r: Ramp, tip: Ramp, seed: number): void {
  const n = h > 24 ? 3 : 2
  limb(p, [[x, base], [x + 1, base - h * 0.9]], w * 0.13, w * 0.09, r, seed, { bark: 0.8 })
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / n
    const cx = x + (hash(i, seed) - 0.5) * w * 0.3
    const cy = base - h * (0.2 + t * 0.78)
    const rx = w * (0.5 - (n > 1 ? Math.abs(t - 0.66) * 0.35 : 0)) * (0.85 + hash(i, seed + 1) * 0.2)
    p.begin()
    p.area(cx - rx - 2, cy - 4, cx + rx + 3, cy + 7, (px, py) => {
      const dx = (px - cx) / (rx * (0.95 + hash(Math.round(px / 2), seed + i) * 0.07))
      if (Math.abs(dx) > 1) return null
      const top = cy - 1.5 * (1 - dx * dx) + (hash(px, i, seed) > 0.6 ? -1 : 0)
      const bot = cy + 1 + (1 - Math.abs(dx)) ** 0.7 * 5
      if (py < top || py > bot) return null
      if (py <= top + 1) return tone(Math.abs(dx) > 0.86 || (px + i) % 3 === 0 ? tip : r, 0.55 - dx * 0.3)
      return tone(r, 0.1 - ((py - top) / (bot - top)) * 1.1 - dx * 0.25 + ((px % 3) + 3) % 3 * 0.12)
    })
    p.end({ ink: 0.55, shadow: 0.3 })
  }
}

/** Rudistas: bivalvos con forma de cuerno, apiñados de pie, que hicieron los arrecifes del Cretácico. */
export function rudists(p: Painter, x: number, base: number, h: number, r: Ramp, lid: Ramp, seed: number, n = 5): void {
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => hash(a, seed + 9) - hash(b, seed + 9))
  for (const i of order) {
    const u = (i + 0.5) / n - 0.5
    const l = h * (0.62 + hash(i, seed) * 0.42)
    const top = Math.max(2.4, h * (0.13 + hash(i, seed + 1) * 0.05))
    const tilt = u * 0.75
    p.begin()
    for (let k = 0; k < l; k++) {
      const t = k / l
      const half = 1 + (top - 1) * t ** 0.75
      const cx = x + u * h * 0.95 + tilt * k
      for (let q = -Math.ceil(half); q <= half; q++) p.put(cx + q, base - k, tone(r, (q / (half + 0.3)) * LX * 1.3 + 0.18 - (k % 4 === 0 ? 0.55 : 0) + ((((Math.round(cx) + q) % 2) + 2) % 2) * 0.12))
    }
    const cx = x + u * h * 0.95 + tilt * l
    // La tapa, entreabierta, con el manto asomando.
    for (let q = -Math.ceil(top) - 1; q <= top + 1; q++) {
      p.put(cx + q, base - l, tone(lid, 0.4))
      p.put(cx + q, base - l - 1, lid[1])
      if (Math.abs(q) <= top) p.put(cx + q, base - l - 2, tone(r, 0.3 - (q / top) * 0.4))
      if (Math.abs(q) <= top - 1) p.put(cx + q, base - l - 3, tone(r, 0.5 - (q / top) * 0.4))
    }
    p.end({ ink: 0.55, shadow: 0.3 })
  }
}

/** Esponja de barril: una vasija de costillas con la boca oscura. */
export function barrelSponge(p: Painter, x: number, base: number, w: number, h: number, r: Ramp, seed: number): void {
  p.begin()
  p.area(x - w, base - h - 2, x + w + 1, base + 1, (px, py) => {
    const t = (base - py) / h
    const half = (w / 2) * (0.62 + Math.sin(Math.min(1, Math.max(0, t)) * 2.3) * 0.42)
    const dx = (px - x) / half
    if (Math.abs(dx) > 1) return null
    const lip = base - h + Math.sqrt(Math.max(0, 1 - dx * dx)) * -2
    if (py < lip) return null
    if (py < base - h + 2 && Math.abs(dx) < 0.72) return r[0]
    const rib = Math.sin(Math.asin(Math.max(-1, Math.min(1, dx))) * 9 + seed)
    return tone(r, dx * LX * 1.1 + 0.1 + (rib > 0.35 ? 0.35 : rib < -0.45 ? -0.5 : 0) + (t - 0.5) * 0.3 + (hash(px, py, seed) - 0.5) * 0.25)
  })
  p.end({ ink: 0.55, shadow: 0.3 })
}

/** Pluma de mar: un cálamo con barbas a los lados, como una pluma clavada en la arena. */
export function seaPen(p: Painter, x: number, base: number, h: number, r: Ramp, tip: Ramp, seed: number): void {
  const s0 = hash(seed, 1) > 0.5 ? 1 : -1
  p.begin()
  for (let k = 0; k < h; k++) {
    const t = k / h
    const cx = x + s0 * Math.sin(t * 1.5) * h * 0.12
    p.put(cx, base - k, tone(r, 0.4))
    p.put(cx + 1, base - k, tone(r, -0.3))
    if (t > 0.24 && k % 2 === 0) for (const s of [-1, 1]) {
      const l = h * 0.27 * Math.sin((t - 0.2) * 3.6)
      for (let q = 1; q < l; q++) p.put(cx + s * q, base - k - q * 0.75, tone(q > l - 2 ? tip : r, 0.3 - s * 0.35 - (q / l) * 0.2))
    }
  }
  p.end({ ink: 0.42, shadow: 0.18 })
}

/** Alga de cintas rojas o verdes: abanico de láminas partidas que se abren desde la piedra. */
export function weed(p: Painter, x: number, base: number, h: number, r: Ramp, seed: number, n = 8): void {
  for (const back of [true, false]) {
    p.begin()
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5
      const a = UP + u * 1.9 + (hash(i, seed) - 0.5) * 0.3
      const l = h * (0.7 + hash(i, seed + 1, back ? 1 : 0) * 0.4)
      const rr = back ? shade(r) : r
      strap(p, x + u * 4, base, a, l * 0.6, 0.35, 2.4, rr, -u * 0.5)
      const fx = x + u * 4 + Math.cos(a) * l * 0.55
      const fy = base + Math.sin(a) * l * 0.55
      for (const s of [-1, 1]) strap(p, fx, fy, a + s * 0.4, l * 0.45, 0.5, 2.2, rr, 0.15 - u * 0.5 - s * 0.15)
    }
    p.end({ ink: 0.4, shadow: back ? 0 : 0.18 })
  }
}

/** Uvas de mar: racimos de cuentas sobre un tallo rastrero. */
export function seaGrapes(p: Painter, x: number, base: number, w: number, r: Ramp, seed: number): void {
  const n = Math.max(4, Math.round(w / 6))
  p.line(x - w / 2, base, x + w / 2, base, 1, r[1])
  for (let i = 0; i < n; i++) {
    const cx = x + ((i + 0.5) / n - 0.5) * w
    const l = 6 + hash(i, seed) * 7
    p.begin()
    for (let k = 0; k < l; k += 2) for (const s of [-1, 1]) bead(p, cx + s * (1.4 + hash(k, i, seed) * 0.8), base - 1 - k - (s > 0 ? 1 : 0), 1.1, r)
    bead(p, cx, base - l - 1, 1.1, r)
    p.end({ ink: 0.42, shadow: 0.18 })
  }
}

/** Gorgonia de látigos: varillas curvas que salen de un mismo pie, con pólipos claros. */
export function whips(p: Painter, x: number, base: number, h: number, r: Ramp, tip: Ramp, seed: number, n = 7): void {
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5
    const l = h * (0.7 + hash(i, seed) * 0.35) * (1 - Math.abs(u) * 0.35)
    p.begin()
    let px = x + u * 4
    let py = base
    for (let k = 0; k < l; k++) {
      const a = UP + u * 2.4 * Math.exp(-k / (l * 0.45)) + Math.sin(k * 0.14 + i) * 0.12
      px += Math.cos(a)
      py += Math.sin(a)
      p.put(px, py, tone(r, 0.3 - u * 0.6))
      p.put(px + 1, py, tone(r, -0.35))
      if (k % 4 === 1) p.put(px + (k % 8 === 1 ? -1 : 2), py, tip[5])
    }
    p.end({ ink: 0.42, shadow: 0.15 })
  }
}

/** Coral de columnas: torres redondeadas y aterciopeladas. */
export function pillarCoral(p: Painter, x: number, base: number, h: number, r: Ramp, seed: number, n = 5): void {
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => hash(a, seed + 5) - hash(b, seed + 5))
  for (const i of order) {
    const u = (i + 0.5) / n - 0.5
    const l = h * (0.5 + hash(i, seed) * 0.5)
    const half = Math.max(2.4, h * 0.075)
    const cx = x + u * h * 0.72
    p.begin()
    p.area(cx - half - 1, base - l, cx + half + 2, base + 1, (px, py) => {
      const dy = base - l + half - py
      const dx = (px - cx) / half
      if (Math.abs(dx) > 1 || (dy > 0 && dx * dx + (dy / half) ** 2 > 1)) return null
      return tone(r, dx * LX * 1.2 + (dy > 0 ? (-dy / half) * LY * 0.4 : 0.05) + (hash(px, py, seed) - 0.5) * 0.7)
    })
    p.end({ ink: 0.52, shadow: 0.28 })
  }
}

/** Sargazo a la deriva: maraña dorada de vejigas de aire. `y` es su centro. */
export function sargassum(p: Painter, x: number, y: number, w: number, r: Ramp, seed: number): void {
  p.begin()
  for (let i = 0; i < w * 0.9; i++) {
    const u = hash(i, seed) - 0.5
    strap(p, x + u * w * 0.8, y + (hash(i, seed + 1) - 0.5) * w * 0.14, (hash(i, seed + 2) > 0.5 ? 0 : Math.PI) + (hash(i, seed + 3) - 0.5) * 1.8, 5 + hash(i, seed + 4) * 6, 0.8, 1.8, i % 3 ? r : shade(r), hash(i, seed + 5) - 0.4)
  }
  for (let i = 0; i < w * 0.35; i++) bead(p, x + (hash(i, seed + 6) - 0.5) * w * 0.85, y + (hash(i, seed + 7) - 0.4) * w * 0.2, 1.2, r)
  p.end({ ink: 0.35, shadow: 0.1 })
}
