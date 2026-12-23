import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { AMBER, awning, cable, CONCRETE, DARK_STEEL, LIT, OAK, PINE, post, rail, STEEL, truss, WHITE } from '../art/build'
import { anemone, brainCoral, branchCoral, cycad, fanCoral, fernBush, kelp, treeFern, tubes } from '../art/flora'
import { arch, waterfall } from '../art/geo'
import { clump, limb, mass, rock, spread } from '../art/nature'
import { clamp, mix, Painter, ramp, rgb, tone, type Ramp, type RGB } from '../art/Painter'
import { gradePhase, wave } from '../backgrounds/biomeKit'
import { rngOf } from '../backgrounds/bakeKit'
import { hash } from '../sprites/dino/Raster'
import { motion } from '../Motion'
import { fan, lookOf } from './people'
import type { PlotBuilder } from './PlotArt'

/**
 * Oceanario: cada especie tiene su laguna de arrecife partida por la mitad, que deja ver a la vez el salto y
 * el fondo. Las grandes se rodean de gradas; las demás, de un acantilado con cascadas y un mirador de madera.
 * El paseo del público la cruza por debajo del agua, dentro de un túnel de cristal: las láminas de detrás
 * llevan el interior del túnel y las de delante, su vidrio y el arrecife, con los animales por encima.
 */
export interface OceanSpec {
  readonly w: number
  /** Superficie y fondo (px desde arriba). */
  readonly surface: number
  readonly bed: number
  readonly phase: DayPhase
  /** 1 gradas y banderas · 2 cubierta de velas · 3 pantalla gigante y surtidores. */
  readonly tier: number
  readonly seed: number
  /** Cala natural en lugar de graderío. */
  readonly cove: boolean
  /** Ventana que se pinta de un fondo más ancho (Safari); sin ella, la laguna entera. */
  readonly from?: number
  readonly to?: number
}

const inside = (s: OceanSpec, x: number, m = 40): boolean => x > (s.from ?? 0) - m && x < (s.to ?? s.w) + m

/** Lo que las rocas de las orillas sobresalen del ancho de la laguna, por cada lado. */
export const OCEAN_MARGIN = 26
/** Suelo del túnel (donde pisa el público) y su techo. */
const TUBE_FLOOR = GROUND_Y - 22
const TUBE_TOP = TUBE_FLOOR - 25

const REEF = ramp('#6f8f94', 1, '#123a5e', '#e8fff2')
const CLIFF = ramp('#a39a8a', 1, '#2c3a58', '#fff6e0')
const ALGAE = ramp('#7f9c4a')
const KELP = ramp('#7d9a35', 1, '#173f3a', '#f2ffb0')
const PINK = ramp('#ec5f8f', 1, '#4a1450', '#ffe3ea')
const ORANGE = ramp('#f08a3a', 1, '#6a1f3a', '#fff0c0')
const PURPLE = ramp('#9a62d6', 1, '#2a1660', '#f3ddff')
const YELLOW = ramp('#eac648', 1, '#7a4a20', '#fffbd8')
const TEAL = ramp('#3fc3ae', 1, '#0c4a5c', '#e6fff4')
const TIP = ramp('#f4ece4', 0.8, '#7a86b0')
const SAND = ramp('#e2d2a4', 0.9, '#3f6f96')
const LEAF = ramp('#5a9a3e')
const LEAF_D = ramp('#3f7f3c')
const FERN = ramp('#6fae3e')
const BARK = ramp('#8a6a44')
const STAND = ramp('#c9d2da', 0.9, '#3a4a70', '#ffffff')
const SEAT_A = ramp('#1f9aa8', 0.9)
const SEAT_B = ramp('#f2a03c', 0.9)
const SAIL = ramp('#eef4f6', 0.75, '#6a86b8', '#ffffff')
const F = { tilt: 0, crack: false }
const FOAM: RGB = rgb('#f4feff')

/** Color del agua por fase, de la superficie al fondo. De noche la laguna está iluminada por dentro. */
const WATER: Readonly<Record<DayPhase, readonly string[]>> = {
  dawn: ['#a6e4ee', '#62bcd6', '#2f86b8', '#245f98'],
  day: ['#9af0f4', '#49c4e4', '#1f8fcb', '#1763a6'],
  dusk: ['#f0b8b0', '#8f86c8', '#3f68b0', '#274a90'],
  night: ['#4fa6f0', '#2468c4', '#173f92', '#102a66'],
}

export interface Hues {
  readonly at: (t: number) => RGB
  readonly body: Ramp
}

export function hues(phase: DayPhase): Hues {
  const s = WATER[phase].map(rgb)
  return {
    at: (t) => {
      const k = clamp(t, 0, 1) * (s.length - 1)
      const i = Math.min(s.length - 2, Math.floor(k))
      return mix(s[i] ?? FOAM, s[i + 1] ?? FOAM, k - i)
    },
    body: ramp(WATER[phase][2] ?? '#1f8fcb', 1, WATER[phase][3] ?? '#1763a6', '#f4feff'),
  }
}

/** Color del agua a media altura del túnel. */
export const waterTint = (phase: DayPhase): RGB => hues(phase).at(0.22)

