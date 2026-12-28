import { COMBAT, CROSSROADS, DESTINATION, EXPANSION, FIELD_STATIONS, ISLAND, JOURNEY, LANDMARK, TERRAIN, WONDER } from '../config'
import { DEMO_MODE, demoStandIn } from '../demo'
import type { DestinationKind } from '../ExpeditionSystem'
import { livesIn, rosterOf, SPECIES, type BodySize, type SpeciesId } from '../speciesCatalog'
import type { Rng } from '../types'
import { mulberry } from './AtlasSystem'
import { isSea, type PlayableBiomeId } from './biomes'
import { EXPANSIONS, expansionRng, type Expansion } from './Expansion'
import { LANDMARKS, LANDMARKS_PER_BIOME, type LandmarkKind, WONDERS, type WonderKind } from './Landmarks'
import { TERRAIN_KINDS, type TerrainKind } from './TerrainSystem'

/**
 * La isla entera, en px del mundo (35 = 1 m). Es una costa que se recorre siempre en el mismo sentido y se cierra sobre sí
 * misma: seis regiones con su guarida y sus estaciones, un embarcadero, una bocamina, un helipuerto, parajes, terreno y
 * manadas, cada cosa en su sitio para siempre. Todo sale de la semilla del mundo: la misma semilla da siempre la misma isla. Las
 * regiones se cuentan sin parar: la 7 es la 1 una vuelta más allá. Lógica pura.
 */
export const ISLAND_LENGTH = ISLAND.region * ISLAND.regions

/** Guaridas que caben en cada sitio: bajo el agua solo las hundidas, y bajo tierra ni torre ni estación. */
const LAND: readonly DestinationKind[] = ['cave', 'nest', 'outpost', 'pit', 'station', 'tower', 'geode']
const LAIRS: Readonly<Partial<Record<PlayableBiomeId, readonly DestinationKind[]>>> = {
  coral_lagoon: ['cave', 'dock', 'outpost'],
  twilight_deep: ['cave', 'dock', 'outpost'],
  geothermal_rift: ['cave', 'nest', 'outpost', 'pit', 'geode'],
}
export function lairsOf(biome: PlayableBiomeId): readonly DestinationKind[] {
  return LAIRS[biome] ?? LAND
}

export function mod(v: number, n: number): number {
  return ((v % n) + n) % n
}

/** Región de la isla (0–5) a la que corresponde una región contada sin parar. */
export function ringOf(n: number): number {
  return mod(n, ISLAND.regions)
}

/** Lo que falta de `from` a `to` por el camino más corto (negativo = hacia atrás). */
export function around(from: number, to: number): number {
  return mod(to - from + ISLAND_LENGTH / 2, ISLAND_LENGTH) - ISLAND_LENGTH / 2
}

/** La copia de `x` más cercana a `at`. */
export function nearest(x: number, at: number): number {
  return at + around(at, x)
}

export interface IslandMark {
  readonly kind: LandmarkKind
  /** Lugar que ocupa en la lista de la isla (0–5): su casilla del Atlas. */
  readonly bit: number
  readonly x: number
  readonly w: number
}
/** La maravilla: borde izquierdo y ancho. */
export interface IslandWonder {
  readonly kind: WonderKind
  readonly x: number
  readonly w: number
}
export interface IslandTerrain {
  readonly kind: TerrainKind
  readonly x: number
}
export interface IslandHerd {
  readonly species: SpeciesId
  /** Centro de la pradera y sitio de cada animal respecto a él. */
  readonly x: number
  readonly at: readonly number[]
}

/** Dónde se para el frente del equipo en cada estación de campo (1–5) en una región sin variaciones, desde su inicio. */
const SITES: readonly number[] = (() => {
  const out: number[] = []
  // Desde que se sale de la guarida anterior, ya explorada.
  let at = ISLAND.lairAt - ISLAND.lairGap + JOURNEY.explore.ground - ISLAND.region
  for (let s = 0; s < COMBAT.waves - 1; s++) {
    at += JOURNEY.march[s] ?? 0
    out.push(at)
    if (JOURNEY.roams[s]) at += JOURNEY.herd.ground
  }
  return out
})()

