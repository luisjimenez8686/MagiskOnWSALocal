import type { Diet, FossilFind } from '../../game/speciesCatalog'
import { ball, poly } from '../art/build'
import { limb } from '../art/nature'
import { clamp, ramp, tone, type Painter } from '../art/Painter'
import { BONE, DARK, longBone, skull } from '../destinations/kit'

/**
 * (L5·21) Los cuatro hallazgos que asoman en un yacimiento cuando la roca baja del 40 %: cráneo, garra, amonita y
 * vértebra. Cada uno se reconoce por su silueta, sin leer nada. `s` = lo que mide la pieza (px, a 35 px por metro).
 */
const END = { ink: 0.6, shadow: 0.35 } as const
/** Concha fosilizada: nácar que tira a ámbar donde la luz pega de lleno. */
const NACRE = ramp('#c98f56', 1.05, '#3c1c2c', '#ffeec0')

type V = readonly [number, number]

export function find(p: Painter, kind: FossilFind, diet: Diet, x: number, y: number, s: number): void {
  switch (kind) {
    case 'skull': return diet === 'carnivore' ? skull(p, x, y + s * 0.35, s * 0.96, -1) : diet === 'swimmer' ? longSnout(p, x, y, s) : beak(p, x, y, s)
    case 'claw': return claw(p, x, y + s * 0.1, s)
    case 'ammonite': return ammonite(p, x, y, s * 0.42)
    case 'vertebra': return vertebra(p, x, y, s)
  }
}

/** Lo que acompaña al hallazgo en un yacimiento normal, medio tapado todavía mientras asoma la pieza. */
export function around(p: Painter, kind: FossilFind, diet: Diet, x: number, y: number, s: number): void {
  switch (kind) {
    case 'skull':
      // Las primeras vértebras del cuello, que salen de la nuca.
      for (let i = 5; i >= 0; i--) knuckle(p, x + s * (0.5 + i * 0.13), y - s * (0.1 - i * 0.05), s * 0.078)
      if (diet !== 'carnivore') longBone(p, x - s * 0.1, y + s * 0.5, x + s * 0.5, y + s * 0.42, Math.max(2, s * 0.07))
      return
    case 'claw':
      // La mano entera: metacarpos y falanges de los otros dos dedos.
      longBone(p, x + s * 0.66, y + s * 0.3, x + s * 0.34, y - s * 0.02, Math.max(2.4, s * 0.09))
      longBone(p, x + s * 0.62, y + s * 0.42, x + s * 0.2, y + s * 0.3, Math.max(2.2, s * 0.08))
      longBone(p, x + s * 0.14, y + s * 0.29, x - s * 0.1, y + s * 0.34, Math.max(2, s * 0.07))
      hook(p, [[x - s * 0.14, y + s * 0.33], [x - s * 0.32, y + s * 0.34], [x - s * 0.46, y + s * 0.46]], s * 0.1)
      return
    case 'ammonite':
      ammonite(p, x + s * 0.55, y + s * 0.24, s * 0.17)
      ammonite(p, x - s * 0.54, y - s * 0.16, s * 0.13)
      for (let i = 0; i < 5; i++) ball(p, x - s * 0.62 + i * s * 0.07, y + s * 0.34 + (i & 1), s * 0.03, s * 0.035, NACRE, { end: { ink: 0.4, shadow: 0.1 } })
      return
    case 'vertebra':
      // Las de al lado, de canto, en su sitio de la columna.
      for (const [dx, k] of [[0.62, 0.8], [-0.62, 0.8]] as const) {
        limb(p, [[x + dx * s, y - s * 0.05], [x + dx * s * 1.04, y - s * 0.4 * k]], s * 0.09, s * 0.06, BONE, 5, { bark: 0.15, end: END })
        ball(p, x + dx * s, y + s * 0.16, s * 0.12, s * 0.17, BONE, { end: END })
      }
      limb(p, [[x + s * 0.3, y + s * 0.44], [x, y + s * 0.52], [x - s * 0.36, y + s * 0.46]], Math.max(1.6, s * 0.06), 1.3, BONE, 7, { bark: 0.15, end: END })
  }
}

function knuckle(p: Painter, x: number, y: number, r: number): void {
  limb(p, [[x, y], [x + r * 0.5, y - r * 1.9]], Math.max(1.2, r * 0.7), 1, BONE, 3, { bark: 0.1, end: { ink: 0.45, shadow: 0.2 } })
  ball(p, x, y, Math.max(1.4, r), Math.max(1.3, r * 0.94), BONE, { end: { ink: 0.5, shadow: 0.25 } })
}

