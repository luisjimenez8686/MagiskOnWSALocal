import { GAME_HEIGHT, SKY } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { isSea, type PlayableBiomeId, type SeaBiomeId } from '../../game/world/biomes'
import { skyZoneOf, type SkyZone } from '../../game/world/Levels'
import { crystals } from '../art/geo'
import { clump, sky } from '../art/nature'
import { bayer, clamp, hex, LX, LY, LZ, mix, Painter, ramp, rgb, tone, type Rand, type Ramp, type RGB } from '../art/Painter'
import { CLOUD, tint } from '../backgrounds/biomeKit'
import { rngOf } from '../backgrounds/bakeKit'
import { RECIPES } from '../backgrounds/biomes'
import type { Mats } from '../destinations/kit'
import { hash } from '../sprites/dino/Raster'
import { cliffPine, gemOf, mistOf, skyAir, skyMats, SNOW, stopsAt, vine } from './skyKit'

/**
 * Lo que se ve detrás de los pilares en cada altura —cielo, dos planos de torres de roca y mares de nubes— y la capa de
 * nubes que se atraviesa de una a otra. Todo sale de la semilla de la isla: cada altura tiene su propio horizonte.
 */

/** Anchos de las láminas que se repiten; distintos, para que nunca coincidan. */
export const FAR_W = 1120
export const MID_W = 1440
export const CLOUD_W = 960
export const SKY_W = 480
/** Cuánto acompañan a la vista los planos de torres, a los lados y en vertical. */
export const FAR_K = { x: 0.07, y: 0.12 } as const
export const MID_K = { x: 0.22, y: 0.3 } as const
/** Fila de cada lámina de torres en la que empieza su mar de nubes. */
export const SEA_FAR = 92
export const SEA_MID = 104
/** Capa de nubes bajo cada altura: dónde empieza y acaba (px desde su suelo) y altura de la lámina. */
export const DECK = { lo: -350, hi: -110 } as const
export const DECK_H = DECK.hi - DECK.lo
/** Altura de la vista, respecto del suelo de un nivel, a la que solo se ven nubes: ahí se cambia de paisaje. */
export const SWAP = -282
/** Hasta dónde suben el agua de la Laguna y las paredes de la Sima (px sobre la isla): después, el aire libre. */
export const RIMS: Readonly<Partial<Record<PlayableBiomeId, number>>> = { coral_lagoon: 196, twilight_deep: 620, geothermal_rift: 548 }
export const VEIL_W = 640

export interface SkyScene {
  readonly sky: HTMLCanvasElement
  /** Sol o luna. */
  readonly disc: HTMLCanvasElement
  readonly far: HTMLCanvasElement
  readonly mid: HTMLCanvasElement
}
export interface SkyClouds {
  readonly deck: HTMLCanvasElement
  readonly seaFar: HTMLCanvasElement
  readonly seaNear: HTMLCanvasElement
  readonly wisps: readonly HTMLCanvasElement[]
  /** Color del cuerpo de la nube, para rellenar por debajo. */
  readonly body: string
}

// ---------------------------------------------------------------- torres del fondo

interface SpireO {
  /** Tamaño del detalle: 1 en el plano medio, menos a lo lejos. */
  readonly k: number
  readonly zone: SkyZone
  /** Sin cumbre a la vista: el fuste sigue hacia arriba. */
  readonly shaft?: boolean
}

