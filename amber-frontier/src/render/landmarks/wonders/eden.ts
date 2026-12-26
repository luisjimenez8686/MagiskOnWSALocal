import { ball } from '../../art/build'
import { anemone, trunk } from '../../art/flora'
import { leafCarpet, leafPile } from '../../art/floraAutumn'
import { glassSponge } from '../../art/floraDeep'
import { seaLily, seaPen } from '../../art/floraReef'
import { ginkgo } from '../../art/floraTrees'
import { fan } from '../../art/leaves'
import { limb, rock } from '../../art/nature'
import { clamp, hex, ramp, rgb, tone, type Ramp } from '../../art/Painter'
import { CORAL_O, mound, PINK, PURPLE, TIP, type Mats } from '../../destinations/kit'
import type { Part, Stage } from '../../destinations/Stage'
import { motion } from '../../Motion'
import { hash } from '../../sprites/dino/Raster'
import { boulders, G, pond } from './kit'

/** Las maravillas de las dos islas más nuevas: el Abuelo de Oro del Bosque Dorado y la Balsa de Lirios del Jardín Abisal. */
const UP = -Math.PI / 2
const GOLD = ramp('#f2c23a', 0.95, '#9a4c24', '#fff8c0')
const SHADE: Ramp = [GOLD[0], GOLD[0], GOLD[1], GOLD[1], GOLD[2], GOLD[2], GOLD[3]]
const COPPER = ramp('#e08434', 1, '#6a2430', '#ffe6a0')
const OLD = ramp('#8a7a70', 1.05, '#261c30', '#f0e0c8')
const LAKE = ramp('#6fa6bc', 0.9, '#2c5478', '#fff8e0')

// ---------------------------------------------------------------- El Abuelo de Oro

/** Un trozo de copa: hojas en abanico, una a una, más claras arriba y a la izquierda. */
function leaves(p: Stage, cx: number, cy: number, rx: number, ry: number, n: number, r: Ramp, seed: number, size = 7): void {
  p.begin()
  for (let i = 0; i < n; i++) {
    const a = hash(i, seed) * Math.PI * 2
    const d = Math.sqrt(hash(i, seed + 1))
    const dx = Math.cos(a) * d
    const dy = Math.sin(a) * d
    fan(p, cx + dx * rx, cy + dy * ry, size * (0.75 + hash(i, seed + 2) * 0.5), UP + dx * 0.8 + (hash(i, seed + 3) - 0.5) * 2, r, 0.08 - dx * 0.35 - dy * 0.55)
  }
  p.end({ ink: 0.4, shadow: 0.2 })
}

