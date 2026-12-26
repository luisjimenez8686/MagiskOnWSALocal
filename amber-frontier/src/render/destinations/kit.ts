import { DESTINATION } from '../../game/config'
import type { PlayableBiomeId } from '../../game/world/biomes'
import { hash } from '../sprites/dino/Raster'
import { AMBER, ball, bar, poly, post, STEEL } from '../art/build'
import { anemone, branchCoral, cycad, fanCoral, fernBush, horsetail, kelp, mushroom, scaleTree, snag, treeFern, tubes } from '../art/flora'
import { crystals } from '../art/geo'
import { conifer, limb, tuft } from '../art/nature'
import { clamp, hex, ramp, rgb, tone, type Painter, type Ramp } from '../art/Painter'
import { motion } from '../Motion'
import type { Stage } from './Stage'

/** Alto de los destinos. La escala es la del equipo: 35 px por metro (una persona de 1,75 m = 62 px). */
export const H = DESTINATION.height
/** Fila del suelo. */
export const B = H - 1

/** Materiales de un destino según el bioma en el que aparece. */
export interface Mats {
  readonly rock: Ramp
  /** Estratos, si la roca del lugar es sedimentaria. */
  readonly strata?: readonly Ramp[]
  /** Musgo, nieve o sal que se posa en lo alto. */
  readonly cap?: Ramp
  readonly soil: Ramp
  readonly turf: Ramp
  readonly leaf: Ramp
  readonly bark: Ramp
  readonly plant: 'fern' | 'dry' | 'pine' | 'reef' | 'ash' | 'glow' | 'horsetail' | 'bloom' | 'salt' | 'reed'
}

const M = (rock: string, soil: string, turf: string, leaf: string, bark: string, plant: Mats['plant'], cap?: string, strata?: readonly string[]): Mats => ({
  rock: ramp(rock),
  soil: ramp(soil),
  turf: ramp(turf),
  leaf: ramp(leaf),
  bark: ramp(bark),
  plant,
  ...(cap ? { cap: ramp(cap, plant === 'pine' || plant === 'salt' ? 0.75 : 1, plant === 'pine' || plant === 'salt' ? '#6f86bc' : '#17163a', '#ffffff') } : {}),
  ...(strata ? { strata: strata.map((c) => ramp(c)) } : {}),
})

export const MATS: Readonly<Record<PlayableBiomeId, Mats>> = {
  fern_valley: M('#8f8d86', '#7d5636', '#6fa63c', '#5a9c3a', '#8a4f34', 'fern', '#6d9a3e'),
  amber_canyon: M('#c2683a', '#b0683c', '#c98a4e', '#8d9a48', '#8f7a62', 'dry', undefined, ['#c2683a', '#d98a4f', '#a9502e', '#e2a468']),
  tar_marsh: M('#6b675c', '#54432f', '#64803a', '#5f8a3a', '#5c4a3a', 'reed', '#5f7f38'),
  frost_plateau: M('#7f8ea2', '#7a7f8c', '#e6eef6', '#3f7a62', '#5f4a40', 'pine', '#eef4fb'),
  coral_lagoon: M('#6f8f94', '#dfcb98', '#dfcb98', '#7d9a35', '#7a8a6a', 'reef', '#7f9c4a'),
  ash_peaks: M('#5d5560', '#4b3f44', '#8d8084', '#9a8a5a', '#4a3c3c', 'ash'),
  geothermal_rift: M('#5b4c68', '#3f3648', '#6d6480', '#2fc9de', '#d6cbe8', 'glow'),
  ochre_dunes: M('#c2663a', '#d08c50', '#e2ab63', '#9a9450', '#8f7a62', 'dry', undefined, ['#c2663a', '#d98a4f', '#a9502e', '#e6ae72', '#8f4128']),
  primordial_canopy: M('#7f8a80', '#5c3f30', '#6f9a3a', '#58a04a', '#74503c', 'fern', '#6f9a3a'),
  magnolia_vale: M('#9a94a4', '#80594a', '#79ac48', '#5f9a4a', '#7b6470', 'bloom', '#79ac48'),
  permian_basin: M('#a8543c', '#93392c', '#c4704a', '#87963c', '#8a7058', 'horsetail', undefined, ['#b04a34', '#c96a44', '#93392c', '#dc946a', '#a8543c']),
  mirror_salt: M('#a9a6c0', '#c9d2e4', '#e6eaf2', '#a8d4ea', '#8f7a72', 'salt', '#f2f5fb'),
  golden_grove: M('#8c8a92', '#6e4a38', '#b59a42', '#e2a92e', '#6d5148', 'fern', '#a08c3e'),
  twilight_deep: M('#56688c', '#8a93a8', '#8a93a8', '#5f86a0', '#6a7088', 'reef', '#4f7f8c'),
}

