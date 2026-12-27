import { GROUND_Y, SKY_FADE } from '../game/config'
import type { BodySize } from '../game/speciesCatalog'
import { isSea } from '../game/world/biomes'
import type { PlayableBiomeId } from '../game/world/biomes'
import { bar, DARK_STEEL, post, RUST, STEEL } from './art/build'
import { fernBush, horsetail, mushroom, tubes } from './art/flora'
import { boneFall } from './art/floraDeep'
import { barrelCycad, ephedra, kingFern, rushes, samphire } from './art/floraGround'
import { clump, conifer, limb, rock, tuft } from './art/nature'
import { bayer, clamp, mix, Painter, ramp, rgb, tone, type Ramp, type RGB } from './art/Painter'
import { BONE, MATS, type Mats } from './destinations/kit'
import { hash } from './sprites/dino/Raster'

/**
 * Lo que se pinta en «El Acecho»: las huellas y los rastros de cada tipo de animal, el puesto camuflado desde el que se le
 * observa (bajo el agua, una jaula), lo que se presencia y los avisos de lo que está haciendo. A la escala de siempre: 35 px
 * por metro.
 */

/** Largo de la pisada y zancada, por tamaño (px): 34, 50 y 74 cm de pie. */
export const TRACK: Readonly<Record<BodySize, { readonly len: number; readonly step: number }>> = {
  small: { len: 8, step: 26 },
  medium: { len: 12, step: 36 },
  large: { len: 18, step: 50 },
  huge: { len: 26, step: 66 },
}

const HOLE = rgb('#1c1420')
const RIM = rgb('#fff2d2')

/** Quién la dejó: tres dedos con garras, un pie ancho y redondo de herbívoro, o las patas y los nudillos de un pterosaurio. */
export type PrintKind = 'claw' | 'pad' | 'wing'

/** Pisada hundida en el suelo que toque: sombra dentro y el reborde iluminado. */
export function footprint(size: BodySize, kind: PrintKind = 'claw'): HTMLCanvasElement {
  const s = TRACK[size].len
  const w = s + 8
  const h = Math.max(7, Math.round(s * 0.42) + 5)
  const p = new Painter(w, h)
  const cy = h / 2
  const inside = (x: number, y: number): number => {
    const u = (x - 3) / s
    const v = (y - cy) / (s * 0.42)
    if (kind === 'pad') {
      // Planta casi redonda y, delante, tres uñas romas.
      let d = Math.hypot((u - 0.4) / 0.36, v / 0.86)
      for (const a of [-0.52, 0, 0.52]) d = Math.min(d, Math.hypot((u - (0.82 - a * a * 0.5)) / 0.13, (v - a) / 0.24))
      return d
    }
    if (kind === 'wing') {
      // Pie estrecho y, al lado, la huella de los dedos de la mano con la que se apoya.
      let d = Math.hypot((u - 0.24) / 0.24, (v - 0.36) / 0.26)
      for (const [a, b] of [[0.78, -0.5], [0.94, -0.12], [0.66, -0.82]] as const) d = Math.min(d, Math.hypot((u - a) / 0.12, (v - b) / 0.2))
      return d
    }
    // Talón y tres dedos que se abren hacia donde va.
    let d = Math.hypot((u - 0.2) / 0.2, v / 0.3)
    for (const [a, l] of [[-0.42, 0.86], [0, 1], [0.42, 0.86]] as const) {
      const t = clamp((u - 0.22) / (l - 0.22), 0, 1)
      d = Math.min(d, Math.hypot((u - (0.22 + (l - 0.22) * t)) / 0.12, (v - a * t) / (0.17 - 0.1 * t)))
    }
    return d
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = inside(x, y)
    if (d <= 1) p.put(x, y, HOLE, 0.42 + 0.2 * (1 - d) + (y < cy ? 0.12 : 0))
    else if (inside(x, y - 1) <= 1) p.put(x, y, RIM, 0.42)
  }
  return p.canvas()
}

/** Surco que deja una aleta al empujarse sobre la arena del fondo. */
export function furrow(size: BodySize): HTMLCanvasElement {
  const s = Math.round(TRACK[size].len * 1.5)
  const p = new Painter(s + 6, 9)
  for (let k = 0; k <= s; k++) {
    const u = k / s
    const y = 3 + Math.sin(u * 2.4) * 2.4
    const th = 1 + Math.sin(u * Math.PI) * 1.6
    for (let j = 0; j < th; j++) p.put(2 + k, y + j, HOLE, 0.44)
    p.put(2 + k, y + th, RIM, 0.4)
  }
  return p.canvas()
}