/** Perfil de la roca que cierra cada orilla: ancha abajo, en repisas, sin una sola línea recta. */
function bankAt(y: number, s: OceanSpec, side: number): number {
  const t = clamp((y - s.surface + 22) / (s.bed - s.surface + 26), 0, 1)
  return 15 + t * t * 20 + Math.sin(y * 0.21 + side * 2.1) * 3.2 + Math.sin(y * 0.09 + side) * 3
}

// ------------------------------------------------------------------ graderío

const ROW = 7
const rowsOf = (s: OceanSpec): number => clamp(Math.floor((s.surface - 22) / ROW), 1, 4)

function stands(p: Painter, s: OceanSpec): void {
  const n = rowsOf(s)
  const x0 = 12
  const x1 = s.w - 12
  const foot = s.surface - 3
  const top = foot - n * ROW - 3
  // Estructura: muro de remate con franja ámbar y costillas que asoman por detrás.
  p.begin()
  p.area(x0, top - 6, x1, foot, (x, y) => {
    if (y < top - 4) return tone(STAND, 0.7)
    if (y < top - 2) return tone(AMBER, x % 24 < 1 ? -0.5 : 0.1)
    return tone(STAND, (x % 24 < 1 ? -0.7 : -0.1) - (y - top) * 0.03)
  })
  p.end({ ink: 0.5, shadow: 0 })
  // Bancadas: tabica en sombra, huella clara y asientos por sectores.
  for (let r = n - 1; r >= 0; r--) {
    const y = foot - r * ROW
    p.area(x0, y - ROW, x1, y, (x, yy) => {
      const k = yy - (y - ROW)
      const aisle = (x - x0) % 74 < 7
      if (aisle) return tone(STAND, k % 3 === 0 ? 0.55 : -0.05)
      if (k === 0) return tone(STAND, 0.35)
      const seat = Math.floor((x - x0) / 74) % 2 ? SEAT_A : SEAT_B
      if (k < 5) return tone(seat, (x % 8 === 0 ? -0.75 : 0.1) - k * 0.13)
      return tone(STAND, -0.55)
    })
  }
}

function crowdOn(p: Painter, s: OceanSpec, cheer: boolean): void {
  const n = rowsOf(s)
  const foot = s.surface - 3
  for (let r = n - 1; r >= 0; r--) {
    const y = foot - r * ROW
    for (let i = 0; ; i++) {
      const x = 14 + i * 8
      if (x > s.w - 24) break
      if ((x - 12) % 74 < 8 || (x + 6 - 12) % 74 < 5) continue
      const id = r * 211 + i
      if (hash(id, 91) > 0.86) continue
      p.begin()
      fan(p, x, y, lookOf(id, 7), cheer && hash(id, 23) < 0.85)
      p.end({ ink: 0.5, shadow: 0.12 })
    }
  }
}