function spire(p: Painter, cx: number, top: number, base: number, w: number, m: Mats, seed: number, o: SpireO): void {
  const { k, zone } = o
  const adrift = zone === 'floating' && !o.shaft
  const long = adrift ? Math.min(base - top, w * (0.8 + hash(seed, 3) * 0.5)) : base - top
  const ribs = Math.max(2, Math.round(w / (13 + 9 * k)))
  const bare = m.plant === 'ash' || m.plant === 'dry' || m.plant === 'salt'
  const green = (bare ? -0.3 : 0) + (zone === 'jungle' ? 0.1 : zone === 'nests' ? -0.1 : 0)
  const cap = m.plant === 'pine' || m.plant === 'salt' ? SNOW : m.leaf
  for (let y = Math.max(0, Math.floor(top)); y < Math.min(p.h, top + long); y++) {
    const d = y - top
    const body = adrift ? 1 - Math.pow(d / long, 1.4) : (0.9 + 0.1 * Math.cos(d * 0.02 + seed)) * (o.shaft ? 1 : clamp(0.72 + d * 0.05, 0, 1)) + d * 0.0006
    const l0 = cx - (w / 2) * body + (p.noise(seed * 7 + 11, d, 9 + 9 * k, seed) - 0.5) * 9 * k
    const r0 = cx + (w / 2) * body + (p.noise(seed * 7 + 71, d, 9 + 9 * k, seed + 1) - 0.5) * 9 * k
    const bed = d + hash(seed, 9) * 9
    for (let x = Math.ceil(l0); x <= r0; x++) {
      const u = ((x - l0) / Math.max(1, r0 - l0)) * 2 - 1
      const v = (u * 0.5 + 0.5) * ribs + (p.noise(x + seed * 31, d, 22 * k + 8, seed + 2) - 0.5) * 0.7
      const f = v - Math.floor(v)
      const j = Math.floor(v)
      let l = -u * 0.46 - (f * 2 - 1) * 0.36 + (hash(j, seed, 4) - 0.5) * 0.34
      if (f < 0.12) l -= 0.5
      const step = 7 + 5 * k
      const q = (bed + hash(j, seed, 6) * 8) % step
      const row = Math.floor((bed + hash(j, seed, 6) * 8) / step)
      if (q < 1 && hash(row, j, seed) > 0.4) l -= 0.45
      l += (p.noise(x, y, 4 + 2 * k, seed + 5) - 0.5) * 0.5
      let r: Ramp = m.strata ? (m.strata[row % m.strata.length] ?? m.rock) : m.rock
      if (p.fbm(x + seed * 13, y * 0.6, 15 * k + 6, seed + 7) + green - d * 0.0006 > 0.6) {
        r = cap
        l = l * 0.8 + 0.05
      }
      p.put(x, y, tone(r, l))
    }
  }
  if (o.shaft) return
  // Copa: bosque visto de lejos, con algún pino que se recorta contra el cielo.
  if (bare) {
    const top0 = m.plant === 'salt' ? SNOW : (m.cap ?? m.soil)
    for (let x = -w / 2; x < w / 2; x++) for (let d = 0; d < 2 + p.noise(x + cx, 0, 5, seed) * 4 * k; d++) p.put(cx + x * 0.86, top + d - 1, tone(top0, 0.5 - d * 0.16))
    if (m.plant === 'dry' && k > 0.7) cliffPine(p, cx + (hash(seed, 8) - 0.5) * w * 0.5, top + 1, 17 + hash(seed, 12) * 12, seed % 2 ? 1 : -1, m.leaf, m.bark, seed)
    return
  }
  const n = Math.max(2, Math.round(w / (15 * k + 4)))
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    const x = cx + (t - 0.5) * w * 0.98
    const rx = (7 + hash(i, seed, 14) * 7) * k + 2
    clump(p, x, top + 1 - hash(i, seed, 15) * 3 * k, rx, rx * 0.62, m.leaf, seed + i, { leaf: 3, end: { ink: 0.4 * k, shadow: 0.15 } })
  }
  for (let i = 0; i < (k > 0.7 ? 1 + Math.floor(w / 46) : 1); i++) {
    const x = cx + (hash(i, seed, 16) - 0.5) * w * 0.86
    cliffPine(p, x, top - 1, (15 + hash(i, seed, 17) * 15) * (0.45 + k * 0.55), x < cx ? -1 : 1, m.leaf, m.bark, seed + i * 5, m.plant === 'pine' ? SNOW : undefined)
  }
  if (k > 0.7) {
    for (let i = 0; i < 2; i++) {
      const s = hash(i, seed, 18) < 0.5 ? -1 : 1
      const d = 16 + hash(i, seed, 19) * Math.min(60, long * 0.5)
      if (!adrift) cliffPine(p, cx + s * (w / 2 - 3), top + d, 13 + hash(i, seed, 20) * 9, s as 1 | -1, m.leaf, m.bark, seed + i * 9, m.plant === 'pine' ? SNOW : undefined)
    }
    if (adrift) for (let i = 0; i < 4; i++) vine(p, cx + (hash(i, seed, 23) - 0.5) * w * 0.8, top + 5, 14 + hash(i, seed, 24) * 26, m.leaf, seed + i)
  }
}

