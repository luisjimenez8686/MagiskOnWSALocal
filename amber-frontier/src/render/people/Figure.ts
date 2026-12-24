import { bayer, clamp, LX, LY, LZ, ramp, rgb, tone, type EndO, type Painter, type Ramp, type RGB } from '../art/Painter'

/**
 * Esqueleto y anatomía de las personas a escala real (62 px = 1,75 m, unas cuatro cabezas y media de alto). La pose
 * dice dónde están la cadera, los pies y las manos; rodillas y codos salen solos. Se mira siempre a la derecha, en
 * tres cuartos: el lado cercano (N) es el izquierdo del dibujo y el lejano (F), el derecho.
 */
export const CELL_W = 96
export const CELL_H = 90
/** Fila del suelo: la suela apoya justo encima. */
export const SOLE = 87
/** Eje del cuerpo. */
export const AXIS = 48

export type Pt = readonly [number, number]
export type Face = 'calm' | 'blink' | 'happy' | 'focus' | 'talk'

export interface Pose {
  /** Cadera: a la derecha y hacia abajo de su sitio de pie. */
  readonly hip: Pt
  /** Adelanto de los hombros respecto de la cadera. */
  readonly lean: number
  /** Px que bajan los hombros (respiración, encogerse). */
  readonly sink: number
  readonly head: Pt
  /** Pies: x, altura sobre el suelo y giro (rad; positivo = talón arriba). */
  readonly footN: readonly [number, number, number]
  readonly footF: readonly [number, number, number]
  /** Manos respecto de su hombro. */
  readonly handN: Pt
  readonly handF: Pt
  readonly face: Face
  /** Fotograma dentro de la acción (chispas, destellos, golpes). */
  readonly beat: number
  /** Giro de los hombros al andar: px que adelanta el cercano y atrasa el lejano. */
  readonly twist?: number
  /** Ángulo (rad) de la herramienta de mango largo que sujetan las dos manos. */
  readonly tool?: number
  /** Al darse la vuelta: 0 = en tres cuartos, como siempre; 1 = de cara a quien mira; −1 = de espaldas. */
  readonly turn?: number
}

export interface Bones {
  readonly hip: Pt
  readonly chest: Pt
  readonly head: Pt
  readonly shN: Pt
  readonly elN: Pt
  readonly haN: Pt
  readonly shF: Pt
  readonly elF: Pt
  readonly haF: Pt
  readonly hiN: Pt
  readonly knN: Pt
  readonly anN: Pt
  readonly hiF: Pt
  readonly knF: Pt
  readonly anF: Pt
}

const THIGH = 12
const SHIN = 11.7
const ARM = 10
const FOREARM = 9.6

const toward = (a: Pt, b: Pt, max: number): Pt => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1])
  return d <= max ? b : [a[0] + ((b[0] - a[0]) * max) / d, a[1] + ((b[1] - a[1]) * max) / d]
}

/** Articulación intermedia de dos huesos entre `a` y `b`, doblada hacia el lado `s`. */
function joint(a: Pt, b: Pt, l1: number, l2: number, s: 1 | -1): Pt {
  const d = clamp(Math.hypot(b[0] - a[0], b[1] - a[1]), 1, l1 + l2 - 0.01)
  const ux = (b[0] - a[0]) / d
  const uy = (b[1] - a[1]) / d
  const m = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - m * m)) * s
  return [a[0] + ux * m - uy * h, a[1] + uy * m + ux * h]
}

/** De cara, la rodilla se dobla hacia quien mira: se queda en la línea de la pierna. */
const onward = (kn: Pt, a: Pt, b: Pt, k: number): Pt => (k > 0 ? [kn[0] + ((a[0] + b[0]) / 2 - kn[0]) * k, kn[1]] : kn)