/** Semilla propia de cada isla: mezcla la del mundo con el nombre del bioma. */
function mix(seed: number, id: string): number {
  let h = (2166136261 ^ seed) >>> 0
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return (h ^ (h >>> 13)) >>> 0
}

type Block = readonly [number, number]

/** (L5·28) Un desvío del camino, en el tramo largo de una región: el centro de su veta de ámbar y el de su mirador, junto a la manada. */
export interface IslandFork {
  readonly region: number
  readonly vein: number
  readonly lookout: number
}

export class Island {
  /** Guarida de cada región y su borde izquierdo desde el inicio de ella. */
  private readonly kinds: readonly DestinationKind[]
  private readonly lairs: readonly number[]
  /** Sitios de las cinco estaciones de campo de cada región. */
  private readonly sites: readonly (readonly number[])[]
  marks: readonly IslandMark[]
  readonly terrain: readonly IslandTerrain[]
  readonly herds: readonly IslandHerd[]
  /** (L5·100) Todo lo que pasta en ella: sus manadas, por regiones, y detrás los animales que hayan llegado con una ampliación. */
  readonly company: readonly IslandHerd[]
  /** Borde izquierdo del embarcadero y centro del pozo de la mina. */
  readonly harborX = ISLAND.harbor.at
  readonly mineX: number
  /** Centro del helipuerto. */
  readonly padX: number
  /** Su maravilla, en la pradera de una de las manadas. */
  readonly wonder: IslandWonder
  /** Los desvíos entre estaciones: como mucho, uno por región. */
  readonly forks: readonly IslandFork[]
  /** Semilla para lo que se genera aparte (el subsuelo y el cielo). */
  readonly seed: number

  constructor(readonly biome: PlayableBiomeId, world: number, packs: readonly Expansion[] = EXPANSIONS) {
    this.seed = mix(world, biome)
    const rng = mulberry(this.seed)
    const V = ISLAND.vary
    this.kinds = drawLairs(lairsOf(biome), rng)
    this.lairs = this.kinds.map(() => Math.round(ISLAND.lairAt - rng() * V.lair))
    this.sites = this.lairs.map((lair, n) => {
      const near = Math.round((rng() * 2 - 1) * V.near)
      const drive = Math.round((rng() * 2 - 1) * V.drive)
      const last = lair - ISLAND.lairAt + Math.round(rng() * V.near)
      const harbor = n === 0 ? ISLAND.harbor.shift : 0
      return SITES.map((x, i) => x + (i === 0 ? harbor : i < 3 ? harbor + near : i === 3 ? drive : last))
    })
    const at = Math.floor(rng() * (ISLAND.regions - 1)) + 1
    // En el tramo largo, con sitio para el claro a los dos lados.
    const from = (this.sites[at]?.[2] ?? 0) + FIELD_STATIONS.digGap + FIELD_STATIONS.siteGap * 4 + ISLAND.mine.w / 2
    const to = (this.sites[at]?.[3] ?? 0) - ISLAND.mine.w / 2 - 60
    this.mineX = Math.round(at * ISLAND.region + from + (to - from) * rng())
    const blocks: Block[] = [[this.harborX, this.harborX + ISLAND.harbor.w], [this.mineX - ISLAND.mine.w / 2, this.mineX + ISLAND.mine.w / 2]]
    // Con la de antes de empezar la vuelta, que asoma en la primera región.
    for (let n = -1; n < ISLAND.regions; n++) blocks.push([this.lairAt(n), this.lairAt(n) + DESTINATION.span[this.lairKind(n)]])
    this.terrain = terrainOf(biome, rng, blocks)
    this.herds = herdsOf(biome, rng)
    const solid: Block[] = [...blocks]
    // Los parajes, además, dejan libres las praderas y el sitio del cartel.
    for (const h of this.herds) blocks.push([h.x - ISLAND.pasture / 2, h.x + ISLAND.pasture / 2])
    for (let n = 0; n < ISLAND.regions; n++) {
      const sign = this.signAt(n, FIELD_STATIONS.siteGap)
      blocks.push([sign - CROSSROADS.offscreen / 2, sign + CROSSROADS.offscreen / 2])
      solid.push([sign - CROSSROADS.offscreen / 2, sign + CROSSROADS.offscreen / 2])
    }
    this.marks = marksOf(biome, rng, blocks, this.lairAt(ISLAND.regions - 1))
    this.padX = this.padOf(blocks)
    const seen = this.marks.map((q): Block => [q.x, q.x + q.w])
    solid.push([this.padX - ISLAND.pad.w / 2, this.padX + ISLAND.pad.w / 2], ...seen)
    this.wonder = this.wonderOf(solid)
    this.forks = this.forksOf(solid.filter((b) => !seen.includes(b)), seen)
    // Lo último de todo, cuando ya está puesto lo de siempre.
    this.company = this.withGuests(solid.filter((b) => !seen.includes(b)), packs)
  }

