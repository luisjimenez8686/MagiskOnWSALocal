import { SKY } from '../config'
import { demoStandIn } from '../demo'
import { livesIn, rosterOf, type SpeciesId } from '../speciesCatalog'
import type { Rng } from '../types'
import { mulberry } from './AtlasSystem'
import { PLAYABLE_BIOMES, type PlayableBiomeId } from './biomes'
import { heightsOf, type Heights } from './Heights'

/**
 * El cielo de cada isla: cinco alturas de pilares de roca que asoman entre las nubes, a los que se llega en helicóptero
 * desde su helipuerto. En cada altura hay una fila de cimas separadas por el vacío; se pasa de una a otra tendiendo
 * puentes, y en cada una espera algo. Todo sale de la semilla de la isla: solo se guarda cuánto lleva cada puente y cada
 * hallazgo. Lógica pura.
 *
 * Coordenadas propias: x = 0 en el centro del helipuerto (px, hacia el este) e y = px por encima del suelo de la isla.
 */
export const SKY_FINDS = ['nest', 'fossil', 'grove', 'ruin', 'spring', 'geode', 'beacon', 'summit', 'camp'] as const
export type SkyFind = (typeof SKY_FINDS)[number]

export interface SkyPeak {
  /** Centro y ancho de la cima. */
  readonly x: number
  readonly w: number
  /** Qué espera en ella, dónde (px) y de qué especie, si es un nido. */
  readonly kind: SkyFind
  readonly site: number
  readonly species: SpeciesId
  /** Sitios de lo que se puede recoger a mano. */
  readonly picks: readonly number[]
  /** Semilla de su dibujo. */
  readonly seed: number
}

/** Qué es lo que brilla en el sitio `k` de una cima. */
export const pickGood = (p: SkyPeak, k: number): SkyGood => SKY_GOODS[(p.seed + k) % SKY_GOODS.length] ?? 'fiber'

/** Una altura del cielo: sus cimas de oeste a este y cuál es la de aterrizaje. */
export interface SkyRow {
  readonly tier: number
  readonly peaks: readonly SkyPeak[]
  readonly home: number
  /** Dónde se posa el helicóptero. */
  readonly pad: number
  /** Extremos de lo que hay para ver. */
  readonly lo: number
  readonly hi: number
}

/** Lo que se guarda del cielo de una isla: alturas abiertas y, en cada una, lo que lleva cada puente y cada hallazgo (0–100). */
export interface SkyIsle {
  seed: number
  /** Veces que se ha completado entero: cada una reparte hallazgos nuevos en los mismos pilares. */
  cycle: number
  high: number
  bridges: number[][]
  sites: number[][]
  /** (L5·15) Nidos escondidos ya vistos: un bit cada uno, por su orden. (L5·16) Observatorio restaurado. */
  nests: number
  dome: boolean
}

export const SKY_TOOLS = ['wing', 'rope', 'scope', 'tank'] as const
export type SkyToolId = (typeof SKY_TOOLS)[number]
export const SKY_GOODS = ['fiber', 'orchid', 'stone'] as const
export type SkyGood = (typeof SKY_GOODS)[number]

export interface SkyState {
  /** Suben solos cuando pasan por el helipuerto. */
  auto: boolean
  /** s de juego que faltan para la próxima subida automática. */
  wait: number
  goods: Record<SkyGood, number>
  tools: Record<SkyToolId, number>
  /** Totales: cimas exploradas, puentes tendidos y especies voladoras vistas en sus nidos. */
  peaks: number
  bridges: number
  nests: number
  /** (L5·15, 17, 18) Nidos escondidos, gotas de resina recogidas y canopys tendidos. */
  hidden: number
  resin: number
  zips: number
  /** (L5·19) Montado el refugio de relevo del nivel +3. */
  relay: boolean
  /** (L5·16) Última vez (reloj) que se pidió un clima, y la hora más tardía que se ha visto. */
  called: number
  lastSeen: number
  islands: Partial<Record<PlayableBiomeId, SkyIsle>>
}

export function newSkyState(): SkyState {
  return { auto: true, wait: SKY.auto.first, goods: { fiber: 0, orchid: 0, stone: 0 }, tools: { wing: 0, rope: 0, scope: 0, tank: 0 }, peaks: 0, bridges: 0, nests: 0, hidden: 0, resin: 0, zips: 0, relay: false, called: 0, lastSeen: 0, islands: {} }
}

export function newSkyIsle(seed: number): SkyIsle {
  return { seed, cycle: 0, high: 1, bridges: [], sites: [], nests: 0, dome: false }
}