export function bones(o: Pose): Bones {
  const hip: Pt = [AXIS + o.hip[0], SOLE - 29.4 + o.hip[1]]
  const chest: Pt = [hip[0] + o.lean, hip[1] - 17 + o.sink]
  const k = Math.abs(o.turn ?? 0)
  const head: Pt = [chest[0] + 1 - k + o.lean * 0.35 + o.head[0], chest[1] - 9.6 + o.head[1]]
  const tw = o.twist ?? 0
  // De cara o de espaldas, los hombros y las caderas se abren.
  const shN: Pt = [chest[0] - 5 - k * 1.7 + tw, chest[1] + 2]
  const shF: Pt = [chest[0] + 5 + k * 1.7 - tw, chest[1] + 2]
  const haN = toward(shN, [shN[0] + o.handN[0], shN[1] + o.handN[1]], ARM + FOREARM - 0.2)
  const haF = toward(shF, [shF[0] + o.handF[0], shF[1] + o.handF[1]], ARM + FOREARM - 0.2)
  const hiN: Pt = [hip[0] - 2.4 - k * 0.9, hip[1] + 1]
  const hiF: Pt = [hip[0] + 2.6 + k * 0.7, hip[1] + 1]
  // El tobillo gira alrededor de la punta cuando el talón se levanta.
  const ankle = (f: readonly [number, number, number]): Pt => [AXIS + f[0] + Math.sin(f[2]) * 1.5, SOLE - 5 - f[1] - Math.max(0, Math.sin(f[2])) * 7.4]
  const anN = toward(hiN, ankle(o.footN), THIGH + SHIN - 0.2)
  const anF = toward(hiF, ankle(o.footF), THIGH + SHIN - 0.2)
  return {
    hip, chest, head, shN, shF, haN, haF, hiN, hiF, anN, anF,
    elN: joint(shN, haN, ARM, FOREARM, 1),
    elF: joint(shF, haF, ARM, FOREARM, k > 0.7 ? -1 : 1),
    knN: onward(joint(hiN, anN, THIGH, SHIN, -1), hiN, anN, k),
    knF: onward(joint(hiF, anF, THIGH, SHIN, -1), hiF, anF, k),
  }
}

/** Luz de una superficie curva a partir de su inclinación (u hacia la derecha, v hacia abajo). */
export function shine(u: number, v: number): number {
  const z = Math.sqrt(Math.max(0, 1 - u * u - v * v))
  return (u * LX + v * LY + z * LZ - 0.32) * 1.25
}

export type Mat = Ramp | ((s: number, q: number, x: number, y: number) => Ramp | null)

export interface TubeO {
  readonly end?: EndO
  readonly l?: number
  /** Arrugas de la tela (0–1). */
  readonly fold?: number
  readonly seed?: number
  /** Dibujar dentro de una pieza ya abierta. */
  readonly bare?: boolean
}

const EDGE: EndO = { ink: 0.6, shadow: 0.2 }

/** Miembro de sección redonda: puntos [x, y, radio]. `mat` recibe la distancia desde el arranque y el lado (−1…1). */
export function tube(p: Painter, pts: readonly (readonly [number, number, number])[], mat: Mat, o: TubeO = {}): void {
  let x0 = 1e9
  let y0 = 1e9
  let x1 = -1e9
  let y1 = -1e9
  for (const [x, y, r] of pts) {
    x0 = Math.min(x0, x - r)
    x1 = Math.max(x1, x + r)
    y0 = Math.min(y0, y - r)
    y1 = Math.max(y1, y + r)
  }
  const fold = o.fold ?? 0
  const seed = o.seed ?? 1
  if (!o.bare) p.begin()
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
    let best = 1
    let bu = 0
    let bv = 0
    let bs = 0
    let bq = 0
    let run = 0
    let hit = false
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]
      const b = pts[i + 1]
      if (!a || !b) continue
      const dx = b[0] - a[0]
      const dy = b[1] - a[1]
      const len = Math.max(0.01, Math.hypot(dx, dy))
      const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (len * len), 0, 1)
      const r = a[2] + (b[2] - a[2]) * t
      const ox = x - a[0] - dx * t
      const oy = y - a[1] - dy * t
      const d = Math.hypot(ox, oy) / r
      if (d <= best) {
        best = d
        hit = true
        bu = ox / r
        bv = oy / r
        bs = run + t * len
        bq = (ox * dy - oy * dx) / (len * r)
      }
      run += len
    }
    if (!hit) continue
    const m = typeof mat === 'function' ? mat(bs, bq, x, y) : mat
    if (!m) continue
    const f = fold > 0 ? (p.noise(bs * 1.2, bq * 1.5 + 9, 2.6, seed) - 0.5) * fold : 0
    p.put(x, y, tone(m, shine(bu * 0.94, bv * 0.94) + (o.l ?? 0) + f))
  }
  if (!o.bare) p.end(o.end ?? EDGE)
}

