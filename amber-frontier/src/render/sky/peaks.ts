import { SKY } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import type { PlayableBiomeId } from '../../game/world/biomes'
import { skyZoneOf, type SkyZone } from '../../game/world/Levels'
import type { SkyPeak } from '../../game/world/Sky'
import { AMBER, ball, barrel, crate, DARK_STEEL, LIT, OAK, PINE, STEEL } from '../art/build'
import { crystals, hanging, waterfall } from '../art/geo'
import { limb, rock, tuft } from '../art/nature'
import { bayer, clamp, hex, mix, ramp, tone, type Painter, type Ramp } from '../art/Painter'
import { tint } from '../backgrounds/biomeKit'
import { rngOf } from '../backgrounds/bakeKit'
import { ivy, plant, type Mats } from '../destinations/kit'
import { Stage, type LiveDestination } from '../destinations/Stage'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'
import { cliffPine, gemOf, mistOf, skyAir, skyMats, skyTree, SNOW } from './skyKit'

/**
 * Las cimas del cielo: una meseta con su bosque en lo alto de un pilar de arenisca que baja a plomo hasta las nubes, con
 * bancos de estratos, chimeneas verticales, pinos agarrados a las repisas, lianas y saltos de agua. En las agujas, el
 * pilar se abre en un haz de columnas; en los jardines, la cima flota y le cuelgan las raíces.
 */

/** Fila del suelo dentro de la lámina, y cuánto pilar se pinta por debajo. */
export const PEAK_TOP = 126
export const PEAK_DEEP = 270
export const PEAK_H = PEAK_TOP + PEAK_DEEP
const G = PEAK_TOP
const WATER = ramp('#bfe6f2', 0.8, '#4a8ab8', '#ffffff')
/** Columnas que se pintan de cada vez. */
const SLICE = 44

interface Face {
  readonly w: number
  readonly m: Mats
  readonly zone: SkyZone
  readonly seed: number
  /** Bordes de los contrafuertes en los que se parte la pared (px desde la izquierda). */
  readonly cuts: readonly number[]
}

function face(w: number, m: Mats, zone: SkyZone, seed: number): Face {
  const r = rngOf(seed ^ 0x51a7)
  const cuts = [0]
  const [a, b] = zone === 'spires' ? [38, 78] : zone === 'floating' ? [30, 62] : [46, 104]
  for (let x = 0; ;) {
    x += a + r() * (b - a)
    if (x > w - a * 0.7) break
    cuts.push(Math.round(x))
  }
  cuts.push(w)
  return { w, m, zone, seed, cuts }
}

/** Lo que se mete la pared hacia dentro a `d` px bajo la cima. `s` = lado. */
function inset(p: Painter, f: Face, d: number, s: 0 | 1): number {
  const { zone, w, seed } = f
  const rough = (p.noise(s * 400 + 13, d, 17, seed + 3) - 0.5) * 11 + (p.noise(s * 400 + 57, d, 5, seed + 4) - 0.5) * 4
  // El labio de arriba es redondo y vuela un poco sobre el vacío.
  const lip = d < 7 ? (7 - d) * 0.9 : 0
  if (zone === 'floating') return lip + w * 0.47 * Math.pow(clamp(d / 232, 0, 1), 1.35) + rough * clamp(d / 30, 0, 1) * 1.5
  const step = Math.floor((d + hash(seed, s) * 40) / 52)
  const shelf = (hash(step, seed + s, 5) - 0.35) * 16 * clamp((d - 18) / 14, 0, 1)
  return lip + w * 0.075 * clamp((d - 10) / 60, 0, 1) + w * 0.05 * (d / PEAK_DEEP) + rough * clamp(d / 14, 0, 1) + shelf
}

