import { ball } from '../../art/build'
import { snag } from '../../art/flora'
import { basalt } from '../../art/geo'
import { mass, rock } from '../../art/nature'
import { clamp, hex, ramp, rgb, tone, type Ramp } from '../../art/Painter'
import { mound, plant, tall, type Mats } from '../../destinations/kit'
import type { Part, Stage } from '../../destinations/Stage'
import { motion } from '../../Motion'
import { boulders, cliff, curtain, G, lift, pond } from './kit'

/** Maravillas de fuego y vapor: las llamas que nunca se apagan de la Marisma, la caída de lava de los Picos y el géiser de colores del Pérmico. */
const TAR = ramp('#2a2430', 0.75, '#08060e', '#a88f9c')
const ROCK = ramp('#4c4448', 0.95, '#141020', '#d8c0a0')
const HOT = rgb('#ff8a2a')

// ---------------------------------------------------------------- Fuegos Eternos

/** Bocas por las que sale el gas: sitio, alto y ancho de la llama (px; 35 = 1 m). */
const VENTS = [[84, 13, 42, 22], [128, 27, 60, 32], [178, 34, 92, 48], [218, 36, 60, 34], [258, 30, 82, 44], [306, 20, 48, 26], [342, 11, 30, 18], [152, 8, 25, 15], [236, 7, 29, 17]] as const

function flames(m: Mats): readonly Part[] {
  const top = (x: number): number => mound(x, 212, 168, 36)
  return [
    { x: 0, paint: (p) => {
      tall(p, m, 18, G, 96, 7)
      tall(p, m, 398, G, 88, 12)
      snag(p, 60, G, 88, ramp('#4a3c38'), 5, 6)
      snag(p, 374, G, 96, ramp('#453836'), 9, 7)
      mass(p, 34, 392, (x) => Math.round(G + 1 - top(x) + (p.noise(x, 0, 9, 4) - 0.5) * 6), G + 1, ROCK, { facet: 9, relief: 9, seed: 6, gully: 0.4, end: { ink: 0.55, shadow: 0.25 } })
    } },
    { x: 0, paint: (p) => {
      // Lenguas de brea que rezuman ladera abajo y se juntan en dos charcas.
      for (const [x, w, s] of [[112, 11, 3], [196, 15, 5], [284, 12, 8], [326, 8, 11]] as const) {
        const y0 = G - top(x) + 3
        p.begin()
        p.area(x - w, y0, x + w + 1, G + 2, (px, py) => {
          const t = (py - y0) / Math.max(1, G - y0)
          const hw = (w / 2) * (0.55 + t * 0.9) * (0.8 + p.noise(px < x ? 5 : 60, py, 7, s) * 0.5)
          const d = (px - x - Math.sin(py * 0.16 + s) * 3) / hw
          return Math.abs(d) > 1 ? null : tone(TAR, -d * 0.55 + (d < -0.35 && d > -0.62 ? 0.9 : 0) + (p.noise(px, py * 0.4, 4, s) - 0.5) * 0.5)
        })
        p.end({ ink: 0.4, shadow: 0.25 })
      }
      pond(p, 118, G - 7, 64, TAR, 3, { still: 0.7 })
      pond(p, 296, G - 8, 74, TAR, 7, { still: 0.7 })
      for (const [x, y, w, s] of [[96, 4, 5, 2], [132, 3, 4, 6], [270, 4, 6, 9], [312, 3, 5, 4], [336, 4, 3, 11]] as const) p.life.push(motion('boil', x, G - y, w, w, hex(TAR[6]), { c2: hex(TAR[2]), s }))
      boulders(p, m, [[48, 14, 14], [66, 9, 8], [206, 12, 9], [364, 15, 15], [384, 8, 7]], ROCK)
      for (const [x, s] of [[28, 19], [402, 18]] as const) plant(p, m, x, G + 1, s, x)
      p.life.push(motion('smoke', 180, G - 108, 26, 40, '#5a505a', { c2: '#7a6c72', s: 2 }), motion('smoke', 258, G - 96, 22, 38, '#5a505a', { c2: '#7a6c72', s: 5 }), motion('bird', 20, 12, 380, 24, '#e8d8c8', { c2: '#2a2430', s: 7 }))
    }, light: (p, night) => {
      // La roca y la brea, encendidas por las llamas.
      for (const [x, y, h] of VENTS) {
        p.glow(x, G - y, h * 0.5, h * 0.3, HOT, night ? 0.42 : 0.24)
        ball(p, x, G - y + 1, 5, 2.4, ramp('#ff8a2a', 1, '#5a1a10', '#fff0a0'), { l: 0.4, end: { ink: 0, shadow: 0 } })
      }
      for (const [i, [x, y, h, w]] of VENTS.entries()) p.life.push(motion('flame', x, G - y + 2, w, h, '#ff9a2c', { c2: '#e0421c', s: i * 2 + 1, z: 1 }))
      p.life.push(
        motion('glow', 178, G - 70, night ? 230 : 130, night ? 160 : 110, '#ff8a2a', { s: 12 }), motion('glow', 258, G - 60, night ? 200 : 110, night ? 140 : 100, '#ff7a22', { s: 17 }), motion('glow', 116, G - 40, night ? 150 : 90, night ? 110 : 70, '#ff8a2a', { s: 21 }),
        motion('ember', 100, G - 50, 210, 70, '#ffb04a', { c2: '#fff0a0', s: 6 }), motion('ember', 150, G - 30, 130, 90, '#ff8a3a', { c2: '#ffe08a', s: 3, z: 2 }),
      )
    } },
  ]
}

