import type { BiomeId } from '../../game/world/biomes'
import { clamp, ramp, rgb, tone, type Painter, type Ramp, type RGB } from '../art/Painter'
import {
  BARK, cone, DEEP, FERN, hill, hut, LEAF, palm, peak, pine, redwood, RIVER, SAND, scatter, smooth, SNOW, STONE, tree, TILT,
  type Isle, type Model, type Noise, type Prop, type Spot,
} from './isleKit'

/** Las catorce maquetas de la carta, una por bioma. */

const GRASS = ramp('#7fb24c', 0.9, '#1f4f48', '#fbffb0')
const ORANGE = ramp('#d8783a', 1, '#5a1e34', '#ffe0a0')
const CREAM = ramp('#efc684', 0.9, '#7a3c3c', '#fff6d6')
const RUSTY = ramp('#b04c30', 1, '#3c1430', '#ffc080')
const MUD = ramp('#6c6248', 1, '#1c2230', '#e8dca0')
const BOG = ramp('#3f7f78', 1, '#10303c', '#d0ffe0')
const MOSS = ramp('#6f9440', 1, '#1a3434', '#e8f090')
const BOREAL = ramp('#2f6a56', 1, '#0c2238', '#c8f0c0')
const ICE = ramp('#8fd0f0', 0.9, '#3460a8', '#ffffff')
const SALT = ramp('#eef0fa', 0.7, '#7c80c0', '#ffffff')
const ASH = ramp('#5c525c', 1, '#141020', '#e0c8b8')
const LAVA = ramp('#ff7a24', 1, '#a01c24', '#fff2a0')
const RED = ramp('#c2563a', 1, '#4a1630', '#ffcf90')
const RED2 = ramp('#e39a62', 1, '#6a2838', '#fff0c0')
const TEAL = ramp('#2fc4b0', 0.9, '#0e5a70', '#e8ffe8')
const YOLK = ramp('#f0c048', 0.9, '#a04c20', '#fffbd0')
const BASALT = ramp('#4c4460', 1, '#100c20', '#c8b8e8')
const DUNE = ramp('#e8ae5e', 0.95, '#8a3e3a', '#fff2c0')
const PINK = ramp('#f39ac0', 0.9, '#8c3c78', '#fff4fa')
const PALE = ramp('#fbd6e2', 0.8, '#b06898', '#ffffff')
const LAGOON = ramp('#3fd0d8', 0.8, '#1878a8', '#f4fff0')
const VILE = ramp('#a878f0', 0.9, '#3c2470', '#f4e4ff')
const CYAN = ramp('#38dcec', 0.9, '#14648c', '#f0ffff')
const GINKGO = ramp('#f2c23a', 0.95, '#9a4c24', '#fff8c0')
const CRIMSON = ramp('#c8402e', 1, '#4a1430', '#ffc48a')
const COPPER = ramp('#e08434', 1, '#6a2430', '#ffe6a0')
const RUSSET = ramp('#a9542c', 1, '#36162c', '#ffc07a')
const TAWNY = ramp('#b7a24a', 0.9, '#4a4030', '#fff4b0')
const MERE = ramp('#6fa6bc', 0.9, '#2c5478', '#fff8e0')
const SLATE = ramp('#5f6f8e', 1, '#141c40', '#dcecff')
const ABYSS = ramp('#1c4f9c', 0.9, '#0a1444', '#7fdcf4')
const ROOFR = ramp('#d0543c')
const ROOFT = ramp('#2f9c94')
const WOOD = ramp('#b98a56')

const speck = (n: Noise, s: Spot, seed: number, size = 3): number => (n(s.X, s.Z, size, seed) - 0.5) * 0.9
/** Playa en la orilla y suelo dentro. */
const beach = (s: Spot, l: number, n: Noise, r: Ramp, wide = 0.1): RGB => tone(s.e < wide + (n(s.X, s.Z, 9, 3) - 0.5) * 0.08 ? SAND : r, l + speck(n, s, 5) * 0.5)
const rockWall = (r: Ramp) => (s: Spot, h: number, l: number, n: Noise): RGB => tone(h < 1.6 ? SAND : r, l + (n(s.X * 1.4, h * 3, 3, 9) - 0.5) * 0.9 - (h < 1.6 ? 0.35 : 0.1))
const at = (X: number, Z: number, draw: Prop['draw']): Prop => ({ X, Z, draw })
const on = (list: readonly (readonly [number, number, number])[], fn: (p: Painter, x: number, y: number, k: number, i: number) => void): Prop[] => list.map(([X, Z, k], i) => at(X, Z, (p, x, y) => fn(p, x, y, k, i)))