interface Row {
  readonly w: number
  readonly h: number
  readonly k: number
  readonly tops: readonly [number, number]
  readonly wide: readonly [number, number]
  readonly gap: readonly [number, number]
  /** Fila en la que asoma el mar de nubes: al pie, las torres se pierden en él. */
  readonly sea?: number
}

/** Un plano de torres: se pintan de una en una, luego la hora del día y por último la bruma que sube desde abajo. */
function* row(biome: PlayableBiomeId, zone: SkyZone, seed: number, phase: DayPhase, o: Row, haze: number, shaft: boolean): Generator<void, HTMLCanvasElement> {
  const m = skyMats(biome)
  const p = new Painter(o.w, o.h, true)
  const r = rngOf(seed)
  const slim = zone === 'spires' ? 0.55 : zone === 'nests' ? 1.25 : zone === 'floating' ? 1.1 : 1
  for (let x = r() * 60; x < o.w - 40;) {
    // De vez en cuando, un haz de agujas de distinta altura muy juntas.
    const bunch = zone === 'floating' ? 1 : r() < (zone === 'spires' ? 0.7 : 0.3) ? 2 + Math.floor(r() * 3) : 1
    const lift = r()
    for (let i = 0; i < bunch; i++) {
      const w = (o.wide[0] + r() * (o.wide[1] - o.wide[0])) * slim * (bunch > 1 ? 0.7 : 1)
      const top = shaft ? 0 : o.tops[0] + (o.tops[1] - o.tops[0]) * clamp(lift * 0.75 + r() * 0.35, 0, 1)
      spire(p, x + w / 2, top, zone === 'floating' && !shaft ? top + w * 1.4 : o.h, w, m, Math.floor(r() * 9000) + 1, { k: o.k, zone, shaft })
      x += w * (bunch > 1 ? 0.82 : 1)
      yield
    }
    x += o.gap[0] + r() * (o.gap[1] - o.gap[0])
  }
  tint(p, skyAir(biome), phase, haze)
  yield
  const mist = mistOf(biome, phase)
  const y0 = o.tops[0]
  const foot = o.sea ?? o.h
  p.glaze(0, 0, o.w, o.h, mist, (x, y) => (shaft ? 0.16 : clamp((y - y0 - 20) / (o.h - y0 - 20), 0, 1) * 0.7 + Math.pow(clamp((y - foot + 34) / 44, 0, 1), 1.5) * 0.6) + (bayer(x, y) - 0.5) * 0.05)
  yield
  return p.canvas()
}

// ---------------------------------------------------------------- cielo

const SUN: Readonly<Record<DayPhase, { r: number; y: number; c: RGB; halo: RGB; a: number }>> = {
  dawn: { r: 9, y: 78, c: rgb('#fff0d0'), halo: rgb('#ffc2a0'), a: 0.6 },
  day: { r: 8, y: 46, c: rgb('#fffdf0'), halo: rgb('#fff6cc'), a: 0.55 },
  dusk: { r: 13, y: 84, c: rgb('#ffe2a0'), halo: rgb('#ff8a5a'), a: 0.7 },
  night: { r: 10, y: 48, c: rgb('#eef2ff'), halo: rgb('#8fa8e8'), a: 0.34 },
}
export const DISC = 150

