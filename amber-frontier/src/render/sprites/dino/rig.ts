import { M, type Mat } from './palette'
import { hash, type Across, type CommitO, type Pattern, type Raster, type TubeO } from './Raster'

/**
 * Esqueleto común de todos los planos: marcos locales (adelante, arriba), postura, patas articuladas, ojos,
 * cabezas, plumas, velas y púas. Las medidas de diseño son las del animal; el marco las lleva a píxeles.
 */

const RAD = Math.PI / 180

export interface Pose {
  /** Fase del paso 0–1 (−1: parado). También es la brazada o el aleteo de nadadores y voladores. */
  phase: number
  /** Respiración −1…1. */
  breathe: number
  /** Vaivén de la cola −1…1. */
  sway: number
  /** Cabeza arriba (grados). */
  headUp: number
  /** Apertura de la boca 0–1. */
  jaw: number
  /** Cabeza al suelo: 0 erguido, 1 bebiendo. */
  low: number
  blink: boolean
  /** Lleva comida en la boca. */
  food: boolean
  /** Volador posado, con las alas plegadas. */
  perched?: boolean
  // (L4·41) Ataques. Todo a 0 (y `wing` a null) es la postura normal.
  /** Cuello estirado hacia el rival 0–1, con la cabeza a `aim` grados. */
  reach: number
  aim: number
  /** Cabeceo del tronco en grados (positivo = se alza). */
  lean: number
  /** Agazapado 0–1 (los nadadores se encogen en S). */
  crouch: number
  /** Cola en arco: 1 en alto, −1 barriendo el suelo. */
  whip: number
  /** Garras adelante 0–1. */
  claw: number
  /** Patada al frente 0–1. */
  kick: number
  /** Ala fija −1 (abajo) … 1 (arriba); null = según la fase. */
  wing: number | null
  /** (L4·43) Individuo Alfa: penacho, púas largas y cicatrices de veteranía. */
  alpha?: boolean
}

/** Postura neutra: de pie, quieto. */
export const REST: Readonly<Pose> = { phase: -1, breathe: 0, sway: 0, headUp: 0, jaw: 0, low: 0, blink: false, food: false, reach: 0, aim: 0, lean: 0, crouch: 0, whip: 0, claw: 0, kick: 0, wing: null }

/** Cómo cae a lo ancho lo que se dibuja (ver `Raster.lane`); el grueso puede cambiar de un punto a otro (px). */
export interface AcrossO {
  readonly pair?: boolean
  readonly girth?: number
  readonly lean?: Across | null
  readonly thick?: number | Across
  readonly over?: number
}

/** Marco local: `f` hacia delante (el animal mira a la izquierda) y `u` hacia arriba. */
export class Frame {
  private readonly fx: number
  private readonly fy: number
  private readonly ux: number
  private readonly uy: number

  constructor(readonly r: Raster, readonly ox: number, readonly oy: number, readonly s: number, readonly a = 0) {
    const c = Math.cos(a * RAD)
    const n = Math.sin(a * RAD)
    this.fx = -c
    this.fy = -n
    this.ux = n
    this.uy = -c
  }

  X(f: number, u: number): number { return this.ox + (f * this.fx + u * this.ux) * this.s }
  Y(f: number, u: number): number { return this.oy + (f * this.fy + u * this.uy) * this.s }

  /** Marco hijo en (f, u) girado `a` grados (positivo = morro arriba) y escalado `k`. */
  sub(f: number, u: number, a: number, k = 1): Frame {
    return new Frame(this.r, this.X(f, u), this.Y(f, u), this.s * k, this.a + a)
  }

  /** Coordenadas locales de un punto de otro marco. */
  from(o: Frame, f: number, u: number): [number, number] {
    const dx = (o.X(f, u) - this.ox) / this.s
    const dy = (o.Y(f, u) - this.oy) / this.s
    return [dx * this.fx + dy * this.fy, dx * this.ux + dy * this.uy]
  }

  /** Avance y altura (en este marco) del punto (x, y) del perfil. */
  F(x: number, y: number): number { return ((x - this.ox) * this.fx + (y - this.oy) * this.fy) / this.s }
  U(x: number, y: number): number { return ((x - this.ox) * this.ux + (y - this.oy) * this.uy) / this.s }

  /** A lo ancho del animal, lo siguiente va a `z` del plano central (medidas de diseño). De perfil no se nota: cuenta al girarlo. */
  at(z = 0, o: AcrossO = {}): this {
    const { r, s } = this
    const t = o.thick
    r.lane = z * s
    r.girth = o.girth ?? r.build
    r.pair = o.pair === true
    r.lean = o.lean ?? null
    r.thick = t === undefined ? 1 : typeof t === 'number' ? Math.max(0.8, t * s) : t
    r.over = o.over ?? 0
    r.warp = null
    return this
  }

  /** Después de `at`: al girarlo, el miembro que nace en (f, u) se abre hacia fuera hasta `deg` grados. */
  swing(f: number, u: number, deg: number): this {
    const { r } = this
    if (!r.turned) return this
    const a = deg * RAD * Math.min(1, r.facing * 1.4)
    const c = Math.cos(a)
    const n = Math.sin(a) * (r.lane < 0 ? -1 : 1)
    const x0 = this.X(f, u)
    const y0 = this.Y(f, u)
    const z0 = r.lane
    r.warp = (x, y, out) => {
      const dx = x - x0
      const dy = y - y0
      out.x = x0 + dx * c
      out.y = y0 + dy * c
      out.z = z0 + Math.sqrt(dx * dx + dy * dy) * n
    }
    return this
  }

  /** Para `lean`: lo que se aleja de (f, u) se abre hacia fuera `k` veces esa distancia. */
  spread(f: number, u: number, k: number): Across {
    const x0 = this.X(f, u)
    const y0 = this.Y(f, u)
    return (x, y) => Math.hypot(x - x0, y - y0) * k
  }

  tube(p: readonly number[], m: Mat, o: TubeO = {}): this {
    const q: number[] = []
    for (let i = 0; i + 2 < p.length; i += 3) {
      const f = p[i] ?? 0
      const u = p[i + 1] ?? 0
      q.push(this.X(f, u), this.Y(f, u), (p[i + 2] ?? 0) * this.s)
    }
    this.r.tube(q, m, o)
    return this
  }

  poly(p: readonly number[], m: Mat, tone: number | ((x: number, y: number) => number) = 2, open = false, matAt?: (x: number, y: number) => Mat): this {
    const q: number[] = []
    for (let i = 0; i + 1 < p.length; i += 2) {
      const f = p[i] ?? 0
      const u = p[i + 1] ?? 0
      q.push(this.X(f, u), this.Y(f, u))
    }
    this.r.poly(q, m, tone, open, matAt)
    return this
  }

  put(f: number, u: number, m: Mat, tone = 2, only = true): this {
    this.r.put(this.X(f, u), this.Y(f, u), m, tone, only)
    return this
  }