/** Restos de una presa: costillar y espinazo limpios, medio hundidos en la hierba. */
export function remains(biome: PlayableBiomeId, seed: number): HTMLCanvasElement {
  const p = new Painter(84, 34)
  const m = MATS[biome]
  boneFall(p, 34, 31, 58, BONE, seed)
  if (!isSea(biome)) {
    tuft(p, 12, 33, 8, 7, m.leaf, seed)
    tuft(p, 58, 33, 7, 6, m.leaf, seed + 3)
  } else rock(p, 66, 33, 7, 6, m.rock, seed)
  return p.canvas()
}

/** Un arbolillo partido por la mitad al pasar: el tocón astillado y la copa por los suelos. */
export function snapped(biome: PlayableBiomeId, seed: number): HTMLCanvasElement {
  const p = new Painter(96, 62)
  const m = MATS[biome]
  const base = 60
  const x = 26
  const h = 26 + hash(seed, 1) * 10
  if (isSea(biome)) {
    tubes(p, x, base, h * 0.8, ramp('#c86a9a', 1, '#3a1450'), seed)
    for (let i = 0; i < 4; i++) bar(p, x + 18 + i * 11, base - 1, x + 26 + i * 11, base - 4 - (i % 2) * 3, 3.4, ramp('#e08a5a', 0.9, '#5a1f3a'))
    return p.canvas()
  }
  const top = base - h
  // La copa cuelga hacia donde iba, sujeta por la corteza.
  limb(p, [[x + 1, top + 2], [x + 16, top + 5], [x + 44, base - 7]], 4.6, 2.2, m.bark, seed + 4, { bark: 0.4 })
  for (let i = 0; i < 4; i++) clump(p, x + 26 + i * 10, base - 13 + i * 2.4, 11 - i, 8 - i * 0.7, m.leaf, seed + i, m.plant === 'pine' && m.cap ? { dots: m.cap, dotAmount: 0.3 } : {})
  limb(p, [[x - 1, base], [x, top + 8], [x + 1, top]], 7, 5.4, m.bark, seed, { bark: 0.4 })
  // Astillas claras del quiebro.
  p.begin()
  const raw = ramp('#e2c08a', 0.9)
  for (let i = -3; i <= 3; i++) for (let k = 0; k < 3 + hash(seed, i + 9) * 6; k++) p.put(x + 1 + i, top + 2 - k, tone(raw, 0.5 - k * 0.12 + (i < 0 ? 0.2 : -0.1)))
  p.end({ ink: 0.5, shadow: 0 })
  tuft(p, x - 9, base + 1, 8, 7, m.leaf, seed + 1)
  return p.canvas()
}

/** Una roca (o un tronco) donde se afiló las garras: tres zarpazos claros. */
export function clawed(biome: PlayableBiomeId, seed: number): HTMLCanvasElement {
  const p = new Painter(64, 50)
  const m = MATS[biome]
  rock(p, 32, 49, 22, 38 + hash(seed, 2) * 6, m.strata?.[0] ?? m.rock, seed, m.cap ? { cap: m.cap } : {})
  const pale = tone(m.strata?.[0] ?? m.rock, 1)
  const deep = tone(m.strata?.[0] ?? m.rock, -1)
  for (let i = 0; i < 3; i++) for (let k = 0; k < 17 - i * 2; k++) {
    const x = 26 + i * 6 + k * 0.42
    const y = 20 + i * 1.5 + k
    if (!p.has(x, y)) continue
    p.put(x, y, k < 13 ? deep : pale)
    p.put(x + 1, y, pale)
    if (k > 1 && k < 12) p.put(x + 2, y, deep, 0.4)
  }
  if (!isSea(biome)) tuft(p, 10, 50, 9, 8, m.leaf, seed + 1)
  return p.canvas()
}

/** Un arbusto comido hasta los tallos: puntas mordidas, claras, y las hojas que se cayeron de la boca. */
export function browsed(biome: PlayableBiomeId, seed: number): HTMLCanvasElement {
  const p = new Painter(88, 46)
  const m = MATS[biome]
  const base = 44
  const raw = ramp('#e2c08a', 0.9)
  // Lo que queda sin comer, a un lado.
  if (m.plant === 'pine') clump(p, 66, base - 9, 14, 10, m.leaf, seed + 2, { ...(m.cap ? { dots: m.cap, dotAmount: 0.26 } : {}) })
  else fernBush(p, 68, base, 25, m.leaf, seed + 2)
  for (let i = 0; i < 7; i++) {
    const x = 16 + i * 6 + hash(seed, i) * 3
    const h = 11 + hash(seed, i + 10) * 13
    const lean = (hash(seed, i + 20) - 0.5) * 12
    limb(p, [[x, base], [x + lean * 0.4, base - h * 0.5], [x + lean, base - h]], 3, 1.8, m.bark, seed + i, { bark: 0.3 })
    p.put(x + lean, base - h - 1, tone(raw, 0.7))
    p.put(x + lean + 1, base - h - 1, tone(raw, 0.3))
    // Algún brote suelto que se le escapó.
    if (hash(seed, i + 30) > 0.55) tuft(p, x + lean * 0.5, base - h * 0.45, 5, 4, m.leaf, seed + i * 3, { spread: 1 })
  }
  // Hojas por el suelo, con el bocado a la vista.
  for (let i = 0; i < 16; i++) {
    const x = 4 + hash(seed, i + 50) * 72
    const y = base - 1 + (i % 3)
    const c = tone(m.leaf, 0.35 - (i % 3) * 0.3)
    for (let k = 0; k < 3 + (i % 2); k++) p.put(x + k, y - (k === 1 ? 1 : 0), c)
  }
  return p.canvas()
}