/** Pieza rígida girada (herramientas, armas, maletas): `fn` pinta en coordenadas propias (a = a lo largo, b = abajo). */
export function part(p: Painter, x: number, y: number, ang: number, reach: number, fn: (a: number, b: number) => RGB | null, end: EndO = EDGE): void {
  const c = Math.cos(ang)
  const s = Math.sin(ang)
  p.begin()
  for (let j = Math.floor(y - reach); j <= y + reach; j++) for (let i = Math.floor(x - reach); i <= x + reach; i++) {
    const dx = i - x
    const dy = j - y
    const v = fn(dx * c + dy * s, -dx * s + dy * c)
    if (v) p.put(i, j, v)
  }
  p.end(end)
}

export const box = (a: number, b: number, x0: number, y0: number, x1: number, y1: number): boolean => a >= x0 && a < x1 && b >= y0 && b < y1

// ---------------------------------------------------------------- cuerpo

/** Bota: caña, empeine y suela con el giro del pie. `h` = altura de la caña. */
export function boot(p: Painter, an: Pt, kn: Pt, ang: number, r: Ramp, h: number, sole: Ramp, trim: Ramp | null, l = 0, front = 0): void {
  if (h > 1) {
    const d = Math.max(1, Math.hypot(kn[0] - an[0], kn[1] - an[1]))
    const top: Pt = [an[0] + ((kn[0] - an[0]) * h) / d, an[1] + ((kn[1] - an[1]) * h) / d]
    tube(p, [[top[0], top[1], 3.3], [an[0], an[1] + 1, 2.9]], (s) => (trim && s > 0.4 && s < 1.7 ? trim : r), { l: l + 0.02, fold: 0.5, seed: 5 })
  }
  part(p, an[0], an[1] + 4, ang, 11, (along, b) => {
    // De cara se ve la puntera, no el largo del pie; de espaldas, el talón.
    const a = along / (1 - Math.abs(front) * 0.42) + front * 1.7
    if (a < -3.6 || a > 7.2 || b >= 1 || b < -5) return null
    if (b >= -0.6) return tone(sole, a > 6 ? 0.2 : -0.2 + l)
    const top = a < 1.4 ? -5 : -4.4 + (a - 1.4) * 0.52
    if (b < top) return null
    return tone(r, 0.42 - (b - top) * 0.2 - (a < -2 ? 0.2 : 0) + (a > 5 ? 0.18 : 0) + l + (a > 1.6 && a < 4.4 && Math.round(a) % 2 === 0 && b < top + 1.4 ? 0.5 : 0))
  }, { ink: 0.66, shadow: 0.2 })
}

export interface LegO {
  readonly pants: Mat
  readonly boot: Ramp
  readonly shaft: number
  readonly trim: Ramp | null
  readonly sole: Ramp
  readonly wide?: number
  readonly l?: number
  /** Cuánto mira el pie a quien mira (1) o le da la espalda (−1). */
  readonly front?: number
}

export function leg(p: Painter, hi: Pt, kn: Pt, an: Pt, ang: number, o: LegO): void {
  const w = o.wide ?? 0
  const l = o.l ?? 0
  tube(p, [[hi[0], hi[1], 4.5 + w], [kn[0], kn[1], 3.5 + w], [an[0], an[1], 2.7 + w * 0.6]], o.pants, { fold: 0.55, seed: 3, l })
  boot(p, an, kn, ang, o.boot, o.shaft, o.sole, o.trim, l, o.front)
}

/** Medio ancho del tronco a cada altura (0 = cuello, 1 = cadera). */
const HALF: readonly number[] = [3.4, 6.6, 7.4, 7.3, 6.7, 6.1, 5.9, 6.2, 6.6]
export function halfAt(t: number): number {
  const f = clamp(t, 0, 1) * (HALF.length - 1)
  const i = Math.floor(f)
  const a = HALF[i] ?? 6
  return a + ((HALF[i + 1] ?? a) - a) * (f - i)
}

export interface TrunkO {
  /** Px extra por debajo de la cadera (faldón, bata). */
  readonly long?: number
  readonly wide?: number
  /** Vuelo del faldón (px a cada lado). */
  readonly flare?: number
  readonly swing?: number
  readonly end?: EndO
}

