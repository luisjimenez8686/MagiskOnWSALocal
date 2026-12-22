import { hash } from '../sprites/dino/Raster'
import { bayer, clamp, LX, LY, LZ, tone, type EndO, type Painter, type Ramp } from './Painter'
import { clump, crown, limb } from './nature'

/** Árboles y plantas completos, pintados con las piezas de `nature` (solo se hornean). `h` es el alto total. */

/** Árbol de copa ancha: tronco con raíces, ramas y racimos de hojas en tres profundidades. */
export function broadleaf(p: Painter, x: number, base: number, h: number, w: number, leaf: Ramp, bark: Ramp, seed: number, o: { dots?: Ramp; dotAmount?: number; bare?: number } = {}): void {
  const lean = (hash(seed, 1) - 0.5) * h * 0.12
  const fork = base - h * 0.48
  const tw = Math.max(3, h * 0.085)
  const top = { leaf: 4, ragged: 0.45, ...(o.dots ? { dots: o.dots, dotAmount: o.dotAmount ?? 0.1 } : {}) }
  const spots: [number, number, number][] = []
  const n = 7
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (1.02 + (i / (n - 1)) * 0.96)
    spots.push([x + lean + Math.cos(a) * w * 0.34, base - h * 0.66 + Math.sin(a) * h * 0.2, 0.21 + hash(i, seed) * 0.05])
  }
  // Fondo de la copa: racimos en sombra.
  const dark: Ramp = [leaf[0], leaf[0], leaf[1], leaf[1], leaf[2], leaf[2], leaf[3]]
  for (const [sx, sy, s] of spots) clump(p, sx, sy + h * 0.08, w * (s + 0.03), h * 0.13, dark, seed + 5, { leaf: 4, ragged: 0.4 })
  for (const s of [-1, 1] as const) limb(p, [[x, base], [x + s * tw * 0.7, base + 1]], tw * 0.7, 2, bark, seed + 3)
  limb(p, [[x, base], [x + lean * 0.3, base - h * 0.25], [x + lean * 0.7, fork], [x + lean, base - h * 0.62]], tw * 1.15, tw * 0.7, bark, seed)
  limb(p, [[x + lean * 0.7, fork + 3], [x + lean - w * 0.2, base - h * 0.64]], tw * 0.55, 2, bark, seed + 1)
  limb(p, [[x + lean * 0.7, fork], [x + lean + w * 0.22, base - h * 0.66]], tw * 0.55, 2, bark, seed + 2)
  for (let i = 0; i < spots.length; i++) {
    const q = spots[i]
    if (q && hash(i, seed + 9) >= (o.bare ?? 0)) clump(p, q[0], q[1], w * q[2], h * 0.13, leaf, seed + i * 3, top)
  }
  clump(p, x + lean - w * 0.05, base - h * 0.84, w * 0.27, h * 0.15, leaf, seed + 31, top)
  clump(p, x + lean + w * 0.08, base - h * 0.7, w * 0.23, h * 0.12, leaf, seed + 37, top)
}

/** Helecho arborescente: tronco fino de anillos fibrosos y corona de frondas. */
export function treeFern(p: Painter, x: number, base: number, h: number, leaf: Ramp, bark: Ramp, seed: number): void {
  const lean = (hash(seed, 2) - 0.5) * h * 0.22
  const len = Math.max(12, h * 0.42)
  limb(p, [[x, base], [x + lean * 0.35, base - h * 0.35], [x + lean, base - h * 0.78]], Math.max(4, h * 0.1), Math.max(3, h * 0.06), bark, seed, { rings: 4, bark: 0.8 })
  crown(p, x + lean, base - h * 0.78, len, 11, leaf, seed, { droop: 1.5 })
}