const fern: Model = {
  seed: 3,
  rise: (s, n) => 2 + smooth(0, 0.3, s.e) * 1.5 + hill(s, -20, -14, 24, 13) + hill(s, 20, -18, 26, 16) + hill(s, 6, -32, 22, 10) + n(s.X, s.Z, 12, 1) * 3 * smooth(0.05, 0.4, s.e) - smooth(3.4, 1, Math.abs(s.X - bend(s.Z))) * smooth(-24, -10, s.Z) * 3,
  top: (s, l, n) => {
    const d = Math.abs(s.X - bend(s.Z))
    if (d < 2.1 && s.Z > -20) return tone(RIVER, 0.3 + (n(s.X, s.Z * 0.6, 3, 4) - 0.5) * 1.1)
    return beach(s, l, n, d < 4 && s.Z > -20 ? FERN : GRASS)
  },
  wall: rockWall(STONE),
  props: (_i, n) => [
    ...on(scatter(n, 24, 40, 1).filter(([X, Z]) => Math.abs(X - bend(Z)) > 5 && Math.hypot(X - 20, Z - 14) > 9), (p, x, y, k, i) => (i % 4 === 1 ? palm(p, x, y, 6, FERN, k > 0.5 ? 1 : -1) : tree(p, x, y, 2.4 + k * 1.6, k > 0.55 ? DEEP : LEAF, i))),
    at(20, 14, (p, x, y) => hut(p, x - 3, y, 7, 4, WOOD, ROOFT)),
  ],
}
function bend(Z: number): number {
  return 3 + Math.sin(Z * 0.12) * 5
}

const canyon = (s: Spot, n: Noise): number => {
  const c = Math.abs(s.X - Math.sin(s.Z * 0.09) * 10 + 4)
  const lift = smooth(0.04, 0.16, s.e) * (0.55 + n(s.X, s.Z, 20, 2) * 0.9)
  const cutIn = smooth(4, 7, c)
  return clamp(lift * cutIn, 0, 1.4)
}
const amber: Model = {
  seed: 7,
  rise: (s, n) => {
    const v = canyon(s, n)
    return 2 + (v > 0.86 ? 17 : v > 0.62 ? 11 : v > 0.4 ? 6 : v * 4) + n(s.X, s.Z, 6, 5)
  },
  top: (s, l, n) => {
    const c = Math.abs(s.X - Math.sin(s.Z * 0.09) * 10 + 4)
    if (c < 1.8 && s.e > 0.02) return tone(RIVER, 0.25 + speck(n, s, 7))
    return s.e < 0.07 ? tone(SAND, l) : tone(s.z > 12 ? CREAM : ORANGE, l * 0.8 + speck(n, s, 6) * 0.5)
  },
  wall: (s, h, l, n) => {
    const b = Math.floor(h + n(s.X, 0, 14, 8) * 3) % 7
    return tone(h < 1.4 ? SAND : b < 2 ? RUSTY : b === 3 ? CREAM : ORANGE, l - 0.12 + (n(s.X * 1.8, h, 3, 1) - 0.5) * 0.7)
  },
  props: (_i, n) => [
    ...on(scatter(n, 12, 40, 5), (p, x, y, k, i) => (i % 3 === 0 ? tree(p, x, y, 1.8 + k, MOSS, i) : i % 3 === 1 ? cone(p, x, y, 1.4, 6 + k * 4, i % 2 ? ORANGE : CREAM, i) : amberGem(p, x, y))),
    at(27, 8, (p, x, y) => arch(p, x, y, ORANGE)),
    at(-26, 12, (p, x, y) => mast(p, x, y)),
  ],
}
function amberGem(p: Painter, x: number, y: number): void {
  p.begin()
  for (const [dx, h] of [[-1, 2], [0, 4], [1, 3]] as const) for (let i = 0; i < h; i++) p.put(x + dx, y - i, tone(YOLK, dx < 0 ? 0.7 : 0.2 - dx * 0.5))
  p.end({ ink: 0.6, shadow: 0.3 })
}
function arch(p: Painter, x: number, y: number, r: Ramp): void {
  p.begin()
  p.area(x - 7, y - 11, x + 8, y + 1, (px, py) => {
    const o = Math.hypot((px - x) / 7.2, (py - y) / 11)
    const i = Math.hypot((px - x) / 4, (py - y) / 7)
    return o > 1 || i < 1 ? null : tone(r, 0.35 - (px - x) * 0.05 - (Math.floor(py / 2) % 3 === 0 ? 0.35 : 0))
  })
  p.end({ ink: 0.55, shadow: 0.35 })
}
/** Torre de radio, faro o antena. */
function mast(p: Painter, x: number, y: number): void {
  p.begin()
  for (let i = 0; i < 13; i++) {
    const w = i < 6 ? 2 : i < 10 ? 1 : 0
    p.put(x - w, y - i, tone(STONE, 0.5))
    if (w > 0) p.put(x + w, y - i, tone(STONE, -0.3))
    if (i % 3 === 0) p.rect(x - w, y - i, w * 2 + 1, 1, tone(STONE, 0.1))
  }
  p.put(x, y - 13, rgb('#ff5a4a'))
  p.end({ ink: 0.6, shadow: 0.25 })
}