/** Tronco vestido: `paint` recibe el lado (−1…1; el pecho mira a u = 0,3), la altura en px desde el hombro y la luz. */
export function trunk(p: Painter, b: Bones, paint: (u: number, d: number, l: number, x: number, y: number) => RGB | null, o: TrunkO = {}): void {
  const top = b.chest[1] - 2
  const h = b.hip[1] + 3 - top
  const long = o.long ?? 0
  p.begin()
  for (let y = Math.floor(top); y < top + h + long; y++) {
    const t = (y - top) / h
    const k = Math.max(0, t - 1) * h
    const cx = b.chest[0] + (b.hip[0] - b.chest[0]) * Math.min(1, t) - (long > 0 ? ((o.swing ?? 0) * k) / long : 0)
    const w = halfAt(t) + (o.wide ?? 0) + (long > 0 ? ((o.flare ?? 0) * k) / long : 0)
    for (let x = Math.floor(cx - w); x <= cx + w; x++) {
      const u = (x + 0.5 - cx) / w
      if (Math.abs(u) > 1) continue
      const l = shine(u * 0.86, 0) * 0.9 + (t < 0.16 ? 0.3 - t : 0) - Math.max(0, t - 0.35) * 0.18 + (bayer(x, y) - 0.5) * 0.06
      const c = paint(u, y - top - 2, l, x, y)
      if (c) p.put(x, y, c)
    }
  }
  p.end(o.end ?? EDGE)
}

export interface ArmO {
  readonly sleeve: Ramp
  /** Largo de la manga desde el hombro (px); lo que sobra es piel. */
  readonly len: number
  readonly skin: Ramp
  readonly cuff?: Ramp | null
  readonly glove?: Ramp | null
  readonly wide?: number
  readonly l?: number
  readonly patch?: Ramp | null
  readonly hideHand?: boolean
}

export function arm(p: Painter, sh: Pt, el: Pt, ha: Pt, o: ArmO): void {
  const w = o.wide ?? 0
  const l = o.l ?? 0
  tube(p, [[sh[0], sh[1] + 0.6, 3.2 + w], [el[0], el[1], 2.5 + w], [ha[0], ha[1], 1.9 + (o.len > 17 ? w * 0.7 : 0)]], (s, q) => {
    if (o.patch && s > 2 && s < 6 && q > -0.75 && q < 0.45) return o.patch
    if (s > o.len) return o.skin
    if (o.cuff && s > o.len - 2) return o.cuff
    return o.sleeve
  }, { fold: 0.5, seed: 11, l })
  if (!o.hideHand) hand(p, ha, o.glove ?? o.skin, l)
}

export function hand(p: Painter, ha: Pt, r: Ramp, l = 0): void {
  tube(p, [[ha[0], ha[1], 2.2], [ha[0] + 0.7, ha[1] + 1.2, 2]], r, { l: l + 0.08, end: { ink: 0.5, shadow: 0.2 } })
}

// ---------------------------------------------------------------- cabeza

export interface HeadO {
  readonly skin: Ramp
  readonly hair: Ramp
  readonly iris: Ramp
  readonly face: Face
  /** Fila (respecto del centro) hasta la que llega la sombra del ala o del flequillo. */
  readonly brim?: number
  readonly beard?: Ramp | null
}

const EYE = rgb('#201826')
const EYE_W = rgb('#fffdf6')
const LIP = rgb('#8a2f34')
const BLUSH = rgb('#e8604f')

/** Contorno del cráneo en tres cuartos: ¿cae dentro el punto (dx, dy)? */
export function inSkull(dx: number, dy: number, grow = 0): boolean {
  if (dy < -7.4 - grow || dy > 7 + grow) return false
  if (dy <= 1) return (dx * dx) / ((6.7 + grow) * (6.7 + grow)) + ((dy - 1) * (dy - 1)) / ((8.2 + grow) * (8.2 + grow)) <= 1
  const left = -6.3 - grow + Math.pow(dy - 1, 1.6) * 0.4
  const right = 6.7 + grow - Math.pow(Math.max(0, dy - 3.6), 1.5) * 0.5
  return dx >= left && dx <= right
}

