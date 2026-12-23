import { hash } from '../sprites/dino/Raster'
import { bayer, clamp, LX, LY, LZ, mix, tone, type EndO, type Painter, type Rand, type Ramp, type RGB } from './Painter'

/**
 * Piezas naturales pintadas con volumen (solo se hornean): cielos, nubes, montes, roca partida, follaje,
 * troncos, frondas, hierba, suelos en corte y agua. Todas reciben la luz de arriba a la izquierda.
 */

const F = { tilt: 0, crack: false }

// ------------------------------------------------------------------ cielo

/** Degradado de cielo con trama ordenada: bandas limpias, sin escalones ni ruido. */
export function sky(p: Painter, stops: readonly (readonly [number, RGB])[], y1: number, bands = 26): void {
  p.area(0, 0, p.w, y1, (x, y) => {
    const t = Math.round(clamp((y / y1) * bands + bayer(x, y) - 0.5, 0, bands)) / bands
    let a = stops[0]
    let b = stops[stops.length - 1]
    for (let i = 1; i < stops.length; i++) {
      const s = stops[i]
      const q = stops[i - 1]
      if (s && q && t <= s[0]) {
        a = q
        b = s
        break
      }
    }
    if (!a || !b) return null
    return b[0] === a[0] ? b[1] : mix(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0]), 0, 1))
  })
}

/** Cúmulo: bulbos con luz arriba y panza plana en sombra. */
export function cloud(p: Painter, cx: number, base: number, w: number, h: number, r: Ramp, seed: number, alpha = 1): void {
  const n = Math.max(4, Math.round(w / Math.min(9, h * 0.5)))
  const puffs: [number, number, number][] = []
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    const q = Math.sin(t * Math.PI)
    const rad = (0.32 + hash(i, seed) * 0.3) * h * (0.45 + q * 0.75)
    puffs.push([cx - w / 2 + t * w, base - rad * 0.55 - q * h * 0.32 * hash(i, seed + 3), rad])
  }
  p.begin()
  p.area(cx - w / 2 - h, base - h * 1.4, cx + w / 2 + h, base + 1, (x, y) => {
    let best = -9
    let hit = false
    for (const [px, py, rad] of puffs) {
      const dx = (x - px) / rad
      const dy = (y - py) / rad
      const d = dx * dx + dy * dy
      if (d > 1) continue
      hit = true
      const l = dx * LX + dy * LY + Math.sqrt(1 - d) * LZ
      if (l > best) best = l
    }
    if (!hit) return null
    const low = clamp((y - base + h * 0.35) / (h * 0.35), 0, 1)
    return tone(r, best * 1.1 - low * 0.9 + (bayer(x, y) - 0.5) * 0.3)
  })
  p.end({ ink: 0, shadow: 0, alpha })
}

// ------------------------------------------------------------------ montes y paredes

export interface MassO {
  /** Tamaño de las facetas de roca (0 = sin facetas, laderas suaves). */
  readonly facet?: number
  /** Estratos horizontales: rampas alternas y grosor. */
  readonly strata?: readonly Ramp[]
  readonly band?: number
  readonly dip?: number
  /** Nieve (u otra capa) sobre lo alto y las caras tendidas; `cover` 0–1 cuánta. */
  readonly cap?: Ramp
  readonly capTo?: number
  /** Hierba o musgo en las caras tendidas. */
  readonly moss?: Ramp
  readonly relief?: number
  readonly seed?: number
  /** Cárcavas verticales de la erosión (0–1). */
  readonly gully?: number
  /** Cuánto serpentean las crestas ladera abajo (0–1). */
  readonly ridge?: number
  readonly end?: EndO
}