/** Cícada: tronco bajo de escamas y corona rígida. */
export function cycad(p: Painter, x: number, base: number, h: number, leaf: Ramp, bark: Ramp, seed: number): void {
  const th = h * 0.42
  p.begin()
  p.area(x - h * 0.2, base - th, x + h * 0.2, base, (px, py) => {
    const t = (base - py) / th
    const hw = h * 0.15 * (0.75 + Math.sin(Math.min(1, t) * Math.PI) * 0.35)
    const dx = (px - x) / hw
    if (Math.abs(dx) > 1) return null
    const u = Math.floor((px + py) / 3)
    const v = Math.floor((px - py) / 3)
    const edge = (((px + py) % 3) + 3) % 3 === 0 || (((px - py) % 3) + 3) % 3 === 0
    return tone(bark, dx * LX * 1.1 + 0.15 + (hash(u, v, seed) - 0.5) * 0.4 - (edge ? 0.55 : 0))
  })
  p.end()
  crown(p, x, base - th, h * 0.62, 9, leaf, seed, { droop: 0.75, spread: 1.05, leaf: h * 0.13 })
}

/** Helecho o mata de frondas a ras de suelo. */
export function fernBush(p: Painter, x: number, base: number, s: number, leaf: Ramp, seed: number): void {
  crown(p, x, base, s, 7, leaf, seed, { droop: 1.1, spread: 0.95, leaf: s * 0.26 })
}

/** Tronco recto y colosal (secuoya, ciprés): corteza en cordones verticales, contrafuertes y musgo. */
export function trunk(p: Painter, x: number, top: number, base: number, w: number, bark: Ramp, seed: number, o: { moss?: Ramp; flare?: number; end?: EndO } = {}): void {
  const flare = o.flare ?? 0.8
  p.begin()
  p.area(x - w * 1.4, top, x + w * 1.4, base, (px, py) => {
    const d = (base - py) / Math.max(1, w)
    const hw = (w / 2) * (1 + flare * Math.exp(-d * 1.5)) * (0.97 + p.noise(px + 40, py, 26, seed) * 0.08)
    const dx = (px - x) / hw
    if (Math.abs(dx) > 1) return null
    const z = Math.sqrt(1 - dx * dx)
    // Cordones: el ruido se estira a lo alto y se aprieta hacia los bordes.
    const u = Math.asin(clamp(dx, -1, 1)) * (w / 2)
    const cord = p.noise(u * 1.5 + 200 + p.noise(px, py, 20, seed + 2) * 3, py * 0.09, 4, seed)
    let l = dx * LX * 1.15 + z * LZ * 0.8 - 0.36 + (cord - 0.5) * 1.35
    if (cord < 0.25) l -= 0.25
    if (o.moss && dx < 0.35 && p.fbm(px, py * 0.6, 12, seed + 6) > 0.6 - Math.exp(-d) * 0.25) return tone(o.moss, l * 0.7 + (hash(px, py, seed) - 0.5) * 0.4 + 0.1)
    return tone(bark, l)
  })
  p.end(o.end)
}

/** Manglar o ciprés de pantano: raíces en zanco, tronco retorcido, copa baja y musgo colgante. */
export function mangrove(p: Painter, x: number, base: number, h: number, w: number, leaf: Ramp, bark: Ramp, hang: Ramp, seed: number): void {
  const knee = base - h * 0.3
  for (let i = 0; i < 6; i++) {
    const s = (i - 2.5) / 2.5
    const x1 = x + s * h * 0.27
    limb(p, [[x + s * 2, knee - 2], [x + s * h * 0.17, knee + h * 0.07], [x1, base - h * 0.06], [x1 + s * 2, base + 1]], 3, 2, bark, seed + i, { bark: 0.4 })
  }
  const lean = (hash(seed, 4) - 0.5) * h * 0.2
  limb(p, [[x, knee], [x + lean * 0.8, base - h * 0.48], [x + lean * 0.2, base - h * 0.64], [x + lean, base - h * 0.76]], Math.max(4, h * 0.1), 3, bark, seed)
  limb(p, [[x + lean * 0.6, base - h * 0.52], [x - w * 0.28, base - h * 0.68]], 3, 2, bark, seed + 8)
  limb(p, [[x + lean * 0.3, base - h * 0.6], [x + w * 0.3, base - h * 0.7]], 3, 2, bark, seed + 9)
  const tops: [number, number, number][] = [[-0.33, 0.7, 0.24], [0.34, 0.72, 0.25], [-0.1, 0.8, 0.27], [0.14, 0.86, 0.24]]
  // Barba de musgo bajo la copa.
  p.begin()
  for (let i = 0; i < Math.round(w * 0.55); i++) {
    const t = (i + 0.5) / Math.round(w * 0.55)
    const sx = x + lean * 0.6 + (t - 0.5) * w * 0.96
    const len = h * (0.08 + hash(i, seed + 12) * 0.2)
    const y0 = base - h * (0.66 + Math.sin(t * Math.PI) * 0.03)
    for (let k = 0; k < len; k++) p.put(sx + Math.sin(k * 0.3 + i) * 0.6, y0 + k, tone(hang, 0.35 - (k / len) * 0.9 + (hash(i, k, seed) - 0.5) * 0.5))
  }
  p.end({ ink: 0, shadow: 0 })
  for (const [dx, hy, rr] of tops) clump(p, x + lean * 0.6 + dx * w, base - h * hy, w * rr, h * 0.12, leaf, seed + Math.round(dx * 50), { leaf: 3, ragged: 0.55, flat: true })
}

