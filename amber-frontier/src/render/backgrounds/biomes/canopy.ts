import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { fernBush, mushroom, treeFern, trunk } from '../../art/flora'
import { clump, frond, ground, limb, mass, rock, spread, tuft } from '../../art/nature'
import { bayer, ramp, rgb, tone, type Painter, type Ramp } from '../../art/Painter'
import { motion } from '../../Motion'
import { breath, MID_BASE, W, wave, windy, type Env, type Recipe } from '../biomeKit'
import { canopyCritters } from '../critters'
import { glowCaps, glowShelves } from '../nightGlow'

export const BARK = ramp('#8a5238', 1, '#1f1428')
export const BARK2 = ramp('#74503c', 1, '#1a1428')
export const MOSS = ramp('#6f9a3a')
export const LEAF = ramp('#3f8a4a')
export const LEAF2 = ramp('#5f9f3c')
export const FERN = ramp('#58a04a')
export const WOOD = ramp('#b0824c')
export const ROPE = ramp('#cbb07a', 0.9)

/** Techo de hojas en lo alto del cuadro. */
function roof(p: Painter, y: (x: number) => number, size: number, r: Ramp, seed: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) * W) / n + ((i * 37 + seed) % 13) - 6
    clump(p, x, y(x), size * (0.8 + ((i * 29 + seed) % 7) * 0.08), size * 0.62, r, seed + i, { leaf: Math.max(3, size * 0.26), ragged: 0.55, end: { ink: 0.45, shadow: 0.25 } })
  }
}

/** Liana colgante con hojas. */
export function liana(p: Painter, x: number, y0: number, len: number, seed: number): void {
  p.begin()
  for (let k = 0; k < len; k++) {
    const sx = x + Math.sin(k * 0.08 + seed) * 3
    p.put(sx, y0 + k, tone(MOSS, -0.4))
    if (k % 5 === 2) for (let q = 1; q < 4; q++) p.put(sx + (k % 2 ? q : -q), y0 + k + (q >> 1), tone(LEAF2, 0.5 - q * 0.25))
  }
  p.end({ ink: 0.35, shadow: 0.12 })
}

/** Haces de luz entre los fustes: `list` = [x arriba, ancho]. */
export function beams(p: Painter, e: Env, a: number, list: readonly (readonly [number, number])[]): void {
  const c = rgb(e.phase === 'dawn' ? '#ffe2c4' : e.phase === 'dusk' ? '#ffb870' : e.night ? '#9ab8ff' : '#fdffd0')
  for (const [x0, w] of list) for (let y = 14; y < GROUND_Y; y++) {
    const cx = x0 + (y - 14) * 0.36
    const hw = w / 2 + (y - 14) * 0.05
    for (let x = Math.round(cx - hw); x <= cx + hw; x++) if (1 - Math.abs(x - cx) / hw > bayer(x, y) * 0.5) p.put(x, y, c, a * (1 - (y - 14) / 150))
  }
}

/** Plataforma redonda abrazada al tronco, con barandilla de cuerda y puntales. */
export function platform(p: Painter, x: number, y: number, half: number): void {
  for (const s of [-1, 1] as const) limb(p, [[x + s * half * 0.8, y + 3], [x + s * 7, y + 17]], 2.4, 2.4, WOOD, 5)
  p.begin()
  p.area(x - half, y, x + half + 1, y + 5, (px, py) => (py === y ? tone(WOOD, px % 5 === 0 ? -0.2 : 0.75) : tone(WOOD, py === y + 4 ? -0.8 : -0.1 - (px % 5 === 0 ? 0.6 : 0))))
  p.end()
  for (let k = -half + 1; k <= half; k += Math.max(6, Math.round(half / 3))) limb(p, [[x + k, y], [x + k, y - 9]], 1.6, 1.6, WOOD, 3, { end: { ink: 0.45, shadow: 0 } })
  p.begin()
  for (let k = -half + 1; k < half; k++) {
    p.put(x + k, y - 8 + Math.abs(Math.sin(k * 0.5)) * 1.2, tone(ROPE, k % 3 ? 0.3 : -0.4))
    p.put(x + k, y - 4 + Math.abs(Math.sin(k * 0.5)) * 1.2, tone(ROPE, k % 3 ? 0 : -0.6))
  }
  p.end({ ink: 0, shadow: 0 })
}