// ---------------------------------------------------------------- Cascada de Fuego

const MOLTEN = ramp('#ff7a1e', 1, '#7a1408', '#fff7b8')
const BASALT = ramp('#4a4350', 1, '#120e1e', '#c8b0b0')

/** Costra que flota en el lago de lava: placas negras con las juntas al rojo. */
function crust(p: Stage, cx: number, y0: number, half: number): void {
  p.begin()
  p.area(cx - half, y0, cx + half, G + 2, (x, y) => {
    const v = (y - y0) / (G + 2 - y0)
    const d = Math.abs(x - cx) / (half * (0.82 + 0.18 * v) + (p.noise(x, y, 8, 3) - 0.5) * 9)
    if (d > 1 || y < y0 + Math.pow(d, 5) * 8) return null
    const f = { tilt: 0, crack: false }
    p.facet(x, y * 2.6, 17, 5, f)
    const near = Math.abs(x - cx) / half
    const hot = p.noise(x * 0.4, y * 1.4, 9, 7) + (1 - near) * 0.42
    if (f.crack) return tone(MOLTEN, 0.4 + (1 - near) * 0.5)
    return hot > 0.86 ? tone(MOLTEN, (hot - 0.8) * 1.6) : tone(BASALT, -0.35 + f.tilt * 0.3 + (y - y0 < 2 ? 0.3 : 0))
  })
  p.end({ ink: 0.3, shadow: 0 })
}

