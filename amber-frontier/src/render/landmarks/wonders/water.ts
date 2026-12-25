import { crown, limb, tuft } from '../../art/nature'
import { hex, ramp, tone, type Ramp } from '../../art/Painter'
import { ivy, PINK, plant, tall, type Mats } from '../../destinations/kit'
import type { Part, Stage } from '../../destinations/Stage'
import { motion } from '../../Motion'
import { hash } from '../../sprites/dino/Raster'
import { boulders, bough, cliff, curtain, G, lift, mirror, pond, W } from './kit'

/** Maravillas de agua: la gran cascada del Valle, el oasis de las Dunas y el lago de los nenúfares de las Magnolias. */
const WATER = ramp('#45a6c8', 0.95, '#154a78', '#f2fdff')
const FOAM = ramp('#a9dff0', 0.9, '#3f8ab8', '#ffffff')
const LAGOON = ramp('#2fb6b0', 0.95, '#0d5470', '#f0fff2')

// ---------------------------------------------------------------- Cascada del Velo

/** Veinte metros de caída: aquí se ven los tres últimos, la poza y el arcoíris que se forma en el rocío. */
function veil(m: Mats): readonly Part[] {
  const dark = ramp('#5d6663', 0.95)
  return [
    { x: 0, paint: (p) => {
      tall(p, m, 16, G, 98, 5)
      tall(p, m, 402, G, 92, 11)
      cliff(p, m, 6, 88, 330, 416, 150, 5, m.rock, { facet: 14, to: 210 })
    } },
    { x: 0, paint: (p) => cliff(p, m, 6, 88, 330, 416, 150, 5, m.rock, { facet: 14, from: 210 }) },
    { x: 0, paint: (p) => {
      // Hornacina que ha ido excavando el agua: roca mojada y oscura.
      p.begin()
      p.area(112, 0, 312, G - 8, (x, y) => {
        const d = Math.abs(x - 212) / (92 + (p.noise(0, y, 14, x < 212 ? 3 : 8) - 0.5) * 26 + y * 0.05)
        if (d > 1) return null
        const c = p.noise(x * 1.2, y * 0.18, 6, 12)
        return tone(dark, -0.15 + (c - 0.5) * 1.3 - (d > 0.9 ? 0.5 : 0) + (d < 0.95 && d > 0.8 && x > 212 ? 0.25 : 0))
      })
      p.end({ ink: 0.55, shadow: 0 })
      // Los dos velos de los lados, cada uno desde su repisa.
      curtain(p, 142, 0, G - 14, 12, 17, WATER, 4, 74)
      curtain(p, 279, 0, G - 14, 15, 22, WATER, 9, 70)
    } },
    { x: 0, paint: (p) => {
      curtain(p, 210, 0, G - 13, 52, 74, FOAM, 2, 82)
      // Repisa que parte el agua, con su bigote de espuma.
      boulders(p, m, [[176, 13, 30], [248, 12, 26]])
      p.life.push(motion('pour', 170, G - 29, 12, 16, '#ffffff', { c2: hex(FOAM[4]), s: 21, path: [60] }), motion('pour', 242, G - 25, 11, 13, '#ffffff', { c2: hex(FOAM[4]), s: 22, path: [60] }))
    } },
    { x: 0, paint: (p) => {
      pond(p, 210, G - 15, 148, WATER, 6)
      p.life.push(
        motion('foam', 128, G - 13, 172, 6, '#ffffff', { s: 3 }), motion('foam', 150, G - 8, 124, 5, '#ffffff', { s: 6 }),
        motion('glint', 74, G - 9, 272, 9, '#ffffff', { s: 4 }),
        motion('mist', 96, G - 40, 230, 24, '#f4fcff', { s: 6 }), motion('mist', 120, G - 30, 190, 20, '#ffffff', { s: 9, z: 2 }), motion('mist', 140, G - 62, 150, 30, '#ffffff', { s: 2 }),
        motion('dragonfly', 96, 62, 70, 40, '#e0603a', { c2: '#fff4e0', s: 6, z: 2 }), motion('bird', 60, 14, 300, 26, '#fff4e0', { c2: '#e86a4a', s: 5 }),
      )
      for (const [x, y, l] of [[102, 6, 58], [116, 2, 40], [160, 0, 26], [262, 0, 30], [306, 4, 46], [322, 10, 64], [336, 22, 40]] as const) ivy(p, x, y, l, m.leaf, x)
      boulders(p, m, [[70, 20, 22], [92, 12, 12], [334, 18, 20], [356, 12, 12], [120, 8, 6], [304, 9, 7]])
      for (const [x, h] of [[62, 30], [106, 24], [322, 28], [346, 22]] as const) tuft(p.front, x, G + 1, h, 9, m.leaf, x)
      for (const [x, s] of [[24, 20], [46, 15], [372, 17], [396, 21]] as const) plant(p, m, x, G + 1, s, x)
    }, light: (p, night) => {
      if (!night) p.life.push(motion('rainbow', 288, G - 9, 74, 13, '#ffffff', { s: 1, z: 2 }))
      if (night) p.life.push(motion('moth', 40, 40, 330, 60, '#d8ff9a', { c2: '#f4ffd8', s: 3, z: 2 }), motion('moth', 80, 50, 240, 50, '#d8ff9a', { c2: '#f4ffd8', s: 8, z: 2 }), motion('twinkle', 90, G - 14, 240, 12, '#eef8ff', { s: 5 }))
    } },
  ]
}