/** Puente colgante de tablas entre dos troncos. */
export function bridge(p: Painter, x0: number, x1: number, y: number, sag: number): void {
  p.begin()
  for (let x = x0; x <= x1; x++) {
    const t = (x - x0) / (x1 - x0)
    const yy = y + Math.sin(t * Math.PI) * sag
    p.put(x, yy - 9 + Math.sin(t * Math.PI) * 1.5, tone(ROPE, x % 3 ? 0.4 : -0.3))
    if (x % 8 === 0) for (let k = 1; k < 9; k++) p.put(x, yy - k, tone(ROPE, -0.3))
    if (x % 4 !== 3) {
      p.put(x, yy, tone(WOOD, 0.6))
      p.put(x, yy + 1, tone(WOOD, -0.2))
      p.put(x, yy + 2, tone(WOOD, -0.7))
    }
  }
  p.end({ ink: 0.5, shadow: 0.2 })
}

/** Cabaña de observación con techo de fronda. */
export function hut(p: Painter, x: number, y: number): void {
  p.begin()
  p.area(x - 12, y - 20, x + 13, y, (px, py) => {
    if (Math.abs(px - x) < 4 && py > y - 13) return Math.abs(px - x) > 2 ? tone(WOOD, -0.5) : tone(WOOD, -1)
    if (px > x + 5 && px < x + 11 && py > y - 14 && py < y - 7) return py === y - 11 || px === x + 8 ? tone(WOOD, 0.3) : [122, 176, 176]
    return tone(WOOD, (px - x) * -0.03 + (((px + 40) % 5) === 0 ? -0.6 : 0.1) + (p.noise(px, py * 0.2, 4, 3) - 0.5) * 0.7 - (py < y - 17 ? 0.5 : 0))
  })
  p.end()
  p.begin()
  p.area(x - 18, y - 33, x + 19, y - 16, (px, py) => {
    const t = (py - (y - 33)) / 17
    if (Math.abs(px - x) > 2 + t * 16 + (p.noise(px, 0, 2, 4) - 0.5) * 2) return null
    const row = (py - y + 60) % 4
    return tone(ramp('#a99a4e'), -(px - x) * 0.03 + 0.25 - (row === 0 ? 0.7 : 0) + (p.noise(px * 2, py * 0.3, 3, 6) - 0.5) * 0.9)
  })
  p.end()
}

/** Baldas de hongos en los fustes: `[x, y, tamaño]`; de noche se encienden. */
const SHELVES = [[57, 88, 5], [94, 104, 6], [262, 96, 6], [302, 108, 6], [424, 98, 5]] as const

/** Suelo del bioma en corte, sin nada encima: lo comparten la lámina de siempre y el paisaje por semilla. */
export const canopySoil = (p: Painter): void => ground(p, (x) => 121 + wave(x, [1, 4, 0], [0.6, 9, 2]), GAME_HEIGHT, ramp('#5c3f30', 1, '#160e1c'), { turf: MOSS, blades: 4, turfH: 5, stones: ramp('#8a8f80'), stoneAmount: 0.04, path: { y: 5, h: 6, r: ramp('#8a6446') }, seed: 37 })

