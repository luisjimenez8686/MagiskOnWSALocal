import { hash } from '../sprites/dino/Raster'
import { ball, bar, cable, crate, DARK_STEEL, OAK, PINE, poly, post, rail, RUST, STEEL } from '../art/build'
import { limb, mass, rock } from '../art/nature'
import { motion } from '../Motion'
import { LX, LY, LZ, ramp, rgb, tone, type Painter, type Ramp } from '../art/Painter'
import { B, flag, ivy, lantern, plant, tall, type Mats } from './kit'
import type { Part, Stage } from './Stage'


const GOLD = ramp('#f29a1f', 1, '#4a1608', '#fff7c0')
const HONEY = ramp('#d9780f', 1, '#3a1006', '#ffe79a')
const RIND = ramp('#d8d0c2', 0.95, '#54465e', '#ffffff')
const GX = 150
const GY = 66

/** Prisma tallado: tres caras con luz propia y punta en bisel. */
export function shard(p: Painter, x: number, y: number, len: number, w: number, a: number, r: Ramp): void {
  const dx = Math.cos(a)
  const dy = Math.sin(a)
  const nx = -dy
  const ny = dx
  const face = (n: number): number => (nx * n * LX + ny * n * LY) * 0.9 + LZ * 0.35 - 0.05
  p.begin()
  for (let k = 0; k <= len; k += 0.6) {
    const t = k / len
    const hw = (w / 2) * (t > 0.74 ? 1 - (t - 0.74) / 0.26 : 0.86 + t * 0.19)
    for (let j = -hw; j <= hw; j += 0.6) {
      const u = j / (w / 2)
      const l = (u < -0.35 ? face(-1) : u > 0.4 ? face(1) : 0.3) + (Math.abs(u + 0.35) < 0.14 ? 0.55 : 0) + (t > 0.74 ? 0.3 : 0) - (1 - t) * 0.35
      p.put(x + dx * k + nx * j, y + dy * k + ny * j, tone(r, l))
    }
  }
  p.end({ ink: 0.5, shadow: 0.25 })
}

/** Capa de roca: peñasco de 3 m partido por la mitad. */
function rockArt(p: Stage, m: Mats): void {
  tall(p, m, 20, B, 78, 9)
  rock(p, 36, B + 1, 30, 34, m.strata?.[2] ?? m.rock, 27, { cap: m.cap, facet: 10 })
  rock(p, GX, B + 1, 106, 114, m.strata?.[0] ?? m.rock, 6, { cap: m.cap, facet: 17, sharp: 2.8 })
  p.area(GX - 100, 4, GX + 101, B - 2, (x, y) => {
    const d = crust(p, x, y)
    if (d > 1 || d < 0.8) return null
    return d > 0.955 ? tone(RIND, -0.7) : tone(RIND, (y > GY ? 0.35 : -0.25) + (p.noise(x, y, 4, 3) - 0.5) * 0.7)
  })
}

function crust(p: Painter, x: number, y: number): number {
  return Math.hypot((x - GX) / 88, (y - GY) / 55) + (p.noise(x, y, 16, 7) - 0.5) * 0.13
}