/** Donde se posa a descansar: una roca con chorreones blancos, plumón y raspas de pescado al pie. */
export function roost(biome: PlayableBiomeId, seed: number): HTMLCanvasElement {
  const p = new Painter(66, 50)
  const m = MATS[biome]
  const top = 34 + hash(seed, 2) * 8
  rock(p, 32, 49, 19, top, m.strata?.[0] ?? m.rock, seed, m.cap ? { cap: m.cap } : {})
  const white = rgb('#f4f1e4')
  const dim = rgb('#cfc9b4')
  for (let i = 0; i < 5; i++) {
    const x = 22 + i * 5 + hash(seed, i + 3) * 3
    let y = 49 - top
    while (y < 49 && !p.has(x, y)) y++
    const n = 7 + hash(seed, i + 8) * 15
    for (let k = 0; k < n; k++) {
      if (!p.has(x, y + k)) break
      p.put(x + (k > n * 0.6 ? 1 : 0), y + k, k % 5 === 4 ? dim : white, 0.92)
      if (k < 3) p.put(x + 1, y + k, white, 0.8)
    }
  }
  // Una raspa y dos plumas.
  for (let k = 0; k < 9; k++) {
    p.put(5 + k, 47, tone(BONE, 0.6))
    if (k > 1 && k < 8 && k % 2 === 0) for (const d of [-2, -1, 1]) p.put(5 + k - 1, 47 + d, tone(BONE, d < 0 ? 0.5 : -0.2))
  }
  for (const [x, y] of [[54, 46], [60, 48]] as const) for (let k = 0; k < 6; k++) p.put(x + k, y - Math.round(Math.sin(k * 0.6) * 2), k > 3 ? dim : white)
  return p.canvas()
}

/** Donde ha estado escarbando: el hoyo, la tierra removida y las piedrecillas que ha apartado. */
export function scrape(biome: PlayableBiomeId, seed: number): HTMLCanvasElement {
  const p = new Painter(64, 22)
  const m = MATS[biome]
  const base = 20
  p.begin()
  p.area(30, base - 11, 60, base + 1, (x, y) => {
    const h = 9 * Math.sin(clamp((x - 31) / 27, 0, 1) * Math.PI) * (0.86 + p.noise(x, 1, 5, seed) * 0.3)
    if (base - y > h) return null
    return tone(m.soil, 0.1 + (base - y) * 0.07 - (x - 40) * 0.02 + (p.noise(x, y, 2, seed) - 0.5) * 0.7)
  })
  p.end({ ink: 0.4, shadow: 0 })
  for (let y = 0; y < 5; y++) for (let x = 6; x < 32; x++) {
    const d = Math.hypot((x - 19) / 12, (y - 2) / 2.6)
    if (d < 1) p.put(x, base - 2 + y, HOLE, 0.62 - d * 0.25)
    else if (d < 1.3 && y > 1) p.put(x, base - 2 + y, RIM, 0.3)
  }
  for (let i = 0; i < 5; i++) rock(p, 36 + hash(seed, i) * 24, base + 1, 2.4, 2.6, m.rock, seed + i)
  if (!isSea(biome)) tuft(p, 4, base + 1, 6, 5, m.leaf, seed + 1)
  return p.canvas()
}