  line(fa: number, ua: number, fb: number, ub: number, m: Mat, tone = 2, only = true): this {
    this.r.line(this.X(fa, ua), this.Y(fa, ua), this.X(fb, ub), this.Y(fb, ub), m, tone, only)
    return this
  }

  done(o: CommitO = {}): this {
    this.r.commit(o)
    return this
  }
}

/** Punto de una espina (tripletas f, u, r) en t 0–1: [f, u, r, tangente f, tangente u]. */
export function along(p: readonly number[], t: number): [number, number, number, number, number] {
  const n = Math.floor(p.length / 3)
  const at = (i: number, k: number): number => p[Math.max(0, Math.min(n - 1, i)) * 3 + k] ?? 0
  const q = Math.max(0, Math.min(0.9999, t)) * (n - 1)
  const s = Math.floor(q)
  const v = q - s
  const v2 = v * v
  const v3 = v2 * v
  const c = (k: number): number => 0.5 * (2 * at(s, k) + (at(s + 1, k) - at(s - 1, k)) * v + (2 * at(s - 1, k) - 5 * at(s, k) + 4 * at(s + 1, k) - at(s + 2, k)) * v2 + (3 * at(s, k) - at(s - 1, k) - 3 * at(s + 1, k) + at(s + 2, k)) * v3)
  const d = (k: number): number => 0.5 * (at(s + 1, k) - at(s - 1, k) + 2 * (2 * at(s - 1, k) - 5 * at(s, k) + 4 * at(s + 1, k) - at(s + 2, k)) * v + 3 * (3 * at(s, k) - at(s - 1, k) - 3 * at(s + 1, k) + at(s + 2, k)) * v2)
  const e = v2 * (3 - 2 * v)
  const tf = d(0)
  const tu = d(1)
  const l = Math.hypot(tf, tu) || 1
  return [c(0), c(1), at(s, 2) + (at(s + 1, 2) - at(s, 2)) * e, tf / l, tu / l]
}

// ---------------------------------------------------------------- Alfa

/** (L4·43) Cicatriz: surco claro en diagonal con su sombra debajo, solo sobre lo ya dibujado. */
export function scar(fr: Frame, f: number, u: number, len: number, ang: number): void {
  const n = Math.max(3, Math.round(len * fr.s))
  const a = ang * RAD
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1) - 0.5) * len
    const bow = Math.sin((i / (n - 1)) * Math.PI) * len * 0.1
    const x = fr.X(f + Math.cos(a) * t - Math.sin(a) * bow, u + Math.sin(a) * t + Math.cos(a) * bow)
    const y = fr.Y(f + Math.cos(a) * t - Math.sin(a) * bow, u + Math.sin(a) * t + Math.cos(a) * bow)
    fr.r.shade(x + 1, y + 1, -2)
    fr.r.put(x, y, M.belly, i === 0 || i === n - 1 ? 1 : 3, true)
  }
}

/**
 * (L4·43) Cresta del Alfa: hilera de púas largas de color vivo, echadas hacia atrás y con la punta de otro
 * tono, de `from` a `to` de la espina. La más larga queda en el centro.
 */
export function crest(fr: Frame, spine: readonly number[], from: number, to: number, len: number, step = 3): void {
  const [f0, u0] = along(spine, from)
  const [f1, u1] = along(spine, to)
  const n = Math.max(4, Math.round((Math.hypot(f1 - f0, u1 - u0) * fr.s) / step))
  const w = Math.max(0.9 / fr.s, len * 0.075)
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const [f, u, r, tf, tu] = along(spine, from + (to - from) * t)
    const l = len * (0.5 + 0.5 * Math.sin(Math.PI * (0.12 + t * 0.8))) * (i % 2 ? 0.82 : 1)
    const bf = f - tu * r * 0.7
    const bu = u + tf * r * 0.7
    const ef = bf - tu * (r * 0.3 + l) - tf * l * 0.62
    const eu = bu + tf * (r * 0.3 + l) - tu * l * 0.62
    const mf = (bf + ef) / 2 - tu * l * 0.1
    const mu = (bu + eu) / 2 + tf * l * 0.1
    fr.tube([bf, bu, w * 1.5, mf, mu, w * 1.15, ef, eu, w * 0.4], M.accent, { shift: i % 2 ? -1 : 1 })
    fr.tube([mf + (ef - mf) * 0.45, mu + (eu - mu) * 0.45, w * 0.95, ef, eu, w * 0.45], M.accent2, { shift: i % 2 ? 0 : 1 })
  }
  fr.done()
}

// ---------------------------------------------------------------- piel y plumas

/** Mechones sobre el contorno: la silueta queda emplumada en lugar de lisa (misma pieza que el cuerpo). */
export function fuzz(fr: Frame, spine: readonly number[], from: number, to: number, len: number, m: Mat, step = 3.2, belly = true): void {
  let total = 0
  for (let i = 3; i + 2 < spine.length; i += 3) total += Math.hypot((spine[i] ?? 0) - (spine[i - 3] ?? 0), (spine[i + 1] ?? 0) - (spine[i - 2] ?? 0))
  const n = Math.max(3, Math.round(((to - from) * total * fr.s) / step))
  for (let i = 0; i <= n; i++) {
    const [f, u, r, tf, tu] = along(spine, from + ((to - from) * i) / n)
    // Normal hacia el lomo.
    const nf = -tu
    const nu = tf
    const k = 0.7 + hash(i, 3) * 0.6
    const l = (len * k) / fr.s
    fr.tube([f + nf * r * 0.8, u + nu * r * 0.8, 1.6 / fr.s, f + nf * (r + l * 0.6) - tf * l, u + nu * (r + l * 0.6) - tu * l, 0.6 / fr.s], m, { shift: i % 2 })
    if (belly && i % 2 === 0) fr.tube([f - nf * r * 0.8, u - nu * r * 0.8, 1.5 / fr.s, f - nf * (r + l * 0.35) - tf * l, u - nu * (r + l * 0.35) - tu * l, 0.6 / fr.s], m, { shift: -1 })
  }
}

/** Pluma larga con raquis: `ang` en grados dentro del marco (0 = delante, 180 = atrás). */
export function plume(fr: Frame, f: number, u: number, ang: number, len: number, w: number, m: Mat, o: { tip?: Mat | undefined; shift?: number; bend?: number } = {}): void {
  const a = ang * RAD
  const b = (ang + (o.bend ?? 0)) * RAD
  const mf = f + Math.cos(a) * len * 0.5
  const mu = u + Math.sin(a) * len * 0.5
  const ef = mf + Math.cos(b) * len * 0.5
  const eu = mu + Math.sin(b) * len * 0.5
  fr.tube([f, u, w * 0.7, mf, mu, w, ef, eu, w * 0.55], m, { shift: o.shift ?? 0 })
  if (o.tip) fr.tube([mf + (ef - mf) * 0.62, mu + (eu - mu) * 0.62, w * 0.95, ef, eu, w * 0.6], o.tip, { shift: o.shift ?? 0 })
}

