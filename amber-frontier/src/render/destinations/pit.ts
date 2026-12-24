import { AMBER, awning, ball, bar, barrel, board, cable, crate, DARK_STEEL, GLASS, OAK, PINE, poly, post, STEEL } from '../art/build'
import { limb, mass, tuft } from '../art/nature'
import { clamp, hex, ramp, rgb, tone, type Painter } from '../art/Painter'
import { motion } from '../Motion'
import { B, BONE, DARK, flag, lantern, longBone, plant, skull, type Mats } from './kit'
import { GREEN, LAMP, RED, ROPE, RUBBER } from './decay'
import { type Part, type Stage } from './Stage'

/** Escalera de mano. */
function ladder(p: Painter, x0: number, y0: number, x1: number, y1: number): void {
  for (const d of [0, 11] as const) limb(p, [[x0 + d, y0], [x1 + d, y1]], 2.6, 2.6, PINE, d, { bark: 0.4 })
  const n = Math.floor(Math.abs(y1 - y0) / 7)
  for (let k = 1; k < n; k++) {
    const t = k / n
    p.rect(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 12, 2, tone(PINE, 0.6))
  }
}

/** Curva suave por los puntos de control (Catmull-Rom). */
function curve(pts: readonly (readonly [number, number])[], t: number): readonly [number, number] {
  const f = clamp(t, 0, 0.9999) * (pts.length - 1)
  const i = Math.floor(f)
  const u = f - i
  const at = (k: number): readonly [number, number] => pts[clamp(k, 0, pts.length - 1)] ?? [0, 0]
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
  const h = (k: 0 | 1): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)
  return [h(0), h(1)]
}

/** Columna del saurópodo, de la nuca a la punta de la cola: 15 m de largo. */
const SPINE = [[96, 73], [128, 54], [172, 38], [222, 27], [280, 23], [338, 30], [398, 47], [462, 63], [528, 74], [596, 79]] as const
const SHOULDER = 0.3
const HIP = 0.55

/** Cráneo de saurópodo de 60 cm: hocico romo y dientes de rastrillo. */
function sauropodSkull(p: Painter, x: number, y: number): void {
  poly(p, [[x + 14, y - 7], [x + 8, y - 13], [x - 2, y - 13], [x - 10, y - 6], [x - 13, y + 2], [x - 10, y + 7], [x + 2, y + 6], [x + 13, y + 4]], (px, py) => {
    if (Math.hypot(px - x - 5, py - y + 5) < 3.2 || Math.hypot((px - x + 3) * 1.4, py - y + 7) < 2.6) return tone(DARK, 0)
    return tone(BONE, 0.45 - (py - y + 13) * 0.05 + (p.noise(px, py, 4, 6) - 0.5) * 0.5)
  })
  for (let k = 0; k < 6; k++) p.rect(x - 12 + k * 2.4, y + 6, 1, 4, tone(BONE, 0.8))
}

/** Los bancos del tajo. */
function dig(p: Stage, m: Mats): void {
  const W = p.span
  const S = m.strata ?? [m.soil, m.rock, ramp('#a8825a'), m.soil, ramp('#8a6a4a')]
  // Bancos de la excavación: escalones que rodean la fosa.
  const bank = (x: number, k: number): number => (p.noise(x, k, 9, 4) - 0.5) * 3
  // Por los dos lados bajan en talud hasta el suelo: la fosa se rodea.
  const slope = (x: number, x0: number, x1: number, y: number): number => y + Math.pow(Math.max(0, x0 - x, x - x1) / 26, 1.6) * 44
  mass(p, 60, W + 32, (x) => slope(x, 130, W - 22, 12) + bank(x, 1) + Math.sin(x * 0.019) * 5, B + 1, S[0] ?? m.soil, { strata: S, band: 8, relief: 9, seed: 6, gully: 0.35, moss: m.turf, end: { ink: 0.6, shadow: 0 } })
  mass(p, 22, W + 36, (x) => slope(x, 74, W, 60) + bank(x, 2) - (x > 600 ? (x - 600) * 0.16 : 0), B + 1, S[1] ?? m.soil, { strata: [S[2] ?? m.soil, S[1] ?? m.soil, S[0] ?? m.soil], band: 9, relief: 9, seed: 8, end: { ink: 0.5, shadow: 0.3 } })
}