/** La pared, por tajadas verticales: contrafuertes con su luz, grietas entre ellos y bancos de roca con repisas verdes. */
function* cliff(p: Stage, f: Face): Generator<void> {
  const { w, m, zone, seed, cuts } = f
  const strata = m.strata
  const bare = m.plant === 'ash' || m.plant === 'dry' || m.plant === 'salt'
  const left: number[] = []
  const right: number[] = []
  for (let d = 0; d < PEAK_DEEP; d++) {
    left.push(inset(p, f, d, 0))
    right.push(w - inset(p, f, d, 1))
  }
  // Las chimeneas entre contrafuertes serpentean un poco.
  const joint = cuts.map((c, j) => Array.from({ length: PEAK_DEEP }, (_, d) => (j === 0 || j === cuts.length - 1 ? c : c + (p.noise(j * 90 + 7, d, 19, seed + 8) - 0.5) * 12 * clamp(d / 24, 0, 1))))
  yield
  for (let x0 = -14; x0 < w + 14; x0 += SLICE) {
    for (let x = x0; x < Math.min(w + 14, x0 + SLICE); x++) {
      let near = 0
      while (near < cuts.length - 2 && x >= (cuts[near + 1] ?? w) + 8) near++
      for (let d = 0; d < PEAK_DEEP; d++) {
        const l0 = left[d] ?? 0
        const r0 = right[d] ?? w
        if (x < l0 || x > r0) continue
        // Contrafuerte en el que cae este punto.
        let i = Math.max(0, near - 1)
        while (i < cuts.length - 2 && x >= (joint[i + 1]?.[d] ?? w)) i++
        const tone0 = (hash(i, seed, 21) - 0.5) * 0.34
        const shift = hash(i, seed, 22) * 26
        const from = Math.max(joint[i]?.[d] ?? 0, l0)
        const to = Math.min(joint[i + 1]?.[d] ?? w, r0)
        const n = clamp(((x - from) / Math.max(6, to - from)) * 2 - 1, -1.2, 1.2)
        const gap = Math.min(x - from, to - x)
        // Entre aguja y aguja, el vacío; en lo demás, una chimenea en sombra.
        const inner = (x - from < to - x ? i > 0 : i < cuts.length - 2)
        const deep = 34 + hash(x - from < to - x ? i : i + 1, seed, 23) * 88
        const open = zone === 'spires' ? clamp((d - deep) / 46, 0, 1) * 9 : 0
        if (inner && gap < open) continue
        const y = G + d
        const edge = Math.min(x - l0, r0 - x)
        let l = -n * 0.62 + tone0 - 0.02 - d * 0.0012
        // Bancos: cada tanto, una junta oscura y la repisa que asoma debajo.
        const bed = d + shift + (p.noise(x, 3, 46, seed + 12) - 0.5) * 9
        const k = Math.floor(bed / 13)
        const q = bed - k * 13
        const thick = hash(k, i, seed + 31)
        if (thick > 0.34) {
          if (q < 1.2) l -= 0.62
          else if (q < 3.2) l += 0.34
        }
        // Grietas finas y grano de la arenisca.
        const vein = p.noise(x, y * 0.09, 6, seed + 14)
        if (vein < 0.2) l -= 0.42
        l += (p.noise(x, y, 4, seed + 15) - 0.5) * 0.46 + (p.fbm(x, y, 26, seed + 16) - 0.5) * 0.7
        if (inner && gap < 3.2 + open) l -= 0.75 * (1 - (gap - open) / 3.2)
        if (edge < 1.6) l -= 0.7
        let r: Ramp = strata ? (strata[((k % strata.length) + strata.length) % strata.length] ?? m.rock) : m.rock
        if (!strata && hash(k, seed, 33) < 0.22) l -= 0.16
        // Verde en las repisas y chorreones de musgo; nieve o sal en las que las tienen.
        const green = p.noise(x, k * 40, 15, seed + 41) + (bare ? -0.24 : 0) + (zone === 'jungle' ? 0.12 : zone === 'nests' ? -0.12 : 0) - d * 0.0008
        if (q > 0.6 && q < 2 + green * 5 && green > 0.52 && thick > 0.34) {
          r = m.plant === 'pine' || m.plant === 'salt' ? SNOW : m.turf
          l = l * 0.55 + 0.32 - q * 0.09
        } else if (!bare && p.fbm(x, y * 0.55, 21, seed + 43) > 0.63) {
          r = m.plant === 'pine' ? SNOW : m.leaf
          l = l * 0.8 - 0.12 + (hash(x, y, seed) - 0.5) * 0.5
        }
        p.put(x, y, tone(r, l))
      }
    }
    yield
  }
}