/** Masa de terreno bajo el perfil `top(x)` hasta `base`, con relieve, facetas, estratos y capa superior. */
export function mass(p: Painter, x0: number, x1: number, top: (x: number) => number, base: number, r: Ramp, o: MassO = {}): void {
  const seed = o.seed ?? 1
  const facet = o.facet ?? 0
  const band = o.band ?? 6
  const rel = o.relief ?? 14
  p.begin()
  for (let x = Math.round(x0); x < x1; x++) {
    const ty = top(x)
    for (let y = Math.max(0, Math.round(ty)); y < base; y++) {
      const depth = y - ty
      // La cresta baja en zigzag: a un lado da la luz y al otro cae la sombra.
      const sx = x + (p.fbm(x, y, 22, seed + 40) - 0.5) * Math.min(70, depth * 1.7) * (o.ridge ?? 0.6)
      const slope = clamp((top(sx + 3) - top(sx - 3)) / 6, -1.6, 1.6)
      let l = -slope * 0.62 + p.relief(x, y, rel, seed) * 0.75
      if (facet > 0) {
        p.facet(x, y, facet, seed + 5, F)
        l += F.tilt * 0.42 - (F.crack ? 0.5 : 0)
      }
      if (o.gully) l += (p.noise(x + depth * 0.18, y * 0.16, 7, seed + 9) - 0.5) * 2 * o.gully
      if (depth < 1.5) l += 0.35
      let ra = r
      if (o.strata) {
        const s = Math.floor((y + (o.dip ?? 0) * x + p.noise(x, 0, 40, seed) * 5 + p.noise(x, y, 9, seed + 2) * 1.6) / band)
        const n = o.strata.length
        ra = o.strata[((s % n) + n) % n] ?? r
        if (Math.floor((y + 1 + (o.dip ?? 0) * x + p.noise(x, 0, 40, seed) * 5 + p.noise(x, y, 9, seed + 2) * 1.6) / band) !== s) l -= 0.35
      }
      if (o.cap && depth < (o.capTo ?? 14) * (0.45 + p.noise(x, y, 11, seed + 21) * 0.9) - Math.max(0, slope) * 3) {
        ra = o.cap
        l = l * 0.95 + 0.12
      } else if (o.moss && p.fbm(x, y, 16, seed + 27) + (l > 0 ? 0.12 : -0.12) - depth * 0.004 > 0.55) {
        ra = o.moss
        l = l * 0.7 + (hash(x, y, seed) - 0.5) * 0.4
      }
      p.put(x, y, tone(ra, l))
    }
  }
  p.end(o.end ?? { ink: 0, shadow: 0 })
}

/** Peñasco facetado apoyado en `base`, con musgo o nieve en lo alto. */
export function rock(p: Painter, cx: number, base: number, rx: number, h: number, r: Ramp, seed: number, o: { cap?: Ramp | undefined; facet?: number; end?: EndO; sharp?: number } = {}): void {
  const f = o.facet ?? clamp(rx * 0.55, 3, 11)
  const sharp = o.sharp ?? 2.4
  const lean = (hash(seed, 3) - 0.5) * 0.5
  // Silueta quebrada: dos perfiles de vértices al azar, uno por lado.
  const T = [0, 0.18, 0.42, 0.66, 0.86, 1] as const
  const side = (s: number): number[] => T.map((t, i) => rx * Math.pow(Math.max(0, 1 - Math.pow(t, sharp)), 0.6) * (0.84 + hash(i, seed, s) * 0.32) + (i === 5 ? rx * 0.16 : 0))
  const L = side(61)
  const R = side(67)
  const at = (v: number[], t: number): number => {
    for (let i = 1; i < T.length; i++) {
      const a = T[i - 1] ?? 0
      const b = T[i] ?? 1
      if (t <= b) return (v[i - 1] ?? 0) + ((v[i] ?? 0) - (v[i - 1] ?? 0)) * ((t - a) / (b - a))
    }
    return 0
  }
  p.begin()
  p.area(cx - rx * 1.3, base - h, cx + rx * 1.3, base, (x, y) => {
    const t = clamp((base - y) / h, 0, 1)
    const off = x - cx - lean * h * t * 0.5
    const half = at(off < 0 ? L : R, t)
    const dx = off / Math.max(1, half)
    if (Math.abs(dx) > 1) return null
    p.facet(x, y, f, seed, F)
    const ny = -clamp(t * 1.25 - 0.25, -0.2, 1)
    let l = dx * LX * 1.25 + ny * LY * 1.1 - 0.1 + F.tilt * 0.36 + p.relief(x, y, 6, seed) * 0.5
    if (F.crack) l -= 0.42
    if (t < 0.12) l -= 0.25
    if (o.cap && t > 0.62 + p.noise(x, y, 5, seed + 4) * 0.4 - (dx < 0 ? 0.08 : 0)) return tone(o.cap, l * 0.6 + 0.2)
    return tone(r, l)
  })
  p.end(o.end)
}

