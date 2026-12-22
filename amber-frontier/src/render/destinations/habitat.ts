import { ball, bar, barrel, cable, crate, DARK_STEEL, dome, GLASS, LIT, PINE, poly, post, RUST, STEEL, truss, WHITE } from '../art/build'
import { anemone, brainCoral, branchCoral, broadleaf, fanCoral, fernBush, kelp, treeFern, tubes } from '../art/flora'
import { limb, mass } from '../art/nature'
import { Painter, ramp, rgb, tone } from '../art/Painter'
import { motion } from '../Motion'
import { B, CORAL_O, DARK, flag, H, PINK, PURPLE, TIP, type Mats } from './kit'
import type { Part, Stage } from './Stage'

const TEAL = ramp('#23a3b8', 1, '#0a3450', '#e4ffff')
const YELLOW = ramp('#e8b32a', 1, '#6a3418', '#fff8cc')

/** Ojo de buey con aro remachado. */
function porthole(p: Painter, x: number, y: number, r: number, lit: boolean, broken = false): void {
  p.begin()
  p.area(x - r - 4, y - r - 4, x + r + 5, y + r + 5, (px, py) => {
    const d = Math.hypot(px - x, py - y)
    if (d > r + 3.4) return null
    if (d > r + 0.6) return tone(STEEL, -((px - x) + (py - y)) / (r * 2.6) + (Math.abs(((Math.atan2(py - y, px - x) / Math.PI) * 4 + 8) % 1 - 0.5) < 0.14 ? -0.7 : 0.1))
    if (broken && p.noise(px, py, 4, x) > 0.5) return tone(DARK, -0.3)
    const s = (px - x + py - y) / r
    return tone(lit ? LIT : GLASS, lit ? 0.6 - d / r : -0.7 + (s > -0.9 && s < -0.5 ? 1.1 : 0) + (d / r) * 0.3)
  })
  p.end({ ink: 0.55, shadow: 0.25 })
}

/** Cilindro a presión tumbado, con testeros abombados y cuadernas. */
function hull(p: Painter, x0: number, y0: number, x1: number, y1: number): void {
  const cy = (y0 + y1) / 2
  const ry = (y1 - y0) / 2
  p.begin()
  p.area(x0, y0, x1, y1, (x, y) => {
    const v = (y - cy) / ry
    const cap = 20 * (1 - Math.sqrt(Math.max(0, 1 - v * v)))
    const e = Math.min(x - x0, x1 - 1 - x) - cap
    if (e < 0) return null
    const ring = Math.abs(((x - x0 - 28) % 44) - 22) < 2.4 && x > x0 + 24 && x < x1 - 20
    const n = p.fbm(x, y, 15, 3)
    const rust = n > 0.62 || (p.noise(x, y * 0.16, 4, 8) > 0.74 && v > -0.4)
    let l = -v * 0.72 + Math.sqrt(1 - v * v) * 0.2 + (p.noise(x, y, 5, 6) - 0.5) * 0.3 + (e < 3 ? -0.3 : 0)
    if (ring) l += ((x - x0 - 28) % 44) - 22 < 0 ? 0.45 : -0.45
    // Franja blanca de identificación.
    const band = Math.abs(v + 0.62) < 0.07
    return tone(rust ? RUST : band ? WHITE : YELLOW, l)
  })
  p.end()
}

