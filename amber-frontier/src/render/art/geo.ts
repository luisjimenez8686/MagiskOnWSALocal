import { hash } from '../sprites/dino/Raster'
import { motion } from '../Motion'
import { bayer, clamp, hex, LX, tone, type EndO, type Painter, type Ramp, type RGB } from './Painter'

/** Formas geológicas: mesas y pináculos de estratos, arcos, basalto, cristales, hielo, cascadas y lava (solo se hornean). */

const F = { tilt: 0, crack: false }

export interface ColumnO {
  readonly band?: number
  readonly seed?: number
  /** Talud de derrubios al pie (px). */
  readonly talus?: number
  readonly cap?: Ramp
  readonly end?: EndO
  /** Cintura: estrecha el centro (0–1), para chimeneas de hadas. */
  readonly waist?: number
}

/** Mesa, butte o chimenea de estratos: cornisas que sobresalen, grietas verticales y talud. */
export function column(p: Painter, cx: number, top: number, base: number, wTop: number, wBase: number, strata: readonly Ramp[], o: ColumnO = {}): void {
  const seed = o.seed ?? 1
  const band = o.band ?? 6
  const talus = o.talus ?? 0
  top = Math.round(top)
  const h = base - top
  p.begin()
  p.area(cx - wBase - talus * 2, top, cx + wBase + talus * 2, base, (x, y) => {
    const t = (y - top) / h
    // Bancos de grosor desigual: los duros hacen pared y cornisa; los blandos, repisas hundidas.
    const k = (y + p.noise(x, 0, 30, seed) * 3) / band
    const g = Math.floor(k / 3)
    const q = k / 3 - g
    const cut = 0.45 + hash(g, seed + 40) * 0.35
    const i = g * 2 + (q < cut ? 0 : 1)
    const f = q < cut ? q / cut : (q - cut) / (1 - cut)
    const hard = q < cut ? 1 : 0.2 + hash(g, seed) * 0.35
    const px = 1 / (3 * band * (q < cut ? cut : 1 - cut))
    let hw = (wTop + (wBase - wTop) * Math.pow(t, 1.4)) / 2
    if (o.waist) hw *= 1 - o.waist * Math.sin(clamp(t * 1.15, 0, 1) * Math.PI)
    hw = hw * (0.97 + hard * 0.03) + hard * 1.2 - 1
    const foot = Math.max(0, talus - (base - y))
    const dx = x - cx
    const wob = (p.noise(dx < 0 ? 7 : 93, y, 9, seed + 3) - 0.5) * 3.4
    if (Math.abs(dx) > hw + wob + foot * 1.4) return null
    const u = dx / Math.max(1, hw)
    if (foot > 0 && foot * 1.4 > hw * 0.2 - (Math.abs(u) - 0.8) * hw && Math.abs(u) > 0.72) return tone(strata[0] ?? strata[1] as Ramp, -u * 0.35 + p.relief(x, y, 6, seed) + (hash(x, y, seed) - 0.5) * 0.4 - 0.1)
    // Grietas verticales que parten la cara en pilares.
    const col = p.noise(x + i * 13, y * 0.07, 6, seed + 8)
    let l = u * LX * 1.15 + (col - 0.5) * 1.3 + 0.04 + (p.noise(x, y, 4, seed + 11) - 0.5) * 0.35
    if (hard === 1 && col < 0.22) l -= 0.5
    if (f < px * 1.2) l += hard === 1 ? 0.55 : -0.5
    if (f > 1 - px * 1.2) l -= hard === 1 ? 0.3 : 0
    if (y - top < 2) l += 0.4
    if (o.cap && y - top < 3 + p.noise(x, 0, 6, seed + 2) * 5) return tone(o.cap, l * 0.6 + 0.2)
    const r = strata[((i % strata.length) + strata.length) % strata.length]
    return r ? tone(r, l) : null
  })
  p.end(o.end)
}

/** Arco natural de estratos. */
export function arch(p: Painter, cx: number, base: number, span: number, h: number, thick: number, strata: readonly Ramp[], seed: number, end?: EndO): void {
  p.begin()
  p.area(cx - span / 2 - thick * 1.3, base - h - thick, cx + span / 2 + thick * 1.3, base, (x, y) => {
    const dx = (x - cx) / (span / 2)
    const dy = (base - y) / h
    const inner = dx * dx + dy * dy
    const n = p.noise(x, y, 9, seed) * 0.12
    const ox = (x - cx) / (span / 2 + thick * (1.15 + n))
    const oy = (base - y) / (h + thick * 0.8)
    if (inner < 1 + n || Math.pow(Math.abs(ox), 2.6) + Math.pow(oy, 2.6) > 1) return null
    const i = Math.floor((y + p.noise(x, 0, 30, seed) * 4) / 5)
    const r = strata[((i % strata.length) + strata.length) % strata.length]
    if (!r) return null
    const rim = inner < 1.28 + n ? -0.55 : 0
    return tone(r, ox * LX * 0.8 + 0.1 + rim + (p.noise(x, y * 0.3, 6, seed + 5) - 0.5) * 0.8 + (dy > 0.9 ? 0.3 : 0))
  })
  p.end(end)
}