/** Árbol seco o quemado: tronco quebrado con ramas en horquilla. */
export function snag(p: Painter, x: number, base: number, h: number, bark: Ramp, seed: number, n = 5): void {
  const lean = (hash(seed, 6) - 0.5) * h * 0.25
  p.begin()
  limb(p, [[x, base], [x + lean * 0.3, base - h * 0.4], [x + lean, base - h]], Math.max(3, h * 0.1), 1.4, bark, seed, { bare: true })
  for (let i = 0; i < n; i++) {
    const t = 0.35 + (i / n) * 0.55
    const s = i % 2 ? 1 : -1
    const l = h * (0.3 - t * 0.16) * (0.8 + hash(i, seed) * 0.5)
    const sx = x + lean * t * t
    const sy = base - h * t
    limb(p, [[sx, sy], [sx + s * l * 0.6, sy - l * 0.45], [sx + s * l * 0.8, sy - l]], 2.4, 1, bark, seed + i, { bare: true })
    limb(p, [[sx + s * l * 0.5, sy - l * 0.38], [sx + s * l * 1.15, sy - l * 0.5]], 1.4, 1, bark, seed + i + 20, { bare: true })
  }
  p.end()
}

/** Lepidodendro: fuste con rombos de cicatrices foliares y corona bifurcada de penachos. */
export function scaleTree(p: Painter, x: number, base: number, h: number, leaf: Ramp, bark: Ramp, seed: number): void {
  const w = Math.max(5, h * 0.11)
  const fork = base - h * 0.7
  p.begin()
  p.area(x - w, fork, x + w, base, (px, py) => {
    const t = (base - py) / (base - fork)
    const hw = (w / 2) * (1.15 - t * 0.35 + Math.exp(-t * 14) * 0.6)
    const dx = (px - x) / hw
    if (Math.abs(dx) > 1) return null
    const a = (((px + py) % 4) + 4) % 4
    const b = (((px - py) % 4) + 4) % 4
    return tone(bark, dx * LX * 1.2 + 0.22 - (a === 0 || b === 0 ? 0.6 : 0) + (a === 2 && b === 2 ? 0.35 : 0))
  })
  p.end()
  const tip = (sx: number, sy: number, a: number, len: number, d: number): void => {
    const ex = sx + Math.cos(a) * len
    const ey = sy + Math.sin(a) * len
    limb(p, [[sx, sy], [ex, ey]], Math.max(2, w * 0.45 - d), Math.max(1.4, w * 0.32 - d), bark, seed + d)
    if (d < 2) {
      tip(ex, ey, a - 0.42, len * 0.72, d + 1)
      tip(ex, ey, a + 0.42, len * 0.72, d + 1)
    } else crown(p, ex, ey, h * 0.11, 7, leaf, seed + Math.round(ex), { droop: 0.7, spread: 1.35, leaf: h * 0.035 })
  }
  tip(x, fork + 2, -Math.PI / 2 - 0.4, h * 0.13, 0)
  tip(x, fork + 2, -Math.PI / 2 + 0.4, h * 0.13, 0)
}