// ---------------------------------------------------------------- Oasis de la Ola

const WAVE = ['#d98a4f', '#c2663a', '#e9b878', '#a9502e', '#f0cf98', '#cf7a45', '#8f4128', '#e3a062'].map((c) => ramp(c, 0.85))

/** La Ola: arenisca que el viento ha pulido en ondas, con sus capas de colores. */
function wave(p: Stage, a: number, b: number, h: (x: number) => number, seed: number): void {
  const bend = (x: number, y: number): number => y + Math.sin(x * 0.021 + seed + y * 0.012) * 17 + Math.sin(x * 0.052 + y * 0.03 + seed * 2) * 5
  p.begin()
  p.area(a, 0, b, G + 2, (x, y) => {
    const top = Math.round(h(x))
    if (y < top) return null
    const v = bend(x, y)
    const i = Math.floor(v / 4.6)
    const r = WAVE[((i % 8) + 8) % 8] ?? WAVE[0]
    if (!r) return null
    const slope = bend(x + 3, y) - bend(x - 3, y)
    const roll = Math.cos((v / 4.6 - i) * Math.PI * 2) * 0.16
    return tone(r, 0.12 - slope * 0.11 + roll + (y - top < 2 ? 0.5 : 0) - (y - top) * 0.0035 + (p.noise(x, y, 5, seed) - 0.5) * 0.22)
  })
  p.end({ ink: 0.5, shadow: 0.25 })
}

/** Palmera: tronco anillado que se curva y penacho de hojas. */
function palm(p: Stage, m: Mats, x: number, h: number, lean: number, len: number, seed: number): void {
  const q = p.part(G + 1, 2.6, seed * 0.7, 0)
  limb(q, [[x, G + 1], [x + lean * 0.25, G - h * 0.4], [x + lean, G - h]], 9, 6, ramp('#a5794e', 1), seed, { rings: 4, bark: 0.6 })
  crown(q, x + lean, G - h, len, 13, m.plant === 'dry' ? ramp('#5f9a3c') : m.leaf, seed, { droop: 1.7, leaf: len * 0.2, spread: 1.1 })
  // Racimos de dátiles.
  for (const d of [-1, 1] as const) for (let k = 0; k < 9; k++) q.rect(x + lean + d * (4 + hash(k, seed) * 4), G - h + 5 + hash(k, seed + 1) * 8, 2, 2, tone(ramp('#c8702c'), 0.4 - hash(k, seed + 2)))
}

