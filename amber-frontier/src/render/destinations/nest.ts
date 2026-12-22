import { hash } from '../sprites/dino/Raster'
import { ball, bar, DARK_STEEL, OAK, PINE, poly, STEEL } from '../art/build'
import { limb, mass, rock, tuft } from '../art/nature'
import { motion } from '../Motion'
import { hex, ramp, rgb, tone, type Painter, type Ramp } from '../art/Painter'
import { B, flag, lantern, longBone, mound, plant, ribs, tall, track, type Mats } from './kit'
import type { Part, Stage } from './Stage'

const EGG = ramp('#e6d7b6', 0.95, '#7a5a5a', '#fffdf0')
const SPOT = ramp('#a8794a')
const STRAW = ramp('#c9a45c', 0.95)
const NX = 150
const NY = 72

/** Rama de un nido con centro en `cx, cy`: palo algo curvo. */
function stick(p: Painter, i: number, a: number, k: number, seed: number, r: Ramp, cx = NX, cy = NY, rx = 98, ry = 24): void {
  const x = cx + Math.cos(a) * rx * k
  const y = cy + Math.sin(a) * ry * k
  const len = 26 + hash(i, seed) * 26
  const tilt = -Math.sin(a) * 0.05 + (hash(i, seed + 1) - 0.5) * 1.05
  const dx = Math.cos(tilt) * len * 0.5
  const dy = Math.sin(tilt) * len * 0.42
  limb(p, [[x - dx, y - dy], [x, y + (hash(i, seed + 2) - 0.5) * 4], [x + dx, y + dy]], 3.4 + hash(i, seed + 3) * 1.8, 2, r, i + seed, { bark: 0.6, end: { ink: 0.55, shadow: 0.3 } })
}

/** Nido principal, de 5,6 m de diámetro. */
function main(p: Stage, m: Mats, explored: boolean): void {
  const woods = [m.bark, OAK, PINE] as const
  tall(p, m, 24, B, 104, 7)
  rock(p, 226, B + 1, 44, 60, m.strata?.[0] ?? m.rock, 14, { cap: m.cap, facet: 13 })
  rock(p, 78, B + 1, 34, 46, m.strata?.[1] ?? m.rock, 17, { cap: m.cap, facet: 11 })
  // Montículo que lo aísla de la humedad.
  const top = (x: number): number => B + 1 - mound(x, NX, 146, 50) + (p.noise(x, 0, 12, 5) - 0.5) * 3
  mass(p, 4, 296, top, B + 1, m.soil, { relief: 16, seed: 9, moss: m.turf, end: { ink: 0.55, shadow: 0.2 } })
  track(p, 44, B - 5, m.soil)
  track(p, 262, B - 7, m.soil)
  // Trenzado: del fondo al frente.
  for (let i = 0; i < 30; i++) stick(p, i, Math.PI * (1.02 + (i / 30) * 0.96), 0.96 + hash(i, 4) * 0.1, 11, woods[i % 3] ?? OAK)
  // Cuenco: penumbra y cama de paja y plumón.
  p.begin()
  p.area(NX - 90, NY - 26, NX + 91, NY + 20, (x, y) => {
    const d = Math.hypot((x - NX) / 88, (y - NY) / (y < NY ? 24 : 18))
    if (d > 1) return null
    const v = p.noise(x * 1.6, y * 0.7, 3, 6)
    return tone(STRAW, -0.55 + (y - NY) * 0.03 + (v - 0.5) * 1.4 - (y < NY - 4 ? 0.3 : 0) - (y < NY - 12 ? 0.4 : 0))
  })
  p.end({ ink: 0, shadow: 0 })
  // Huevos a tamaño real: 50 cm los del Apex.
  const eggs = [[106, 71], [126, 66], [148, 69], [171, 66], [192, 72]] as const
  for (const [i, e] of (explored ? eggs.slice(3) : eggs).entries()) {
    const [x, y] = e
    ball(p, x, y, 9.5, 13, EGG, { gloss: 0.7, color: (px, py) => (p.noise(px, py, 3.2, i + 31) > 0.7 ? SPOT : null) })
  }
  if (!explored) {
    // El del centro ya tiene picada la cáscara.
    for (const [x, y] of [[146, 58], [147, 59], [146, 60], [147, 61], [149, 62], [148, 63], [150, 64], [151, 63], [152, 65], [144, 60], [143, 61]] as const) p.put(x, y, rgb('#4a2e26'))
    p.rect(148, 60, 2, 2, rgb('#2a1a1a'))
    p.life.push(motion('hatch', 149, 61, 5, 5, '#e08a3a', { c2: '#d8b078', s: 1 }))
  }
  for (let i = 0; i < 44; i++) stick(p, i, Math.PI * (-0.02 + (i / 44) * 1.04), 0.9 + (i % 3) * 0.06 + hash(i, 8) * 0.06, 47, woods[(i * 2) % 3] ?? OAK)
  // Plumas mudadas entre las ramas.
  for (const [x, y, c] of [[84, 82, '#d9603a'], [122, 95, '#e8dcc0'], [180, 94, '#d9603a'], [214, 84, '#e8dcc0']] as const) {
    p.begin()
    for (let k = 0; k < 11; k++) for (let w = -1; w <= 1; w++) if (Math.abs(w) < 1 + Math.sin((k / 11) * Math.PI)) p.put(x + k, y - k * 0.5 + w, tone(ramp(c), w < 0 ? 0.5 : w > 0 ? -0.4 : 0.1))
    p.end({ ink: 0.45, shadow: 0.2 })
  }
  // Insectos que rondan la paja (o el banco de peces que la limpia).
  if (p.wet) p.life.push(motion('fish', 30, 34, 240, 30, '#f08a3a', { c2: '#fff0dc', s: 3 }), motion('bubbles', 118, 62, 60, 56, '#ecfff8', { s: 7 }))
  else p.life.push(motion('flit', 176, 34, 90, 40, '#ffc04a', { c2: '#fff4d0', s: 4, z: 2 }), motion('flit', 40, 50, 80, 36, '#e8f0ff', { c2: '#8ab8ff', s: 9, z: 2 }), motion('mist', 20, B - 12, 260, 8, '#eef4ea', { s: 5 }))
  ribs(p, 222, B, 20, 5)
  longBone(p, 60, B - 3, 82, B - 7, 4)
  plant(p, m, 14, B + 1, 18, 4)
  plant(p, m, 104, B + 1, 13, 8)
  plant(p, m, 196, B + 1, 14, 11)
  plant(p, m, 288, B + 1, 20, 15)
  if (explored) {
    lantern(p, 118, B - 1)
    flag(p, 244, B - 6)
  }
}