/** El saurópodo, articulado tal como quedó. */
function skeleton(p: Stage): void {
  const [sx, sy] = curve(SPINE, SHOULDER)
  const [hx, hy] = curve(SPINE, HIP)
  longBone(p, sx + 20, sy + 26, sx + 30, sy + 60, 7)
  longBone(p, hx - 18, hy + 16, hx - 26, hy + 60, 8)
  // Costillas: las más altas pasan de 1,7 m.
  for (let i = 12; i >= 0; i--) {
    const [x, y] = curve(SPINE, SHOULDER + 0.012 + i * 0.0175)
    const len = 60 - Math.pow(Math.abs(i - 5), 1.5) * 2.6
    limb(p, [[x, y + 3], [x + 7, y + len * 0.4], [x + 5, y + len * 0.78], [x - 3, y + len]], 4.4, 2.2, BONE, i, { bark: 0.18, end: { ink: 0.55, shadow: 0.35 } })
  }
  // Vértebras: finas en el cuello, macizas en el lomo y un látigo en la cola.
  const n = 104
  for (let i = 0; i <= n; i++) {
    // Hacia la punta las vértebras se acortan: se juntan los pasos para que la cola no se corte.
    const t = i <= 60 ? (i / 60) * 0.8 : 0.8 + ((i - 60) / 44) * 0.2
    const [x, y] = curve(SPINE, t)
    const s = t < SHOULDER ? 3 + (t / SHOULDER) * 2.6 : t < HIP ? 6 : Math.max(1.2, 6 * Math.pow(1 - (t - HIP) / (1 - HIP), 0.85))
    if (t > 0.05 && t < 0.86 && i % 2 === 0) limb(p, [[x, y - s], [x + (t < SHOULDER ? 2 : 3), y - s - 3 - (t > 0.2 && t < 0.7 ? 6 : 2)]], Math.max(1.6, s * 0.7), 1.6, BONE, i, { bark: 0.15, end: { ink: 0.5, shadow: 0.25 } })
    if (t > HIP + 0.04 && t < 0.86 && i % 2 === 0) limb(p, [[x, y + s], [x + 3, y + s + 6 * (1 - t) * 2]], 2.4, 1.4, BONE, i, { bark: 0.15, end: { ink: 0.45, shadow: 0.2 } })
    ball(p, x, y, s * 1.06, s, BONE, { tex: (px, py) => (p.noise(px, py, 3, 5) - 0.5) * 0.5, end: { ink: 0.55, shadow: 0.25 } })
  }
  sauropodSkull(p, 80, 80)
  // Escápula y pata delantera; pelvis y pata trasera: 2 m hasta la cadera.
  limb(p, [[sx + 16, sy + 4], [sx + 4, sy + 24], [sx - 6, sy + 38]], 8, 12, BONE, 3, { bark: 0.15 })
  longBone(p, sx - 6, sy + 40, sx + 4, 82, 9)
  longBone(p, sx + 4, 84, sx - 2, B - 12, 7)
  ball(p, hx, hy + 6, 18, 11, BONE, { tex: (x, y) => (Math.hypot(x - hx - 2, (y - hy - 9) * 1.3) < 4 ? -1.6 : 0) })
  longBone(p, hx + 2, hy + 12, hx + 11, 78, 11)
  longBone(p, hx + 11, 81, hx + 4, B - 10, 9)
}

