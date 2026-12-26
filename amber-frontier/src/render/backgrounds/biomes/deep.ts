import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { boneFall, glassSponge, tubeWorms } from '../../art/floraDeep'
import { anemone, fanCoral } from '../../art/flora'
import { seaLily, seaPen, whips } from '../../art/floraReef'
import { ground, mass, rock, spread } from '../../art/nature'
import { bayer, ramp, rgb, type Painter, type Ramp } from '../../art/Painter'
import { hash } from '../../sprites/dino/Raster'
import { motion } from '../../Motion'
import { breath, MID_BASE, tide, W, wave, type Env, type Recipe } from '../biomeKit'
import { deepCritters } from '../critters'

export const SLATE = ramp('#5f7296', 1, '#131b46', '#d8ecff')
export const SILT = ramp('#98a4bc', 0.9, '#2f3f74', '#f0f6ff')
export const GLASS = ramp('#bfe6f4', 1, '#2f5a9a', '#ffffff')
/** El vidrio sale azulado, nacarado o color miel. */
export const GLASSES = [GLASS, ramp('#e0cff0', 1, '#4a3a8a', '#ffffff'), GLASS, ramp('#f2dca4', 1, '#5a4468', '#ffffff')] as const
export const BONE = ramp('#d4d6cc', 1, '#38446e', '#ffffff')
export const STALK = ramp('#d8dce4', 0.9, '#4a5688', '#ffffff')
export const ROSE = ramp('#f07aa8', 1, '#4a1a5c', '#ffe6f0')
export const AMBER = ramp('#f2ac4c', 1, '#6a2a3c', '#fff4c8')
export const VIOLET = ramp('#a47af0', 1, '#2a1a68', '#f6e8ff')
export const CYAN = ramp('#4ad0e4', 1, '#10407a', '#eaffff')
export const PLUME = ramp('#e24a40', 1, '#4a1238', '#ffd0a8')
export const FILM = ramp('#4f8296', 1, '#122c54', '#c8f4f0')
/** Costra anaranjada de las filtraciones. */
export const CRUST = ramp('#c08a4a', 1, '#3c2040', '#ffe8a8')

/** Lo que respira luz en lo hondo: encendido siempre, más fuerte de noche. */
export function ember(p: Painter, e: Env, x: number, y: number, w: number, c: string, s: number, k = 1): void {
  p.glow(x, y, w, w * 0.8, rgb(c), (e.night ? 0.42 : 0.28) * k)
  if (e.night) p.life.push(motion('glow', x, y, w * 2.2, w * 1.9, c, { s: s % 7 }))
}

const bed = (x: number): number => 121 + wave(x, [1.4, 3, 0], [0.6, 7, 1])
/** Fondo de limo: pálido, con las rayas que deja la corriente y los rastros de quien pasó. */
export function deepSoil(p: Painter): void {
  ground(p, bed, GAME_HEIGHT, SILT, { stones: ramp('#7a88a8', 0.9, '#1c2858'), stoneAmount: 0.05, seed: 23 })
  for (let x = 0; x < W; x++) for (let y = Math.round(bed(x)); y < GAME_HEIGHT; y++) {
    const v = Math.sin((y - bed(x)) * 1.05 + wave(x, [2.6, 4, 0], [1.2, 11, 1]))
    if (v > 0.8) p.put(x, y, SILT[5])
    else if (v < -0.86) p.put(x, y, SILT[2])
  }
  for (const [x0, y0, s] of [[40, 128, 1], [250, 131, 2], [400, 127, 3]] as const) for (let k = 0; k < 74; k++) if (k % 3) p.put(x0 + k, y0 + Math.sin(k * 0.16 + s) * 2.4, SILT[1], 0.7)
}

/** La poca luz que baja: haces anchos que se apagan antes de llegar al fondo. */
function shafts(p: Painter, e: Env): void {
  const c = rgb(e.phase === 'dusk' ? '#e8b8e8' : e.night ? '#6a8ae8' : '#a8dcff')
  const a = e.night ? 0.07 : 0.15
  for (let i = 0; i < 5; i++) {
    const x0 = 24 + i * 96 + hash(i, 3) * 30
    const w = 16 + hash(i, 5) * 18
    for (let y = 24; y < 100; y++) {
      const t = (y - 24) / 76
      const cx = x0 + t * 22
      const hw = (w * (1 + t * 0.8)) / 2
      for (let x = Math.round(cx - hw); x <= cx + hw; x++) p.put(x, y, c, a * (1 - t) * (1 - Math.abs(x - cx) / hw > 0.3 + bayer(x, y) * 0.4 ? 1 : 0.45))
    }
  }
}

/** Campo de lirios de mar: los mismos colores que la isla, a lo lejos. */
function field(p: Painter, top: (x: number) => number, n: number, h: number, ramps: readonly Ramp[], r: Env['r']): void {
  for (const x of spread(W, n, r)) {
    const c = ramps[Math.floor(r() * ramps.length)]
    if (c) seaLily(p, x, top(x) + 3, h * (0.75 + r() * 0.5), c, STALK, Math.round(x))
  }
}
export const ridge = (x: number): number => 98 + wave(x, [6, 3, 2], [3, 8, 0])

