import { hash } from '../sprites/dino/Raster'
import { bead, fan, star, strap, tongue } from './leaves'
import { clump, crown, frond, limb } from './nature'
import { trunk } from './flora'
import { LX, rgb, tone, type Painter, type Ramp, type RGB } from './Painter'

/**
 * Árboles de verdad de la era de los dinosaurios, cada uno con su silueta (solo se hornean). `h` es el alto total y `seed`, la
 * variedad: no hay dos iguales. Los que dan la forma de un bosque: la sombrilla de la araucaria, el abanico dorado del
 * ginkgo, la palmera, el ciprés de pantano con sus rodillas, el helecho de falso tronco…
 */
const UP = -Math.PI / 2

/** Rampa en sombra: lo que queda detrás de la copa. */
const shade = (r: Ramp): Ramp => [r[0], r[0], r[1], r[1], r[2], r[2], r[3]]

/** Araucaria: fuste largo y desnudo y, arriba, un candelabro de brazos que levantan la punta y sostienen una copa plana. */
export function araucaria(p: Painter, x: number, base: number, h: number, leaf: Ramp, bark: Ramp, seed: number): void {
  const lean = (hash(seed, 1) - 0.5) * h * 0.08
  const R = h * 0.4
  const n = 4
  // Cada brazo sale del fuste, cae un poco y sube hasta su penacho.
  const arms: [number, number, number, number][] = []
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const q = 1 - i / n
    const reach = R * (q * 0.86 + 0.1) * (0.9 + hash(i, seed, s + 5) * 0.2)
    arms.push([base - h * (0.57 + i * 0.075 + (s > 0 ? 0.03 : 0)), s, reach, base - h * (0.955 - (reach / R) ** 2 * 0.17 - hash(i, s + 3, seed) * 0.03)])
  }
  const pad = (cx: number, cy: number, w: number, r: Ramp, k: number): void => {
    // Penacho: hojas de escama en punta, más largas hacia arriba.
    p.begin()
    for (let i = 0; i < 17; i++) {
      const u = i / 16 - 0.5
      const l = h * (0.035 + (0.25 - u * u) * 0.17) * (0.75 + hash(i, k, seed) * 0.5)
      const a = UP + u * 2.1
      p.line(cx + u * w * 1.7, cy, cx + u * w * 1.7 + Math.cos(a) * l * 0.8, cy + Math.sin(a) * l, 2, tone(r, 0.2 - u * 0.9 + (i % 2 ? 0.25 : -0.1)))
      p.line(cx + u * w * 1.6, cy, cx + u * w * 1.9, cy + h * 0.028 * (1.2 - Math.abs(u)), 2, tone(r, -0.45 - u * 0.4))
    }
    p.end({ ink: 0.5, shadow: 0.22 })
  }
  for (const [i, [y, s, reach, top]] of arms.entries()) if (i < 6) pad(x + lean + s * reach * 0.62, (y + top) / 2 - h * 0.05, h * 0.1, shade(leaf), i + 40)
  pad(x + lean, base - h * 0.9, h * 0.13, shade(leaf), 50)
  limb(p, [[x, base], [x + lean * 0.4, base - h * 0.5], [x + lean, base - h * 0.95]], Math.max(3.6, h * 0.075), 2, bark, seed, { rings: 5, bark: 0.6 })
  for (const s of [-1, 1]) limb(p, [[x, base - 2], [x + s * h * 0.05, base + 1]], h * 0.05, 1.5, bark, seed + s)
  for (const [i, [y, s, reach, top]] of arms.entries()) {
    const x0 = x + lean * 0.8
    limb(p, [[x0, y], [x0 + s * reach * 0.5, y + h * 0.02], [x0 + s * reach * 0.88, y - (y - top) * 0.35], [x0 + s * reach, top + 1]], Math.max(1.8, h * 0.036), 1.4, bark, seed + i, { bark: 0.4 })
    pad(x0 + s * reach, top, h * 0.115, leaf, i)
  }
  pad(x + lean, base - h * 0.94, h * 0.12, leaf, 30)
}