/** Sol o luna con su halo, en su propia lámina: no se repite. */
export function discArt(phase: DayPhase): HTMLCanvasElement {
  const s = SUN[phase]
  const p = new Painter(DISC, DISC)
  const c = DISC / 2
  p.area(0, 0, DISC, DISC, () => null)
  for (let y = 0; y < DISC; y++) for (let x = 0; x < DISC; x++) {
    const d = Math.hypot(x - c, y - c)
    const g = Math.pow(clamp(1 - d / c, 0, 1), 2.4) * s.a
    if (g > 0.01) p.put(x, y, s.halo, clamp(g + (bayer(x, y) - 0.5) * 0.03, 0, 1))
  }
  const crater = ramp('#dfe6fa', 0.8, '#8a9acc', '#ffffff')
  p.area(c - s.r, c - s.r, c + s.r + 1, c + s.r + 1, (x, y) => {
    if (Math.hypot(x - c, y - c) > s.r) return null
    if (phase !== 'night') return s.c
    const dark = Math.hypot(x - c + 3, y - c + 2) < 3 || Math.hypot(x - c - 4, y - c - 3) < 2 || Math.hypot(x - c - 1, y - c + 5) < 1.6
    return tone(crater, dark ? -0.15 : 0.55 - (x - c) * 0.05)
  })
  return p.canvas()
}
export const discY = (phase: DayPhase): number => SUN[phase].y

const STARS = ['#ffffff', '#fef3c7', '#bfdbfe', '#fbcfe8'].map(rgb)

function skyArt(biome: PlayableBiomeId, tier: number, seed: number, phase: DayPhase): HTMLCanvasElement {
  const p = new Painter(SKY_W, GAME_HEIGHT, true)
  // Entre la isla y las nubes es el mismo cielo que arriba: así, al salir de ellas, no cambia de golpe.
  const stops = stopsAt(biome, phase, Math.max(0, tier))
  const low = tier < 0 ? GAME_HEIGHT + 16 : 134
  sky(p, stops, low, 30)
  if (low < GAME_HEIGHT) p.rect(0, low, SKY_W, GAME_HEIGHT - low, stops[stops.length - 1]?.[1] ?? [255, 255, 255])
  const r = rngOf(seed ^ 0x77)
  const n = phase === 'night' ? 60 + tier * 26 : tier >= 3 ? 12 + (tier - 3) * 16 : 0
  for (let i = 0; i < n; i++) {
    const y = 8 + r() * r() * 96
    p.put(r() * SKY_W, y, STARS[Math.floor(r() * STARS.length)] ?? [255, 255, 255], (0.35 + r() * 0.65) * (phase === 'night' ? 1 : 0.4) * clamp(1.2 - y / 100, 0, 1))
  }
  if (phase === 'night' && tier === 4) {
    // En lo más alto, la Vía Láctea.
    for (let x = 0; x < SKY_W; x++) {
      const y = 50 + Math.sin((x / SKY_W) * Math.PI * 2) * 17
      for (let d = -13; d <= 13; d++) {
        const a = (1 - Math.abs(d) / 13) * (0.1 + 0.32 * p.fbm(x, y + d, 14, 3))
        p.put(x, y + d, d > 2 ? rgb('#a88ad8') : rgb('#c8d8ff'), a)
        if (hash(x, d, 5) > 0.968) p.put(x, y + d, [255, 255, 255], 0.75)
      }
    }
  }
  return p.canvas()
}

/** Paisaje de una altura por pasos. `tier` −1 = el tramo entre la isla y las primeras nubes: solo se ven los fustes. */
export function* sceneSteps(biome: PlayableBiomeId, tier: number, isle: number, phase: DayPhase): Generator<void, SkyScene> {
  const seed = (Math.imul(isle ^ 0x5bd1e995, 0x01000193) + (tier + 2) * 7919) >>> 0
  const img = skyArt(biome, tier, seed, phase)
  yield
  const disc = discArt(phase)
  yield
  if (tier < 0) {
    const far = yield* row(biome, 'spires', seed, phase, { w: FAR_W, h: 240, k: 0.55, tops: [0, 0], wide: [34, 66], gap: [30, 110] }, 0.6, true)
    const mid = yield* row(biome, 'jungle', seed + 5, phase, { w: MID_W, h: 380, k: 1, tops: [0, 0], wide: [64, 124], gap: [150, 330] }, 0.3, true)
    return { sky: img, disc, far, mid }
  }
  const zone = skyZoneOf(tier)
  const lone = zone === 'floating'
  const far = yield* row(biome, zone, seed, phase, { w: FAR_W, h: 180, k: 0.5, tops: lone ? [30, 80] : [30, 82], wide: lone ? [30, 66] : [15, 36], gap: lone ? [40, 130] : [2, 40], sea: SEA_FAR }, 0.52, false)
  const mid = yield* row(biome, zone, seed + 5, phase, { w: MID_W, h: 236, k: 1, tops: lone ? [40, 88] : [30, 92], wide: lone ? [72, 140] : [36, 82], gap: lone ? [120, 280] : [34, 170], sea: SEA_MID }, 0.24, false)
  return { sky: img, disc, far, mid }
}