export const CANOPY: Recipe = {
  seed: 223,
  sky: {
    dawn: [[0, '#93b8a4'], [0.5, '#d2dcb8'], [1, '#fbecc6']],
    day: [[0, '#6fae8c'], [0.5, '#aed6a4'], [1, '#ecf6cc']],
    dusk: [[0, '#4a4468'], [0.45, '#a0686a'], [1, '#f4bc7a']],
    night: [[0, '#04131a'], [0.55, '#0c2c34'], [1, '#235458']],
  },
  clouds: 'none',
  far: [
    {
      haze: 0.68,
      paint(p) {
        for (const [x, w] of [[14, 24], [66, 18], [104, 28], [158, 20], [196, 24], [248, 17], [292, 26], [352, 21], [390, 28], [446, 19]] as const) trunk(p, x, 6, GROUND_Y, w, BARK2, x, { end: { ink: 0.2, shadow: 0 } })
        mass(p, 0, W, (x) => 104 + wave(x, [4, 4, 0]), GROUND_Y, MOSS, { relief: 14, seed: 4 })
      },
    },
    {
      haze: 0.4,
      paint(p) {
        for (const [x, w] of [[40, 34], [134, 27], [226, 36], [326, 30], [420, 34]] as const) trunk(p, x, 4, 118, w, BARK, x, { moss: MOSS, end: { ink: 0.35, shadow: 0.1 } })
        bridge(p, 148, 212, 70, 7)
        bridge(p, 340, 406, 62, 8)
        mass(p, 0, W, (x) => 109 + wave(x, [3, 5, 1]), GROUND_Y, LEAF, { relief: 12, seed: 7 })
      },
    },
    {
      haze: 0.4,
      move: windy(1.4, 1.9),
      paint(p, e) {
        for (const x of spread(W, 13, e.r)) treeFern(p, x, 118, 22 + e.r() * 14, FERN, BARK2, Math.round(x))
      },
    },
    { haze: 0.4, move: windy(1.5, 0.5, 4), paint: (p) => roof(p, (x) => 16 + wave(x, [4, 4, 1]), 19, LEAF, 3, 22) },
  ],
  light: [
    { haze: 0, move: breath(4, 0), paint: (p, e) => beams(p, e, e.night ? 0.14 : 0.34, [[30, 15], [218, 13], [446, 14]]) },
    { haze: 0, move: breath(5, 2.4), paint: (p, e) => beams(p, e, e.night ? 0.14 : 0.34, [[128, 22], [338, 24]]) },
  ],
  mid: [
    {
      haze: 0.04,
      paint(p) {
        mass(p, 0, W, (x) => 116 + wave(x, [2, 4, 2], [1, 9, 0]), GAME_HEIGHT, MOSS, { relief: 10, seed: 13 })
        trunk(p, 74, 6, MID_BASE + 3, 42, BARK, 5, { moss: MOSS, flare: 0.9 })
        trunk(p, 281, 6, MID_BASE + 3, 46, BARK, 11, { moss: MOSS, flare: 0.95 })
        trunk(p, 408, 6, MID_BASE + 3, 34, BARK2, 17, { moss: MOSS, flare: 0.9 })
        platform(p, 281, 72, 38)
        hut(p, 302, 72)
        platform(p, 408, 60, 26)
        bridge(p, 319, 383, 70, -2)
        // Baldas de hongos en los fustes y tronco caído cubierto de musgo.
        for (const [x, y, s] of SHELVES) shelf(p, x, y, s)
        limb(p, [[136, MID_BASE - 3], [220, MID_BASE - 4]], 13, 11, BARK2, 7)
        p.area(138, MID_BASE - 11, 218, MID_BASE - 5, (x, y) => (p.has(x, y) && p.noise(x, 0, 7, 5) * 6 > y - (MID_BASE - 11) ? tone(MOSS, 0.4 + (p.noise(x, y, 3, 2) - 0.5)) : null))
        rock(p, 122, MID_BASE + 3, 15, 15, ramp('#7f8a80'), 5, { cap: MOSS })
        rock(p, 456, MID_BASE + 3, 19, 21, ramp('#7f8a80'), 9, { cap: MOSS })
      },
      glow(p, e) {
        if (e.night) {
          glowShelves(p, SHELVES)
          glowCaps(p, [[148, MID_BASE - 9, 11], [161, MID_BASE - 9, 8], [204, MID_BASE - 9, 12]])
        }
        if (!e.lit) return
        p.life.push(motion('glow', 310, 62, 54, 44, '#ffc85a', { s: 11 }), motion('glow', 383, 53, 34, 28, '#ffc85a', { s: 15 }))
        p.glow(310, 61, 18, 15, rgb('#ffc85a'), 0.55, true)
        p.rect(308, 59, 5, 6, rgb('#fff0b0'))
        p.glow(383, 52, 11, 9, rgb('#ffc85a'), 0.5, true)
        p.rect(382, 51, 2, 3, rgb('#fff0b0'))
      },
    },
    {
      haze: 0.04,
      move: windy(2.8, 2.6),
      paint(p) {
        treeFern(p, 164, MID_BASE + 2, 44, FERN, BARK2, 21)
        treeFern(p, 240, MID_BASE + 2, 34, LEAF2, BARK2, 23)
        treeFern(p, 350, MID_BASE + 2, 50, FERN, BARK2, 26)
        for (const [x, s] of [[16, 16], [44, 13], [108, 14], [196, 13], [222, 14], [322, 15], [376, 13], [436, 14], [474, 14]] as const) fernBush(p, x, MID_BASE + 3, s, x % 4 ? FERN : LEAF2, x)
      },
    },
    // Lianas y techo de hojas: cuelgan, así que se mueven por abajo.
    {
      haze: 0.04,
      move: windy(3.4, 0.9, 14),
      paint(p) {
        for (const [x, l] of [[104, 52], [152, 38], [186, 60], [236, 34], [362, 40], [448, 56], [30, 46]] as const) liana(p, x, 16, l + 2, x)
      },
    },
    { haze: 0.04, move: windy(1.7, 3.1, 4), paint: (p) => roof(p, (x) => 13 + wave(x, [3, 5, 0]), 17, LEAF2, 9, 19) },
  ],
  lightMid: [{ haze: 0, move: breath(5, 1.2), paint: (p, e) => beams(p, e, e.night ? 0.07 : 0.15, [[106, 18], [262, 14], [386, 20]]) }],
  critters: canopyCritters,
  ground: [
    {
      haze: 0,
      paint(p) {
        canopySoil(p)
        // Raíces que cruzan el corte y brotes de helecho.
        for (const [x, l] of [[40, 70], [190, 56], [318, 80], [430, 44]] as const) limb(p, [[x, 128], [x + l * 0.3, 132], [x + l * 0.7, 130], [x + l, 137]], 3, 1.4, BARK2, x)
        for (const [x, h, c] of [[132, 7, '#e0583a'], [140, 5, '#e0583a'], [290, 7, '#e8a83a'], [404, 6, '#e0583a']] as const) mushroom(p, x, 123, h, h, ramp(c), ramp('#efe4cc', 0.8), x, ramp('#fff8e8', 0.5))
      },
      glow(p, e) {
        if (e.night) glowCaps(p, [[24, 124, 13], [36, 125, 8], [132, 124, 12], [141, 125, 8], [212, 124, 9], [290, 124, 14], [300, 125, 9], [348, 124, 8], [404, 124, 12], [476, 125, 9]])
      },
    },
    {
      haze: 0,
      move: windy(1.8, 1.5),
      paint(p) {
        for (const x of [18, 60, 96, 172, 228, 262, 318, 352, 430, 462]) fernBush(p, x, 123, 8 + (x % 3), FERN, x)
      },
    },
  ],
  near: [
    {
      haze: 0,
      move: windy(2.4, 2.2),
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) {
          frond(p, x, GAME_HEIGHT + 2, -2.2, 21, 1.1, LEAF, 6)
          frond(p, x, GAME_HEIGHT + 2, -0.9, 21, 1.1, LEAF, 6)
          frond(p, x, GAME_HEIGHT + 2, -1.6, 17, 0.7, FERN, 6)
          tuft(p, x + 24, GAME_HEIGHT + 1, 11, 6, MOSS, Math.round(x))
        }
      },
    },
  ],
}

/** Hongo de repisa en un tronco. */
export function shelf(p: Painter, x: number, y: number, s: number): void {
  const r = ramp('#e0a45a')
  for (const [dx, dy, k] of [[0, 0, 1], [2, -5, 0.75], [-1, 5, 0.8]] as const) {
    p.begin()
    p.area(x + dx - s * k, y + dy - 2, x + dx + s * k + 1, y + dy + 3, (px, py) => {
      const u = (px - x - dx) / (s * k)
      const v = (py - y - dy) / 2.4
      return u * u + v * v > 1 ? null : tone(r, py < y + dy - 1 ? 0.8 : py < y + dy + 1 ? 0.15 - u * 0.4 : -0.6)
    })
    p.end({ ink: 0.5, shadow: 0.25 })
  }
}
