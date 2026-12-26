import type { PlayableBiomeId } from '../game/world/biomes'
import { ball } from './art/build'
import { ephedra, lotus, rushes, samphire, welwitschia } from './art/floraGround'
import { fernBush, horsetail, mushroom } from './art/flora'
import { rock, tuft } from './art/nature'
import { bayer, mix, Painter, ramp, rgb, tone, type Ramp, type RGB } from './art/Painter'
import { MATS, type Mats } from './destinations/kit'

/**
 * (L5·22) El bebedero de una escena de manada: una charca de dos metros con la orilla, el agua y las plantas de cada
 * isla, vista en escorzo y a la escala de siempre (35 px por metro). Se hornea al ir hacia ella; las ondas, aparte.
 */
export interface Pool {
  readonly img: HTMLCanvasElement
  /** Matas de la orilla más cercana: van por delante de las patas. */
  readonly front: HTMLCanvasElement
  readonly waves: readonly HTMLCanvasElement[]
  /** Centro del agua en el lienzo. */
  readonly cx: number
  readonly cy: number
}

const WAVES = 6
const RY = 6
const PAD = 26
const TOP = 34

interface Water {
  readonly ramp: Ramp
  /** Lo que brilla: el reflejo del cielo del lugar. */
  readonly glint: RGB
}
const W = (base: string, dark: string, light: string, glint: string): Water => ({ ramp: ramp(base, 1, dark, light), glint: rgb(glint) })

const WATER: Readonly<Partial<Record<PlayableBiomeId, Water>>> = {
  amber_canyon: W('#4a9aa0', '#1d3f52', '#f2fbe4', '#ffe3b0'),
  tar_marsh: W('#6aa894', '#23483f', '#ecfbd6', '#e6f4b4'),
  frost_plateau: W('#5fb4d8', '#1b4a80', '#f4fdff', '#ffffff'),
  ash_peaks: W('#58748a', '#1f2a3c', '#e4ecf2', '#ffb98a'),
  geothermal_rift: W('#2fb9d4', '#0b2f5c', '#eaffff', '#8ff6ff'),
  ochre_dunes: W('#3f9fb0', '#17455c', '#f4fbe6', '#ffe6b4'),
  permian_basin: W('#5a9496', '#24383f', '#f0f2dc', '#ffcfa0'),
  mirror_salt: W('#7fd0de', '#3a72a4', '#ffffff', '#ffd9ea'),
  golden_grove: W('#5a9aa6', '#23405a', '#fff6d6', '#ffd97a'),
}
const PLAIN: Water = W('#3fa3cc', '#123a70', '#f0ffff', '#dffaff')
const LILY = ramp('#6fae4a')
const BLOOM = ramp('#f0a6c8', 1, '#7a2f68', '#fff2f8')
const EMBER = ramp('#e0a24a')
const CYAN = ramp('#2fc9de', 1, '#0a3a5e', '#f0ffff')
const ROSY = ramp('#d9718c')
const ICE = ramp('#dcecf6', 0.75, '#7f9cc8', '#ffffff')

/** Lo que crece en la orilla. `s`: altura en px. */
function growth(p: Painter, biome: PlayableBiomeId, m: Mats, x: number, base: number, s: number, seed: number): void {
  switch (m.plant) {
    case 'reed':
      rushes(p, x, base, s * 0.7, s * 1.15, m.leaf, m.bark, seed)
      return
    case 'dry':
      if (seed % 3 === 0) welwitschia(p, x, base, s * 1.1, m.leaf, m.bark, EMBER, seed)
      else rushes(p, x, base, s * 0.6, s, m.leaf, m.bark, seed)
      return
    case 'ash':
      ephedra(p, x, base, s * 0.8, m.leaf, EMBER, seed)
      return
    case 'pine':
      tuft(p, x, base, s * 0.7, 9, m.leaf, seed, { spread: 0.8 })
      return
    case 'horsetail':
      horsetail(p, x, base, s * 1.2, m.leaf, m.bark, seed)
      return
    case 'glow':
      mushroom(p, x, base, s * 0.8, s * 0.72, seed % 2 ? CYAN : m.leaf, m.bark, seed)
      return
    case 'salt':
      samphire(p, x, base, s, s * 0.6, m.leaf, ROSY, seed)
      return
    default:
      if (seed % 2) rushes(p, x, base, s * 0.6, s, m.leaf, m.bark, seed)
      else fernBush(p, x, base, s * 0.85, m.leaf, seed)
      if (biome === 'golden_grove' && seed % 3 === 0) tuft(p, x + 5, base, s * 0.6, 7, EMBER, seed + 3)
  }
}