/** Abanico de plumas a lo largo del borde (f0,u0)–(f1,u1), de `ang0` a `ang1`. */
export function fan(fr: Frame, f0: number, u0: number, f1: number, u1: number, n: number, len0: number, len1: number, ang0: number, ang1: number, w: number, m: Mat, tip?: Mat): void {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1)
    plume(fr, f0 + (f1 - f0) * t, u0 + (u1 - u0) * t, ang0 + (ang1 - ang0) * t, len0 + (len1 - len0) * t, w, m, { tip, shift: i % 2 === 0 ? 0 : -1 })
  }
}

/** Vela dorsal entre dos puntos de la espina. `height(t)` en unidades de diseño; costillas cada `rib` px. */
export function sail(fr: Frame, spine: readonly number[], from: number, to: number, height: (t: number) => number, m: Mat, top: Mat, ribs: number, lean = 0): void {
  const n = 22
  const base: [number, number][] = []
  const tip: [number, number][] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const [f, u, r, tf, tu] = along(spine, from + (to - from) * t)
    const nf = -tu - tf * lean
    const nu = tf - tu * lean
    base.push([f - tu * r * 0.5, u + tf * r * 0.5])
    const h = height(t)
    tip.push([f + nf * (r + h), u + nu * (r + h)])
  }
  const pts: number[] = []
  for (const b of base) pts.push(b[0], b[1])
  for (let i = tip.length - 1; i >= 0; i--) pts.push(tip[i]?.[0] ?? 0, tip[i]?.[1] ?? 0)
  // Banda clara hacia el borde y tono más oscuro junto al lomo.
  const edge: number[] = []
  for (const q of tip) edge.push(fr.X(q[0], q[1]), fr.Y(q[0], q[1]))
  const near = (x: number, y: number): number => {
    let best = 1e9
    for (let i = 0; i + 1 < edge.length; i += 2) best = Math.min(best, Math.hypot((edge[i] ?? 0) - x, (edge[i + 1] ?? 0) - y))
    return best
  }
  const hMax = Math.max(4, height(0.5) * fr.s)
  fr.at(0, { thick: 0.7 })
  fr.poly(pts, m, (x, y) => { const d = near(x, y) / hMax; return d < 0.22 ? 3 : d < 0.62 ? 2 : 1 }, false, (x, y) => (near(x, y) < hMax * 0.3 + hash(x >> 2, 1) * 3 ? top : m))
  fr.done()
  // Espinas neurales: línea oscura con luz al lado.
  for (let i = 1; i < ribs; i++) {
    const q = Math.round((i / ribs) * n)
    const b = base[q]
    const e = tip[q]
    if (!b || !e) continue
    const k = 0.9
    const xa = fr.X(b[0], b[1]), ya = fr.Y(b[0], b[1]), xb = fr.X(b[0] + (e[0] - b[0]) * k, b[1] + (e[1] - b[1]) * k), yb = fr.Y(b[0] + (e[0] - b[0]) * k, b[1] + (e[1] - b[1]) * k)
    const steps = Math.max(1, Math.ceil(Math.hypot(xb - xa, yb - ya)))
    for (let j = 0; j <= steps; j++) {
      const x = xa + ((xb - xa) * j) / steps
      const y = ya + ((yb - ya) * j) / steps
      fr.r.shade(x, y, -1)
      fr.r.shade(x - 1, y, 1)
    }
  }
}

/** Fila de púas, escudos o placas sobre el lomo. */
export function ridge(fr: Frame, spine: readonly number[], from: number, to: number, n: number, height: (t: number) => number, width: number, m: Mat, kind: 'spike' | 'scute' | 'plate' = 'spike', lean = 0.35): void {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1)
    const [f, u, r, tf, tu] = along(spine, from + (to - from) * t)
    const nf = -tu
    const nu = tf
    const h = height(t)
    const w = width * (kind === 'plate' ? 0.55 + (h / Math.max(1, height(0.5))) * 0.45 : 1)
    const bf = f + nf * r * 0.8
    const bu = u + nu * r * 0.8
    const top = r * 0.2 + h
    if (kind === 'plate') {
      const y0 = fr.Y(bf, bu)
      const span = Math.max(1, top * fr.s)
      fr.poly([
        bf - tf * w * 0.35, bu - tu * w * 0.35,
        bf - tf * w * 0.85 + nf * top * 0.45, bu - tu * w * 0.85 + nu * top * 0.45,
        bf - tf * w * 0.25 + nf * top, bu - tu * w * 0.25 + nu * top,
        bf + tf * w * 0.7 + nf * top * 0.5, bu + tu * w * 0.7 + nu * top * 0.5,
        bf + tf * w * 0.4, bu + tu * w * 0.4,
      ], m, (x, y) => { const k = (y0 - y) / span; return (k > 0.72 ? 3 : k > 0.3 ? 2 : 1) + ((x * 3 + y) % 7 === 0 ? -1 : 0) })
    } else if (kind === 'scute') {
      fr.tube([bf - tf * w, bu - tu * w, 0.8, bf + nf * h * 0.5, bu + nu * h * 0.5, Math.max(0.8, h * 0.55), bf + tf * w, bu + tu * w, 0.8], m)
    } else {
      fr.tube([bf, bu, w, bf + nf * top * 0.55 - tf * h * lean * 0.5, bu + nu * top * 0.55 - tu * h * lean * 0.5, w * 0.62, bf + nf * top - tf * h * lean, bu + nu * top - tu * h * lean, 0.4], m)
    }
    fr.done()
  }
}

/** Escudos óseos en hileras sobre los flancos. */
export function osteoderms(fr: Frame, spine: readonly number[], from: number, to: number, cols: number, rows: readonly number[], size: number, m: Mat): void {
  for (const [ri, side] of rows.entries()) {
    for (let i = 0; i < cols; i++) {
      const [f, u, r, tf, tu] = along(spine, from + ((to - from) * (i + (ri % 2) * 0.5)) / cols)
      const x = Math.round(fr.X(f - tu * r * side, u + tf * r * side))
      const y = Math.round(fr.Y(f - tu * r * side, u + tf * r * side))
      if (fr.r.matAt(x, y) === 0) continue
      const s = Math.max(1, Math.round(size * fr.s))
      for (let yy = -s; yy <= s; yy++) for (let xx = -s; xx <= s; xx++) {
        const d = Math.abs(xx) + Math.abs(yy)
        if (d > s + (s > 1 ? 1 : 0)) continue
        fr.r.put(x + xx, y + yy, m, d > s ? 0 : yy < 0 || (yy === 0 && xx <= 0) ? 3 : 1, true)
      }
      fr.r.shade(x, y + s + 1, -1)
    }
  }
}

// ---------------------------------------------------------------- patas