function goldenElder(m: Mats): readonly Part[] {
  return [
    { x: 0, paint: (p) => {
      ginkgo(p.back, 22, G, 96, 70, GOLD, OLD, 5)
      ginkgo(p.back, 402, G, 88, 66, COPPER, OLD, 11)
      // La copa sigue muy por encima: aquí solo asoman las ramas de abajo.
      leaves(p, 92, 14, 92, 20, 120, SHADE, 3)
      leaves(p, 330, 12, 92, 20, 120, SHADE, 9)
      leaves(p, 210, 4, 120, 14, 110, SHADE, 15)
    } },
    { x: 0, paint: (p) => {
      // Cuatro metros de tronco, hecho de muchos que crecieron juntos.
      trunk(p, 206, 0, G + 1, 134, OLD, 8, { flare: 0.5, moss: m.turf })
      for (const [x0, x1, y1, w, k] of [[150, 46, 26, 15, 3], [262, 372, 22, 16, 7], [160, 88, 52, 9, 11], [254, 318, 50, 9, 15]] as const) {
        const y0 = y1 + 36
        limb(p, [[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2 + 4], [x1, y1]], w, w * 0.4, OLD, k, { bark: 0.9 })
      }
      // Chichi: los tetones de madera que cuelgan de los ginkgos milenarios y acaban por echar raíz.
      for (const [x, y, l, w] of [[112, 46, 34, 8], [128, 50, 48, 9], [94, 40, 22, 6], [296, 44, 40, 8], [314, 40, 26, 7], [280, 50, 52, 9]] as const) limb(p, [[x, y], [x + 1, y + l * 0.5], [x, y + l]], w, w * 0.42, OLD, x, { bark: 0.6 })
      p.begin()
      // La grieta que dejó un rayo, ya cicatrizada.
      p.area(196, 40, 226, G - 6, (x, y) => {
        const d = Math.abs(x - 211 - Math.sin(y * 0.07) * 5) / (2 + Math.sin(((y - 40) / (G - 46)) * Math.PI) * 7)
        return d > 1 ? null : tone(OLD, d > 0.7 ? 0.7 : -1.1 + (p.noise(x, y * 0.3, 4, 3) - 0.5) * 0.5)
      })
      p.end({ ink: 0.5, shadow: 0 })
    } },
    { x: 0, paint: (p) => {
      for (const [x, y, rx, ry, n, k] of [[44, 24, 44, 17, 64, 21], [92, 42, 34, 13, 44, 25], [142, 14, 44, 15, 60, 29], [286, 14, 46, 15, 62, 33], [326, 42, 32, 13, 42, 37], [374, 22, 44, 17, 64, 41]] as const) leaves(p, x, y, rx, ry, n, GOLD, k)
      pond(p, 326, G - 9, 82, LAKE, 6, { still: 0.6, rim: m.soil })
      // El oro de la copa, en el agua.
      for (let i = 0; i < 120; i++) {
        const x = 256 + hash(i, 5) * 140
        const y = G - 7 + hash(i, 6) * 8
        if (p.has(x, y)) p.rect(x, y, 2 + hash(i, 7) * 3, 1, tone(i % 4 ? GOLD : COPPER, hash(i, 8) * 0.8 - 0.3), 0.7)
      }
      leafCarpet(p, 132, 300, G - 7, 9, 260, [GOLD, GOLD, COPPER], 4)
      for (const [x, w, h, k] of [[60, 52, 12, 3], [124, 40, 10, 7], [244, 34, 8, 11], [396, 40, 11, 15]] as const) leafPile(p.front, x, G + 1, w, h, [GOLD, GOLD, COPPER], k)
      boulders(p, m, [[252, 9, 8], [404, 11, 10], [22, 10, 9]])
      p.life.push(
        motion('petals', 20, 6, 380, 112, hex(GOLD[4]), { c2: hex(GOLD[5]), s: 3, z: 2 }), motion('petals', 60, 10, 300, 108, hex(COPPER[4]), { c2: hex(GOLD[4]), s: 8, z: 2 }), motion('petals', 30, 10, 350, 104, hex(GOLD[3]), { c2: hex(GOLD[5]), s: 13 }),
        motion('glint', 258, G - 7, 134, 7, '#fff6d0', { s: 5 }), motion('glint', 258, G - 6, 134, 6, '#fff6d0', { s: 9 }), motion('bird', 30, 20, 350, 30, '#c8503a', { c2: '#ffe8b8', s: 6 }), motion('dragonfly', 270, G - 44, 110, 30, '#c8402e', { c2: '#ffe0b8', s: 4, z: 2 })
      )
    }, light: (p, night) => {
      const c = night ? '#ffd070' : '#fff0b8'
      p.life.push(motion('shaft', 70, 0, 30, G - 6, c, { s: 2, path: [42, night ? 0.1 : 0.32], z: 2 }), motion('shaft', 276, 0, 38, G - 6, c, { s: 6, path: [46, night ? 0.1 : 0.34], z: 2 }), motion('shaft', 366, 0, 24, G - 6, c, { s: 9, path: [36, night ? 0.08 : 0.26], z: 2 }))
      p.life.push(motion('glow', 206, 34, 330, 90, '#ffca4a', { s: 2 }))
      if (night) p.life.push(motion('moth', 40, 30, 340, 76, '#ffe08a', { c2: '#ffffff', s: 4, z: 2 }), motion('moth', 80, 44, 260, 60, '#ffc070', { c2: '#ffffff', s: 9, z: 2 }), motion('twinkle', 30, 6, 360, 50, '#fff0a8', { s: 7, c2: '#ffd070' }))
    } },
  ]
}

// ---------------------------------------------------------------- La Balsa de Lirios

const WOOD = ramp('#7a6a68', 1, '#1c1c40', '#e8dcd0')
const STALK = ramp('#d8dce4', 0.9, '#4a5688', '#ffffff')
const LILAC = ramp('#a47af0', 1, '#2a1a68', '#f6e8ff')
const SHELL = ramp('#c4ccd8', 0.9, '#3a4678', '#ffffff')

