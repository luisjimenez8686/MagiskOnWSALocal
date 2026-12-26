import { ball, bar, barrel, OAK, PINE, poly, RUST } from '../art/build'
import { anemone, brainCoral, branchCoral, fanCoral, kelp, tubes } from '../art/flora'
import { glassSponge } from '../art/floraDeep'
import { seaLily } from '../art/floraReef'
import { limb, mass, rock } from '../art/nature'
import { clamp, hex, ramp, rgb, tone } from '../art/Painter'
import { B, BONE, CORAL_O, DARK, longBone, mound, PINK, plant, PURPLE, ribs, tall, TIP, type Mats } from '../destinations/kit'
import type { Part, Stage } from '../destinations/Stage'
import { rockArch } from './land'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'

/** Parajes de la Laguna y del Jardín Abisal: todo bajo el agua, con corales, algas, peces y burbujas en vez de árboles y pájaros. */
const HULL = ramp('#7a5a44', 1, '#241a2e', '#d8c0a0')
const PEARL = ramp('#f4e6f0', 0.8, '#a080b0', '#ffffff')

function bed(p: Stage, m: Mats, w: number, h: number, seed: number): void {
  mass(p, 2, w - 2, (x) => B + 1 - mound(x, w / 2, w / 2, h) + (p.noise(x, 0, 12, seed) - 0.5) * 2.4, B + 1, m.soil, { relief: 9, seed, end: { ink: 0.4, shadow: 0.2 } })
}
const fish = (x: number, y: number, w: number, h: number, c: string, c2: string, s: number, z: 0 | 1 | 2 = 1): ReturnType<typeof motion> => motion('fish', x, y, w, h, c, { c2, s, z })

function reefArch(p: Stage, m: Mats): void {
  tall(p, m, 14, B, 92, 4)
  tall(p, m, 256, B, 98, 9)
  bed(p, m, 276, 9, 3)
  rockArch(p, 138, 122, 58, 30, [m.rock, ramp('#5f8088')], 8)
  rock(p, 40, B + 1, 30, 40, m.rock, 14, { cap: m.cap, facet: 9 })
  rock(p, 236, B + 1, 28, 34, m.rock, 22, { cap: m.cap, facet: 8 })
  // El arco entero es un arrecife: corales por el lomo y por las patas.
  for (const [x, y, s, k] of [[88, 71, 19, 0], [116, 82, 21, 1], [146, 83, 17, 0], [172, 77, 19, 1], [194, 58, 16, 0]] as const) branchCoral(p, x, B - y + 6, s, k ? PINK : CORAL_O, TIP, x)
  brainCoral(p, 66, B - 36, 13, 10, ramp('#d8b04a'), 5)
  brainCoral(p, 210, B - 30, 12, 9, ramp('#7ab86a'), 9)
  fanCoral(p, 48, B - 32, 17, PURPLE, 3)
  fanCoral(p, 230, B - 26, 15, PINK, 6)
  tubes(p, 104, B + 1, 26, PURPLE, 7)
  anemone(p.front, 176, B + 1, 15, PINK, TIP, 11)
  p.life.push(fish(70, 40, 140, 56, '#ffb03a', '#fff4d8', 3), fish(20, 14, 230, 40, '#5ad0f0', '#ffffff', 8, 2), motion('bubbles', 138, B - 40, 70, 60, '#ecfff8', { s: 4 }))
  plant(p, m, 16, B + 1, 17, 4)
  plant(p, m, 262, B + 1, 18, 9)
}