/** Trayectoria del pie: apoyo hacia atrás y vuelta por el aire. Devuelve [avance, altura]. */
export function step(phase: number, reach: number, lift: number): [number, number] {
  if (phase < 0) return [0, 0]
  const p = ((phase % 1) + 1) % 1
  if (p < 0.55) return [reach * (1 - (p / 0.55) * 2), 0]
  const t = (p - 0.55) / 0.45
  return [reach * (t * 2 - 1), Math.sin(t * Math.PI) * lift]
}

export interface LegO {
  /** Grosor relativo del muslo. */
  readonly w: number
  readonly foot: 'claw' | 'hoof' | 'pillar' | 'paw'
  readonly sickle?: boolean | undefined
  readonly fuzz?: boolean | undefined
  readonly pat?: Pattern | undefined
}

/** Pata trasera digitígrada (terópodos, aves y ornitópodos). */
export function digitLeg(fr: Frame, hf: number, hu: number, phase: number, rest: number, o: LegO, far: boolean, reach = 0.32, kick = 0): void {
  const L = hu
  const m = far ? M.far : M.body
  const [sf, lift] = step(phase, L * reach, L * 0.2)
  const ff = hf + sf + (phase < 0 ? rest * L : 0)
  const hoof = o.foot === 'hoof'
  // Patada: la pata entera pasa delante, con la garra por alto.
  const kf = lerp(hf + L * 0.2 + (ff - hf) * 0.35, hf + L * 0.42, kick)
  const ku = lerp(L * 0.56 + lift * 0.35, L * 0.9, kick)
  const af = lerp(ff - L * 0.17 - lift * 0.35, hf + L * 0.66, kick)
  const au = lerp(L * 0.28 + lift, L * 0.7, kick)
  const bf = lerp(ff + L * 0.02, hf + L * 0.9, kick)
  const bu = lerp(L * 0.055 + lift * 0.85, L * 0.62, kick)
  const w = o.w
  if (o.fuzz) {
    for (let i = 0; i < 4; i++) {
      const t = i / 3
      const q = hf + (kf - hf) * t - L * (0.14 - t * 0.04) * w
      fr.tube([q + 1, L * (0.86 - t * 0.3), 1.6, q - L * 0.06, L * (0.72 - t * 0.3), 0.6], m, { shift: -1 })
    }
  }
  fr.tube([hf - L * 0.02, hu, L * 0.2 * w, hf + L * 0.1 + (ff - hf) * 0.15, L * 0.78 + lift * 0.15, L * 0.175 * w, kf, ku, L * 0.095 * w, af + L * 0.02, au + L * 0.05, L * 0.055 * (0.6 + w * 0.4), af + L * 0.06, au - L * 0.1, L * 0.045 * (0.6 + w * 0.4), bf, bu, L * 0.05 * (0.6 + w * 0.4)], m, { openTo: far ? -1 : 0.34, pat: o.pat, patMat: M.pat })
  // Dedos: uno largo adelante, otro más corto y el espolón.
  const toe = L * (hoof ? 0.13 : 0.19)
  const tr = L * (hoof ? 0.055 : 0.036)
  fr.tube([bf - L * 0.05, bu - 0.2, tr * 0.9, bf + toe * 0.55, bu - L * 0.012, tr * 1.1, bf + toe, bu - L * 0.02, tr * 0.85], m)
  fr.done({ ao: !far })
  const cl = far ? M.farHorn : M.horn
  const cx = fr.X(bf + toe, 0)
  const cy = fr.Y(0, bu - L * 0.02) + Math.max(0, tr * fr.s * 0.4)
  if (hoof) {
    fr.r.put(cx, cy, cl, 1, false); fr.r.put(cx + 1, cy, cl, 2, false); fr.r.put(cx, cy - 1, cl, 2, false)
  } else {
    fr.r.put(cx - 1, cy, cl, 1, false); fr.r.put(cx, cy, cl, 3, false)
    fr.r.put(fr.X(bf + toe * 0.45, 0), cy, cl, 3, true)
  }
  if (o.sickle) {
    const sx = fr.X(bf + toe * 0.3, 0)
    const sy = fr.Y(0, bu + L * 0.07)
    fr.r.put(sx, sy, cl, 3, false); fr.r.put(sx - 1, sy - 1, cl, 4, false); fr.r.put(sx - 2, sy - 1, cl, 3, false); fr.r.put(sx - 2, sy, cl, 1, false)
  }
}

/** Pata columnar (saurópodos, ceratopsios, tireóforos…): `front` dobla el codo hacia atrás. */
export function pillarLeg(fr: Frame, hf: number, hu: number, phase: number, rest: number, w: number, far: boolean, front: boolean, nails = 3, reach = 0.24, pat?: Pattern): void {
  const L = hu
  const m = far ? M.far : M.body
  const [sf, lift] = step(phase, L * reach, L * 0.14)
  const ff = hf + sf + (phase < 0 ? rest * L : 0)
  const bend = (front ? -0.09 : 0.09) * L
  const r = L * 0.15 * w
  const foot = r * 1.02
  fr.tube([hf, hu, r * 1.5, hf + bend * 0.5 + sf * 0.2, L * 0.74 + lift * 0.2, r * 1.32, hf + bend + sf * 0.5, L * 0.48 + lift * 0.5, r * 0.98, ff - bend * 0.15, L * 0.2 + lift, r * 0.84, ff + r * 0.12, foot * 0.7 + lift, foot], m, { openTo: far ? -1 : 0.3, pat, patMat: M.pat })
  fr.done({ ao: !far })
  const cl = far ? M.farHorn : M.horn
  const y = Math.min(fr.r.floor, fr.Y(0, lift))
  for (let i = 0; i < nails; i++) {
    const x = fr.X(ff + r * 0.12 + foot * (0.92 - i * 0.62), 0)
    fr.r.put(x, y, cl, 2, true); fr.r.put(x, y - 1, cl, 3, true)
  }
}

/** Pata de reptil a gatas: codo afuera y pie plano con dedos. */
export function sprawlLeg(fr: Frame, hf: number, hu: number, phase: number, rest: number, w: number, far: boolean, front: boolean): void {
  const L = hu
  const m = far ? M.far : M.body
  const [sf, lift] = step(phase, L * 0.42, L * 0.2)
  const ff = hf + sf + (phase < 0 ? rest * L : 0) + L * (front ? 0.14 : 0.02)
  const r = L * 0.17 * w
  const bend = front ? -0.26 : 0.3
  fr.tube([hf, hu, r * 1.5, hf + L * bend * 0.8 + sf * 0.3, L * 0.62 + lift * 0.4, r * 1.2, ff - L * 0.06, L * 0.2 + lift, r * 0.8, ff + L * 0.04, r * 0.6 + lift, r * 0.72], m, { openTo: far ? -1 : 0.28 })
  fr.tube([ff - L * 0.1, r * 0.5 + lift, r * 0.62, ff + L * 0.16, r * 0.42 + lift, r * 0.5, ff + L * 0.3, r * 0.34 + lift, r * 0.34], m)
  fr.done({ ao: !far })
  const cl = far ? M.farHorn : M.horn
  const y = Math.min(fr.r.floor, fr.Y(0, lift))
  const x = fr.X(ff + L * 0.3, 0)
  fr.r.put(x - 1, y, cl, 2, false); fr.r.put(x, y, cl, 3, true); fr.r.put(x + 3, y, cl, 3, true)
}