function mainLights(p: Stage, explored: boolean): void {
  if (!explored) return
  p.glow(118, B - 7, 34, 26, rgb('#ffb14a'), 0.5)
  p.rect(116, B - 9, 5, 6, rgb('#fff6c8'))
  p.life.push(motion('glow', 118, B - 7, 54, 42, '#ffb14a', { s: 12 }))
}

// ------------------------------------------------------------------ Guardería y abrevadero

const MOUTH = ramp('#d8485a', 1, '#5a1430', '#ffc0c0')
const DOWN = ramp('#d89a4a', 1, '#5a2a24', '#fff0c8')
const DOWN_B = ramp('#b8683a', 1, '#46201f', '#ffe0b0')

/** Cría asomada al nido: cuerpo de plumón, cabezota con el hocico abierto y ojo enorme. Se mece desde el nido. */
function hatchling(p: Stage, x: number, base: number, h: number, dir: 1 | -1, r: Ramp, s: number, open: boolean): void {
  const q = p.part(base, 3.4, s)
  const hx = x + dir * 3
  const hy = base - h
  const belly = ramp('#f2dcae', 1, '#7a4a34', '#fffbe8')
  ball(q, x - dir * 2, base - 6, 11, 11, r, { tex: (px, py) => ((px * 2 + py) % 5 === 0 ? -0.35 : 0.05), color: (px, py) => (Math.hypot((px - x - dir * 4) / 6, (py - base + 5) / 8) < 1 ? belly : null) })
  limb(q, [[x - dir, base - 9], [x + dir, hy + 5]], 9, 8, r, 3, { bark: 0.15 })
  q.begin()
  // Quijada, boca y hocico.
  if (open) {
    poly(q, [[hx + dir * 2, hy + 2], [hx + dir * 11, hy + 8], [hx + dir * 9, hy + 10], [hx, hy + 6]], belly, { bare: true })
    poly(q, [[hx + dir * 2, hy], [hx + dir * 12, hy + 1], [hx + dir * 10, hy + 7], [hx + dir * 2, hy + 4]], (_px, py) => tone(MOUTH, py < hy + 3 ? -0.6 : 0.3), { bare: true })
  }
  ball(q, hx + dir * 7, hy + (open ? -1 : 2), 6.4, open ? 3.4 : 4.4, r, { bare: true, l: 0.12 })
  ball(q, hx, hy - 1, 8.4, 7.6, r, { bare: true, tex: (px, py) => (py < hy - 4 && (px + py) % 4 === 0 ? -0.5 : 0.05) })
  // Penacho.
  for (const [d, l] of [[-3, 5], [0, 6], [3, 4]] as const) for (let k = 0; k < l; k++) q.rect(hx - dir * (d + 1) - dir * k * 0.6, hy - 7 - k, 2, 1, tone(r, k > 2 ? -0.7 : 0.3))
  q.end({ ink: 0.62, shadow: 0.2 })
  q.rect(hx + dir - 2, hy - 4, 5, 5, tone(belly, 0.5))
  q.rect(hx + dir - 1, hy - 4, 4, 5, rgb('#1d1016'))
  q.rect(hx + dir - 1, hy - 4, 2, 2, rgb('#ffffff'))
  q.put(hx + dir * 11, hy + (open ? -2 : 1), rgb('#2a1418'))
}

