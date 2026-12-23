import { GAME_HEIGHT } from '../../../game/config'
import { AMBER, dome, GLASS, lamp, OAK, pane, PINE, poly, post, roof, STEEL, wall, WHITE } from '../../art/build'
import { fernBush, treeFern } from '../../art/flora'
import { waterfall } from '../../art/geo'
import { clump, mass, rock, water } from '../../art/nature'
import { ramp, rgb, tone, type Painter, type Ramp } from '../../art/Painter'
import { motion } from '../../Motion'
import { hash } from '../../sprites/dino/Raster'
import { SKY, W, wave, windy, type Env, type Recipe } from '../biomeKit'
import { BEAM_Y } from './park'
import { BARK, BARK_RED, FERN, LEAF, LEAF_WARM, MOSS } from './valley'

/**
 * Archipiélago del Safari: mar abierto hasta el horizonte, con el volcán y las mesas de las islas lejanas,
 * farallones cubiertos de selva, islotes con palmeras, veleros y el viaducto del monorraíl sobre el agua.
 */
const HORIZON = 90
const LIME = ramp('#a9a894', 1, '#3a4468', '#fff8e0')
const JUNGLE = ramp('#5f9a4c', 0.95)
const JUNGLE_D = ramp('#4a8448', 0.95)
const ASH = ramp('#7f7a88', 0.95, '#2f3558', '#ffe9d8')
const SAND = ramp('#e6d29c', 0.85, '#8a6f78', '#fffbe6')
const SEA = ramp('#3fa6cf', 0.9, '#14508e', '#f4ffff')
const SEA_NEAR = ramp('#2b8fc0', 0.95, '#0d3a78', '#f0ffff')
const FALL = ramp('#cdeef6', 0.8, '#4f98c8', '#ffffff')
const BEAM = ramp('#c3ccd6', 0.9, '#46587c', '#ffffff')
const SAIL = ramp('#f6efe0', 0.7, '#8a86b0', '#ffffff')
const FOAM = rgb('#f6feff')
const PYLONS = [38, 98, 158, 218, 278, 338, 398, 458] as const

/** Isla del horizonte: joroba de selva o cono, con el pie en el agua. */
function hump(x: number, cx: number, rx: number, h: number, sharp = 1): number {
  const d = Math.abs(((x - cx + W * 1.5) % W) - W / 2) / rx
  return d >= 1 ? 999 : HORIZON + 1 - h * Math.pow(1 - Math.pow(d, 1.6), sharp)
}

/** Farallón kárstico: paredes de caliza y selva en lo alto y colgando de las repisas. */
function stack(p: Painter, cx: number, base: number, w: number, h: number, seed: number, green: Ramp): void {
  const half = (y: number): number => {
    const t = (base - y) / h
    return (w / 2) * (1 - Math.pow(Math.max(0, t), 3.4) * 0.75) * (0.86 + p.noise(7, y, 9, seed) * 0.34) - (t < 0.07 ? 2.4 : 0)
  }
  p.begin()
  p.area(cx - w * 0.7, base - h, cx + w * 0.7, base, (x, y) => {
    const hw = half(y) + (p.noise(x, y, 5, seed + 3) - 0.5) * 2
    const u = (x - cx) / Math.max(1, hw)
    if (Math.abs(u) > 1) return null
    const col = p.noise(x, y * 0.18, 5, seed + 5)
    const t = (base - y) / h
    if (t > 0.74 + (p.noise(x, 0, 6, seed + 9) - 0.5) * 0.3 || p.fbm(x, y, 9, seed + 7) > 0.63) return tone(green, -u * 0.5 + (p.noise(x, y, 3, seed) - 0.5) * 1.3)
    return tone(LIME, -u * 0.85 + (col - 0.5) * 1.5 - (t < 0.08 ? 0.7 : 0))
  })
  p.end({ ink: 0.4, shadow: 0.1 })
  for (let i = 0; i < Math.round(w / 6); i++) clump(p, cx + (hash(i, seed) - 0.5) * w * 0.62, base - h * (0.93 + hash(i, seed, 3) * 0.1), 4 + hash(i, seed, 5) * 3, 3, green, seed + i, { leaf: 2, ragged: 0.8, end: { ink: 0.35, shadow: 0 } })
}

