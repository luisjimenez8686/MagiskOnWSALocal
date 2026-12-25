import type { DayPhase } from '../../game/world/DayNightSystem'
import type { PlayableBiomeId } from '../../game/world/biomes'
import { cloud, mass, sky } from '../art/nature'
import { column } from '../art/geo'
import { bayer, clamp, mix, Painter, ramp, rgb, tone, type RGB, type Ramp } from '../art/Painter'
import { fadeTop } from '../backgrounds/bakeKit'
import { CLOUD, gradePhase, SKY } from '../backgrounds/biomeKit'
import type { Mats } from '../destinations/kit'
import { skyMats, skyTree } from '../sky/skyKit'
import { hash } from '../sprites/dino/Raster'
import { GAME_HEIGHT } from '../../game/config'

/** (L5·3) Mar, cielo e islas de la travesía. Todo se repite cada `SEA_W` px y se desliza por planos. */
export const SEA_W = 480
export const HORIZON = 92
const DEEP: Readonly<Record<DayPhase, Ramp>> = {
  dawn: ramp('#6fa6c4', 0.95, '#3a4486', '#ffe6d8'),
  day: ramp('#2f9ccb', 1, '#10407c', '#eaffff'),
  dusk: ramp('#7a5f9a', 1, '#2c1c5a', '#ffd0a0'),
  night: ramp('#1f3a70', 0.9, '#070d2a', '#b8d0ff'),
}

/** Cielo con sus nubes altas. */
export function voyageSky(phase: DayPhase): HTMLCanvasElement {
  const p = new Painter(SEA_W, HORIZON + 4, true)
  sky(p, SKY[phase].map(([t, c]) => [t, rgb(c)] as const), HORIZON + 4)
  if (phase === 'night') for (let i = 0; i < 70; i++) p.put(hash(i, 3) * SEA_W, 4 + hash(i, 5) * 62, rgb(i % 5 ? '#dfe8ff' : '#fff0c8'), 0.5 + hash(i, 7) * 0.5)
  const c = p.canvas()
  fadeTop(c)
  return c
}

export function voyageClouds(phase: DayPhase): HTMLCanvasElement {
  const p = new Painter(SEA_W, HORIZON, true)
  const r = CLOUD[phase]
  cloud(p, 70, 74, 96, 22, r, 3)
  cloud(p, 236, 58, 58, 14, r, 8, 0.85)
  cloud(p, 330, 80, 120, 20, r, 12)
  cloud(p, 442, 50, 40, 10, r, 17, 0.7)
  const c = p.canvas()
  fadeTop(c)
  return c
}

/**
 * Lámina de mar. `plane` 0 = del horizonte al barco, 1 = oleaje medio, 2 = la ola de delante, que tapa el casco. Las
 * olas son crestas suaves con la cara al sol clara y el valle en sombra.
 */
export const SEA_TOP = [HORIZON - 1, 108, 119] as const
export function seaPlane(plane: 0 | 1 | 2, phase: DayPhase): HTMLCanvasElement {
  const top = SEA_TOP[plane]
  const h = GAME_HEIGHT + 6 - top
  const p = new Painter(SEA_W, h, true)
  const r = DEEP[phase]
  const T = Math.PI * 2
  const amp = [0, 2, 3.2][plane] ?? 0
  const n = [0, 6, 4][plane] ?? 1
  const crest = (x: number): number => amp - Math.sin((x / SEA_W) * T * n + plane) * amp * 0.7 - Math.sin((x / SEA_W) * T * (n * 2 + 1) + 2) * amp * 0.3
  p.area(0, 0, SEA_W, h, (x, y) => {
    const e = y - crest(x)
    if (plane > 0 && e < 0) return null
    const far = plane === 0 ? clamp(y / 26, 0, 1) : 1
    // Bandas de ondas, más apretadas cuanto más lejos.
    const k = plane === 0 ? 1.4 + far * 2.2 : 4.4 + plane
    const wob = Math.sin((x / SEA_W) * T * 5 + y * 0.7) * 1.5 + Math.sin((x / SEA_W) * T * 11 + y * 0.31) * 0.8
    const s = Math.sin(((y + wob * (0.4 + far)) / k) * T * 0.5 + Math.sin((x / SEA_W) * T * 3 + y) * 1.2)
    let l = plane === 0 ? 0.85 - far * 0.75 : 0.18 - (e / h) * 0.75
    l += s * (0.14 + far * 0.12) + (bayer(x, y) - 0.5) * 0.12
    if (plane > 0 && e < 1.4) l = 1.15
    else if (plane > 0 && e < 3) l += 0.3
    const fleck = hash(Math.floor(x / 5), Math.floor(y / 2), plane + 5)
    if (fleck > 0.965 - far * 0.012 && s > 0.2) l = 1.2
    return tone(r, l)
  })
  return p.canvas()
}

/** Espuma que corre a lo largo del casco y estela: puntos claros sin borde. */
export function foamStrip(phase: DayPhase): HTMLCanvasElement {
  const p = new Painter(SEA_W, 12, true)
  const c = tone(DEEP[phase], 1.6)
  p.area(0, 0, SEA_W, 12, () => null)
  for (let x = 0; x < SEA_W; x++) for (let y = 0; y < 12; y++) {
    const v = p.noise(x, y * 2.2, 7, 5) * 0.6 + p.noise(x, y * 1.4, 3, 9) * 0.4
    const need = 0.42 + Math.abs(y - 5) * 0.05
    if (v > need) p.put(x, y, c, clamp((v - need) * 5, 0.25, 0.95))
  }
  return p.canvas()
}