/** Una libélula de un palmo largo: el cuerpo y las cuatro alas, arriba o abajo. */
export function dragonfly(beat: 0 | 1): HTMLCanvasElement {
  const p = new Painter(15, 11)
  const wing = rgb('#e8fbff')
  for (const [x, l] of [[4, 5], [8, 5]] as const) for (let k = 1; k <= l; k++) {
    const y = 6 + (beat ? k * 0.8 : -k)
    p.put(x + k * 0.5, y, wing)
    p.put(x + 1 + k * 0.5, y, wing, 0.86)
    p.put(x + 2 + k * 0.5, y, rgb('#7fb7c8'), 0.7)
  }
  const body = ramp('#1fb6a6', 1, '#0b3f52', '#d8fff0')
  p.begin()
  for (let k = 0; k < 10; k++) p.put(3 + k, 6 + (k > 7 ? -1 : 0), tone(body, 0.7 - k * 0.12))
  p.put(4, 5, tone(body, 0.9))
  p.put(5, 5, tone(body, 0.5))
  p.end({ ink: 0.5, shadow: 0 })
  p.put(2, 6, rgb('#e2453a'))
  return p.canvas()
}

/** El pez que se lleva en el pico (mira a la izquierda). */
export function catchFish(): HTMLCanvasElement {
  const p = new Painter(17, 9)
  const r = ramp('#9fc4d8', 0.9, '#2a4a68', '#ffffff')
  p.begin()
  p.area(0, 1, 13, 8, (x, y) => (Math.hypot((x - 6.4) / 6, (y - 4.4) / 2.6) > 1 ? null : tone(r, 0.7 - (y - 4) * 0.42)))
  for (let k = 0; k < 4; k++) for (const d of [-1, 1]) for (let j = 0; j <= k; j++) p.put(12 + k, 4.4 + d * j * 0.8, tone(r, -0.2))
  p.end({ ink: 0.6, shadow: 0 })
  p.put(3, 3, HOLE)
  return p.canvas()
}

export const SPLASH = { n: 7, w: 62, h: 34 } as const
/** Salpicadura al tocar el agua: la corona sube, se abre y cae. Tira de `SPLASH.n` fotogramas, con el agua en la última fila. */
export function splash(): HTMLCanvasElement {
  const p = new Painter(SPLASH.w * SPLASH.n, SPLASH.h)
  const white = rgb('#f4fdff')
  const blue = rgb('#a9e2f2')
  for (let f = 0; f < SPLASH.n; f++) {
    const u = (f + 0.6) / SPLASH.n
    const cx = SPLASH.w * (f + 0.5)
    for (let i = 0; i < 22; i++) {
      const a = (i / 21 - 0.5) * 2
      const v = 0.6 + hash(7, i) * 0.6
      const x = cx + a * 27 * u * v
      const y = SPLASH.h - 2 - (4 * 27 * v * (1 - Math.abs(a) * 0.45)) * u * (1 - u * 0.96)
      if (y > SPLASH.h - 2) continue
      const s = u < 0.55 ? 2 : 1
      for (let q = 0; q < s; q++) {
        p.put(x, y + q, i % 3 ? white : blue, 1 - u * 0.35)
        if (i % 2) p.put(x + 1, y + q, blue, 0.8 - u * 0.4)
      }
    }
    // El anillo que se abre sobre el agua.
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * Math.PI * 2
      p.put(cx + Math.cos(a) * (6 + 22 * u), SPLASH.h - 2 + Math.sin(a) * 1.6, white, 0.8 * (1 - u))
    }
  }
  return p.canvas()
}

/** Mata suelta tras la que se agacha quien se acerca a una manada (bajo el agua, una roca con corales). */
export function thicket(biome: PlayableBiomeId, seed: number): HTMLCanvasElement {
  // Con margen de sobra a los lados: las frondas se abren mucho más allá del pie.
  const p = new Painter(130, 60)
  const m = MATS[biome]
  const base = 59
  if (isSea(biome)) {
    rock(p, 67, base, 22, 17, m.rock, seed, m.cap ? { cap: m.cap } : {})
    tubes(p, 45, base, 22, ramp('#c86a9a', 1, '#3a1450'), seed)
    tubes(p, 86, base, 17, ramp('#e08a5a', 1, '#5a1f3a'), seed + 3)
    return p.canvas()
  }
  rock(p, 74, base, 11, 9, m.rock, seed, m.cap ? { cap: m.cap } : {})
  // Las colas de caballo son un tallo cada una: hacen falta muchas más para tapar a alguien.
  const n = m.plant === 'horsetail' ? 11 : 4
  for (let i = 0; i < n; i++) cover(p, m, 42 + (i * 39) / (n - 1) + hash(seed, i) * 5, base - (i % 2) * 2, 21 + hash(seed, i + 9) * 9, seed + i * 5)
  return p.canvas()
}

// ------------------------------------------------------------------ el puesto

/**
 * Lo que sobresale el puesto por detrás del último del equipo y por delante del primero (px). `bleed`: lo que las matas de
 * delante se salen por cada lado, para que no acaben en un corte recto.
 */