function kelpForest(p: Stage, m: Mats): void {
  bed(p, m, 232, 8, 6)
  for (let i = 0; i < 9; i++) kelp(p.back, 16 + i * 25 + hash(i, 3) * 9, B, 84 + hash(i, 4) * 26, i % 3 === 0 ? ramp('#a89a3a') : m.leaf, i)
  for (const [x, r, h] of [[46, 22, 24], [118, 26, 30], [190, 20, 22]] as const) rock(p, x, B + 1, r, h, m.rock, x, { cap: m.cap, facet: 8 })
  for (let i = 0; i < 5; i++) kelp(p.front, 32 + i * 43, B + 1, 40 + hash(i, 9) * 26, m.leaf, i + 20)
  // Erizos y estrellas entre las rocas.
  for (const [x, y] of [[82, 6], [156, 5]] as const) {
    p.begin()
    for (let k = 0; k < 13; k++) limb(p, [[x, B - y], [x + Math.cos((k / 12) * Math.PI) * 9, B - y - Math.sin((k / 12) * Math.PI) * 9]], 1.4, 1, ramp('#5a3a7a'), k, { bare: true })
    ball(p, x, B - y, 5, 4.6, ramp('#6a4a92'), { bare: true })
    p.end({ ink: 0.5, shadow: 0.2 })
  }
  for (const x of [66, 206] as const) for (let k = 0; k < 5; k++) limb(p, [[x, B - 3], [x + Math.cos(k * 1.256 - 1.57) * 7, B - 3 + Math.sin(k * 1.256 - 1.57) * 4]], 3.2, 1.4, CORAL_O, k)
  p.life.push(fish(10, 24, 210, 70, '#f08a3a', '#fff0dc', 2), fish(30, 50, 170, 40, '#a8e0d0', '#ffffff', 6, 2), motion('bubbles', 60, B - 10, 120, 80, '#ecfff8', { s: 9 }), motion('glint', 20, 10, 190, 30, '#d8fff4', { s: 3 }))
}

function wreckBow(p: Stage, m: Mats): void {
  tall(p, m, 16, B, 88, 7)
  bed(p, m, 296, 12, 9)
  // Proa de una goleta, clavada de lado: cuatro metros de tajamar.
  const top = (x: number): number => B - 40 - (x - 60) * 0.31 + (x > 196 ? (x - 196) * 0.1 : 0)
  poly(p, [[56, B + 2], [60, B - 42], [130, B - 64], [214, B - 86], [240, B - 92], [226, B - 52], [196, B - 12], [184, B + 2]], (x, y) => {
    const u = Math.floor((y - top(x)) / 9)
    const seam = Math.abs((y - top(x)) / 9 - u) < 0.13
    const hole = Math.hypot((x - 104) / 19, (y - B + 26) / 13) < 1 + (p.noise(x, y, 5, 3) - 0.5) * 0.7
    if (hole) return tone(DARK, -0.1)
    return tone(HULL, 0.5 - u * 0.12 - (seam ? 0.9 : 0) + (p.noise(x * 0.4, y, 4, 6) - 0.5) * 0.9 - (x < 74 ? 0.3 : 0))
  })
  // Regala, tajamar, bauprés y mástil roto.
  limb(p, [[58, B - 43], [140, B - 68], [242, B - 95]], 6, 5, OAK, 4)
  limb(p, [[240, B - 92], [229, B - 50], [196, B - 8]], 7, 6, OAK, 6)
  limb(p, [[214, B - 88], [262, B - 104], [288, B - 110]], 6, 3, PINE, 8)
  limb(p, [[122, B - 60], [112, B - 92], [106, B - 108]], 9, 7, PINE, 9)
  // Cuadernas a la vista por el boquete.
  for (const x of [94, 104, 114] as const) limb(p, [[x, B - 14], [x + 3, B - 38]], 3, 2.4, OAK, x)
  for (const [x, y] of [[156, 46], [184, 54]] as const) {
    ball(p, x, B - y, 6, 6, RUST)
    ball(p, x, B - y, 3.6, 3.6, DARK, { bare: true })
  }
  // Ancla apoyada en el casco.
  bar(p, 208, B - 38, 214, B - 4, 3, RUST)
  limb(p, [[200, B - 12], [208, B - 2], [220, B - 3], [227, B - 14]], 3.4, 2.4, RUST, 2)
  bar(p, 201, B - 34, 215, B - 36, 2.4, RUST)
  barrel(p, 34, B, 17, 22, OAK, { wood: true })
  barrel(p, 262, B, 15, 19, OAK, { wood: true })
  branchCoral(p, 72, B - 46, 17, PINK, TIP, 4)
  branchCoral(p, 168, B - 74, 15, CORAL_O, TIP, 8)
  brainCoral(p, 142, B + 1, 14, 11, ramp('#d8b04a'), 6)
  for (const [x, l] of [[90, 24], [150, 20], [200, 26]] as const) kelp(p.hang, x, B - 36, l, m.leaf, x)
  p.life.push(fish(60, 40, 190, 60, '#ffb03a', '#fff4d8', 5), fish(92, B - 34, 26, 16, '#5ad0f0', '#ffffff', 2, 2), motion('bubbles', 106, B - 40, 24, 70, '#ecfff8', { s: 6 }))
  plant(p, m, 14, B + 1, 17, 6)
  plant(p, m, 284, B + 1, 18, 10)
}