/** Lo que va por encima del público: velas, pantalla, banderas, barandilla y pasarela. */
function overhead(p: Painter, s: OceanSpec, lit: boolean): void {
  const n = rowsOf(s)
  const foot = s.surface - 3
  const top = foot - n * ROW - 9
  const { w } = s
  if (s.tier >= 2) {
    // Cubierta de velas tensadas entre mástiles inclinados.
    const span = Math.max(66, Math.round((w - 40) / Math.max(2, Math.round((w - 40) / 96))))
    for (let x = 20; x < w - 30; x += span) {
      const e = Math.min(w - 18, x + span)
      const hi = Math.max(10, top - 9)
      p.begin()
      p.area(x, hi - 2, e, top + 8, (px, py) => {
        const t = (px - x) / (e - x)
        const a = hi + Math.sin(t * Math.PI) * 3 + t * 2
        const b = top + 9 - Math.sin(t * Math.PI) * 4
        if (py < a || py > b) return null
        const v = (py - a) / Math.max(1, b - a)
        return tone(SAIL, 0.75 - v * 0.9 - Math.abs(t - 0.4) * 0.7 + (Math.floor(t * 6) % 2 ? 0.06 : -0.08) + (lit ? 0.1 : 0))
      })
      p.end({ ink: 0.45, shadow: 0.2 })
      post(p, x, hi - 3, foot - 1, 2, WHITE, { end: { ink: 0.5, shadow: 0.1 } })
      cable(p, x, hi - 2, x + 9, top + 6, 0, [70, 84, 110], 0.8)
    }
  } else {
    const step = 58
    for (let x = 26, k = 0; x < w - 20; x += step, k++) {
      post(p, x, Math.max(9, top - 14), top + 4, 1, WHITE, { end: { ink: 0.5, shadow: 0 } })
      awning(p, x + 1, x + 14, Math.max(9, top - 14), 6, k % 3 === 0 ? ORANGE : k % 3 === 1 ? TEAL : ramp('#3f7fd0'), WHITE, { stripe: 5, flare: 0, end: { ink: 0.45, shadow: 0 } })
    }
  }
  if (s.tier >= 3 && w > 260) {
    // Pantalla gigante con la silueta de un plesiosaurio.
    const cx = Math.round(w * 0.5)
    const y = Math.max(10, top - 10)
    truss(p, cx - 30, y + 18, cx - 30, foot - ROW * 2, 5, 5, STEEL, 6)
    truss(p, cx + 30, y + 18, cx + 30, foot - ROW * 2, 5, 5, STEEL, 6)
    p.begin()
    p.rect(cx - 37, y - 2, 75, 25, tone(DARK_STEEL, -0.2))
    p.area(cx - 35, y, cx + 36, y + 21, (px, py) => {
      const u = px - cx
      const v = py - y - 11
      const body = Math.hypot(u / 15, v / 4.6) < 1
      const neck = u > 8 && u < 27 && Math.abs(v + (u - 8) * 0.32 - Math.sin(u * 0.2) * 1.2) < 1.7
      const head = Math.hypot((u - 28) / 4.2, (v + 6.4) / 2.2) < 1
      const tail = u < -12 && u > -27 && Math.abs(v - 0.5) < 1.6 + (u + 12) * 0.07
      const fin = Math.abs(u - 5 + v * 0.8) < 2.6 && v > 2 && v < 9
      const fin2 = Math.abs(u + 8 + v * 0.8) < 2.4 && v > 2 && v < 8
      if (body || neck || head || tail || fin || fin2) return tone(AMBER, 0.55 - v * 0.09)
      return tone(TEAL, -0.55 + (py - y) * 0.015 + ((px + py) % 9 === 0 ? 0.25 : 0))
    })
    p.end()
  }
  // Pasarela de la grada baja con barandilla y salvavidas.
  p.begin()
  p.area(10, foot, w - 10, foot + 3, (x, y) => (y === foot ? tone(WHITE, 0.7) : tone(STAND, (x % 16 === 0 ? -0.7 : -0.15) - (y - foot) * 0.2)))
  p.end({ ink: 0.55, shadow: 0 })
  rail(p, 12, w - 12, foot - 5, 5, STEEL, 9, { ink: 0.35, shadow: 0 })
  for (let x = 58; x < w - 30; x += 148) {
    p.begin()
    p.area(x - 3, foot - 7, x + 4, foot, (px, py) => {
      const d = Math.hypot(px - x, py - foot + 3.5)
      return d > 3.4 || d < 1.4 ? null : (Math.floor((Math.atan2(py - foot + 3.5, px - x) / Math.PI + 1) * 4) % 2 ? tone(WHITE, 0.6) : tone(ORANGE, 0.1))
    })
    p.end({ ink: 0.45, shadow: 0 })
  }
}

// ------------------------------------------------------------------ bajo el agua

/** Interior del túnel de cristal: el agua clara al otro lado, la luz del techo y el suelo por el que se camina. */
export function tubeBack(p: Painter, x0: number, x1: number, water: RGB, lit: boolean): void {
  const h = TUBE_FLOOR - TUBE_TOP
  p.area(x0, TUBE_TOP, x1, TUBE_FLOOR + 5, (x, y) => {
    const v = (y - TUBE_TOP) / h
    if (y >= TUBE_FLOOR) return y === TUBE_FLOOR ? tone(WHITE, 0.55) : y === TUBE_FLOOR + 4 ? tone(DARK_STEEL, -0.5) : tone(STAND, (x % 11 === 0 ? -0.75 : -0.2) - (y - TUBE_FLOOR) * 0.12)
    if (y === TUBE_TOP + 1) return tone(LIT, x % 22 < 13 ? 0.95 : 0.1)
    const pool = 1 - Math.abs(((x + 4) % 22) - 11) / 11
    const c = mix(water, lit ? [255, 226, 160] : [255, 255, 255], (lit ? 0.3 : 0.24) + (1 - v) * 0.2 * pool)
    // Aros del fondo, a contraluz.
    return (x + 11) % 22 === 0 ? mix(c, [30, 60, 100], 0.35) : c
  })
}

/** Vidrio del túnel por delante del público: aros de acero, brillos corridos y pilares hasta el fondo. */
export function tubeFront(p: Painter, x0: number, x1: number, bed: number): void {
  p.begin()
  for (let x = x0 + 33; x < x1; x += 66) p.area(x - 2, TUBE_FLOOR + 5, x + 3, bed + 4, (px, y) => tone(CONCRETE, 0.3 - (px - x) * 0.25 - (y - TUBE_FLOOR) * 0.012))
  p.end({ ink: 0.5, shadow: 0 })
  for (let y = TUBE_TOP; y < TUBE_FLOOR; y++) {
    const v = (y - TUBE_TOP) / (TUBE_FLOOR - TUBE_TOP)
    for (let x = x0; x < x1; x++) p.put(x, y, FOAM, 0.05 + Math.pow(1 - v, 3) * 0.3)
  }
  for (let x = x0; x < x1; x++) {
    p.put(x, TUBE_TOP - 1, tone(STEEL, 0.75))
    p.put(x, TUBE_TOP - 2, [30, 52, 90], 0.7)
    if (p.noise(x, 5, 9, 3) > 0.36) p.put(x, TUBE_TOP + 4, FOAM, 0.75)
    if (p.noise(x, 9, 7, 5) > 0.6) p.put(x, TUBE_TOP + 6, FOAM, 0.4)
    p.put(x, TUBE_FLOOR - 7, FOAM, 0.16)
    p.put(x, TUBE_FLOOR + 5, [24, 44, 80], 0.75)
  }
  p.begin()
  for (let x = x0 + 11; x < x1; x += 22) for (let y = TUBE_TOP - 2; y < TUBE_FLOOR + 6; y++) {
    const v = (y - TUBE_TOP) / (TUBE_FLOOR - TUBE_TOP)
    const o = Math.round(Math.pow(Math.abs(v - 0.62), 2.4) * 7)
    p.put(x + o, y, tone(STEEL, 0.65 - v * 0.5))
    p.put(x + o + 1, y, tone(DARK_STEEL, 0.1 - v * 0.4))
  }
  p.end({ ink: 0.35, shadow: 0 })
}