/** Bigote de proa: la ola que levanta la roda, en cuatro fotogramas. */
export const BOW = { w: 74, h: 22, frames: 4 } as const
export function bowWave(phase: DayPhase): HTMLCanvasElement {
  const p = new Painter(BOW.w * BOW.frames, BOW.h)
  const r = DEEP[phase]
  const white = tone(r, 1.6)
  for (let f = 0; f < BOW.frames; f++) {
    const ox = f * BOW.w
    for (let x = 0; x < BOW.w; x++) {
      const u = x / BOW.w
      const top = BOW.h - 3 - Math.sin(Math.pow(u, 1.7) * Math.PI) * (13 + Math.sin(f * 1.57) * 1.6)
      for (let y = Math.max(0, Math.round(top)); y < BOW.h; y++) {
        const e = y - top
        const n = hash(x + f * 13, y, 3)
        if (e < 3 || n > 0.55 + e * 0.035) p.put(ox + x, y, e < 1.5 ? white : mix(white, tone(r, 0.7), clamp(e / 12, 0, 0.8)), 0.95)
      }
      // Rocío suelto.
      if (hash(x, f, 8) > 0.9) p.put(ox + x, top - 1 - hash(x, f, 9) * 4, white, 0.8)
    }
  }
  return p.canvas()
}

/** Isla vista desde el mar (4,5 px por metro en la costa): el relieve y la vegetación de su bioma, y la playa. */
export const ISLE = { w: 420, h: 84 } as const
export function* isleSteps(b: PlayableBiomeId, phase: DayPhase, seed: number, haze: number): Generator<void, HTMLCanvasElement> {
  const m = skyMats(b)
  const p = new Painter(ISLE.w, ISLE.h)
  const B = ISLE.h - 4
  const W = ISLE.w
  const env = (x: number): number => Math.pow(Math.max(0, Math.sin((clamp(x, 0, W) / W) * Math.PI)), 0.62)
  const peak = PEAK[m.plant]
  // El volcán es un cono de laderas cóncavas con el cráter abierto; las demás, un monte redondeado.
  const rise = (x: number): number => {
    const d = Math.abs(x - W * 0.44)
    return m.plant === 'ash' ? peak * Math.exp(-d / 46) - Math.max(0, 7 - d * 0.7) : peak * Math.exp(-Math.pow(d / 50, 2))
  }
  const back = (x: number): number => B - env(x) * (20 + Math.sin(x * 0.023 + seed) * 9 + Math.sin(x * 0.051 + seed * 2) * 5 + rise(x))
  const cap = m.cap ? { cap: m.cap } : {}
  if (m.strata) {
    // Mesas de roca por estratos.
    for (const [x, h, w] of [[120, 52, 64], [206, 68, 84], [292, 44, 58]] as const) column(p, x, B - h, B, w, w * 1.25, m.strata, { seed: seed + x, ...cap })
    yield
  }
  mass(p, 14, W - 14, (x) => back(x) + (m.strata ? 22 : 0), B, m.rock, { seed: seed + 1, ...cap })
  yield
  const low = (x: number): number => B - env(x) * (13 + Math.sin(x * 0.04 + seed * 3) * 5)
  if (m.plant !== 'salt' && m.plant !== 'ash') {
    mass(p, 8, W - 8, low, B, m.leaf, { seed: seed + 5 })
    yield
  } else {
    mass(p, 8, W - 8, low, B, m.soil, { seed: seed + 5 })
    yield
  }
  for (let i = 0; i < 15; i++) {
    const x = 34 + (i + hash(i, seed) * 0.8) * ((W - 68) / 15)
    skyTree(p, m, 'jungle', x, low(x) + 6, 15 + hash(i, seed, 2) * 9, seed + i * 5)
    if (i % 5 === 4) yield
  }
  // Playa y rompiente.
  p.area(0, B - 4, W, B + 4, (x, y) => {
    const e = env(x) * 4.6
    if (y < B - e + Math.sin(x * 0.09) * 1.2 + 1 || env(x) < 0.12) return null
    return y >= B + 1 ? (hash(Math.floor(x / 3), y, seed) < 0.6 ? FOAM : null) : tone(SAND, 0.5 - (y - B) * 0.1 + (bayer(x, y) - 0.5) * 0.2)
  })
  gradePhase(p, phase)
  const stops = SKY[phase]
  p.grade([1, 1, 1, 1, 0, 0, 0], rgb(stops[stops.length - 1]?.[1] ?? '#ffffff'), haze)
  return p.canvas()
}
const FOAM: RGB = rgb('#f4feff')
const SAND = ramp('#ecd8a6', 0.8, '#8a6a7a', '#fffbe6')
/** Cuánto sube el pico central según lo que crece allí. */
const PEAK: Readonly<Record<Mats['plant'], number>> = { fern: 14, dry: 0, pine: 40, reef: 14, ash: 56, glow: 34, horsetail: 8, bloom: 12, salt: 4, reed: 6 }