/** Ginkgo: ramas que suben en ángulo, cubiertas de hojas en abanico que se distinguen una a una. */
export function ginkgo(p: Painter, x: number, base: number, h: number, w: number, leaf: Ramp, bark: Ramp, seed: number, o: { fallen?: boolean; bare?: number } = {}): void {
  const lean = (hash(seed, 1) - 0.5) * h * 0.1
  const arms: [number, number, number, number][] = []
  const n = 9
  for (let i = 0; i < n; i++) {
    const t = 0.3 + (i / n) * 0.58
    const s = i % 2 ? 1 : -1
    const reach = (w / 2) * (1 - ((i / n) ** 1.5) * 0.72) * (0.8 + hash(i, seed) * 0.35)
    arms.push([x + lean * t, base - h * t, x + lean * t + s * reach, base - h * (t + 0.13 + hash(i, seed + 2) * 0.09)])
  }
  arms.push([x + lean * 0.8, base - h * 0.7, x + lean, base - h * 0.97])
  const s0 = Math.max(2.6, h * 0.056)
  const leaves = (r: Ramp, per: number, spread: number, dl: number, salt: number): void => {
    for (const [i, a] of arms.entries()) {
      p.begin()
      for (let k = 0; k < per; k++) {
        if (hash(k, seed + i, salt) < (o.bare ?? 0)) continue
        const t = 0.32 + (k / per) * 0.76
        const jx = (hash(i, k, seed + salt) - 0.5) * spread
        const jy = (hash(k, i, seed + salt + 9) - 0.5) * spread * 0.8
        const lx = a[0] + (a[2] - a[0]) * t + jx
        const ly = a[1] + (a[3] - a[1]) * t + jy
        const side = (lx - x - lean) / (w / 2)
        fan(p, lx, ly, s0 * (0.8 + hash(k, i, 3) * 0.45), UP + side * 0.7 + (hash(i, k, 7) - 0.5) * 2, r, dl - side * 0.35 - (jy / spread) * 0.7)
      }
      p.end({ ink: 0.42, shadow: 0.2 })
    }
  }
  leaves(shade(leaf), 12, h * 0.26, 0, 40)
  limb(p, [[x, base], [x + lean * 0.4, base - h * 0.4], [x + lean, base - h * 0.92]], Math.max(3.6, h * 0.085), 1.6, bark, seed)
  for (const s of [-1, 1]) limb(p, [[x, base - 2], [x + s * h * 0.055, base + 1]], h * 0.05, 1.5, bark, seed + s)
  for (const [i, a] of arms.entries()) limb(p, [[a[0], a[1]], [(a[0] + a[2]) / 2, a[1] + (a[3] - a[1]) * 0.36], [a[2], a[3]]], Math.max(1.8, h * 0.034), 1, bark, seed + i, { bark: 0.4 })
  leaves(leaf, 11, h * 0.19, 0.12, 80)
  // Corro de hojas caídas al pie.
  if (o.fallen) for (let i = 0; i < w * 0.7; i++) {
    const fx = x + (hash(i, seed, 90) - 0.5) * w * 1.15
    p.put(fx, base + 1 - (i % 3 === 0 ? 1 : 0), tone(leaf, hash(i, 91, seed) - 0.3))
    if (i % 2) p.put(fx + 1, base + 1, tone(leaf, hash(i, 92, seed) - 0.5))
  }
}