  /**
   * (L5·100) Los animales que trae cada ampliación, en los claros que han quedado libres. Cada uno busca sitio con su propio azar y
   * después de los anteriores: si no cabe, no viene, y nada de lo que había se mueve para hacerle hueco.
   */
  private withGuests(solid: readonly Block[], packs: readonly Expansion[]): readonly IslandHerd[] {
    const news = DEMO_MODE ? [] : packs.filter((p) => (p.guests[this.biome]?.length ?? 0) > 0)
    if (news.length === 0) return this.herds
    const G = EXPANSION.guest
    const all = [...this.herds]
    const taken: Block[] = [...solid, [this.wonder.x, this.wonder.x + this.wonder.w], ...this.herds.map((h) => this.meadowOf(h))]
    for (const f of this.forks) taken.push([f.vein - ISLAND.fork.vein / 2, f.vein + ISLAND.fork.vein / 2], [f.lookout - ISLAND.fork.lookout / 2, f.lookout + ISLAND.fork.lookout / 2])
    // Donde trabaja el equipo: de la llegada a cada estación a su último yacimiento.
    for (let n = 0; n < ISLAND.regions; n++) for (let s = 1; s < COMBAT.waves; s++) taken.push([this.siteAt(n, s) - G.air, this.siteAt(n, s) + FIELD_STATIONS.digGap + FIELD_STATIONS.siteGap * 3])
    for (const p of news) {
      const rng = expansionRng(this.seed, p.pack)
      for (const species of p.guests[this.biome] ?? []) {
        // Cada uno busca su claro: es lo que cabe en una isla ya habitada sin apretar a nadie.
        const w = GRAZER[SPECIES[species].size] * 2 + ISLAND.graze
        const free: number[] = []
        for (let x = w / 2; x <= ISLAND_LENGTH - w / 2; x += G.step) if (airOf(x, w, taken) >= G.air) free.push(x)
        const x = free[Math.floor(rng() * free.length)]
        if (x === undefined) continue
        all.push({ species, x: Math.round(x), at: [0] })
        taken.push([x - w / 2, x + w / 2])
      }
    }
    return all
  }

