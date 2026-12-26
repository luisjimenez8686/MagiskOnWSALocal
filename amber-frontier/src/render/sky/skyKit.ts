import type { DayPhase } from '../../game/world/DayNightSystem'
import { isSea, type PlayableBiomeId } from '../../game/world/biomes'
import type { SkyZone } from '../../game/world/Levels'
import { clump, conifer, limb } from '../art/nature'
import { broadleaf, cycad, scaleTree, snag, treeFern } from '../art/flora'
import { crystals } from '../art/geo'
import { mix, ramp, rgb, tone, type Painter, type Ramp, type RGB } from '../art/Painter'
import { CLOUD, SKY, type Recipe, type Stops } from '../backgrounds/biomeKit'
import { RECIPES } from '../backgrounds/biomes'
import { MATS, type Mats } from '../destinations/kit'
import { hash } from '../sprites/dino/Raster'

/** Materiales, cielos y árboles de los pilares: los del bioma, salvo en las dos islas que arriba no se parecen a lo de abajo. */

/** Sobre la Laguna asoman torres de caliza con selva; sobre la Sima, farallones de basalto con helechos y cristales. */
const KARST: Mats = { rock: ramp('#a9a594', 1, '#3a4a66', '#fffbe8'), soil: ramp('#8a6a48'), turf: ramp('#62ae4c'), leaf: ramp('#3f9a52'), bark: ramp('#8a6248'), plant: 'fern', cap: ramp('#5fa648') }
const BASALT: Mats = { rock: ramp('#6b5c78'), soil: ramp('#4a3d4c'), turf: ramp('#6f9f5c'), leaf: ramp('#3f9a78'), bark: ramp('#7a6272'), plant: 'fern', cap: ramp('#6a9a58') }
/** Sobre el Jardín Abisal, farallones de pizarra que salen del mar abierto, con prados de viento en lo alto. */
const STACKS: Mats = { rock: ramp('#6f7c98', 1, '#1f2a50', '#eef6ff'), soil: ramp('#6a5a50'), turf: ramp('#7fae5a'), leaf: ramp('#4f8f6a'), bark: ramp('#75645c'), plant: 'fern', cap: ramp('#74a254') }
export const skyMats = (b: PlayableBiomeId): Mats => (b === 'coral_lagoon' ? KARST : b === 'twilight_deep' ? STACKS : b === 'geothermal_rift' ? BASALT : MATS[b])

/** El color del aire de la isla; donde abajo no hay cielo (el mar, la sima), uno despejado. */
const OPEN: Pick<Recipe, 'sky' | 'grade'> = { sky: SKY, grade: 1 }
export const skyAir = (b: PlayableBiomeId): Pick<Recipe, 'sky' | 'grade'> => (isSea(b) || b === 'geothermal_rift' ? OPEN : RECIPES[b])

/** Hacia dónde se oscurece el cielo al ganar altura. */
const HIGH: Readonly<Record<DayPhase, RGB>> = { dawn: rgb('#5a6cc8'), day: rgb('#1f62bc'), dusk: rgb('#2a1c62'), night: rgb('#040618') }
/** La bruma del horizonte, vista desde arriba. */
export const mistOf = (b: PlayableBiomeId, phase: DayPhase): RGB => {
  const s = skyAir(b).sky[phase]
  return mix(rgb(s[s.length - 1]?.[1] ?? '#ffffff'), CLOUD[phase][phase === 'night' ? 4 : 5], 0.45)
}

/** Cielo de una altura: el de la isla, cada vez más hondo y más limpio. */
export function stopsAt(b: PlayableBiomeId, phase: DayPhase, tier: number): readonly (readonly [number, RGB])[] {
  const s: Stops = skyAir(b).sky[phase]
  const k = (tier + 1) * 0.15
  return s.map(([t, c]) => [t, mix(rgb(c), HIGH[phase], k * (1 - t) * (1.25 - t * 0.4))] as const)
}

/** Lo que brilla en los cristales de cada isla. */
export const gemOf = (m: Mats): Ramp => (m.plant === 'salt' ? m.leaf : ramp('#69c8f0', 1, '#1b3a8a', '#f4ffff'))
export const SNOW = ramp('#eaf2fb', 0.8, '#7a94c8', '#ffffff')

/**
 * Pino de pared: tronco retorcido que se asoma al vacío y copas planas en pisos, como nubes verdes. `dir` = hacia dónde
 * se inclina. Es el árbol de los pilares.
 */
