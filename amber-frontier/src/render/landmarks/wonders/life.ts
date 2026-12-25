import { ball } from '../../art/build'
import { anemone, brainCoral, branchCoral, fanCoral, kelp, mushroom, trunk, tubes } from '../../art/flora'
import { clump, limb, rock } from '../../art/nature'
import { clamp, hex, LX, LY, LZ, ramp, rgb, tone, type Ramp } from '../../art/Painter'
import { CORAL_O, DARK, ivy, mound, PINK, plant, PURPLE, tall, TIP, type Mats } from '../../destinations/kit'
import type { Part, Stage } from '../../destinations/Stage'
import { motion } from '../../Motion'
import { hash } from '../../sprites/dino/Raster'
import { boulders, G } from './kit'

/** Maravillas vivas: el Árbol Madre del Dosel y el jardín de las medusas de la Laguna. */

// ---------------------------------------------------------------- El Árbol Madre

const CYAN = ramp('#38d0d8', 1, '#0a4a5e', '#f0ffff')
const WOOD = ramp('#7a5540', 1.05)

/** Contrafuerte: aleta de madera que nace del tronco casi vertical y se tiende hasta el suelo. */
function buttress(p: Stage, m: Mats, x0: number, x1: number, h: number, seed: number): void {
  const dir = Math.sign(x1 - x0)
  const len = Math.abs(x1 - x0)
  const top = (t: number): number => G + 1 - h * Math.pow(1 - Math.sqrt(t), 1.15) - 5 * (1 - t) + (p.noise(t * 40, 0, 7, seed) - 0.5) * 5 * Math.min(1, t * 5)
  p.begin()
  p.area(Math.min(x0, x1), 0, Math.max(x0, x1), G + 2, (x, y) => {
    const t = clamp(((x - x0) * dir) / len, 0, 1)
    const ty = top(t)
    if (y < ty) return null
    const d = y - ty
    // La veta sigue el canto; la cara de la luz es la de la izquierda.
    const cord = p.noise(d * 0.9 + 60, t * len * 0.07, 3.6, seed + 1)
    const l = (dir < 0 ? 0.42 : 0.02) - d * 0.016 + (d < 3 ? 0.5 : d < 5 ? 0.2 : 0) + (cord - 0.5) * 1.2 - (cord < 0.24 ? 0.25 : 0)
    if (d < 16 && p.fbm(x, y, 11, seed + 4) - d * 0.012 > 0.5) return tone(m.turf, l * 0.7 + (hash(x, y, seed) - 0.5) * 0.4 + 0.1)
    return tone(WOOD, l)
  })
  p.end({ ink: 0.55, shadow: 0.3, only: dir < 0 ? [x1 - 5, x0 - 1] : [x0, x1 + 5] })
}