/** `r`: radio del agua en px. */
export function bakePool(biome: PlayableBiomeId, r: number): Pool {
  const m = MATS[biome]
  const wt = WATER[biome] ?? PLAIN
  const w = Math.round(r + PAD) * 2
  const h = TOP + RY + 9
  const cx = w / 2
  const cy = TOP
  const icy = m.plant === 'pine'
  const salty = m.plant === 'salt'
  const bank: Ramp = icy ? ICE : salty && m.cap ? m.cap : m.soil

  const p = new Painter(w, h)
  // Lo de la orilla de enfrente, detrás del agua.
  growth(p, biome, m, cx - r * 0.98, cy - 2, 21, 3)
  growth(p, biome, m, cx + r * 0.42, cy - RY + 1, 15, 4)
  growth(p, biome, m, cx + r * 1.04, cy - 2, 24, 8)
  rock(p, cx - r * 0.5, cy - RY + 2, 7, 6, m.rock, 21, { cap: m.cap })
  p.begin()
  p.area(0, cy - RY - 5, w, cy + RY + 6, (x, y) => {
    const wob = 0.93 + p.noise(x, 3, 9, 5) * 0.16
    const d = Math.hypot((x - cx) / (r * wob), (y - cy) / RY)
    // Orilla: ancha y húmeda por delante, un filo por detrás.
    if (d > (y > cy ? 1.42 : 1.2)) return null
    if (d > 1) return tone(bank, (y > cy ? 0.36 - (d - 1) * 0.9 : -0.42) + (p.noise(x, y, 3, 6) - 0.5) * 0.5)
    if (d > 0.93 && y < cy) return tone(bank, -0.85)
    const v = (y - cy) / RY
    // El cielo se refleja en vetas tendidas; junto a la orilla de atrás, la sombra.
    const band = p.fbm(x * 0.4, y * 3.2, 9, 3) - 0.5
    const c = tone(wt.ramp, 0.12 + band * 1.3 + v * 0.22 - (v < -0.35 ? 0.5 : 0) + (bayer(x, y) - 0.5) * 0.14)
    return band > 0.12 && v > -0.3 ? mix(c, wt.glint, 0.45) : c
  })
  p.end({ ink: 0.3, shadow: 0.25 })
  // Cantos en la orilla cercana, y lo que flota.
  const pebbles = [[-1.02, 2, 3.2], [-0.78, 6, 2.6], [-0.4, 8, 2.2], [0.24, 8, 2.8], [0.52, 7, 2], [0.86, 5, 3], [1.08, 1, 2.6]] as const
  for (const [dx, dy, s] of pebbles) ball(p, cx + r * dx, cy + dy, s, s * 0.72, icy ? ICE : m.rock, { end: { ink: 0.42, shadow: 0.2 } })
  if (m.plant === 'fern' || m.plant === 'bloom' || m.plant === 'reed') {
    lotus(p, cx + r * 0.52, cy + 1, 13, LILY, BLOOM, 5)
    lotus(p, cx - r * 0.36, cy - 1, 9, LILY, BLOOM, 11)
  }
  if (icy) for (const [dx, dy, s] of [[-0.55, 0, 7], [0.42, -2, 9], [0.2, 3, 5]] as const) ball(p, cx + r * dx, cy + dy, s, 1.6, ICE, { end: { ink: 0.2, shadow: 0.1 } })

  const q = new Painter(w, h)
  growth(q, biome, m, cx - r * 1.12, cy + RY + 4, 17, 6)
  growth(q, biome, m, cx + r * 1.14, cy + RY + 4, 14, 9)
  tuft(q, cx + r * 0.1, cy + RY + 5, 8, 7, m.turf, 5)

  const waves: HTMLCanvasElement[] = []
  for (let k = 0; k < WAVES; k++) {
    const a = new Painter(w, h)
    const rr = 3 + k * (r / 9)
    a.area(0, 0, w, h, (x, y) => {
      const u = (x - cx) / rr
      const v = (y - cy) / (1 + rr * 0.17)
      return Math.abs(Math.hypot(u, v) - 1) < 1.1 / rr + 0.02 ? rgb('#f4ffff') : null
    })
    waves.push(a.canvas())
  }
  return { img: p.canvas(), front: q.canvas(), waves, cx, cy }
}