const marsh: Model = {
  seed: 12,
  cut: (X, Z, n) => (Math.abs(n(X, Z, 17, 4) - 0.5) < 0.045 ? 0.35 : 0),
  rise: (s, n) => 1.6 + smooth(0, 0.2, s.e) * 1.4 + n(s.X, s.Z, 8, 2) * 2.4,
  top: (s, l, n) => (Math.abs(n(s.X, s.Z, 17, 4) - 0.5) < 0.075 ? tone(BOG, 0.1 + speck(n, s, 3)) : tone(s.e < 0.06 ? MUD : MOSS, l + speck(n, s, 6) * 0.7)),
  wall: rockWall(MUD),
  props: (_i, n) => [
    ...on(scatter(n, 23, 40, 9), (p, x, y, k, i) => (i % 6 === 5 ? snag(p, x, y) : mangrove(p, x, y, 2.6 + k * 1.5, i))),
    at(8, 24, (p, x, y) => hut(p, x - 4, y, 8, 4, WOOD, DEEP, 3)),
  ],
}
function mangrove(p: Painter, x: number, y: number, r: number, seed: number): void {
  p.begin()
  for (const dx of [-2, 0, 2]) p.line(x, y - 4, x + dx, y, 1, tone(BARK, dx < 0 ? 0.3 : -0.2))
  p.end({ ink: 0.5, shadow: 0.2 })
  tree(p, x, y - 3, r, seed % 3 ? DEEP : MOSS, seed, 1)
}
function snag(p: Painter, x: number, y: number): void {
  p.begin()
  p.line(x, y, x, y - 8, 1, tone(BARK, 0.5))
  p.line(x, y - 4, x + 3, y - 7, 1, tone(BARK, 0.2))
  p.line(x, y - 5, x - 2, y - 7, 1, tone(BARK, 0.2))
  p.end({ ink: 0.5, shadow: 0.2 })
}

const frost: Model = {
  seed: 5,
  rise: (s, n) => 2 + smooth(0, 0.25, s.e) * 2 + Math.max(peak(s, -22, -10, 27, 19, 9, 1), peak(s, 4, -12, 28, 24, 11, 2), peak(s, 29, -10, 21, 16, 9, 4)) + n(s.X, s.Z, 9, 1) * 2 - smooth(12, 8, Math.hypot(s.X - 16, (s.Z - 18) * 1.1)) * 2.4,
  top: (s, l, n) => {
    if (Math.hypot(s.X - 16, (s.Z - 18) * 1.1) < 9.5) return tone(ICE, 0.45 + (Math.floor(s.X * 0.6 - s.Z * 0.5) % 7 === 0 ? 0.5 : 0) + speck(n, s, 3) * 0.4)
    const rocky = s.z > 9 && n(s.X * 1.6, s.Z, 4, 6) + clamp(l, -1, 1) * 0.16 < 0.4
    return tone(s.e < 0.05 ? STONE : rocky ? STONE : SNOW, l * 0.9 + 0.15 + speck(n, s, 8) * 0.25)
  },
  wall: (s, h, l, n) => tone(h > 6 && n(s.X * 1.5, h * 2, 4, 6) > 0.42 ? SNOW : STONE, l + (n(s.X * 1.7, h * 2.4, 3, 2) - 0.5) * 0.6),
  props: (_i, n) => [
    ...on(scatter(n, 22, 42, 4).filter(([X, Z]) => Z > -10 && Math.hypot(X - 16, Z - 18) > 13), (p, x, y, k) => pine(p, x, y, 7 + Math.round(k * 5), BOREAL, true)),
    at(-6, 26, (p, x, y) => hut(p, x - 4, y, 8, 4, BARK, SNOW)),
  ],
}

