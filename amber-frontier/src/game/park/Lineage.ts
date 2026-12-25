/**
 * (L5·4) Cría dirigida y árbol genealógico. El Parque cuenta individuos por especie, no los nombra; aquí se guarda, de los
 * últimos nacidos de cada recinto, su aspecto y quiénes fueron sus dos progenitores: basta para tres generaciones.
 * Lógica pura; en la partida va como filas de números.
 */
import { LINEAGE } from '../config'
import { MORPH_IDS, REGION_IDS, type MorphId, type RegionId } from '../sanctuary/Genome'

/** Lo que se ve de un individuo: su morfo y su adaptación. */
export interface Look {
  readonly morph: MorphId
  readonly region: RegionId | null
}
/** Progenitor: `kin` es su número en el registro del recinto, o 0 si llegó de fuera (o ya salió del registro). */
export interface Parent extends Look {
  readonly kin: number
}
export type Pair = readonly [Parent, Parent]
/** Un nacido en el Parque. */
export interface Kin extends Look {
  /** Número de orden en su recinto, desde 1. */
  readonly n: number
  readonly gen: number
  readonly parents: Pair
}
/** Adultos iguales a la vista y cuántos hay. */
export interface Profile extends Look {
  n: number
}
/** [n, gen, morfo, adaptación, y de cada progenitor: kin, morfo, adaptación]; la adaptación 0 es «ninguna». */
export type KinRow = readonly number[]
const ROW = 10

export const sameLook = (a: Look, b: Look): boolean => a.morph === b.morph && a.region === b.region

const mi = (l: Look): number => MORPH_IDS.indexOf(l.morph)
const ri = (l: Look): number => (l.region ? REGION_IDS.indexOf(l.region) + 1 : 0)
const look = (m: number | undefined, r: number | undefined): Look => ({ morph: MORPH_IDS[m ?? 0] ?? 'normal', region: REGION_IDS[(r ?? 0) - 1] ?? null })
const parent = (row: KinRow, i: number): Parent => ({ kin: row[i] ?? 0, ...look(row[i + 1], row[i + 2]) })

export function unpackKin(row: KinRow): Kin {
  return { n: row[0] ?? 1, gen: row[1] ?? 2, ...look(row[2], row[3]), parents: [parent(row, 4), parent(row, 7)] }
}
function pack(k: Kin): KinRow {
  const [a, b] = k.parents
  return [k.n, k.gen, mi(k), ri(k), a.kin, mi(a), ri(a), b.kin, mi(b), ri(b)]
}

/** Apunta un nacimiento y olvida los más antiguos. */
export function recordBirth(rows: KinRow[], child: Look, parents: Pair, gen: number): Kin {
  const last = rows[rows.length - 1]
  const k: Kin = { n: (last?.[0] ?? 0) + 1, gen, morph: child.morph, region: child.region, parents }
  rows.push(pack(k))
  while (rows.length > LINEAGE.keep) rows.shift()
  return k
}

export function kinOf(rows: readonly KinRow[], n: number): Kin | null {
  if (n <= 0) return null
  const row = rows.find((r) => r[0] === n)
  return row ? unpackKin(row) : null
}

/**
 * La pareja con ese aspecto: se enlaza a los nacidos más recientes que lo tengan (nunca dos veces al mismo); si no hay,
 * es un fundador. `skip`: cuántos de los últimos son todavía crías y no cuentan.
 */
export function pairFrom(rows: readonly KinRow[], a: Look, b: Look, skip = 0): Pair {
  const find = (l: Look, not: number): Parent => {
    for (let i = rows.length - 1 - skip; i >= 0; i--) {
      const k = unpackKin(rows[i] ?? [])
      if (k.n !== not && sameLook(k, l)) return { kin: k.n, morph: l.morph, region: l.region }
    }
    return { kin: 0, morph: l.morph, region: l.region }
  }
  const first = find(a, -1)
  return [first, find(b, first.kin)]
}

/** Generación que tendría su cría: una más que la del progenitor más joven del linaje (los fundadores son la 1). */
export function nextGen(rows: readonly KinRow[], [a, b]: Pair): number {
  return Math.min(99, 1 + Math.max(kinOf(rows, a.kin)?.gen ?? 1, kinOf(rows, b.kin)?.gen ?? 1))
}

/** Probabilidad de heredar algo que tienen uno o los dos progenitores. */
const chance = (one: number, both: boolean): number => (both ? 1 - (1 - one) * (1 - one) : one)
const morphChance = (m: MorphId): number => (m === 'amber_crystal' ? LINEAGE.crystal : LINEAGE.morph)

/** Lo que puede heredar la cría y con qué probabilidad (para la tirada y para la Tableta). */
export interface Odds {
  readonly morphs: readonly { readonly id: MorphId; readonly p: number }[]
  readonly regions: readonly { readonly id: RegionId; readonly p: number }[]
}
export function inheritOdds(a: Look, b: Look): Odds {
  const morphs: { id: MorphId; p: number }[] = []
  if (a.morph !== 'normal') morphs.push({ id: a.morph, p: chance(morphChance(a.morph), a.morph === b.morph) })
  if (b.morph !== 'normal' && b.morph !== a.morph) morphs.push({ id: b.morph, p: morphChance(b.morph) })
  const regions: { id: RegionId; p: number }[] = []
  if (a.region) regions.push({ id: a.region, p: chance(LINEAGE.region, a.region === b.region) })
  if (b.region && b.region !== a.region) regions.push({ id: b.region, p: LINEAGE.region })
  return { morphs, regions }
}

/** Con `r` (0..1), cuál se hereda de una lista de probabilidades (null = ninguna). */
export function pickInherited<T>(list: readonly { readonly id: T; readonly p: number }[], r: number): T | null {
  let left = r
  for (const o of list) {
    left -= o.p
    if (left < 0) return o.id
  }
  return null
}

const int = (v: unknown, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0)
const LIMITS: readonly number[] = [1e9, 99, MORPH_IDS.length - 1, REGION_IDS.length, 1e9, MORPH_IDS.length - 1, REGION_IDS.length, 1e9, MORPH_IDS.length - 1, REGION_IDS.length]

/** Filas saneadas: números en su sitio, en orden y sin repetir; un progenitor es siempre anterior a su cría. */
export function parseKin(v: unknown): KinRow[] {
  if (!Array.isArray(v)) return []
  const out: KinRow[] = []
  let last = 0
  for (const raw of v.slice(-LINEAGE.keep)) {
    if (!Array.isArray(raw) || raw.length !== ROW) continue
    const row = LIMITS.map((max, i) => int(raw[i], max))
    const n = row[0] ?? 0
    if (n <= last) continue
    last = n
    row[1] = Math.max(2, row[1] ?? 2)
    if ((row[4] ?? 0) >= n) row[4] = 0
    if ((row[7] ?? 0) >= n) row[7] = 0
    out.push(row)
  }
  return out
}

function parseParent(v: unknown): Parent | null {
  if (typeof v !== 'object' || v === null) return null
  const o = v as Record<string, unknown>
  const morph = MORPH_IDS.find((m) => m === o['morph'])
  if (!morph) return null
  return { kin: int(o['kin'], 1e9), morph, region: REGION_IDS.find((r) => r === o['region']) ?? null }
}
export function parsePair(v: unknown): Pair | null {
  if (!Array.isArray(v) || v.length !== 2) return null
  const a = parseParent(v[0])
  const b = parseParent(v[1])
  return a && b ? [a, b] : null
}