/** Palmera de abanico: tronco anillado algo curvo, falda de hojas secas y copa de hojas redondas partidas en tiras. */
export function palm(p: Painter, x: number, base: number, h: number, leaf: Ramp, bark: Ramp, seed: number, o: { dates?: Ramp } = {}): void {
  const lean = (hash(seed, 1) - 0.5) * h * 0.34
  const tx = x + lean
  const ty = base - h * 0.74
  limb(p, [[x, base], [x + lean * 0.12, base - h * 0.25], [x + lean * 0.5, base - h * 0.52], [tx, ty]], Math.max(3.6, h * 0.082), Math.max(2.4, h * 0.055), bark, seed, { rings: 3, bark: 0.4 })
  // Falda seca.
  const dry = shade(bark)
  p.begin()
  for (let i = 0; i < 9; i++) strap(p, tx + (i - 4) * 0.8, ty + 1, Math.PI / 2 + (i - 4) * 0.17, h * (0.1 + hash(i, seed) * 0.07), 0, 2, dry, 0.5)
  p.end({ ink: 0.4, shadow: 0.2 })
  const n = 9
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs((a + 0.5) / n - 0.5) - Math.abs((b + 0.5) / n - 0.5))
  const R = h * 0.165
  for (const [k, i] of order.entries()) {
    const t = (i + 0.5) / n - 0.5
    const a = UP + t * Math.PI * 1.36 + (hash(i, seed + 4) - 0.5) * 0.16
    const l = h * (0.17 + hash(i, seed + 6) * 0.05)
    const hx = tx + Math.cos(a) * l
    const hy = ty + Math.sin(a) * l * 0.9
    const r = k < 3 ? shade(leaf) : leaf
    p.begin()
    p.line(tx, ty, hx, hy, 1, r[2])
    const m = 11
    for (let q = 0; q < m; q++) {
      const u = q / (m - 1) - 0.5
      const b = a + u * 2.5
      strap(p, hx, hy, b, R * (1 - Math.abs(u) * 0.5) * (0.84 + (q % 2) * 0.26), 0.45 + Math.abs(t) * 0.5, 1.5, r, (q % 2 ? 0.16 : -0.22) - Math.cos(b) * 0.2)
    }
    p.end({ ink: 0.5, shadow: 0.2 })
  }
  const { dates } = o
  if (!dates) return
  p.begin()
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) p.put(tx + s * (2 + (i % 3)), ty + 2 + Math.floor(i / 2) + hash(i, seed) * 2, tone(dates, hash(i, seed + 3) * 1.4 - 0.5))
  p.end({ ink: 0.5, shadow: 0.1 })
}

/** Ciprés de pantano: tronco acanalado que se ensancha en el agua, sus rodillas alrededor y una copa plana de plumas. */
export function swampCypress(p: Painter, x: number, base: number, h: number, w: number, leaf: Ramp, bark: Ramp, seed: number, hang?: Ramp): void {
  const knees = 5
  for (let i = 0; i < knees; i++) {
    const s = i % 2 ? 1 : -1
    const kx = x + s * h * (0.13 + hash(i, seed) * 0.2)
    const kh = h * (0.05 + hash(i, seed + 2) * 0.09)
    limb(p, [[kx, base + 1], [kx + s * 0.5, base - kh]], h * 0.05, 1.6, bark, seed + i, { bark: 0.5 })
  }
  const lean = (hash(seed, 1) - 0.5) * h * 0.06
  const top = base - h * 0.9
  const dark = shade(leaf)
  const tiers: [number, number, number][] = [[-0.3, 0.6, 0.23], [0.32, 0.65, 0.22], [-0.18, 0.75, 0.24], [0.2, 0.81, 0.22], [0, 0.92, 0.19]]
  for (const [dx, hy, rr] of tiers) clump(p, x + dx * w * 0.8, base - h * (hy - 0.05), w * rr, h * 0.075, dark, seed + Math.round(dx * 90) + 5, { leaf: 3, ragged: 0.7, flat: true })
  trunk(p, x, top, base + 1, h * 0.085, bark, seed, { flare: 1.7 })
  for (const [dx, hy] of tiers) if (dx !== 0) limb(p, [[x + lean, base - h * (hy - 0.06)], [x + dx * w, base - h * hy]], 2.4, 1.2, bark, seed + Math.round(dx * 40))
  for (const [i, [dx, hy, rr]] of tiers.entries()) {
    const cx = x + dx * w
    const cy = base - h * hy
    if (hang) {
      p.begin()
      for (let q = -w * rr * 0.8; q < w * rr * 0.8; q += 1.5) {
        const l = h * (0.03 + hash(Math.round(q), seed + i) * 0.12)
        for (let k = 0; k < l; k++) p.put(cx + q + Math.sin(k * 0.3 + q) * 0.5, cy + 3 + k, tone(hang, 0.3 - (k / l) * 0.9))
      }
      p.end({ ink: 0, shadow: 0 })
    }
    clump(p, cx, cy, w * rr, h * 0.07, leaf, seed + i * 9, { leaf: 3, ragged: 0.75, flat: true })
    // Plumas: ramillas finas que caen por el borde.
    p.begin()
    for (let q = 0; q < 14; q++) {
      const u = q / 13 - 0.5
      strap(p, cx + u * w * rr * 1.9, cy + (1 - Math.abs(u) * 2) * 2, u < 0 ? 2.5 : 0.64, 3 + hash(q, seed + i) * 4, 0.8, 1, leaf, -0.1 + hash(q, i, seed) * 0.5 - u)
    }
    p.end({ ink: 0.35, shadow: 0 })
  }
}