/** El suelo que se pisa: tierra y hierba (o nieve, arena, sal) que se derrama por el borde. */
function turf(p: Stage, f: Face): void {
  const { w, m, seed } = f
  const cap = m.plant === 'pine' || m.plant === 'salt' ? SNOW : m.turf
  for (let x = -9; x < w + 9; x++) {
    const e = Math.min(x + 9, w + 8 - x)
    const y0 = e < 9 ? Math.round(5 - Math.sqrt(Math.max(0, 81 - (9 - e) * (9 - e))) * 0.55) : 0
    const deep = 7 + p.noise(x, 0, 9, seed + 2) * 6 + (e < 16 ? (16 - e) * 0.5 : 0)
    const soil = deep + 4 + p.noise(x, 9, 14, seed + 6) * 5
    for (let d = Math.max(0, y0); d < soil; d++) {
      const grain = (hash(x, d, seed) - 0.5) * 0.5
      if (d < deep) p.put(x, G + d, tone(cap, 0.62 - ((d - y0) / deep) * 1.15 + p.relief(x, d, 7, seed) * 0.8 + grain))
      else p.put(x, G + d, tone(m.soil, 0.25 - (d - deep) * 0.14 + grain))
    }
    // Un filo claro justo donde pisan.
    if (y0 <= 0) p.put(x, G, tone(cap, 0.85 + (hash(x, 1, seed) - 0.5) * 0.4))
  }
}

/** Plataforma de tablones donde se posa el helicóptero, con sus luces, su manga de viento y el bidón de reserva. */
function pad(p: Stage, x: number): void {
  p.begin()
  p.area(x - 112, G - 6, x + 112, G + 4, (px, y) => {
    const e = Math.min(px - x + 112, x + 111 - px)
    if (y < G - 3) {
      if (e < G - 3 - y) return null
      const d = Math.abs(px - x)
      if ((d > 42 && d < 50) || d < 4) return tone(ramp('#ece3cd', 0.95, '#6a6a8e', '#ffffff'), 0.75)
      return tone(PINE, 0.55 - (px % 9 === 0 ? 0.9 : 0) + (p.noise(px * 2, y, 3, 4) - 0.5) * 0.5)
    }
    if (y < G) return Math.floor((px + y) / 9) % 2 ? tone(AMBER, 0.3) : tone(DARK_STEEL, -0.2)
    // Pies derechos que salvan el terreno.
    return px % 37 < 5 ? tone(OAK, 0.1 - (px % 37) * 0.14) : null
  })
  p.end({ ink: 0.6, shadow: 0.3 })
  for (const s of [-1, 1] as const) ball(p, x + s * 104, G - 8, 3, 3, LIT, { gloss: 1 })
  barrel(p, x - 138, G + 1, 13, 21, AMBER, { hoops: STEEL })
  crate(p, x - 128, G + 1, 19, 15, PINE, 6)
}

