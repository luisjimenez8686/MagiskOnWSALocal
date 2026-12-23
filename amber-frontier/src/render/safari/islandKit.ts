import { GAME_HEIGHT, GROUND_Y, SAFARI } from '../../game/config'
import type { DistrictId } from '../../game/park/Habitat'
import type { IslandEnv } from '../../game/park/SafariSystem'
import type { HabitatId } from '../../game/ParkSystem'
import type { SkeletonId } from '../../game/sanctuary/Lab'
import type { SpeciesId } from '../../game/speciesCatalog'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { AMBER, OAK, PINE, post, STEEL } from '../art/build'
import { branchCoral } from '../art/flora'
import { clump, rock, spread } from '../art/nature'
import { clamp, Painter, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { rngOf } from '../backgrounds/bakeKit'
import { gradeLit } from '../backgrounds/biomeKit'
import { motion, type Depth } from '../Motion'
import { habitatLights } from '../park/DistrictArt'
import { isLit, LEAF, LIGHTS, PINK, SAND, STONE, TEAL } from '../park/parkKit'
import { PlotBuilder } from '../park/PlotArt'
import { shrink } from '../SanctuaryArt'
import { hash } from '../sprites/dino/Raster'
import { dinoPortrait } from '../sprites/HdDinosaurs'
import { createCanvas, ctx2d } from '../sprites/pixelArt'

/**
 * Islas del Safari, a 35 px por metro. Cada isla (40 m) son tres piezas que se hornean por separado: recinto,
 * estación y recinto. Se dibujan en coordenadas de la isla, así el terreno y el agua casan de una a otra.
 */
export type SectionPart = 0 | 1 | 2 | 3
export interface SectionSpec {
  readonly env: IslandEnv
  readonly part: SectionPart
  readonly species: SpeciesId | null
  readonly habitat: HabitatId
  readonly fence: number
  readonly phase: DayPhase
  readonly seed: number
  /** Esqueletos completos del Museo. */
  readonly museum: readonly SkeletonId[]
  /** Ambiente de la isla siguiente: decide el estribo del puente. */
  readonly next: IslandEnv
}

const W = SAFARI.islandW
/** Hasta dónde baja la playa por fuera de la isla. */
export const SPIT = 46
/** Juntas entre los recintos y la estación. */
export const GATES = [470, 934] as const
/** En las islas submarinas, los recintos llegan hasta la esclusa, a medio puente. */
export const REACH = SAFARI.bridgeW / 2
/** Lo que el puente se mete en cada playa. */
export const LANDING = 44

/** Tramo que ocupa cada pieza, en px de la isla. */
export function rangeOf(env: IslandEnv, part: SectionPart): readonly [number, number] {
  const o = env === 'aquatic' ? REACH : SPIT
  switch (part) {
    case 0: return [-o, GATES[0]]
    case 1: return [GATES[0], GATES[1]]
    case 2: return [GATES[1], W + o]
    default: return [W - LANDING, W + SAFARI.bridgeW + LANDING]
  }
}

/** Lo que asoman las copas por encima de la pieza vecina, para que ningún árbol acabe en un corte recto. */
export const FRINGE = 48

/** Láminas de una pieza: cada una se pinta en coordenadas de la isla y se tiñe con la hora del día. */
export class Strip {
  readonly lit: boolean

  constructor(readonly s: SectionSpec, readonly out: PlotBuilder, readonly x0: number, readonly x1: number) {
    this.lit = isLit(s.phase)
  }

  private paint(fn: (p: Painter) => void, k: number, light?: (p: Painter) => void, over = 0): Painter {
    const p = new Painter(this.x1 - this.x0 + over * 2, GAME_HEIGHT)
    const dx = over - this.x0
    p.at(dx, () => fn(p))
    gradeLit(p, this.s.phase, LIGHTS, k)
    if (light) p.at(dx, () => light(p))
    return p
  }

  /** Lámina quieta. `light` pinta después del tinte: resplandores. */
  still(z: Depth, fn: (p: Painter) => void, o: { k?: number; light?: ((p: Painter) => void) | undefined } = {}): void {
    this.out.still(this.paint(fn, o.k ?? 1, o.light), z, this.x0)
  }

  /** (L4·67) Luces propias del hábitat entre `a` y `b`: el aparato se tiñe con la hora y lo encendido no. */
  lamps(h: DistrictId, a: number, b: number, o: { base?: number; k?: number } = {}): void {
    const w = this.x1 - this.x0
    const [body, glow] = [new Painter(w, GAME_HEIGHT), new Painter(w, GAME_HEIGHT)]
    body.at(-this.x0, () => glow.at(-this.x0, () => habitatLights(body, glow, h, a, b, this.lit, this.s.seed, o.base)))
    gradeLit(body, this.s.phase, LIGHTS, o.k ?? 1)
    body.over(glow)
    this.out.still(body, 1, this.x0)
  }

  /** Lámina mecida por el viento con el pie en `base`. */
  swing(z: Depth, base: number, amp: number, s: number, fn: (p: Painter) => void, k = 1): void {
    this.out.swing(this.paint(fn, k, undefined, FRINGE), z, base, amp, s, this.x0 - FRINGE)
  }

  /** Pieza de otro parque, dibujada desde su propio cero: se corre a su sitio en la isla. */
  *shifted(x: number, steps: (out: PlotBuilder) => Generator<void, void>): Generator<void, void> {
    const sub = new PlotBuilder()
    yield* steps(sub)
    this.out.layers.push(...sub.layers.map((l) => ({ ...l, x: l.x + x })))
    this.out.add(...sub.life.map((m) => ({ ...m, x: m.x + x })))
  }

  /** Paisaje de un recinto: dos láminas que el viento mece por separado y, delante, lo que no se mueve. */
  trio(fn: (left: Painter, right: Painter, hard: Painter) => void, amp: number, s: number, after: (hard: Painter) => void): void {
    const [l, r] = [0, 1].map(() => new Painter(this.x1 - this.x0 + FRINGE * 2, GAME_HEIGHT)) as [Painter, Painter]
    const hard = this.paint((c) => {
      const dx = FRINGE - this.x0
      l.at(dx, () => r.at(dx, () => fn(l, r, c)))
      after(c)
    }, 1)
    for (const [i, p] of [l, r].entries()) {
      gradeLit(p, this.s.phase, LIGHTS)
      this.out.swing(p, 1, GROUND_Y + 3, amp, s + i * 2.4, this.x0 - FRINGE)
    }
    this.out.still(hard, 1, this.x0)
  }
}

/** Copia de una lámina, vuelta del revés. */
export function mirror(c: HTMLCanvasElement): HTMLCanvasElement {
  const o = createCanvas(c.width, c.height)
  const g = ctx2d(o)
  g.translate(c.width, 0)
  g.scale(-1, 1)
  g.drawImage(c, 0, 0)
  return o
}

// ------------------------------------------------------------------ terreno

const WET = ramp('#c9a878', 0.9, '#5a5a78', '#fff4dc')
const RUT = ramp('#a98a5e', 0.9, '#4a3448', '#fff0cc')
const LIP = ramp('#8a6a48')
const DEEP = ramp('#3f9fd0', 1, '#143f7a', '#e8fbff')
const FOAMY = ramp('#f4ece4', 0.8, '#7a86b0')
const FOAM = rgb('#f6feff')

/** Altura de la arena en los extremos de la isla: baja al mar en pendiente suave. */
function sandAt(x: number): number {
  const d = x < W / 2 ? x : W - x
  return GROUND_Y + 1 + Math.pow(clamp((34 - d) / (34 + SPIT), 0, 1), 1.5) * (GAME_HEIGHT - GROUND_Y + 3)
}

/** Playa del extremo de la isla que caiga en la pieza, con la arena mojada, conchas y rompiente. */
export function beach(p: Painter, side: -1 | 1, seed: number, inland = 46): void {
  const at = (d: number): number => (side < 0 ? d : W - 1 - d)
  for (let d = -SPIT; d < inland; d++) {
    const x = at(d)
    const t = Math.round(sandAt(x))
    // Tierra adentro, la arena se pierde a manchas entre la hierba.
    const keep = d < 12 ? 1 : 1 - (d - 12) / (inland - 12)
    for (let y = t; y < GAME_HEIGHT; y++) {
      if (keep < 1 && p.noise(x, y * 1.6, 7, seed + 3) > keep * 1.15) continue
      const wet = y > 133 - Math.max(0, d) * 0.4 && d < 8
      p.put(x, y, tone(wet ? WET : SAND, 0.42 - (y - t) * 0.05 + p.relief(x, y, 6, seed) * 0.8 + (hash(x, y, seed) - 0.5) * 0.3 - (y === t ? -0.25 : 0)))
    }
  }
  // Rocas del cabo, cocoteros caídos y conchas.
  for (const [d, r, h] of [[-26, 9, 9], [-14, 6, 6], [4, 7, 8]] as const) rock(p, at(d), Math.min(GAME_HEIGHT + 2, sandAt(at(d)) + 5), r, h, STONE, seed + d, { facet: 5, cap: d < 0 ? undefined : LEAF })
  for (let i = 0; i < 6; i++) {
    const x = at(6 + hash(i, seed, 7) * 34)
    const y = 131 + hash(i, seed, 9) * 6
    p.put(x, y, i % 2 ? rgb('#ffe6ee') : rgb('#fff8e4'))
    p.put(x + 1, y, i % 2 ? rgb('#e8a0b4') : rgb('#d8b890'))
  }
  const a = at(-SPIT)
  const b = at(-10)
  p.life.push(motion('foam', Math.min(a, b), 136, Math.abs(b - a), 3, '#f6feff', { s: seed, z: 1 }))
}

/** Pista de tierra del Rover, con dos rodadas, cantos sueltos y el borde de piedra que la separa del recinto. */
export function track(p: Painter, x0: number, x1: number, kerb = true, r: Ramp = RUT): void {
  const seed = 31
  for (let x = Math.round(x0); x < x1; x++) {
    const a = 126.5 + Math.sin(x * 0.031 + seed) * 0.8
    const b = GAME_HEIGHT
    for (let y = Math.round(a); y < b; y++) {
      const rut = Math.min(Math.abs(y - 129.6), Math.abs(y - 134)) < 1.1
      const l = 0.5 - (y - a) * 0.03 + p.relief(x, y, 7, seed + 4) * 0.75 + (hash(x, y, seed) - 0.5) * 0.3 - (rut ? 0.5 + (x % 4 < 2 ? 0.16 : 0) : 0)
      p.put(x, y, tone(r, l))
    }
  }
  const n = Math.round((x1 - x0) / 26)
  for (let i = 0; i < n; i++) {
    const x = x0 + hash(i, seed, 11) * (x1 - x0)
    const y = 128 + hash(i, seed, 13) * 8
    p.rect(x, y, 2, 1, tone(STONE, 0.5))
    p.rect(x, y + 1, 2, 1, tone(LIP, -0.6))
  }
  if (kerb) for (const [i, q] of spread(x1 - x0, Math.round((x1 - x0) / 15), rngOf(seed + 5)).entries()) if (hash(i, seed, 15) > 0.24) rock(p, x0 + q, 128, 5 + hash(i, seed) * 3, 3.5 + hash(i, seed, 3) * 3, STONE, seed + i, { facet: 4, cap: hash(i, seed, 5) > 0.6 ? LEAF : undefined, sharp: 4 })
}

/** Tablero de tablones clavados sobre dos largueros, con las rodadas de hierro del Rover. */
export function planks(p: Painter, x0: number, x1: number, y0: number, h: number): void {
  p.begin()
  p.area(x0, y0, x1, y0 + h, (x, y) => {
    const k = y - y0
    const plank = Math.floor(x / 7)
    if (x % 7 === 0) return tone(OAK, -0.8)
    if (k === 4 || k === 9) return tone(STEEL, 0.2 - (x % 14 === 3 ? 0.7 : 0))
    return tone(PINE, 0.55 - k * 0.05 + (hash(plank, 3) - 0.5) * 0.6 + (p.noise(x * 0.4, y * 2, 3, plank) - 0.5) * 0.4)
  })
  p.area(x0, y0 + h, x1, y0 + h + 2, (x, y) => tone(OAK, (y === y0 + h ? 0.2 : -0.5) + (x % 28 === 0 ? -0.5 : 0)))
  p.end({ ink: 0.55, shadow: 0.2 })
}

// ------------------------------------------------------------------ rótulos

/** Cartel del recinto: el retrato de quien vive en él, en un marco de madera con hojas. */
export function speciesSign(p: Painter, x: number, base: number, id: SpeciesId, wet = false): void {
  const w = 52
  const h = 34
  const y0 = base - 62
  for (const d of [6, w - 7]) post(p, x + d, y0 - 3, base, 4, OAK, { kind: 'wood', cap: true })
  p.begin()
  p.rect(x, y0, w, h, tone(PINE, 0.1))
  p.rect(x, y0, w, 1, tone(PINE, 0.8))
  p.rect(x, y0 + h - 2, w, 2, tone(OAK, -0.3))
  for (let j = 1; j < h; j++) if (j % 7 === 0) p.rect(x, y0 + j, w, 1, tone(OAK, -0.1))
  p.end({ ink: 0.6, shadow: 0.4 })
  p.begin()
  p.area(x + 4, y0 + 4, x + w - 4, y0 + h - 4, (px, y) => {
    const v = (y - y0 - 4) / (h - 8)
    const hill = 0.62 + Math.sin(px * 0.21) * 0.07
    if (wet) return tone(DEEP, 0.7 - v * 1.5 + (Math.abs(p.noise(px, y * 2, 8, 3) - 0.5) < 0.06 ? 0.4 : 0))
    return v > hill ? tone(LEAF, 0.4 - (v - hill) * 1.4) : tone(ramp('#bfe0e4', 0.8, '#5a7ab0', '#ffffff'), 0.2 + v * 0.7)
  })
  p.end({ ink: 0.5, shadow: 0 })
  const m = shrink(dinoPortrait(id), w - 12, h - 11)
  p.paste(m, Math.round(x + (w - m.width) / 2), wet ? Math.round(y0 + (h - m.height) / 2) : y0 + h - 5 - m.height)
  // Remate: hojas (o corales) y la gota de ámbar.
  for (const s of [-1, 1]) if (wet) branchCoral(p, x + w / 2 + s * 14, y0 + 1, 9, s < 0 ? PINK : TEAL, FOAMY, x + s)
  else clump(p, x + w / 2 + s * 12, y0 - 1, 8, 3, LEAF, x + s, { leaf: 3, ragged: 0.8 })
  p.begin()
  p.area(x + w / 2 - 4, y0 - 8, x + w / 2 + 4, y0 + 2, (px, y) => (Math.hypot((px - x - w / 2 + 0.5) / 3.6, (y - y0 + 2.5) / 4.4) > 1 ? null : tone(AMBER, 0.6 - (px - x - w / 2 + y - y0) * 0.12)))
  p.end({ ink: 0.55, shadow: 0.2 })
}

/** Cartel de «libre»: estacas con cuerda y brotes recién plantados. */
export function freeSign(p: Painter, x: number, base: number): void {
  post(p, x + 20, base - 44, base, 4, OAK, { kind: 'wood' })
  p.begin()
  p.rect(x, base - 46, 42, 19, tone(PINE, 0.2))
  p.rect(x, base - 46, 42, 1, tone(PINE, 0.8))
  p.rect(x, base - 36, 42, 1, tone(OAK, -0.1))
  p.end({ ink: 0.6, shadow: 0.35 })
  // Huella pintada.
  for (const [dx, dy, r] of [[0, 3, 4], [-6, -3, 2.4], [0, -5, 2.6], [6, -3, 2.4]] as const) p.area(x + 14 + dx, base - 44 + dy, x + 28 + dx, base - 28 + dy, (px, y) => (Math.hypot(px - x - 21 - dx, y - base + 36 - dy) < r ? tone(OAK, -0.6) : null))
}

export { FOAM as SURF }