/** Rompiente: línea de espuma al pie de lo que sale del agua. */
function surf(p: Painter, x0: number, x1: number, y: number, s: number): void {
  for (let x = x0; x < x1; x++) if (p.noise(x, y, 4, s) > 0.36) p.put(x, y, FOAM, 0.75)
  p.life.push(motion('foam', x0, y, x1 - x0, 1.6, '#f6feff', { s }))
}

function islet(p: Painter, x0: number, x1: number, y: number, h: number, seed: number): void {
  const m = (x0 + x1) / 2
  const top = (x: number): number => {
    const u = Math.abs(x - m) / ((x1 - x0) / 2)
    return y - h * Math.pow(Math.max(0, 1 - Math.pow(u, 2.2)), 0.7) + (p.noise(x, 0, 7, seed) - 0.5) * 2
  }
  mass(p, x0, x1, top, y + 2, SAND, { relief: 6, seed, end: { ink: 0.35, shadow: 0 } })
  mass(p, x0 + 7, x1 - 7, (x) => top(x) - 1.4, y - 1, LEAF, { relief: 7, seed: seed + 2 })
}

function sailboat(p: Painter, x: number, y: number, s: number, r: Ramp): void {
  p.begin()
  p.area(x - 9 * s, y - 3 * s, x + 10 * s, y + 1, (px, py) => {
    const v = (py - y + 3 * s) / (3 * s)
    return px < x - 9 * s + v * 3 * s || px > x + 9 * s - v * 5 * s ? null : tone(v < 0.35 ? r : WHITE, 0.4 - v * 0.6)
  })
  p.end({ ink: 0.5, shadow: 0 })
  p.line(x, y - 21 * s, x, y - 3 * s, 1, tone(OAK, -0.2))
  poly(p, [[x + 1, y - 20 * s], [x + 9 * s, y - 5 * s], [x + 1, y - 5 * s]], SAIL, { end: { ink: 0.4, shadow: 0 }, l: 0.25 })
  poly(p, [[x - 1, y - 18 * s], [x - 1, y - 5 * s], [x - 7 * s, y - 5 * s]], r, { end: { ink: 0.4, shadow: 0 }, l: 0.35 })
}

/** Bungaló sobre pilotes en la orilla del islote. */
function bungalow(p: Painter, x: number, y: number, e: Env): void {
  for (const d of [-10, -3, 4, 10]) post(p, x + d, y - 6, y + 4, 1, OAK, { kind: 'wood', end: { ink: 0.45, shadow: 0 } })
  wall(p, x - 12, y - 17, x + 13, y - 5, 'plank', PINE, { size: 4, seed: x })
  pane(p, x - 9, y - 14, 6, 5, { lit: e.lit, frame: WHITE, cols: 2 })
  pane(p, x + 4, y - 14, 6, 5, { lit: e.lit, frame: WHITE, cols: 2 })
  roof(p, x - 16, x + 17, y - 26, y - 16, 7, 'thatch', ramp('#c8a058', 1, '#4e3030', '#fff0c0'), { seed: x })
}

function viaduct(p: Painter): void {
  for (const x of PYLONS) {
    post(p, x, BEAM_Y + 4, HORIZON + 14, 3, BEAM, { end: { ink: 0.5, shadow: 0.15 } })
    p.begin()
    for (let k = 0; k < 4; k++) p.rect(x - 1 - (3 - k), BEAM_Y + 3 + k, 3 + (3 - k) * 2, 1, tone(BEAM, 0.35 - k * 0.3))
    p.rect(x - 3, HORIZON + 11, 7, 3, tone(BEAM, -0.4))
    p.end({ ink: 0.5, shadow: 0 })
    p.rect(x - 4, HORIZON + 14, 9, 1, FOAM, 0.7)
  }
  p.begin()
  for (let x = 0; x < W; x++) {
    const j = x % 30 === 0
    p.put(x, BEAM_Y, tone(BEAM, 0.95))
    p.put(x, BEAM_Y + 1, tone(BEAM, j ? -0.5 : 0.25))
    p.put(x, BEAM_Y + 2, tone(BEAM, j ? -0.8 : -0.2))
    p.put(x, BEAM_Y + 3, tone(BEAM, -0.75))
  }
  p.end({ ink: 0.55, shadow: 0.2 })
}