/** Capa de ámbar: conserva su luz propia aunque caiga la noche. */
function gemArt(p: Painter, explored: boolean): void {
  p.area(GX - 100, 4, GX + 101, B - 2, (x, y) => {
    const d = crust(p, x, y)
    if (d > 0.87) return null
    if (d > 0.82) return tone(HONEY, -0.5 + (p.noise(x, y, 3, 5) - 0.5) * 0.8)
    return tone(HONEY, -0.95 + (p.noise(x, y, 7, 8) > 0.6 ? 0.25 : 0))
  })
  // Drusa: tres coronas de cristales que apuntan al centro.
  for (const [ring, n, len, w] of [[0.84, 34, 30, 9], [0.86, 30, 21, 8], [0.9, 38, 13, 6]] as const) for (let i = 0; i < n; i++) {
    const a = ((i + ((ring * 50) % 1)) / n) * Math.PI * 2
    const x = GX + Math.cos(a) * 86 * ring
    const y = GY + Math.sin(a) * 53 * ring
    if (y > B - 5) continue
    shard(p, x, y, len * (0.75 + hash(i, n) * 0.6), w * (0.8 + hash(i, n + 1) * 0.5), a + Math.PI + (hash(i, n + 2) - 0.5) * 0.45, i % 4 === 0 ? HONEY : GOLD)
  }
  // Bloque pulido con la gran inclusión: más claro en el centro, donde lo atraviesa la luz.
  ball(p, GX, GY + 7, 35, 28, HONEY, { l: 0.05 })
  ball(p, GX - 1, GY + 6, 32, 25, GOLD, { bare: true, l: 0.2, tex: (x, y, dx, dy) => (p.noise(x, y * 1.6, 11, 4) - 0.5) * 0.4 + (1 - Math.hypot(dx, dy)) * 0.3 })
  if (!explored) chick(p, GX, GY + 9)
  else {
    ball(p, GX, GY + 9, 19, 14, HONEY, { l: -0.6, end: { ink: 0.5, shadow: 0 } })
    lantern(p, GX, GY + 21)
  }
  for (let k = 0; k < 13; k++) p.put(GX - 25 + k * 0.8, GY - k * 0.95, GOLD[6])
  for (let k = 0; k < 6; k++) p.put(GX - 21 + k * 0.8, GY + 2 - k * 0.95, GOLD[6])
  // Esquirlas al pie.
  for (const [x, len, a] of [[62, 30, -1.95], [75, 40, -1.55], [89, 25, -1.2], [214, 33, -1.85], [228, 45, -1.5], [243, 28, -1.1]] as const) shard(p, x, B + 2, len, 9, a, GOLD)
  for (let i = 0; i < 16; i++) shard(p, 26 + hash(i, 6) * 250, B + 1, 5 + hash(i, 8) * 7, 4, -Math.PI / 2 + (hash(i, 9) - 0.5), i % 3 ? GOLD : HONEY)
}

function frontArt(p: Stage, m: Mats, explored: boolean): void {
  plant(p, m, 48, B + 1, 16, 5)
  if (explored) flag(p, 262, B)
}

/** Cría emplumada de 60 cm, acurrucada en el ámbar: se lee como silueta a contraluz. */
const CHICK = [
  '..................hhhh..............',
  '.................hhhhhh.............',
  '.................hhohhhhh...........',
  '.................hhhhhhhhhb.........',
  '..................hhhh...bbb........',
  '.................ffhh...............',
  '................fffh................',
  '......ffff.....fffh.................',
  '....fffffffffffffhh.................',
  '..ffffwwfffffffhhhh.................',
  '..fffwwwwwfffhhhhhh.................',
  '.tffffwwwwwwwwhhhhl.................',
  '.tfffffwwwwwwwwhhl..................',
  '.tt.ffffhwwwwwhhl...................',
  '.tt...fffhhhhhh.l...................',
  '..tt....hhhh....ll..................',
  '..ttt...hh.......lll................',
  '...tttt.lll......................t..',
  '.....ttttttttt................ttt...',
  '........tttttttttttttttttttttttt....',
  '..............tttttttttttt..........',
] as const
function chick(p: Painter, x: number, y: number): void {
  const ink = ramp('#7a300c', 1, '#2a0a06', '#e08a2a')
  p.begin()
  for (let j = 0; j < CHICK.length; j++) {
    const row = CHICK[j] ?? ''
    for (let i = 0; i < row.length; i++) {
      const c = row[i]
      if (c === '.') continue
      const l = c === 'o' ? 1 : c === 'w' ? ((i + j) % 3 === 0 ? 0.55 : 0.1) : c === 'f' ? ((i * 2 + j) % 4 === 0 ? 0.3 : -0.35) : c === 't' ? ((i + j) % 5 === 0 ? 0.1 : -0.5) : c === 'l' ? -0.2 : -0.6
      p.put(x - 17 + i, y - 11 + j, tone(ink, l))
    }
  }
  p.end({ ink: 0.35, shadow: 0.12 })
}