export function volume(p: Painter, s: OceanSpec, hue: Hues): void {
  const { surface: S, bed: B, w } = s
  const from = s.from ?? 0
  const to = s.to ?? w
  p.area(from, S, to, GAME_HEIGHT, (x, y) => {
    const t = (y - S) / (B - S + 6)
    return hue.at(t + (p.noise(x, y * 1.4, 26, 3) - 0.5) * 0.12)
  })
  // Red de luz bajo la superficie y haces que bajan en diagonal.
  for (let y = S; y < S + 20; y++) for (let x = from; x < to; x++) {
    const v = Math.abs(p.noise(x, y * 3.1 + wave(x, [3, 5, 0]), 15, 4) - 0.5) + Math.abs(p.noise(x, y * 3, 9, 9) - 0.5) * 0.6
    const a = clamp(1 - (y - S) / 18, 0, 1)
    if (v < 0.12 * a + 0.03) p.put(x, y, FOAM, a * (v < 0.06 ? 0.7 : 0.32))
  }
  const beams = Math.round(w / 62)
  for (let i = 0; i < beams; i++) {
    const x0 = ((i + 0.3 + hash(i, 3) * 0.5) * w) / beams
    const bw = 6 + hash(i, 5) * 12
    if (!inside(s, x0, 70)) continue
    for (let y = S; y < B; y++) {
      const t = (y - S) / (B - S)
      const cx = x0 + t * 24
      const hw = (bw * (1 + t * 0.9)) / 2
      for (let x = Math.round(cx - hw); x <= cx + hw; x++) p.put(x, y, FOAM, 0.2 * (1 - t * 0.75) * (Math.abs(x - cx) < hw * 0.55 ? 1 : 0.5))
    }
  }
}

export function reefFar(p: Painter, s: OceanSpec, hue: Hues): Painter {
  const { bed: B, w, seed } = s
  const top = (x: number): number => B - 34 + Math.sin(x * 0.03 + 1 + seed) * 7 + Math.sin(x * 0.071 + seed * 2) * 5 - clamp(1 - x / 70, 0, 1) * 30 - clamp(1 - (w - x) / 70, 0, 1) * 30
  mass(p, s.from ?? 0, s.to ?? w, top, GAME_HEIGHT, REEF, { facet: 11, moss: ALGAE, relief: 18, seed: 9 + seed })
  for (const x of spread(w, Math.round(w / 34), rngOf(71 + seed))) {
    if (!inside(s, x)) continue
    const k = Math.floor(hash(Math.round(x), 5, seed) * 4)
    if (k === 0) branchCoral(p, x, top(x) + 3, 15, ORANGE, TIP, Math.round(x))
    else if (k === 1) fanCoral(p, x, top(x) + 3, 9, PURPLE, Math.round(x))
    else if (k === 2) brainCoral(p, x, top(x) + 5, 9, 7, YELLOW, Math.round(x))
    else tubes(p, x, top(x) + 4, 13, PINK, Math.round(x))
  }
  p.grade([1, 1, 1, 1, 0, 0, 0], hue.at(0.55), 0.5)
  return p
}

const bedOf = (B: number, seed: number) => (x: number): number => B - 4 + Math.sin(x * 0.04 + seed) * 2 + Math.sin(x * 0.11 + 1 + seed) * 1.2

/** Algas pardas del fondo: en lámina propia, porque la corriente las mece sin parar. */
export function kelpBeds(p: Painter, s: OceanSpec): Painter {
  const { bed: B, surface: S, w, seed } = s
  for (let i = 0; i < Math.round(w / 110) + 1; i++) {
    const x = 34 + ((i * 131 + seed * 47) % Math.max(60, w - 68))
    if (!inside(s, x)) continue
    kelp(p, x, B + 2, (B - S) * (0.62 + hash(i, 3, seed) * 0.3), KELP, i + 3)
    kelp(p, x + 9, B + 2, (B - S) * (0.42 + hash(i, 5, seed) * 0.3), KELP, i + 23)
  }
  return p
}