function clamGarden(p: Stage, m: Mats): void {
  bed(p, m, 212, 11, 4)
  tall(p, m, 200, B, 86, 5)
  rock(p, 104, B + 1, 34, 34, m.rock, 11, { cap: m.cap, facet: 9 })
  // Tridacnas de hasta metro y medio, con el manto a la vista.
  for (const [cx, w, r, open] of [[52, 31, PURPLE, 13], [150, 36, ramp('#2f9ade', 1, '#123a7a', '#e8fbff'), 16], [104, 20, ramp('#3fc08a', 1, '#0f4a4a', '#f0fff0'), 9]] as const) {
    const y = B - w * 0.42
    const shell = ramp('#d8ccb8', 0.95, '#6a5a6a', '#ffffff')
    const wave = (x: number): number => Math.cos(((x - cx) / w) * Math.PI * 3.4) * w * 0.12
    p.begin()
    // Valva de atrás, manto y valva de delante.
    p.area(cx - w, y - open - w * 0.5, cx + w + 1, y + 2, (x, yy) => {
      const e = Math.sqrt(Math.max(0, 1 - Math.pow((x - cx) / w, 2)))
      return yy < y - open - e * w * 0.24 + wave(x) ? null : tone(shell, -0.2 + ((x * 7) % 9 < 2 ? -0.5 : 0.1))
    })
    p.area(cx - w * 0.94, y - open, cx + w * 0.94, y + 3, (x, yy) => (yy < y - open + 2 + wave(x) ? null : tone(r, 0.3 + (p.noise(x, yy, 3, cx) - 0.5) * 2 + (yy < y - open + 5 + wave(x) ? 0.9 : 0))))
    p.area(cx - w, y - 6, cx + w + 1, B + 1, (x, yy) => {
      const d = (x - cx) / w
      const e = Math.sqrt(Math.max(0, 1 - d * d))
      return yy < y + 1 + wave(x) || yy > y + e * w * 0.46 ? null : tone(shell, 0.6 - d * 0.5 - (yy - y) * 0.035 + (Math.floor((d + 1) * 8.5) % 2 ? -0.35 : 0.2))
    })
    p.end()
    p.life.push(motion('bubbles', cx, y - open, 12, 50, '#ecfff8', { s: cx % 7 }), motion('sparkle', cx - w * 0.8, y - open - 2, w * 1.6, 12, hex(r[6]), { s: cx % 5 }))
  }
  // La perla.
  ball(p, 152, B - 25, 5.4, 5.4, PEARL, { gloss: 1 })
  p.life.push(motion('glow', 152, B - 25, 44, 34, '#ffe8f8', { s: 4 }), fish(10, 26, 180, 50, '#f08a3a', '#fff0dc', 7))
  tubes(p, 18, B + 1, 28, PINK, 5)
  anemone(p.front, 82, B + 1, 14, CORAL_O, TIP, 7)
  anemone(p.front, 194, B + 1, 16, PINK, TIP, 9)
}