const coral: Model = {
  seed: 9,
  cut: (X, Z) => {
    const r = Math.hypot(X / 46, Z / 40)
    const mouth = Math.abs(X - 14) < 7 && Z > 8 ? 0.9 : 0
    return r < 0.5 && Math.hypot(X + 6, Z + 2) > 8.5 ? 0.9 : mouth
  },
  rise: (s, n) => 1.6 + smooth(0, 0.14, s.e) * 1.6 + n(s.X, s.Z, 7, 1) * 1.6,
  top: (s, l, n) => tone(s.e > 0.1 && Math.hypot(s.X, s.Z) > 22 && n(s.X, s.Z, 9, 7) > 0.4 ? GRASS : SAND, l + 0.12 + speck(n, s, 4) * 0.4),
  wall: rockWall(SAND),
  props: (_i, n) => [
    ...on(scatter(n, 21, 42, 8).filter(([X, Z]) => Math.hypot(X / 46, Z / 40) > 0.55), (p, x, y, k, i) => palm(p, x, y, 6 + Math.round(k * 3), i % 2 ? LEAF : FERN, i % 3 === 0 ? -1 : 1)),
    at(-6, -2, (p, x, y) => light(p, x, y)),
  ],
}
/** Faro a franjas. */
function light(p: Painter, x: number, y: number): void {
  p.begin()
  for (let i = 0; i < 11; i++) {
    const w = i < 4 ? 2 : 1
    for (let k = -w; k <= w; k++) p.put(x + k, y - i, tone(Math.floor(i / 3) % 2 ? ROOFR : SNOW, k < 0 ? 0.5 : k === 0 ? 0.2 : -0.35))
  }
  p.rect(x - 1, y - 13, 3, 2, rgb('#fff2a0'))
  p.rect(x - 1, y - 14, 3, 1, tone(ROOFR, -0.2))
  p.put(x, y - 15, tone(ROOFR, 0.4))
  p.end({ ink: 0.6, shadow: 0.35 })
}

const lavaAt = (s: Spot): boolean => {
  const a = Math.atan2(s.Z + 8, s.X)
  const d = Math.hypot(s.X, s.Z + 8)
  return d > 5 && d < 34 && ([1.35, 2.35, 0.35] as const).some((k, i) => Math.abs(a - k - Math.sin(d * 0.35 + i) * 0.12) < (1.7 - d * 0.02) / d)
}
const ash: Model = {
  seed: 14,
  rise: (s, n) => {
    const d = Math.hypot(s.X, s.Z + 8)
    const cone = peak(s, 0, -8, 40, 40, 13, 2)
    return 2 + smooth(0, 0.2, s.e) * 2 + (d < 7 ? Math.min(cone, 25 + d * 0.7) - (7 - d) * 0.9 : cone) + n(s.X, s.Z, 7, 1) * 2.4 - (lavaAt(s) ? 1.2 : 0)
  },
  top: (s, l, n) => {
    const d = Math.hypot(s.X, s.Z + 8)
    if (d < 5.2) return tone(LAVA, 0.6 - d * 0.12 + speck(n, s, 2))
    if (lavaAt(s)) return tone(LAVA, 0.5 - d * 0.02 + speck(n, s, 2) * 0.6)
    return tone(s.e < 0.07 ? BASALT : d < 9 ? RUSTY : ASH, l + speck(n, s, 6) * 0.6)
  },
  wall: (s, h, l, n) => (lavaAt(s) ? tone(LAVA, 0.35) : tone(ASH, l - 0.1 + (n(s.X * 1.6, h * 2, 3, 2) - 0.5) * 0.8)),
  props: (_i, n) => [
    ...on(scatter(n, 16, 42, 3).filter(([X, Z]) => Math.hypot(X, Z + 8) > 25), (p, x, y, k, i) => (i % 3 === 0 ? cone(p, x, y, 2, 4 + k * 3, ASH, i) : i % 3 === 1 ? snag(p, x, y) : tree(p, x, y, 2 + k, DEEP, i))),
  ],
}