// ------------------------------------------------------------------ vegetación

export interface LeafO {
  /** Tamaño de la hoja o mata que se distingue (px). */
  readonly leaf?: number
  /** Irregularidad del borde (0–1). */
  readonly ragged?: number
  /** Motas de otro color (flores, frutos) y su densidad. */
  readonly dots?: Ramp
  readonly dotAmount?: number
  readonly end?: EndO
  /** Aplana la base. */
  readonly flat?: boolean
}

/** Mata de follaje: esfera achatada de hojas, con luz por racimo y borde desflecado. */
export function clump(p: Painter, cx: number, cy: number, rx: number, ry: number, r: Ramp, seed: number, o: LeafO = {}): void {
  const s = o.leaf ?? 4
  const rag = o.ragged ?? 0.42
  p.begin()
  p.area(cx - rx * 1.3 - 2, cy - ry * 1.3 - 2, cx + rx * 1.3 + 2, cy + ry * 1.3 + 2, (x, y) => {
    p.facet(x, y, s, seed, F)
    const id = (F.tilt + 1) / 2
    const dx = (x - cx) / rx
    let dy = (y - cy) / ry
    if (o.flat && dy > 0) dy *= 1.9
    const edge = 1 - rag * 0.55 + (p.noise(x, y, 6, seed) * 0.7 + id * 0.3) * rag * 1.35
    const d = Math.hypot(dx, dy) / edge
    if (d > 1) return null
    const z = Math.sqrt(1 - d * d)
    let l = dx * LX * 1.1 + dy * LY * 1.15 + z * LZ * 0.7 - 0.22
    l += (id - 0.5) * 0.62 + p.relief(x, y, 8, seed + 3) * 0.6
    if (F.crack) l -= 0.34
    if (o.dots && hash(Math.round(id * 9973), 5, seed + 71) < (o.dotAmount ?? 0.08)) return tone(o.dots, l + 0.35)
    return tone(r, l)
  })
  p.end(o.end)
}

/** Tronco o rama: tubo que se estrecha por una curva, con corteza de vetas. */
export function limb(p: Painter, pts: readonly (readonly [number, number])[], w0: number, w1: number, r: Ramp, seed: number, o: { bark?: number; end?: EndO; rings?: number; bare?: boolean } = {}): void {
  const bark = o.bark ?? 0.55
  if (!o.bare) p.begin()
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    if (a && b) total += Math.hypot(b[0] - a[0], b[1] - a[1])
  }
  let run = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    if (!a || !b) continue
    const len = Math.max(0.01, Math.hypot(b[0] - a[0], b[1] - a[1]))
    const nx = -(b[1] - a[1]) / len
    const ny = (b[0] - a[0]) / len
    const n = Math.ceil(len * 1.6)
    for (let k = 0; k <= n; k++) {
      const t = (run + (len * k) / n) / total
      const x = a[0] + ((b[0] - a[0]) * k) / n
      const y = a[1] + ((b[1] - a[1]) * k) / n
      const w = Math.max(0.5, (w0 + (w1 - w0) * t) / 2)
      const m = Math.ceil(w * 2.4)
      for (let j = -m; j <= m; j++) {
        const u = j / Math.max(1, m)
        const px = x + nx * u * w
        const py = y + ny * u * w
        const z = Math.sqrt(Math.max(0, 1 - u * u))
        let l = (nx * u * LX + ny * u * LY) * 1.2 + z * LZ * 0.75 - 0.28
        l += (hash(Math.round(u * w * 1.1) + 40, Math.floor((run + (len * k) / n) / 5 + hash(Math.round(u * w) + 9, seed) * 4), seed) - 0.5) * bark
        if (o.rings && Math.floor(run + (len * k) / n) % o.rings === 0) l -= 0.4
        p.put(px, py, tone(r, l))
      }
    }
    run += len
  }
  if (!o.bare) p.end(o.end)
}