/** Haz de columnas hexagonales de basalto con tapas claras. */
export function basalt(p: Painter, x: number, base: number, w: number, h: number, r: Ramp, seed: number, end?: EndO): void {
  const cw = 6
  const n = Math.max(2, Math.round(w / cw))
  p.begin()
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : (i / (n - 1) - 0.5) * 2
    const hh = Math.round(h * (1 - Math.abs(t) * 0.45) * (0.7 + hash(i, seed) * 0.42))
    const x0 = Math.round(x - (n * cw) / 2 + i * cw)
    const joint = 7 + Math.floor(hash(i, seed + 4) * 6)
    for (let y = 0; y < hh; y++) for (let k = 0; k < cw; k++) {
      let l = k < 2 ? 0.42 : k < 4 ? 0 : -0.55
      if (y < 2) l = k === 0 || k === cw - 1 ? 0.35 : 0.85
      else if ((y + i * 3) % joint === 0) l -= 0.45
      l += (p.noise(x0 + k, y, 5, seed + i) - 0.5) * 0.4 - (y / hh) * 0.25
      p.put(x0 + k, base - hh + y, tone(r, l))
    }
  }
  p.end(end)
}

/** Drusa de cristales: prismas inclinados con tres caras y punta. */
export function crystals(p: Painter, x: number, base: number, h: number, r: Ramp, seed: number, n = 5): void {
  if (h >= 12) p.life.push(motion('sparkle', x - h * 0.45, base - h * 0.95, h * 0.9, h * 0.75, hex(r[6]), { s: seed }))
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2))
  for (const i of order) {
    const t = n === 1 ? 0 : (i / (n - 1) - 0.5) * 2
    const a = t * 0.75 + (hash(i, seed) - 0.5) * 0.2
    const len = h * (1 - Math.abs(t) * 0.42) * (0.8 + hash(i, seed + 2) * 0.25)
    const w = Math.max(3, len * 0.23)
    const bx = x + t * h * 0.24
    const c = Math.cos(a)
    const s = Math.sin(a)
    p.begin()
    p.area(bx - len, base - len - 1, bx + len, base, (px, py) => {
      const ox = px - bx
      const oy = base - py
      const v = ox * s + oy * c
      const u = (ox * c - oy * s) / (w / 2)
      if (v < -1 || v > len) return null
      const tip = clamp((len - v) / (w * 0.85), 0, 1)
      if (Math.abs(u) > tip) return null
      let l = u < -0.25 ? 0.75 : u < 0.4 ? 0.1 : -0.6
      if (tip < 1) l += u < 0 ? 0.35 : -0.1
      l += (p.noise(px, py, 5, seed + i) - 0.5) * 0.35 - (1 - v / len) * 0.25
      if (Math.abs(u + 0.25) < 0.12) l += 0.35
      return tone(r, l)
    })
    p.end({ ink: 0.55, shadow: 0.15 })
  }
}

/** Carámbanos o estalactitas que cuelgan de `top` a lo largo de `w`. */
export function hanging(p: Painter, x0: number, x1: number, top: (x: number) => number, h: number, r: Ramp, seed: number, size = 9, end?: EndO): void {
  p.begin()
  for (let x = Math.round(x0); x < x1; x += Math.max(3, Math.round(size * (0.6 + hash(x, seed) * 0.8)))) {
    const len = h * (0.3 + hash(x, seed + 1) * 0.7)
    const w = Math.max(2, size * 0.5 * (0.6 + len / h))
    const y0 = top(x)
    for (let k = 0; k < len; k++) {
      const hw = (w / 2) * Math.pow(1 - k / len, 0.8)
      for (let j = -Math.ceil(hw); j <= hw; j++) p.put(x + j, y0 + k, tone(r, -(j / Math.max(1, hw)) * 0.55 + 0.1 + (hash(j, k >> 2, seed + x) - 0.5) * 0.5 - (1 - k / len) * 0.2))
    }
  }
  p.end(end)
}

