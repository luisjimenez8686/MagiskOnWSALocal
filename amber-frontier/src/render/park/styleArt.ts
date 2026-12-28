import type { StyleId } from '../../game/progression/Livery'
import { ball, bar, cable, DARK_STEEL, GLASS, lamp, PINE, post, rail, STEEL, WHITE } from '../art/build'
import { clump } from '../art/nature'
import { packed, ramp, rgb, tone, type Painter, type RGB, type Ramp } from '../art/Painter'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'

/**
 * (L5·49) Estilos del Parque: la madera de siempre, la piedra del cañón, el acero del laboratorio y el ámbar dorado. Cambian el
 * paseo, sus barandas, las farolas, los bancos y la plaza. Se elige uno para todo el Parque y va horneado en cada tramo.
 */
let current: StyleId = 'timber'
/** Fija el estilo con el que se hornea desde ahora (lo llama `ParkRenderer` antes de cada paso). */
export const useStyle = (id: StyleId): void => {
  current = id
}
export const styleNow = (): StyleId => current

/** Arenisca del cañón, con su veta roja. */
const SANDSTONE = ramp('#d79a66', 0.95, '#4e2238', '#ffe9c8')
const REDSTONE = ramp('#b8623e', 0.95, '#3e1a34', '#ffd2a4')
/** Composite claro y luz fría del laboratorio. */
const COMPOSITE = ramp('#cfd8de', 0.9, '#3e5478', '#ffffff')
/** Latón y nogal. */
const BRASS = ramp('#e0a83c', 1, '#5e2622', '#fff4c0')
const WALNUT = ramp('#6e4630', 0.95, '#221428', '#e8b880')
const MARBLE = ramp('#ece2d0', 0.8, '#7a6a84', '#ffffff')
const HONEY = ramp('#f2a72c', 1, '#6a1f1c', '#fff6c0')
const LEAF = ramp('#5a9a3e')
const SAGE = ramp('#8aa86a', 0.9)
const FLAME = ramp('#f08a3a', 1, '#6a1f3a', '#fff0c0')
const PEARL = ramp('#f4f1ea', 0.8)

/** Luces propias: el led del acero y el globo del ámbar. Siguen encendidas de noche. */
export const LED: RGB = rgb('#c8fbff')
const GLOBE: RGB = rgb('#ffe08a')
const FLAME_LIT: RGB = [255, 240, 176]
export const STYLE_LIGHTS: readonly number[] = [packed(LED), packed(GLOBE), packed(FLAME_LIT)]

/** Suelo de la plaza y de la entrada: losa, junta y mosaico. */
export interface Floor {
  readonly slab: Ramp
  readonly joint: Ramp
  readonly mosaic: Ramp
}
const FLOORS: Readonly<Record<Exclude<StyleId, 'timber'>, Floor>> = {
  canyon: { slab: SANDSTONE, joint: ramp('#b4764e'), mosaic: REDSTONE },
  steel: { slab: COMPOSITE, joint: ramp('#6f8296'), mosaic: ramp('#4fb0bc', 0.9, '#1c4a72', '#eaffff') },
  amber: { slab: MARBLE, joint: ramp('#b08a4a'), mosaic: HONEY },
}
export const floorOf = (own: Floor): Floor => (current === 'timber' ? own : FLOORS[current])

/** Piedra de la fuente, y postes y vigas de la pérgola. */
export const fountainRamp = (own: Ramp): Ramp => (current === 'canyon' ? SANDSTONE : current === 'steel' ? COMPOSITE : current === 'amber' ? MARBLE : own)
export const pergolaRamps = (posts: Ramp, beams: Ramp): readonly [Ramp, Ramp] =>
  current === 'canyon' ? [SANDSTONE, REDSTONE] : current === 'steel' ? [WHITE, STEEL] : current === 'amber' ? [BRASS, WALNUT] : [posts, beams]
/** Color de la luz de las farolas. */
export const lampColor = (): string => (current === 'steel' ? '#bfeaff' : '#ffcf6a')