  /**
   * (L5·28) Los desvíos van en el tramo que se hace en vehículo, donde quepan los dos: el mirador, en un claro desde el que se vea
   * la pradera, y la veta, que asoma del suelo: en un claro si lo hay, y si no, por delante de un paraje. Lo último de todo y con su propio azar: las islas de
   * siempre no cambian. Donde ya hay una bocamina o un helipuerto no se pone otro alto.
   */
  private forksOf(solid: readonly Block[], seen: readonly Block[]): IslandFork[] {
    const rng = mulberry(this.seed ^ 0x28f0a7c3)
    const F = ISLAND.fork
    const out: IslandFork[] = []
    const loose = this.terrain.map((q): Block => [q.x - 4, q.x + TERRAIN.hitW + 4])
    const pick = (list: readonly number[]): number | undefined => list[Math.floor(rng() * list.length)]
    for (let n = 0; n < ISLAND.regions; n++) {
      const h = this.herds[n]
      if (!h || Math.floor(this.mineX / ISLAND.region) === n || Math.floor(this.padX / ISLAND.region) === n) continue
      const meadow = this.meadowOf(h)
      const blocks: Block[] = [...solid, meadow, [this.wonder.x, this.wonder.x + this.wonder.w]]
      const from = this.siteAt(n, 3) + FIELD_STATIONS.digGap + FIELD_STATIONS.siteGap * 3 + F.ends
      const to = this.siteAt(n, 4) - F.ends
      const views: number[] = []
      const veins: number[] = []
      for (let x = from + F.lookout / 2; x <= to - F.lookout / 2; x += 6) {
        const gap = x < h.x ? meadow[0] - x : x - meadow[1]
        if (gap <= F.view - F.lookout / 2 && airOf(x, F.lookout, blocks) >= F.air && airOf(x, F.lookout, seen) >= -F.over) views.push(x)
      }
      for (let x = from + F.vein / 2; x <= to - F.vein / 2; x += 6) if (airOf(x, F.vein, blocks) >= F.air) veins.push(x)
      const room = (F.lookout + F.vein) / 2 + F.apart
      const lookout = pick(views.filter((x) => veins.some((v) => Math.abs(v - x) >= room)))
      if (lookout === undefined) continue
      const fits = veins.filter((v) => Math.abs(v - lookout) >= room)
      const neat = fits.filter((v) => airOf(v, F.vein, loose) >= 0)
      const open = [neat, fits].map((l) => l.filter((v) => airOf(v, F.vein, seen) >= -F.over)).find((l) => l.length > 0)
      const vein = pick(open ?? (neat.length > 0 ? neat : fits))
      if (vein !== undefined) out.push({ region: n, vein: Math.round(vein), lookout: Math.round(lookout) })
    }
    return out
  }

  /** Lo que ocupa una manada pastando, con lo que se pasea. */
  private meadowOf(h: IslandHerd): Block {
    const w = GRAZER[SPECIES[h.species].size]
    let a = Infinity
    let b = -Infinity
    for (let i = 0; i < h.at.length; i++) {
      const x = this.grazeX(h, i)
      a = Math.min(a, x - w)
      b = Math.max(b, x + w + ISLAND.graze)
    }
    return [a, b]
  }

  /**
   * Las praderas son el único sitio ancho que nada más ocupa: la maravilla va al fondo de una de ellas, con la manada
   * pastando delante. Se elige lo último y con su propio azar, entre las que tienen aire a los dos lados.
   */
  private wonderOf(solid: readonly Block[]): IslandWonder {
    const rng = mulberry(this.seed ^ 0x3a7e1b05)
    const air = this.herds.map((h) => airOf(h.x, WONDER.span, solid))
    const need = Math.min(WONDER.room, Math.max(...air))
    const wide = this.herds.filter((_, i) => (air[i] ?? -Infinity) >= need)
    const h = wide[Math.floor(rng() * wide.length)] ?? this.herds[0]
    return { kind: WONDERS[this.biome], x: Math.round((h?.x ?? ISLAND.herd) - WONDER.span / 2), w: WONDER.span }
  }

  /** Dónde pasta el animal `i` de una manada; si comparte pradera con la maravilla, a un lado para dejarla a la vista. */
  grazeX(h: IslandHerd, i: number): number {
    const d = h.at[i] ?? 0
    if (Math.abs(this.wonder.x + this.wonder.w / 2 - h.x) > 1) return h.x + d
    const n = h.at.length
    const half = Math.floor(n / 2)
    const gap = (((h.at[n - 1] ?? 0) - (h.at[0] ?? 0)) / Math.max(1, n - 1)) * WONDER.squeeze
    return h.x + (i < half ? -(WONDER.aside + (half - 1 - i) * gap) : WONDER.aside + (i - half) * gap)
  }

  /** Lo que hay que ver en la isla, por su número: los parajes y, después del último, la maravilla. */
  sight(serial: number): IslandMark | IslandWonder | undefined {
    return serial === this.marks.length ? this.wonder : this.marks[serial]
  }