function geodeLights(p: Stage, explored: boolean, night: boolean): void {
  p.glow(GX, GY + 6, 80, 52, rgb('#ffb52e'), night ? 0.2 : 0.12)
  // La luz late dentro del ámbar, la drusa destella y se desprende polvo dorado.
  p.life.push(
    motion('glow', GX, GY + 6, 128, 92, '#ffb52e', { s: 3 }), motion('glow', GX, GY + 8, 62, 48, '#fff0a0', { s: 4 }),
    motion('sparkle', GX - 84, 16, 168, 92, '#fff6c8', { s: 2 }), motion('sparkle', 54, B - 40, 200, 36, '#ffe08a', { s: 9 }),
    motion(p.wet ? 'bubbles' : 'ember', GX - 66, GY + 38, 132, 66, p.wet ? '#fff0c0' : '#ffd27a', { c2: '#fff8dc', s: 5 }),
  )
  for (const [x, y] of [[100, 40], [212, 84], [150, 20]] as const) {
    p.put(x, y, rgb('#ffffff'))
    for (const k of [-2, -1, 1, 2] as const) {
      p.put(x + k, y, rgb('#fff6c8'), 0.75 - Math.abs(k) * 0.25)
      p.put(x, y + k, rgb('#fff6c8'), 0.75 - Math.abs(k) * 0.25)
    }
  }
  if (explored) p.glow(GX, GY + 15, 30, 24, rgb('#fff0b0'), 0.5)
}

// ------------------------------------------------------------------ Mina de ámbar

const RUSTY = ramp('#9a6a4a')

/** Perfil del farallón de la mina. */
function cliff(p: Painter, x: number): number {
  return B - Math.max(0, 104 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x - 168) / 132, 3.4)), 0.7)) + (p.noise(x, 0, 14, 21) - 0.5) * 9 + (p.noise(x, 0, 5, 3) - 0.5) * 3
}

/** Distancia (−1…1) al centro del filón, que cruza el farallón en diagonal. */
function vein(p: Painter, x: number, y: number): number {
  const c = 34 + (x - 60) * 0.2 + Math.sin(x * 0.045) * 9 + (p.noise(x, 0, 18, 8) - 0.5) * 14
  return (y - c) / (12 + p.noise(x, 3, 15, 5) * 11)
}

function mineRock(p: Stage, m: Mats): void {
  tall(p, m, 268, B, 84, 9)
  mass(p, 30, 288, (x) => cliff(p, x), B + 1, m.strata?.[0] ?? m.rock, { facet: 15, relief: 20, seed: 18, gully: 0.3, ridge: 0.3, ...(m.strata ? { strata: m.strata, band: 10 } : {}), ...(m.cap ? { cap: m.cap, capTo: 9 } : {}), end: { ink: 0.6, shadow: 0.25 } })
  // Roca madre picada a los lados del filón.
  p.area(44, 8, 300, B - 8, (x, y) => {
    const d = Math.abs(vein(p, x, y))
    return d < 1.25 && y > cliff(p, x) + 5 ? tone(RIND, -0.35 - (d < 1.05 ? 0.4 : 0) + (p.noise(x, y, 4, 6) - 0.5) * 0.8) : null
  })
  // Bocamina entibada de 2 m.
  p.area(196, B - 72, 246, B + 1, (x, y) => tone(ramp('#1c1420'), (x < 206 ? -0.2 : -0.7) + (y > B - 5 ? 0.6 : 0)))
  for (const x of [196, 244] as const) limb(p, [[x, B + 1], [x + (x < 220 ? 3 : -3), B - 70]], 6, 5, OAK, x, { bark: 0.6 })
  limb(p, [[190, B - 72], [252, B - 70]], 7, 7, OAK, 5, { bark: 0.6 })
}