/** Paseo por el que camina el público. */
export function styledDeck(p: Painter, x0: number, x1: number, y: number): void {
  const id = current
  p.begin()
  p.area(x0, y, x1, y + 4, (x, yy) => {
    const top = yy === y
    const low = yy >= y + 3
    if (id === 'canyon') {
      // Losas de arenisca de largo desigual sobre un canto rojo.
      const k = Math.floor((x + Math.floor(x / 47) * 5) / 14)
      const joint = (x + Math.floor(x / 47) * 5) % 14 === 0
      if (low) return tone(REDSTONE, -0.35 + (hash(k, 9) - 0.5) * 0.3)
      return tone(SANDSTONE, (top ? 0.75 : 0.1) + (hash(k, 3) - 0.5) * 0.45 - (joint ? 0.7 : 0))
    }
    if (id === 'steel') {
      // Planchas claras con su canto metálico y un punto de luz cada cuatro.
      const k = Math.floor(x / 26)
      if (low) return tone(DARK_STEEL, x % 26 < 13 ? 0.1 : -0.15)
      if (yy === y + 2 && x % 26 === 13 && k % 2 === 0) return LED
      return tone(COMPOSITE, (top ? 0.85 : 0.15) - (x % 26 === 0 ? 0.9 : 0) + (hash(k, 4) - 0.5) * 0.12)
    }
    // Nogal pulido con filete de latón.
    const k = Math.floor(x / 11)
    if (low) return tone(WALNUT, -0.55)
    if (yy === y + 2) return tone(BRASS, 0.35 + ((x + 7) % 33 < 3 ? 0.5 : 0))
    return tone(WALNUT, (top ? 0.8 : 0.2) + (hash(k, 6) - 0.5) * 0.4 - (x % 11 === 0 ? 0.6 : 0))
  })
  p.end({ ink: 0.5, shadow: 0 })
}

/** Baranda del paseo, de diez píxeles (1,1 m), con sus farolas bajas en los mismos sitios que la de madera. */
export function styledRail(p: Painter, x0: number, x1: number, y: number, lit: boolean, lamps = true): void {
  if (current === 'canyon') stoneRail(p, x0, x1, y)
  else if (current === 'steel') glassRail(p, x0, x1, y, lit)
  else goldRail(p, x0, x1, y, lit)
  if (lamps) for (let x = x0 + 48; x < x1 - 10; x += 132) lamp(p, x, y + 10, 25, current === 'steel' ? WHITE : current === 'amber' ? BRASS : DARK_STEEL, { lit, arm: 3 })
}

/** Balaustrada: pasamanos de losa, balaustres torneados y un pilar cada cinco metros. */
function stoneRail(p: Painter, x0: number, x1: number, y: number): void {
  p.begin()
  for (let x = x0; x < x1; x++) {
    p.put(x, y - 1, tone(SANDSTONE, 0.95 - (hash(Math.floor(x / 15), 2) * 0.25)))
    p.put(x, y, tone(SANDSTONE, x % 15 === 0 ? -0.5 : 0.35))
    p.put(x, y + 8, tone(REDSTONE, 0.25))
    p.put(x, y + 9, tone(REDSTONE, -0.35))
    const u = (x - x0) % 5
    if (u < 2) for (let j = 1; j < 8; j++) p.put(x, y + j, tone(SANDSTONE, (u === 0 ? 0.35 : -0.25) - (j === 1 || j === 7 ? 0.35 : 0)))
    else if (u === 2) for (const j of [4, 5]) p.put(x, y + j, tone(SANDSTONE, -0.35))
  }
  p.end({ ink: 0.45, shadow: 0.1 })
  for (let x = x0 + 4; x < x1 - 2; x += 44) {
    p.begin()
    p.rect(x - 2, y - 2, 6, 12, tone(SANDSTONE, 0.2))
    p.rect(x - 2, y - 2, 2, 12, tone(SANDSTONE, 0.55))
    p.rect(x - 2, y + 3, 6, 1, tone(REDSTONE, 0.15))
    p.rect(x - 3, y - 4, 8, 2, tone(SANDSTONE, 0.9))
    p.end({ ink: 0.55, shadow: 0.15 })
  }
}