/** Voladores de la isla; si no tiene propios, los que cruzan de una a otra. */
export function flyersOf(biome: PlayableBiomeId): readonly SpeciesId[] {
  const flyers = rosterOf(biome).filter((s) => s.diet === 'flyer')
  const own = flyers.filter((s) => livesIn(s, biome))
  return (own.length > 0 ? own : flyers.filter((s) => s.rarity !== 'legendary')).map((s, i) => demoStandIn(s.id, biome, i))
}

/** Lo que puede esperar en una cima, con su peso en cada altura. */
const ODDS: readonly (readonly [SkyFind, readonly number[]])[] = [
  ['nest', [2, 2, 3, 6, 2]],
  ['fossil', [3, 5, 3, 3, 2]],
  ['grove', [6, 3, 5, 1, 2]],
  ['ruin', [3, 3, 3, 3, 3]],
  ['spring', [5, 2, 5, 2, 3]],
  ['geode', [0, 2, 2, 3, 7]],
]

const between = (rng: Rng, r: readonly [number, number]): number => r[0] + rng() * (r[1] - r[0])

export class SkyField {
  readonly rows: readonly SkyRow[]
  /** (L5·15, 16) Corrientes térmicas, nidos de cornisa y observatorio. */
  readonly heights: Heights
  /** Cambia cada vez que lo hecho altera el dibujo. */
  version = 0

  constructor(readonly biome: PlayableBiomeId, readonly isle: SkyIsle) {
    this.rows = Array.from({ length: SKY.levels }, (_, tier) => rowOf(biome, isle.seed, isle.cycle, tier))
    for (const r of this.rows) {
      isle.bridges[r.tier] = fit(isle.bridges[r.tier], r.peaks.length - 1)
      isle.sites[r.tier] = fit(isle.sites[r.tier], r.peaks.length)
    }
    this.heights = heightsOf(this)
  }

  row(tier: number): SkyRow {
    return this.rows[Math.max(0, Math.min(SKY.levels - 1, tier))] as SkyRow
  }
  peak(tier: number, i: number): SkyPeak | undefined {
    return this.row(tier).peaks[i]
  }

  /** Lo que lleva el puente `g` (de la cima `g` a la `g + 1`): 0 sin tender, 1 solo la cuerda y 100 entero. */
  bridge(tier: number, g: number): number {
    return this.isle.bridges[tier]?.[g] ?? 0
  }
  site(tier: number, i: number): number {
    return this.isle.sites[tier]?.[i] ?? 0
  }
  /** Bordes del vacío entre la cima `g` y la siguiente. */
  gap(tier: number, g: number): readonly [number, number] {
    const a = this.peak(tier, g)
    const b = this.peak(tier, g + 1)
    return a && b ? [a.x + a.w / 2, b.x - b.w / 2] : [0, 0]
  }

  /** Avanza un puente. Devuelve true si acaba de quedar entero. */
  span(tier: number, g: number, amount: number): boolean {
    const row = this.isle.bridges[tier]
    const was = row?.[g] ?? 100
    if (!row || was >= 100) return false
    const now = Math.min(100, was + amount)
    row[g] = now
    if (Math.floor(now) !== Math.floor(was)) this.version++
    return now >= 100
  }
  /** Avanza un hallazgo. Devuelve true si acaba de quedar entero. */
  study(tier: number, i: number, amount: number): boolean {
    const row = this.isle.sites[tier]
    const was = row?.[i] ?? 100
    if (!row || was >= 100) return false
    const now = Math.min(100, was + amount)
    row[i] = now
    if (now >= 100) this.version++
    return now >= 100
  }

  done(tier: number, i: number): boolean {
    return this.site(tier, i) >= 100
  }
  /** Parte explorada de una altura (0–1). */
  progress(tier: number): number {
    const row = this.row(tier)
    let n = 0
    for (let i = 0; i < row.peaks.length; i++) if (this.done(tier, i)) n++
    return n / row.peaks.length
  }
  finished(tier: number): boolean {
    return this.progress(tier) >= 1
  }
  get spent(): boolean {
    return this.isle.high >= SKY.levels && this.rows.every((r) => this.finished(r.tier))
  }

  /** Abre la altura siguiente a la última. Devuelve cuál, o −1 si ya estaban todas. */
  rise(): number {
    if (this.isle.high >= SKY.levels) return -1
    this.version++
    return this.isle.high++
  }

  /** Cima en la que cae un punto, o −1 si es el vacío. */
  peakAt(tier: number, x: number): number {
    return this.row(tier).peaks.findIndex((p) => Math.abs(x - p.x) <= p.w / 2)
  }
}

