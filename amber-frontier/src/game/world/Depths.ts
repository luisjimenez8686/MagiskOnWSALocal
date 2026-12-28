import { MINE, RAIL, ROOTS, SEISMO, SUNKEN, VAULT } from '../config'
import { rosterOf, type SpeciesId } from '../speciesCatalog'
import { mulberry } from './AtlasSystem'
import type { PlayableBiomeId } from './biomes'
import { AMBER_VEIN, BONE, floorRow, mineIndex, ORE, PLAIN, topRow, type MineField } from './Mine'
import { MINERAL_TIER } from './Minerals'

/**
 * (L5·12–14, 17) Lo que la roca guarda además de las vetas: una bóveda sellada por isla, los lagos de los niveles hondos
 * y las raíces fosilizadas de los primeros. Sale de la semilla de la mina con su propia racha de suertes: no mueve ni una
 * casilla de las minas que ya estaban empezadas. Lógica pura.
 */
export const VAULT_PRIZES = ['bones', 'amber', 'lode'] as const
export type VaultPrize = (typeof VAULT_PRIZES)[number]

/** Un tramo de galería: primera columna y ancho (casillas). */
interface Stretch {
  readonly gallery: number
  readonly c: number
  readonly w: number
}
export interface MineVault extends Stretch {
  readonly prize: VaultPrize
}
export interface SunkenLake extends Stretch {
  /** De quién son los huesos de la orilla. */
  readonly species: SpeciesId
}
export interface FossilRoot {
  readonly gallery: number
  readonly c: number
  readonly seeds: number
}
export interface Depths {
  readonly vault: MineVault
  readonly lakes: readonly SunkenLake[]
  readonly roots: readonly FossilRoot[]
}

/** Animales de mar cuyos huesos pueden aparecer tan adentro: los legendarios, solo en su laguna. */
const swimmersOf = (biome: PlayableBiomeId): SpeciesId[] => rosterOf(biome).filter((s) => s.diet === 'swimmer' && s.rarity !== 'legendary').map((s) => s.id)

export function depthsOf(f: MineField): Depths {
  const rng = mulberry((f.isle.seed ^ Math.imul(f.isle.cycle + 1, 0xc2b2ae35) ^ 0x5bd1e995) >>> 0)
  const taken: Stretch[] = []
  const between = (r: readonly [number, number]): number => r[0] + Math.floor(rng() * (r[1] - r[0] + 1))
  /** ¿Queda pared lisa ahí? Ni cavidades, ni esqueletos, ni otra cosa de estas; `pad` = casillas de respeto. */
  const clear = (g: number, c: number, w: number, pad: number): boolean => {
    for (let x = c - pad; x < c + w + pad; x++) {
      if (Math.abs(x) > MINE.half) return false
      for (let r = topRow(g); r < floorRow(g); r++) if ((f.room[mineIndex(x, r)] ?? 0) !== 0 || f.what[mineIndex(x, r)] === BONE) return false
    }
    return !taken.some((q) => q.gallery === g && c < q.c + q.w + pad && q.c < c + w + pad)
  }
  /** Sitio para un tramo: de los que caben, el que menos vetas pisa. */
  const place = (g: number, w: number, near: readonly [number, number], pad: number): number | null => {
    let best: number | null = null
    let least = Infinity
    for (let tries = 0; tries < 60; tries++) {
      const from = between(near)
      const c = rng() < 0.5 ? from : -from - w + 1
      if (!clear(g, c, w, pad)) continue
      let n = 0
      for (let x = c; x < c + w; x++) for (let r = topRow(g) - 1; r <= floorRow(g); r++) if (f.what[mineIndex(x, r)] !== PLAIN) n++
      if (n < least) {
        least = n
        best = c
      }
      if (n === 0) break
    }
    return best
  }

  // La bóveda: en una galería honda cualquiera; si no cabe, en la de al lado.
  const first = VAULT.from + Math.floor(rng() * (MINE.galleries - VAULT.from))
  let vault: MineVault = { gallery: first, c: VAULT.near[0], w: VAULT.w, prize: 'lode' }
  const prize = VAULT_PRIZES[Math.floor(rng() * VAULT_PRIZES.length)] ?? 'lode'
  for (let k = 0; k < MINE.galleries - VAULT.from; k++) {
    const g = VAULT.from + ((first - VAULT.from + k) % (MINE.galleries - VAULT.from))
    const c = place(g, VAULT.w, VAULT.near, 1)
    if (c === null) continue
    vault = { gallery: g, c, w: VAULT.w, prize }
    break
  }
  taken.push(vault)

  const lakes: SunkenLake[] = []
  const sea = swimmersOf(f.biome)
  const turn = Math.floor(rng() * sea.length)
  // Al menos uno por mina: el que falte se queda en el último nivel.
  for (let g = SUNKEN.from; g < MINE.galleries; g++) {
    const last = g === MINE.galleries - 1 && lakes.length === 0
    if (rng() >= SUNKEN.odds && !last) continue
    const w = between(SUNKEN.w)
    const c = place(g, w, SUNKEN.near, 2)
    if (c === null) continue
    const lake: SunkenLake = { gallery: g, c, w, species: sea[(turn + lakes.length) % sea.length] ?? 'plesiosaurus' }
    lakes.push(lake)
    taken.push(lake)
  }

  const roots: FossilRoot[] = []
  for (let g = 0; g < ROOTS.galleries; g++) {
    const n = between(ROOTS.each)
    for (let k = 0, tries = 0; k < n && tries < 80; tries++) {
      // De dentro afuera, para que las primeras aparezcan pronto; ni bajo el entibado ni unas junto a otras.
      const from = MINE.shaft + MINE.station + 3 + Math.floor(rng() * (10 + k * 9))
      const c = rng() < 0.5 ? from : -from
      if ((from - MINE.shaft - MINE.station - 2) % MINE.frameEvery === 0 || from > MINE.half - 3) continue
      if (!clear(g, c, 1, 1) || roots.some((q) => q.gallery === g && Math.abs(q.c - c) < 4)) continue
      roots.push({ gallery: g, c, seeds: between(ROOTS.seeds) })
      k++
    }
  }
  return { vault, lakes, roots }
}

