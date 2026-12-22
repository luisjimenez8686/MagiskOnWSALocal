import type { PlayableBiomeId } from '../../game/world/biomes'
import { hash } from '../sprites/dino/Raster'
import { ball, crate, OAK, PINE } from '../art/build'
import { fissure, hanging, waterfall } from '../art/geo'
import { limb, mass, rock } from '../art/nature'
import { motion } from '../Motion'
import { bayer, clamp, LX, LY, LZ, ramp, rgb, tone, type Painter, type Ramp } from '../art/Painter'
import { B, flag, ivy, lantern, longBone, mound, plant, ribs, skull, tall, track, type Mats } from './kit'
import type { Stage } from './Stage'

const VOID = rgb('#0c0810')
const HOT = rgb('#ff8a1e')
const CORE = rgb('#fff0a0')

// ------------------------------------------------------------------ Guarida del Apex

const MX = 152
/** Boca de 96 px (2,7 m) de alto: por ella cabe el propio Jefe. */
const MOUTH_H = 97

/** Distancia (px) hacia dentro de la boca; negativa = fuera. */
function inMouth(p: Painter, x: number, y: number): number {
  const t = clamp((B + 4 - y) / MOUTH_H, 0, 1)
  const hw = 45 * Math.pow(1 - Math.pow(t, 2.5), 0.62) + (p.noise(x < MX ? 5 : 80, y, 11, 4) - 0.5) * 11
  const over = (B + 4 - MOUTH_H - y) * 2
  return Math.min(hw - Math.abs(x - MX - (1 - t) * 3), over > 0 ? -over : 99)
}

export function cave(p: Stage, m: Mats, biome: PlayableBiomeId, explored: boolean): void {
  tall(p, m, 22, B, 84, 5)
  // Macizo: una cumbre sobre la boca y dos hombros.
  const top = (x: number): number =>
    B - Math.max(112 * Math.exp(-Math.pow(Math.abs(x - 150) / 88, 3.4)), 60 * Math.exp(-Math.pow(Math.abs(x - 62) / 46, 2.6)), 86 * Math.exp(-Math.pow(Math.abs(x - 226) / 58, 3))) + (p.noise(x, 0, 13, 4) - 0.5) * 11 + (p.noise(x, 0, 5, 9) - 0.5) * 4
  mass(p, 8, 296, top, B + 1, m.rock, {
    facet: 15,
    relief: 24,
    seed: 11,
    gully: 0.3,
    ridge: 0.4,
    ...(m.strata ? { strata: m.strata, band: 9 } : {}),
    ...(m.plant === 'pine' || m.plant === 'salt' ? (m.cap ? { cap: m.cap, capTo: 13 } : {}) : m.cap ? { moss: m.cap } : {}),
    end: { ink: 0.62, shadow: 0.2 },
  })
  if (biome === 'fern_valley' || biome === 'primordial_canopy') waterfall(p, 250, top(250) + 3, B, 5, ramp('#8fd0e4', 0.9, '#2a6a94', '#ffffff'), 4)
  // Boca: la roca se hunde en penumbra hasta el negro.
  p.area(MX - 62, 12, MX + 66, B + 1, (x, y) => {
    const d = inMouth(p, x, y)
    if (d < 0) return null
    const light = x < MX ? -0.25 : 0.2
    if (d < 5) return tone(m.rock, -0.35 + light + (p.noise(x, y, 4, 3) - 0.5) * 0.8)
    if (d < 13 + bayer(x, y) * 5) return tone(m.rock, -0.95 + (p.noise(x, y, 5, 7) > 0.62 ? 0.3 : 0))
    if (y > B - 9 + (p.noise(x, 0, 14, 2) - 0.5) * 4) return tone(m.soil, -0.8 + (d > 30 ? -0.2 : 0))
    return d < 22 + bayer(x, y) * 7 ? rgb('#1b1220') : VOID
  })
  // Colmillos de roca en el techo de la boca.
  hanging(p, MX - 32, MX + 35, (x) => {
    let y = 16
    while (y < 80 && inMouth(p, x, y) < 0) y++
    return y - 1
  }, 15, m.plant === 'pine' ? ramp('#a8d4ea', 1, '#3a5aa0', '#ffffff') : m.rock, 8, 10)
  // Bloques que refuerzan el arco.
  for (let k = 0; k <= 22; k++) {
    // De los pies hacia la clave, alternando lados: cada bloque pisa al de abajo.
    const i = k & 1 ? 22 - (k >> 1) : k >> 1
    const a = Math.PI * (1.0 + i * 0.0455)
    const s = 9 + hash(i, 5) * 4 - Math.abs(Math.sin(a)) * 2
    const x = MX + 2 + Math.cos(a) * 53
    const y = B + 4 + Math.sin(a) * 100
    rock(p, x, Math.min(B + 2, y + s * 1.1), s, s * 1.9, m.strata?.[i % m.strata.length] ?? m.rock, i + 21, { facet: 6, cap: i > 6 && i < 16 ? m.cap : undefined })
  }
  // Zarpazos del dueño en el flanco derecho.
  for (let i = 0; i < 4; i++) for (let k = 0; k < 30 - i * 2; k++) {
    const x = 214 + i * 7 + k * 0.42
    const y = 50 + i * 2 + k
    p.put(x, y, tone(m.rock, -1))
    p.put(x + 1, y, tone(m.rock, -0.75))
    p.put(x + 2, y, tone(m.rock, 0.75))
  }
  rock(p, 60, B + 2, 34, 40, m.strata?.[1] ?? m.rock, 31, { cap: m.cap, facet: 12 })
  rock(p, 258, B + 2, 36, 46, m.strata?.[0] ?? m.rock, 37, { cap: m.cap, facet: 13 })
  rock(p, 288, B + 2, 17, 24, m.strata?.[2] ?? m.rock, 43, { cap: m.cap, facet: 9 })
  if (m.cap && m.plant !== 'pine' && m.plant !== 'salt') for (let i = 0; i < 7; i++) {
    const x = 108 + i * 14
    ivy(p, x, top(x) + 2 + (i % 3) * 3, 16 + hash(i, 9) * 22, m.leaf, i + 3)
  }
  // La boca respira: goteo de los colmillos y aliento frío a ras de suelo (burbujas si está sumergida).
  if (p.wet) p.life.push(motion('bubbles', MX - 26, B - 6, 52, 84, '#ecfff8', { s: 4 }), motion('fish', 20, 30, 260, 40, '#f0c040', { c2: '#fff4c0', s: 2 }))
  else {
    for (const [x, y] of [[MX - 21, 38], [MX - 2, 34], [MX + 19, 37]] as const) p.life.push(motion('drip', x, y, 1, B - 6 - y, m.plant === 'ash' || m.plant === 'glow' ? '#ffb45a' : '#bfe8f4', { s: x % 7 }))
    p.life.push(motion('mist', MX - 48, B - 15, 96, 9, m.plant === 'ash' || m.plant === 'glow' ? '#d0a8a8' : '#dfeaf2', { s: 6 }))
  }
  // Restos de comidas anteriores.
  ribs(p, 18, B + 1, 26, 5)
  skull(p, 92, B + 1, 27, -1)
  longBone(p, 196, B - 3, 218, B - 9, 4)
  plant(p, m, 44, B + 1, 17, 6)
  plant(p, m, 232, B + 1, 16, 9)
  plant(p, m, 278, B + 1, 19, 13)
  if (explored) {
    crate(p, 128, B + 1, 20, 16, PINE, 3)
    lantern(p, 149, B)
    lantern(p, 178, B)
    flag(p, 206, B)
  }
}