/** Paños de cristal entre montantes finos, pasamanos cepillado y un hilo de luz al pie. */
function glassRail(p: Painter, x0: number, x1: number, y: number, lit: boolean): void {
  for (let x = x0; x < x1; x++) {
    const u = (x - x0 + 22) % 26
    if (u < 2) continue
    for (let j = 1; j < 9; j++) {
      // Reflejo en diagonal.
      const shine = (u + j) % 13 < 2
      p.put(x, y + j, tone(GLASS, shine ? 0.95 : 0.35 - j * 0.05), shine ? 0.62 : 0.36)
    }
    p.put(x, y + 9, lit ? LED : tone(STEEL, 0.5))
  }
  p.begin()
  for (let x = x0; x < x1; x++) {
    p.put(x, y - 1, tone(STEEL, 0.95))
    p.put(x, y, tone(STEEL, 0.05))
  }
  p.end({ ink: 0.4, shadow: 0 })
  for (let x = x0 + 4; x < x1; x += 26) post(p, x, y - 1, y + 10, 2, STEEL, { end: { ink: 0.5, shadow: 0 } })
}

/** Forja dorada: pilares con esfera de ámbar y, entre ellos, dos volutas que se miran. */
function goldRail(p: Painter, x0: number, x1: number, y: number, lit: boolean): void {
  p.begin()
  for (let x = x0; x < x1; x++) {
    p.put(x, y, tone(BRASS, 0.8))
    p.put(x, y + 1, tone(BRASS, -0.1))
    p.put(x, y + 9, tone(BRASS, 0.15))
    const u = (x - x0 - 4 + 220) % 22
    if (u === 0) continue
    // Dos arcos cruzados y un rombo de ámbar en medio.
    const v = Math.abs(u - 11) / 11
    p.put(x, y + 2 + Math.round(6 * Math.sqrt(Math.max(0, 1 - (1 - v) * (1 - v)))), tone(BRASS, 0.45))
    p.put(x, y + 8 - Math.round(5 * Math.sqrt(Math.max(0, 1 - v * v))), tone(BRASS, 0.05))
    if (u >= 10 && u <= 12) p.put(x, y + 6, tone(HONEY, 0.7))
    if (u === 11) p.rect(x, y + 5, 1, 3, tone(HONEY, 0.9))
  }
  p.end({ ink: 0.35, shadow: 0 })
  for (let x = x0 + 4; x < x1; x += 22) {
    post(p, x, y, y + 10, 2, BRASS, { end: { ink: 0.55, shadow: 0 } })
    ball(p, x + 0.5, y - 2.4, 2.2, 2.2, HONEY, { gloss: 0.9, end: { ink: 0.5, shadow: 0 } })
    if (lit) p.rect(x, y - 3, 1, 2, GLOBE)
  }
}