function lavafall(m: Mats): readonly Part[] {
  return [
    { x: 0, paint: (p) => {
      tall(p, m, 14, G, 92, 4)
      tall(p, m, 408, G, 84, 9)
      cliff(p, m, 8, 84, 322, 412, 150, 9, BASALT, { facet: 13, gully: 0.5, to: 206 })
    } },
    { x: 0, paint: (p) => cliff(p, m, 8, 84, 322, 412, 150, 9, BASALT, { facet: 13, gully: 0.5, from: 206 }) },
    { x: 0, paint: (p) => {
      // Órganos de basalto a los lados: por ahí se enfrió la colada anterior.
      basalt(p, 92, G + 1, 58, 104, BASALT, 5)
      basalt(p, 48, G + 1, 40, 62, BASALT, 9)
      basalt(p, 330, G + 1, 60, 96, BASALT, 13)
      basalt(p, 374, G + 1, 40, 54, BASALT, 17)
      basalt(p, 132, G + 1, 30, 44, BASALT, 21)
      basalt(p, 292, G + 1, 28, 38, BASALT, 25)
      p.life.push(motion('smoke', 150, G - 40, 30, 70, '#8a7a84', { c2: '#6a5c68', s: 3 }), motion('smoke', 272, G - 44, 34, 66, '#8a7a84', { c2: '#6a5c68', s: 6 }))
    } },
    { x: 0, paint: (p) => {
      boulders(p, m, [[34, 17, 16], [394, 18, 17]], BASALT, 7)
      for (const [x, s] of [[14, 15], [412, 16]] as const) plant(p, m, x, G + 1, s, x)
    }, light: (p, night) => {
      // El resplandor sube por toda la pared.
      p.glow(212, G - 34, 160, 104, HOT, night ? 0.5 : 0.34)
      p.glow(212, G - 6, 190, 40, rgb('#ffb04a'), night ? 0.4 : 0.28)
      for (const [x, y, w] of [[168, 34, 11], [262, 18, 14]] as const) {
        // Sale de una grieta: la boca al rojo bajo su visera de roca.
        ball(p, x, y + 3, w, 7, MOLTEN, { l: -0.5, end: { ink: 0.75, shadow: 0.2 } })
      }
      curtain(p, 168, 34, G - 12, 9, 14, MOLTEN, 5, 17)
      curtain(p, 262, 18, G - 12, 11, 18, MOLTEN, 8, 19)
      for (const [x, y, w] of [[168, 34, 13], [262, 18, 16]] as const) rock(p, x, y + 1, w, 9, BASALT, x, { facet: 5 })
      curtain(p, 212, 0, G - 10, 32, 50, MOLTEN, 3, 23)
      crust(p, 212, G - 14, 150)
      // Peñascos que parten la colada.
      boulders(p, m, [[196, 9, 34], [232, 7, 22]], BASALT, 5)
      p.life.push(
        motion('glow', 212, G - 40, 250, 190, '#ff7a22', { s: 13 }), motion('glow', 212, G - 8, 340, 60, '#ff9a3a', { s: 3 }), motion('glow', 266, G - 40, 90, 130, '#ff7a22', { s: 16 }),
        motion('ember', 110, G - 6, 210, 92, '#ff9a3a', { c2: '#ffe68a', s: 4 }), motion('ember', 150, G - 10, 130, 108, '#ffb04a', { c2: '#fff0b0', s: 9, z: 2 }),
        motion('flow', 100, G - 6, 5, 200, '#ffe68a', { c2: '#ffb04a', s: 3, path: [212, G - 9, 170, G - 6, 116, G - 5, 74, G - 2] }), motion('flow', 212, G - 6, 5, 200, '#ffe68a', { c2: '#ffb04a', s: 6, path: [212, G - 9, 260, G - 7, 312, G - 5, 352, G - 2] }),
        motion('boil', 150, G - 5, 5, 5, '#fff0b0', { c2: '#ff9a3a', s: 2 }), motion('boil', 286, G - 5, 6, 6, '#fff0b0', { c2: '#ff9a3a', s: 7 }), motion('boil', 246, G - 3, 4, 4, '#fff0b0', { c2: '#ff9a3a', s: 12 }),
      )
    } },
  ]
}

// ---------------------------------------------------------------- Géiser Arcoíris

/** Minerales y algas de cada temperatura: del rojo del hierro al verde del agua templada. */
const TINTS: readonly Ramp[] = [ramp('#8a3322'), ramp('#c24a28'), ramp('#e07a30'), ramp('#eeb044'), ramp('#c8c450'), ramp('#6fae5a'), ramp('#3f9a86')]

/** Cono de travertino que ha ido levantando el propio géiser, con regueros de colores. */
function cone(p: Stage, cx: number, half: number, h: number, seed: number): void {
  p.begin()
  p.area(cx - half, G - h - 6, cx + half + 1, G + 2, (x, y) => {
    const up = (G + 1 - y) / h
    if (up < 0 || up > 1.03) return null
    const hw = (half * Math.pow(1 - up * 0.86, 1.55) + 3) * (0.92 + (p.noise(x < cx ? 9 : 90, y, 8, seed) - 0.5) * 0.32)
    const u = (x - cx) / hw
    if (Math.abs(u) > 1) return null
    // Gradas: el agua rebosa y deja un labio en cada una.
    const step = (up * 9 + p.noise(x, 0, 12, seed) * 1.6) % 1
    const rill = p.noise(Math.asin(clamp(u, -1, 1)) * half * 0.6 + 80, y * 0.06, 4.5, seed + 2)
    const c = TINTS[clamp(Math.floor((1 - up) * 3.4 + rill * 5.2 - 0.6), 0, 6)] ?? TINTS[2]
    return c ? tone(c, 0.2 - u * 0.55 + (step > 0.84 ? 0.5 : step < 0.14 ? -0.45 : 0) + (rill - 0.5) * 0.7) : null
  })
  p.end({ ink: 0.55, shadow: 0.25 })
  // La boca, abierta y húmeda.
  ball(p, cx, G - h - 1, 5.5, 2.6, ramp('#5a2420', 0.9, '#1a0a14'), { l: -0.6 })
}