/** Módulo de vida y esfera-laboratorio. */
function living(p: Stage, m: Mats, explored: boolean): void {
  kelp(p.back, 214, B, 92, m.leaf, 5)
  kelp(p.back, 6, B, 70, m.leaf, 9)
  // Patas con zapatas.
  for (const [x, d] of [[34, -8], [84, -4], [150, 4], [182, 8]] as const) {
    limb(p, [[x, B - 24], [x + d, B - 3]], 5, 5, DARK_STEEL, x, { bark: 0 })
    p.begin()
    p.rect(x + d - 10, B - 4, 21, 4, tone(DARK_STEEL, 0.3))
    p.end()
  }
  for (const [x, d] of [[240, -8], [274, 8]] as const) limb(p, [[x, B - 20], [x + d, B - 2]], 5, 5, DARK_STEEL, x, { bark: 0 })
  // Túnel corrugado y esfera-laboratorio.
  p.begin()
  p.area(192, 52, 236, 84, (x, y) => tone(STEEL, (0.75 - ((y - 52) / 32) * 1.5) * 0.7 + (x % 6 < 2 ? -0.45 : x % 6 === 2 ? 0.35 : 0)))
  p.end()
  ball(p, 258, 68, 36, 36, WHITE, {
    tex: (x, y) => (Math.abs(y - 68) < 3 ? -0.2 : 0) + (p.noise(x, y, 6, 4) - 0.5) * 0.3 + (Math.abs(((x - 258) * 1.1) % 24) < 1 ? -0.4 : 0),
    color: (x, y) => (Math.abs(y - 80) < 4 ? TEAL : p.fbm(x, y, 13, 9) > 0.66 ? RUST : null),
  })
  porthole(p, 258, 58, 13, explored)
  hull(p, 6, 14, 204, B - 13)
  // Cúpula de observación y baliza.
  p.begin()
  p.area(118, 0, 168, 16, (x, y) => {
    if (y > 11) return tone(STEEL, y === 12 ? 0.7 : -0.1 - (x - 118) * 0.01)
    const d = Math.hypot((x - 143) / 20, (y - 13) / 13)
    if (d > 1) return null
    return d > 0.88 || Math.abs((x - 143) % 9) < 1 ? tone(STEEL, 0.4) : tone(explored ? LIT : TEAL, explored ? 0.5 - d * 0.5 : -0.35 + (x < 137 && y < 8 ? 0.8 : 0))
  })
  p.end()
  post(p, 88, 6, 15, 12, DARK_STEEL)
  p.begin()
  p.rect(84, 0, 9, 6, explored ? rgb('#ffe88a') : rgb('#8a2a26'))
  p.rect(84, 0, 3, 5, explored ? rgb('#fffbe0') : rgb('#d0584a'))
  p.end()
  porthole(p, 48, 54, 13, explored)
  porthole(p, 164, 54, 13, explored, !explored)
  // Esclusa de 2,1 m con volante central y rampa.
  p.begin()
  p.area(82, B - 78, 126, B - 2, (x, y) => {
    const cx = Math.max(0, Math.abs(x - 103.5) - 13)
    const cy = Math.max(0, B - 70 - y)
    if (Math.hypot(cx, cy) > 9) return null
    const rim = Math.hypot(cx, cy) > 5.6 || y > B - 6
    if (rim) return tone(STEEL, (x < 103 ? 0.4 : -0.3) + ((x + y) % 9 === 0 ? -0.5 : 0))
    if (explored) return tone(LIT, 0.55 - (y - B + 78) * 0.01)
    return tone(DARK_STEEL, 0.1 - (x - 82) * 0.012 + (y % 26 === 0 ? -0.5 : 0) + (p.noise(x, y, 7, 3) > 0.7 ? -0.3 : 0))
  })
  p.end()
  if (explored) {
    p.begin()
    p.area(126, B - 74, 136, B - 6, (x, y) => tone(STEEL, 0.3 - (x - 126) * 0.08 + (y % 20 === 0 ? -0.5 : 0)))
    p.end()
  } else {
    const red = ramp('#cc3a30')
    p.begin()
    for (let a = 0; a < 48; a++) for (const r of [10, 11, 12] as const) p.put(103.5 + Math.cos((a / 24) * Math.PI) * r, B - 40 + Math.sin((a / 24) * Math.PI) * r, tone(red, -Math.sin((a / 24) * Math.PI) * 0.5))
    for (const [dx, dy] of [[1, 0], [0.5, 0.87], [-0.5, 0.87]] as const) bar(p, 103.5 - dx * 10, B - 40 - dy * 10, 103.5 + dx * 10, B - 40 + dy * 10, 2, red, undefined, true)
    ball(p, 103.5, B - 40, 3, 3, STEEL, { bare: true })
    p.end({ ink: 0.55, shadow: 0.35 })
    porthole(p, 104, B - 63, 5, false)
  }
  p.begin()
  p.area(74, B - 4, 136, B + 1, (x, y) => tone(STEEL, y === B - 4 ? 0.6 : x % 6 < 2 ? -0.6 : -0.1))
  p.end()
  // Botellas de aire y manguera.
  for (let k = 0; k < 3; k++) {
    barrel(p, 146 + k * 12, B, 11, 34, k % 2 ? TEAL : ramp('#e07a30'), { hoops: WHITE })
    post(p, 146 + k * 12, B - 39, B - 34, 5, STEEL)
  }
  limb(p, [[174, B - 36], [188, B - 30], [192, B - 8], [206, B - 3], [222, B - 8], [232, B - 3]], 3, 3, ramp('#34384c'), 5, { bark: 0, rings: 4 })
  sandFront(p, m, 320)
  // El arrecife se lo queda.
  branchCoral(p, 26, 20, 16, PINK, TIP, 4)
  fanCoral(p, 60, 15, 12, PURPLE, 6)
  tubes(p, 184, 24, 14, CORAL_O, 8, 4)
  anemone(p, 112, 14, 6, PINK, TIP, 9)
  branchCoral(p, 238, 40, 15, CORAL_O, TIP, 11)
  brainCoral(p, 280, 46, 9, 7, PINK, 12)
  brainCoral(p, 22, B, 15, 12, TEAL, 14)
  tubes(p, 56, B, 21, PURPLE, 15, 4)
  branchCoral(p, 288, B, 32, PINK, TIP, 17)
  anemone(p.front, 220, B, 9, CORAL_O, TIP, 19)
  fanCoral(p, 262, B, 15, YELLOW, 21)
  if (explored) {
    crate(p, 66, B, 16, 13, PINE, 5)
    flag(p, 208, B - 2)
  }
}