// ---------------------------------------------------------------- ojos

/** Mapas de ojo: d contorno, w brillo, k pupila, i iris. Miran a la izquierda. */
const EYES: Readonly<Record<1 | 2 | 3 | 4, readonly string[]>> = {
  1: ['dd', 'wd'],
  2: ['.dd.', 'dwkd', 'dkid', '.dd.'],
  3: ['.ddd.', 'dwkid', 'dkkid', 'diiid', '.ddd.'],
  4: ['.dddd.', 'dwwkid', 'dwkkid', 'dkkkid', 'diiiid', '.dddd.'],
}

export type EyeSize = 1 | 2 | 3 | 4

export function eye(fr: Frame, f: number, u: number, size: EyeSize, blink: boolean, lid: Mat = M.body): void {
  const map = EYES[size]
  const w = map[0]?.length ?? 1
  const x0 = Math.round(fr.X(f, u) - w / 2)
  const y0 = Math.round(fr.Y(f, u) - map.length / 2)
  const mid = Math.floor(map.length / 2)
  fr.r.decal(x0, y0, w, map.length, (x, y) => {
    const c = map[y]?.[x]
    if (!c || c === '.') return 0
    if (blink) return y === mid ? M.pupil * 8 + 2 : lid * 8 + (y < mid ? 1 : 2)
    if (c === 'd') return M.pupil * 8 + 2
    if (c === 'w') return M.white * 8 + 3
    if (c === 'k') return M.pupil * 8 + 1
    return M.iris * 8 + (y >= map.length - 2 ? 3 : 2)
  })
}

// ---------------------------------------------------------------- cabezas

/** Perfil de cráneo o mandíbula: puntos (avance × largo, altura × fondo, radio × fondo). */
type Prof = readonly number[]

export type HeadKind = 'tyrant' | 'allo' | 'abeli' | 'spino' | 'raptor' | 'compy' | 'ostrich' | 'ovi' | 'theri' | 'duck' | 'iguana' | 'dome' | 'parrot' | 'horned' | 'sauro' | 'diplo' | 'stego' | 'tank' | 'croc' | 'raui' | 'bird' | 'dicyno' | 'gorgon' | 'pely' | 'edapho' | 'parei' | 'dinoceph' | 'amphib' | 'boomerang'

interface HeadShape {
  readonly skull: Prof
  readonly jaw: Prof
  /** Articulación de la mandíbula (avance, altura) y apertura máxima en grados. */
  readonly joint: readonly [number, number]
  readonly gape: number
  readonly eye: readonly [number, number]
  readonly teeth?: readonly [number, number, number]
  readonly beak?: number
  readonly nostril?: readonly [number, number]
  /** Abertura en reposo 0–1 (los depredadores enseñan los dientes). */
  readonly rest?: number
}