function fit(list: number[] | undefined, n: number): number[] {
  return Array.from({ length: n }, (_, i) => list?.[i] ?? 0)
}

/** Las cimas de una altura. El terreno depende solo de la semilla; lo que espera en él, además, de las veces que se ha completado. */
function rowOf(biome: PlayableBiomeId, seed: number, cycle: number, tier: number): SkyRow {
  const rng = mulberry((seed ^ Math.imul(tier + 1, 0x9e3779b1) ^ 0x2c1b3c6d) >>> 0)
  const count = (): number => SKY.side[0] + Math.floor(rng() * (SKY.side[1] - SKY.side[0] + 1))
  const west = count()
  const east = count()
  const n = west + 1 + east
  // Cada altura se posa a un lado distinto del que viene debajo: el helicóptero sube cruzando.
  const side = (rng() < 0.5 ? 1 : -1) * (tier % 2 === 0 ? 1 : -1)
  const homeX = Math.round(side * between(rng, SKY.drift))
  const w = Array.from({ length: n }, (_, i) => (i === west ? SKY.home : Math.round(between(rng, SKY.top) / 2) * 2))
  const x: number[] = []
  x[west] = homeX
  for (let i = west - 1; i >= 0; i--) x[i] = Math.round((x[i + 1] ?? 0) - ((w[i + 1] ?? 0) + (w[i] ?? 0)) / 2 - between(rng, SKY.gap))
  for (let i = west + 1; i < n; i++) x[i] = Math.round((x[i - 1] ?? 0) + ((w[i - 1] ?? 0) + (w[i] ?? 0)) / 2 + between(rng, SKY.gap))
  const end = rng() < 0.5 ? 0 : n - 1
  const seeds = w.map(() => Math.floor(rng() * 1e9))
  const loot = mulberry((seed ^ Math.imul(tier + 7, 0x85ebca6b) ^ Math.imul(cycle + 1, 0xc2b2ae35)) >>> 0)
  const flyers = flyersOf(biome)
  const kinds: SkyFind[] = []
  for (let i = 0; i < n; i++) kinds.push(i === west ? 'camp' : i === end ? (tier < SKY.levels - 1 ? 'beacon' : 'summit') : drawFind(loot, tier, kinds))
  const from = Math.floor(loot() * flyers.length)
  const peaks = kinds.map((kind, i): SkyPeak => {
    const mid = x[i] ?? 0
    const half = (w[i] ?? 0) / 2
    const room = half - SKY.shore
    const site = kind === 'camp' ? mid + SKY.camp : Math.round(mid + (loot() * 2 - 1) * room * 0.55)
    const picks: number[] = []
    const many = SKY.picks[0] + Math.floor(loot() * (SKY.picks[1] - SKY.picks[0] + 1))
    for (let tries = 0; picks.length < many && tries < 30; tries++) {
      const at = Math.round(mid + (loot() * 2 - 1) * (half - 40))
      // Ni delante del hallazgo, ni bajo el helicóptero, ni unas encima de otras.
      if (Math.abs(at - site) < 96 || (kind === 'camp' && Math.abs(at - mid - SKY.pad) < 170) || picks.some((q) => Math.abs(q - at) < 60)) continue
      picks.push(at)
    }
    return { x: mid, w: w[i] ?? 0, kind, site, species: flyers[(from + i) % flyers.length] ?? 'pteranodon', picks, seed: seeds[i] ?? 0 }
  })
  const first = peaks[0]
  const last = peaks[n - 1]
  return { tier, peaks, home: west, pad: homeX + SKY.pad, lo: first ? first.x - first.w / 2 - 200 : 0, hi: last ? last.x + last.w / 2 + 200 : 0 }
}

/** Sorteo por peso, sin repetir lo de la cima de al lado. */
function drawFind(rng: Rng, tier: number, before: readonly SkyFind[]): SkyFind {
  const last = before[before.length - 1]
  const odd = ([kind, w]: (typeof ODDS)[number]): number => (kind === last ? 0 : (w[tier] ?? 0) / (before.includes(kind) ? 3 : 1))
  let r = rng() * ODDS.reduce((a, o) => a + odd(o), 0)
  for (const o of ODDS) {
    r -= odd(o)
    if (r <= 0 && odd(o) > 0) return o[0]
  }
  return 'grove'
}

// ---------------------------------------------------------------- guardado