/** Metasecuoya o alerce: cono ligero de plumas colgantes, con aire entre rama y rama. En otoño, de oro. */
export function plumeTree(p: Painter, x: number, base: number, h: number, w: number, leaf: Ramp, bark: Ramp, seed: number, o: { snow?: Ramp } = {}): void {
  limb(p, [[x, base], [x, base - h * 0.96]], Math.max(3.2, h * 0.075), 1, bark, seed)
  for (const s of [-1, 1]) limb(p, [[x, base - 3], [x + s * h * 0.05, base + 1]], h * 0.05, 1.4, bark, seed + s)
  const n = Math.max(7, Math.round(h / 6.4))
  for (const back of [true, false]) for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const y = base - h * (0.17 + t * 0.77)
    const r = back ? shade(leaf) : leaf
    for (const s of [-1, 1]) {
      const reach = (w / 2) * (1 - t * 0.88) * (0.84 + hash(i, seed, s + 2) * 0.3) * (back ? 0.8 : 1)
      const lift = h * 0.055 * (1 - t * 0.4)
      const dy = (s > 0 ? h * 0.026 : 0) + (back ? h * 0.034 : 0)
      p.begin()
      for (let k = 0; k <= reach; k++) {
        const q = k / Math.max(1, reach)
        const bx = x + s * k
        const by = y + dy - Math.sin(q * 2.1) * lift
        // Cada rama es un peine de ramillas; las del medio, más largas.
        const l = h * 0.075 * Math.sin(Math.min(1, q + 0.22) * Math.PI * 0.92) * (0.6 + hash(k, i, seed + s) * 0.7)
        for (let j = 0; j <= l; j++) p.put(bx + s * j * 0.3, by + j, tone(r, 0.55 - (j / Math.max(1, l)) * 0.95 - s * 0.14 + (k % 3 === 0 ? -0.3 : 0.05)))
        if (o.snow && !back && hash(k, i, seed) > 0.3) p.put(bx, by - 1, tone(o.snow, 0.5 - s * 0.3))
      }
      p.end({ ink: 0.42, shadow: 0.14 })
    }
  }
  tuftTop(p, x, base - h * 0.95, h * 0.07, leaf)
}

function tuftTop(p: Painter, x: number, y: number, l: number, r: Ramp): void {
  p.begin()
  for (const [dx, k] of [[-1, 0.5], [0, 1], [1, 0.45]] as const) p.line(x + dx, y + 1, x + dx * 1.6, y - l * k, 1, tone(r, 0.3 - dx * 0.3))
  p.end({ ink: 0.35, shadow: 0 })
}