/** Cola de caballo gigante (Calamites): tallo articulado con verticilos de hojas. */
export function horsetail(p: Painter, x: number, base: number, h: number, leaf: Ramp, stem: Ramp, seed: number): void {
  limb(p, [[x, base], [x + (hash(seed, 1) - 0.5) * 4, base - h]], Math.max(2.4, h * 0.05), 1.4, stem, seed, { rings: Math.max(5, Math.round(h / 8)), bark: 0.3 })
  p.begin()
  const n = Math.max(3, Math.round(h / 8))
  for (let i = 1; i <= n; i++) {
    const y = base - (h * i) / n
    const l = h * 0.17 * (1.15 - (i / n) * 0.75)
    for (let k = -4; k <= 4; k++) {
      const a = -Math.PI / 2 + k * 0.32
      for (let q = 1; q < l; q++) p.put(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.7, tone(leaf, (k < 0 ? 0.35 : -0.25) - (q / l) * 0.2))
    }
  }
  p.end({ ink: 0.35, shadow: 0 })
}

/** Seta: pie, sombrero con brillo y láminas. */
export function mushroom(p: Painter, x: number, base: number, h: number, w: number, cap: Ramp, stem: Ramp, seed: number, dots?: Ramp): void {
  const cy = base - h * 0.72
  limb(p, [[x, base], [x + (hash(seed, 3) - 0.5) * h * 0.1, base - h * 0.4], [x, cy]], Math.max(2, w * 0.24), Math.max(2, w * 0.17), stem, seed, { bark: 0.3 })
  p.begin()
  p.area(x - w / 2 - 1, cy - h * 0.32, x + w / 2 + 1, cy + h * 0.09 + 1, (px, py) => {
    const dx = (px - x) / (w / 2)
    const up = py < cy
    const dy = (py - cy) / (up ? h * 0.3 : h * 0.08)
    const d = dx * dx + dy * dy
    if (d > 1) return null
    if (!up) return tone(stem, (Math.abs(Math.round(px - x)) % 2 ? -0.55 : 0) - 0.2)
    const l = dx * LX * 1.2 + dy * -LY * 0.2 - dy * 0.75 + Math.sqrt(1 - d) * LZ * 0.5 - 0.35
    if (dots && p.noise(px * 1.4, py * 1.8, 5, seed + 5) > 0.72) return tone(dots, l + 0.3)
    return tone(cap, l + (bayer(px, py) - 0.5) * 0.25)
  })
  p.end()
}

// ------------------------------------------------------------------ mar

/** Alga: cinta ondulante con hojas alternas. */
export function kelp(p: Painter, x: number, base: number, h: number, r: Ramp, seed: number): void {
  p.begin()
  for (let k = 0; k <= h; k++) {
    const t = k / h
    const sx = x + Math.sin(k * 0.11 + seed) * (2 + t * 4)
    p.put(sx, base - k, tone(r, -0.4 + t * 0.6))
    p.put(sx + 1, base - k, tone(r, -0.7 + t * 0.6))
    if (k % 6 === 3 && k > 3) {
      const s = (k / 6) & 1 ? 1 : -1
      const l = 7 + hash(k, seed) * 5
      for (let q = 0; q < l; q++) {
        const w = Math.sin((q / l) * Math.PI) * 1.6
        for (let j = -w; j <= w; j++) p.put(sx + s * (q + 1), base - k - q * 0.75 + j, tone(r, 0.45 - (q / l) * 0.3 - (j > 0 ? 0.55 : 0) + t * 0.2))
      }
    }
  }
  p.end({ ink: 0.45, shadow: 0.1 })
}

/** Coral ramificado (cuerno de ciervo) con puntas claras. */
export function branchCoral(p: Painter, x: number, base: number, h: number, r: Ramp, tip: Ramp, seed: number): void {
  p.begin()
  const grow = (sx: number, sy: number, a: number, len: number, w: number, d: number): void => {
    const ex = sx + Math.cos(a) * len
    const ey = sy + Math.sin(a) * len
    limb(p, [[sx, sy], [ex, ey]], w, w * 0.8, r, seed + d, { bark: 0.35, bare: true })
    if (d >= 3 || len < 3) {
      p.put(ex, ey, tip[5])
      p.put(ex, ey - 1, tip[6])
      p.put(ex - 1, ey, tip[4])
      return
    }
    const n = d === 0 ? 3 : 2
    for (let i = 0; i < n; i++) grow(ex, ey, a + (i - (n - 1) / 2) * (0.62 + hash(i + d * 7, seed + Math.round(ex)) * 0.3), len * 0.74, w * 0.78, d + 1)
  }
  grow(x, base, -Math.PI / 2 + (hash(seed, 2) - 0.5) * 0.3, h * 0.36, Math.max(3, h * 0.17), 0)
  p.end()
}