// ---------------------------------------------------------------- vía de cable

/** Casillas de vía tendidas a un lado del pozo (1 = este, −1 = oeste). */
export function railOf(f: MineField, g: number, side: 1 | -1): number {
  if (g >= f.isle.deep) return 0
  return Math.max(0, (side === 1 ? (f.east[g] ?? 0) : -(f.west[g] ?? 0)) - RAIL.lag)
}

/** ¿Llega el cable a ese lado? Sin decir cuál, ¿lo tiene la galería? */
export function linked(f: MineField, g: number, side?: 1 | -1): boolean {
  return side === undefined ? railOf(f, g, 1) >= RAIL.link || railOf(f, g, -1) >= RAIL.link : railOf(f, g, side) >= RAIL.link
}

// ---------------------------------------------------------------- lo que se ha dejado al aire

/** ¿Está abierto todo un tramo de galería? */
export function bare(f: MineField, s: Stretch): boolean {
  const g = s.gallery
  return g < f.isle.deep && s.c >= (f.west[g] ?? 0) && s.c + s.w - 1 <= (f.east[g] ?? 0)
}

export function rootShown(f: MineField, i: number): boolean {
  const q = f.depths.roots[i]
  return q !== undefined && (f.isle.roots & (1 << i)) === 0 && q.gallery < f.isle.deep && q.c >= (f.west[q.gallery] ?? 0) && q.c <= (f.east[q.gallery] ?? 0) && !f.open(q.c, topRow(q.gallery) - 1)
}

/** ¿Sabe ya el equipo cómo abrir la bóveda? */
export const canCrack = (f: MineField, pick: number, props: number): boolean => pick >= VAULT.tool || props >= VAULT.tool || f.isle.vault.seen >= VAULT.visits

// ---------------------------------------------------------------- sismógrafo

/** Lo que marca la aguja en una galería. */
export interface Sounding {
  /** Lo rica que es la mejor veta que queda (en puntos), a qué lado y a cuántas casillas del pozo. */
  readonly score: number
  readonly rich: boolean
  readonly c: number
  /** Bóveda sin abrir, y lagos sin descubrir. */
  readonly vault: boolean
  readonly lake: boolean
}

export function sound(f: MineField, g: number): Sounding {
  const value = (c: number): number => {
    let n = 0
    for (let r = topRow(g) - 1; r <= floorRow(g); r++) {
      const i = mineIndex(c, r)
      const what = f.what[i] ?? 0
      if (what === PLAIN || what === BONE || f.isle.dug[i] === 1) continue
      const id = f.mineral(i)
      n += what === AMBER_VEIN ? SEISMO.amber : what >= ORE && id !== null ? (SEISMO.tiers[MINERAL_TIER[id]] ?? 0) : 0
    }
    return n
  }
  let sum = 0
  let score = 0
  let at = 0
  for (let c = -MINE.half; c <= MINE.half; c++) {
    sum += value(c)
    if (c - SEISMO.span >= -MINE.half) sum -= value(c - SEISMO.span)
    if (sum <= score + 1e-9) continue
    score = sum
    at = c - Math.floor(SEISMO.span / 2)
  }
  return {
    score,
    rich: score >= SEISMO.rich,
    c: at,
    vault: f.depths.vault.gallery === g && !f.isle.vault.open,
    lake: f.depths.lakes.some((q) => q.gallery === g && !bare(f, q)),
  }
}
