import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { fernBush, horsetail, scaleTree, snag, treeFern } from '../../art/flora'
import { column, crystals } from '../../art/geo'
import { mass, rock } from '../../art/nature'
import { ramp, rgb, type Painter } from '../../art/Painter'
import { MID_BASE, W, wave, windy, type Env } from '../../backgrounds/biomeKit'
import { BARK, FERN, geyser, LEAF, MINERAL, permianSoil, pool, RED, STEM } from '../../backgrounds/biomes/permian'
import { permianCritters } from '../../backgrounds/critters'
import { motion } from '../../Motion'
import type { Layer } from '../scapeKit'
import { log, oneOf, patch, peak, pebbles, plant, prints, tufts, vary } from '../shapes'

const SOFT = { ink: 0.2, shadow: 0.1 } as const
const HILL = { ink: 0.4, shadow: 0.2 } as const
const AMETHYST = ramp('#c98af0', 1, '#3a1466', '#fff0ff')
const ROSE = ramp('#f09ab8', 1, '#6a1f56', '#fff0f4')
const TEAL = ramp('#6fd0c0', 1, '#1a4a5c', '#f0fff8')
const STRAW = ramp('#a89a48')

/** Penacho de azufre de un géiser; de noche fosforece y suelta chispas. */
function vent(p: Painter, x: number, top: number, k: number, s: number, e: Env): void {
  p.glow(x, top, 13 * k, 9 * k, rgb('#ff9ad8'), e.night ? 0.75 : 0.3, e.night)
  p.rect(x - 2, top + 1, 5, 1, rgb(e.night ? '#ffd8f4' : '#7a3a4c'))
  for (const d of [0, 5]) p.life.push(motion('smoke', x + d - 2, top - 1, (15 + d) * k, (46 + d) * k, e.night ? '#c084fc' : '#e6d0ee', { c2: e.night ? '#6fb8e8' : '#c8a8d4', s: (s % 9) + d }))
  if (e.night) p.life.push(motion('ember', x - 14 * k, top, 28 * k, 46 * k, '#f0abfc', { c2: '#a5f3fc', s: s % 7 }), motion('glow', x, top - 8, 60 * k, 44 * k, '#d080ff', { s: s % 5 }))
}