function motherTree(m: Mats): readonly Part[] {
  return [
    { x: 0, paint: (p) => {
      tall(p, m, 10, G, 104, 5)
      tall(p, m, 410, G, 98, 11)
      // Siete metros de tronco: aquí solo se ve el arranque.
      trunk(p, 212, 0, G + 1, 214, WOOD, 6, { flare: 0.55, moss: m.turf })
    } },
    { x: 0, paint: (p) => {
      // Raíces como contrafuertes: por encima de la cabeza de cualquiera.
      for (const [x0, x1, h, k] of [[150, -14, 96, 3], [276, 432, 100, 7], [176, 74, 62, 11], [250, 346, 66, 15], [196, 122, 34, 19], [234, 304, 36, 23]] as const) buttress(p, m, x0, x1, h, k)
      // El hueco del pie, por el que cabe un equipo entero.
      p.begin()
      p.area(172, 28, 256, G + 1, (x, y) => {
        const d = Math.pow(Math.abs(x - 214 + Math.sin(y * 0.05) * 5) / (35 + (p.noise(0, y, 9, x < 214 ? 2 : 5) - 0.5) * 8), 2.2) + Math.pow(Math.max(0, G + 1 - y) / 86, 2.4)
        return d > 1 ? null : tone(DARK, -0.6 + (d > 0.82 ? 0.35 : 0) + (p.noise(x * 1.4, y * 0.2, 5, 4) - 0.5) * 0.7)
      })
      p.end({ ink: 0.65, shadow: 0 })
      for (const [x, y, s] of [[158, 26, 11], [166, 38, 8], [270, 20, 12], [264, 34, 8], [122, 52, 8], [312, 58, 9]] as const) {
        // Yesqueros en repisa.
        ball(p, x, y, s, s * 0.42, ramp('#d8a060'), { base: y + 1, l: 0.25 })
        ball(p, x, y + 2, s * 0.85, s * 0.3, ramp('#f4e4c4'), { l: -0.1 })
      }
    } },
    { x: 0, paint: (p) => {
      for (const [x, y, l] of [[126, 0, 62], [144, 0, 44], [172, 0, 30], [196, 0, 24], [236, 0, 26], [258, 0, 34], [282, 0, 48], [300, 0, 66], [312, 6, 40], [110, 10, 46]] as const) ivy(p, x, y, l, m.leaf, x)
      for (const [x, r] of [[66, 13], [354, 14], [100, 9], [326, 10]] as const) clump(p.front, x, G - r * 0.5, r * 1.5, r, m.leaf, x)
      for (const [x, s] of [[18, 22], [44, 17], [378, 18], [402, 22], [170, 12], [262, 13]] as const) plant(p, m, x, G + 1, s, x)
      boulders(p, m, [[140, 9, 7], [292, 10, 8]])
      p.life.push(
        motion('petals', 60, 10, 300, 108, hex(m.leaf[4]), { c2: '#d8c04a', s: 4, z: 2 }), motion('bird', 10, 14, 390, 26, '#e86a4a', { c2: '#fff0c8', s: 8 }),
        motion('flit', 60, 40, 130, 50, '#38a0ff', { c2: '#d8f0ff', s: 3, z: 2 }), motion('flit', 250, 36, 130, 50, '#ffc04a', { c2: '#fff4d0', s: 8, z: 2 }), motion('dragonfly', 60, G - 50, 90, 30, '#38c0d8', { c2: '#eafcff', s: 5, z: 2 }),
      )
    }, light: (p, night) => {
      // Dentro del tronco siempre hay luz: setas que brillan y luciérnagas.
      p.glow(214, G - 24, 40, 60, rgb('#3fe0c8'), night ? 0.7 : 0.5)
      for (const [x, h, k] of [[192, 26, 3], [204, 15, 5], [234, 21, 8], [224, 11, 11], [184, 12, 13]] as const) mushroom(p, x, G + 1, h, h * 0.95, CYAN, ramp('#e8f4e0'), k, ramp('#f4ffff', 0.5))
      for (const [x, y, s] of [[180, 74, 6], [244, 66, 7], [240, 88, 5]] as const) ball(p, x, y, s, s * 0.45, CYAN, { base: y + 1, l: 0.3 })
      p.life.push(
        motion('glow', 214, G - 30, 104, 110, '#4af0d0', { s: 2 }), motion('moth', 180, G - 74, 70, 60, '#d8ff8a', { c2: '#ffffff', s: 3 }), motion('moth', 186, G - 60, 60, 46, '#d8ff8a', { c2: '#ffffff', s: 8, z: 2 }),
        motion('sparkle', 178, G - 70, 74, 60, '#d8fff0', { s: 4 }), motion('shaft', 60, 0, 26, G - 6, '#fff4c0', { s: 3, path: [40, night ? 0.1 : 0.3], z: 2 }), motion('shaft', 300, 0, 34, G - 6, '#fff4c0', { s: 6, path: [44, night ? 0.1 : 0.32], z: 2 }),
      )
      if (night) p.life.push(motion('moth', 30, 30, 360, 70, '#d8ff8a', { c2: '#ffffff', s: 5, z: 2 }), motion('moth', 60, 40, 300, 60, '#4af0d0', { c2: '#ffffff', s: 9, z: 2 }), motion('moth', 100, 20, 240, 80, '#d8ff8a', { c2: '#ffffff', s: 14, z: 2 }))
    } },
  ]
}