/** Tempskya: un falso tronco de raíces y, de arriba abajo, docenas de frondas pequeñas que le nacen por todas partes. */
export function tempskya(p: Painter, x: number, base: number, h: number, leaf: Ramp, bark: Ramp, seed: number): void {
  const lean = (hash(seed, 1) - 0.5) * h * 0.14
  const n = 26
  const one = (i: number, front: boolean): void => {
    const t = 0.34 + (i / n) * 0.6
    const s = i % 2 ? 1 : -1
    const a = UP + s * (1.35 - t * 0.85 + (hash(i, seed) - 0.5) * 0.5)
    frond(p, x + lean * t * t + s * h * 0.03 * (1.4 - t), base - h * t, a, h * (0.17 + hash(i, seed + 3) * 0.07) * (front ? 0.82 : 1), 1.1, front ? leaf : shade(leaf), h * 0.055)
  }
  for (let i = 0; i < n; i += 2) one(i + (Math.floor(i / 2) % 2), false)
  limb(p, [[x, base], [x + lean * 0.3, base - h * 0.45], [x + lean, base - h * 0.92]], Math.max(6, h * 0.16), Math.max(3, h * 0.07), bark, seed, { bark: 1.3 })
  for (let i = 1; i < n; i += 2) one(i - (Math.floor(i / 2) % 2 ? 1 : 0), true)
  crown(p, x + lean, base - h * 0.89, h * 0.24, 9, leaf, seed, { droop: 1.1, spread: 1.2, leaf: h * 0.05 })
}

/** Frenelopsis: conífera de tallos carnosos y articulados, como un candelabro. De costas salobres y tierras secas. */
export function frenelopsis(p: Painter, x: number, base: number, h: number, leaf: Ramp, bark: Ramp, seed: number): void {
  const w0 = Math.max(3, h * 0.085)
  const grow = (sx: number, sy: number, a: number, len: number, w: number, d: number, k: number): void => {
    const ex = sx + Math.cos(a) * len
    const ey = sy + Math.sin(a) * len
    const bend = (hash(k, seed + d) - 0.5) * len * 0.25
    if (d === 0) limb(p, [[sx, sy], [sx + bend * 0.4, (sy + ey) / 2], [ex, ey]], w, w * 0.8, bark, seed + k, { bark: 0.7 })
    else limb(p, [[sx, sy], [(sx + ex) / 2 + bend, (sy + ey) / 2], [ex, ey]], w, w * 0.86, leaf, seed + k, { rings: 4, bark: 0.25, end: { ink: 0.55, shadow: 0.25 } })
    if (d >= 4 || len < h * 0.07) {
      p.put(ex, ey, leaf[5])
      p.put(ex, ey - 1, leaf[6])
      return
    }
    const n = d === 0 ? 4 : hash(k, seed + 20) > 0.45 ? 3 : 2
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1) - 0.5
      // Todas las ramas acaban buscando la vertical.
      const b = UP + (a - UP) * 0.45 + u * (d === 0 ? 1.9 : 1.05) + (hash(i, k, seed) - 0.5) * 0.25
      grow(ex, ey, b, len * (d === 0 ? 0.86 : 0.76) * (0.85 + hash(i + 4, k, seed) * 0.3), Math.max(1.7, w * 0.8), d + 1, k * 5 + i + 1)
    }
  }
  grow(x, base, UP + (hash(seed, 2) - 0.5) * 0.2, h * 0.3, w0, 0, 1)
}