/** Farola alta del primer plano (2,7 m). */
export function styledStreetLamp(p: Painter, x: number, base: number, on: boolean, seed: number): void {
  if (current === 'steel') {
    // Mástil blanco que se curva y un disco de luz colgado.
    post(p, x, base - 96, base, 3, WHITE, { bands: 0 })
    p.begin()
    p.rect(x - 5, base - 5, 11, 5, tone(COMPOSITE, 0.3))
    p.rect(x - 5, base - 5, 11, 1, tone(COMPOSITE, 0.9))
    p.rect(x - 4, base - 2, 9, 1, on ? LED : tone(STEEL, 0.4))
    p.end({ ink: 0.5, shadow: 0.3 })
    for (let i = 0; i <= 14; i++) {
      const u = i / 14
      p.rect(Math.round(x + 1 + u * 12), Math.round(base - 96 - Math.sin(u * Math.PI * 0.72) * 8), 2, 2, tone(WHITE, 0.7 - u * 0.4))
    }
    p.begin()
    p.area(x + 3, base - 100, x + 25, base - 93, (px, y) => {
      const u = (px - x - 13.5) / 10
      const v = (y - base + 97) / 3
      if (u * u + v * v > 1) return null
      return v > 0.1 ? (on ? LED : tone(GLASS, 0.7)) : tone(COMPOSITE, 0.6 - u * 0.35)
    })
    p.end({ ink: 0.55, shadow: 0 })
    // Jardinera baja con helecho.
    clump(p, x - 7, base - 6, 7, 5, SAGE, seed, { leaf: 3, ragged: 0.9 })
    if (on) p.life.push(motion('glow', x + 13, base - 92, 58, 52, '#bfeaff', { s: seed % 7, z: 2 }))
    return
  }
  const gold = current === 'amber'
  const iron = gold ? BRASS : DARK_STEEL
  post(p, x, base - 88, base - (gold ? 0 : 22), gold ? 4 : 3, iron, { cap: true, bands: gold ? 14 : 26 })
  if (gold) {
    p.begin()
    p.rect(x - 6, base - 4, 13, 4, tone(WALNUT, 0.1))
    p.rect(x - 4, base - 9, 9, 5, tone(BRASS, 0.3))
    p.rect(x - 4, base - 9, 9, 1, tone(BRASS, 0.95))
    p.end({ ink: 0.55, shadow: 0.3 })
  } else {
    // Pedestal de arenisca con su franja roja.
    p.begin()
    p.area(x - 7, base - 24, x + 8, base, (px, y) => {
      const v = y - base + 24
      const hw = v < 3 ? 7 : v > 19 ? 7 : 5
      if (Math.abs(px - x) > hw) return null
      return v > 9 && v < 13 ? tone(REDSTONE, 0.25 - (px - x) * 0.08) : tone(SANDSTONE, (v === 0 ? 0.9 : 0.25) - (px - x) * 0.09 + p.relief(px, y, 4, seed) * 0.5 - (v === 3 || v === 19 ? 0.5 : 0))
    })
    p.end({ ink: 0.6, shadow: 0.35 })
  }
  if (gold) {
    // Tres globos de ámbar, uno en lo alto y dos en brazos de voluta.
    for (const d of [-1, 1] as const) {
      cable(p, x + d * 2, base - 80, x + d * 11, base - 86, 5, tone(BRASS, 0.6))
      cable(p, x + d * 2, base - 78, x + d * 11, base - 85, 5, tone(BRASS, 0.1))
    }
    for (const [dx, dy, r] of [[-11, 91, 4], [11, 91, 4], [0.5, 96, 5.4]] as const) {
      ball(p, x + dx, base - dy, r, r, HONEY, { gloss: 0.8, end: { ink: 0.55, shadow: 0 } })
      if (on) p.area(Math.floor(x + dx - r), Math.floor(base - dy - r), Math.ceil(x + dx + r), Math.ceil(base - dy + r), (px, y) => (Math.hypot(px - x - dx, y - base + dy) < r - 1.4 ? GLOBE : null))
      p.rect(Math.round(x + dx) - 1, Math.round(base - dy - r) - 1, 2, 1, tone(BRASS, 0.8))
    }
  } else {
    // Farol de forja con tejadillo.
    p.begin()
    p.area(x - 7, base - 105, x + 8, base - 88, (px, y) => {
      const v = y - base + 105
      const hw = v < 5 ? 1 + v * 1.4 : 5
      if (Math.abs(px - x) > hw) return null
      if (v < 5) return tone(REDSTONE, 0.5 - (px - x) * 0.07)
      if (v > 14 || Math.abs(px - x) > 4 || px === x) return tone(DARK_STEEL, 0.05)
      return on ? FLAME_LIT : tone(GLASS, 0.5 - v * 0.04)
    })
    p.end({ ink: 0.6, shadow: 0.15 })
  }
  bar(p, x, base - 66, x + 11, base - 67, 1.4, iron)
  cable(p, x + 10, base - 66, x + 10, base - 60, 0, tone(iron, 0))
  clump(p, x + 10, base - 55, 8, 6, gold ? LEAF : SAGE, seed, { leaf: 3, ragged: 0.9, dots: gold ? PEARL : FLAME, dotAmount: 0.26 })
  if (on) p.life.push(motion('glow', x, base - (gold ? 92 : 97), 58, 50, gold ? '#ffc24a' : '#ffcf6a', { s: seed % 7, z: 2 }))
}