  /**
   * El helipuerto, en un claro de los tramos largos. Se busca al final y con su propio azar, así que las islas de siempre
   * siguen siendo las mismas: entre todos los sitios en los que cabe holgado se sortea uno. Si en ninguno cabe, ocupa el de
   * un paraje de los que se repiten, que deja de estar; y si ni así, el sitio más despejado.
   */
  private padOf(blocks: readonly Block[]): number {
    const rng = mulberry(this.seed ^ 0x5e11f1a7)
    const { w, room } = ISLAND.pad
    const loose: Block[] = this.terrain.map((q) => [q.x - 4, q.x + TERRAIN.hitW + 4])
    let free: { x: number; over: IslandMark[] }[] = []
    let least = Infinity
    const solid: Block[] = [...blocks, ...this.marks.map((q): Block => [q.x, q.x + q.w])]
    let best = 0
    let most = -Infinity
    for (let n = 0; n < ISLAND.regions; n++) {
      const to = this.siteAt(n, 4) - w / 2 - 60
      for (let x = this.siteAt(n, 3) + FIELD_STATIONS.digGap + FIELD_STATIONS.siteGap * 4 + w / 2; x <= to; x += 6) {
        const air = airOf(x, w, solid)
        if (air > most) {
          most = air
          best = x
        }
        if (airOf(x, w, blocks) < room) continue
        const over = this.marks.filter((q) => airOf(x, w, [[q.x, q.x + q.w]]) < room)
        // El último de su clase no se quita.
        if (over.some((q) => this.marks.filter((k) => k.bit === q.bit && !over.includes(k)).length === 0)) continue
        const cost = over.length * 2 + (airOf(x, w, loose) < 0 ? 1 : 0)
        if (cost > least) continue
        if (cost < least) free = []
        least = cost
        free.push({ x, over })
      }
    }
    const spot = free[Math.floor(rng() * free.length)]
    if (!spot) return Math.round(best)
    if (spot.over.length > 0) this.marks = this.marks.filter((q) => !spot.over.includes(q))
    return Math.round(spot.x)
  }

  lairKind(n: number): DestinationKind {
    return this.kinds[ringOf(n)] ?? 'cave'
  }

  /** Borde izquierdo de la guarida de la región `n`. */
  lairAt(n: number): number {
    return n * ISLAND.region + (this.lairs[ringOf(n)] ?? ISLAND.lairAt)
  }

  /** Sitio (frente del equipo) de la estación `stage` (1–5) de la región `n`. */
  siteAt(n: number, stage: number): number {
    return n * ISLAND.region + (this.sites[ringOf(n)]?.[stage - 1] ?? 0)
  }

  /**
   * Centro del poste del cartel de la región `n`: pasada la primera estación y, si la ventana es ancha y sus yacimientos
   * llegan hasta allí (`gap` = separación entre ellos), en el hueco entre dos.
   */
  signAt(n: number, gap: number): number {
    const first = this.siteAt(n, 1) + FIELD_STATIONS.digGap
    const at = first + ISLAND.sign
    return first + gap * 3 + 100 < at ? at : first + (Math.floor(ISLAND.sign / gap) + 0.5) * gap
  }

  get mineRegion(): number {
    return Math.floor(this.mineX / ISLAND.region)
  }
}

let cached: Island[] = []
let cachedSeed = NaN
/** La isla de un bioma en el mundo de semilla `seed` (se guarda la que ya se haya generado). */
export function islandOf(biome: PlayableBiomeId, seed: number): Island {
  if (seed !== cachedSeed) {
    cached = []
    cachedSeed = seed
  }
  let i = cached.find((q) => q.biome === biome)
  if (!i) cached.push((i = new Island(biome, seed)))
  return i
}

