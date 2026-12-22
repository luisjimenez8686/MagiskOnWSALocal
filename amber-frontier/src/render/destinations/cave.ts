import type { PlayableBiomeId } from '../../game/world/biomes'
import { hash } from '../sprites/dino/Raster'
import { crate, PINE } from '../art/build'
import { arch, fissure, hanging, waterfall } from '../art/geo'
import { mass, rock } from '../art/nature'
import { motion } from '../Motion'
import { bayer, clamp, hex, ramp, rgb, tone, type Painter, type Ramp } from '../art/Painter'
import { B, flag, ivy, lantern, longBone, mound, plant, ribs, skull, tall, track, type Mats } from './kit'
import type { Part, Stage } from './Stage'

const VOID = rgb('#0c0810')
const HOT = rgb('#ff8a1e')
const CORE = rgb('#fff0a0')

const MX = 152
/** Boca de 96 px (2,7 m) de alto: por ella cabe el propio Jefe. */
const MOUTH_H = 97

/** Distancia (px) hacia dentro de la boca; negativa = fuera. */
function inMouth(p: Painter, x: number, y: number): number {
  const t = clamp((B + 4 - y) / MOUTH_H, 0, 1)
  const hw = 45 * Math.pow(1 - Math.pow(t, 2.5), 0.62) + (p.noise(x < MX ? 5 : 80, y, 11, 4) - 0.5) * 11
  const over = (B + 4 - MOUTH_H - y) * 2
  return Math.min(hw - Math.abs(x - MX - (1 - t) * 3), over > 0 ? -over : 99)
}