/** Glossopteris: el árbol del Pérmico. Tronco recto y ramilletes de hojas en lengua, en espiral, del verde al rojo de otoño. */
export function glossopteris(p: Painter, x: number, base: number, h: number, w: number, leaf: Ramp, bark: Ramp, seed: number, o: { second?: Ramp; fallen?: boolean } = {}): void {
  const spots: [number, number, number][] = []
  const rows = 7
  for (let j = 0; j < rows; j++) {
    const t = j / (rows - 1)
    const half = (w / 2) * (1 - t ** 1.3 * 0.84)
    const n = Math.max(1, Math.round((half * 2) / (h * 0.15)))
    for (let i = 0; i < n; i++) spots.push([x + (n === 1 ? 0 : (i / (n - 1) - 0.5) * 2 * half) + (hash(i, j, seed) - 0.5) * 5, base - h * (0.32 + t * 0.62) + (hash(j, i, seed + 3) - 0.5) * 5, t])
  }
  const tuft = (sx: number, sy: number, r: Ramp, l: number, k: number): void => {
    p.begin()
    for (let i = 0; i < 9; i++) {
      const u = i / 8 - 0.5
      const a = UP + u * 4.3 + (hash(i, k, seed) - 0.5) * 0.3
      tongue(p, sx, sy, a, h * (0.105 + hash(k, i, seed) * 0.03), h * 0.042, r, l + (Math.sin(a) < -0.4 ? 0.3 : -0.18) - Math.cos(a) * 0.2)
    }
    p.end({ ink: 0.45, shadow: 0.2 })
  }
  for (const [i, [sx, sy]] of spots.entries()) if (i % 2) tuft(sx + 2, sy + h * 0.03, shade(leaf), 0, i + 60)
  limb(p, [[x, base], [x, base - h * 0.92]], Math.max(3.8, h * 0.09), 1.6, bark, seed)
  for (const s of [-1, 1]) limb(p, [[x, base - 3], [x + s * h * 0.06, base + 1]], h * 0.055, 1.5, bark, seed + s)
  for (const [i, [sx, sy]] of spots.entries()) if (Math.abs(sx - x) > 4) limb(p, [[x, sy + h * 0.09], [sx, sy]], 1.8, 1, bark, seed + i, { bark: 0.4 })
  for (const [i, [sx, sy]] of spots.entries()) tuft(sx, sy, o.second && hash(i, seed + 8) > 0.55 ? o.second : leaf, 0.08 - ((sx - x) / w) * 0.4, i)
  if (o.fallen) {
    p.begin()
    for (let i = 0; i < 9; i++) tongue(p, x + (hash(i, seed, 90) - 0.5) * w, base + 1, hash(i, 5) > 0.5 ? 0.1 : 3, 4, 2, o.second && i % 2 ? o.second : leaf, hash(i, seed) * 0.6 - 0.2)
    p.end({ ink: 0.3, shadow: 0 })
  }
}

/** Cordaites: raíces en zanco y ramas que acaban en mechones de hojas largas como cintas. */
export function cordaites(p: Painter, x: number, base: number, h: number, w: number, leaf: Ramp, bark: Ramp, seed: number): void {
  const knee = base - h * 0.17
  for (let i = 0; i < 6; i++) {
    const s = (i - 2.5) / 2.5
    limb(p, [[x + s * 2, knee - 3], [x + s * h * 0.12, knee + h * 0.04], [x + s * h * 0.17, base + 1]], 2.6, 1.8, bark, seed + i, { bark: 0.4 })
  }
  const lean = (hash(seed, 1) - 0.5) * h * 0.1
  const ends: [number, number][] = [[-0.36, 0.62], [0.38, 0.66], [-0.24, 0.8], [0.22, 0.83], [0, 0.92]]
  const mop = (ex: number, ey: number, r: Ramp, k: number, big: number): void => {
    p.begin()
    for (let i = 0; i < 13; i++) {
      const u = i / 12 - 0.5
      const a = UP + u * 3.4 + (hash(i, k, seed) - 0.5) * 0.25
      strap(p, ex, ey, a, h * big * (0.8 + hash(k, i, seed) * 0.4), 1.5, 2.2, r, (i % 2 ? 0.1 : -0.12) - Math.cos(a) * 0.25)
    }
    p.end({ ink: 0.48, shadow: 0.2 })
  }
  for (const [k, [dx, t]] of ends.entries()) mop(x + lean * t + dx * w * 0.9 + 3, base - h * t + 3, shade(leaf), k + 30, 0.17)
  limb(p, [[x, knee], [x + lean * 0.6, base - h * 0.5], [x + lean, base - h * 0.9]], Math.max(4, h * 0.09), 2, bark, seed)
  for (const [k, [dx, t]] of ends.entries()) limb(p, [[x + lean * t, base - h * (t - 0.14)], [x + lean * t + dx * w * 0.6, base - h * (t - 0.05)], [x + lean * t + dx * w, base - h * t]], 2.6, 1.6, bark, seed + k)
  for (const [k, [dx, t]] of ends.entries()) mop(x + lean * t + dx * w, base - h * t, leaf, k, 0.19)
}