/** Seis guaridas en un orden cualquiera, con todas las que quepan y sin dos iguales seguidas (tampoco al cerrar la vuelta). */
function drawLairs(pool: readonly DestinationKind[], rng: Rng): DestinationKind[] {
  const bag: DestinationKind[] = []
  while (bag.length < ISLAND.regions) bag.push(...shuffle([...pool], rng))
  bag.length = ISLAND.regions
  for (;;) {
    shuffle(bag, rng)
    if (bag.every((k, i) => k !== bag[(i + 1) % bag.length])) return bag
  }
}

function shuffle<T>(list: T[], rng: Rng): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const a = list[i]
    const b = list[j]
    if (a === undefined || b === undefined) continue
    list[i] = b
    list[j] = a
  }
  return list
}

/** Px libres entre lo que mide `w` centrado en `x` y el bloque más cercano (negativo si lo pisa). */
function airOf(x: number, w: number, blocks: readonly Block[]): number {
  let air = Infinity
  for (const [a, b] of blocks) air = Math.min(air, Math.max(a - (x + w / 2), x - w / 2 - b))
  return air
}

/** Si [x, x + w] pisa algún bloque, el primer punto libre a su derecha; si no, `x`. */
function clear(x: number, w: number, room: number, blocks: readonly Block[]): number {
  let at = x
  for (let again = true; again;) {
    again = false
    for (const [a, b] of blocks) if (at + w + room > a && at < b + room) {
      at = b + room
      again = true
    }
  }
  return at
}

function marksOf(biome: PlayableBiomeId, rng: Rng, blocks: readonly Block[], end: number): IslandMark[] {
  const kinds = LANDMARKS[biome]
  const [lo, hi] = LANDMARK.gap
  const bits: number[] = []
  const xs: number[] = []
  let x = ISLAND.harbor.at + ISLAND.harbor.w
  for (;;) {
    const bit = choose(rng, bits[bits.length - 1] ?? -1, bits[bits.length - 2] ?? -1)
    const w = LANDMARK.span[kinds[bit] ?? 'log']
    x = clear(x + lo + (hi - lo) * rng(), w, LANDMARK.lairRoom, blocks)
    if (x + w + LANDMARK.lairRoom > end) break
    bits.push(bit)
    xs.push(Math.round(x))
    x += w
  }
  // Los seis tienen que estar en la isla: el que falte ocupa el sitio de uno de los más vistos, si cabe.
  for (let b = 0; b < LANDMARKS_PER_BIOME; b++) {
    if (bits.includes(b)) continue
    const w = LANDMARK.span[kinds[b] ?? 'log']
    const fits = bits.map((_, i) => i).filter((i) => bits[i - 1] !== b && bits[i + 1] !== b && count(bits, bits[i] ?? 0) > 1 && (xs[i + 1] ?? Infinity) - (xs[i] ?? 0) - w >= lo && clear(xs[i] ?? 0, w, LANDMARK.lairRoom, blocks) === xs[i])
    fits.sort((p, q) => count(bits, bits[q] ?? 0) - count(bits, bits[p] ?? 0))
    const top = fits.filter((i) => count(bits, bits[i] ?? 0) === count(bits, bits[fits[0] ?? 0] ?? 0))
    const at = top[Math.floor(rng() * top.length)]
    if (at !== undefined) bits[at] = b
  }
  return bits.map((bit, i) => ({ kind: kinds[bit] ?? 'log', bit, x: xs[i] ?? 0, w: LANDMARK.span[kinds[bit] ?? 'log'] }))
}

function count(list: readonly number[], v: number): number {
  let n = 0
  for (const q of list) if (q === v) n++
  return n
}

/** Sorteo por frecuencia, sin repetir los dos últimos. */
function choose(rng: Rng, last: number, prev: number): number {
  let total = 0
  for (let i = 0; i < LANDMARKS_PER_BIOME; i++) if (i !== last && i !== prev) total += LANDMARK.weights[i] ?? 0
  let r = rng() * total
  let pick = 0
  for (let i = 0; i < LANDMARKS_PER_BIOME; i++) {
    if (i === last || i === prev) continue
    pick = i
    r -= LANDMARK.weights[i] ?? 0
    if (r <= 0) break
  }
  return pick
}