// ---------------------------------------------------------------- nubes

/** Una bola de nube: iluminada por arriba, se funde con el cuerpo por abajo. */
function puff(p: Painter, cx: number, cy: number, rad: number, r: Ramp, low: number, seed: number, a = 1): void {
  for (let y = Math.ceil(cy - rad * 1.1); y <= cy + rad; y++) for (let x = Math.ceil(cx - rad * 1.1); x <= cx + rad * 1.1; x++) {
    const dx = (x - cx) / rad
    const dy = (y - cy) / rad
    const d = dx * dx + dy * dy + (p.noise(x, y, 5, seed) - 0.5) * 0.24
    if (d > 1) continue
    const l = dx * LX + dy * LY + Math.sqrt(1 - Math.max(0, d)) * LZ
    const k = clamp((dy + 0.25) / 0.9, 0, 1)
    p.put(x, y, tone(r, (l * 1.05 - 0.05) * (1 - k) + low * k + (bayer(x, y) - 0.5) * 0.28), a * clamp((1 - d) * 7, 0.25, 1))
  }
}

function* bank(p: Painter, r: Rand, y: number, rad: readonly [number, number], c: Ramp, low: number): Generator<void> {
  const w = p.w
  let work = 0
  for (let x = 0; x < w;) {
    const q = rad[0] + r() * r() * (rad[1] - rad[0])
    puff(p, x, y - q * (0.1 + r() * 0.45), q, c, low, Math.floor(r() * 99))
    x += q * (0.62 + r() * 0.4)
    work += q * q
    if (work < 5200) continue
    work = 0
    yield
  }
}

/** Mar de nubes: `h` px de alto, con las crestas arriba y el cuerpo macizo abajo. */
function* sea(c: Ramp, seed: number, h: number, rad: readonly [number, number], rows: number): Generator<void, HTMLCanvasElement> {
  const p = new Painter(CLOUD_W, h, true)
  const r = rngOf(seed)
  const top = rad[1] * 1.5
  for (let i = 0; i < rows; i++) {
    yield* bank(p, r, top + (i / rows) * (h - top) * 0.8, [rad[0] * (0.7 + i * 0.16), rad[1] * (0.7 + i * 0.16)], c, 0.1 - i * 0.05)
    yield
  }
  for (let y = Math.floor(top); y < h; y++) for (let x = 0; x < CLOUD_W; x++) if (p.alpha(x, y) < 1) p.put(x, y, tone(c, -0.05 + (p.fbm(x, y * 2, 30, seed) - 0.5) * 0.7))
  return p.canvas()
}