const ridge = (s: Spot, n: Noise): number => {
  const t = s.X * 0.8 + s.Z * 0.34 + n(s.X, s.Z, 26, 2) * 24
  const f = ((t / 15) % 1 + 1) % 1
  return f < 0.68 ? f / 0.68 : (1 - f) / 0.32
}
const oasis = (s: Spot): number => Math.hypot(s.X - 18, (s.Z - 17) * 1.2)
const dunes: Model = {
  seed: 21,
  rise: (s, n) => 2 + smooth(0, 0.3, s.e) * (2 + ridge(s, n) * (5 + n(s.X, s.Z, 24, 5) * 9)) * smooth(9, 17, oasis(s)) + smooth(9, 17, oasis(s)),
  top: (s, l, n) => {
    const o = oasis(s)
    if (o < 6) return tone(RIVER, 0.35 + speck(n, s, 2))
    if (o < 9.5) return tone(GRASS, l + speck(n, s, 3) * 0.4)
    return tone(DUNE, l * 1.15 + 0.06 + (Math.floor(s.X * 0.7 - s.Z * 1.1 + n(s.X, s.Z, 9, 3) * 6) % 4 === 0 ? -0.18 : 0))
  },
  wall: rockWall(DUNE),
  props: (_i, n) => [
    ...([[11, 13, 7], [24, 13, 8], [27, 20, 6], [12, 22, 6]] as const).map(([X, Z, h]) => at(X, Z, (p, x, y) => palm(p, x, y, h, LEAF, X < 18 ? -1 : 1))),
    at(-22, 14, (p, x, y) => arch(p, x, y, RED2)),
    at(-2, 25, (p, x, y) => bones(p, x, y)),
    ...on(scatter(n, 6, 38, 7).filter(([X, Z]) => Math.hypot(X - 18, Z - 17) > 16), (p, x, y, k, i) => cone(p, x, y, 1.6 + k, 3 + k * 4, RED2, i)),
  ],
}
/** Costillas de un esqueleto gigante que asoman de la arena. */
function bones(p: Painter, x: number, y: number): void {
  p.begin()
  for (let i = 0; i < 5; i++) {
    const h = [3, 5, 6, 5, 3][i] ?? 3
    p.line(x - 6 + i * 3, y, x - 5 + i * 3, y - h, 1, tone(CREAM, 0.7))
    p.put(x - 4 + i * 3, y - h, tone(CREAM, 0.9))
  }
  p.end({ ink: 0.6, shadow: 0.3 })
}

const primordial: Model = {
  seed: 17,
  rise: (s, n) => 2 + smooth(0, 0.18, s.e) * 5 + hill(s, 0, -10, 34, 8) + smooth(0.08, 0.16, s.e) * n(s.X, s.Z, 5, 3) * 6,
  top: (s, l, n) => tone(s.e < 0.07 ? SAND : n(s.X, s.Z, 12, 6) > 0.5 ? DEEP : LEAF, l * 0.9 + speck(n, s, 6, 2) * 0.7),
  wall: (s, h, l, n) => tone(h < 1.6 ? SAND : h < 4 ? BARK : DEEP, l - 0.2 + (n(s.X * 1.8, h * 2, 3, 2) - 0.5) * 0.9),
  props: (_i, n) => [
    ...on(scatter(n, 26, 40, 2), (p, x, y, k, i) => (i % 5 < 2 ? redwood(p, x, y, 13 + Math.round(k * 9), i % 2 ? DEEP : LEAF, i) : tree(p, x, y, 2.6 + k * 1.8, i % 2 ? LEAF : FERN, i))),
  ],
}