/** La gruta mayor. */
function lair(p: Stage, m: Mats, biome: PlayableBiomeId, explored: boolean): void {
  tall(p, m, 22, B, 84, 5)
  // Macizo: una cumbre sobre la boca y dos hombros.
  const top = (x: number): number =>
    B - Math.max(112 * Math.exp(-Math.pow(Math.abs(x - 150) / 88, 3.4)), 60 * Math.exp(-Math.pow(Math.abs(x - 62) / 46, 2.6)), 86 * Math.exp(-Math.pow(Math.abs(x - 226) / 58, 3))) + (p.noise(x, 0, 13, 4) - 0.5) * 11 + (p.noise(x, 0, 5, 9) - 0.5) * 4
  mass(p, 8, 296, top, B + 1, m.rock, {
    facet: 15,
    relief: 24,
    seed: 11,
    gully: 0.3,
    ridge: 0.4,
    ...(m.strata ? { strata: m.strata, band: 9 } : {}),
    ...(m.plant === 'pine' || m.plant === 'salt' ? (m.cap ? { cap: m.cap, capTo: 13 } : {}) : m.cap ? { moss: m.cap } : {}),
    end: { ink: 0.62, shadow: 0.2 },
  })
  if (biome === 'fern_valley' || biome === 'primordial_canopy') waterfall(p, 250, top(250) + 3, B, 5, ramp('#8fd0e4', 0.9, '#2a6a94', '#ffffff'), 4)
  // Boca: la roca se hunde en penumbra hasta el negro.
  p.area(MX - 62, 12, MX + 66, B + 1, (x, y) => {
    const d = inMouth(p, x, y)
    if (d < 0) return null
    const light = x < MX ? -0.25 : 0.2
    if (d < 5) return tone(m.rock, -0.35 + light + (p.noise(x, y, 4, 3) - 0.5) * 0.8)
    if (d < 13 + bayer(x, y) * 5) return tone(m.rock, -0.95 + (p.noise(x, y, 5, 7) > 0.62 ? 0.3 : 0))
    if (y > B - 9 + (p.noise(x, 0, 14, 2) - 0.5) * 4) return tone(m.soil, -0.8 + (d > 30 ? -0.2 : 0))
    return d < 22 + bayer(x, y) * 7 ? rgb('#1b1220') : VOID
  })
  // Colmillos de roca en el techo de la boca.
  hanging(p, MX - 32, MX + 35, (x) => {
    let y = 16
    while (y < 80 && inMouth(p, x, y) < 0) y++
    return y - 1
  }, 15, m.plant === 'pine' ? ramp('#a8d4ea', 1, '#3a5aa0', '#ffffff') : m.rock, 8, 10)
  // Bloques que refuerzan el arco.
  for (let k = 0; k <= 22; k++) {
    // De los pies hacia la clave, alternando lados: cada bloque pisa al de abajo.
    const i = k & 1 ? 22 - (k >> 1) : k >> 1
    const a = Math.PI * (1.0 + i * 0.0455)
    const s = 9 + hash(i, 5) * 4 - Math.abs(Math.sin(a)) * 2
    const x = MX + 2 + Math.cos(a) * 53
    const y = B + 4 + Math.sin(a) * 100
    rock(p, x, Math.min(B + 2, y + s * 1.1), s, s * 1.9, m.strata?.[i % m.strata.length] ?? m.rock, i + 21, { facet: 6, cap: i > 6 && i < 16 ? m.cap : undefined })
  }
  // Zarpazos del dueño en el flanco derecho.
  for (let i = 0; i < 4; i++) for (let k = 0; k < 30 - i * 2; k++) {
    const x = 214 + i * 7 + k * 0.42
    const y = 50 + i * 2 + k
    p.put(x, y, tone(m.rock, -1))
    p.put(x + 1, y, tone(m.rock, -0.75))
    p.put(x + 2, y, tone(m.rock, 0.75))
  }
  rock(p, 60, B + 2, 34, 40, m.strata?.[1] ?? m.rock, 31, { cap: m.cap, facet: 12 })
  rock(p, 258, B + 2, 36, 46, m.strata?.[0] ?? m.rock, 37, { cap: m.cap, facet: 13 })
  if (m.cap && m.plant !== 'pine' && m.plant !== 'salt') for (let i = 0; i < 7; i++) {
    const x = 108 + i * 14
    ivy(p, x, top(x) + 2 + (i % 3) * 3, 16 + hash(i, 9) * 22, m.leaf, i + 3)
  }
  // La boca respira: goteo de los colmillos y aliento frío a ras de suelo (burbujas si está sumergida).
  if (p.wet) p.life.push(motion('bubbles', MX - 26, B - 6, 52, 84, '#ecfff8', { s: 4 }), motion('fish', 20, 30, 260, 40, '#f0c040', { c2: '#fff4c0', s: 2 }))
  else {
    for (const [x, y] of [[MX - 21, 38], [MX - 2, 34], [MX + 19, 37]] as const) p.life.push(motion('drip', x, y, 1, B - 6 - y, m.plant === 'ash' || m.plant === 'glow' ? '#ffb45a' : '#bfe8f4', { s: x % 7 }))
    p.life.push(motion('mist', MX - 48, B - 15, 96, 9, m.plant === 'ash' || m.plant === 'glow' ? '#d0a8a8' : '#dfeaf2', { s: 6 }))
  }
  // Restos de comidas anteriores.
  ribs(p, 18, B + 1, 26, 5)
  skull(p, 92, B + 1, 27, -1)
  longBone(p, 196, B - 3, 218, B - 9, 4)
  plant(p, m, 44, B + 1, 17, 6)
  plant(p, m, 232, B + 1, 16, 9)
  plant(p, m, 278, B + 1, 19, 13)
  if (explored) {
    crate(p, 128, B + 1, 20, 16, PINE, 3)
    lantern(p, 149, B)
    lantern(p, 178, B)
    flag(p, 206, B)
  }
}

function lairLights(p: Stage, m: Mats, explored: boolean): void {
  if (explored) {
    p.glow(149, B - 8, 36, 30, rgb('#ff9a3a'), 0.38)
    p.glow(178, B - 8, 24, 22, rgb('#ff9a3a'), 0.34)
    for (const x of [149, 178] as const) p.rect(x - 2, B - 8, 5, 6, rgb('#fff6c8'))
    p.life.push(motion('glow', 149, B - 8, 58, 46, '#ff9a3a', { s: 11 }), motion('glow', 178, B - 8, 40, 36, '#ff9a3a', { s: 14 }))
  } else {
    // El dueño vigila desde la oscuridad.
    p.life.push(motion('eyes', MX - 1, 58, 21, 12, '#ffcf4a', { c2: '#ff7a2a', s: 1 }))
  }
  if (m.plant === 'ash' || m.plant === 'glow') for (const [x, y, l] of [[72, 78, 26], [196, 34, 28], [236, 70, 30], [104, 32, 22]] as const) {
    p.glow(x + l / 2, y, l * 0.8, 11, HOT, 0.4)
    fissure(p, x, y, l, x, CORE, HOT, rgb('#3a1418'))
  }
}