export interface SkySave {
  auto: boolean
  wait: number
  goods: Record<SkyGood, number>
  tools: Record<SkyToolId, number>
  count: readonly number[]
  relay: boolean
  called: number
  lastSeen: number
  islands: Partial<Record<PlayableBiomeId, { seed: number; cycle: number; high: number; bridges: number[][]; sites: number[][]; nests?: number; dome?: boolean }>>
}

export function saveSky(s: SkyState): SkySave {
  const islands: SkySave['islands'] = {}
  // Lo que casi está no se da por hecho: se redondea hacia abajo.
  const floor = (rows: readonly (readonly number[])[], high: number): number[][] => rows.slice(0, high).map((r) => r.map((v) => Math.floor(v)))
  for (const b of PLAYABLE_BIOMES) {
    const i = s.islands[b]
    if (i) islands[b] = { seed: i.seed, cycle: i.cycle, high: i.high, bridges: floor(i.bridges, i.high), sites: floor(i.sites, i.high), ...(i.nests > 0 ? { nests: i.nests } : {}), ...(i.dome ? { dome: true } : {}) }
  }
  return { auto: s.auto, wait: Math.round(s.wait), goods: s.goods, tools: s.tools, count: [s.peaks, s.bridges, s.nests, s.hidden, s.resin, s.zips], relay: s.relay, called: s.called, lastSeen: s.lastSeen, islands }
}

const whole = (v: unknown, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0)
const table = (v: unknown): number[][] => (Array.isArray(v) ? v.slice(0, SKY.levels).map((r: unknown) => (Array.isArray(r) ? r.slice(0, SKY.side[1] * 2 + 1).map((q: unknown) => whole(q, 100)) : [])) : [])

/** Lee el cielo de una partida guardada: lo que no cuadre se queda en su valor inicial. */
export function parseSky(raw: unknown): SkyState {
  const s = newSkyState()
  if (typeof raw !== 'object' || raw === null) return s
  const o = raw as Record<string, unknown>
  s.auto = o['auto'] !== false
  if (typeof o['wait'] === 'number' && Number.isFinite(o['wait'])) s.wait = Math.max(0, Math.min(SKY.auto.first + SKY.auto.every, o['wait']))
  const goods = (o['goods'] ?? {}) as Record<string, unknown>
  for (const id of SKY_GOODS) s.goods[id] = whole(goods[id], 1e7)
  const tools = (o['tools'] ?? {}) as Record<string, unknown>
  for (const id of SKY_TOOLS) s.tools[id] = whole(tools[id], SKY.tools.max)
  const count: readonly unknown[] = Array.isArray(o['count']) ? o['count'] : []
  s.peaks = whole(count[0], 1e9)
  s.bridges = whole(count[1], 1e9)
  s.nests = whole(count[2], 1e9)
  s.hidden = whole(count[3], 1e9)
  s.resin = whole(count[4], 1e9)
  s.zips = whole(count[5], 1e9)
  s.relay = o['relay'] === true
  s.called = whole(o['called'], 8.64e15)
  s.lastSeen = whole(o['lastSeen'], 8.64e15)
  const islands = (o['islands'] ?? {}) as Record<string, unknown>
  for (const b of PLAYABLE_BIOMES) {
    const q = islands[b]
    if (typeof q !== 'object' || q === null) continue
    const i = q as Record<string, unknown>
    if (typeof i['seed'] !== 'number') continue
    s.islands[b] = { seed: whole(i['seed'], 4294967295), cycle: whole(i['cycle'], 1e6), high: Math.max(1, whole(i['high'], SKY.levels)), bridges: table(i['bridges']), sites: table(i['sites']), nests: whole(i['nests'], 1023), dome: i['dome'] === true }
  }
  return s
}

// ---------------------------------------------------------------- mejoras

export function skyCost(s: SkyState, id: SkyToolId): { goods: readonly [number, number, number]; funds: number } | null {
  const lv = s.tools[id]
  const goods = SKY.tools.cost[lv]
  const funds = SKY.tools.funds[lv]
  return goods === undefined || funds === undefined ? null : { goods, funds }
}

export function canUpgradeSky(s: SkyState, id: SkyToolId, funds: number): boolean {
  const c = skyCost(s, id)
  return c !== null && funds >= c.funds && SKY_GOODS.every((g, i) => s.goods[g] >= (c.goods[i] ?? 0))
}

/** Sube una mejora y gasta lo que cuesta (los fondos los descuenta quien llama). */
export function upgradeSky(s: SkyState, id: SkyToolId): void {
  const c = skyCost(s, id)
  if (!c) return
  SKY_GOODS.forEach((g, i) => (s.goods[g] -= c.goods[i] ?? 0))
  s.tools[id]++
}