/** Pieza grande del fondo: arco de roca, costillar fósil, chimeneas o amonites gigante. */
function centrepiece(p: Painter, ax: number, B: number, kind: number, seed: number): void {
  if (kind === 0) {
    // Arco de roca que los animales rodean.
    arch(p, ax, B + 1, 34, 38, 11, [REEF, ramp('#8a9a8c', 1, '#1a4460', '#f0fff0')], 5, { ink: 0.5, shadow: 0.2 })
    branchCoral(p, ax - 16, B - 26, 13, ORANGE, TIP, 5)
    fanCoral(p, ax + 14, B - 28, 10, PURPLE, 7)
  } else if (kind === 1) {
    // Costillar fósil que asoma de la arena.
    const bone = ramp('#cfc6a8', 1, '#3f5a78', '#fffbe8')
    for (let i = 0; i < 6; i++) {
      const h = 24 - Math.abs(i - 2.4) * 4.5
      const x = ax - 26 + i * 10
      limb(p, [[x, B], [x - 5, B - h * 0.55], [x + 2, B - h]], 3, 1.6, bone, i + seed, {})
    }
    limb(p, [[ax - 40, B - 2], [ax + 34, B - 4]], 5, 3, bone, seed, { rings: 8 })
    anemone(p, ax + 6, B - 4, 7, PINK, TIP, 9)
  } else if (kind === 2) {
    // Chimeneas hidrotermales, con su burbujeo.
    for (const [dx, h, ww] of [[-12, 26, 8], [0, 36, 10], [13, 21, 7]] as const) {
      p.begin()
      p.area(ax + dx - ww, B - h, ax + dx + ww, B + 2, (x, y) => {
        const v = (y - B + h) / h
        const hw = ww * (0.45 + v * 0.55) + (p.noise(x, y, 4, seed) - 0.5) * 3
        const u = (x - ax - dx) / hw
        if (Math.abs(u) > 1) return null
        return v < 0.07 ? tone(ORANGE, 0.4) : tone(REEF, -0.35 - u * 0.5 + p.relief(x, y, 5, seed + 3) * 0.9)
      })
      p.end({ ink: 0.55, shadow: 0.2 })
      p.life.push(motion('bubbles', ax + dx - 3, B - h, 7, 44, '#e8fbff', { s: seed + dx }))
    }
    tubes(p, ax + 24, B, 13, PINK, 4)
  } else ammonite(p, ax, B - 5, 10)
}

/** Fondo cercano: arena con cáusticas, corales y las piezas grandes. */
export function reefNear(p: Painter, s: OceanSpec): Painter {
  const { bed: B, w, seed } = s
  const bed = bedOf(B, seed)
  // Una pieza grande cada ~330 px, todas distintas.
  const n = Math.max(1, Math.round(w / 330))
  const from = s.from ?? 0
  const to = s.to ?? w
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? Math.round(w * (seed % 2 ? 0.34 : 0.62)) : Math.round((w * (i + 0.5)) / n + (hash(i, seed, 61) - 0.5) * 60)
    if (inside(s, x, 60)) centrepiece(p, x, B, (seed + i) % 4, seed + i)
  }
  mass(p, from, to, bed, GAME_HEIGHT, SAND, { relief: 12, seed: 12 + seed })
  for (let x = from; x < to; x++) for (let y = Math.round(bed(x)); y < GAME_HEIGHT; y++) {
    const v = Math.sin((y - bed(x)) * 1.25 + wave(x, [2.2, 6, 0], [1.4, 13, 1]))
    if (v > 0.72) p.put(x, y, SAND[5])
    else if (v < -0.82) p.put(x, y, SAND[2])
    const c = Math.abs(p.noise(x, y * 2.2, 13, 31) - 0.5) + Math.abs(p.noise(x, y * 2.2, 8, 35) - 0.5) * 0.6
    if (c < 0.055) p.put(x, y, FOAM, 0.5)
  }
  const kinds = [ORANGE, PINK, YELLOW, PURPLE, TEAL] as const
  const at = spread(w - 60, Math.max(4, Math.round(w / 46)), rngOf(33 + seed))
  at.forEach((q, i) => {
    const x = 30 + q
    if (!inside(s, x)) return
    const r: Ramp = kinds[(i + seed) % kinds.length] ?? PINK
    const b = bed(x) + 2
    switch ((i + seed) % 6) {
      case 0: branchCoral(p, x, b, 19, r, TIP, i + 3); break
      case 1: brainCoral(p, x, b, 13, 10, r, i + 5); break
      case 2: fanCoral(p, x, b, 14, r, i + 7); break
      case 3: rock(p, x, b + 1, 13, 14, REEF, i + 9, { cap: ALGAE, facet: 6 }); break
      case 4: tubes(p, x, b, 17, r, i + 11, 4); break
      default: anemone(p, x, b, 9, r, TIP, i + 13)
    }
  })
  return p
}

function ammonite(p: Painter, cx: number, cy: number, r: number): void {
  const bone = ramp('#d8c8a0', 1, '#4a5a78', '#fffbe8')
  p.begin()
  p.area(cx - r - 1, cy - r - 1, cx + r + 2, cy + 6, (x, y) => {
    const dx = x - cx
    const dy = y - cy
    const d = Math.hypot(dx, dy)
    if (d > r) return null
    const a = Math.atan2(dy, dx) / (Math.PI * 2) + 0.5
    const turn = (Math.log(Math.max(0.6, d)) * 1.9 - a + 9) % 1
    if (turn < 0.16) return tone(bone, -0.8)
    const rib = Math.sin(a * Math.PI * 2 * 15 + d * 0.4) > 0.55
    return tone(bone, 0.35 - (dx + dy) / (r * 2.6) - (rib ? 0.35 : 0) - (turn > 0.8 ? 0.3 : 0))
  })
  p.end({ ink: 0.55, shadow: 0.3 })
}