const HEADS: Readonly<Record<HeadKind, HeadShape>> = {
  tyrant: { skull: [-0.08, 0.02, 0.42, 0.16, 0.07, 0.5, 0.42, 0.02, 0.41, 0.72, -0.04, 0.33, 0.9, -0.09, 0.25], jaw: [-0.02, 0, 0.2, 0.42, -0.1, 0.21, 0.86, -0.04, 0.13], joint: [0.06, -0.34], gape: 30, eye: [0.22, 0.2], teeth: [0.34, 0.95, 3], nostril: [0.9, 0.04], rest: 0.2 },
  allo: { skull: [-0.08, 0.02, 0.38, 0.15, 0.05, 0.44, 0.45, 0, 0.36, 0.74, -0.05, 0.29, 0.93, -0.11, 0.2], jaw: [-0.02, 0, 0.17, 0.42, -0.07, 0.17, 0.88, -0.03, 0.1], joint: [0.06, -0.31], gape: 32, eye: [0.2, 0.17], teeth: [0.34, 0.95, 2], nostril: [0.9, 0], rest: 0.18 },
  abeli: { skull: [-0.08, 0.04, 0.44, 0.2, 0.1, 0.52, 0.5, 0.06, 0.47, 0.76, -0.02, 0.36, 0.88, -0.08, 0.28], jaw: [-0.02, 0, 0.15, 0.45, -0.05, 0.15, 0.86, 0.02, 0.1], joint: [0.06, -0.36], gape: 28, eye: [0.24, 0.24], teeth: [0.36, 0.93, 2], nostril: [0.88, 0.06], rest: 0.18 },
  spino: { skull: [-0.06, 0.03, 0.38, 0.12, 0.05, 0.42, 0.34, -0.04, 0.29, 0.58, -0.1, 0.2, 0.82, -0.12, 0.16, 0.96, -0.12, 0.19], jaw: [-0.02, 0, 0.15, 0.45, -0.03, 0.13, 0.8, 0, 0.1, 0.94, 0, 0.13], joint: [0.04, -0.3], gape: 26, eye: [0.13, 0.18], teeth: [0.26, 0.98, 2], nostril: [0.5, -0.02], rest: 0.2 },
  raptor: { skull: [-0.06, 0.03, 0.38, 0.14, 0.05, 0.42, 0.42, -0.02, 0.31, 0.72, -0.07, 0.23, 0.94, -0.12, 0.15], jaw: [-0.02, 0, 0.14, 0.45, -0.03, 0.13, 0.88, 0.02, 0.08], joint: [0.06, -0.28], gape: 30, eye: [0.22, 0.12], teeth: [0.4, 0.94, 1], nostril: [0.88, -0.03], rest: 0.15 },
  compy: { skull: [-0.04, 0.02, 0.4, 0.2, 0.04, 0.43, 0.5, -0.04, 0.3, 0.88, -0.12, 0.16], jaw: [0, 0, 0.13, 0.5, 0, 0.11, 0.86, 0.02, 0.07], joint: [0.08, -0.28], gape: 28, eye: [0.26, 0.1], nostril: [0.84, -0.04], rest: 0.1 },
  ostrich: { skull: [-0.02, 0.04, 0.42, 0.22, 0.05, 0.44, 0.5, -0.06, 0.28, 0.92, -0.16, 0.13], jaw: [0, 0, 0.12, 0.5, 0.01, 0.1, 0.9, 0.03, 0.07], joint: [0.08, -0.26], gape: 22, eye: [0.26, 0.1], beak: 0.52, nostril: [0.6, 0.02] },
  ovi: { skull: [-0.04, 0.02, 0.42, 0.22, 0.06, 0.46, 0.5, 0, 0.4, 0.74, -0.08, 0.3], jaw: [0, 0, 0.16, 0.4, -0.02, 0.17, 0.66, 0.04, 0.12], joint: [0.08, -0.3], gape: 26, eye: [0.28, 0.1], beak: 0.58, nostril: [0.62, 0.12] },
  theri: { skull: [-0.04, 0.02, 0.38, 0.2, 0.03, 0.4, 0.55, -0.05, 0.29, 0.88, -0.12, 0.2], jaw: [0, 0, 0.13, 0.5, 0, 0.13, 0.82, 0.02, 0.1], joint: [0.08, -0.28], gape: 22, eye: [0.24, 0.12], beak: 0.74, nostril: [0.72, 0] },
  duck: { skull: [-0.06, 0, 0.42, 0.16, 0.03, 0.46, 0.44, -0.04, 0.35, 0.7, -0.14, 0.24, 0.92, -0.22, 0.2, 1.02, -0.27, 0.16], jaw: [-0.02, 0, 0.18, 0.42, -0.02, 0.17, 0.82, -0.02, 0.12], joint: [0.08, -0.32], gape: 20, eye: [0.2, 0.16], beak: 0.76, nostril: [0.74, -0.04] },
  iguana: { skull: [-0.06, 0, 0.42, 0.16, 0.03, 0.46, 0.46, -0.02, 0.37, 0.74, -0.1, 0.28, 0.92, -0.16, 0.21], jaw: [-0.02, 0, 0.18, 0.42, -0.02, 0.17, 0.82, 0, 0.12], joint: [0.08, -0.32], gape: 20, eye: [0.2, 0.16], beak: 0.82, nostril: [0.78, 0] },
  dome: { skull: [-0.04, 0, 0.42, 0.2, 0.02, 0.45, 0.5, -0.08, 0.31, 0.84, -0.16, 0.2], jaw: [0, 0, 0.14, 0.45, 0, 0.13, 0.78, 0.02, 0.09], joint: [0.08, -0.3], gape: 22, eye: [0.28, 0.02], beak: 0.78, nostril: [0.74, -0.06] },
  parrot: { skull: [-0.06, 0, 0.42, 0.2, 0.04, 0.46, 0.52, 0, 0.38, 0.8, -0.08, 0.27], jaw: [0, 0, 0.18, 0.4, 0, 0.17, 0.7, 0.03, 0.12], joint: [0.08, -0.32], gape: 24, eye: [0.24, 0.14], beak: 0.66, nostril: [0.66, 0.12] },
  horned: { skull: [-0.1, 0.02, 0.4, 0.16, 0.05, 0.43, 0.48, -0.02, 0.37, 0.76, -0.1, 0.27, 0.95, -0.2, 0.17], jaw: [-0.02, 0, 0.17, 0.4, -0.02, 0.17, 0.78, 0.03, 0.1], joint: [0.06, -0.33], gape: 22, eye: [0.24, 0.16], beak: 0.78, nostril: [0.72, 0] },
  sauro: { skull: [-0.04, 0, 0.42, 0.22, 0.08, 0.47, 0.5, -0.02, 0.37, 0.84, -0.09, 0.3], jaw: [0, 0, 0.16, 0.45, -0.01, 0.16, 0.78, 0, 0.13], joint: [0.08, -0.31], gape: 24, eye: [0.24, 0.12], nostril: [0.42, 0.3] },
  diplo: { skull: [-0.04, 0, 0.38, 0.2, 0.04, 0.42, 0.55, -0.06, 0.31, 0.92, -0.13, 0.25], jaw: [0, 0, 0.14, 0.5, 0, 0.14, 0.86, 0.01, 0.12], joint: [0.08, -0.29], gape: 22, eye: [0.22, 0.12], nostril: [0.36, 0.26] },
  stego: { skull: [-0.06, 0, 0.4, 0.24, 0.02, 0.41, 0.58, -0.06, 0.3, 0.94, -0.16, 0.2], jaw: [0, 0, 0.14, 0.5, 0, 0.13, 0.86, 0.02, 0.09], joint: [0.08, -0.29], gape: 20, eye: [0.26, 0.1], beak: 0.8, nostril: [0.74, 0] },
  tank: { skull: [-0.1, 0.02, 0.44, 0.2, 0.05, 0.47, 0.54, 0, 0.4, 0.86, -0.09, 0.3], jaw: [0, 0, 0.17, 0.45, -0.01, 0.15, 0.78, 0.02, 0.1], joint: [0.08, -0.33], gape: 20, eye: [0.28, 0.1], beak: 0.82, nostril: [0.82, 0.02] },
  croc: { skull: [-0.06, 0.04, 0.38, 0.1, 0.08, 0.42, 0.28, -0.02, 0.29, 0.55, -0.08, 0.21, 0.82, -0.1, 0.18, 0.97, -0.06, 0.22], jaw: [-0.03, 0, 0.17, 0.4, -0.03, 0.16, 0.8, 0, 0.12, 0.96, 0, 0.12], joint: [0.02, -0.27], gape: 26, eye: [0.14, 0.34], teeth: [0.2, 0.98, 2], nostril: [0.96, 0.1], rest: 0.12 },
  raui: { skull: [-0.08, 0.02, 0.4, 0.16, 0.05, 0.45, 0.46, 0.02, 0.39, 0.76, -0.04, 0.31, 0.92, -0.1, 0.22], jaw: [-0.02, 0, 0.18, 0.42, -0.06, 0.18, 0.86, -0.02, 0.11], joint: [0.06, -0.33], gape: 30, eye: [0.2, 0.18], teeth: [0.32, 0.94, 3], nostril: [0.88, 0.02], rest: 0.2 },
  bird: { skull: [-0.02, 0.02, 0.42, 0.24, 0.04, 0.44, 0.52, -0.08, 0.25, 0.94, -0.16, 0.09], jaw: [0, 0, 0.12, 0.5, 0.01, 0.09, 0.88, 0.03, 0.05], joint: [0.1, -0.26], gape: 26, eye: [0.28, 0.08], beak: 0.5 },
  dicyno: { skull: [-0.08, 0.02, 0.42, 0.2, 0.06, 0.47, 0.48, 0.02, 0.42, 0.72, -0.1, 0.34], jaw: [0, 0, 0.19, 0.4, -0.02, 0.18, 0.62, 0.05, 0.12], joint: [0.06, -0.34], gape: 24, eye: [0.28, 0.2], beak: 0.6, nostril: [0.66, 0.1] },
  gorgon: { skull: [-0.1, 0.02, 0.43, 0.14, 0.06, 0.47, 0.44, 0.04, 0.4, 0.74, 0, 0.34, 0.92, -0.06, 0.26], jaw: [-0.02, 0, 0.19, 0.42, -0.06, 0.18, 0.82, -0.02, 0.15], joint: [0.04, -0.34], gape: 38, eye: [0.24, 0.2], teeth: [0.36, 0.92, 1], nostril: [0.92, 0.06], rest: 0.3 },
  pely: { skull: [-0.08, 0.02, 0.4, 0.16, 0.06, 0.45, 0.48, 0.02, 0.38, 0.78, -0.02, 0.31, 0.94, -0.09, 0.22], jaw: [-0.02, 0, 0.18, 0.42, -0.05, 0.18, 0.84, -0.01, 0.13], joint: [0.06, -0.33], gape: 32, eye: [0.24, 0.2], teeth: [0.3, 0.94, 2], nostril: [0.92, 0.02], rest: 0.22 },
  edapho: { skull: [-0.06, 0, 0.4, 0.24, 0.03, 0.42, 0.56, -0.04, 0.33, 0.82, -0.1, 0.25], jaw: [0, 0, 0.17, 0.45, -0.02, 0.17, 0.74, 0.01, 0.12], joint: [0.08, -0.3], gape: 22, eye: [0.3, 0.12], nostril: [0.82, 0] },
  parei: { skull: [-0.08, 0.02, 0.45, 0.24, 0.05, 0.49, 0.54, -0.02, 0.41, 0.78, -0.1, 0.31], jaw: [0, 0, 0.2, 0.42, -0.05, 0.2, 0.72, 0, 0.14], joint: [0.08, -0.34], gape: 20, eye: [0.32, 0.14], nostril: [0.8, 0.02] },
  dinoceph: { skull: [-0.08, 0.02, 0.47, 0.18, 0.12, 0.54, 0.44, 0, 0.42, 0.74, -0.14, 0.28], jaw: [0, 0, 0.19, 0.4, -0.02, 0.18, 0.66, 0.02, 0.13], joint: [0.08, -0.35], gape: 22, eye: [0.3, 0.06], nostril: [0.74, -0.04] },
  amphib: { skull: [-0.08, 0, 0.36, 0.16, 0.03, 0.41, 0.46, -0.02, 0.37, 0.76, -0.06, 0.32, 0.94, -0.08, 0.27], jaw: [-0.02, 0, 0.18, 0.42, -0.04, 0.19, 0.9, 0, 0.17], joint: [0.02, -0.29], gape: 34, eye: [0.3, 0.32], teeth: [0.2, 0.96, 1], nostril: [0.92, 0.12], rest: 0.12 },
  boomerang: { skull: [-0.02, 0, 0.36, 0.3, 0.02, 0.38, 0.66, -0.04, 0.33, 0.9, -0.08, 0.26], jaw: [0, 0, 0.16, 0.45, -0.02, 0.16, 0.84, 0, 0.13], joint: [0.1, -0.27], gape: 22, eye: [0.62, 0.24], nostril: [0.9, 0.06] },
}