function seaSkeleton(p: Stage, m: Mats): void {
  tall(p, m, 270, B, 92, 8)
  bed(p, m, 288, 13, 7)
  // Ictiosaurio gigante: costillas de dos metros, espinazo y el hocico larguísimo.
  for (let i = 9; i >= 0; i--) {
    const h = 72 * (1 - Math.abs(i - 6) * 0.1)
    const x = 40 + i * 14
    limb(p, [[x + 4, B - 3], [x + 14, B - h * 0.5], [x + 8, B - h * 0.86], [x - 4, B - h]], 5.4, 2.6, i % 2 ? BONE : ramp('#c4b694', 0.9, '#5a4a48', '#f0e6cc'), i, { bark: 0.2 })
  }
  for (let i = 0; i < 14; i++) ball(p, 28 + i * 12.5, B - 30 - Math.sin(clamp(i / 12, 0, 1) * 2.2) * 42 + (i > 9 ? (i - 9) * 1.5 : 0), 6.4, 5.2, BONE)
  poly(p, [[186, B - 40], [196, B - 62], [214, B - 66], [232, B - 52], [284, B - 30], [283, B - 25], [230, B - 30], [206, B - 28]], (x, y) => {
    if (Math.hypot(x - 212, y - B + 50) < 8.5) return Math.hypot(x - 212, y - B + 50) > 6 ? tone(BONE, 0.9) : tone(DARK, 0)
    return tone(BONE, 0.7 - (y - B + 66) * 0.03 + (p.noise(x, y, 5, 4) - 0.5) * 0.6)
  })
  poly(p, [[196, B - 24], [232, B - 25], [280, B - 20], [278, B - 16], [226, B - 14], [200, B - 14]], (x, y) => tone(BONE, 0.2 - (y - B + 25) * 0.05 + (p.noise(x, y, 5, 9) - 0.5) * 0.5))
  for (let x = 232; x < 282; x += 5) for (let k = 0; k < 4; k++) p.put(x + (k > 2 ? 1 : 0), B - 29 + k + (x - 232) * 0.08, tone(BONE, 1))
  longBone(p, 12, B - 4, 34, B - 8, 5)
  ribs(p, 240, B, 13, 3)
  branchCoral(p, 78, B + 1, 22, PINK, TIP, 5)
  fanCoral(p, 160, B + 1, 14, PURPLE, 8)
  p.life.push(fish(50, 40, 140, 60, '#5ad0f0', '#ffffff', 4), fish(30, 16, 230, 40, '#ffb03a', '#fff4d8', 9, 2), motion('bubbles', 120, B - 10, 100, 80, '#ecfff8', { s: 5 }))
  plant(p, m, 14, B + 1, 16, 4)
  plant(p, m, 274, B + 1, 18, 9)
}

function vents(p: Stage, m: Mats): void {
  bed(p, m, 232, 10, 8)
  const stone = ramp('#5a5464', 1, '#17142a', '#b8c0d0')
  rock(p, 116, B + 1, 74, 26, stone, 6, { facet: 9 })
  // Chimeneas negras: el agua sale a más de trescientos grados.
  for (const [cx, h, w] of [[62, 62, 13], [170, 54, 12], [116, 76, 17], [90, 40, 9], [146, 36, 8]] as const) {
    p.begin()
    p.area(cx - w * 1.7, B - h, cx + w * 1.7, B + 1, (x, y) => {
      const t = (y - B + h) / h
      const half = w * (0.55 + t * 0.95) + (p.noise(x * 0.5, y, 5, cx) - 0.5) * 6
      if (Math.abs(x - cx) > half) return null
      return tone(stone, 0.4 - ((x - cx) / half) * 0.75 + (p.noise(x, y, 4, cx + 1) - 0.5) * 1.5 + (t < 0.05 ? -1 : 0))
    })
    p.end()
    p.rect(cx - w * 0.4, B - h, w * 0.8, 3, rgb('#ff9a4a'))
    p.life.push(motion('smoke', cx, B - h, w * 1.1, 40, '#2c2738', { c2: '#4a4458', s: cx % 9 }), motion('smoke', cx + 1, B - h, w * 0.8, 30, '#3a3448', { c2: '#241f30', s: cx % 9 + 3 }), motion('glow', cx, B - h + 2, w * 2.6, 20, '#ff8a3a', { s: cx % 6 }), motion('bubbles', cx, B - h, w, 46, '#ecfff8', { s: cx % 8 }))
  }
  // Gusanos de tubo.
  for (const [x, h] of [[24, 34], [40, 26], [134, 24], [194, 36], [212, 28]] as const) tubes(p, x, B + 1, h, ramp('#e0483a', 1, '#5a1230', '#ffe0d0'), x, 5)
  p.life.push(fish(10, 30, 210, 50, '#a8e0d0', '#ffffff', 5, 2))
  plant(p, m, 10, B + 1, 15, 7)
  plant(p, m, 224, B + 1, 16, 10)
}