// ------------------------------------------------------------------ Madriguera, osario y arco natural

/** Boca de la madriguera (1,2 m): distancia hacia dentro; negativa = fuera. */
function inBurrow(p: Painter, x: number, y: number): number {
  const t = clamp((B + 2 - y) / 44, 0, 1)
  return Math.min(27 * Math.sqrt(1 - t * t) + (p.noise(x < 74 ? 9 : 40, y, 7, 14) - 0.5) * 6 - Math.abs(x - 74 + t * 5), (y - B + 42) * 2)
}

/** Color de la poza según el lugar: agua, hielo o colada incandescente. */
function poolRamp(m: Mats): Ramp {
  if (m.plant === 'pine' || m.plant === 'salt') return ramp('#9fd0ea', 0.9, '#3a5aa0', '#ffffff')
  if (m.plant === 'ash') return ramp('#ff8a1e', 1, '#7a1a10', '#fff0a0')
  if (m.plant === 'glow') return ramp('#2fc9de', 1, '#0a3a5e', '#f0ffff')
  return ramp('#3f9cb4', 0.9, '#174a6e', '#dff8ff')
}

function den(p: Stage, m: Mats, biome: PlayableBiomeId): void {
  const S = m.strata ?? [m.rock, ramp(hex(m.rock[4])), m.rock, ramp(hex(m.rock[2]))]
  tall(p, m, 158, B, 88, 8)
  // Arco natural con su poza debajo.
  arch(p, 214, B + 1, 66, 72, 15, [m.rock], 6, { ink: 0.6, shadow: 0.2 })
  // Bloques que lo forman: de los pies a la clave, cada uno pisa al de abajo.
  for (let k = 0; k <= 16; k++) {
    const i = k & 1 ? 16 - (k >> 1) : k >> 1
    const a = Math.PI * (1 + i / 16)
    const r = 11 + hash(i, 35) * 4 + (i === 0 || i === 16 ? 5 : 0)
    const y = B - 2 + Math.sin(a) * 74
    rock(p, 214 + Math.cos(a) * 42, Math.min(B + 2, y + r * 0.95), r, r * 1.75, S[i % S.length] ?? m.rock, i + 51, { facet: 7, cap: i > 3 && i < 13 ? m.cap : undefined })
  }
  const cold = m.plant === 'pine' || m.plant === 'salt'
  if (!cold) for (let i = 0; i < 5; i++) ivy(p, 192 + i * 11, B - 70 + Math.abs(i - 2) * 5, 12 + hash(i, 31) * 24, m.leaf, i + 70)
  // Ladera de la madriguera, que baja desde la gruta.
  const top = (x: number): number => B - Math.max(84 * Math.exp(-Math.pow(Math.abs(x - 46) / 60, 4)), 56 * Math.exp(-Math.pow(Math.abs(x - 112) / 40, 2.6))) + (p.noise(x, 0, 15, 61) - 0.5) * 12 + (p.noise(x, 0, 6, 33) - 0.5) * 3
  mass(p, -14, 164, top, B + 1, m.rock, {
    facet: 13,
    relief: 20,
    seed: 27,
    gully: 0.3,
    ridge: 0.35,
    ...(m.strata ? { strata: m.strata, band: 9 } : {}),
    ...(cold ? (m.cap ? { cap: m.cap, capTo: 11 } : {}) : m.cap ? { moss: m.cap } : {}),
    end: { ink: 0.6, shadow: 0.22 },
  })
  p.area(40, B - 48, 108, B + 1, (x, y) => {
    const d = inBurrow(p, x, y)
    if (d < 0) return null
    if (d < 4) return tone(m.rock, x < 74 ? -0.6 : -0.1)
    return d < 9 + bayer(x, y) * 4 ? rgb('#1b1220') : y > B - 4 ? tone(m.soil, -0.9) : VOID
  })
  // Tierra escarbada, con las huellas de quien entra y sale.
  mass(p, 40, 136, (x) => B + 1 - mound(x, 92, 46, 9), B + 1, m.soil, { relief: 6, seed: 4, end: { ink: 0.4, shadow: 0.2 } })
  track(p, 112, B - 2, m.soil)
  // Osario: un costillar de casi dos metros clavado en el suelo.
  ribs(p, 118, B + 1, 64, 5)
  skull(p, 132, B + 1, 36, 1)
  longBone(p, 24, B - 3, 46, B - 8, 5)
  if (p.wet) {
    // Bajo el mar no hay poza: el arrecife toma el arco.
    p.life.push(motion('bubbles', 62, B - 10, 24, 80, '#ecfff8', { s: 6 }), motion('fish', 172, 44, 90, 40, '#8fd0ff', { c2: '#ffffff', s: 7 }))
  } else {
    const hot = m.plant === 'ash'
    const pool = poolRamp(m)
    const edge = (x: number): number => Math.sqrt(Math.max(0, 1 - Math.pow((x - 214) / 42, 2)))
    p.begin()
    p.area(170, B - 11, 259, B + 1, (x, y) => {
      if (y < B - 1 - edge(x) * 9) return null
      const n = p.noise(x * 0.5, y * 3, 7, 3)
      return tone(pool, (n - 0.5) * 1.8 + (y < B - edge(x) * 9 + 1 ? 0.7 : 0) - (y - B + 10) * 0.05)
    })
    p.end({ ink: 0.35, shadow: 0 })
    for (const [x, r, h] of [[170, 11, 11], [190, 7, 6], [238, 8, 7], [260, 13, 15]] as const) rock(p, x, B + 2, r, h, S[(x >> 1) % S.length] ?? m.rock, x, { facet: 6, cap: m.cap })
    const c = hex(pool[6])
    if (biome !== 'ash_peaks' && !cold) waterfall(p, 236, B - 60, B - 6, 4, ramp(hex(pool[5]), 0.9, '#2a6a94', '#ffffff'), 8)
    p.life.push(motion('glint', 178, B - 8, 70, 7, c, { s: 3 }), motion(hot ? 'ember' : 'mist', 176, hot ? B - 6 : B - 16, 76, hot ? 40 : 9, hot ? '#ff9a3a' : '#e4f0f4', { c2: '#fff0a0', s: 5 }))
    if (hot || m.plant === 'glow') p.life.push(motion('glow', 214, B - 6, 96, 44, hex(pool[4]), { s: 6 }))
    if (!cold && !hot) p.life.push(motion('dragonfly', 200, 54, 56, 34, '#4ad0c0', { c2: '#e8ffff', s: 3, z: 2 }))
  }
  plant(p, m, 8, B + 1, 15, 5)
  plant(p, m, 162, B + 1, 17, 10)
  plant(p, m, 268, B + 1, 15, 14)
}