/** Uña curva: gruesa en la articulación, afilada en la punta y con el surco de la funda. */
function hook(p: Painter, pts: readonly V[], w: number): void {
  p.begin()
  const n = 44
  const [a, b, c] = [pts[0] ?? [0, 0], pts[1] ?? [0, 0], pts[2] ?? [0, 0]]
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const u = 1 - t
    const cx = u * u * a[0] + 2 * u * t * b[0] + t * t * c[0]
    const cy = u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]
    const r = Math.max(0.6, w * Math.pow(1 - t, 0.72))
    for (let dy = -Math.ceil(r); dy <= r; dy++) for (let dx = -Math.ceil(r); dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue
      const groove = r > 2.4 && Math.abs(dy - r * 0.15) < 0.6
      p.put(cx + dx, cy + dy, groove ? tone(BONE, -0.55) : tone(BONE, 0.5 - ((dy + dx * 0.35) / Math.max(1, r)) * 0.65 - t * 0.12))
    }
  }
  p.end(END)
}

/** Garra en hoz con su falange: la pieza más fácil de reconocer de un cazador. */
function claw(p: Painter, x: number, y: number, s: number): void {
  longBone(p, x + s * 0.34, y - s * 0.02, x + s * 0.12, y - s * 0.26, Math.max(2.4, s * 0.1))
  hook(p, [[x + s * 0.06, y - s * 0.28], [x - s * 0.5, y - s * 0.52], [x - s * 0.42, y + s * 0.26]], s * 0.15)
  ball(p, x + s * 0.09, y - s * 0.28, s * 0.13, s * 0.12, BONE, { end: END })
}

/** Amonita: vueltas que crecen hacia fuera, con sus costillas y la boca abierta. */
export function ammonite(p: Painter, x: number, y: number, r: number): void {
  const grow = 0.56
  p.begin()
  p.area(x - r * 1.3, y - r * 1.15, x + r * 1.3, y + r * 1.15, (px, py) => {
    const dx = px - x
    const dy = py - y
    const d = Math.hypot(dx, dy)
    // Ángulo desde la boca (abajo a la derecha), en vueltas.
    const a = (((Math.atan2(dy, dx) - 0.5) / (Math.PI * 2)) % 1 + 1) % 1
    // Radio exterior de la vuelta en este ángulo: baja a `grow` cada vuelta completa.
    const edge = r * Math.pow(grow, 1 - a)
    if (d > edge * (a > 0.97 ? 0.98 : 1)) return null
    let out = edge
    while (out > 1.4 && d <= out * grow) out *= grow
    const v = (out - d) / Math.max(0.8, out * (1 - grow))
    if (out > 3 && v > 0.9) return tone(NACRE, -0.95)
    const rib = Math.sin((a + Math.log(Math.max(1, out)) / Math.log(1 / grow)) * Math.PI * 2 * 15 - v * 0.9)
    const round = Math.sin(clamp(v, 0, 1) * Math.PI)
    const light = (-dx * 0.5 - dy * 0.7) / Math.max(1, d)
    return tone(NACRE, -0.4 + round * 0.62 + light * 0.45 + (r > 6 ? rib * 0.3 * round : 0))
  })
  p.end(END)
}

/** Vértebra de frente: el cuerpo redondo, el canal de la médula, las dos apófisis y la espina que sube. */
function vertebra(p: Painter, x: number, y: number, s: number): void {
  for (const k of [-1, 1] as const) {
    limb(p, [[x + k * s * 0.1, y - s * 0.08], [x + k * s * 0.3, y - s * 0.17], [x + k * s * 0.46, y - s * 0.1]], s * 0.13, s * 0.07, BONE, 3 + k, { bark: 0.15, end: END })
    ball(p, x + k * s * 0.46, y - s * 0.1, s * 0.055, s * 0.05, BONE, { end: END })
  }
  poly(p, [[x - s * 0.09, y - s * 0.08], [x - s * 0.075, y - s * 0.44], [x - s * 0.13, y - s * 0.56], [x + s * 0.13, y - s * 0.57], [x + s * 0.08, y - s * 0.44], [x + s * 0.1, y - s * 0.08]], (px, py) => tone(BONE, 0.4 - ((px - x) / (s * 0.12)) * 0.5 + (p.noise(px, py, 4, 6) - 0.5) * 0.4), { end: END })
  poly(p, [[x - s * 0.17, y + s * 0.06], [x - s * 0.13, y - s * 0.13], [x + s * 0.13, y - s * 0.13], [x + s * 0.17, y + s * 0.06]], (px, py) => (Math.hypot((px - x) / (s * 0.075), (py - y + s * 0.035) / (s * 0.075)) < 1 ? tone(DARK, 0) : tone(BONE, 0.3 - ((py - y) / s) * 1.4)), { end: END })
  // Cuerpo de la vértebra, con el anillo del borde y la cara cóncava.
  ball(p, x, y + s * 0.2, s * 0.21, s * 0.18, BONE, {
    tex: (px, py) => {
      const d = Math.hypot((px - x) / (s * 0.21), (py - y - s * 0.2) / (s * 0.18))
      return d > 0.68 && d < 0.84 ? -0.55 : d < 0.4 ? -0.3 : 0.12
    },
    end: END,
  })
}