function mineGem(p: Stage): void {
  p.area(44, 8, 300, B - 8, (x, y) => {
    const d = Math.abs(vein(p, x, y))
    if (d > 1 || y < cliff(p, x) + 7 || (x > 194 && x < 248 && y > B - 74)) return null
    return tone(d > 0.86 ? HONEY : GOLD, d > 0.86 ? -0.6 : -0.1 - d * 0.5 + (p.noise(x, y, 5, 7) - 0.5) * 1.1)
  })
  for (let i = 0; i < 40; i++) {
    const x = 54 + hash(i, 61) * 214
    let y = 12
    while (y < B - 12 && vein(p, x, y) < (hash(i, 62) - 0.5) * 1.5) y++
    if (y < cliff(p, x) + 10 || y > B - 14 || (x > 186 && x < 254 && y > B - 80)) continue
    shard(p, x, y, 8 + hash(i, 63) * 15, 5 + hash(i, 64) * 3, -Math.PI / 2 + (hash(i, 65) - 0.5) * 2.2, i % 4 ? GOLD : HONEY)
  }
  // Montón recogido y carga de la vagoneta.
  for (let i = 0; i < 9; i++) shard(p, 262 + i * 3, B + 1, 7 + hash(i, 70) * 9, 5, -Math.PI / 2 + (hash(i, 71) - 0.5) * 1.5, i % 3 ? GOLD : HONEY)
  for (let i = 0; i < 8; i++) shard(p, 141 + i * 5, B - 22, 8 + hash(i, 73) * 8, 6, -Math.PI / 2 + (hash(i, 74) - 0.5) * 1.3, i % 3 ? GOLD : HONEY)
  // Bloque de media tonelada que cuelga de la grúa, con su libélula dentro.
  const load = p.part(null, 3.4, 2.1)
  cable(load, 38, 6, 38, 46, 0, rgb('#3a3040'))
  cable(load, 38, 40, 26, 50, 0, rgb('#3a3040'))
  cable(load, 38, 40, 50, 50, 0, rgb('#3a3040'))
  ball(load, 38, 60, 17, 13, HONEY)
  ball(load, 37, 59, 14, 10, GOLD, { bare: true, l: 0.2 })
  const ink = rgb('#6a2a10')
  for (let k = -8; k < 8; k++) load.rect(38 + k, 60 + k * 0.25, 1, k < -4 ? 3 : 2, ink)
  for (const s of [-1, 1] as const) for (let k = 0; k < 9; k++) load.put(34 + k * 0.5, 60 - s * k, ink, 0.6)
}