export const DEEP: Recipe = {
  seed: 397,
  sky: {
    dawn: [[0, '#4a78bc'], [0.35, '#28508f'], [0.75, '#17356f'], [1, '#132c62']],
    day: [[0, '#2f7cc0'], [0.32, '#1c5299'], [0.72, '#123674'], [1, '#0f2c66']],
    dusk: [[0, '#6c50a8'], [0.35, '#3b3a86'], [0.75, '#1d2868'], [1, '#17225a']],
    night: [[0, '#16347a'], [0.4, '#0d1f54'], [1, '#0a1840']],
  },
  clouds: 'none',
  grade: 0.4,
  air: [
    { haze: 0, move: breath(6, 1), paint: shafts },
    {
      haze: 0,
      move: breath(4, 2.6),
      // Plancton que se enciende a media agua.
      paint(p, e) {
        for (let i = 0; i < 46; i++) {
          const x = hash(i, 1, 5) * W
          const y = 28 + hash(i, 2, 5) * 74
          const c = i % 5 === 0 ? rgb('#ffa8e0') : i % 3 === 0 ? rgb('#b0a0ff') : rgb('#86f0ff')
          p.put(x, y, c, (e.night ? 0.9 : 0.4) * (0.4 + hash(i, 3, 5) * 0.6))
          if (e.night && i % 4 === 0) p.glow(x, y, 5, 5, c, 0.2)
        }
      },
    },
  ],
  far: [
    {
      haze: 0.7,
      paint(p) {
        mass(p, 0, W, (x) => 78 + wave(x, [11, 2, 1], [6, 5, 0], [3, 11, 2]), GROUND_Y, SLATE, { facet: 14, relief: 24, seed: 4 })
        p.life.push(motion('fish', 20, 48, 260, 14, '#a8d4f0', { c2: '#ffffff', s: 5 }))
      },
    },
    { haze: 0.46, paint: (p) => mass(p, 0, W, ridge, GROUND_Y, SLATE, { facet: 11, moss: FILM, relief: 18, seed: 9 }) },
    { haze: 0.46, move: tide(1.2, 2), paint: (p, e) => field(p, ridge, 9, 20, [ROSE, AMBER, VIOLET], e.r) },
  ],
  mid: [
    {
      haze: 0.12,
      paint(p) {
        mass(p, 0, W, (x) => 115 + wave(x, [3, 3, 1], [1.5, 8, 0]), GAME_HEIGHT, SILT, { relief: 14, seed: 12 })
        rock(p, 96, MID_BASE + 4, 32, 42, SLATE, 6, { cap: FILM, facet: 10 })
        rock(p, 418, MID_BASE + 4, 28, 54, SLATE, 15, { cap: FILM, facet: 10, sharp: 0.8 })
        boneFall(p, 262, MID_BASE + 4, 128, BONE, 3)
        glassSponge(p, 158, MID_BASE + 3, 20, 34, GLASS, 4)
        glassSponge(p, 178, MID_BASE + 3, 12, 20, GLASS, 9)
        glassSponge(p, 372, MID_BASE + 3, 17, 28, GLASS, 12)
        tubeWorms(p, 454, MID_BASE + 3, 22, STALK, PLUME, 5)
      },
      glow(p, e) {
        for (const [x, y, c] of [[158, 100, '#6ad8ff'], [372, 102, '#6ad8ff'], [454, 98, '#ff9a6a']] as const) ember(p, e, x, y, 18, c, x)
      },
    },
    {
      haze: 0.12,
      move: tide(2.4, 1.6),
      paint(p) {
        seaLily(p, 40, MID_BASE + 3, 56, ROSE, STALK, 7)
        seaLily(p, 62, MID_BASE + 3, 42, AMBER, STALK, 11)
        seaLily(p, 338, MID_BASE + 3, 50, VIOLET, STALK, 13)
        fanCoral(p, 118, 90, 15, ROSE, 7)
        whips(p, 400, 88, 26, CYAN, STALK, 17)
        seaPen(p, 214, MID_BASE + 3, 26, AMBER, STALK, 5)
        for (const x of [14, 300, 470]) anemone(p, x, MID_BASE + 3, 9, x % 4 ? CYAN : ROSE, STALK, x)
      },
    },
  ],
  critters: deepCritters,
  ground: [{ haze: 0, paint: deepSoil }],
  near: [
    {
      haze: 0,
      move: tide(2, 0.4),
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) {
          seaPen(p, x, GAME_HEIGHT + 2, 20, x % 2 > 1 ? ROSE : AMBER, STALK, Math.round(x))
          anemone(p, x + 30, GAME_HEIGHT + 2, 8, CYAN, STALK, Math.round(x))
        }
      },
    },
  ],
}