/** Arena del primer término; `p.ox` da continuidad entre módulos. */
function sandFront(p: Painter, m: Mats, x1: number): void {
  mass(p, 0, x1, (x) => B - 2 - Math.sin((x + p.ox) * 0.05 + 1) * 2 - Math.sin((x + p.ox) * 0.13) * 1, B + 1, m.soil, { relief: 7, seed: 7, end: { ink: 0.25, shadow: 0 } })
}

function livingLights(p: Stage, explored: boolean): void {
  // El aire se escapa por la junta rota y de las botellas; dentro aún parpadea una consola.
  p.life.push(
    motion('bubbles', 156, 50, 14, 48, '#ecfff8', { s: 3, z: 2 }), motion('bubbles', 146, B - 38, 30, 70, '#ecfff8', { s: 7 }), motion('bubbles', 236, 40, 10, 38, '#ecfff8', { s: 9 }),
    motion('beacon', 88, 3, 34, 34, explored ? '#ffe88a' : '#ff5a4a', { c2: '#fff4e0', s: 1 }), motion('glow', 48, 54, 34, 34, explored ? '#ffe08a' : '#6ff0ff', { s: 13 }),
    motion('fish', 10, 22, 280, 24, '#f08a3a', { c2: '#fff0dc', s: 3, z: 2 }), motion('fish', 190, 88, 100, 18, '#f0c040', { c2: '#fff4c0', s: 1 }),
    motion('crab', 180, B, 70, 1, '#e8603a', { s: 5, z: 2 }),
  )
  if (!explored) return
  for (const [x, y, r] of [[48, 54, 25], [164, 54, 25], [258, 58, 26], [104, B - 40, 32], [143, 6, 24]] as const) p.glow(x, y, r, r, rgb('#ffe08a'), 0.3)
}

// ------------------------------------------------------------------ Cúpula-jardín y hangar del minisubmarino