function nursery(p: Stage, m: Mats, explored: boolean): void {
  const woods = [m.bark, OAK, PINE] as const
  const cx = 78
  const cy = B - 40
  tall(p, m, 8, B, 98, 12)
  tall(p, m, 256, B, 92, 6)
  rock(p, 128, B + 1, 26, 44, m.strata?.[1] ?? m.rock, 29, { cap: m.cap, facet: 10 })
  // Suelo tendido que baja hasta el agua.
  mass(p, -20, 270, (x) => B + 1 - mound(x, cx, 96, 30) - (x > 236 ? (x - 236) * 0.16 : 0) - 3 + (p.noise(x, 0, 12, 15) - 0.5) * 3, B + 1, m.soil, { relief: 13, seed: 19, moss: m.turf, end: { ink: 0.5, shadow: 0.2 } })
  // Tronco caído, hueco y con musgo, que cierra la guardería.
  limb(p, [[132, B - 13], [178, B - 17], [234, B - 22]], 21, 17, m.bark, 6, { bark: 0.8 })
  p.begin()
  ball(p, 133, B - 13, 6, 10.5, OAK, { bare: true, tex: (x, y) => (Math.hypot((x - 133) / 6, (y - B + 13) / 10.5) < 0.66 ? -2 : (Math.floor(Math.hypot((x - 133) * 1.7, y - B + 13)) % 3 === 0 ? -0.5 : 0.2)) })
  p.end({ ink: 0.55, shadow: 0 })
  if (m.plant !== 'salt') for (let i = 0; i < 26; i++) {
    const x = 142 + hash(i, 91) * 88
    p.rect(x, B - 24 - (x - 142) * 0.09 + hash(i, 92) * 5, 4, 2, tone(m.cap ?? m.turf, 0.4 - hash(i, 93) * 0.6))
  }
  for (const [x, a] of [[196, -1.1], [222, -2]] as const) limb(p, [[x, B - 26], [x + Math.cos(a) * 14, B - 26 + Math.sin(a) * 15], [x + Math.cos(a) * 17, B - 26 + Math.sin(a) * 26]], 5, 2, m.bark, x, { bark: 0.6 })
  // Nido pequeño: el fondo, las crías y el frente.
  for (let i = 0; i < 20; i++) stick(p, i, Math.PI * (1.02 + (i / 20) * 0.96), 0.96 + hash(i, 14) * 0.1, 61, woods[i % 3] ?? OAK, cx, cy, 52, 14)
  p.begin()
  p.area(cx - 48, cy - 15, cx + 49, cy + 12, (x, y) => {
    if (Math.hypot((x - cx) / 47, (y - cy) / (y < cy ? 14 : 11)) > 1) return null
    return tone(STRAW, -0.6 + (y - cy) * 0.04 + (p.noise(x * 1.6, y * 0.7, 3, 26) - 0.5) * 1.4)
  })
  p.end({ ink: 0, shadow: 0 })
  hatchling(p, 50, cy + 5, 22, 1, DOWN, 2.1, false)
  hatchling(p, 79, cy + 5, 28, 1, DOWN_B, 3.6, true)
  hatchling(p, 108, cy + 5, 20, -1, DOWN, 5.2, true)
  const rim = p.part(B, 0, 0)
  for (let i = 0; i < 28; i++) stick(rim, i, Math.PI * (-0.02 + (i / 28) * 1.04), 0.9 + (i % 3) * 0.06 + hash(i, 18) * 0.06, 77, woods[(i * 2) % 3] ?? OAK, cx, cy, 52, 15)
  // Cáscaras rotas y el pescado que les han traído.
  for (const [x, w] of [[28, 6], [118, 7], [134, 5]] as const) {
    p.begin()
    p.area(x - w, B - w, x + w + 1, B + 1, (px, py) => (Math.hypot((px - x) / w, (py - B) / w) > 1 || py < B - w * 0.5 + ((px - x + 20) % 4 < 2 ? -1 : 1) ? null : tone(EGG, 0.3 - (px - x) * 0.09)))
    p.end({ ink: 0.5, shadow: 0.2 })
  }
  // Abrevadero con carrizos: aquí bebe la familia.
  const cold = m.plant === 'pine' || m.plant === 'salt'
  const pool = m.plant === 'ash' ? ramp('#7a8a94', 0.9, '#2a3040', '#e8eef0') : ramp(cold ? '#9fd0ea' : '#3f9cb4', 0.9, '#174a6e', '#eefcff')
  p.begin()
  p.area(142, B - 9, 250, B + 1, (x, y) => {
    const e = Math.sqrt(Math.max(0, 1 - Math.pow((x - 196) / 53, 2)))
    if (y < B - e * 8) return null
    return tone(pool, (p.noise(x * 0.5, y * 3, 7, 3) - 0.5) * 1.8 + (y < B - e * 8 + 1 ? 0.8 : 0) - (y - B + 9) * 0.05)
  })
  p.end({ ink: 0.35, shadow: 0 })
  for (const [x, r, h] of [[144, 9, 8], [160, 6, 4], [246, 10, 9]] as const) rock(p, x, B + 2, r, h, m.strata?.[0] ?? m.rock, x, { facet: 6, cap: m.cap })
  if (!cold) for (const [x, h] of [[232, 34], [240, 28], [152, 24]] as const) tuft(p.front, x, B + 1, h, 9, m.leaf, x, { head: ramp('#7a4f30') })
  track(p, 262, B - 4, m.soil)
  p.life.push(motion('glint', 152, B - 6, 88, 6, hex(pool[6]), { s: 4 }), motion('dragonfly', 170, 50, 70, 40, '#e0603a', { c2: '#fff4e0', s: 6, z: 2 }), motion('flit', 40, 30, 80, 30, '#ffc04a', { c2: '#fff4d0', s: 1, z: 2 }))
  plant(p, m, 10, B + 1, 17, 7)
  plant(p, m, 126, B + 1, 13, 4)
  plant(p, m, 266, B + 1, 18, 9)
  if (explored) {
    // Cámara de seguimiento sobre trípode: la familia se queda en su sitio.
    for (const d of [-8, 0, 8] as const) bar(p, 214, B - 44, 214 + d, B - 2, 1.8, DARK_STEEL)
    p.begin()
    p.rect(204, B - 53, 17, 10, tone(DARK_STEEL, 0.3))
    p.rect(198, B - 51, 6, 6, tone(STEEL, 0.5))
    p.end()
    p.life.push(motion('beacon', 218, B - 50, 9, 9, '#ff5a4a', { c2: '#ffffff', s: 2 }))
  }
}

/** Hábitat del Apex: el gran nido, la guardería con tres crías, el tronco caído y el abrevadero. */
export function nestParts(m: Mats, explored: boolean): readonly Part[] {
  return [
    { x: 292, paint: (p) => nursery(p, m, explored) },
    { x: 0, paint: (p) => main(p, m, explored), light: (p) => mainLights(p, explored) },
  ]
}