// ---------------------------------------------------------------- Jardín de las Medusas

const TEAL = ramp('#36b8a8', 1, '#0a3a5e', '#e8fff0')
const YELLOW = ramp('#f0c84a', 1, '#6a3a3a', '#fffbd0')

/** Coral mesa: pie y tablero ancho, con el borde claro. */
function table(p: Stage, x: number, base: number, h: number, w: number, r: Ramp, seed: number): void {
  limb(p, [[x, base], [x + (hash(seed, 1) - 0.5) * 6, base - h * 0.6], [x, base - h + 3]], 12, 9, r, seed, { bark: 0.6 })
  p.begin()
  p.area(x - w, base - h - 4, x + w + 1, base - h + 9, (px, py) => {
    const d = Math.abs(px - x) / (w * (0.94 + p.noise(px, 0, 6, seed) * 0.08))
    if (d > 1) return null
    const top = base - h - 2 + d * d * 2 - (p.noise(px, 0, 3, seed + 1) > 0.6 ? 1 : 0)
    const low = base - h + 7 * (1 - d) + 1
    return py < top || py > low ? null : tone(r, py < top + 2 ? 0.8 : 0.15 - (py - top) * 0.13 + (p.noise(px * 1.6, py, 3, seed + 2) - 0.5) * 0.8)
  })
  p.end({ ink: 0.5, shadow: 0.3 })
}

/** Ondas cruzadas de igual largo: donde se anulan queda el laberinto del coral cerebro. */
const WAVES = Array.from({ length: 7 }, (_, i) => {
  const a = (i / 7) * Math.PI + hash(i, 3) * 0.35
  return [Math.cos(a) * 0.62, Math.sin(a) * 0.62, hash(i, 9) * 6.28] as const
})
function elder(p: Stage, cx: number, base: number, rx: number, ry: number, r: Ramp): void {
  p.begin()
  p.area(cx - rx - 3, base - ry - 3, cx + rx + 4, G + 2, (x, y) => {
    const bump = 1 + (p.noise(x, y, 30, 5) - 0.5) * 0.1
    const dx = (x - cx) / (rx * bump)
    const dy = (y - base) / (ry * bump)
    const d = dx * dx + dy * dy
    if (d > 1) return null
    const z = Math.sqrt(1 - d)
    // Los surcos se aprietan hacia el borde: es una esfera.
    const u = Math.asin(dx) * rx
    const v = Math.asin(dy) * ry
    let f = 0
    for (const [a, b, c] of WAVES) f += Math.cos(u * a + v * b + c)
    const g = Math.abs(f)
    return tone(r, dx * LX * 1.2 + dy * LY * 1.25 + z * LZ * 0.7 - 0.5 + (g < 0.62 ? -0.62 : g > 1.7 ? 0.42 : 0.1) + (hash(x, y, 7) - 0.5) * 0.12)
  })
  p.end({ ink: 0.6, shadow: 0.25 })
}