/** Lo que guarda la cúpula: árboles de tierra firme, bancales y luz de cultivo. */
function garden(p: Painter, m: Mats): void {
  const leaf = ramp('#5a9c3a')
  p.area(0, 0, 220, H, (x, y) => tone(ramp('#2a6a7a', 0.7), 0.25 - (y / H) * 0.7 + (p.noise(x, y, 18, 4) - 0.5) * 0.3))
  treeFern(p, 66, B - 12, 76, leaf, m.bark, 4)
  treeFern(p, 142, B - 12, 84, ramp('#6fb04a'), m.bark, 9)
  broadleaf(p, 104, B - 12, 66, 44, ramp('#4f9a4a'), ramp('#7a5238'), 5, { dots: ramp('#f0a03a'), dotAmount: 0.5 })
  for (let i = 0; i < 7; i++) fernBush(p, 34 + i * 24, B - 20, 15, i % 2 ? leaf : ramp('#7ab04a'), i)
  // Bancales de cultivo con lechugas y tomateras.
  for (const [x0, x1] of [[26, 92], [120, 186]] as const) {
    p.begin()
    p.area(x0, B - 24, x1, B - 8, (x, y) => tone(WHITE, y === B - 24 ? 0.7 : (x - x0) % 16 === 0 ? -0.5 : 0.05 - (y - B + 24) * 0.03))
    p.end()
    for (let x = x0 + 6; x < x1 - 3; x += 9) ball(p, x, B - 27, 4.4, 3.6, (x >> 1) % 2 ? ramp('#8fcf4a') : ramp('#c8506a'))
  }
}

/** Cúpula de 5 m con un jardín de tierra firme en el fondo del mar. */
function gardenDome(p: Stage, m: Mats, explored: boolean): void {
  const inside = new Painter(220, H)
  garden(inside, m)
  // Pasarela presurizada que llega de la esfera.
  p.begin()
  p.area(-20, 66, 22, 98, (x, y) => tone(STEEL, (0.75 - ((y - 66) / 32) * 1.5) * 0.7 + ((x + 60) % 6 < 2 ? -0.45 : (x + 60) % 6 === 2 ? 0.35 : 0)))
  p.end()
  for (const [x, d] of [[34, -8], [82, -3], [130, 3], [178, 8]] as const) limb(p, [[x, B - 10], [x + d, B]], 6, 6, DARK_STEEL, x, { bark: 0 })
  dome(p, 106, B - 14, 94, 100, ramp('#8fe0ea', 1, '#1a5a80', '#ffffff'), { ribs: 8, rings: 4, frame: WHITE, inside: (x, y) => inside.get(x, y) })
  // Reflejos largos del cristal.
  for (let k = 0; k < 34; k++) for (const d of [0, 1, 2, 6] as const) p.put(46 + k * 0.72 + d, 70 - k * 1.15, rgb('#f4ffff'), 0.5)
  // Aro de anclaje, con sus pernos, y esclusa de 1,9 m.
  p.begin()
  p.area(6, B - 16, 207, B - 7, (x, y) => tone(YELLOW, (y < B - 14 ? 0.6 : y > B - 10 ? -0.6 : 0) + ((x - 6) % 14 < 2 ? -0.7 : 0) + (p.fbm(x, y, 9, 5) > 0.64 ? -0.4 : 0)))
  p.end()
  p.begin()
  p.area(88, B - 72, 125, B - 4, (x, y) => {
    const d = Math.hypot(Math.max(0, Math.abs(x - 106) - 9), Math.max(0, B - 63 - y))
    if (d > 9) return null
    if (d > 5.5 || y > B - 8) return tone(STEEL, (x < 106 ? 0.45 : -0.25) + ((x + y) % 9 === 0 ? -0.5 : 0))
    return explored ? tone(LIT, 0.5 - (y - B + 72) * 0.011) : tone(TEAL, 0.05 - (x - 88) * 0.012 + (y % 24 === 0 ? -0.5 : 0))
  })
  p.end()
  if (!explored) porthole(p, 106, B - 52, 6, false)
  // Cumbrera con foco de cultivo y toma de aire.
  post(p, 106, 0, 6, 10, DARK_STEEL)
  brainCoral(p, 16, B, 15, 11, PINK, 6)
  branchCoral(p, 198, B, 27, CORAL_O, TIP, 5)
  tubes(p, 66, B, 15, PURPLE, 7, 4)
  anemone(p.front, 150, B, 8, PINK, TIP, 8)
  p.life.push(
    motion('mist', 34, B - 40, 140, 10, '#e8fff4', { s: 2 }), motion('flit', 40, 40, 120, 40, '#ffc04a', { c2: '#fff4d0', s: 5 }), motion('bubbles', 100, 4, 12, 20, '#ecfff8', { s: 1 }),
    motion('fish', 0, 14, 210, 20, '#8fd0ff', { c2: '#ffffff', s: 9, z: 2 }), motion('glow', 106, 44, 150, 90, '#ffe9a0', { s: 4 }),
  )
}