function oasis(m: Mats): readonly Part[] {
  return [
    { x: 0, paint: (p) => {
      palm(p, m, 262, 96, -14, 44, 3)
      palm(p, m, 384, 78, 16, 36, 8)
      wave(p, 0, 236, (x) => G + 2 - 118 * lift(x, 0, 60, 92, 236) - Math.sin(x * 0.05) * 5, 1.2)
    } },
    { x: 0, paint: (p) => {
      wave(p, 300, W, (x) => G + 2 - 62 * lift(x, 300, 372, 384, W) - Math.sin(x * 0.07) * 3, 4.1)
      palm(p, m, 330, 88, 20, 42, 5)
      palm(p, m, 214, 70, -24, 36, 11)
    } },
    { x: 0, paint: (p) => {
      // Orilla verde: lo único que verdea en kilómetros.
      p.begin()
      p.area(120, G - 26, 398, G + 2, (x, y) => (y < G - 22 + Math.pow(Math.abs(x - 262) / 136, 4) * 22 + (p.noise(x, 0, 9, 3) - 0.5) * 4 ? null : tone(ramp('#6f9a3a'), 0.3 - (y - G + 22) * 0.02 + (hash(x, y, 3) - 0.5) * 0.7)))
      p.end({ ink: 0.35, shadow: 0 })
      pond(p, 262, G - 18, 118, LAGOON, 5, { still: 0.6, rim: ramp('#e6cf98') })
      mirror(p, 144, 380, G - 18, G + 1, 0.4, 3.4, LAGOON)
      for (const [x, h] of [[140, 26], [152, 32], [168, 22], [352, 30], [366, 24], [378, 28]] as const) tuft(p.front, x, G + 1, h, 9, ramp('#7f9a3c'), x, { head: ramp('#8a5a34') })
      for (const [x, y] of [[186, 21], [206, 23], [300, 22], [322, 21], [338, 20]] as const) for (const [dx, dy] of [[0, 0], [-1, 1], [1, 1], [0, 2]] as const) p.put(x + dx, G - y + dy, tone(dy === 1 ? PINK : ramp('#ffd24a'), 0.6))
      boulders(p, m, [[126, 11, 9], [394, 12, 10]], WAVE[1])
      p.life.push(
        motion('glint', 160, G - 15, 206, 14, '#ffffff', { s: 4 }), motion('foam', 154, G - 1, 214, 2, '#eafff6', { s: 5 }),
        motion('dragonfly', 190, G - 58, 130, 36, '#38c0d8', { c2: '#eafcff', s: 3, z: 2 }), motion('dragonfly', 260, G - 48, 90, 30, '#e0603a', { c2: '#fff4e0', s: 9, z: 2 }),
        motion('bird', 30, 12, 350, 24, '#fff4e0', { c2: '#4a3a44', s: 4 }), motion('dust', 40, 22, 90, 10, '#f4d8a4', { s: 6 }), motion('flit', 130, G - 56, 120, 34, '#ffd24a', { c2: '#fff4d0', s: 5, z: 2 }),
      )
    }, light: (p, night) => {
      if (night) p.life.push(motion('twinkle', 156, G - 16, 210, 14, '#eef8ff', { s: 5 }), motion('moth', 130, 60, 240, 40, '#fff0a0', { c2: '#ffffff', s: 2, z: 2 }))
    } },
  ]
}

// ---------------------------------------------------------------- Lago de los Nenúfares

const PAD = ramp('#5fa84a', 0.95, '#143c40', '#f0ffc0')
const UNDER = ramp('#c0506a', 1, '#4a1840', '#ffd0c0')
const LAKE = ramp('#4a86b0', 0.95, '#1c2f66', '#fdf4ff')