export interface HeadO {
  readonly kind: HeadKind
  readonly len: number
  readonly dep: number
  readonly eye: EyeSize
  /** Antifaz de acento sobre el ojo. */
  readonly mask?: boolean | undefined
  /** Ancho del cráneo respecto de su fondo (si no, el de su familia). */
  readonly wide?: number | undefined
  /** Mejilla y garganta con otro color. */
  readonly throat?: boolean | undefined
  readonly pat?: Pattern | undefined
  /** Adornos detrás y delante del cráneo. */
  readonly back?: ((h: Frame, L: number, D: number) => void) | undefined
  readonly front?: ((h: Frame, L: number, D: number) => void) | undefined
  readonly food?: 'leaf' | 'meat' | 'fish' | undefined
  readonly belly?: boolean | undefined
}

/** Ancho de la cabeza de cada familia respecto de su alto: planas las de anfibios y cocodrilos, estrechas las de terópodos. */
const WIDE: Readonly<Record<HeadKind, number>> = {
  tyrant: 0.8, allo: 0.64, abeli: 0.72, spino: 0.62, raptor: 0.68, compy: 0.74, ostrich: 0.7, ovi: 0.68, theri: 0.68, duck: 0.86, iguana: 0.78, dome: 0.86, parrot: 0.9, horned: 0.8, sauro: 0.92,
  diplo: 0.86, stego: 0.8, tank: 1.15, croc: 1.12, raui: 0.7, bird: 0.7, dicyno: 0.98, gorgon: 0.78, pely: 0.68, edapho: 0.78, parei: 1.15, dinoceph: 0.98, amphib: 1.65, boomerang: 1.5,
}

/** Radio del perfil en el avance `f` (0–1). */
function girthAt(p: Prof, f: number): number {
  for (let i = 0; i + 5 < p.length; i += 3) {
    const a = p[i] ?? 0
    const b = p[i + 3] ?? 0
    if (f < a || f > b) continue
    return (p[i + 2] ?? 0) + ((p[i + 5] ?? 0) - (p[i + 2] ?? 0)) * ((f - a) / Math.max(0.001, b - a))
  }
  return f < (p[0] ?? 0) ? (p[2] ?? 0) : (p[p.length - 1] ?? 0)
}

function scaled(p: Prof, L: number, D: number): number[] {
  const out: number[] = []
  for (let i = 0; i + 2 < p.length; i += 3) out.push((p[i] ?? 0) * L, (p[i + 1] ?? 0) * D, (p[i + 2] ?? 0) * D)
  return out
}

/** Parte delantera de un perfil desde el avance `f0` (para el pico). */
function tail(p: Prof, f0: number): number[] {
  const out: number[] = []
  for (let i = 0; i + 2 < p.length; i += 3) {
    const f = p[i] ?? 0
    const f1 = p[i + 3]
    if (f >= f0) out.push(f, p[i + 1] ?? 0, p[i + 2] ?? 0)
    else if (f1 !== undefined && f1 > f0) {
      const t = (f0 - f) / (f1 - f)
      out.push(f0, (p[i + 1] ?? 0) + ((p[i + 4] ?? 0) - (p[i + 1] ?? 0)) * t, (p[i + 2] ?? 0) + ((p[i + 5] ?? 0) - (p[i + 2] ?? 0)) * t)
    }
  }
  return out
}