const GLASS = ramp('#bfe6f4', 1, '#2f5a9a', '#ffffff')
const STEM = ramp('#d8dce4', 0.9, '#4a5688', '#ffffff')

/** Arrecife de esponjas de cristal: torres de sílice de hasta tres metros, encendidas por dentro. */
function glassCastle(p: Stage, m: Mats): void {
  tall(p, m, 12, B, 96, 5)
  bed(p, m, 262, 12, 7)
  rock(p, 66, B + 1, 34, 26, m.rock, 9, { cap: m.cap, facet: 9 })
  rock(p, 196, B + 1, 38, 32, m.rock, 15, { cap: m.cap, facet: 9 })
  const towers = [[36, 0, 20, 46, 3], [226, 0, 22, 52, 21], [92, 14, 25, 66, 7], [176, 18, 27, 70, 13], [62, 18, 16, 34, 5], [208, 24, 15, 32, 17], [134, 4, 40, 106, 11]] as const
  for (const [x, up, w, h, k] of towers) glassSponge(p, x, B - up, w, h, GLASS, k)
  for (const [x, w, h, k] of [[108, 14, 24, 25], [160, 16, 28, 29], [22, 10, 18, 31], [244, 11, 20, 33]] as const) glassSponge(p, x, B + 1, w, h, GLASS, k)
  seaLily(p, 50, B + 1, 44, PINK, STEM, 4)
  seaLily(p, 192, B + 1, 38, CORAL_O, STEM, 9)
  for (const [x, s, r] of [[78, 9, PINK], [148, 10, PURPLE], [218, 8, CORAL_O]] as const) anemone(p.front, x, B + 1, s, r, TIP, x)
  for (const [x, up, w, h, k] of towers) if (h > 40) p.life.push(motion('glow', x, B - up - h * 0.5, w * 2.6, h * 1.1, '#6ad8ff', { s: k % 7 }))
  p.life.push(fish(40, 20, 190, 60, '#8ae8ff', '#ffffff', 4), fish(70, 60, 130, 36, '#ffa8d8', '#ffffff', 9, 2), motion('sparkle', 100, B - 104, 70, 90, '#eafcff', { s: 3 }), motion('bubbles', 128, B - 100, 14, 60, '#dff4ff', { s: 6 }))
}

export const SEA: Readonly<Record<string, (m: Mats) => readonly Part[]>> = {
  reef: (m) => [{ x: 0, paint: (p) => reefArch(p, m) }],
  kelp: (m) => [{ x: 0, paint: (p) => kelpForest(p, m) }],
  bow: (m) => [{ x: 0, paint: (p) => wreckBow(p, m) }],
  clams: (m) => [{ x: 0, paint: (p) => clamGarden(p, m) }],
  skeleton: (m) => [{ x: 0, paint: (p) => seaSkeleton(p, m) }],
  vents: (m) => [{ x: 0, paint: (p) => vents(p, m) }],
  sponges: (m) => [{ x: 0, paint: (p) => glassCastle(p, m) }],
}