/** Hoja gigante de dos metros y medio: nervios en estrella, muesca y el borde vuelto hacia arriba. */
function pad(p: Stage, cx: number, cy: number, rx: number, seed: number): void {
  const ry = rx * 0.27
  const rim = Math.max(2, Math.round(rx * 0.11))
  // Sombra en el agua.
  p.area(cx - rx, cy - ry, cx + rx * 1.1, cy + ry + 5, (x, y) => (p.has(x, y) && Math.hypot((x - cx - 3) / (rx * 1.03), (y - cy - 3) / (ry * 1.05)) < 1 ? tone(LAKE, -0.85) : null))
  const notch = hash(seed, 3) * 1.2 + 0.4
  p.begin()
  p.area(cx - rx - 1, cy - ry - rim - 1, cx + rx + 2, cy + ry + 2, (x, y) => {
    const dx = (x - cx) / rx
    const d = Math.hypot(dx, (y - cy) / ry)
    const lifted = Math.hypot(dx, (y + rim - cy) / ry)
    const a = Math.atan2((y - cy) / ry, dx)
    if (Math.abs(a - notch) < 0.09 && d > 0.15 && d <= 1) return null
    // Reborde: por dentro al fondo, y por fuera (rosado) delante.
    if (d > 1 || lifted > 1) {
      if (d <= 1 && y > cy) return tone(UNDER, 0.35 - (y - cy) * 0.05 - dx * 0.4)
      if (lifted <= 1 && y < cy) return tone(PAD, 0.5 - dx * 0.3)
      return null
    }
    const vein = Math.abs(((((a / Math.PI) * 9) % 1) + 1) % 1 - 0.5) < 0.07 + 0.05 / Math.max(0.15, d)
    if (y < cy && Math.hypot(dx, (y + rim - cy) / ry) > 0.94) return tone(PAD, 0.75)
    return tone(PAD, 0.05 - dx * 0.35 + (vein ? 0.5 : 0) + (p.noise(x, y * 2.4, 6, seed) - 0.5) * 0.55 - (d > 0.82 ? 0.35 : 0))
  })
  p.end({ ink: 0.55, shadow: 0 })
}

/** Nenúfar abierto: tres vueltas de pétalos y el corazón amarillo. De noche se cierra. */
function lily(p: Stage, cx: number, cy: number, s: number, r: Ramp, shut: boolean): void {
  p.begin()
  const rows = shut ? [[0.35, 1.1, 5]] as const : [[1.15, 0.62, 9], [0.8, 0.95, 7], [0.42, 1.12, 5]] as const
  for (const [i, [reach, up, n]] of rows.entries()) for (let k = 0; k < n; k++) {
    const t = (k / (n - 1)) * 2 - 1
    const ex = cx + t * reach * s
    const ey = cy - up * s * (1 - Math.abs(t) * 0.55)
    for (let q = 0; q <= s * 1.2; q++) {
      const u = q / (s * 1.2)
      const w = Math.sin(Math.min(1, u * 1.05 + 0.08) * Math.PI) * s * 0.23
      for (let j = -w; j <= w; j++) p.put(cx + (ex - cx) * u + j, cy + (ey - cy) * u, tone(r, 0.15 + u * 0.55 - t * 0.3 - (Math.abs(j) > w - 1 ? 0.45 : 0) + i * 0.12))
    }
  }
  if (!shut) for (let k = 0; k < s; k++) p.rect(cx - s * 0.25 + hash(k, 5) * s * 0.5, cy - s * 0.28 - hash(k, 6) * s * 0.3, 1, 2, tone(ramp('#ffc83a'), 0.5))
  p.end({ ink: 0.5, shadow: 0.2 })
}

const FLOWERS = [[70, G - 22, 9], [204, G - 12, 13], [334, G - 24, 9], [268, G - 33, 6], [140, G - 34, 6], [378, G - 8, 11]] as const