// ------------------------------------------------------------------ orillas

/** Roca de la orilla: baja en repisas, con cascada, cícadas y helechos arriba. `near` = la parte que tapa al animal. */
function bank(p: Painter, s: OceanSpec, side: 0 | 1, near: boolean): void {
  const { surface: S, w } = s
  const M = OCEAN_MARGIN
  const X = (d: number): number => (side ? M + w - 1 - d : M + d)
  const top = S - (near ? 6 : 21)
  const x0 = side ? M + w - 62 : 0
  p.begin()
  p.area(x0, top - 6, x0 + 62 + M, GAME_HEIGHT, (x, y) => {
    const d = side ? M + w - 1 - x : x - M
    const edge = bankAt(y, s, side) * (near ? 0.62 : 1) + (p.noise(x, y, 5, side + 3) - 0.5) * 5
    const n = (p.noise(x, 0, 7, side + 9) - 0.5) * 7
    // Hacia la laguna baja en repisas; hacia fuera, en un talud que muere en el suelo.
    const roof = d >= 0 ? top + d * 0.32 + n : top + Math.pow(-d, 1.25) * (near ? 1.5 : 1.25) + n
    if (d > edge || y < roof || (d < 0 && y > 129 + n * 0.4 + (near ? 4 : 0))) return null
    p.facet(x, y, 9, side * 17 + 5, F)
    const out = clamp((d - edge + 7) / 7, 0, 1)
    let l = F.tilt * 0.4 - (F.crack ? 0.5 : 0) + p.relief(x, y, 8, side + 2) * 0.7 + (side ? 0.35 : -0.1) * out + (d < 0 ? (side ? -0.35 : 0.25) : 0)
    if (y < roof + 3) l += 0.35
    if (y > S && d > 0) l -= 0.12
    if (d > 0 && y > S - 3 && y < S + 4) l -= 0.3
    if ((y < S - 4 || d < 0) && p.fbm(x, y, 12, side + 40) > 0.54) return tone(LEAF, l * 0.7)
    if (y > S + 6 && p.fbm(x, y, 12, side + 44) > 0.6) return tone(ALGAE, l * 0.7)
    return tone(y > S + 1 && d > 0 ? REEF : CLIFF, l)
  })
  p.end({ ink: 0.55, shadow: 0.3 })
  if (near) {
    clump(p, X(4), top + 5, 11, 7, LEAF_D, side + 60, { leaf: 3, ragged: 0.7, dots: PINK, dotAmount: 0.12 })
    fernBush(p, X(15), top + 12, 9, FERN, side + 63)
    clump(p, X(-15), 126, 12, 9, LEAF, side + 64, { leaf: 3, ragged: 0.7, dots: YELLOW, dotAmount: 0.08 })
    fernBush(p, X(-6), 131, 10, FERN, side + 66)
    return
  }
  waterfall(p, X(22), S - 15, S + 2, 8, ramp('#bfeaf6', 0.8, '#3f8fc8', '#ffffff'), side + 5)
  cycad(p, X(9), S - 17, 19, FERN, BARK, side + 8)
  clump(p, X(24), S - 18, 9, 5, LEAF, side + 30, { leaf: 3, ragged: 0.6, dots: YELLOW, dotAmount: 0.12 })
  clump(p, X(-2), S - 11, 9, 8, LEAF_D, side + 34, { leaf: 3, ragged: 0.6 })
}

// ------------------------------------------------------------------ cala natural

/** Acantilado en herradura con cascadas, palmas y un mirador de madera a ras de agua. */
function coveBack(s: OceanSpec): { cliff: Painter; palms: Painter } {
  const { surface: S, w, seed } = s
  const cliff = new Painter(w, GAME_HEIGHT)
  const top = (x: number): number => {
    const u = Math.abs(x / w - 0.5) * 2
    return S - 19 - Math.pow(u, 1.6) * 17 + Math.sin(x * 0.06 + seed) * 4 + Math.sin(x * 0.17 + seed * 3) * 2
  }
  mass(cliff, 0, w, top, S + 4, CLIFF, { facet: 12, moss: LEAF, relief: 14, seed: 21 + seed, gully: 0.7, ridge: 1, end: { ink: 0.5, shadow: 0 } })
  for (const f of seed % 2 ? [0.2, 0.71] : [0.31, 0.83]) waterfall(cliff, w * f, Math.round(top(w * f)) + 3, S + 1, 9 + (seed % 3) * 2, ramp('#bfeaf6', 0.8, '#3f8fc8', '#ffffff'), seed + f * 10)
  for (const x of spread(w - 20, Math.round(w / 26), rngOf(seed + 5))) clump(cliff, 10 + x, top(10 + x) + 2, 9 + hash(Math.round(x), 3) * 5, 5, hash(Math.round(x), 5) > 0.5 ? LEAF : LEAF_D, Math.round(x), { leaf: 3, ragged: 0.7, dots: YELLOW, dotAmount: hash(Math.round(x), 7) > 0.7 ? 0.1 : 0 })
  const palms = new Painter(w, GAME_HEIGHT)
  for (const [f, h] of [[0.1, 26], [0.44, 21], [0.56, 27], [0.93, 24]] as const) {
    const x = w * f
    treeFern(palms, x, top(x) + 5, Math.min(h, top(x) - 12), FERN, BARK, seed + Math.round(f * 50))
  }
  return { cliff, palms }
}