function terrainOf(biome: PlayableBiomeId, rng: Rng, blocks: readonly Block[]): IslandTerrain[] {
  const out: IslandTerrain[] = []
  const options = TERRAIN_KINDS[biome]
  const step = ISLAND_LENGTH / ISLAND.terrain
  const from = Math.floor(rng() * options.length)
  for (let i = 0; i < ISLAND.terrain; i++) {
    const x = clear(step * (i + 0.1 + rng() * 0.7), TERRAIN.hitW, 30, blocks)
    // Todo lo que da la isla aparece, y lo más propio se repite.
    out.push({ kind: options[(from + i) % options.length] ?? 'bush', x: Math.round(x) })
  }
  if (isSea(biome)) return out
  const wet = ISLAND_LENGTH / ISLAND.puddles
  for (let i = 0; i < ISLAND.puddles; i++) out.push({ kind: 'puddle', x: Math.round(clear(wet * (i + 0.2 + rng() * 0.6), 60, 30, blocks)) })
  return out
}

/** Medio largo de un animal que pasta (px), con la cola. */
const GRAZER: Readonly<Record<BodySize, number>> = { small: 40, medium: 58, large: 76, huge: 96 }
const HERD: Readonly<Record<BodySize, readonly number[]>> = { small: [-160, -92, -40, 30, 104], medium: [-176, -62, 60, 172], large: [-172, -6, 168], huge: [-130, 124] }

/** Una manada mansa por región: animales de la isla que viven allí, pase o no el equipo. */
function herdsOf(biome: PlayableBiomeId, rng: Rng): IslandHerd[] {
  const diet = isSea(biome) ? 'swimmer' : 'herbivore'
  const pool = shuffle(rosterOf(biome).filter((s) => livesIn(s, biome) && s.diet === diet && s.rarity !== 'legendary'), rng)
  return Array.from({ length: ISLAND.regions }, (_, n) => {
    const s = pool[n % Math.max(1, pool.length)]
    const x = n * ISLAND.region + ISLAND.herd + Math.round((rng() * 2 - 1) * ISLAND.vary.herd)
    const id = s?.id ?? 'triceratops'
    const at = (HERD[s?.size ?? 'medium']).map((d) => d + Math.round((rng() * 2 - 1) * 14))
    const seen = demoStandIn(id, biome, n)
    return { species: seen, x, at: seen === id ? at : HERD[SPECIES[seen].size] }
  })
}

/** Semilla nueva cualquiera (0 … 2³²−1). */
export function newSeed(rng: Rng): number {
  return Math.floor(rng() * 4294967296) >>> 0
}

/** Lo que se escribe a mano: un número tal cual o cualquier texto (siempre el mismo mundo para el mismo texto). */
export function seedFrom(text: string): number | null {
  const s = text.trim().slice(0, 40)
  if (s === '') return null
  if (/^\d{1,10}$/.test(s)) {
    const n = Number(s)
    if (n <= 4294967295) return n
  }
  return mix(0, s.toLowerCase())
}

/** Cómo se llama en cada isla el sitio por el que se llega: por mar, buceando o bajando por la sima. */
export function harborKey(biome: PlayableBiomeId): 'island.harbor' | 'island.mooring' | 'island.hoist' {
  return isSea(biome) ? 'island.mooring' : biome === 'geothermal_rift' ? 'island.hoist' : 'island.harbor'
}

/** (L5·28) Los dos desvíos del camino. */
export function forkKey(pick: 'vein' | 'lookout'): 'island.vein' | 'island.lookout' {
  return pick === 'vein' ? 'island.vein' : 'island.lookout'
}

export function mineKey(biome: PlayableBiomeId): 'island.mine' | 'island.mineSea' {
  return isSea(biome) ? 'island.mineSea' : 'island.mine'
}

export function padKey(biome: PlayableBiomeId): 'island.pad' | 'island.padSea' | 'island.padRift' {
  return isSea(biome) ? 'island.padSea' : biome === 'geothermal_rift' ? 'island.padRift' : 'island.pad'
}