export const HIDE = { behind: 34, ahead: 32, h: 86, base: 78, cageH: 96, cageBase: 88, bleed: 26 } as const

/** La mata propia de cada isla con la que se tapan. */
function cover(p: Painter, m: Mats, x: number, base: number, s: number, seed: number): void {
  switch (m.plant) {
    case 'pine':
      // Enebro rastrero cargado de nieve; algún pino joven entre medias.
      if (seed % 5 === 0) conifer(p, x, base, s * 1.3, s * 0.9, m.leaf, m.bark, seed, m.cap)
      else clump(p, x, base - s * 0.34, s * 0.62, s * 0.42, m.leaf, seed, { leaf: 3, ragged: 0.5, flat: true, ...(m.cap ? { dots: m.cap, dotAmount: 0.34 } : {}) })
      break
    case 'reed':
      rushes(p, x, base, s * 0.9, s, m.leaf, m.bark, seed)
      break
    case 'horsetail':
      horsetail(p, x, base, s * 1.1, m.leaf, m.bark, seed)
      break
    case 'glow':
      if (seed % 3 === 0) mushroom(p, x, base, s * 0.9, s * 0.8, m.leaf, m.bark, seed)
      else fernBush(p, x, base, s, GLOOM, seed)
      break
    case 'salt':
      samphire(p, x, base, s * 1.1, s * 0.72, SAGE, ROSY, seed)
      break
    case 'dry': case 'ash':
      if (seed % 3 === 0) ephedra(p, x, base, s * 0.95, m.leaf, m.bark, seed)
      else tuft(p, x, base, s * 0.95, 13, m.leaf, seed, { spread: 0.9 })
      break
    case 'bloom':
      if (seed % 3 === 0) barrelCycad(p, x, base, s * 0.8, m.leaf, m.bark, ROSY, seed)
      else fernBush(p, x, base, s, m.leaf, seed)
      break
    default:
      if (seed % 2) kingFern(p, x, base, s, m.leaf, seed)
      else fernBush(p, x, base, s, m.leaf, seed)
  }
}
const GLOOM = ramp('#5a4f8a', 1, '#17102e', '#9ff4ff')
const SAGE = ramp('#9ab08a', 0.85, '#4a5a7a', '#fffff0')
const ROSY = ramp('#e88aa8', 0.9, '#6a2f6a', '#fff0f4')

/** Tonos de la red de camuflaje: los del suelo, las hojas y la corteza del lugar. */
function weave(m: Mats): readonly RGB[] {
  return [tone(m.leaf, -0.6), tone(m.leaf, -0.3), tone(m.soil, -0.5), tone(m.leaf, 0), tone(m.leaf, -0.3)]
}

/**
 * Por detrás del equipo: cuatro palos y una red de camuflaje tendida entre ellos, con tiras de tela y ramas prendidas.
 * `w` = del último al primero (px). La red tiene agujeros: se ve la isla a través.
 */
export function hideBack(biome: PlayableBiomeId, w: number, seed: number): HTMLCanvasElement {
  const W = w + HIDE.behind + HIDE.ahead
  const p = new Painter(W, HIDE.h)
  const m = MATS[biome]
  const base = HIDE.base
  const colors = weave(m)
  const N = Math.max(3, Math.round(W / 66))
  const x0 = 9
  const x1 = W - 12
  const at = (i: number): number => x0 + ((x1 - x0) * i) / N
  const height = (i: number): number => 62 - (i / N) * 9 + (hash(seed, i) - 0.5) * 4
  // La red cuelga en curva de palo a palo.
  const edge = (x: number): number => {
    const u = clamp((x - x0) / (x1 - x0), 0, 1) * N
    const i = Math.min(N - 1, Math.floor(u))
    const f = u - i
    return base - (height(i) * (1 - f) + height(i + 1) * f) + Math.sin(f * Math.PI) * 6
  }
  for (let i = 0; i <= N; i++) post(p, at(i), base - height(i) - 4, base + 1, 3, m.bark, { kind: 'wood', end: { ink: 0.55, shadow: 0.15 } })
  p.begin()
  p.area(x0 - 4, 6, x1 + 5, base + 1, (x, y) => {
    const t = edge(x) + (p.noise(x * 1.7, 2, 4, seed) - 0.5) * 4
    if (y < t) return null
    // Rombos de cuerda con retales de tela cosidos: donde no hay retal se ve el fondo.
    const knot = (x + y * 2) % 9 === 0 || ((x - y * 2) % 9 + 9) % 9 === 0
    const patch = p.fbm(x * 1.1, y * 1.5, 8, seed + 3)
    if (patch < 0.44 && !knot) return null
    if (patch < 0.44) return tone(m.leaf, -0.75)
    const c = colors[Math.floor(p.fbm(x, y * 1.4, 15, seed + 8) * 0.999 * colors.length)] ?? HOLE
    const fold = Math.sin((x - x0) * 0.16 + (y - t) * 0.05) * 0.22 + (patch - 0.6) * 0.9
    return mix(c, fold > 0 ? RIM : HOLE, clamp(Math.abs(fold) + (y - t < 2 ? 0 : 0.05) + (bayer(x, y) - 0.5) * 0.08, 0, 0.5))
  })
  p.end({ ink: 0.45, shadow: 0 })
  // Ramas prendidas en lo alto, para romper la línea.
  for (let i = 0; i < Math.round(W / 26); i++) {
    const x = x0 + 6 + ((i + hash(seed, i + 20) * 0.6) * (x1 - x0 - 12)) / Math.round(W / 26)
    tuft(p, x, edge(x) + 3, 8 + hash(seed, i + 40) * 6, 6, m.leaf, seed + i, { spread: 1 })
  }
  return p.canvas()
}