/** Fondo de la fosa con su cuadrícula de cordel. */
function floor(p: Stage, m: Mats): void {
  const W = p.span
  const S = m.strata ?? [m.soil, m.rock, ramp('#a8825a'), m.soil, ramp('#8a6a4a')]
  const bank = (x: number, k: number): number => (p.noise(x, k, 9, 4) - 0.5) * 3
  mass(p, 0, W + 38, (x) => 101 + bank(x, 3) + Math.max(0, 30 - x, x - W - 8) * 0.45, B + 1, m.soil, { relief: 9, seed: 12, end: { ink: 0.3, shadow: 0.35 } })
  for (let x = 84; x < W - 76; x += 24) {
    post(p, x, 93, 106, 2, PINE)
    if (x + 24 < W - 76) cable(p, x, 96, x + 24, 96, 1, rgb('#f4f0e4'))
    cable(p, x, 104, x - 8, B, 0, rgb('#f4f0e4'), 0.8)
  }
  cable(p, 78, 111, W - 90, 111, 0, rgb('#f4f0e4'), 0.8)
  const grit = hex((S[1] ?? m.soil)[5])
  const air = hex((S[1] ?? m.soil)[6])
  p.life.push(
    motion('fall', 128, 64, 3, 36, grit, { c2: grit, s: 3 }), motion('fall', 410, 62, 2, 40, grit, { c2: grit, s: 7 }), motion('fall', 566, 60, 2, 42, grit, { c2: grit, s: 5 }),
    motion('dust', 110, 98, 420, 10, air, { s: 4 }), motion('dust', 160, 12, 420, 6, hex((S[0] ?? m.soil)[6]), { s: 8 }),
  )
}