export function* cloudSteps(biome: PlayableBiomeId, phase: DayPhase): Generator<void, SkyClouds> {
  // Las nubes cogen algo del color del horizonte de la isla.
  const air = skyAir(biome).sky[phase]
  const near = rgb(air[air.length - 1]?.[1] ?? '#ffffff')
  const c = CLOUD[phase].map((q, i) => mix(q, near, i < 3 ? 0.2 : 0.12)) as unknown as Ramp
  const deck = new Painter(CLOUD_W, DECK_H, true)
  const r = rngOf(0x3d1)
  for (let i = 0; i < 9; i++) {
    yield* bank(deck, r, 44 + i * 18, [15, 38], c, 0.02 - i * 0.07)
    yield
  }
  // Por abajo se deshilacha.
  for (let y = 60; y < DECK_H; y++) {
    if (y % 24 === 0) yield
    const end = clamp((y - DECK_H + 74) / 74, 0, 1)
    for (let x = 0; x < CLOUD_W; x++) {
      if (deck.alpha(x, y) >= 1) continue
      const n = deck.fbm(x, y * 1.6, 34, 5)
      deck.put(x, y, tone(c, -0.12 - end * 0.35 + (n - 0.5) * 0.9 + (bayer(x, y) - 0.5) * 0.2), clamp((n + 0.62 - end * 1.35) * 5, 0, 1))
    }
  }
  yield
  const body = deck.canvas()
  yield
  const seaFar = yield* sea(c, 0x91, 70, [4, 10], 4)
  const seaNear = yield* sea(c, 0x52, 110, [8, 20], 5)
  const wisps: HTMLCanvasElement[] = []
  for (let i = 0; i < 4; i++) {
    const w = 150 + i * 46
    const q = new Painter(w, 62)
    const n = 9 + i * 3
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n
      const s = Math.sin(t * Math.PI)
      puff(q, 24 + t * (w - 48) + (r() - 0.5) * 8, 42 - s * 9 * r(), 8 + s * (9 + r() * 10), c, -0.15, k + i * 20, 0.85)
    }
    // Vientre plano y deshecho.
    q.clear((x, y) => y > 46 + q.noise(x, i, 9, 3) * 10)
    wisps.push(q.canvas())
    yield
  }
  return { deck: body, seaFar, seaNear, wisps, body: hex(tone(c, -0.05)) }
}

// ---------------------------------------------------------------- lo que hay antes de salir al aire

/** El agua por encima de la escena, hasta la superficie: haces de luz, brillos en el techo y burbujas. */
function* water(biome: SeaBiomeId, phase: DayPhase): Generator<void, HTMLCanvasElement> {
  const rim = RIMS[biome] ?? 0
  const h = rim + 40
  const p = new Painter(VEIL_W, h, true)
  const deep = rgb(RECIPES[biome].sky[phase][0]?.[1] ?? '#0f4a7a')
  const lit = mix(deep, phase === 'night' ? rgb('#4a86b8') : phase === 'day' ? rgb('#e2fff4') : rgb('#fff0c8'), phase === 'night' ? 0.5 : 0.62)
  const dark = mix(deep, phase === 'night' ? rgb('#04101f') : phase === 'day' ? rgb('#1a86a8') : rgb('#7a3a78'), 0.34)
  for (let y0 = 0; y0 < h; y0 += 32) {
    p.area(0, y0, VEIL_W, Math.min(h, y0 + 32), (x, y) => {
      const u = clamp(y / (rim - 124), 0, 1)
      // Más oscura a media agua y clara junto a la superficie; abajo se une con la escena.
      const t = u < 0.55 ? u / 0.55 : 1 - (u - 0.55) / 0.45
      const q = Math.round(clamp(t * 14 + bayer(x, y) - 0.5, 0, 14)) / 14
      const base = mix(u < 0.55 ? lit : deep, dark, u < 0.55 ? 0.25 + q * 0.75 : q)
      // Haces inclinados que se abren al bajar, y la red de brillos de la superficie.
      const s = x + y * 0.5
      const ray = clamp(p.noise(s, 0, 34, 5) * 0.8 + p.noise(s, 0, 11, 6) * 0.45 - 0.56, 0, 1) * (1 - u * 0.8)
      const net = clamp(1 - Math.abs(p.noise(x + y * 1.6, y * 3.2, 15, 7) - 0.5) * 9, 0, 1) * clamp(1 - y / 34, 0, 1)
      return mix(base, lit, clamp(ray * 1.9 + net * 0.75, 0, 0.92))
    })
    yield
  }
  for (let i = 0; i < 70; i++) {
    const x = hash(i, 1, 9) * VEIL_W
    const y = 12 + hash(i, 2, 9) * (rim - 30)
    const r = hash(i, 3, 9) > 0.7 ? 2 : 1
    p.rect(x, y, r, r, mix(lit, [255, 255, 255], 0.5), 0.55)
  }
  // El filo del agua: blanco arriba, con la sombra de la ola debajo.
  for (let x = 0; x < VEIL_W; x++) {
    p.put(x, 0, [255, 255, 255], phase === 'night' ? 0.55 : 0.95)
    p.put(x, 1, mix(lit, [255, 255, 255], 0.6))
    p.put(x, 2, mix(lit, dark, 0.55), 0.8)
    p.put(x, 3, mix(lit, dark, 0.3), 0.6)
  }
  return p.canvas()
}