/** Pinta una cima por pasos. `site`: x del hallazgo, para no taparlo. */
export function* peakSteps(biome: PlayableBiomeId, tier: number, k: SkyPeak, phase: DayPhase): Generator<void, LiveDestination> {
  const m = skyMats(biome)
  const zone = skyZoneOf(tier)
  const { w, seed } = k
  const f = face(w, m, zone, seed)
  const p = new Stage(w, false, PEAK_H, G)
  const r = rngOf(seed)
  const x0 = k.x - w / 2
  const site = k.site - x0
  const home = k.kind === 'camp'
  const deck = home ? w / 2 + SKY.pad : -999
  // Lo que cuelga por detrás del borde: raíces de la isla flotante.
  yield* cliff(p, f)
  turf(p, f)
  yield
  if (zone === 'floating') {
    // Raíces que siguen buscando el suelo, y cristales de los que tiran de la roca hacia arriba.
    const under = (x: number): number => {
      let d = PEAK_DEEP - 1
      while (d > 8 && !p.has(x, G + d)) d--
      return G + d
    }
    for (let i = 0; i < 17; i++) {
      const x = w * (0.1 + (i / 16) * 0.8) + (r() - 0.5) * 24
      const y = under(x) - 7
      const len = 16 + r() * r() * 74
      const bend = (r() - 0.5) * 18
      limb(p.hang, [[x, y], [x + bend, y + len * 0.4], [x + bend * 0.4, y + len * 0.75], [x + bend * 1.3, y + len]], 2.4 + r() * 2.4, 0.8, m.bark, seed + i, { bark: 0.7 })
      if (r() < 0.5) limb(p.hang, [[x + bend, y + len * 0.4], [x + bend + (r() - 0.5) * 26, y + len * 0.72]], 1.6, 0.7, m.bark, seed + i + 40)
    }
    for (let i = 0; i < 7; i++) {
      const x = w * (0.18 + i * 0.107) + (r() - 0.5) * 30
      crystals(p, x, under(x) - 8 - r() * 40, 15 + r() * 14, gemOf(m), seed + i, 4)
    }
    yield
  }

  // Bosque de la cima: detrás de la gente, dejando despejado el hallazgo.
  const crowded = zone === 'jungle' ? 1 : zone === 'clouds' ? 0.8 : zone === 'floating' ? 0.85 : zone === 'spires' ? 0.7 : 0.45
  const sparse = m.plant === 'dry' || m.plant === 'ash' || m.plant === 'salt' ? 1.5 : 1
  const rigid = m.plant === 'salt' || m.plant === 'ash'
  const from = p.back
  for (let x = 14 + r() * 22; x < w - 10; x += (34 + r() * 40) * sparse / crowded) {
    const near = Math.abs(x - site)
    if (near < 74) continue
    const end = Math.min(x, w - x)
    const h = (near < 130 ? 46 : 62) + r() * (end < 40 ? 16 : 34)
    skyTree(rigid ? p : from, m, zone, x, G + 1, h, Math.floor(r() * 9999))
    yield
  }
  // Peñas, matas y hierbas altas entre los troncos.
  for (let x = 26 + r() * 40; x < w - 20; x += 70 + r() * 90) if (Math.abs(x - site) > 90 && Math.abs(x - deck) > 140) rock(p, x, G + 2, 9 + r() * 12, 9 + r() * 17, m.rock, Math.floor(r() * 999), { cap: m.cap, facet: 6 })
  yield
  if (home) pad(p, deck)
  for (let x = 6 + r() * 12; x < w - 4; x += 15 + r() * 26) {
    if (Math.abs(x - deck) < 118 || Math.abs(x - site) < 66) continue
    if (r() < 0.45) plant(p, m, x, G + 1, 8 + r() * 9, Math.floor(r() * 999))
    else if (m.plant !== 'salt' && m.plant !== 'ash') tuft(p.front, x, G + 1, 7 + r() * 9, 6, m.turf, Math.floor(r() * 999))
  }
  yield

  // En la pared: pinos agarrados a las repisas, matas y lianas que cuelgan del borde.
  const steep = zone === 'floating' ? 90 : PEAK_DEEP - 40
  const many = Math.round((w / 74) * crowded / sparse)
  for (let i = 0; i < many; i++) {
    const d = 34 + r() * (steep - 34)
    const s = r() < 0.5 ? 0 : 1
    const out = r() < 0.45
    const e = inset(p, f, d, s)
    const x = out ? (s === 0 ? e + 3 : w - e - 3) : 30 + r() * (w - 60)
    if (!p.has(x, G + d) || !p.has(x + (s === 0 ? 3 : -3), G + d + 2)) continue
    if (m.plant !== 'ash' && m.plant !== 'salt') cliffPine(p, x, G + d, 22 + r() * 22, out ? (s === 0 ? -1 : 1) : r() < 0.5 ? 1 : -1, m.leaf, m.bark, Math.floor(r() * 9999), m.plant === 'pine' ? SNOW : undefined)
    else if (m.plant === 'salt') crystals(p, x, G + d, 13 + r() * 12, m.leaf, Math.floor(r() * 999), 4)
    if (i % 3 === 2) yield
  }
  if (sparse === 1) for (let i = 0; i < w / 26; i++) {
    const s = r()
    const x = s < 0.3 ? 2 + r() * 40 : s < 0.6 ? w - 2 - r() * 40 : r() * w
    ivy(p, x, G + 7 + r() * 5, 18 + r() * (zone === 'jungle' || zone === 'floating' ? 74 : 40), m.leaf, Math.floor(r() * 999))
  }
  else if (m.plant === 'pine') hanging(p, 6, w - 6, () => G + 11, 15, SNOW, seed, 9, { ink: 0.3, shadow: 0 })
  yield
  // Saltos de agua: siempre en los manantiales, a veces en los demás.
  const wet = m.plant !== 'dry' && m.plant !== 'ash' && m.plant !== 'salt'
  const spill = zone === 'floating' ? 0.55 : zone === 'jungle' ? 0.4 : 0.18
  for (const s of [0, 1] as const) {
    if (!(k.kind === 'spring' ? s === (site < w / 2 ? 0 : 1) || r() < spill : wet && r() < spill)) continue
    const x = s === 0 ? 24 + r() * 34 : w - 24 - r() * 34
    waterfall(p, x, G + 3, G + (zone === 'floating' ? 150 : PEAK_DEEP - 6), 11 + r() * 7, WATER, seed + s)
    p.life.push(motion('mist', x - 26, G + (zone === 'floating' ? 130 : 210), 52, 30, '#ffffff', { s: 3 + s, z: 2 }))
  }
  if (m.plant !== 'ash') p.life.push(motion('bird', w * 0.2, 10, w * 0.6, 34, '#ffffff', { c2: '#5a6a7e', s: (seed % 19) + 1, z: 0 }))
  yield

  // La hora del día, y cuanto más abajo, más metido en la bruma.
  const air = skyAir(biome)
  const haze = 0.05 + tier * 0.01
  for (const q of p.sheets) {
    tint(q, air, phase, haze)
    yield
  }
  const mist = mistOf(biome, phase)
  for (let y = G + 26; y < PEAK_H; y += 40) {
    for (const q of [p as Painter, p.hang]) q.glaze(-40, y, w + 80, Math.min(40, PEAK_H - y), mist, (gx, gy) => clamp((gy - G - 26) / (PEAK_DEEP - 60), 0, 1) * 0.86 + (bayer(gx, gy) - 0.5) * 0.05)
    yield
  }
  if (home) {
    const night = phase === 'night'
    for (const s of [-1, 1] as const) {
      p.glow(deck + s * 104, G - 8, night ? 26 : 10, night ? 20 : 8, [159, 245, 208], night ? 0.5 : 0.28)
      if (night) p.life.push(motion('glow', deck + s * 104, G - 8, 40, 28, '#8ff5c8', { s: s + 5, z: 2 }))
    }
  }
  yield
  return yield* p.finishSteps()
}

/** Color con el que se dibujan hilos y tablas de un puente a esa hora. */
export const lineOf = (c: Ramp, l: number, phase: DayPhase): string => hex(phase === 'night' ? mix(tone(c, l), [14, 20, 48], 0.55) : tone(c, l))