/** Sigillaria: poste estriado de cicatrices en filas, a veces con una horquilla, y plumeros de hojas como hierba. */
export function sigillaria(p: Painter, x: number, base: number, h: number, leaf: Ramp, bark: Ramp, seed: number, cone: Ramp): void {
  const forked = hash(seed, 3) > 0.4
  const fork = base - h * (forked ? 0.56 : 0.76)
  const w = Math.max(5, h * 0.125)
  const pole = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number): void => {
    p.begin()
    for (let y = Math.round(y1); y <= y0; y++) {
      const t = (y0 - y) / Math.max(1, y0 - y1)
      const cx = x0 + (x1 - x0) * t
      const half = (w0 + (w1 - w0) * t) / 2 + (y0 >= base - 1 ? Math.exp(-t * 11) * w0 * 0.35 : 0)
      for (let q = Math.ceil(cx - half); q <= cx + half; q++) {
        const dx = (q - cx) / half
        const rib = (((q % 3) + 3) % 3) === 0
        const scar = !rib && (y + (Math.floor(q / 3) % 2) * 2) % 4 === 0
        p.put(q, y, tone(bark, dx * LX * 1.3 + 0.24 - (rib ? 0.5 : 0) + (scar ? -0.75 : 0)))
      }
    }
    p.end()
  }
  const plume = (ex: number, ey: number, big: number, k: number): void => {
    for (const back of [true, false]) {
      p.begin()
      for (let i = 0; i < 24; i++) {
        const u = i / 23 - 0.5
        const a = UP + u * 4.2 + (hash(i, k, seed) - 0.5) * 0.2
        strap(p, ex, ey + (back ? 2 : 0), a, h * big * (0.78 + hash(k, i, seed + 2) * 0.4), 1.15, 1.2, back ? shade(leaf) : leaf, (i % 3) * 0.2 - 0.2 - Math.cos(a) * 0.25)
      }
      p.end({ ink: 0.4, shadow: 0.18 })
    }
    // Conos que cuelgan bajo el plumero.
    p.begin()
    for (const s of [-1, 1]) for (let j = 0; j < h * 0.075; j++) for (let i = 0; i < 2; i++) p.put(ex + s * (w * 0.5 + 1) + i, ey + 3 + j, tone(cone, (i ? -0.3 : 0.35) - (j % 2) * 0.35))
    p.end({ ink: 0.45, shadow: 0.1 })
  }
  pole(x, base, x, fork, w, w * 0.86)
  if (forked) {
    const s = h * 0.13
    pole(x - 1, fork + 2, x - s, base - h * 0.78, w * 0.72, w * 0.62)
    pole(x + 1, fork + 2, x + s, base - h * 0.74, w * 0.72, w * 0.62)
    plume(x - s, base - h * 0.78, 0.2, 1)
    plume(x + s, base - h * 0.74, 0.19, 2)
  } else plume(x, fork, 0.24, 1)
}

/** Pandano: raíces como patas, tronco que se abre en horquillas y rosetas de hojas de espada con su fruto. */
export function pandanus(p: Painter, x: number, base: number, h: number, leaf: Ramp, bark: Ramp, fruit: Ramp, seed: number): void {
  const knee = base - h * 0.2
  for (let i = 0; i < 7; i++) {
    const s = (i - 3) / 3
    limb(p, [[x + s * 1.5, knee - Math.abs(3 - i) * 2], [x + s * h * 0.17, base + 1]], 2, 1.7, bark, seed + i, { bark: 0.3 })
  }
  const lean = (hash(seed, 1) - 0.5) * h * 0.2
  const fork = base - h * 0.5
  const tips: [number, number, number][] = [[-0.26, 0.7, 0.23], [0.28, 0.66, 0.22], [0.02, 0.84, 0.24]]
  limb(p, [[x, knee + 2], [x + lean, fork]], Math.max(3.4, h * 0.075), 3, bark, seed, { rings: 3, bark: 0.4 })
  for (const [k, [dx, t]] of tips.entries()) limb(p, [[x + lean, fork + 1], [x + lean + dx * h * 0.6, base - h * (t - 0.1)], [x + lean + dx * h, base - h * t]], 2.8, 2.4, bark, seed + k, { rings: 3, bark: 0.4 })
  for (const [k, [dx, t, big]] of tips.entries()) {
    const ex = x + lean + dx * h
    const ey = base - h * t
    for (const back of [true, false]) {
      p.begin()
      for (let i = 0; i < 11; i++) {
        const u = i / 10 - 0.5
        const a = UP + u * 3.5 + (back ? 0.15 : 0)
        strap(p, ex, ey, a, h * big * (back ? 1 : 0.86) * (0.85 + hash(i, k, seed) * 0.3), 1.2, 2.4, back ? shade(leaf) : leaf, (i % 2 ? 0.12 : -0.15) - Math.cos(a) * 0.3)
      }
      p.end({ ink: 0.52, shadow: 0.2 })
    }
    if (hash(k, seed + 9) > 0.35) {
      p.begin()
      bead(p, ex + (k === 1 ? -2 : 2), ey + 4, Math.max(2, h * 0.036), fruit)
      p.end({ ink: 0.5, shadow: 0.2 })
    }
  }
}