/** Mirador de la cala: tarima sobre pilotes, baranda y sombrillas. */
function coveDeck(p: Painter, s: OceanSpec, lit: boolean): void {
  const foot = s.surface - 3
  const [a, b] = coveSpan(s)
  for (let x = a + 6; x < b; x += 22) post(p, x, foot, s.surface + 9, 3, BARK, { kind: 'wood', end: { ink: 0.55, shadow: 0 } })
  p.begin()
  p.area(a, foot, b, foot + 3, (x, y) => (y === foot ? tone(PINE, 0.7) : tone(PINE, (x % 8 === 0 ? -0.8 : -0.1) - (y - foot) * 0.15)))
  p.end({ ink: 0.55, shadow: 0.2 })
  rail(p, a + 1, b - 3, foot, 6, OAK, 11, { ink: 0.35, shadow: 0 })
  for (let x = a + 26; x < b - 12; x += 62) {
    post(p, x, foot - 19, foot, 1, WHITE, { end: { ink: 0.5, shadow: 0 } })
    awning(p, x - 9, x + 10, foot - 22, 4, (x >> 1) % 2 ? TEAL : ORANGE, WHITE, { stripe: 4, flare: 2, end: { ink: 0.45, shadow: 0.1 } })
  }
  if (lit) for (let x = a + 6; x < b; x += 22) p.rect(x - 1, foot - 7, 3, 2, tone(LIT, 1))
}
const coveSpan = (s: OceanSpec): readonly [number, number] => [Math.round(s.w * (s.seed % 2 ? 0.3 : 0.4)), Math.round(s.w * (s.seed % 2 ? 0.62 : 0.74))]

// ------------------------------------------------------------------ horneado