/** Cascada: hilos que caen a saltos entre la roca, con vetas y salpicadura al pie. */
export function waterfall(p: Painter, x: number, y0: number, y1: number, w: number, r: Ramp, seed: number): void {
  p.area(x - w * 1.2, y0, x + w * 1.2, y1, (px, py) => {
    const t = (py - y0) / Math.max(1, y1 - y0)
    const step = Math.floor(t * 3.2)
    const c = x + (hash(step, seed + 9) - 0.5) * w * 0.55
    const hw = (w / 2) * (0.6 + t * 0.55) * (0.75 + p.noise(px < c ? 11 : 71, py, 6, seed + 3) * 0.6)
    const dx = (px - c) / hw
    if (Math.abs(dx) > 1) return null
    const s = p.noise(px * 1.9 + 60, py * 0.09, 3, seed)
    const lip = t * 3.2 - step < 0.09 ? 0.5 : 0
    if (s < 0.2 && t > 0.15) return null
    return tone(r, -0.2 + s * 1.2 + lip - Math.abs(dx) * 0.35 + (bayer(px, py) - 0.5) * 0.25)
  })
  p.life.push(motion('fall', x - w * 0.5, y0 + 2, w, y1 - y0 - 2, hex(r[6]), { s: seed }))
  for (let i = 0; i < w * 3; i++) p.put(x + (hash(i, seed) - 0.5) * w * 2, y1 - hash(i, seed + 1) * w * 0.55, r[6], 0.8)
}

/** Río de lava ladera abajo: núcleo amarillo, borde naranja y costra oscura. */
export function lava(p: Painter, pts: readonly (readonly [number, number])[], w: number, seed: number, core: RGB, hot: RGB, deep: RGB, crust: RGB): void {
  const a0 = pts[0]
  const a1 = pts[pts.length - 1]
  if (a0 && a1) {
    p.life.push(motion('glow', (a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2, Math.abs(a1[0] - a0[0]) + w * 6, Math.abs(a1[1] - a0[1]) + w * 6, hex(hot), { s: seed % 7 }))
    p.life.push(motion('ember', Math.min(a0[0], a1[0]) - 4, Math.max(a0[1], a1[1]), Math.abs(a1[0] - a0[0]) + 14, 34, hex(hot), { c2: hex(core), s: seed }))
    p.life.push(motion('flow', a0[0], a0[1], w * 1.3, Math.hypot(a1[0] - a0[0], a1[1] - a0[1]), hex(core), { c2: hex(hot), s: seed, path: pts.flatMap((q) => [q[0], q[1]]) }))
  }
  for (let pass = 0; pass < 4; pass++) {
    const c = [crust, deep, hot, core][pass] ?? core
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]
      const b = pts[i]
      if (!a || !b) continue
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))
      for (let k = 0; k <= n; k++) {
        const x = a[0] + ((b[0] - a[0]) * k) / n
        const y = a[1] + ((b[1] - a[1]) * k) / n
        const ww = (w * (0.5 + ((i + k / n) / pts.length) * 0.8) * (0.8 + hash(k, i, seed) * 0.4)) / 2
        const hw = ww + 1.4 - pass * 0.75
        if (hw < 0.2) continue
        if (pass === 3 && hash(k >> 1, i, seed + 5) < 0.3) continue
        for (let j = -hw; j <= hw; j++) p.put(x + j, y, c)
      }
    }
  }
}

/** Grieta incandescente en el suelo, en zigzag. */
export function fissure(p: Painter, x: number, y: number, len: number, seed: number, core: RGB, hot: RGB, crust: RGB): void {
  p.life.push(motion('glow', x + len / 2, y, len * 1.3, 18, hex(hot), { s: seed % 7 }))
  p.life.push(motion('ember', x, y, len, 26, hex(hot), { c2: hex(core), s: seed }))
  let py = y
  for (let k = 0; k < len; k++) {
    if (k % 3 === 0) py += Math.round((hash(k, seed) - 0.5) * 3)
    py = clamp(py, y - 3, y + 3)
    const mid = Math.sin((k / len) * Math.PI)
    p.put(x + k, py - 1, crust)
    p.put(x + k, py + 1, mid > 0.5 ? hot : crust)
    p.put(x + k, py, mid > 0.35 ? core : hot)
  }
}

/** Suelo de facetas a la vista en planta (losas, barro cuarteado, sal): tono por celda y juntas. */
export function cracked(p: Painter, x: number, y: number, size: number, seed: number, r: Ramp, l: number, joint = 0.8, squash = 2.2): RGB {
  p.facet(x, y * squash, size, seed, F)
  return tone(r, l + F.tilt * 0.22 - (F.crack ? joint : 0))
}