/** Fronda pinnada: raquis en arco con folíolos que cuelgan. `ang` en radianes (−π/2 = hacia arriba). */
export function frond(p: Painter, x: number, y: number, ang: number, len: number, droop: number, r: Ramp, leaf = 6, bare = false): void {
  if (!bare) p.begin()
  let px = x
  let py = y
  const dir = Math.cos(ang) >= 0 ? 1 : -1
  for (let i = 0; i <= len; i++) {
    const t = i / len
    const a = ang + dir * droop * t * t
    px += Math.cos(a)
    py += Math.sin(a)
    const l = leaf * Math.sin(Math.min(1, t * 1.25 + 0.18) * Math.PI * 0.86) + 1
    const lit = Math.sin(a) < 0.2 ? 0.25 : -0.15
    for (const s of [-1, 1] as const) {
      const gap = i % 3 === (s > 0 ? 0 : 1) ? -0.55 : i % 3 === (s > 0 ? 1 : 2) ? 0.12 : 0
      const b = a + s * (1.05 - t * 0.35)
      for (let k = 0; k <= l; k++) p.put(px + Math.cos(b) * k, py + Math.sin(b) * k + (k * k) / 22, tone(r, (s * dir < 0 ? 0.42 : -0.3) + lit + gap - (k / l) * 0.2))
    }
    p.put(px, py, tone(r, 0.8 - t * 0.4))
  }
  if (!bare) p.end({ ink: 0.55, shadow: 0.12 })
}

/** Corona de frondas (palmera, cícada, helecho arborescente). */
export function crown(p: Painter, x: number, y: number, len: number, n: number, r: Ramp, seed: number, o: { leaf?: number; droop?: number; spread?: number } = {}): void {
  const spread = o.spread ?? 1
  const order: number[] = []
  // Primero las de atrás (casi verticales), después las de los lados.
  for (let i = 0; i < n; i++) order.push(i)
  order.sort((a, b) => Math.abs((a + 0.5) / n - 0.5) - Math.abs((b + 0.5) / n - 0.5))
  for (const i of order) {
    const t = (i + 0.5) / n
    const a = -Math.PI / 2 + (t - 0.5) * Math.PI * 1.25 * spread + (hash(i, seed) - 0.5) * 0.18
    frond(p, x, y, a, len * (0.82 + hash(i, seed + 5) * 0.3), (o.droop ?? 1.3) * (0.5 + Math.abs(t - 0.5) * 1.3), r, o.leaf ?? len * 0.24)
  }
}