function jellies(m: Mats): readonly Part[] {
  return [
    { x: 0, paint: (p) => {
      for (const [x, h] of [[20, 108], [36, 88], [392, 112], [408, 92], [376, 78]] as const) kelp(p.back, x, G, h, m.leaf, x)
      p.begin()
      p.area(8, G - 22, 412, G + 2, (x, y) => (y < G + 1 - mound(x, 210, 202, 18) - (p.noise(x, 0, 9, 3) - 0.5) * 3 ? null : tone(m.soil, 0.3 + (p.noise(x, y * 2, 5, 4) - 0.5) * 0.7 - (y - G + 14) * 0.02)))
      p.end({ ink: 0.35, shadow: 0 })
      rock(p, 92, G + 1, 50, 58, m.rock, 7, { facet: 12, cap: m.cap })
      rock(p, 340, G + 1, 52, 50, m.rock, 12, { facet: 11, cap: m.cap })
      fanCoral(p, 70, G - 40, 46, PURPLE, 4)
      fanCoral(p, 356, G - 36, 44, CORAL_O, 9)
      branchCoral(p, 112, G - 48, 34, PINK, TIP, 6)
      branchCoral(p, 324, G - 40, 38, YELLOW, TIP, 13)
    } },
    { x: 0, paint: (p) => {
      // El Abuelo: un coral cerebro de seis metros, que lleva mil años creciendo.
      elder(p, 212, G + 6, 104, 88, TEAL)
      for (const [x, y, s] of [[150, 58, 7], [246, 40, 6], [282, 66, 8], [186, 38, 5]] as const) anemone(p, x, y, s, PINK, TIP, x)
      tubes(p, 214, G - 78, 22, PURPLE, 4, 4)
      branchCoral(p, 264, G - 66, 24, CORAL_O, TIP, 8)
    } },
    { x: 0, paint: (p) => {
      table(p, 64, G, 42, 46, PURPLE, 3)
      table(p, 366, G, 36, 44, CORAL_O, 8)
      table(p, 318, G + 1, 20, 28, YELLOW, 13)
      brainCoral(p, 116, G + 3, 26, 22, YELLOW, 9)
      brainCoral(p, 296, G + 3, 18, 14, PURPLE, 14)
      for (const [x, h, r, k] of [[28, 26, PINK, 3], [142, 20, CORAL_O, 6], [276, 24, PINK, 9], [396, 26, YELLOW, 12]] as const) branchCoral(p, x, G + 1, h, r, TIP, k)
      for (const [x, s] of [[90, 12], [164, 9], [258, 10], [344, 13]] as const) anemone(p.front, x, G + 1, s, PINK, TIP, x)
      tubes(p, 186, G + 1, 18, YELLOW, 7, 4)
      tubes(p, 240, G + 1, 22, PURPLE, 11, 5)
      p.life.push(
        motion('shaft', 84, 0, 30, G - 16, '#e0fbff', { s: 2, path: [38, 0.3], z: 2 }), motion('shaft', 190, 0, 44, G - 20, '#e0fbff', { s: 5, path: [44, 0.34], z: 2 }), motion('shaft', 316, 0, 26, G - 14, '#e0fbff', { s: 9, path: [36, 0.28], z: 2 }),
        motion('fish', 40, 30, 330, 24, '#ffb03a', { c2: '#ffffff', s: 6 }), motion('fish', 70, 58, 290, 20, '#58c8ff', { c2: '#fff0a0', s: 11, z: 2 }), motion('fish', 110, 16, 220, 16, '#ff7aa0', { c2: '#ffffff', s: 3, z: 2 }),
        motion('bubbles', 150, G - 40, 26, 80, '#eafcff', { s: 4 }), motion('bubbles', 288, G - 20, 22, 96, '#eafcff', { s: 9 }), motion('crab', 60, G + 1, 60, 10, '#e0603a', { c2: '#ffd0a0', s: 4, z: 2 }), motion('ammonite', 30, 40, 350, 14, '#e8a05a', { c2: '#f4d0b0', s: 5, z: 2 }),
      )
    }, light: (p, night) => {
      const hues = [['#ffd0f0', '#ff8ad0'], ['#d0f4ff', '#6ac8ff'], ['#e8d8ff', '#b08aff'], ['#d8fff0', '#5ae8c0']] as const
      for (let i = 0; i < 9; i++) {
        const [c, c2] = hues[i % 4] ?? hues[0]
        p.life.push(motion('jelly', 24 + i * 40, 6, 62, 84, c, { c2, s: i * 5 + 2, z: i % 3 === 0 ? 1 : 2 }))
      }
      p.life.push(motion('glow', 212, G - 50, 240, 120, night ? '#4ad8ff' : '#a8f4ff', { s: 3 }))
      if (night) p.life.push(motion('twinkle', 110, G - 84, 204, 80, '#7afff0', { s: 3, c2: '#ffb0f0' }), motion('twinkle', 30, G - 46, 360, 40, '#7afff0', { s: 8, c2: '#ffb0f0' }))
    } },
  ]
}

export const LIVES = { motherTree, jellies } as const