const BASINS = [[74, 13, 56], [348, 13, 58], [212, 9, 96]] as const

function geyser(m: Mats): readonly Part[] {
  const hot = ramp('#46c0c4', 1, '#125a78', '#f4ffff')
  return [
    { x: 0, paint: (p) => {
      tall(p, m, 16, G, 98, 6)
      tall(p, m, 404, G, 90, 11)
      mass(p, 20, 404, (x) => Math.round(G + 1 - 17 * lift(x, 20, 96, 330, 404) + (p.noise(x, 0, 8, 3) - 0.5) * 3), G + 1, TINTS[2] ?? m.rock, { relief: 6, seed: 4, strata: TINTS, band: 3, end: { ink: 0.5, shadow: 0.2 } })
      cone(p, 146, 66, 48, 5)
      cone(p, 286, 70, 54, 9)
    } },
    { x: 0, paint: (p) => {
      cone(p, 212, 92, 74, 2)
      for (const [i, [x, y, w]] of BASINS.entries()) {
        p.begin()
        p.area(x - w, G - y - 5, x + w + 1, G + 2, (px, py) => {
          const d = Math.hypot((px - x) / w, (py - G + y - 4) / 8)
          return d > 1 ? null : d > 0.86 ? tone(TINTS[3 - (i % 2)] ?? m.rock, 0.75) : d > 0.72 ? tone(TINTS[4] ?? m.rock, 0.4) : tone(hot, 0.1 + (p.noise(px * 0.4, py * 2.6, 6, i) - 0.5) * 1.2)
        })
        p.end({ ink: 0.4, shadow: 0 })
        p.life.push(motion('glint', x - w * 0.6, G - y, w * 1.2, 8, '#ffffff', { s: i + 2 }), motion('mist', x - w * 0.7, G - y - 12, w * 1.4, 10, '#ffffff', { s: i + 4 }))
      }
      p.life.push(
        // Los dos conos pequeños no paran; el grande avisa y revienta.
        motion('jet', 146, G - 49, -16, 17, '#f4ffff', { c2: '#b8ecf4', s: 5 }), motion('jet', 146, G - 49, 12, 21, '#f4ffff', { c2: '#b8ecf4', s: 8 }),
        motion('jet', 286, G - 55, 18, 18, '#f4ffff', { c2: '#b8ecf4', s: 3 }), motion('jet', 286, G - 55, -11, 23, '#f4ffff', { c2: '#b8ecf4', s: 11 }),
        motion('smoke', 146, G - 56, 24, 48, '#ffffff', { c2: '#e8f4f6', s: 1 }), motion('smoke', 286, G - 62, 26, 50, '#ffffff', { c2: '#e8f4f6', s: 4 }), motion('smoke', 212, G - 80, 30, 44, '#ffffff', { c2: '#e8f4f6', s: 7 }),
        motion('geyser', 212, G - 75, 24, 66, '#ffffff', { c2: '#bfe6f0', s: 0 }),
        motion('pour', 206, G - 70, 11, 58, '#f4ffff', { c2: '#58b0b8', s: 6, path: [34] }),
        motion('boil', 78, G - 9, 4, 4, '#ffffff', { c2: hex(hot[4]), s: 2 }), motion('boil', 340, G - 9, 5, 5, '#ffffff', { c2: hex(hot[4]), s: 6 }),
        motion('dragonfly', 60, 40, 110, 40, '#e0603a', { c2: '#fff4e0', s: 6, z: 2 }),
      )
      boulders(p, m, [[30, 14, 13], [394, 15, 14]])
      for (const [x, s] of [[14, 17], [410, 18]] as const) plant(p, m, x, G + 1, s, x)
    }, light: (p, night) => {
      if (!night) p.life.push(motion('rainbow', 256, G - 40, 62, 10, '#ffffff', { s: 3 }))
      if (night) for (const [i, [x, y, w]] of BASINS.entries()) p.life.push(motion('glow', x, G - y, w * 1.9, 34, '#48d8e8', { s: i + 2 }))
    } },
  ]
}

export const FIRES = { flames, lavafall, geyser } as const