/** Mata de hierba o carrizo: hojas curvas con luz en la punta. */
export function tuft(p: Painter, x: number, base: number, h: number, n: number, r: Ramp, seed: number, o: { spread?: number; end?: EndO; head?: Ramp; w?: number } = {}): void {
  p.begin()
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1)
    const lean = (t - 0.5) * 2 * (o.spread ?? 0.7) + (hash(i, seed) - 0.5) * 0.4
    const hh = h * (0.6 + hash(i, seed + 2) * 0.5) * (1 - Math.abs(t - 0.5) * 0.5)
    const x0 = x + (t - 0.5) * n * 1.1
    for (let k = 0; k <= hh; k++) {
      const q = k / hh
      const wx = x0 + lean * q * q * hh * 0.7
      p.put(wx, base - k, tone(r, -0.7 + q * 1.35 + (lean < 0 ? 0.15 : -0.1)))
      if ((o.w ?? 1) > 1 && q < 0.7) p.put(wx + 1, base - k, tone(r, -0.9 + q))
      if (o.head && q > 0.76 && q < 0.95 && i % 3 === 1) {
        p.put(wx, base - k, tone(o.head, 0.4))
        p.put(wx + 1, base - k, tone(o.head, -0.3))
      }
    }
  }
  p.end(o.end ?? { ink: 0.3, shadow: 0 })
}

/** Conífera: pisos de ramas caídas con agujas; `snow` las carga por arriba. */
export function conifer(p: Painter, x: number, base: number, h: number, w: number, r: Ramp, bark: Ramp, seed: number, snow?: Ramp): void {
  limb(p, [[x, base], [x, base - h * 0.9]], Math.max(2, w * 0.13), 1, bark, seed)
  const n = Math.max(4, Math.round(h / 8))
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const y = base - h * (0.13 + t * 0.78)
    const hw = (w / 2) * (1 - t * 0.86) * (0.9 + hash(i, seed) * 0.2)
    const th = (h / n) * 1.75
    p.begin()
    p.area(x - hw - 2, y - th, x + hw + 2, y + 5, (px, py) => {
      const dx = (px - x) / hw
      const ad = Math.abs(dx)
      if (ad > 1) return null
      const topY = y - th * (1 - ad) * (1 - ad * 0.25)
      const botY = y + ad * ad * 4 + (hash(Math.floor(px / 2), i, seed) - 0.5) * 4
      if (py < topY || py > botY) return null
      const q = (py - topY) / Math.max(1, botY - topY)
      if (snow && q < 0.32 + p.noise(px, py, 5, seed + i) * 0.3 && ad < 0.96) return tone(snow, 0.35 - dx * 0.5 - q * 0.6)
      return tone(r, -dx * 0.5 - q * 0.95 + 0.35 + (hash(px, Math.floor(py / 2), seed) - 0.5) * 0.7)
    })
    p.end({ ink: 0.55, shadow: 0.2 })
  }
}

// ------------------------------------------------------------------ suelo y agua

export interface GroundO {
  /** Capa de hierba, ceniza o nieve de arriba. */
  readonly turf?: Ramp
  readonly turfH?: number
  /** Briznas que sobresalen por encima del perfil. */
  readonly blades?: number
  readonly stones?: Ramp
  readonly stoneAmount?: number
  readonly strata?: readonly Ramp[]
  readonly seed?: number
  /** Senda pisada (y desde el perfil, alto) por donde anda el equipo. */
  readonly path?: { readonly y: number; readonly h: number; readonly r: Ramp }
}