export function caveLights(p: Stage, m: Mats, explored: boolean): void {
  if (explored) {
    p.glow(149, B - 8, 36, 30, rgb('#ff9a3a'), 0.38)
    p.glow(178, B - 8, 24, 22, rgb('#ff9a3a'), 0.34)
    for (const x of [149, 178] as const) p.rect(x - 2, B - 8, 5, 6, rgb('#fff6c8'))
    p.life.push(motion('glow', 149, B - 8, 58, 46, '#ff9a3a', { s: 11 }), motion('glow', 178, B - 8, 40, 36, '#ff9a3a', { s: 14 }))
  } else {
    // El dueño vigila desde la oscuridad.
    p.life.push(motion('eyes', MX - 1, 58, 21, 12, '#ffcf4a', { c2: '#ff7a2a', s: 1 }))
  }
  if (m.plant === 'ash' || m.plant === 'glow') for (const [x, y, l] of [[72, 78, 26], [196, 34, 28], [236, 70, 30], [104, 32, 22]] as const) {
    p.glow(x + l / 2, y, l * 0.8, 11, HOT, 0.4)
    fissure(p, x, y, l, x, CORE, HOT, rgb('#3a1418'))
  }
}

// ------------------------------------------------------------------ Hábitat del Apex

const EGG = ramp('#e6d7b6', 0.95, '#7a5a5a', '#fffdf0')
const SPOT = ramp('#a8794a')
const STRAW = ramp('#c9a45c', 0.95)
const NX = 150
const NY = 72

/** Rama del nido: palo algo curvo. */
function stick(p: Painter, i: number, a: number, k: number, seed: number, r: Ramp): void {
  const x = NX + Math.cos(a) * 98 * k
  const y = NY + Math.sin(a) * 24 * k
  const len = 26 + hash(i, seed) * 26
  const tilt = -Math.sin(a) * 0.05 + (hash(i, seed + 1) - 0.5) * 1.05
  const dx = Math.cos(tilt) * len * 0.5
  const dy = Math.sin(tilt) * len * 0.42
  limb(p, [[x - dx, y - dy], [x, y + (hash(i, seed + 2) - 0.5) * 4], [x + dx, y + dy]], 3.4 + hash(i, seed + 3) * 1.8, 2, r, i + seed, { bark: 0.6, end: { ink: 0.55, shadow: 0.3 } })
}

export function nest(p: Stage, m: Mats, explored: boolean): void {
  const woods = [m.bark, OAK, PINE] as const
  tall(p, m, 24, B, 104, 7)
  tall(p, m, 274, B, 96, 12)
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

export function nestLights(p: Stage, explored: boolean): void {
  if (!explored) return
  p.glow(118, B - 7, 34, 26, rgb('#ffb14a'), 0.5)
  p.rect(116, B - 9, 5, 6, rgb('#fff6c8'))
  p.life.push(motion('glow', 118, B - 7, 54, 42, '#ffb14a', { s: 12 }))
}

// ------------------------------------------------------------------ Geoda de Ámbar Gigante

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
export function geodeRock(p: Stage, m: Mats): void {
  tall(p, m, 20, B, 78, 9)
  rock(p, 268, B + 1, 34, 52, m.strata?.[1] ?? m.rock, 23, { cap: m.cap, facet: 12 })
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
export function geodeGem(p: Painter, explored: boolean): void {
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

export function geodeFront(p: Stage, m: Mats, explored: boolean): void {
  plant(p, m, 48, B + 1, 16, 5)
  plant(p, m, 286, B + 1, 18, 10)
  if (explored) flag(p, 262, B - 44)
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

export function geodeLights(p: Stage, explored: boolean, night: boolean): void {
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