/** Tramo de columna visto de lado: cuatro vértebras altas en su sitio, como quedan en el esqueleto de un coloso. */
export function column(p: Painter, x: number, y: number, s: number): void {
  for (let i = 3; i >= 0; i--) {
    const u = i / 3 - 0.5
    const vx = x + u * s
    const vy = y + u * u * s * 0.24
    const h = s * (0.42 - Math.abs(u) * 0.16)
    limb(p, [[vx, vy], [vx + s * 0.05, vy - h * 0.55], [vx + s * 0.09, vy - h]], s * 0.13, s * 0.09, BONE, 3 + i, { bark: 0.15, end: END })
    ball(p, vx + s * 0.09, vy - h, s * 0.055, s * 0.05, BONE, { end: END })
    ball(p, vx, vy, s * 0.135, s * 0.125, BONE, { tex: (px) => (Math.abs(px - vx) < s * 0.045 ? -0.35 : 0.1), end: END })
  }
}

/** Cráneo de pico (cornudos, picos de pato y sinápsidos), mirando a la izquierda. */
function beak(p: Painter, x: number, y: number, s: number): void {
  // Mandíbula con el hueco de los dientes.
  poly(p, [[x + s * 0.34, y + s * 0.1], [x + s * 0.3, y + s * 0.3], [x - s * 0.14, y + s * 0.34], [x - s * 0.42, y + s * 0.26], [x - s * 0.46, y + s * 0.17], [x - s * 0.1, y + s * 0.2]], (px, py) => tone(BONE, 0.1 - ((py - y - s * 0.2) / s) * 1.6 + (p.noise(px, py, 4, 9) - 0.5) * 0.4), { end: END })
  poly(p, [[x + s * 0.5, y - s * 0.26], [x + s * 0.3, y - s * 0.34], [x + s * 0.02, y - s * 0.32], [x - s * 0.2, y - s * 0.2], [x - s * 0.46, y - s * 0.08], [x - s * 0.55, y + s * 0.13], [x - s * 0.44, y + s * 0.12], [x - s * 0.06, y + s * 0.13], [x + s * 0.32, y + s * 0.1], [x + s * 0.42, y - s * 0.06]], (px, py) => {
    const hole = (u: number, v: number, a: number, b: number): boolean => Math.hypot((px - x - u * s) / (a * s), (py - y - v * s) / (b * s)) < 1
    if (hole(0.12, -0.14, 0.1, 0.095) || hole(0.34, -0.1, 0.05, 0.1) || hole(-0.28, -0.02, 0.1, 0.05)) return tone(DARK, 0)
    return tone(BONE, 0.5 - ((py - y + s * 0.3) / s) * 1.5 + (p.noise(px, py, 5, 8) - 0.5) * 0.45)
  }, { end: END })
  p.begin()
  for (let k = 0; k < s * 0.4; k += 2) p.put(x - s * 0.12 + k, y + s * 0.16, tone(BONE, k % 4 === 0 ? 0.95 : 0.2))
  p.end({ ink: 0.25, shadow: 0 })
}

/** Cráneo de reptil marino: hocico largo de dientes cónicos y el anillo óseo del ojo. */
function longSnout(p: Painter, x: number, y: number, s: number): void {
  poly(p, [[x + s * 0.4, y + s * 0.04], [x + s * 0.34, y + s * 0.2], [x - s * 0.1, y + s * 0.18], [x - s * 0.6, y + s * 0.12], [x - s * 0.6, y + s * 0.08], [x - s * 0.1, y + s * 0.09]], (px, py) => tone(BONE, 0.05 - ((py - y - s * 0.1) / s) * 1.6 + (p.noise(px, py, 4, 9) - 0.5) * 0.4), { end: END })
  poly(p, [[x + s * 0.46, y - s * 0.1], [x + s * 0.28, y - s * 0.24], [x + s * 0.06, y - s * 0.2], [x - s * 0.12, y - s * 0.09], [x - s * 0.62, y - s * 0.02], [x - s * 0.64, y + s * 0.04], [x - s * 0.1, y + s * 0.05], [x + s * 0.4, y + s * 0.06]], (px, py) => {
    const d = Math.hypot((px - x - s * 0.14) / (s * 0.1), (py - y + s * 0.09) / (s * 0.1))
    if (d < 0.45 || Math.hypot((px - x - s * 0.33) / (s * 0.07), (py - y + s * 0.08) / (s * 0.09)) < 1) return tone(DARK, 0)
    if (d < 1) return tone(BONE, Math.floor(Math.atan2(py - y + s * 0.09, px - x - s * 0.14) * 3) % 2 === 0 ? 0.8 : -0.1)
    return tone(BONE, 0.45 - ((py - y + s * 0.2) / s) * 1.7 + (p.noise(px, py, 5, 8) - 0.5) * 0.45)
  }, { end: END })
  p.begin()
  for (let k = 0; k < s * 0.46; k += 3) {
    p.rect(x - s * 0.58 + k, y + s * 0.05, 1, 2, tone(BONE, 0.95))
    p.put(x - s * 0.565 + k, y + s * 0.08, tone(BONE, 0.6))
  }
  p.end({ ink: 0.3, shadow: 0 })
}