/** Lirio de mar que cuelga boca abajo: metros de tallo y, en la punta, la corona abierta que peina el agua. */
function hanging(p: Stage, x: number, y0: number, len: number, arm: Ramp, seed: number): void {
  const drift = (hash(seed, 1) - 0.35) * len * 0.3
  const tx = x + drift
  const ty = y0 + len
  p.begin()
  for (let i = 0; i <= len; i++) {
    const t = i / len
    const cx = x + drift * t * t + Math.sin(t * 5 + seed) * 1.6
    p.put(cx, y0 + i, tone(STALK, i % 4 === 0 ? -0.5 : 0.35))
    p.put(cx + 1, y0 + i, tone(STALK, i % 4 === 0 ? -0.8 : -0.2))
  }
  p.end({ ink: 0.4, shadow: 0.12 })
  const cx = tx + Math.sin(5 + seed) * 1.6
  const size = 9 + len * 0.13
  const arms = 13
  for (let i = 0; i < arms; i++) {
    const back = i < 6
    const j = back ? i * 2 + 1 : (i - 6) * 2
    const u = (j + 0.5) / arms - 0.5
    const l = size * (back ? 1.08 : 0.96) * (0.9 + hash(j, seed) * 0.2)
    let px = cx
    let py = ty
    p.begin()
    for (let k = 0; k < l; k++) {
      const t = k / l
      // Bajan, se abren y las puntas suben: una sombrilla del revés.
      const a = Math.PI / 2 - u * 2.2 - Math.sign(u) * t * t * 1.5
      px += Math.cos(a)
      py += Math.sin(a)
      p.put(px, py, tone(arm, (back ? -0.5 : 0.55) - u * 0.6))
      const q = Math.round(2.1 * Math.sin(t * 2.6 + 0.4))
      for (let d = 1; d <= q; d++) for (const s of [-1, 1]) p.put(px - Math.sin(a) * s * d, py + Math.cos(a) * s * d, tone(arm, (back ? -0.8 : 0) + (k % 2 ? 0.1 : -0.45) - s * 0.2))
    }
    p.end({ ink: 0.42, shadow: 0.15 })
  }
  ball(p, cx, ty, Math.max(2, size * 0.15), Math.max(2, size * 0.15), STALK)
}