/** Por delante: matas hasta la rodilla que tapan las piernas y, frente al animal, el parapeto con su mirilla. */
export function hideFront(biome: PlayableBiomeId, w: number, seed: number): HTMLCanvasElement {
  const B = HIDE.bleed
  const W = w + HIDE.behind + HIDE.ahead
  const p = new Painter(W + B * 2, HIDE.h)
  const m = MATS[biome]
  const base = HIDE.base + 8
  // Parapeto: dos horquillas, un travesaño y ramaje; por encima asoman los prismáticos.
  const px = B + W - 15
  post(p, px - 5, base - 41, base, 3, m.bark, { kind: 'wood' })
  post(p, px + 7, base - 38, base, 3, m.bark, { kind: 'wood' })
  bar(p, px - 9, base - 35, px + 11, base - 32, 3, m.bark)
  for (let i = 0; i < 3; i++) cover(p, m, px - 6 + i * 7, base, 27 + hash(seed, i + 60) * 5, seed + i * 5 + 1)
  const n = Math.round(W / 19)
  for (let i = 0; i < n; i++) {
    const u = (i + 0.3 + hash(seed, i + 80) * 0.5) / n
    cover(p, m, B + 6 + u * (W - 34), base - (i % 2) * 2, 13 + hash(seed, i + 90) * 5, seed + i * 3)
  }
  return p.canvas()
}

/** Lo que mide el cable de la jaula hasta perderse en la superficie. */
const CABLE_TOP = SKY_FADE - 20

/** Jaula de observación bajo el agua (6,4 × 2,2 m): suelo de rejilla, techo y los barrotes del fondo. La popa va abierta, para entrar. */
export function cageBack(w: number): HTMLCanvasElement {
  const W = w + HIDE.behind + HIDE.ahead
  const p = new Painter(W, HIDE.cageH + GROUND_Y - HIDE.cageBase)
  const dy = GROUND_Y - HIDE.cageBase
  const base = HIDE.cageBase + dy
  const top = base - 76
  const far: Ramp = ramp('#5b7484', 0.9, '#12283c', '#cfe8f0')
  // Los cuatro tirantes se juntan en la anilla, y de ahí el cable a la boya.
  const cx = W / 2
  const ring = Math.max(CABLE_TOP + 12, top - 22)
  for (const x of [6, W - 7]) p.line(x, top, cx, ring, 1, tone(DARK_STEEL, 0.2))
  for (let y = CABLE_TOP; y < ring; y++) p.put(cx, y, tone(DARK_STEEL, y % 4 < 2 ? 0.4 : -0.2))
  for (let a = 0; a < 6.3; a += 0.4) p.put(cx + Math.cos(a) * 2.6, ring + Math.sin(a) * 2.6, tone(STEEL, 0.5))
  // Flotadores amarillos que la dejan a peso neutro.
  for (const x of [W * 0.2, W * 0.8]) {
    p.begin()
    p.area(x - 15, top - 9, x + 16, top + 1, (qx, qy) => {
      const d = Math.hypot(Math.max(0, Math.abs(qx - x) - 10) / 4.5, (qy - top + 4) / 4.4)
      return d > 1 ? null : tone(YELLOW, 0.5 - (qy - top + 4) * 0.2 - (Math.abs(Math.round(qx - x)) === 6 ? 0.7 : 0))
    })
    p.end({ ink: 0.55, shadow: 0.2 })
  }
  for (let x = 22; x < W - 10; x += 15) post(p, x, top + 3, base, 2, far, { end: { ink: 0.35, shadow: 0 } })
  bar(p, 8, top + 28, W - 8, top + 28, 2, far, { ink: 0.35, shadow: 0 })
  // Suelo de rejilla.
  p.begin()
  p.area(3, base - 3, W - 3, base + 4, (x, y) => ((x + y) % 5 === 0 || y < base - 1 ? tone(DARK_STEEL, y < base - 1 ? 0.35 : -0.1) : tone(DARK_STEEL, -0.8)))
  p.end({ ink: 0.6, shadow: 0.2 })
  return p.canvas()
}
const YELLOW = ramp('#f0b429', 1, '#7a3a1c', '#fff6c0')