/** Coral cerebro: cúpula con surcos laberínticos. */
export function brainCoral(p: Painter, x: number, base: number, rx: number, ry: number, r: Ramp, seed: number): void {
  p.begin()
  p.area(x - rx, base - ry, x + rx + 1, base, (px, py) => {
    const dx = (px - x) / rx
    const dy = (py - base) / ry
    const d = dx * dx + dy * dy
    if (d > 1) return null
    const z = Math.sqrt(1 - d)
    const v = Math.abs(p.fbm(px * 1.2 + 90, py * 1.3, 8, seed) - 0.5)
    return tone(r, dx * LX * 1.1 + dy * LY * 1.2 + z * LZ * 0.5 - 0.35 - (v < 0.045 ? 0.6 : 0) + (v > 0.12 ? 0.2 : 0))
  })
  p.end()
}

/** Gorgonia: abanico de red fina. */
export function fanCoral(p: Painter, x: number, base: number, s: number, r: Ramp, seed: number): void {
  p.begin()
  p.area(x - s, base - s * 1.5, x + s + 1, base, (px, py) => {
    const dx = (px - x) / s
    const dy = (py - (base - s * 0.8)) / (s * 0.72)
    const d = Math.hypot(dx, dy)
    if (d > 0.92 + p.noise(px, py, 4, seed) * 0.16) return null
    const a = Math.atan2(px - x, base - py)
    const rr = Math.hypot(px - x, base - py)
    const rib = Math.abs(((a * 9 + p.noise(px, py, 7, seed + 2) * 1.4) % 1) + (a < 0 ? 1 : 0)) < 0.3
    const arc = Math.round(rr) % 4 === 0
    if (!rib && !arc && (px + py) & 1) return null
    return tone(r, rib ? 0.55 - dx * 0.4 : arc ? 0.05 - dx * 0.3 : -0.55)
  })
  limb(p, [[x, base], [x, base - s * 0.5]], 2.4, 1.6, r, seed, { bare: true })
  p.end({ ink: 0.5, shadow: 0.15 })
}

/** Racimo de esponjas de tubo. */
export function tubes(p: Painter, x: number, base: number, h: number, r: Ramp, seed: number, n = 4): void {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1) - 0.5
    const hh = h * (1 - Math.abs(t) * 0.7) * (0.8 + hash(i, seed) * 0.3)
    const w = Math.max(4, h * 0.24)
    const bx = x + t * n * w * 0.75
    limb(p, [[bx, base], [bx + t * 5, base - hh]], w * 0.8, w, r, seed + i, { bark: 0.3 })
    for (let k = -Math.floor(w / 2) + 1; k < w / 2; k++) p.put(bx + t * 5 + k, base - hh, r[0])
  }
}

/** Anémona: pie y corona de tentáculos con punta clara. */
export function anemone(p: Painter, x: number, base: number, s: number, r: Ramp, tip: Ramp, seed: number): void {
  p.begin()
  p.area(x - s * 0.5, base - s * 0.6, x + s * 0.5 + 1, base, (px) => tone(r, -((px - x) / s) * 1.2 - 0.3))
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + ((i - 4) / 4) * 1.25
    const l = s * (0.8 + hash(i, seed) * 0.35)
    for (let k = 0; k <= l; k++) {
      const q = k / l
      const px = x + Math.cos(a) * (k + s * 0.2)
      const py = base - s * 0.5 + Math.sin(a) * k + q * q * 1.5
      const c = q > 0.75 ? tone(tip, 0.6) : tone(r, 0.35 - Math.cos(a) * 0.45 - q * 0.1)
      p.put(px, py, c)
      p.put(px + 1, py, c)
    }
  }
  p.end({ ink: 0.5, shadow: 0.15 })
}