/** Cuenca Pérmica. Zonas: licopodios gigantes, colas de caballo, géiseres, mesas rojas y amatistas. */
export const PERMIAN_SCAPE: readonly Layer[] = [
  {
    plane: 'far',
    haze: 0.46,
    base: [{ haze: 0.46, paint: (p) => mass(p, 0, W, (x) => 98 + wave(x, [4, 3, 0], [2, 7, 2]), GROUND_Y, RED[0], { strata: RED, band: 5, dip: 0, gully: 0.8, relief: 14, seed: 3 }) }],
    tiers: [
      {
        gap: [0.8, 0.95, 1, 0.62, 0.8],
        of: [
          plant(190, [1.4, 1.4, 1, 1, 1.4], (p, x, s) => peak(p, x, vary(s, 1, 160, 230), vary(s, 2, 28, 52), 113, RED[0], s, { strata: RED, band: 5, dip: 0, gully: 0.8, relief: 16, sharp: 0.9 }), { n: 5, box: 270 }),
          plant(90, [0.4, 0.3, 0.4, 3, 0.6], (p, x, s) => {
            const w = vary(s, 1, 40, 78)
            column(p, x, vary(s, 2, 48, 66), 112, w, w * 1.4, RED, { band: 5, seed: s, talus: 16, end: SOFT })
          }, { n: 4, box: 160 }),
          plant(80, [0, 0, 2, 0, 0], (p, x, s) => geyser(p, x, 113, vary(s, 1, 18, 26)), { n: 2, box: 130, glow: (p, x, s, e) => vent(p, x, 113 - vary(s, 1, 18, 26), 0.8, s, e) }),
          // Bosque de licopodios colosales en el horizonte.
          plant(170, [1, 1, 0, 0, 0], (p, x, s) => { for (const [dx, h] of [[-54, 44], [-28, 60], [4, 70], [34, 56], [58, 42]] as const) scaleTree(p, x + dx, 112, h, LEAF, BARK, s + dx) }, { few: 3, n: 1, box: 240, move: windy(0.8, 1.1) }),
          // Roca en equilibrio sobre su pedestal.
          plant(100, [0, 0, 0, 1, 1], (p, x, s) => {
            column(p, x, 66, 112, 14, 40, RED, { band: 5, seed: s, talus: 12, waist: 0.4, end: SOFT })
            rock(p, x + 1, 68, 27, 22, RED[1], s, { facet: 9, sharp: 0.7, end: SOFT })
          }, { few: 2, n: 1, box: 140 }),
        ],
      },
    ],
  },
  {
    plane: 'hills',
    haze: 0.2,
    base: [{
      haze: 0.2,
      paint: (p) => {
        mass(p, 0, W, (x) => 106 - Math.abs(wave(x, [4, 4, 1], [3, 9, 0])) + 4, GROUND_Y, RED[1], { strata: [RED[0], RED[3], RED[2], RED[1], RED[5]], band: 4, gully: 1, relief: 10, seed: 11, ridge: 0.3 })
        for (const x of [60, 250, 390]) p.life.push(motion('dust', x, 112, 80, 8, '#f4c49a', { s: x }))
      },
    }],
    tiers: [
      {
        gap: [1.7, 1.8, 1.2, 0.85, 1],
        of: [
          plant(64, [0.6, 0.5, 0.4, 4, 0.8], (p, x, s) => {
            const w = vary(s, 1, 22, 44)
            column(p, x, vary(s, 2, 70, 88), 118, w, w * 1.4, RED, { band: 5, seed: s, talus: 13, end: HILL })
          }, { n: 5, box: 110 }),
          plant(130, [1, 1, 0.8, 1, 1], (p, x, s) => peak(p, x, vary(s, 1, 100, 150), vary(s, 2, 10, 22), 117, RED[1], s, { strata: [RED[0], RED[3], RED[2], RED[1], RED[5]], band: 4, gully: 1, relief: 10, sharp: 0.7 }), { n: 4, box: 190 }),
          plant(50, [0.05, 0.1, 4, 0.1, 0.1], (p, x, s) => geyser(p, x, 115, vary(s, 1, 12, 19)), { n: 3, box: 90, glow: (p, x, s, e) => vent(p, x, 115 - vary(s, 1, 12, 19), 0.6, s, e) }),
          plant(40, [0, 0, 0, 0.1, 3.4], (p, x, s) => crystals(p, x, 116, vary(s, 1, 14, 24), oneOf(s, 2, [AMETHYST, ROSE]), s, 5), { n: 4, box: 80, glow: (p, x, s, e) => (e.lit ? p.glow(x, 106, 20, 16, rgb(s % 2 ? '#d89aff' : '#ff9ac8'), 0.3) : undefined) }),
        ],
      },
      {
        gap: [0.6, 0.55, 2.4, 2.6, 2],
        of: [
          plant(30, [5, 0.8, 1, 1, 1], (p, x, s) => scaleTree(p, x, 116, vary(s, 1, 30, 48), oneOf(s, 2, [LEAF, FERN]), BARK, s), { n: 5, box: 76, move: windy(1.2, 1.7) }),
          plant(22, [0.8, 6, 1, 0.6, 0.8], (p, x, s) => {
            horsetail(p, x - 5, 116, vary(s, 1, 26, 40), STEM, STEM, s)
            horsetail(p, x + 5, 117, vary(s, 2, 18, 28), STEM, STEM, s + 2)
          }, { n: 4, box: 60, move: windy(1.5, 0.6) }),
        ],
      },
    ],
  },
  {
    plane: 'mid',
    haze: 0.09,
    base: [{ haze: 0.09, paint: (p) => mass(p, 0, W, (x) => 116 + wave(x, [2, 4, 0], [1, 9, 2]), GAME_HEIGHT, RED[4], { relief: 10, seed: 17 }) }],
    tiers: [
      {
        gap: [3.2, 3.4, 1.35, 1, 1.7],
        of: [
          plant(70, [0.8, 0.6, 0.3, 5, 0.8], (p, x, s) => {
            const w = vary(s, 1, 26, 52)
            column(p, x - 5, vary(s, 2, 62, 82), MID_BASE + 3, w, w * 1.4, RED, { band: 6, seed: s, talus: 13 })
            if (s % 3) column(p, x + 30, vary(s, 3, 88, 98), MID_BASE + 3, 15, 25, RED, { band: 6, seed: s + 4, talus: 8 })
          }, { n: 5, box: 140 }),
          plant(70, [0.05, 0.1, 5, 0.1, 0.1], (p, x, s) => geyser(p, x, GROUND_Y - 6, vary(s, 1, 19, 31)), { n: 4, box: 130, glow: (p, x, s, e) => vent(p, x, GROUND_Y - 7 - vary(s, 1, 19, 31), 1, s, e) }),
          plant(58, [1, 1, 0.8, 1.2, 1.4], (p, x, s) => {
            rock(p, x - 7, MID_BASE + 3, vary(s, 1, 17, 24), vary(s, 2, 16, 32), RED[2], s, { facet: 8 })
            rock(p, x + 16, MID_BASE + 3, 11, 12, RED[0], s + 5, { facet: 6 })
          }, { n: 4 }),
        ],
      },
      {
        gap: [0.95, 0.75, 3.4, 3.4, 2.6],
        of: [
          plant(50, [6, 0.8, 1, 1, 1], (p, x, s) => scaleTree(p, x, MID_BASE + 2, vary(s, 1, 72, 96), oneOf(s, 2, [LEAF, FERN]), BARK, s), { n: 5, box: 130, move: windy(2.1) }),
          plant(26, [0.7, 6, 0.8, 0.5, 0.8], (p, x, s) => {
            horsetail(p, x - 6, MID_BASE + 2, vary(s, 1, 50, 72), STEM, STEM, s)
            horsetail(p, x + 5, MID_BASE + 2, vary(s, 2, 34, 48), STEM, STEM, s + 2)
          }, { n: 5, box: 84, move: windy(2.8, 2) }),
          plant(40, [1.6, 1.4, 0.8, 0.4, 0.6], (p, x, s) => treeFern(p, x, MID_BASE + 2, vary(s, 1, 38, 60), FERN, BARK, s), { n: 3, box: 108, move: windy(2.7, 0.9) }),
          plant(36, [0.3, 0.1, 0.8, 0.8, 0.5], (p, x, s) => snag(p, x, MID_BASE + 2, vary(s, 1, 32, 52), BARK, s, 5), { n: 3, box: 96, move: windy(0.6, 1.7) }),
        ],
      },
      {
        gap: [1, 0.95, 1.7, 1.6, 1],
        of: [
          plant(26, [1.6, 1.4, 1, 1.4, 1], (p, x, s) => tufts(p, x, MID_BASE + 3, 20, 4, 11, [FERN, STEM, STRAW], s), { n: 5, box: 52, move: windy(2, 1.4) }),
          plant(28, [2, 1.4, 0.2, 0.2, 0.4], (p, x, s) => fernBush(p, x, MID_BASE + 3, vary(s, 1, 11, 16), FERN, s), { n: 3, box: 70, move: windy(1.7, 2.6) }),
          plant(26, [0.1, 0.1, 0.2, 0.3, 5], (p, x, s) => crystals(p, x, MID_BASE + 2, vary(s, 1, 14, 32), oneOf(s, 2, [AMETHYST, ROSE, TEAL]), s, 4 + (s % 3)), {
            n: 6,
            box: 100,
            glow: (p, x, s, e) => {
              if (!e.lit) return
              p.glow(x, 111, 19, 15, rgb('#d89aff'), 0.28)
              p.life.push(motion('glow', x, 111, 44, 36, '#d89aff', { s: s % 7 }))
            },
          }),
          plant(58, [1, 0.3, 0.1, 0.2, 0.1], (p, x, s) => log(p, x, MID_BASE + 2, vary(s, 1, 40, 58), vary(s, 2, 9, 13), BARK, s, LEAF), { n: 3, box: 96 }),
          plant(30, [0.3, 0.3, 1, 1.4, 1], (p, x, s) => pebbles(p, x, MID_BASE + 3, 26, 3, oneOf(s, 1, [RED[0], RED[2], RED[3]]), s, 9), { n: 4 }),
        ],
      },
    ],
  },
  {
    plane: 'ground',
    haze: 0,
    base: [{ haze: 0, paint: (p) => permianSoil(p) }],
    critters: permianCritters,
    tiers: [
      {
        gap: [1.6, 1.6, 1.5, 1.6, 1.6],
        of: [
          plant(150, [2, 2, 0, 0, 0.2], (p, x, s) => patch(p, x, 170, 121, 5, ramp('#8a9444'), s, { speck: FERN, light: 0.1 }), { n: 3, box: 200 }),
          plant(150, [0, 0, 2, 0.1, 0.3], (p, x, s) => patch(p, x, 170, 121, 6, MINERAL, s, { speck: ramp('#e8a03a'), light: 0.1 }), { n: 3, box: 200 }),
          plant(150, [0.2, 0.2, 0, 2, 0.4], (p, x, s) => patch(p, x, 170, 121, 5, RED[5], s, { speck: RED[0], light: 0.1 }), { n: 2, box: 200 }),
        ],
      },
      {
        gap: [5, 4.5, 1.35, 5, 3.4],
        of: [plant(76, [1, 1, 1, 1, 1], (p, x, s) => pool(p, x, 134, vary(s, 1, 22, 36), 4, s), {
          n: 4,
          box: 120,
          glow: (p, x, s, e) => {
            if (!e.night) return
            const rx = vary(s, 1, 22, 36)
            p.glow(x, 134, rx, 7, rgb('#5effe8'), 0.36)
            p.life.push(motion('glow', x, 134, rx * 2.2, 18, '#5effe8', { s: s % 7 }))
          },
        })],
      },
      {
        gap: [1.5, 1.4, 2, 1.8, 1.7],
        of: [
          plant(24, [1.8, 1.6, 0.8, 1.2, 0.8], (p, x, s) => tufts(p, x, 122, 20, 4, 8, [FERN, STEM, STRAW], s), { n: 5, box: 48, move: windy(1.9, 0.6) }),
          plant(14, [0.4, 3, 0.2, 0.1, 0.2], (p, x, s) => { horsetail(p, x - 3, 123, vary(s, 1, 11, 16), STEM, STEM, s); horsetail(p, x + 4, 124, 9, STEM, STEM, s + 2) }, { n: 3, box: 36, move: windy(1.6, 2.2) }),
          plant(22, [0.4, 0.3, 1, 2.4, 0.9], (p, x, s) => pebbles(p, x, 123, 18, 3, oneOf(s, 1, [RED[0], RED[2], RED[3]]), s, 5), { n: 4 }),
          plant(15, [0, 0, 0.1, 0.1, 3], (p, x, s) => crystals(p, x, 123, vary(s, 1, 6, 10), oneOf(s, 2, [AMETHYST, ROSE]), s, 3), { n: 3, glow: (p, x, _s, e) => (e.lit ? p.glow(x, 119, 9, 7, rgb('#d89aff'), 0.35) : undefined) }),
          plant(20, [1.6, 0.8, 0, 0.1, 0.1], (p, x, s) => fernBush(p, x, 123, vary(s, 1, 7, 10), FERN, s), { n: 2, box: 46, move: windy(1.4, 1.1) }),
          plant(90, [0.4, 0.4, 0.3, 0.6, 0.4], (p, x, s) => prints(p, x, 127, 6, 13, ramp('#a05a3c'), s), { box: 130 }),
        ],
      },
    ],
  },
  {
    plane: 'near',
    haze: 0,
    tiers: [{
      gap: [2.4, 2, 2.8, 2.7, 2.5],
      of: [
        plant(28, [1, 4, 0.8, 0.6, 0.6], (p, x, s) => { horsetail(p, x - 4, GAME_HEIGHT + 2, 17, STEM, STEM, s); horsetail(p, x + 5, GAME_HEIGHT + 2, 12, STEM, STEM, s + 2) }, { n: 3, box: 52, move: windy(2.2, 2.9) }),
        plant(38, [3, 1, 0.1, 0.2, 0.3], (p, x, s) => fernBush(p, x, GAME_HEIGHT + 3, vary(s, 1, 12, 16), FERN, s), { n: 2, box: 78, move: windy(1.9, 0.8) }),
        plant(34, [0.6, 0.4, 1.6, 2.4, 1], (p, x, s) => rock(p, x, GAME_HEIGHT + 2, vary(s, 1, 12, 17), vary(s, 2, 7, 11), RED[2], s, { facet: 6 }), { n: 3 }),
        plant(28, [0, 0, 0.1, 0.1, 2.6], (p, x, s) => crystals(p, x, GAME_HEIGHT + 2, 13, AMETHYST, s, 4), { n: 2, box: 54 }),
      ],
    }],
  },
]