const stream = (Z: number): number => -6 + Math.sin(Z * 0.1 + 1) * 8
const magnolia: Model = {
  seed: 25,
  rise: (s, n) => 2 + smooth(0, 0.3, s.e) * 2 + hill(s, -22, -12, 26, 10) + hill(s, 22, -10, 28, 12) + n(s.X, s.Z, 12, 1) * 2.4 - smooth(4, 1.4, Math.abs(s.X - stream(s.Z))) * 2.4,
  top: (s, l, n) => {
    const d = Math.abs(s.X - stream(s.Z))
    if (d < 2.2) return tone(RIVER, 0.35 + speck(n, s, 4))
    const petals = n(s.X * 1.7, s.Z * 1.7, 3, 11) > 0.62
    return petals && s.e > 0.12 ? tone(PALE, l + 0.2) : beach(s, l, n, GRASS)
  },
  wall: rockWall(STONE),
  props: (_i, n) => [
    ...on(scatter(n, 21, 40, 6).filter(([X, Z]) => Math.abs(X - stream(Z)) > 5), (p, x, y, k, i) => tree(p, x, y, 2.8 + k * 1.7, i % 4 === 3 ? LEAF : i % 3 === 0 ? PALE : PINK, i)),
    at(14, 22, (p, x, y) => hut(p, x - 4, y, 8, 4, SNOW, ROOFR)),
  ],
}

const POOLS = [[-16, 10, 8, 0], [14, 18, 9, 1], [22, -6, 6, 2]] as const
const pool = (s: Spot): { d: number; k: number } | null => {
  for (const [X, Z, r, k] of POOLS) {
    const d = Math.hypot(s.X - X, s.Z - Z) / r
    if (d < 1.15) return { d, k }
  }
  return null
}
const permian: Model = {
  seed: 29,
  rise: (s, n) => 2 + smooth(0, 0.2, s.e) * 1.6 + (pool(s) ? 0 : n(s.X, s.Z, 8, 1) * 2 + Math.max(peak(s, -6, -22, 26, 24, 15, 1), peak(s, 24, -24, 20, 17, 13, 3), peak(s, -30, -10, 16, 13, 11, 5))),
  top: (s, l, n) => {
    const q = pool(s)
    if (q) return tone(q.d > 0.95 ? YOLK : q.d > 0.72 ? ORANGE : q.d > 0.56 ? YOLK : TEAL, q.d > 0.56 ? 0.3 : 0.1 + q.d * 0.6 + speck(n, s, 3) * 0.4)
    return tone(s.e < 0.06 ? RED2 : Math.floor(s.z + n(s.X, s.Z, 10, 3) * 3) % 5 === 0 ? RED2 : RED, l + speck(n, s, 6) * 0.5)
  },
  wall: (s, h, l, n) => tone(Math.floor(h + n(s.X, 0, 12, 4) * 3) % 5 < 2 ? RED2 : RED, l - 0.1 + (n(s.X * 1.8, h * 2, 3, 2) - 0.5) * 0.6),
  props: (_i, n) => on(scatter(n, 17, 41, 11).filter(([X, Z]) => Z > -12 && !POOLS.some(([a, b, r]) => Math.hypot(X - a, Z - b) < r + 3)), (p, x, y, k, i) => (i % 3 === 0 ? cone(p, x, y, 1.6, 5 + k * 3, YOLK, i) : reed(p, x, y, 5 + Math.round(k * 4)))),
}
/** Cola de caballo gigante: caña con verticilos. */
function reed(p: Painter, x: number, y: number, h: number): void {
  p.begin()
  for (let i = 0; i < h; i++) {
    p.put(x, y - i, tone(MOSS, 0.2))
    if (i % 3 === 2) for (const d of [-2, -1, 1, 2]) p.put(x + d, y - i - (Math.abs(d) > 1 ? 1 : 0), tone(MOSS, d < 0 ? 0.6 : -0.1))
  }
  p.end({ ink: 0.55, shadow: 0.2 })
}