function lilies(m: Mats): readonly Part[] {
  const pinks = [PINK, ramp('#f6b8d8', 1, '#7a3a78', '#ffffff'), ramp('#fff0f4', 0.8, '#a070a0', '#ffffff')]
  const leaf = m.leaf
  return [
    { x: 0, paint: (p) => {
      // El magnolio que se asoma al lago, vencido por las flores.
      const q = p.back
      limb(q, [[20, G - 8], [30, G - 52], [58, G - 92], [92, -4]], 26, 13, m.bark, 6, { bark: 0.9 })
      bough(q, [[44, G - 76], [104, G - 100], [168, G - 98], [214, G - 84]], 9, m.bark, leaf, PINK, 5, 25, 0.55)
      bough(q, [[34, G - 58], [10, G - 84], [-14, G - 96]], 7, m.bark, leaf, PINK, 9, 22, 0.5)
      bough(q, [[78, 14], [140, 6], [196, 8], [250, 16]], 8, m.bark, leaf, PINK, 13, 24, 0.6)
    } },
    { x: 0, paint: (p) => {
      // La otra orilla, que se pierde entre la bruma.
      p.begin()
      p.area(40, G - 60, 392, G - 40, (x, y) => (y < G - 47 - p.noise(x, 0, 24, 5) * 9 - (p.noise(x, 3, 5, 6) - 0.5) * 5 + Math.pow(Math.abs(x - 216) / 176, 6) * 10 ? null : tone(m.turf, -0.25 + (p.noise(x, y, 4, 8) - 0.5) * 1.2)))
      p.end({ ink: 0.3, shadow: 0 })
      for (const [x, s] of [[96, 12], [128, 9], [300, 11], [344, 13], [366, 9]] as const) plant(p, m, x, G - 41, s, x)
      pond(p, 212, G - 44, 206, LAKE, 8, { still: 0.5 })
      mirror(p, 20, 404, G - 44, G - 18, 0.35, 1.6, LAKE)
      for (const [x, y, r] of [[112, 38, 20], [180, 39, 15], [246, 37, 22], [312, 38, 19], [362, 36, 15]] as const) pad(p, x, G - y, r, x)
    } },
    { x: 0, paint: (p) => {
      for (const [x, y, r] of [[78, 25, 33], [156, 24, 27], [286, 23, 36], [364, 21, 28], [222, 28, 21]] as const) pad(p, x, G - y, r, x)
      for (const [x, y, r] of [[122, 7, 46], [230, 6, 38], [328, 5, 44], [36, 8, 27], [398, 9, 22]] as const) pad(p, x, G - y, r, x)
      p.life.push(
        motion('glint', 40, G - 38, 340, 34, '#ffffff', { s: 4 }), motion('mist', 40, G - 56, 330, 16, '#fff4fa', { s: 5 }),
        motion('petals', 10, 14, 330, 100, hex(PINK[4]), { c2: '#ffe3ea', s: 3, z: 2 }), motion('petals', 60, 20, 320, 92, '#ffd0e0', { c2: hex(PINK[3]), s: 8, z: 1 }),
        motion('dragonfly', 120, G - 66, 160, 36, '#38c0d8', { c2: '#eafcff', s: 4, z: 2 }), motion('flit', 200, G - 80, 160, 44, '#ffb0d0', { c2: '#ffffff', s: 7, z: 2 }), motion('flit', 40, G - 70, 150, 40, '#fff0a0', { c2: '#ffffff', s: 2, z: 2 }),
      )
      for (const [x, s] of [[12, 17], [408, 18]] as const) plant(p, m, x, G + 1, s, x)
      // Racimos en flor que cuelgan sobre el agua.
      for (const [x, y, l] of [[108, G - 88, 24], [126, G - 90, 32], [150, G - 90, 26], [172, G - 84, 34], [196, G - 78, 24], [212, G - 74, 18]] as const) ivy(p, x, y, l, x % 4 ? PINK : pinks[1] ?? PINK, x)
    }, light: (p, night) => {
      for (const [i, [x, y, s]] of FLOWERS.entries()) lily(p, x, y, s, pinks[i % 3] ?? PINK, night)
      if (!night) return
      for (const [x, y, s] of FLOWERS) p.life.push(motion('glow', x, y - s * 0.6, s * 5, s * 4, '#ffb0e0', { s: x % 7, z: 2 }))
      p.life.push(motion('moth', 40, G - 90, 330, 60, '#ffd0f0', { c2: '#ffffff', s: 3, z: 2 }), motion('moth', 90, G - 70, 240, 40, '#d8ff9a', { c2: '#f4ffd8', s: 6, z: 2 }), motion('twinkle', 60, G - 36, 300, 32, '#eef8ff', { s: 5 }))
    } },
  ]
}

export const WATERS = { veil, oasis, lilies } as const