export function* oceanSteps(s: OceanSpec, out: PlotBuilder): Generator<void, void> {
  const { w, surface: S, bed: B, phase } = s
  const lit = phase === 'night' || phase === 'dusk'
  const hue = hues(phase)
  const back = new Painter(w, GAME_HEIGHT)
  const over = new Painter(w, GAME_HEIGHT)
  let palms: Painter | null = null
  if (s.cove) {
    const c = coveBack(s)
    back.over(c.cliff)
    palms = c.palms
    gradePhase(palms, phase)
    coveDeck(over, s, lit)
  } else {
    stands(back, s)
    overhead(over, s, lit)
  }
  gradePhase(back, phase, phase === 'night' && !s.cove ? 0.5 : 1)
  gradePhase(over, phase, 0.8)
  if (lit && !s.cove) for (let x = 40; x < w; x += 74) back.glow(x, S - 24, 46, 30, rgb('#ffe2a0'), 0.3)
  yield
  volume(back, s, hue)
  back.over(reefFar(new Painter(w, GAME_HEIGHT), s, hue))
  tubeBack(back, 0, w, hue.at(0.22), lit)
  out.still(back, 0)
  if (palms) out.swing(palms, 0, S - 14, 1.6, s.seed)
  yield
  const crowd = [false, true].map((cheer) => {
    const q = new Painter(w, GAME_HEIGHT)
    if (s.cove) coveCrowd(q, s, cheer)
    else crowdOn(q, s, cheer)
    gradePhase(q, phase, phase === 'night' ? 0.35 : 0.8)
    q.over(over)
    return q.canvas()
  })
  out.crowd = [crowd[0] as HTMLCanvasElement, crowd[1] as HTMLCanvasElement]
  yield

  // Por delante del público: el vidrio del túnel, las algas y el arrecife.
  const glass = new Painter(w, GAME_HEIGHT)
  tubeFront(glass, 0, w, B)
  if (lit) glass.glow(w / 2, TUBE_FLOOR - 12, w * 0.7, 22, rgb('#ffe2a0'), 0.18)
  out.still(glass, 1)
  const weed = kelpBeds(new Painter(w, GAME_HEIGHT), s)
  weed.grade([1, 1, 1, 1, 0, 0, 0], hue.at(0.4), 0.12)
  gradePhase(weed, phase, 0.4)
  out.swing(weed, 1, B, 4, s.seed * 1.7)
  const near = reefNear(new Painter(w, GAME_HEIGHT), s)
  near.grade([1, 1, 1, 1, 0, 0, 0], hue.at(0.4), 0.1)
  gradePhase(near, phase, 0.4)
  if (lit) {
    // Focos sumergidos al pie de las rocas y luces bajo la pasarela.
    for (let i = 0; i < Math.round(w / 120); i++) {
      const x = 50 + ((i * 127) % Math.max(60, w - 100))
      near.glow(x, B - 2, 30, 34, rgb('#8fe6ff'), 0.34)
      near.rect(x - 2, B - 3, 5, 2, FOAM)
    }
  }
  out.still(near, 1)
  yield
  const banks = (isNear: boolean): Painter => {
    const q = new Painter(w + OCEAN_MARGIN * 2, GAME_HEIGHT)
    for (const side of [0, 1] as const) bank(q, s, side, isNear)
    gradePhase(q, phase, 0.8)
    return q
  }
  out.still(banks(false), 1, -OCEAN_MARGIN)
  yield

  const f = new Painter(w, GAME_HEIGHT)
  // Agua por delante del animal: apenas un velo que se espesa con la profundidad.
  for (let y = S; y < GAME_HEIGHT; y++) for (let x = 0; x < w; x++) {
    const d = (y - S) / (B - S)
    const net = Math.abs(f.noise(x, y * 1.7, 13, 2) - 0.5) + Math.abs(f.noise(x + 5, y * 1.7, 8, 8) - 0.5)
    if (net < 0.06 && d < 0.75) f.put(x, y, FOAM, 0.2 - d * 0.2)
    else f.put(x, y, hue.at(0.25 + d * 0.6), 0.1 + d * 0.11)
  }
  // Juntas de los paneles acrílicos y sus reflejos.
  const panels = Math.max(2, Math.round(w / 128))
  for (let i = 1; i < panels; i++) {
    const x = Math.round((i * w) / panels)
    for (let y = S + 2; y < B + 2; y++) {
      f.put(x, y, FOAM, 0.24)
      f.put(x + 1, y, hue.at(0.9), 0.3)
    }
  }
  for (let i = 0; i < panels; i++) {
    const x0 = ((i + 0.18) * w) / panels
    for (const [o, ww, a] of [[0, 7, 0.09], [11, 2, 0.13]] as const) for (let y = S + 4; y < B - 4; y++) for (let k = 0; k < ww; k++) f.put(x0 + o + k + (B - y) * 0.45, y, FOAM, a)
  }
  // Zócalo: bordillo de mosaico con olas, delante del cristal.
  f.begin()
  f.area(0, B + 2, w, GAME_HEIGHT, (x, y) => {
    const k = y - B - 2
    if (k === 0) return tone(WHITE, 0.75)
    if (k === 1) return tone(WHITE, 0.1)
    const v = Math.sin(x * 0.26) * 1.4
    return k < 3.5 + v ? tone(TEAL, (x % 3 === 0 ? -0.35 : 0.15) + v * 0.12) : tone(ramp('#2f78b8'), (x % 3 === 1 ? -0.4 : 0) - 0.1)
  })
  f.end({ ink: 0.55, shadow: 0.3 })
  gradePhase(f, phase, 0.55)
  // Lámina de la superficie: cresta clara, segunda línea rota y borde del cristal.
  for (let x = 0; x < w; x++) {
    if (Math.min(x, w - 1 - x) <= bankAt(S, s, x < w / 2 ? 0 : 1) * 0.5) continue
    const run = f.noise(x, 3, 7, 11)
    f.put(x, S, FOAM, 0.6 + run * 0.4)
    if (run > 0.4) f.put(x, S + 1, FOAM, 0.55)
    if (run > 0.68) f.put(x, S + 2, FOAM, 0.35)
    if (run < 0.3) f.put(x, S - 1, FOAM, 0.4)
  }
  out.still(f, 2)
  out.still(banks(true), 2, -OCEAN_MARGIN)
  const fish = ['#ffd166', '#ff8f5a', '#8fe8ff', '#ff9fc4'] as const
  out.add(
    motion('glint', 24, S, w - 48, 3, '#f4feff', { s: s.seed, z: 2 }),
    motion('foam', 26, S, w - 52, 2, '#f4feff', { s: s.seed, z: 2 }),
    motion('bubbles', w * 0.2, B - 4, 16, B - S - 8, '#e8fbff', { s: s.seed, z: 1 }),
    motion('bubbles', w * 0.72, B - 4, 13, B - S - 8, '#e8fbff', { s: s.seed + 3, z: 1 }),
    motion('fish', 30, S + 12, w - 60, 16, fish[s.seed % 4] ?? '#ffd166', { c2: '#ffffff', s: s.seed, z: 1 }),
    motion('fish', 34, B - 32, w - 68, 13, fish[(s.seed + 1) % 4] ?? '#ff8f5a', { c2: '#fff2c0', s: s.seed + 5, z: 2 }),
  )
  if (!s.cove && s.tier >= 3) for (const x of [w * 0.24, w * 0.76]) out.add(motion('jet', x, S, 22, 24, '#f4feff', { s: 1, z: 1 }), motion('jet', x, S, -22, 24, '#f4feff', { s: 4, z: 1 }))
}

/** Público del mirador de la cala. */
function coveCrowd(p: Painter, s: OceanSpec, cheer: boolean): void {
  const foot = s.surface - 3
  const [a, b] = coveSpan(s)
  for (let i = 0; a + 5 + i * 10 < b - 10; i++) {
    if (hash(i, s.seed, 91) > 0.72) continue
    p.begin()
    fan(p, a + 5 + i * 10, foot, lookOf(i, s.seed + 7), cheer && hash(i, 23) < 0.85)
    p.end({ ink: 0.5, shadow: 0.12 })
  }
}