/** Suelo en corte: capa viva arriba, senda, tierra con piedras enterradas y oscuridad hacia abajo. */
export function ground(p: Painter, top: (x: number) => number, y1: number, soil: Ramp, o: GroundO = {}): void {
  const seed = o.seed ?? 3
  const turfH = o.turfH ?? 5
  for (let x = -p.ox; x < p.w - p.ox; x++) {
    const ty = Math.round(top(x))
    if (o.turf && o.blades) {
      const b = Math.round(p.noise(x * 3, 0, 4, seed) * o.blades * (0.35 + p.noise(x, 9, 24, seed + 1)))
      for (let k = 1; k <= b; k++) p.put(x, ty - k, tone(o.turf, -0.1 + (k / b) * 0.9))
    }
    for (let y = ty; y < y1; y++) {
      const d = y - ty
      let l = p.relief(x, y, 9, seed) * 0.75 + (hash(x, y, seed) - 0.5) * 0.22 - (d / Math.max(1, y1 - ty)) * 0.55 + 0.1
      let ra = soil
      if (o.strata) ra = o.strata[Math.floor((d + p.noise(x, 0, 30, seed) * 4) / 4) % o.strata.length] ?? soil
      const edge = turfH + (p.noise(x, 3, 5, seed + 8) - 0.5) * 5
      if (o.turf && d < edge) {
        ra = o.turf
        l = 0.45 - (d / edge) * 0.9 + (p.noise(x, y, 3, seed + 4) - 0.5) * 0.9 + p.relief(x, 0, 20, seed) * 0.4
      } else if (o.turf && d < edge + 1.5) l -= 0.55
      if (o.path && d >= o.path.y && d < o.path.y + o.path.h + (p.noise(x, 5, 9, seed + 12) - 0.5) * 3) {
        ra = o.path.r
        const q = (d - o.path.y) / o.path.h
        l = 0.45 - q * 0.5 + (p.noise(x, y, 6, seed + 14) - 0.5) * 0.7 + (hash(x, y, seed + 6) - 0.5) * 0.25
      }
      p.put(x, y, tone(ra, l))
    }
  }
  if (o.stones) {
    const n = Math.round((o.stoneAmount ?? 0.05) * p.w)
    for (let i = 0; i < n; i++) {
      const x = hash(i, seed, 41) * p.w - p.ox
      const y = top(x) + turfH + 3 + hash(i, seed, 43) * Math.max(1, y1 - top(x) - turfH - 3)
      const rx = 1.4 + hash(i, seed, 47) * 3
      const ry = rx * 0.7
      for (let j = -Math.ceil(ry); j <= ry; j++) for (let k = -Math.ceil(rx); k <= rx; k++) {
        const q = (k / rx) ** 2 + (j / ry) ** 2
        if (q > 1) continue
        p.put(x + k, y + j, tone(o.stones, (-k / rx) * 0.45 - (j / ry) * 0.7 + 0.05))
      }
      p.line(x - rx + 1, y + ry + 1, x + rx, y + ry + 1, 1, soil[0], 0.5)
    }
  }
}

/** Lámina de agua: bandas de ondas que se aprietan hacia el horizonte, con destellos. */
export function water(p: Painter, x0: number, x1: number, y0: number, y1: number, r: Ramp, seed: number, o: { mirror?: number; glint?: RGB; calm?: number } = {}): void {
  const calm = o.calm ?? 1
  // Se lee el reflejo antes de pintar.
  for (let y = Math.round(y0); y < y1; y++) for (let x = Math.round(x0); x < x1; x++) {
    const d = (y - y0) / Math.max(1, y1 - y0)
    const n = p.noise(x * 0.5, y * (3.2 - d * 1.6), 8, seed) * 0.65 + p.noise(x, y * 2.4, 5, seed + 3) * 0.35
    let c = tone(r, (n - 0.5) * 1.7 * calm - d * 0.35 + 0.1)
    if (o.mirror) {
      const sy = 2 * y0 - y - 1 - (y - y0) * 0.35
      const sx = x + Math.round((n - 0.5) * 5 * calm)
      const m = p.get(sx, sy)
      if (m) c = mix(c, m, o.mirror * (1 - d * 0.45))
    }
    if (o.glint && n > 0.71 - d * 0.03) c = mix(c, o.glint, 0.75)
    p.put(x, y, c)
  }
}

/** Reparte `n` posiciones por el ancho con separación regular y un desplazamiento al azar. */
export function spread(w: number, n: number, rnd: Rand, jitter = 0.7): number[] {
  const out: number[] = []
  for (let i = 0; i < n; i++) out.push(((i + 0.5 + (rnd() - 0.5) * jitter) * w) / n)
  return out
}