function mineFront(p: Stage, m: Mats, explored: boolean): void {
  // Grúa de brazo: poste arriostrado y pluma, con el cabrestante.
  post(p, 12, 0, B + 1, 6, RUSTY, { bands: 24 })
  bar(p, 6, 5, 48, 3, 4, RUSTY)
  bar(p, 12, 32, 38, 6, 2.6, RUSTY)
  bar(p, 12, B - 34, -8, B, 3, RUSTY)
  ball(p, 38, 5, 3.4, 3.4, DARK_STEEL)
  ball(p, 17, B - 38, 7, 7, DARK_STEEL, { tex: (x, y) => (Math.hypot(x - 17, y - B + 38) < 3 ? 0.8 : (x + y) % 4 === 0 ? -0.4 : 0) })
  cable(p, 38, 5, 18, B - 40, 0, rgb('#3a3040'))
  // Andamio de dos plantas (2 m cada una) con sus escalas.
  for (const x of [62, 104, 146, 186] as const) post(p, x, 22, B + 1, 3, PINE, { kind: 'wood' })
  for (const [y, x0, x1] of [[46, 56, 150], [B - 38, 98, 192]] as const) {
    p.begin()
    p.area(x0, y, x1, y + 5, (x, yy) => tone(PINE, (yy === y ? 0.7 : yy === y + 4 ? -0.7 : -0.05) + (x % 11 === 0 ? -0.5 : 0)))
    p.end({ ink: 0.55, shadow: 0.35 })
    rail(p, x0 + 2, x1 - 4, y, 14, OAK, 15)
  }
  for (const [a, b, y0, y1] of [[62, 104, B, B - 38], [146, 104, B - 40, 50]] as const) bar(p, a, y0, b, y1, 2, OAK)
  for (const [x0, y0, y1] of [[78, B, 48], [158, B, B - 36]] as const) {
    for (const d of [0, 10] as const) limb(p, [[x0 + d, y0], [x0 + d + 3, y1]], 2.4, 2.4, PINE, d)
    for (let y = y1 + 6; y < y0 - 2; y += 7) p.rect(x0 + 1 + ((y0 - y) / (y0 - y1)) * 3, y, 11, 2, tone(PINE, 0.6))
  }
  // Pico, cubo y farol sobre las tablas.
  bar(p, 120, 45, 130, 28, 2, OAK)
  bar(p, 124, 27, 137, 31, 2.4, STEEL)
  // Vía estrecha y vagoneta.
  for (let x = 110; x < 288; x += 12) p.rect(x, B - 1, 7, 2, tone(OAK, -0.2))
  p.begin()
  p.rect(108, B - 3, 180, 1, tone(STEEL, 0.7))
  p.rect(108, B - 2, 180, 1, tone(STEEL, -0.3))
  p.end({ ink: 0.4, shadow: 0 })
  poly(p, [[134, B - 25], [184, B - 25], [177, B - 8], [141, B - 8]], (x, y) => tone(p.fbm(x, y, 9, 4) > 0.6 ? RUST : DARK_STEEL, 0.35 - (y - B + 25) * 0.05 - (x - 134) * 0.008 + (y < B - 23 ? 0.4 : 0) + ((x - 134) % 16 === 0 ? -0.5 : 0)))
  for (const x of [147, 171] as const) ball(p, x, B - 6, 5, 5, STEEL, { tex: (px, py) => (Math.hypot(px - x, py - B + 6) < 2 ? -1 : 0) })
  crate(p, 220, B + 1, 24, 19, PINE, 6)
  for (const [x, s] of [[34, 15], [96, 11], [252, 14], [288, 16]] as const) plant(p, m, x, B + 1, s, x)
  for (let i = 0; i < 5; i++) ivy(p, 70 + i * 44, cliff(p, 70 + i * 44) + 3, 12 + hash(i, 5) * 20, m.leaf, i + 15)
  if (explored) {
    lantern(p, 112, 46)
    lantern(p, 200, B)
  }
}

function mineLights(p: Stage, explored: boolean, night: boolean): void {
  for (const [x, y, r] of [[96, 42, 46], [170, 56, 50], [240, 70, 40]] as const) p.glow(x, y, r, r * 0.6, rgb('#ffb52e'), night ? 0.2 : 0.1)
  p.life.push(
    motion('sparkle', 54, 20, 214, 60, '#fff6c8', { s: 5 }), motion('glow', 38, 60, 54, 44, '#ffb52e', { s: 7 }), motion('glow', 160, B - 30, 54, 36, '#ffb52e', { s: 2 }),
    motion('drip', 226, B - 66, 1, 60, '#bfe8f4', { s: 4 }), motion('ember', 70, 70, 180, 50, '#ffd27a', { c2: '#fff8dc', s: 8 }),
  )
  if (!explored) {
    p.life.push(motion('eyes', 222, B - 30, 7, 1, '#ffe07a', { c2: '#ffb02a', s: 3 }))
    return
  }
  p.glow(112, 38, 26, 20, rgb('#fff0b0'), 0.5)
  p.glow(200, B - 8, 26, 20, rgb('#fff0b0'), 0.5)
}

/** Geoda de Ámbar Gigante y la mina que seguía su filón. Tres capas: la del medio guarda la luz del ámbar. */
export const geodeRock = (m: Mats): readonly Part[] => [{ x: 288, paint: (p) => mineRock(p, m) }, { x: 0, paint: (p) => rockArt(p, m) }]
export const geodeGem = (explored: boolean): readonly Part[] => [{ x: 288, paint: (p) => mineGem(p) }, { x: 0, paint: (p) => gemArt(p, explored) }]
export const geodeFront = (m: Mats, explored: boolean): readonly Part[] => [
  { x: 288, paint: (p) => mineFront(p, m, explored), light: (p, night) => mineLights(p, explored, night) },
  { x: 0, paint: (p) => frontArt(p, m, explored), light: (p, night) => geodeLights(p, explored, night) },
]