/** Banco del primer plano (1,6 m). */
export function styledBench(p: Painter, x: number, base: number): void {
  if (current === 'canyon') {
    // Bloque de arenisca con respaldo labrado.
    p.begin()
    p.area(x, base - 30, x + 57, base, (px, y) => {
      const u = px - x
      const v = y - base + 30
      if (v < 15) return u < 3 || u > 53 ? null : v < 3 ? tone(SANDSTONE, 0.9) : tone(v > 6 && v < 10 ? REDSTONE : SANDSTONE, 0.1 + p.relief(px, y, 5, 7) * 0.5 - (u % 13 === 0 ? 0.35 : 0))
      if (v < 19) return tone(SANDSTONE, v === 15 ? 1 : 0.4)
      return (u > 5 && u < 17) || (u > 39 && u < 51) ? tone(REDSTONE, 0.05 + p.relief(px, y, 4, 3) * 0.5) : null
    })
    p.end({ ink: 0.55, shadow: 0.35 })
    return
  }
  if (current === 'steel') {
    // Concha blanca de una pieza sobre dos patas de acero.
    for (const dx of [10, 42]) {
      p.begin()
      p.rect(x + dx, base - 14, 4, 14, tone(STEEL, 0.4))
      p.rect(x + dx - 3, base - 2, 10, 2, tone(DARK_STEEL, 0.2))
      p.end({ ink: 0.5, shadow: 0.2 })
    }
    p.begin()
    p.area(x, base - 31, x + 57, base - 11, (px, y) => {
      const u = (px - x - 28) / 28.5
      const v = y - base + 31
      const top = 2 + u * u * 5
      if (v < top) return null
      if (v < 14) return Math.abs(u) > 0.97 ? null : tone(COMPOSITE, 0.35 - (v - top) * 0.05 + (v < top + 1.5 ? 0.6 : 0))
      return tone(COMPOSITE, v < 16 ? 0.95 : v > 18 ? -0.4 : 0.2)
    })
    p.end({ ink: 0.5, shadow: 0.3 })
    return
  }
  // Nogal y latón, con los brazos en voluta.
  for (const dx of [1, 51]) {
    p.begin()
    p.rect(x + dx, base - 16, 4, 16, tone(BRASS, 0.25))
    p.rect(x + dx + 1, base - 30, 3, 15, tone(BRASS, 0.55))
    p.end({ ink: 0.55, shadow: 0.2 })
    ball(p, x + dx + 2, base - 31, 2.6, 2.6, HONEY, { gloss: 0.8, end: { ink: 0.5, shadow: 0 } })
  }
  for (const y of [base - 29, base - 24, base - 17, base - 14]) {
    p.begin()
    for (let k = 0; k < 57; k++) for (let j = 0; j < 3; j++) p.put(x + k, y + j, tone(WALNUT, (j === 0 ? 0.9 : 0.2) + (p.noise(k * 0.6, y, 4, 3) - 0.5) * 0.5))
    p.end({ ink: 0.55, shadow: 0.3 })
  }
}

/** Listones y patas del banco pequeño del paseo. */
export const seatRamps = (): readonly [Ramp, Ramp] => (current === 'canyon' ? [SANDSTONE, REDSTONE] : current === 'steel' ? [COMPOSITE, STEEL] : current === 'amber' ? [WALNUT, BRASS] : [PINE, DARK_STEEL])

/** Barandilla corta de miradores y gradas: la misma forja, vidrio o piedra a la medida que se pida. */
export function smallRail(p: Painter, x0: number, x1: number, base: number, h: number, own: Ramp, step: number): void {
  const id = current
  const y = base - h
  if (id === 'timber') rail(p, x0, x1, base, h, own, step, { ink: 0.35, shadow: 0 })
  else if (id === 'canyon') {
    p.begin()
    for (let x = x0; x < x1; x++) {
      p.put(x, y, tone(SANDSTONE, 0.9))
      if (h > 4) p.put(x, y + h - 1, tone(REDSTONE, 0.2))
      if ((x - x0) % 4 < 2) for (let j = 1; j < h; j++) p.put(x, y + j, tone(SANDSTONE, (x - x0) % 4 === 0 ? 0.3 : -0.3))
    }
    p.end({ ink: 0.35, shadow: 0 })
  } else if (id === 'steel') {
    for (let x = x0; x < x1; x++) for (let j = 1; j < h; j++) p.put(x, y + j, tone(GLASS, (x + j) % 11 < 2 ? 0.95 : 0.4), 0.5)
    rail(p, x0, x1, base, h, WHITE, 18, { ink: 0.35, shadow: 0 }, 0)
  } else rail(p, x0, x1, base, h, BRASS, 6, { ink: 0.35, shadow: 0 })
}
/** Postes que sostienen las pasarelas. */
export const pileRamp = (own: Ramp): Ramp => (current === 'canyon' ? SANDSTONE : current === 'steel' ? WHITE : current === 'amber' ? BRASS : own)
/** Metal de la escultura de la fuente. */
export const statueRamp = (own: Ramp): Ramp => (current === 'amber' ? BRASS : current === 'steel' ? COMPOSITE : own)