/** Los barrotes de delante, el marco y la proa cerrada; un foco que apunta hacia fuera. */
export function cageFront(w: number): HTMLCanvasElement {
  const W = w + HIDE.behind + HIDE.ahead
  const p = new Painter(W, HIDE.cageH + GROUND_Y - HIDE.cageBase)
  const base = GROUND_Y + 6
  const top = base - 80
  for (let x = 36; x < W - 16; x += 30) post(p, x, top + 3, base, 2, STEEL, { end: { ink: 0.45, shadow: 0 } })
  bar(p, 5, top + 34, W - 6, top + 34, 2, STEEL, { ink: 0.45, shadow: 0 })
  for (const x of [6, W - 8]) post(p, x, top, base + 1, 5, STEEL, { bands: 14 })
  post(p, W - 16, top + 3, base, 2, STEEL, { end: { ink: 0.45, shadow: 0 } })
  bar(p, 3, top, W - 4, top, 5, STEEL)
  bar(p, 3, base, W - 4, base, 5, STEEL)
  // Óxido y algún percebe: lleva años bajando.
  for (let i = 0; i < 26; i++) {
    const x = 6 + hash(i, 5) * (W - 14)
    const y = hash(i, 6) > 0.5 ? base + 1 : top + 1
    if (p.has(x, y)) p.put(x, y, tone(RUST, hash(i, 7) - 0.4), 0.8)
  }
  // Foco en la esquina de proa.
  p.begin()
  p.area(W - 12, top - 7, W - 1, top + 1, (x, y) => (x > W - 5 ? tone(LENS, 0.7) : tone(DARK_STEEL, 0.3 - (y - top + 4) * 0.2)))
  p.end()
  return p.canvas()
}

/** Los barrotes de proa hundidos por una embestida, con el metal al aire. */
export function cageDent(): HTMLCanvasElement {
  const p = new Painter(22, 46)
  for (const [x, k] of [[4, 5], [13, 8]] as const) {
    const pts: [number, number, number][] = []
    for (let i = 0; i <= 8; i++) pts.push([x + 5 - Math.sin((i / 8) * Math.PI) * k, 2 + i * 5.2, 1.6])
    for (let i = 0; i < 8; i++) {
      const a = pts[i] as [number, number, number]
      const b = pts[i + 1] as [number, number, number]
      bar(p, Math.round(a[0]), Math.round(a[1]), Math.round(b[0]), Math.round(b[1]), 2, STEEL, { ink: 0.45, shadow: 0 })
    }
  }
  for (const [x, y] of [[2, 22], [3, 25], [8, 20], [9, 24], [7, 27]] as const) p.put(x, y, tone(LENS, 0.9))
  return p.canvas()
}
const LENS = ramp('#ffe9a0', 0.8, '#a8641c', '#ffffff')

// ------------------------------------------------------------------ avisos

export const EYE = { w: 27, h: 19 } as const

/** El ojo del animal: entornado mientras come, a medio abrir cuando olfatea y abierto del todo cuando mira. */
export function eye(state: 0 | 1 | 2): HTMLCanvasElement {
  const p = new Painter(EYE.w, EYE.h)
  const cx = 13
  const cy = 9
  const open = [1.1, 3.4, 5.6][state] ?? 1
  const iris = ramp(state === 2 ? '#f0442e' : state === 1 ? '#f2b22c' : '#7fbf6a', 1, '#3a0f1c', '#fff6c0')
  p.area(0, 0, EYE.w, EYE.h, (x, y) => (Math.pow(Math.abs(x - cx) / 13.4, 2.6) + Math.pow(Math.abs(y - cy) / 9.4, 2.6) > 1 ? null : PLATE))
  // Párpados y globo.
  for (let y = 0; y < EYE.h; y++) for (let x = 2; x < EYE.w - 2; x++) {
    const u = (x - cx) / 10.4
    if (Math.abs(u) > 1) continue
    const lid = open * (1 - u * u)
    const d = Math.abs(y - cy)
    if (d <= lid) {
      const r = Math.hypot(x - cx, y - cy)
      p.put(x, y, r > 4.6 ? tone(WHITE_EYE, 0.6 - r * 0.07) : Math.abs(x - cx) < (state === 2 ? 1.2 : 0.8) && d < 4 ? HOLE : tone(iris, 0.55 - (y - cy) * 0.16))
    } else if (d <= lid + 1.5) p.put(x, y, y < cy ? tone(LID, 0.5) : tone(LID, -0.2))
  }
  if (state > 0) p.put(cx + 2, cy - 2, WHITE_PX)
  return p.canvas()
}
const PLATE = rgb('#141a22')
const WHITE_EYE = ramp('#e6d9b0', 0.8, '#6a4a3a', '#ffffff')
const LID = ramp('#a9b48a', 0.9)
const WHITE_PX = rgb('#ffffff')