/** Herramientas, polipasto y primer término: todo lo que los excavadores dejaron a medias. */
function tools(p: Stage, m: Mats, explored: boolean): void {
  // Trípode con polipasto que iza una vértebra de la cola.
  for (const [x, l] of [[430, 0.3], [466, -0.3], [494, 0]] as const) limb(p, [[461, 3], [x, 104 - l * 6]], 3.6, 4, PINE, x, { bark: 0.4 })
  ball(p, 461, 4, 4, 4, DARK_STEEL)
  const load = p.part(null, 4, 4.4)
  cable(load, 461, 7, 461, 70, 0, ROPE)
  for (const s of [-1, 1] as const) {
    cable(load, 461, 68, 461 + s * 9, 77, 0, ROPE)
    limb(load, [[461 + s * 5, 80], [461 + s * 15, 75]], 5, 2, BONE, 3, { bark: 0.15 })
  }
  limb(load, [[461, 78], [460, 68]], 4, 2.4, BONE, 5, { bark: 0.15 })
  ball(load, 461, 82, 9, 7, BONE, { tex: (x, y) => (Math.hypot(x - 461, y - 80) < 2 ? -1.6 : (p.noise(x, y, 3, 6) - 0.5) * 0.5) })
  ladder(p, 520, 104, 514, 54)
  ladder(p, 386, 104, 380, 54)
  // Cráneo de 1,2 m en el frente… o su hueco y la caja con el molde de yeso.
  if (!explored) skull(p, 40, B + 1, 58, -1)
  else {
    p.area(10, 104, 72, B, (x, y) => (Math.hypot((x - 42) / 29, (y - 111) / 5) < 1 ? tone(m.soil, y < 110 ? -1 : -0.5) : null))
    crate(p, 36, B + 1, 50, 33, PINE, 4)
    board(p, 23, B - 25, 27, 12, AMBER, OAK)
  }
  // Carretilla con escombro, moldes de yeso, cubos y piqueta.
  for (const [x, w] of [[176, 11], [204, 9], [350, 12], [540, 10]] as const) ball(p, x, B, w, w * 0.75, ramp('#ece6d8', 0.9, '#7a7090', '#ffffff'), { base: B + 1, tex: (px, py) => ((px * 2 + py) % 7 === 0 ? -0.5 : 0) })
  for (const d of [0, 3] as const) limb(p, [[262 + d, B - 14], [298 + d, B - 21]], 2.4, 2.4, PINE, d)
  ball(p, 292, B - 21, 15, 7, m.soil, { tex: (x, y) => (p.noise(x, y, 3, 4) - 0.5) * 1.2 })
  poly(p, [[272, B - 21], [312, B - 21], [303, B - 7], [282, B - 7]], (x, y) => tone(RED, 0.4 - (y - B + 21) * 0.06 + (y === B - 21 ? 0.4 : 0) - (x - 272) * 0.008))
  bar(p, 282, B - 7, 278, B, 2, DARK_STEEL)
  ball(p, 306, B - 5, 5.5, 5.5, RUBBER, { tex: (x, y) => (Math.hypot(x - 306, y - B + 5) < 2 ? 1.4 : 0) })
  limb(p, [[226, B], [234, B - 28]], 2.6, 2.6, PINE, 4)
  bar(p, 226, B - 31, 242, B - 26, 3, STEEL)
  for (const x of [324, 334] as const) barrel(p, x, B + 1, 9, 10, STEEL, { hoops: DARK_STEEL })
  // Foco de obra sobre trípode.
  for (const d of [-9, 0, 9] as const) bar(p, 122, B - 44, 122 + d, B, 1.8, DARK_STEEL)
  p.begin()
  p.area(112, B - 58, 133, B - 43, (x, y) => (x < 114 || x > 130 || y < B - 56 || y > B - 46 ? tone(AMBER, x < 114 ? 0.4 : -0.3) : explored ? rgb('#fff6c8') : tone(GLASS, (x + y) % 9 < 2 ? 0.7 : -0.3)))
  p.end()
  // Tienda de clasificación: mesa con piezas, criba y cajas etiquetadas.
  for (const x of [574, 664] as const) post(p, x, 34, B, 3, STEEL)
  for (const x of [600, 640] as const) post(p, x, 40, 100, 2, STEEL)
  awning(p, 568, 671, 28, 14, ramp('#e6d3a0'), ramp('#c96a3a'), { stripe: 9, flare: 3 })
  p.begin()
  p.area(588, B - 30, 640, B - 26, (x, y) => tone(PINE, y === B - 30 ? 0.7 : -0.3 + (x % 9 === 0 ? -0.3 : 0)))
  p.end()
  for (const x of [592, 634] as const) limb(p, [[x, B - 26], [x + (x > 600 ? 3 : -3), B]], 2.8, 2.8, PINE, x)
  sauropodSkull(p, 606, B - 41)
  longBone(p, 622, B - 33, 636, B - 34, 4)
  crate(p, 654, B + 1, 28, 22, PINE, 8)
  crate(p, 656, B - 21, 20, 15, OAK, 9)
  barrel(p, 562, B + 1, 14, 24, GREEN, { hoops: STEEL })
  for (const [x, s] of [[6, 17], [62, 12], [252, 11], [424, 12], [676, 14]] as const) plant(p, m, x, B + 1, s, x)
  for (const [x, y] of [[176, 16], [330, 12], [520, 16]] as const) tuft(p, x, y, 8, 6, m.leaf, x)
  if (explored) {
    lantern(p, 148, B)
    lantern(p, 616, B - 30)
    flag(p, 100, B - 6)
  }
}

function pitLights(p: Stage, explored: boolean): void {
  if (!explored) return
  p.glow(148, B - 6, 32, 24, LAMP, 0.4)
  p.glow(122, B - 50, 60, 48, LAMP, 0.34)
  p.glow(616, B - 38, 48, 40, LAMP, 0.4)
  p.life.push(motion('glow', 148, B - 6, 50, 38, '#ffd27a', { s: 12 }), motion('glow', 616, B - 36, 60, 46, '#ffd27a', { s: 9 }))
}

/** Fosa de Fósiles Colosal: un saurópodo entero en su lecho y el campamento que lo desenterraba. */
export function pitParts(m: Mats, explored: boolean): readonly Part[] {
  return [
    { x: 0, paint: (p) => dig(p, m) },
    { x: 0, paint: (p) => skeleton(p) },
    { x: 0, paint: (p) => floor(p, m) },
    { x: 0, paint: (p) => tools(p, m, explored), light: (p) => pitLights(p, explored) },
  ]
}