/** Pórtico de 4,5 m con un minisubmarino biplaza de 3 m colgado de sus cadenas, y las boyas del perímetro. */
function subBay(p: Stage, m: Mats, explored: boolean): void {
  kelp(p.back, 12, B, 84, m.leaf, 8)
  kelp(p.back, 244, B, 96, m.leaf, 3)
  // Pórtico de celosía sobre zapatas.
  for (const x of [34, 192] as const) {
    truss(p, x, B - 2, x, 8, 15, 12, STEEL, 10)
    p.begin()
    p.area(x - 14, B - 5, x + 15, B + 1, (px, y) => tone(DARK_STEEL, y === B - 5 ? 0.7 : px % 7 < 2 ? -0.5 : 0))
    p.end()
  }
  p.begin()
  p.area(22, 2, 205, 13, (x, y) => tone(YELLOW, (y < 4 ? 0.7 : y > 10 ? -0.6 : 0.05) + (p.fbm(x, y, 11, 6) > 0.62 ? -0.5 : 0)))
  p.area(60, 4, 168, 11, (x, y) => (Math.floor((x + y) / 7) % 2 ? tone(DARK, 0.3) : null))
  p.end()
  // Minisubmarino: burbuja para dos, casco amarillo, propulsor y brazo.
  const q = p.part(null, 3, 1.4)
  for (const x of [84, 146] as const) {
    cable(q, x, 12, x, 42, 0, rgb('#1c2a3a'))
    for (let y = 14; y < 42; y += 4) q.rect(x - 1, y, 3, 2, tone(STEEL, 0.4))
  }
  poly(q, [[150, 48], [174, 34], [178, 36], [172, 58]], YELLOW, { l: -0.1 })
  poly(q, [[74, 46], [120, 40], [158, 48], [172, 60], [158, 72], [116, 82], [78, 80], [64, 64]], (x, y) => tone(Math.abs(y - 68) < 3 ? WHITE : p.fbm(x, y, 11, 9) > 0.67 ? RUST : YELLOW, 0.55 - (y - 40) * 0.03 + ((x - 74) % 28 === 0 ? -0.5 : 0)))
  ball(q, 80, 61, 23, 23, ramp('#7fd8ea', 1, '#123a5c', '#ffffff'), {
    gloss: 1,
    color: (x, y) => {
      // Dos asientos vacíos al fondo.
      const seat = (cx: number): boolean => Math.abs(x - cx) < 5 && y > 58 && y < 76
      return Math.hypot(x - 80, y - 61) < 19 && (seat(76) || seat(90)) ? DARK_STEEL : null
    },
  })
  q.begin()
  for (let a = 0; a < 90; a++) for (const r of [22, 23, 24] as const) q.put(80 + Math.cos((a / 45) * Math.PI) * r, 61 + Math.sin((a / 45) * Math.PI) * r, tone(STEEL, -Math.sin((a / 45) * Math.PI) * 0.5 - 0.1))
  q.end({ ink: 0.5, shadow: 0 })
  limb(q, [[92, 82], [78, 92], [64, 88]], 4, 3, DARK_STEEL, 4, { bark: 0, rings: 5 })
  for (const s of [-1, 1] as const) limb(q, [[64, 88], [57, 88 + s * 4], [53, 88 + s * 1.5]], 2.4, 1.4, STEEL, 2, { bark: 0 })
  for (const y of [84, 90] as const) bar(q, 84, y, 140, y, 2.4, DARK_STEEL)
  ball(q, 176, 60, 5, 13, DARK_STEEL)
  ball(q, 104, 44, 5, 4, explored ? LIT : GLASS, { l: 0.4 })
  // Contenedores de muestras, bombonas y cuadro de control.
  for (const [x, y, r] of [[214, B + 1, TEAL], [214, B - 25, CORAL_O]] as const) {
    p.begin()
    p.area(x - 1, y - 26, x + 41, y, (px, py) => tone(r, (px - x) % 7 === 0 ? -0.6 : (px - x) % 7 === 1 ? 0.45 : 0.1 - (py - y + 26) * 0.015 + (py < y - 23 ? 0.4 : py > y - 4 ? -0.4 : 0) + (p.fbm(px, py, 8, 7) > 0.66 ? -0.6 : 0)))
    p.end()
  }
  for (let k = 0; k < 3; k++) barrel(p, 150 + k * 12, B, 11, 26, k % 2 ? WHITE : TEAL, { hoops: STEEL })
  sandFront(p, m, 262)
  // Boyas del sónar, sujetas al fondo y tirando hacia arriba.
  for (const [x, h, s] of [[10, 74, 1.1], [222, 92, 2.6], [250, 66, 4]] as const) {
    const b = p.part(B - 2, 6, s)
    cable(b, x, B - 2, x, B - h, 0, rgb('#e8dcc0'))
    ball(b, x, B - h - 5, 6, 6, CORAL_O, { gloss: 0.6, color: (_x, y) => (Math.abs(y - B + h + 5) < 2 ? WHITE : null) })
    p.begin()
    p.rect(x - 5, B - 5, 11, 5, tone(STEEL, -0.2))
    p.end()
  }
  branchCoral(p, 60, B, 25, PINK, TIP, 9)
  brainCoral(p, 100, B, 14, 10, TEAL, 10)
  fanCoral(p, 128, B, 16, PURPLE, 12)
  tubes(p, 178, 3, 10, CORAL_O, 6, 3)
  anemone(p.front, 204, B, 9, CORAL_O, TIP, 13)
  p.life.push(
    motion('bubbles', 174, 56, 8, 54, '#ecfff8', { s: 4 }), motion('beacon', 34, 4, 26, 26, '#ff5a4a', { c2: '#ffe0d0', s: 3 }), motion('beacon', 192, 4, 26, 26, '#ff5a4a', { c2: '#ffe0d0', s: 6 }),
    motion('fish', 40, 90, 150, 18, '#f08a3a', { c2: '#fff0dc', s: 6, z: 2 }), motion('jelly', 196, 20, 56, 60, '#f8b8e0', { c2: '#ffe4f6', s: 2, z: 0 }), motion('crab', 70, B, 90, 1, '#e8603a', { s: 9, z: 2 }),
  )
}

/** Base submarina: módulo de vida, cúpula-jardín y hangar del minisubmarino; 22 m de estación. */
export function habitatParts(m: Mats, explored: boolean): readonly Part[] {
  const lit = rgb('#ffe08a')
  return [
    { x: 510, paint: (p) => subBay(p, m, explored), light: (p) => (explored ? p.glow(100, 48, 60, 44, lit, 0.26) : undefined) },
    { x: 302, paint: (p) => gardenDome(p, m, explored), light: (p) => p.glow(106, 60, 90, 66, lit, explored ? 0.3 : 0.12) },
    { x: 0, paint: (p) => living(p, m, explored), light: (p) => livingLights(p, explored) },
  ]
}
