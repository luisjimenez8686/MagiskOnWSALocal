import { motion, type Motion } from '../Motion'
import type { Env } from './biomeKit'
import { TILE_W } from './bakeKit'

/**
 * Bichos de cada bioma, a ras del camino: mariposas y libélulas donde hay flores y agua, rodadoras en los
 * desiertos, polillas de luz en las grietas, medusas y amonites en la laguna. De noche salen otros.
 */
export type Critters = (e: Env) => readonly Motion[]

const W = TILE_W
const NONE: readonly Motion[] = []
/** Libélula: `span` px de envergadura. */
const dragonfly = (x: number, y: number, w: number, h: number, c: string, c2: string, s: number, span: number): Motion => motion('dragonfly', x, y, w, h, c, { c2, s, path: [span] })
const butterfly = (x: number, y: number, w: number, h: number, c: string, c2: string, s: number): Motion => motion('flit', x, y, w, h, c, { c2, s })
const moth = (x: number, y: number, w: number, h: number, c: string, s: number): Motion => motion('moth', x, y, w, h, c, { c2: '#ffffff', s })

export const valleyCritters: Critters = (e) => e.night
  ? [moth(60, 88, 110, 26, '#d8ff9a', 2), moth(300, 84, 130, 28, '#d8ff9a', 7)]
  : [butterfly(30, 90, 120, 26, '#ffb03a', '#fff0b0', 3), butterfly(250, 86, 130, 28, '#7ac8ff', '#ffffff', 8), dragonfly(380, 84, 90, 26, '#3fc0a0', '#c8fff0', 5, 12)]

export const canyonCritters: Critters = (e) => [
  motion('tumble', 0, 125, W, 10, '#c08a4e', { c2: '#5a2c22', s: 4 }),
  ...(e.night ? NONE : [butterfly(210, 92, 110, 24, '#ffd45a', '#ffffff', 5)]),
]

export const marshCritters: Critters = (e) => e.night
  ? [moth(140, 94, 90, 22, '#8affc8', 3), moth(390, 92, 80, 24, '#8affc8', 8)]
  : [dragonfly(130, 92, 110, 26, '#e0503a', '#ffd0a0', 2, 14), dragonfly(340, 88, 110, 28, '#4a8fe0', '#d0f0ff', 6, 12)]

export const lagoonCritters: Critters = () => [
  motion('jelly', 60, 40, 110, 60, '#f8b8e0', { c2: '#ffe4f6', s: 3 }),
  motion('jelly', 330, 46, 110, 52, '#a8d8ff', { c2: '#eafaff', s: 6 }),
  motion('ammonite', 0, 70, W, 10, '#d8803f', { c2: '#f0a0a0', s: 2 }),
  motion('crab', 210, 129, 80, 1, '#e8603a', { s: 4 }),
]

export const riftCritters: Critters = () => [
  moth(80, 74, 100, 34, '#6ff0ff', 2), moth(230, 70, 110, 36, '#c89aff', 5), moth(390, 78, 80, 32, '#6ff0ff', 9),
]

export const dunesCritters: Critters = () => [
  motion('tumble', 0, 125, W, 13, '#cf9a56', { c2: '#6a3428', s: 2 }),
  motion('tumble', 0, 129, W, 8, '#c08848', { c2: '#6a3428', s: 7 }),
]

export const canopyCritters: Critters = (e) => e.night
  ? [moth(100, 80, 120, 34, '#9affb0', 4), moth(320, 76, 120, 36, '#ffd98a', 8)]
  : [butterfly(60, 78, 120, 34, '#4aa8ff', '#d0f4ff', 2), butterfly(320, 82, 120, 32, '#ff6a4a', '#ffe0a0', 7), dragonfly(200, 80, 100, 28, '#8a5ae0', '#e8d0ff', 5, 14)]

export const magnoliaCritters: Critters = (e) => e.night
  ? [moth(120, 84, 120, 30, '#ffc0e8', 3), moth(350, 86, 100, 28, '#fff0b0', 7)]
  : [butterfly(40, 86, 120, 28, '#fff4d0', '#ffb0d8', 1), butterfly(200, 82, 120, 30, '#ff8ac0', '#ffffff', 5), butterfly(360, 88, 100, 26, '#b88aff', '#ffffff', 9)]

/** En el Pérmico volaban los griffinflies: libélulas de 70 cm de envergadura (25 px a nuestra escala). */
export const permianCritters: Critters = () => [
  dragonfly(50, 66, 160, 40, '#8a5a3a', '#e8c890', 2, 25), dragonfly(290, 70, 150, 38, '#4a7a6a', '#c8f0d0', 6, 24),
]

export const saltCritters: Critters = () => [motion('crab', 190, 131, 90, 1, '#f08aa0', { s: 3 })]

/** Mariposas de otoño y las últimas libélulas sobre el lago; de noche, polillas doradas. */
export const goldenCritters: Critters = (e) => e.night
  ? [moth(110, 84, 120, 30, '#ffe08a', 4), moth(330, 86, 120, 28, '#ffc070', 9)]
  : [butterfly(50, 86, 120, 28, '#e8602c', '#ffe0a0', 2), butterfly(290, 84, 120, 28, '#f8d24a', '#ffffff', 6), dragonfly(200, 88, 100, 26, '#c8402e', '#ffe0b8', 4, 13)]

/** En la penumbra: medusas que laten, amonites y cangrejos pálidos. */
export const deepCritters: Critters = () => [
  motion('jelly', 40, 36, 120, 62, '#8ae8ff', { c2: '#eaffff', s: 2 }),
  motion('jelly', 210, 44, 110, 50, '#e0a0ff', { c2: '#fbe8ff', s: 5 }),
  motion('jelly', 360, 38, 100, 58, '#ffa0c8', { c2: '#ffe8f2', s: 8 }),
  motion('ammonite', 0, 74, W, 12, '#c8a070', { c2: '#ffd8c0', s: 4 }),
  motion('crab', 120, 130, 90, 1, '#e8d8e8', { s: 6 }),
]