/** Williamsonia: tronco corto de escamas, ramas gruesas con roseta de hojas y flores grandes en estrella. */
export function williamsonia(p: Painter, x: number, base: number, h: number, leaf: Ramp, bark: Ramp, flower: Ramp, seed: number): void {
  const heart: RGB = rgb('#a8323a')
  const lean = (hash(seed, 1) - 0.5) * h * 0.12
  const ends: [number, number][] = hash(seed, 2) > 0.5 ? [[-0.27, 0.58], [0.25, 0.66], [0, 0.78]] : [[-0.2, 0.72], [0.24, 0.6]]
  limb(p, [[x, base], [x + lean, base - h * 0.42]], Math.max(5, h * 0.15), Math.max(4, h * 0.12), bark, seed, { rings: 3, bark: 1 })
  for (const [k, [dx, t]] of ends.entries()) limb(p, [[x + lean, base - h * 0.38], [x + lean + dx * h * 0.7, base - h * (t - 0.14)], [x + lean + dx * h, base - h * t]], h * 0.095, h * 0.075, bark, seed + k, { rings: 3, bark: 1 })
  for (const [k, [dx, t]] of ends.entries()) {
    const ex = x + lean + dx * h
    const ey = base - h * t
    crown(p, ex, ey, h * 0.25, 9, leaf, seed + k * 5, { droop: 0.8, spread: 1.2, leaf: h * 0.05 })
    p.begin()
    star(p, ex + (k % 2 ? 2 : -3), ey - 1, Math.max(3, h * 0.06), flower, heart, 7)
    p.end({ ink: 0.4, shadow: 0.2 })
  }
}

/** Voltzia: conífera de pisos ordenados y separados, cada rama con la punta hacia arriba. */
export function tierPine(p: Painter, x: number, base: number, h: number, w: number, leaf: Ramp, bark: Ramp, seed: number): void {
  limb(p, [[x, base], [x, base - h * 0.97]], Math.max(3, h * 0.065), 1, bark, seed, { rings: 6 })
  const n = Math.max(5, Math.round(h / 10))
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const y = base - h * (0.2 + t * 0.74)
    for (const s of [1, -1]) {
      const reach = (w / 2) * (1 - t * 0.84) * (0.9 + hash(i, seed, s + 2) * 0.2)
      p.begin()
      limb(p, [[x, y], [x + s * reach * 0.6, y + 1.5], [x + s * reach, y - h * 0.045]], h * 0.05, h * 0.034, leaf, seed + i * 3 + s, { bark: 1.3, bare: true })
      for (let k = 2; k < reach; k += 3) {
        const q = k / reach
        const l = h * 0.04 * (1.1 - q * 0.5) * (0.7 + hash(k, i, seed) * 0.6)
        const by = y + 1.5 * Math.sin(q * Math.PI * 0.8) - Math.max(0, q - 0.6) * h * 0.1
        p.line(x + s * k, by, x + s * (k + l * 0.6), by - l, 1, tone(leaf, 0.5 - s * 0.2))
        p.line(x + s * k, by, x + s * (k + l * 0.7), by + l * 0.8, 1, tone(leaf, -0.35 - s * 0.1))
      }
      p.end({ ink: 0.5, shadow: 0.24 })
    }
  }
  tuftTop(p, x, base - h * 0.95, h * 0.06, leaf)
}