/** Cerco que late alrededor del ojo cuando conviene dar la orden de quedarse quietos. */
export function eyeRing(): HTMLCanvasElement {
  const p = new Painter(EYE.w + 6, EYE.h + 6)
  const at = (x: number, y: number, k: number): number => Math.pow(Math.abs(x - 16) / (13.4 + k), 2.6) + Math.pow(Math.abs(y - 12) / (9.4 + k), 2.6)
  p.area(0, 0, p.w, p.h, (x, y) => (at(x, y, 2.4) <= 1 && at(x, y, 0.9) > 1 ? RIM : null))
  return p.canvas()
}

/** De dónde sopla: dos rachas y una punta. Verde si viene de cara; naranja si les da por la espalda y los delata. */
export function windArrow(bad: boolean): HTMLCanvasElement {
  const p = new Painter(20, 13)
  const c = rgb(bad ? '#fb923c' : '#86efac')
  p.begin()
  const s = (x: number): number => (bad ? x : 19 - x)
  // Dos rachas que se enroscan y la flecha.
  for (let x = 1; x <= 12; x++) p.put(s(x), 6, c)
  for (let x = 4; x <= 9; x++) p.put(s(x), 2, c)
  p.put(s(10), 3, c)
  p.put(s(9), 4, c)
  for (let x = 4; x <= 9; x++) p.put(s(x), 10, c)
  p.put(s(10), 9, c)
  for (let k = 0; k <= 4; k++) for (let j = -k; j <= k; j++) p.put(s(17 - k), 6 + j, c)
  p.end({ ink: 0.85, shadow: 0 })
  return p.canvas()
}

export const MIST_W = 512
const MIST_H = 46

/** Bruma baja en bucle: jirones que se arrastran por el suelo. */
export function mist(wet: boolean): HTMLCanvasElement {
  const p = new Painter(MIST_W, MIST_H, true)
  const r = wet ? ramp('#4f8a9a', 0.5, '#1d4358', '#c8f0f0') : ramp('#d5dde2', 0.4, '#8a9ab0', '#ffffff')
  for (let y = 0; y < MIST_H; y++) for (let x = 0; x < MIST_W; x++) {
    const low = y / (MIST_H - 1)
    const n = p.fbm(x, y * 2.6, 64, 5) * 0.75 + p.fbm(x, y * 2.2, 22, 9) * 0.25
    const a = clamp((n - (0.72 - low * 0.38)) * 2.6, 0, 1) * Math.min(1, low * 2.4) * 0.62
    if (a > 0.02) p.put(x, y, tone(r, (n - 0.5) * 2), a)
  }
  return p.canvas()
}

/** Penumbra que se cierra por un lado (la otra es la misma, del revés). Roja, cuando están a punto de descubrirlos. */
export function gloom(red: boolean): HTMLCanvasElement {
  const p = new Painter(64, 4)
  const c = rgb(red ? '#a3121c' : '#070a16')
  for (let y = 0; y < 4; y++) for (let x = 0; x < 64; x++) p.put(x, y, c, Math.pow(1 - x / 63, 1.7) * 0.74)
  return p.canvas()
}

/** Pez pequeño del banco que ronda al depredador (mira a la izquierda); dos posturas de cola. */
export function minnow(beat: 0 | 1): HTMLCanvasElement {
  const p = new Painter(11, 6)
  const r = ramp('#8fd0e0', 0.9, '#1d4a6a', '#ffffff')
  p.begin()
  p.area(0, 1, 8, 6, (x, y) => (Math.hypot((x - 3.6) / 3.8, (y - 3) / 1.7) > 1 ? null : tone(r, 0.5 - (y - 3) * 0.5)))
  p.put(7, 3, tone(r, 0))
  for (let k = 0; k < 2; k++) p.put(8 + k, 3 + (beat ? -1 : 1) * (k + 0), tone(r, -0.2))
  p.put(8, 3, tone(r, 0.1))
  p.end({ ink: 0.55, shadow: 0 })
  p.put(1, 2, HOLE)
  return p.canvas()
}