function lilyRaft(m: Mats): readonly Part[] {
  const under = (x: number): number => 27 + Math.sin(x * 0.012 + 0.4) * 5
  return [
    { x: 0, paint: (p) => {
      rock(p, 44, G + 1, 46, 34, m.rock, 7, { facet: 11, cap: m.cap })
      rock(p, 376, G + 1, 50, 40, m.rock, 12, { facet: 11, cap: m.cap })
      for (const [x, l, r, k] of [[74, 44, LILAC, 5], [138, 52, CORAL_O, 9], [206, 48, PINK, 13], [268, 56, LILAC, 17], [340, 42, PINK, 21]] as const) hanging(p.back as unknown as Stage, x, under(x) - 4, l, r, k)
    } },
    { x: 0, paint: (p) => {
      // Un tronco de catorce metros que lleva años a la deriva: por arriba, raíces y ramas peladas.
      for (const [x, y, h, d, k] of [[30, 16, 18, -8, 3], [120, 14, 16, 7, 7], [318, 18, 20, 10, 11], [392, 22, 18, 12, 15]] as const) limb(p, [[x, y + 6], [x + d * 0.5, y - h * 0.5], [x + d, y - h]], 5, 1.6, WOOD, k, { bark: 0.7 })
      p.begin()
      p.area(0, 0, 420, 46, (x, y) => {
        const mid = under(x) - 13
        const half = 11 + (p.noise(x, 0, 26, 3) - 0.5) * 6 - clamp((x - 330) / 90, 0, 1) * 5
        const d = (y - mid) / half
        if (Math.abs(d) > 1) return null
        const cord = p.noise(x * 0.09, y * 1.1, 3.4, 5)
        const l = -d * 0.65 + (cord - 0.5) * 1.3 - (cord < 0.24 ? 0.3 : 0)
        return p.fbm(x, y, 13, 9) > 0.56 && d > -0.3 ? tone(SHELL, l * 0.7 + (hash(x, y, 4) - 0.5) * 0.8) : tone(WOOD, l)
      })
      p.end({ ink: 0.6, shadow: 0.3 })
      // Racimos de conchas agarradas a la panza.
      for (let i = 0; i < 34; i++) {
        const x = 14 + i * 11.8 + hash(i, 3) * 6
        ball(p, x, under(x) - 3 + hash(i, 4) * 3, 3 + hash(i, 5) * 2, 2.6 + hash(i, 6) * 1.4, SHELL, { base: 60, l: 0.1 })
      }
    } },
    { x: 0, paint: (p) => {
      for (const [x, l, r, k] of [[40, 62, PINK, 3], [104, 72, LILAC, 7], [168, 58, CORAL_O, 11], [234, 74, PINK, 15], [304, 64, CORAL_O, 19], [368, 58, LILAC, 23]] as const) hanging(p, x, under(x), l, r, k)
    } },
    { x: 0, paint: (p) => {
      p.begin()
      p.area(6, G - 12, 414, G + 2, (x, y) => (y < G + 1 - mound(x, 210, 204, 8) - (p.noise(x, 0, 9, 3) - 0.5) * 3 ? null : tone(m.soil, 0.25 + (p.noise(x, y * 2, 5, 4) - 0.5) * 0.7)))
      p.end({ ink: 0.35, shadow: 0 })
      for (const [x, w, h, k] of [[84, 14, 24, 3], [322, 16, 28, 9], [342, 10, 17, 13]] as const) glassSponge(p, x, G, w, h, ramp('#bfe6f4', 1, '#2f5a9a', '#ffffff'), k)
      // Los que cayeron y arraigaron abajo.
      for (const [x, h, r, k] of [[20, 34, CORAL_O, 4], [404, 32, PINK, 8]] as const) seaLily(p, x, G + 1, h, r, STALK, k)
      for (const [x, r, k] of [[126, CORAL_O, 5], [286, PURPLE, 11]] as const) seaPen(p, x, G + 1, 22, r, TIP, k)
      for (const [x, s, r] of [[62, 9, PINK], [256, 8, PURPLE], [360, 10, CORAL_O]] as const) anemone(p.front, x, G + 1, s, r, TIP, x)
      p.life.push(
        motion('fish', 40, 46, 330, 26, '#8ae8ff', { c2: '#ffffff', s: 6 }), motion('fish', 80, 70, 260, 22, '#ffa8d8', { c2: '#ffffff', s: 11, z: 2 }), motion('fish', 120, 40, 200, 16, '#ffd070', { c2: '#ffffff', s: 3 }),
        motion('bubbles', 150, 34, 30, 60, '#dff4ff', { s: 4 }), motion('ammonite', 20, 56, 380, 14, '#c8a070', { c2: '#ffd8c0', s: 5, z: 2 })
      )
    }, light: (p, night) => {
      for (const [x, y, c, k] of [[104, 100, '#c0a0ff', 2], [168, 88, '#ffc870', 5], [234, 102, '#ff9ac8', 8], [304, 92, '#ffc870', 11], [40, 90, '#ff9ac8', 14], [368, 86, '#c0a0ff', 17]] as const) {
        p.glow(x, y, 30, 24, rgb(c), night ? 0.4 : 0.22)
        p.life.push(motion('glow', x, y, 66, 54, c, { s: k }))
      }
      const a = night ? 0.08 : 0.2
      p.life.push(motion('shaft', 60, 0, 30, G - 20, '#a8dcff', { s: 2, path: [40, a] }), motion('shaft', 210, 0, 44, G - 20, '#a8dcff', { s: 5, path: [44, a] }), motion('shaft', 340, 0, 26, G - 20, '#a8dcff', { s: 9, path: [36, a] }))
      p.life.push(motion('twinkle', 20, 44, 380, 70, '#8af0ff', { s: 3, c2: '#ffb0f0' }))
      if (night) p.life.push(motion('twinkle', 40, 40, 340, 70, '#c0a0ff', { s: 8, c2: '#8af0ff' }))
      for (let i = 0; i < 4; i++) p.life.push(motion('jelly', 40 + i * 96, 34, 58, 70, i % 2 ? '#e0a0ff' : '#8ae8ff', { c2: '#f4f0ff', s: i * 5 + 3, z: i % 2 ? 1 : 2 }))
    } },
  ]
}

export const EDENS = { goldenElder, lilyRaft } as const