const pan = (s: Spot): number => Math.hypot(s.X / 32, (s.Z - 3) / 22)
const salt: Model = {
  seed: 33,
  rise: (s, n) => 1.8 + smooth(0, 0.12, s.e) * 1.6 + (pan(s) > 1.05 ? n(s.X, s.Z, 8, 1) * 3 + peak(s, -30, -20, 18, 12, 9, 1) + peak(s, 28, -24, 20, 15, 9, 2) : 0),
  top: (s, l, n) => {
    const q = pan(s)
    if (q < 1) {
      // Lámina de agua: el cielo del revés, con la nube y las grietas de la sal.
      const v = (s.Z + 19) / 44
      const c = n(s.X * 0.6, s.Z * 1.4, 9, 8) > 0.56 ? PALE : v < 0.45 ? ICE : v < 0.72 ? VILE : PINK
      return tone(c, 0.35 + (q > 0.93 ? 0.5 : 0) + speck(n, s, 4) * 0.2)
    }
    const hx = Math.abs(((s.X + s.Z * 0.5) / 7) % 1)
    return tone(SALT, l + 0.1 - (hx < 0.12 ? 0.35 : 0) + speck(n, s, 5) * 0.2)
  },
  wall: rockWall(SALT),
  props: (_i, n) => [
    ...on(scatter(n, 16, 43, 13).filter(([X, Z]) => Math.hypot(X / 32, (Z - 3) / 22) > 1.12), (p, x, y, k, i) => cone(p, x, y, 2.2 + k * 1.4, 4 + k * 3, i % 4 ? SALT : PALE, i)),
    at(4, 2, (p, x, y) => mast(p, x, y)),
  ],
}

const crack = (s: Spot, n: Noise): number => Math.abs(s.Z + 2 - Math.sin(s.X * 0.13) * 7 - (n(s.X, 0, 6, 3) - 0.5) * 7) + Math.max(0, Math.abs(s.X) - 24) * 0.9
const rift: Model = {
  seed: 38,
  rise: (s, n) => {
    const c = crack(s, n)
    const step = Math.floor(n(Math.round(s.X / 3) * 3, Math.round(s.Z / 4) * 4, 9, 5) * 5) * 2
    // El labio de delante baja en gradas: así se ve el magma del fondo.
    return c < 5 ? 1.4 : s.Z > 0 ? 2 + smooth(0.02, 0.14, s.e) * 2 + step * 0.25 : 3 + smooth(0.02, 0.2, s.e) * 6 + step * smooth(5, 9, c)
  },
  top: (s, l, n) => {
    const c = crack(s, n)
    if (c < 3.2) return tone(LAVA, 0.75 - c * 0.22 + speck(n, s, 2) * 0.7)
    if (c < 5) return tone(LAVA, -0.5)
    return tone(BASALT, l + (Math.round(s.X / 3) + Math.round(s.Z / 4)) % 2 * 0.16 + speck(n, s, 6) * 0.3)
  },
  wall: (s, h, l) => (crack(s, () => 0.5) < 6 && h < 4 ? tone(LAVA, -0.2 + (4 - h) * 0.12) : tone(BASALT, l - 0.1 - (Math.round(s.X) % 3 === 0 ? 0.35 : 0))),
  props: (_i, n) => on(scatter(n, 16, 38, 15).filter(([X, Z]) => Math.abs(Z + 2 - Math.sin(X * 0.13) * 7) > 8), (p, x, y, k, i) => (i % 4 === 0 ? cone(p, x, y, 2.6, 5, STONE, i) : shroom(p, x, y, 4 + Math.round(k * 4), i % 2 ? VILE : CYAN))),
}
/** Hongo luminoso. */
function shroom(p: Painter, x: number, y: number, h: number, r: Ramp): void {
  p.begin()
  for (let i = 0; i < h; i++) p.put(x, y - i, tone(PALE, i % 2 ? 0.2 : 0.5))
  p.area(x - 3, y - h - 3, x + 4, y - h + 1, (px, py) => (Math.hypot((px - x) / 3.2, (py - y + h) / 3) > 1 ? null : tone(r, 0.4 - (px - x) * 0.16 - (py - y + h) * 0.1)))
  p.end({ ink: 0.5, shadow: 0.2 })
}