export const BONE = ramp('#e6d9b8', 0.95, '#6a4a3a', '#fffdf2')
export const DARK: Ramp = ramp('#1d1622', 0.4, '#0a0710', '#4a3a48')
export const PINK = ramp('#ec5f8f', 1, '#4a1450', '#ffe3ea')
export const CORAL_O = ramp('#f08a3a', 1, '#6a1f3a', '#fff0c0')
export const PURPLE = ramp('#9a62d6', 1, '#2a1660', '#f3ddff')
export const TIP = ramp('#f4ece4', 0.8, '#7a86b0')
const CYAN = ramp('#2fc9de', 1, '#0a3a5e', '#f0ffff')
const SALT_ROSE = ramp('#eeb0c8', 1, '#7a3f90', '#ffffff')

/** Mata baja propia del bioma. `s` ≈ alto en px. */
export function plant(st: Stage, m: Mats, x: number, base: number, s: number, seed: number): void {
  // Lo rígido (sal) va con el decorado; lo demás se mece.
  const p = m.plant === 'salt' ? st : st.front
  switch (m.plant) {
    case 'reef':
      if (seed % 3 === 0) branchCoral(st, x, base, s, seed % 2 ? PINK : CORAL_O, TIP, seed)
      else if (seed % 3 === 1) tubes(st, x, base, s, PURPLE, seed)
      else anemone(p, x, base, s * 0.6, PINK, TIP, seed)
      break
    case 'glow':
      mushroom(p, x, base, s, s * 0.95, seed % 2 ? CYAN : PURPLE, m.bark, seed)
      break
    case 'salt':
      crystals(p, x, base, s, seed % 2 ? m.leaf : SALT_ROSE, seed, 4)
      break
    case 'dry':
    case 'ash':
    case 'pine':
      tuft(p, x, base, s * 0.8, 9, m.leaf, seed)
      break
    case 'reed':
      tuft(p, x, base, s * 1.3, 11, m.leaf, seed, { head: ramp('#7a4f30') })
      break
    case 'horsetail':
      horsetail(p, x, base, s * 1.5, m.leaf, m.leaf, seed)
      horsetail(p, x + 6, base, s, m.leaf, m.leaf, seed + 1)
      break
    default:
      fernBush(p, x, base, s, m.leaf, seed)
  }
}

/** Planta alta que enmarca el destino. */
export function tall(st: Stage, m: Mats, x: number, base: number, h: number, seed: number): void {
  const p = m.plant === 'salt' || m.plant === 'dry' || m.plant === 'ash' ? st : st.back
  switch (m.plant) {
    case 'reef':
      kelp(p, x, base, h, m.leaf, seed)
      kelp(p, x + 9, base, h * 0.78, m.leaf, seed + 3)
      break
    case 'glow':
      mushroom(p, x, base, h * 0.8, h * 0.55, CYAN, m.bark, seed, ramp('#eafcff', 0.6, '#5a9ac0'))
      break
    case 'salt':
      crystals(p, x, base, h * 0.55, m.leaf, seed, 6)
      break
    case 'dry':
    case 'ash':
      snag(p, x, base, h * 0.7, m.bark, seed, 6)
      break
    case 'pine':
      conifer(p, x, base, h, h * 0.42, m.leaf, m.bark, seed, m.cap)
      break
    case 'horsetail':
      scaleTree(p, x, base, h, m.leaf, m.bark, seed)
      break
    case 'reed':
    case 'bloom':
      cycad(p, x, base, h * 0.62, m.leaf, m.bark, seed)
      break
    default:
      treeFern(p, x, base, h, m.leaf, m.bark, seed)
  }
}

/** Hiedra (o alga) que cuelga por una fachada: tallo con hojas alternas. */
export function ivy(st: Stage, x: number, y: number, len: number, r: Ramp, seed: number): void {
  const p = st.hang
  p.begin()
  let px = x
  for (let k = 0; k < len; k++) {
    px += (hash(k, seed) - 0.5) * 0.9
    p.put(px, y + k, tone(r, -0.7))
    if (k % 3 === 0) {
      const s = (k / 3) & 1 ? 1 : -1
      const l = 1 - k / len
      p.put(px + s, y + k, tone(r, 0.1))
      p.put(px + s * 2, y + k, tone(r, 0.45 * l))
      p.put(px + s, y + k + 1, tone(r, -0.2))
      if (l > 0.4) p.put(px + s * 3, y + k + 1, tone(r, 0.2))
    }
  }
  p.end({ ink: 0.35, shadow: 0.25 })
}

/** Banderín ámbar de sitio explorado, en su asta. */
export function flag(p: Painter, x: number, base: number): void {
  post(p, x, base - 38, base, 2, STEEL)
  ball(p, x, base - 39, 1.6, 1.6, AMBER)
  p.life.push(motion('flag', x + 2, base - 37, 23, 14, hex(AMBER[4]), { c2: hex(AMBER[2]), s: 1 }))
}