export function head(p: Painter, b: Bones, o: HeadO): void {
  const [hx, hy] = [Math.round(b.head[0]), Math.round(b.head[1])]
  // Cuello, con la sombra de la mandíbula.
  tube(p, [[hx - 1, hy + 5, 2.7], [b.chest[0] + 0.4, b.chest[1] + 1, 3]], o.skin, { l: -0.42, end: { ink: 0.5, shadow: 0 } })
  p.begin()
  for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) {
    if (!inSkull(dx, dy)) continue
    let l = shine(dx / 8.2, (dy - 1) / 9) + 0.12
    if (o.brim !== undefined && dy <= o.brim) l -= 0.32
    if (dy > 4 && dx < 2) l -= 0.18
    p.put(hx + dx, hy + dy, tone(o.skin, l))
  }
  p.end({ ink: 0.62, shadow: 0.3 })
  // Oreja.
  for (const [x, y, l] of [[-3, 0, 0.35], [-2, 0, 0.1], [-3, 1, 0.1], [-2, 1, -0.5], [-3, 2, -0.1], [-2, 2, -0.3], [-3, 3, -0.45]] as const) p.put(hx + x, hy + y, tone(o.skin, l))
  p.put(hx - 4, hy, tone(o.skin, -0.7))
  p.put(hx - 4, hy + 1, tone(o.skin, -0.7))
  // Rubor y nariz.
  p.rect(hx, hy + 3, 2, 1, BLUSH, 0.28)
  p.put(hx + 6, hy + 3, BLUSH, 0.24)
  p.put(hx + 4, hy + 1, tone(o.skin, 0.7))
  p.put(hx + 4, hy + 2, tone(o.skin, 0.55))
  p.put(hx + 4, hy + 3, tone(o.skin, -0.35))
  p.put(hx + 5, hy + 3, tone(o.skin, -0.55))
  if (o.beard) beard(p, hx, hy, o.beard)
  // Ojos.
  const brow = tone(o.hair, -0.45)
  const up = o.face === 'happy' || o.face === 'talk' ? -1 : 0
  const down = o.face === 'focus' ? 1 : 0
  p.rect(hx, hy - 3 + up + down, 3, 1, brow)
  p.rect(hx + 5, hy - 3 + up + down, 2, 1, brow)
  if (o.face === 'blink') {
    p.rect(hx, hy + 1, 3, 1, EYE)
    p.rect(hx + 5, hy + 1, 2, 1, EYE)
  } else if (o.face === 'happy') {
    p.put(hx, hy + 1, EYE)
    p.put(hx + 1, hy, EYE)
    p.put(hx + 2, hy + 1, EYE)
    p.put(hx + 5, hy, EYE)
    p.put(hx + 6, hy + 1, EYE)
  } else {
    p.rect(hx, hy - 1, 3, 1, EYE)
    p.rect(hx + 5, hy - 1, 2, 1, EYE)
    for (const x of [1, 5]) {
      p.put(hx + x, hy, EYE_W)
      p.put(hx + x + 1, hy, tone(o.iris, -0.35))
      p.put(hx + x, hy + 1, tone(o.iris, 0.35))
      p.put(hx + x + 1, hy + 1, tone(o.iris, -0.6))
    }
    p.put(hx, hy, EYE_W, 0.75)
  }
  // Boca.
  if (o.face === 'happy') {
    p.rect(hx + 2, hy + 5, 4, 1, LIP)
    p.rect(hx + 3, hy + 5, 2, 1, EYE_W)
    p.put(hx + 1, hy + 4, LIP, 0.7)
    p.rect(hx + 3, hy + 6, 2, 1, LIP, 0.8)
  } else if (o.face === 'talk') p.rect(hx + 3, hy + 5, 2, 2, LIP)
  else {
    p.rect(hx + 3, hy + 5, 3, 1, LIP, 0.85)
    if (o.face !== 'focus') p.put(hx + 2, hy + 4, LIP, 0.35)
  }
}

function beard(p: Painter, hx: number, hy: number, r: Ramp): void {
  p.begin()
  for (let dy = 2; dy <= 10; dy++) for (let dx = -5; dx <= 7; dx++) {
    const side = dy < 4 && dx > -4
    if (side || !inSkull(dx * 0.95, dy * 0.82 - 0.3, 0.3)) continue
    if (dy === 5 && dx >= 3 && dx <= 5) continue
    p.put(hx + dx, hy + dy, tone(r, shine(dx / 9, (dy - 3) / 9) + 0.1 + (p.noise(dx, dy * 0.6, 1.6, 4) - 0.5) * 0.9))
  }
  p.end({ ink: 0.35, shadow: 0 })
  p.rect(hx + 2, hy + 4, 5, 1, tone(r, 0.5))
}