/** Laguito del Bosque Dorado, entre las lomas. */
const mere = (s: { readonly X: number; readonly Z: number }): number => Math.hypot((s.X + 8) / 13, (s.Z - 12) / 8)
const golden: Model = {
  seed: 41,
  rise: (s, n) => 2 + smooth(0, 0.3, s.e) * 2 + (hill(s, -24, -16, 24, 12) + hill(s, 18, -20, 28, 15) + hill(s, 34, 4, 16, 7)) * smooth(1, 1.6, mere(s)) + n(s.X, s.Z, 11, 1) * 2.6 * smooth(1, 1.4, mere(s)),
  top: (s, l, n) => {
    const q = mere(s)
    // Lago manso: el oro de la orilla se refleja en el borde.
    if (q < 1) return tone(q > 0.8 ? GINKGO : MERE, 0.3 + speck(n, s, 4) * 0.6)
    return n(s.X * 1.6, s.Z * 1.6, 3, 8) > 0.6 && s.e > 0.12 ? tone(GINKGO, l + 0.05) : beach(s, l, n, TAWNY)
  },
  wall: rockWall(STONE),
  props: (_i, n) => [
    ...on(scatter(n, 25, 41, 14).filter((q) => mere({ X: q[0], Z: q[1] }) > 1.35), (p, x, y, k, i) => (i % 4 === 1 ? redwood(p, x, y, 10 + Math.round(k * 6), RUSSET, i) : tree(p, x, y, 2.5 + k * 1.8, i % 4 === 3 ? CRIMSON : i % 5 === 0 ? COPPER : GINKGO, i))),
    at(20, 20, (p, x, y) => hut(p, x - 4, y, 8, 4, WOOD, ROOFR)),
  ],
}

/** Agujero azul: un anillo de roca y arena alrededor de un pozo que no se le ve el fondo. */
const abyssal: Model = {
  seed: 45,
  cut: (X, Z) => {
    const r = Math.hypot(X / 46, Z / 40)
    return r < 0.62 ? 0.9 : Math.abs(X + 16) < 5 && Z > 8 ? 0.9 : 0
  },
  rise: (s, n) => 1.6 + smooth(0, 0.14, s.e) * 2 + n(s.X, s.Z, 7, 1) * 2 + Math.max(peak(s, -30, -14, 14, 13, 9, 1), peak(s, 30, -16, 16, 17, 9, 3), peak(s, 6, -33, 13, 10, 7, 5)),
  top: (s, l, n) => tone(s.z > 7 ? SLATE : s.e > 0.12 && n(s.X, s.Z, 8, 7) > 0.52 ? MOSS : SAND, l + speck(n, s, 5) * 0.5),
  wall: (s, h, l, n) => tone(h < 1.6 ? SAND : SLATE, l - 0.1 + (n(s.X * 1.6, h * 2.4, 3, 2) - 0.5) * 0.8),
  props: (_i, n) => [
    ...on(scatter(n, 11, 43, 18).filter(([X, Z]) => Math.hypot(X / 46, Z / 40) > 0.7 && Z > -8), (p, x, y, k, i) => (i % 3 === 0 ? cone(p, x, y, 1.8 + k, 4 + k * 4, SLATE, i) : palm(p, x, y, 5 + Math.round(k * 3), LEAF, i % 2 ? 1 : -1))),
    at(27, 17, (p, x, y) => light(p, x, y)),
    at(0, 0, (p, x, y) => buoy(p, x, y)),
  ],
}
/** Boya con su luz, en medio del pozo. */
function buoy(p: Painter, x: number, y: number): void {
  p.begin()
  p.rect(x - 2, y - 1, 5, 2, tone(ROOFR, 0.1))
  p.rect(x - 1, y - 4, 3, 3, tone(YOLK, 0.2))
  p.put(x, y - 5, rgb('#fff2a0'))
  p.end({ ink: 0.6, shadow: 0.2 })
}

export const MODELS: Readonly<Record<BiomeId, Model>> = {
  fern_valley: fern, amber_canyon: amber, tar_marsh: marsh, frost_plateau: frost, coral_lagoon: coral, ash_peaks: ash,
  ochre_dunes: dunes, primordial_canopy: primordial, magnolia_vale: magnolia, permian_basin: permian, mirror_salt: salt, geothermal_rift: rift,
  golden_grove: golden, twilight_deep: abyssal,
}

/** Agua clara del fondo de una laguna o de un canal abierto dentro de la costa. */
export const SHOALS: Readonly<Partial<Record<BiomeId, Ramp>>> = { coral_lagoon: LAGOON, tar_marsh: BOG, twilight_deep: ABYSS }

/** Boca del volcán, de la sima y de los géiseres: puntos en píxeles desde el centro de la isla. */
export const VENTS: Readonly<Partial<Record<BiomeId, readonly (readonly [number, number])[]>>> = {
  ash_peaks: [[0, Math.round(-8 * TILT) - 24]], geothermal_rift: [[-12, -6], [9, -4]],
}
export type { Isle }