/** Dibuja la cabeza en el marco `h` (origen: base del cráneo). */
export function drawHead(h: Frame, o: HeadO, p: Pose): void {
  const sh = HEADS[o.kind]
  const L = o.len
  const D = o.dep
  const jaw = Math.max(p.jaw, p.low > 0.5 ? p.jaw : (sh.rest ?? 0))
  const wide = o.wide ?? WIDE[o.kind]
  // Medio ancho del labio en cada punto (px): por ahí van los dientes y la comisura.
  const lipZ = (x: number, y: number): number => girthAt(sh.skull, h.F(x, y) / L) * D * wide * 0.7 * h.s
  h.at(0, { girth: wide })
  if (p.alpha && o.kind !== 'horned') {
    // (L4·43) Penacho de la nuca del Alfa.
    for (let i = 0; i < 4; i++) plume(h, L * (0.1 - i * 0.05), D * (0.42 - i * 0.12), 138 + i * 15, Math.max(D * 0.95, 8 / h.s) * (i === 1 ? 1.15 : 1 - i * 0.1), Math.max(0.9 / h.s, D * 0.075), M.accent, { tip: M.accent2, shift: i % 2, bend: 26 })
    h.done()
  }
  o.back?.(h, L, D)
  h.at(0, { girth: wide, thick: D * wide * 0.26 })
  const jf = sh.joint[0] * L
  const ju = sh.joint[1] * D
  const j = h.sub(jf, ju, -jaw * sh.gape)
  const jp = scaled(sh.jaw, L, D)
  const tipF = (sh.jaw[sh.jaw.length - 3] ?? 0.8) * L
  // Interior de la boca y lengua.
  if (jaw > 0.05) {
    const [tf, tu] = h.from(j, tipF, D * 0.06)
    h.poly([jf - L * 0.02, ju + D * 0.12, L * 0.86, -D * 0.2, tf, tu, jf + L * 0.05, ju - D * 0.06], M.mouth, 1)
    h.done()
    if (jaw > 0.3) {
      j.tube([L * 0.12, D * 0.12, D * 0.07, tipF * 0.5, D * 0.16, D * 0.09, tipF * 0.82, D * 0.14 + jaw * D * 0.05, D * 0.05], M.tongue)
      j.done({ bare: true })
    }
  }
  j.tube(jp, M.body, { belly: o.belly === false ? undefined : M.belly, bellyAt: h.r.turned ? -1.2 : -0.1, openTo: 0.1 })
  if (sh.beak !== undefined) {
    const b = tail(sh.jaw, sh.beak - 0.06)
    if (b.length >= 6) j.tube(scaled(b, L, D), M.beak, { shift: -1 })
  }
  j.done()
  // Dientes de abajo.
  h.at(0, { pair: true, lean: lipZ, over: 2 })
  const teeth = sh.teeth
  const big = teeth ? Math.max(1, Math.round(teeth[2] * h.s * Math.min(1, D / 14))) : 0
  if (teeth && jaw > 0.25) {
    const n = Math.max(2, Math.floor(((teeth[1] - teeth[0]) * L * h.s) / 4))
    for (let i = 0; i < n; i++) {
      const f = (teeth[0] + ((teeth[1] - teeth[0]) * (i + 0.5)) / n) * L * 0.94 - jf
      j.put(f, D * 0.14, M.tooth, 2, false)
    }
  }
  const pat = o.pat
  h.at(0, { girth: wide })
  h.tube(scaled(sh.skull, L, D), M.body, { openTo: 0.12, pat, patMat: M.pat, scales: 0.6 })
  if (sh.beak !== undefined) {
    const b = tail(sh.skull, sh.beak)
    if (b.length >= 6) h.tube(scaled(b, L, D), M.beak)
  }
  h.done({ ao: true })
  // Dientes de arriba, sobre el labio.
  h.at(0, { pair: true, lean: lipZ, over: 2 })
  if (teeth) {
    const n = Math.max(3, Math.floor(((teeth[1] - teeth[0]) * L * h.s) / 3))
    for (let i = 0; i < n; i++) {
      const f = (teeth[0] + ((teeth[1] - teeth[0]) * (i + 0.5)) / n) * L
      // Borde inferior del cráneo en ese punto.
      const lip = lipAt(sh.skull, f / L) * D
      const x = h.X(f, lip)
      const y = h.Y(f, lip)
      const t = big > 1 && (i % 3 === 1 || big > 2) ? big : Math.max(1, big - 1)
      for (let k = 0; k < t; k++) h.r.put(x, y + k, M.tooth, k === 0 ? 1 : 3, false)
    }
  } else if (jaw < 0.05) {
    // Boca cerrada: comisura suave.
    const f0 = 0.2 * L
    h.line(f0, lipAt(sh.skull, 0.2) * D * 0.96, (sh.beak ?? 0.86) * L, lipAt(sh.skull, sh.beak ?? 0.86) * D * 0.98, M.body, 6)
  }
  h.at(0)
  if (sh.nostril) h.put(sh.nostril[0] * L, sh.nostril[1] * D, sh.beak !== undefined && sh.nostril[0] >= sh.beak ? M.beak : M.body, 6)
  if (o.mask) {
    const e = sh.eye
    for (let k = -2; k <= 2; k++) h.line((e[0] - 0.24) * L, e[1] * D + k / h.s, (e[0] + 0.16) * L, (e[1] - 0.04) * D + (k * 0.6) / h.s, M.accent, k < -1 ? 1 : 2)
  }
  o.front?.(h, L, D)
  h.at(0)
  // Arco del ojo: luz encima y sombra debajo para que asiente en el cráneo.
  const ef = sh.eye[0] * L
  const eu = sh.eye[1] * D
  if (p.alpha) {
    const cut = Math.min(D * 0.62, 8.5 / h.s)
    scar(h, ef + L * 0.16, eu - D * 0.08, cut, 118)
    scar(h, ef + L * 0.16 + 3 / h.s, eu - D * 0.1, cut * 0.62, 118)
  }
  eye(h, ef, eu, o.eye, p.blink)
  if (p.food && o.food) {
    const [bf, bu] = h.from(j, tipF, D * 0.12)
    const x = h.X(bf * 0.5 + L * 0.46, bu * 0.5 - D * 0.1)
    const y = h.Y(bf * 0.5 + L * 0.46, bu * 0.5 - D * 0.1)
    if (o.food === 'leaf') {
      for (let i = 0; i < 4; i++) { h.r.put(x - i, y + (i & 1), M.leaf, 2 + (i & 1), false); h.r.put(x - i, y + 1 + (i & 1), M.leaf, 1, false) }
      h.r.put(x - 4, y + 2, M.leaf, 0, false)
    } else {
      const m = o.food === 'meat' ? M.meat : M.fish
      for (let i = -1; i < 4; i++) for (let k = 0; k < 3; k++) if (!(k !== 1 && (i === -1 || i === 3))) h.r.put(x - i, y + k, m, k === 0 ? 3 : k === 1 ? 2 : 1, false)
      h.r.put(x - 3, y + 1, M.tooth, 2, false)
    }
  }
}

/** Altura del labio (borde inferior del cráneo) en el avance `f` (0–1). */
function lipAt(p: Prof, f: number): number {
  for (let i = 0; i + 5 < p.length; i += 3) {
    const a = p[i] ?? 0
    const b = p[i + 3] ?? 0
    if (f < a || f > b) continue
    const t = (f - a) / Math.max(0.001, b - a)
    const lo = (p[i + 1] ?? 0) - (p[i + 2] ?? 0)
    const hi = (p[i + 4] ?? 0) - (p[i + 5] ?? 0)
    return lo + (hi - lo) * t
  }
  return (p[p.length - 2] ?? 0) - (p[p.length - 1] ?? 0)
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}