export const ARCHIPELAGO: Recipe = {
  seed: 91,
  sky: SKY,
  stars: 70,
  far: [
    {
      haze: 0.62,
      paint(p) {
        // El volcán de la Caldera y las islas grandes, casi del color del aire.
        mass(p, 0, W, (x) => Math.min(hump(x, 196, 96, 40, 1.9), hump(x, 246, 60, 17), hump(x, 132, 62, 15)), HORIZON + 2, ASH, { facet: 10, moss: JUNGLE, relief: 20, gully: 0.7, seed: 4 })
        for (let x = 189; x < 204; x++) p.put(x, 50 + Math.abs(x - 196) * 0.24, tone(ASH, -0.9))
        mass(p, 0, W, (x) => Math.min(hump(x, 330, 118, 18, 0.55), hump(x, 372, 54, 27, 0.5), hump(x, 462, 44, 12)), HORIZON + 2, LIME, { facet: 9, moss: JUNGLE, cap: JUNGLE, capTo: 9, relief: 16, gully: 0.6, seed: 9 })
        p.life.push(motion('smoke', 197, 50, 13, 34, '#e6e0e4', { c2: '#c4bccc', s: 3 }))
      },
      glow(p, e) {
        if (e.lit) p.glow(196, 50, 15, 9, rgb('#ff8a4a'), 0.6, true)
      },
    },
    {
      haze: 0.36,
      paint(p) {
        water(p, 0, W, HORIZON, 122, SEA, 3, { glint: FOAM, calm: 0.55 })
        for (let x = 0; x < W; x++) p.put(x, HORIZON, FOAM, 0.35)
        for (const [x, y, w, h] of [[24, 96, 21, 38], [41, 97, 15, 25], [432, 97, 25, 45], [409, 98, 14, 22], [252, 95, 17, 27]] as const) {
          stack(p, x, y, w, h, x, x % 2 ? JUNGLE : JUNGLE_D)
          surf(p, x - w / 2 - 3, x + w / 2 + 3, y, x)
        }
        for (const s of [1, 5, 9]) p.life.push(motion('glint', 0, HORIZON + 3, W, 12, '#ffffff', { s }))
      },
    },
    { haze: 0.3, move: { k: 'drift', amp: 1.5 }, paint: (p) => sailboat(p, 210, HORIZON + 8, 0.7, AMBER) },
    {
      haze: 0.2,
      paint(p, e) {
        // Isla de la cascada, con la cúpula de una estación.
        const top = (x: number): number => HORIZON + 14 - 26 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x - 322) / 50, 2.6)), 0.5) - p.noise(x, 0, 9, 7) * 6
        mass(p, 272, 372, top, HORIZON + 14, LIME, { facet: 9, moss: JUNGLE, cap: JUNGLE, capTo: 8, relief: 14, gully: 0.8, seed: 21, end: { ink: 0.35, shadow: 0 } })
        waterfall(p, 304, Math.round(top(304)) + 5, HORIZON + 12, 6, FALL, 5)
        dome(p, 336, top(336) + 3, 15, 13, GLASS, { ribs: 6, rings: 2, lit: e.lit })
        for (const [x, r] of [[284, 7], [318, 7], [355, 9], [364, 6], [292, 6]] as const) clump(p, x, top(x) + 1, r, 5, x % 2 ? JUNGLE : LEAF_WARM, x, { leaf: 3, ragged: 0.8 })
        surf(p, 268, 376, HORIZON + 14, 8)
        if (e.level >= 5) viaduct(p)
      },
      glow(p, e) {
        if (!e.lit) return
        p.glow(336, HORIZON - 14, 24, 17, rgb('#ffe08a'), 0.42, true)
        if (e.level >= 5) for (const x of PYLONS) p.put(x, BEAM_Y + 6, rgb('#bfe6ff'))
      },
    },
  ],
  mid: [
    {
      haze: 0.07,
      paint(p, e) {
        water(p, 0, W, 104, GAME_HEIGHT, SEA_NEAR, 11, { glint: FOAM, calm: 0.8 })
        // Orilla lejana del agua cercana: se funde con la de atrás por rayitas.
        for (let x = 0; x < W; x++) if (p.noise(x, 0, 9, 5) > 0.45) p.put(x, 103, tone(SEA, 0.5))
        for (const s of [2, 6]) p.life.push(motion('glint', 0, 107, W, 24, '#f4ffff', { s }))
        islet(p, 26, 142, 113, 9, 3)
        islet(p, 300, 372, 111, 6, 8)
        bungalow(p, 48, 110, e)
        rock(p, 131, 114, 9, 11, LIME, 6, { cap: MOSS, facet: 5 })
        rock(p, 367, 112, 8, 8, LIME, 9, { cap: MOSS, facet: 5 })
        for (const [x, y, r, h] of [[208, 113, 11, 21], [222, 114, 7, 11], [441, 112, 9, 14]] as const) {
          rock(p, x, y, r, h, LIME, x, { cap: MOSS, facet: 6, sharp: 3 })
          surf(p, x - r - 2, x + r + 3, y, x)
        }
        surf(p, 24, 145, 114, 3)
        surf(p, 297, 375, 112, 7)
        // Baliza del canal.
        lamp(p, 262, 113, 22, STEEL, { lit: e.lit })
        p.begin()
        p.area(256, 107, 269, 114, (x, y) => (Math.abs(x - 262) > 3 + (y - 107) * 0.5 ? null : tone(ramp('#d8483c', 0.9), 0.4 - (x - 262) * 0.1)))
        p.end({ ink: 0.5, shadow: 0 })
        p.life.push(motion('beacon', 262, 90, 14, 12, '#ff6a4a', { s: 2 }))
      },
      glow(p, e) {
        if (!e.lit) return
        p.glow(48, 99, 26, 15, rgb('#ffd98a'), 0.5, true)
        for (const x of [42, 55]) p.rect(x - 1, 97, 4, 3, rgb('#fff0b0'))
      },
    },
    {
      haze: 0.07,
      move: windy(2.4),
      paint(p) {
        treeFern(p, 84, 107, 39, FERN, BARK_RED, 5)
        treeFern(p, 103, 107, 50, LEAF, BARK, 9)
        treeFern(p, 121, 110, 31, FERN, BARK_RED, 12)
        treeFern(p, 330, 107, 42, FERN, BARK, 15)
        treeFern(p, 349, 108, 28, LEAF, BARK_RED, 18)
        for (const [x, y, s] of [[70, 106, 9], [94, 106, 10], [114, 108, 8], [318, 108, 9], [340, 107, 8]] as const) fernBush(p, x, y, s, x % 4 ? LEAF : FERN, x)
      },
    },
    { haze: 0.05, move: { k: 'drift', amp: 3.2 }, paint: (p) => sailboat(p, 176, 121, 1.15, ramp('#d8483c', 0.9)) },
  ],
  ground: [
    {
      haze: 0,
      paint(p) {
        water(p, 0, W, 124, GAME_HEIGHT, SEA_NEAR, 23, { glint: FOAM })
        for (let x = 0; x < W; x++) {
          const y = 123 + wave(x, [1.2, 7, 0], [0.8, 17, 2])
          if (p.noise(x, 2, 8, 31) > 0.34) p.put(x, y, FOAM, 0.6)
        }
        for (const s of [3, 8]) p.life.push(motion('glint', 0, 126, W, 12, '#f4ffff', { s }), motion('foam', 0, 124 + s, W, 2, '#f6feff', { s }))
      },
    },
  ],
  near: [],
}