/** Fémur o hueso largo con cabezas articulares. */
export function longBone(p: Painter, x0: number, y0: number, x1: number, y1: number, w: number): void {
  const a = Math.atan2(y1 - y0, x1 - x0)
  const nx = -Math.sin(a) * w * 0.42
  const ny = Math.cos(a) * w * 0.42
  p.begin()
  limb(p, [[x0, y0], [(x0 + x1) / 2 + nx * 0.3, (y0 + y1) / 2 + ny * 0.3], [x1, y1]], w, w * 0.9, BONE, 7, { bark: 0.2, bare: true })
  for (const [x, y] of [[x0, y0], [x1, y1]] as const) for (const s of [-1, 1] as const) ball(p, x + nx * s, y + ny * s, w * 0.62, w * 0.62, BONE, { bare: true })
  p.end()
}

/** Costillar: arcos de hueso que salen del suelo, de mayor a menor. */
export function ribs(p: Painter, x: number, base: number, s: number, n = 6): void {
  for (let i = n - 1; i >= 0; i--) {
    const h = s * (1 - Math.abs(i - n * 0.35) * 0.13)
    const rx = x + i * s * 0.24
    limb(p, [[rx, base], [rx - s * 0.1, base - h * 0.5], [rx + s * 0.03, base - h * 0.86], [rx + s * 0.18, base - h]], Math.max(1.6, s * 0.085), 1.2, BONE, i, { bark: 0.15 })
  }
}

/** Cráneo de terópodo de perfil: fenestras, dientes y mandíbula. `s` = largo; `dir` = hacia dónde mira. */
export function skull(p: Painter, x: number, base: number, s: number, dir: 1 | -1): void {
  const X = (u: number): number => x + dir * u * s
  const Y = (v: number): number => base - v * s
  const hole = (px: number, py: number, u: number, v: number, a: number, b: number): boolean => Math.pow((px - X(u)) / (a * s), 2) + Math.pow((py - Y(v)) / (b * s), 2) < 1
  // Mandíbula.
  poly(p, [[X(-0.42), Y(0.3)], [X(-0.38), Y(0.12)], [X(0.1), Y(0.02)], [X(0.46), Y(0.06)], [X(0.48), Y(0.13)], [X(0.05), Y(0.16)]], (px, py) => tone(BONE, 0.1 - ((py - Y(0.3)) / s) * 1.4 + (p.noise(px, py, 4, 3) - 0.5) * 0.4))
  // Cráneo.
  poly(p, [[X(-0.5), Y(0.34)], [X(-0.47), Y(0.6)], [X(-0.3), Y(0.68)], [X(-0.08), Y(0.62)], [X(0.22), Y(0.54)], [X(0.46), Y(0.42)], [X(0.52), Y(0.28)], [X(0.48), Y(0.2)], [X(0.02), Y(0.22)], [X(-0.2), Y(0.24)], [X(-0.34), Y(0.2)]], (px, py) => {
    if (hole(px, py, -0.2, 0.48, 0.085, 0.09) || hole(px, py, 0.06, 0.4, 0.11, 0.07) || hole(px, py, 0.4, 0.36, 0.045, 0.035) || hole(px, py, -0.38, 0.42, 0.045, 0.1)) return tone(DARK, 0)
    return tone(BONE, 0.55 - ((py - Y(0.68)) / s) * 1.7 + (p.noise(px, py, 5, 8) - 0.5) * 0.5)
  })
  p.begin()
  for (let i = 0; i < 9; i++) {
    const u = 0.02 + i * 0.054
    const l = Math.max(1, s * (0.05 + (i % 3) * 0.018))
    for (let k = 0; k < l; k++) p.put(X(u) + (k > l / 2 ? -dir * 0.6 : 0), Y(0.2) + k, tone(BONE, 0.9))
    for (let k = 0; k < l * 0.8; k++) p.put(X(u + 0.02), Y(0.13) - k, tone(BONE, 0.6))
  }
  p.end({ ink: 0.35, shadow: 0 })
}

/** Huella de tres dedos hundida en el suelo. */
export function track(p: Painter, x: number, y: number, r: Ramp, s = 1): void {
  for (const [dx, dy, l] of [[-0.75, -0.55, 8], [0, -1, 9], [0.75, -0.55, 8]] as const) for (let k = 0; k < l * s; k++) for (let w = -1; w <= 1; w++) {
    p.put(x + dx * k + w, y + dy * k * 0.5, tone(r, w === 1 ? 0.5 : -0.75))
  }
}

/** Farol de campaña encendido (la luz se añade en `lights`). */
export function lantern(p: Painter, x: number, base: number): void {
  p.begin()
  p.rect(x - 3, base - 2, 7, 2, tone(STEEL, -0.3))
  p.rect(x - 2, base - 8, 5, 6, rgb('#fff2b0'))
  p.rect(x - 3, base - 10, 7, 2, tone(STEEL, 0.2))
  bar(p, x - 2, base - 11, x + 3, base - 11, 1, STEEL, undefined, true)
  p.end()
}

/** Montículo de tierra: alto en el centro y tendido hacia los lados. */
export function mound(x: number, cx: number, half: number, h: number): number {
  const t = clamp(Math.abs(x - cx) / half, 0, 1)
  return h * (1 - t * t) * (1 - t * 0.25)
}

export { fanCoral }