function denLights(p: Stage, m: Mats, explored: boolean): void {
  // La familia pequeña no se marcha: son dos pares de ojos a ras de suelo.
  p.life.push(motion('eyes', 66, B - 17, 7, 1, '#b8ff7a', { c2: '#5ad04a', s: 4 }), motion('eyes', 83, B - 13, 6, 1, '#b8ff7a', { c2: '#5ad04a', s: 9 }))
  if (m.plant === 'ash' || m.plant === 'glow') for (const [x, y, l] of [[22, 66, 26], [100, 84, 22]] as const) {
    p.glow(x + l / 2, y, l * 0.8, 11, HOT, 0.4)
    fissure(p, x, y, l, x, CORE, HOT, rgb('#3a1418'))
  }
  if (explored) p.life.push(motion('flit', 60, 40, 120, 50, '#ffe08a', { c2: '#fffbe0', s: 2 }))
}

/** Guarida del Apex: la gran boca, la madriguera de sus vecinos, el osario y la poza bajo el arco. */
export function caveParts(m: Mats, biome: PlayableBiomeId, explored: boolean): readonly Part[] {
  return [
    { x: 284, paint: (p) => den(p, m, biome), light: (p) => denLights(p, m, explored) },
    { x: 0, paint: (p) => lair(p, m, biome, explored), light: (p) => lairLights(p, m, explored) },
  ]
}