/** La cabeza por detrás: cuello, cráneo y las dos orejas. El pelo y lo que lleve puesto van encima. */
export function nape(p: Painter, b: Bones, skin: Ramp): void {
  const [hx, hy] = [Math.round(b.head[0]), Math.round(b.head[1])]
  tube(p, [[hx, hy + 5, 3], [b.chest[0], b.chest[1] + 1, 3.2]], skin, { l: -0.3, end: { ink: 0.5, shadow: 0 } })
  p.begin()
  for (let dy = -8; dy <= 7; dy++) for (let dx = -8; dx <= 8; dx++) if (inSkull(-Math.abs(dx), dy)) p.put(hx + dx, hy + dy, tone(skin, shine(dx / 8.2, (dy - 1) / 9) - (dy > 4 ? 0.25 : 0)))
  p.end({ ink: 0.62, shadow: 0.3 })
  for (const s of [-1, 1] as const) {
    p.begin()
    p.rect(hx + s * 7 - (s < 0 ? 0 : 1), hy, 2, 3, tone(skin, s < 0 ? 0.4 : 0))
    p.end({ ink: 0.5, shadow: 0 })
  }
}

/** Casquete de pelo: cubre el cráneo por encima de la línea `line(dx)` (fila respecto del centro). */
export function hairCap(p: Painter, b: Bones, r: Ramp, line: (dx: number) => number, o: { grow?: number; seed?: number; end?: EndO } = {}): void {
  const [hx, hy] = [Math.round(b.head[0]), Math.round(b.head[1])]
  const g = o.grow ?? 1.1
  p.begin()
  for (let dy = -10; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
    if (dy > line(dx) || !inSkull(dx, dy, g)) continue
    const strand = (p.noise(dx * 1.5 + dy * 0.35, dy * 0.4, 1.7, o.seed ?? 2) - 0.5) * 0.75
    const band = Math.abs(Math.hypot(dx + 2, dy + 1) - 6.4) < 0.9 ? 0.34 : 0
    p.put(hx + dx, hy + dy, tone(r, shine(dx / 9, (dy - 1) / 10) + strand + band))
  }
  p.end(o.end ?? { ink: 0.55, shadow: 0.2 })
}

export const skinRamp = (c: string): Ramp => ramp(c, 0.85, '#6a2338', '#fff0d2')

/**
 * Pasa a `p` una capa ya pintada (`q`) como si fuera redonda y girase hacia quien mira: el centro de cada fila se corre
 * `shift` px hacia la izquierda y los bordes se quedan donde están. `cx`, eje de la capa; `to`, dónde queda. `twin`: la
 * mitad derecha es reflejo de la izquierda (una cara vista de frente es simétrica).
 */
export function revolve(p: Painter, q: Painter, cx: number, to: number, shift: number, twin: boolean): void {
  for (let y = 0; y < q.h; y++) {
    let x0 = 0
    let x1 = q.w - 1
    while (x0 < q.w && q.alpha(x0, y) < 0.05) x0++
    if (x0 >= q.w) continue
    while (q.alpha(x1, y) < 0.05) x1--
    const m = (x0 + x1) / 2
    const w = (x1 - x0) / 2 + 0.5
    // La fila entera se centra en el eje nuevo a medida que gira.
    const at = to + (m - cx) * (twin ? 0 : 0.5)
    const turn = shift + (twin ? cx - m : 0)
    for (let x = Math.ceil(at - w); x <= at + w; x++) {
      const d = x - at
      const u = twin && d > 0 ? -d : d
      // El contorno se queda en el borde: lo que gira hacia dentro es el color de al lado, no la línea oscura repetida.
      const rim = Math.abs(d) > w - 1.2 || x1 - x0 < 6 ? 0 : 2
      const sx = Math.max(x0 + rim, Math.min(x1 - rim, Math.round(m + u + turn * Math.sqrt(Math.max(0, 1 - (u / w) * (u / w))))))
      const a = q.alpha(sx, y)
      const c = q.get(sx, y)
      if (!c || a < 0.05) continue
      const l = twin && d > 1 ? 0.94 : 1
      p.put(x, y, l < 1 ? [c[0] * l, c[1] * l, c[2] * l] : c, a > 0.98 ? 1 : a)
    }
  }
}

/** Pasa a `p` la capa `q` corrida `dx` px. */
export function slide(p: Painter, q: Painter, dx: number): void {
  for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) {
    const a = q.alpha(x, y)
    const c = a < 0.05 ? null : q.get(x, y)
    if (c) p.put(x + dx, y, c, a > 0.98 ? 1 : a)
  }
}