/** Las paredes de la Sima hasta la boca por la que se sale: roca oscura con cristales encendidos y helechos en el borde. */
function* chasm(phase: DayPhase): Generator<void, HTMLCanvasElement> {
  const rim = RIMS.geothermal_rift ?? 0
  const h = rim + 40
  const p = new Painter(VEIL_W, h, true)
  const m = skyMats('geothermal_rift')
  const deep = rgb(RECIPES.geothermal_rift.sky[phase][0]?.[1] ?? '#1a1026')
  const r = rngOf(0x5a1)
  const F = { tilt: 0, crack: false }
  const edge = (x: number): number => 34 - p.noise(x, 0, 80, 3) * 30 - (p.noise(x, 5, 17, 4) - 0.5) * 12
  for (let x0 = 0; x0 < VEIL_W; x0 += 32) {
    for (let x = x0; x < x0 + 32; x++) {
      const e = edge(x)
      const slope = edge(x + 1) - edge(x - 1)
      for (let y = Math.ceil(e); y < h; y++) {
        const d = y - e
        const big = p.fbm(x, y * 0.7, 80, 8)
        p.facet(x, y, 17, 12, F)
        const l = F.tilt * 0.4 - (F.crack ? 0.45 : 0) + (big - 0.5) * 1.6 + slope * 0.12 - 0.12
        const g = d < 7 + p.noise(x, 9, 9, 2) * 9
        p.put(x, y, mix(tone(g ? m.turf : m.rock, g ? 0.5 - d * 0.05 : l), deep, clamp(0.12 + (d / rim) * 0.86, 0, 0.96)))
      }
    }
    yield
  }
  if (phase !== 'day') p.grade(phase === 'night' ? [0.7, 0.5, 0.55, 0.75, 0, 2, 10] : [0.95, 0.96, 0.8, 0.82, 12, 4, 14], [0, 0, 0], 0)
  yield
  const gem = gemOf(m)
  for (let i = 0; i < 26; i++) {
    const x = r() * VEIL_W
    const y = 90 + r() * (rim - 120)
    const c = i % 3 === 0 ? ramp('#d86af0', 1, '#4a1a7a', '#fff0ff') : gem
    crystals(p, x, y, 11 + r() * 17, c, i, 4)
    p.glow(x, y - 7, 34, 28, i % 3 === 0 ? [216, 106, 240] : [120, 220, 255], 0.34)
    if (i % 5 === 4) yield
  }
  for (let i = 0; i < 46; i++) {
    const x = r() * VEIL_W
    vine(p, x, edge(x) + 5, 16 + r() * 60, m.leaf, i)
  }
  return p.canvas()
}

/** Lo que se cruza antes del aire libre: agua o roca; en las demás islas, nada. */
export function* veilSteps(biome: PlayableBiomeId, phase: DayPhase): Generator<void, HTMLCanvasElement | null> {
  if (isSea(biome)) return yield* water(biome, phase)
  if (biome === 'geothermal_rift') return yield* chasm(phase)
  return null
}

/** Altura de la lámina de torres del tramo de salida que se está viendo, y de las de un nivel. */
export const sceneTop = (tier: number, view: number, k: number, h: number): number =>
  tier < 0 ? Math.round(GAME_HEIGHT - h + Math.min(h - GAME_HEIGHT, view * k)) : Math.round((view - (SKY.base + SKY.step * tier)) * k)