export function cliffPine(p: Painter, x: number, base: number, h: number, dir: 1 | -1, leaf: Ramp, bark: Ramp, seed: number, snow?: Ramp): void {
  const reach = h * (0.34 + hash(seed, 1) * 0.22)
  const X = (u: number): number => x + dir * reach * u
  const Y = (v: number): number => base - h * v
  limb(p, [[X(0), Y(0)], [X(0.32), Y(0.24)], [X(0.18), Y(0.46)], [X(0.62), Y(0.7)], [X(0.72), Y(0.86)]], Math.max(3, h * 0.1), Math.max(1.4, h * 0.035), bark, seed, { bark: 0.8 })
  limb(p, [[X(0.22), Y(0.42)], [X(-0.18), Y(0.52)], [X(-0.42), Y(0.55)]], Math.max(1.6, h * 0.045), 1, bark, seed + 3)
  limb(p, [[X(0.42), Y(0.58)], [X(0.92), Y(0.6)], [X(1.2), Y(0.64)]], Math.max(1.6, h * 0.045), 1, bark, seed + 5)
  for (const [u, v, r] of [[-0.42, 0.58, 0.2], [1.2, 0.67, 0.24], [0.3, 0.8, 0.21], [0.78, 0.92, 0.27]] as const) {
    const w = h * r * (0.85 + hash(Math.round(u * 50), seed) * 0.3)
    clump(p, X(u), Y(v), w, Math.max(3, w * 0.36), leaf, seed + Math.round(v * 40), { leaf: 3, flat: true, ragged: 0.5, end: { ink: 0.55, shadow: 0.2 } })
    if (snow) clump(p, X(u) - 1, Y(v) - w * 0.2, w * 0.82, Math.max(2, w * 0.17), snow, seed + 9, { leaf: 3, flat: true, ragged: 0.4, end: { ink: 0, shadow: 0 } })
  }
}

/** Árbol de una cima: el propio del bioma, o un pino de pared donde aprieta el viento. */
export function skyTree(p: Painter, m: Mats, zone: SkyZone, x: number, base: number, h: number, seed: number): void {
  const wind = zone === 'spires' ? 0.7 : zone === 'nests' ? 0.75 : zone === 'clouds' ? 0.45 : zone === 'floating' ? 0.35 : 0.2
  const dir = hash(seed, 11) < 0.5 ? 1 : -1
  if (m.plant !== 'salt' && m.plant !== 'ash' && hash(seed, 12) < wind) {
    cliffPine(p, x, base, h * 0.82, dir, m.leaf, m.bark, seed, m.plant === 'pine' ? SNOW : undefined)
    return
  }
  switch (m.plant) {
    case 'pine':
      conifer(p, x, base, h, h * 0.4, m.leaf, m.bark, seed, m.cap)
      break
    case 'salt':
      if (hash(seed, 13) < 0.45) crystals(p, x, base, h * 0.5, m.leaf, seed, 6)
      else snag(p, x, base, h * 0.6, m.bark, seed, 6)
      break
    case 'ash':
      snag(p, x, base, h * 0.72, m.bark, seed, 6)
      break
    case 'dry':
      cliffPine(p, x, base, h * 0.66, dir, m.leaf, m.bark, seed)
      break
    case 'horsetail':
      scaleTree(p, x, base, h, m.leaf, m.bark, seed)
      break
    case 'bloom':
      broadleaf(p, x, base, h * 0.86, h * 0.8, m.leaf, m.bark, seed, { dots: ramp('#f4b8d6', 0.9, '#8a3f7a', '#ffffff'), dotAmount: 0.16 })
      break
    case 'reed':
      if (hash(seed, 13) < 0.5) cycad(p, x, base, h * 0.66, m.leaf, m.bark, seed)
      else broadleaf(p, x, base, h * 0.9, h * 0.72, m.leaf, m.bark, seed)
      break
    default:
      if (hash(seed, 13) < 0.5) treeFern(p, x, base, h, m.leaf, m.bark, seed)
      else broadleaf(p, x, base, h * 0.92, h * 0.78, m.leaf, m.bark, seed)
  }
}

/** Liana que cuelga recta, para láminas que no se mecen. */
export function vine(p: Painter, x: number, y: number, len: number, r: Ramp, seed: number): void {
  for (let k = 0; k < len; k++) {
    const vx = Math.round(x + Math.sin(k * 0.16 + seed) * 1.2)
    p.put(vx, y + k, tone(r, -0.35))
    if (k % 3 === 0) {
      const s = k % 6 === 0 ? 1 : -1
      p.put(vx + s, y + k, tone(r, 0.45))
      p.put(vx + s * 2, y + k + 1, tone(r, 0.1))
      p.put(vx + s, y + k + 1, tone(r, -0.1))
    }
  }
}
