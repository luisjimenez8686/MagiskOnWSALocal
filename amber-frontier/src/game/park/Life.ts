/**
 * (L5·31, 34, 35, 40) Hoja de vida. El Parque cuenta individuos por especie; aquí cada uno tiene la suya: cuándo llegó y de
 * dónde, su generación, su aspecto, las fugas en las que acabó sano y salvo en casa y el último aniversario celebrado. De su
 * número sale su carácter, siempre el mismo. Lógica pura; en la partida va como filas de números.
 */
import { LIFE } from '../config'
import { MORPH_IDS, REGION_IDS } from '../sanctuary/Genome'
import { SPECIES_IDS, type SpeciesId } from '../speciesCatalog'
import { PLAYABLE_BIOMES, type PlayableBiomeId } from '../world/biomes'
import { sameLook, unpackKin, type KinRow, type Look } from './Lineage'

/** (L5·31) Carácter de cada ejemplar: cambia lo que hace más a menudo y nunca resta nada. */
export type PersonaId = 'curious' | 'sleepy' | 'glutton' | 'playful' | 'lookout' | 'photogenic'
export const PERSONA_IDS: readonly PersonaId[] = ['curious', 'sleepy', 'glutton', 'playful', 'lookout', 'photogenic']

/** De dónde vino: ya estaba antes de abrir el registro, de la incubadora, nacido en su recinto o rescatado en una isla. */
export type Origin = 'before' | 'lab' | 'born' | PlayableBiomeId
/** En la partida, 0–2 y, desde 3, la isla. */
const FIXED: readonly Origin[] = ['before', 'lab', 'born']
const originCode = (o: Origin): number => {
  const i = FIXED.indexOf(o)
  return i >= 0 ? i : FIXED.length + PLAYABLE_BIOMES.indexOf(o as PlayableBiomeId)
}
const originOf = (c: number): Origin => FIXED[c] ?? PLAYABLE_BIOMES[c - FIXED.length] ?? 'before'

export interface Life extends Look {
  /** Número en su recinto, desde 1; no se repite nunca. */
  readonly n: number
  /** De color raro. */
  readonly rare: boolean
  /** Día local en que llegó (0 = aún sin fecha). De los que ya estaban, el día en que se abrió el registro. */
  readonly day: number
  readonly from: Origin
  readonly gen: number
  readonly escapes: number
  /** Último día en que celebró un aniversario (0 = ninguno). */
  readonly feast: number
}
/** [n, día, origen, gen, morfo, adaptación, fugas, fiesta, color raro]; la adaptación 0 es «ninguna». */
export type LifeRow = number[]
const [N, DAY, FROM, GEN, MORPH, REGION, ESCAPES, FEAST, RARE] = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const

export function unpackLife(r: Readonly<LifeRow>): Life {
  return {
    n: r[N] ?? 1, day: r[DAY] ?? 0, from: originOf(r[FROM] ?? 0), gen: r[GEN] ?? 1, morph: MORPH_IDS[r[MORPH] ?? 0] ?? 'normal',
    region: REGION_IDS[(r[REGION] ?? 0) - 1] ?? null, escapes: r[ESCAPES] ?? 0, feast: r[FEAST] ?? 0, rare: (r[RARE] ?? 0) > 0,
  }
}

/** Apunta una llegada. Al pasarse del tope se olvida el más antiguo que no destaque en nada. */
export function enroll(rows: LifeRow[], look: Look & { readonly rare: boolean }, o: { day: number; from: Origin; gen: number }): LifeRow {
  const n = rows.reduce((m, r) => Math.max(m, r[N] ?? 0), 0) + 1
  const row = [n, o.day, originCode(o.from), o.gen, MORPH_IDS.indexOf(look.morph), look.region ? REGION_IDS.indexOf(look.region) + 1 : 0, 0, 0, look.rare ? 1 : 0]
  rows.push(row)
  if (rows.length > LIFE.keep) forget(rows)
  return row
}

const plain = (r: LifeRow): boolean => (r[GEN] ?? 1) <= 1 && r[MORPH] === 0 && r[REGION] === 0 && r[RARE] === 0
function forget(rows: LifeRow[]): void {
  rows.splice(Math.max(0, rows.findIndex(plain)), 1)
}

export const lifeNumber = (r: Readonly<LifeRow>): number => r[N] ?? 0

/** (L5·31) Carácter del ejemplar número `n`: seis seguidos de un recinto son los seis distintos. */
export function personaOf(id: SpeciesId, n: number): PersonaId {
  // La especie elige por cuál se empieza y en qué sentido; el paso, 1 o 5 (primos con 6), recorre los seis sin repetir.
  const k = Math.imul(SPECIES_IDS.indexOf(id) + 7, 0x9e3779b1) >>> 16
  return PERSONA_IDS[(k + n * (k & 64 ? 1 : 5)) % PERSONA_IDS.length] ?? 'curious'
}

// ---------------------------------------------------------------- (L5·34) aniversarios

const DAY_MS = 86_400_000
/** Aniversario número `k` (en meses) de un día: el mismo del mes, o el último si ese mes es más corto. */
export function monthsAfter(day: number, k: number): number {
  const d = new Date(day * DAY_MS)
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k + 1, 0)).getUTCDate()
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k, Math.min(d.getUTCDate(), last)) / DAY_MS
}

/** Meses cumplidos entre dos días. */
export function monthsBetween(from: number, to: number): number {
  if (to <= from) return 0
  const a = new Date(from * DAY_MS)
  const b = new Date(to * DAY_MS)
  const k = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth()
  return monthsAfter(from, k) > to ? k - 1 : k
}

/**
 * Meses que toca celebrar hoy (0 = nada). Vale el mismo día y, si cayó en un fin de semana sin abrir el juego, los
 * `LIFE.grace` siguientes; cada fecha se celebra una vez.
 */
export function feastDue(r: Readonly<LifeRow>, today: number): number {
  const day = r[DAY] ?? 0
  if (day <= 0) return 0
  const k = monthsBetween(day, today)
  if (k < 1) return 0
  const at = monthsAfter(day, k)
  return today - at <= LIFE.grace && (r[FEAST] ?? 0) < at ? k : 0
}

/** Próxima fecha de aniversario después de hoy. */
export function feastDay(day: number, today: number): number {
  return monthsAfter(day, Math.max(0, monthsBetween(day, today)) + 1)
}

export const celebrate = (r: LifeRow, today: number): void => {
  r[FEAST] = today
}
export const feastsToday = (r: Readonly<LifeRow>, today: number): boolean => today > 0 && r[FEAST] === today

/** Pone fecha a quien aún no la tiene: el día en que se abre el registro. */
export function dateRows(rows: readonly LifeRow[], today: number): void {
  for (const r of rows) if (r[DAY] === 0) r[DAY] = today
}

export const addEscape = (r: LifeRow): void => {
  r[ESCAPES] = Math.min(9999, (r[ESCAPES] ?? 0) + 1)
}

// ---------------------------------------------------------------- (L5·35) quién manda

/** ¿Va `a` antes que `b` a la cabeza de la manada? Más generación; a igual, el que lleva más tiempo en casa. */
export function outranks(a: Readonly<LifeRow>, b: Readonly<LifeRow>): boolean {
  const g = (a[GEN] ?? 1) - (b[GEN] ?? 1)
  if (g !== 0) return g > 0
  const d = (a[DAY] ?? 0) - (b[DAY] ?? 0)
  return d !== 0 ? d < 0 : (a[N] ?? 0) < (b[N] ?? 0)
}

/** Son crías las `babies` últimas que nacieron aquí o en la incubadora; un rescatado llega ya adulto. */
export function byAge(rows: readonly LifeRow[], babies: number): { adults: LifeRow[]; cubs: LifeRow[] } {
  const adults: LifeRow[] = []
  const cubs: LifeRow[] = []
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i] as LifeRow
    const from = originOf(r[FROM] ?? 0)
    if (cubs.length < babies && (from === 'lab' || from === 'born')) cubs.unshift(r)
    else adults.unshift(r)
  }
  return { adults, cubs }
}

/** (L5·35) Líder de un recinto: el adulto que va antes que los demás; null si son menos de tres. */
export function leaderOf(adults: readonly LifeRow[]): LifeRow | null {
  if (adults.length < LIFE.herd) return null
  return adults.reduce((a, b) => (outranks(b, a) ? b : a))
}

/** Adultos en el orden en que se enseñan: los morfos, los de color raro, los corrientes y, al final, los adaptados a una isla. */
export function parade(adults: readonly LifeRow[]): LifeRow[] {
  const rank = (r: LifeRow): number => ((r[MORPH] ?? 0) > 0 ? (r[MORPH] ?? 0) : r[RARE] === 1 ? 50 : (r[REGION] ?? 0) > 0 ? 200 - (r[REGION] ?? 0) : 100)
  return [...adults].sort((a, b) => rank(a) - rank(b) || (a[N] ?? 0) - (b[N] ?? 0))
}

// ---------------------------------------------------------------- guardado

const int = (v: unknown, min: number, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : min)
/** Hasta el año 2200: una fecha mayor no es de este juego. */
const LAST_DAY = 84_000
const LIMITS: readonly (readonly [number, number])[] = [
  [0, 1e9], [0, LAST_DAY], [0, FIXED.length + PLAYABLE_BIOMES.length - 1], [1, 99], [0, MORPH_IDS.length - 1], [0, REGION_IDS.length], [0, 9999], [0, LAST_DAY], [0, 1],
]

/** Lo que consta de un recinto: cuántos son y cuántos de cada morfo especial, de cada adaptación y de color raro. */
export interface Roll {
  readonly count: number
  readonly rare: number
  readonly morphs: readonly number[]
  readonly regions: readonly number[]
  readonly kin: readonly KinRow[]
  readonly gen: number
}

/** Filas de la partida, saneadas y al día con el recinto. */
export function parseLives(v: unknown, have: Roll): LifeRow[] {
  const rows: LifeRow[] = []
  let last = 0
  for (const raw of Array.isArray(v) ? v.slice(-LIFE.keep) : []) {
    if (!Array.isArray(raw)) continue
    const r = LIMITS.map(([lo, hi], i) => int(raw[i], lo, hi))
    if ((r[N] ?? 0) <= last) continue
    last = r[N] ?? 0
    rows.push(r)
  }
  settle(rows, have)
  return rows
}

/** ¿Hay una hoja por individuo (hasta el tope) y dicen lo mismo que las cuentas del recinto? */
export function settled(rows: readonly LifeRow[], have: Roll): boolean {
  if (rows.length !== Math.min(LIFE.keep, have.count)) return false
  if (have.count > LIFE.keep) return true
  let odd = 0
  for (const r of rows) odd += ((r[MORPH] ?? 0) > 0 ? 1 : 0) + ((r[REGION] ?? 0) > 0 ? 1 : 0) + (r[RARE] ?? 0)
  return odd === have.morphs.reduce((a, b) => a + b, 0) + have.regions.reduce((a, b) => a + b, 0) + have.rare
}

/**
 * Pone las hojas al día con lo que hay: tantas como individuos y con sus mismos aspectos. En las partidas de antes salen de lo
 * que se sabe: los nacidos, del árbol familiar; los demás, «ya estaban aquí».
 */
export function settle(rows: LifeRow[], have: Roll): void {
  const size = Math.min(LIFE.keep, have.count)
  while (rows.length > size) forget(rows)
  const morphs = have.morphs.slice()
  const regions = have.regions.slice()
  const rares = [have.rare]
  /** Quita uno de la cuenta; falso si no queda. */
  const take = (left: number[], i: number): boolean => {
    if ((left[i] ?? 0) <= 0) return false
    left[i] = (left[i] ?? 0) - 1
    return true
  }
  for (const r of rows) {
    if ((r[MORPH] ?? 0) > 0 && !take(morphs, (r[MORPH] ?? 0) - 1)) r[MORPH] = 0
    if ((r[REGION] ?? 0) > 0 && !take(regions, (r[REGION] ?? 0) - 1)) r[REGION] = 0
    if (r[RARE] === 1 && !take(rares, 0)) r[RARE] = 0
  }
  const old = rows.length
  while (rows.length < size) enroll(rows, { morph: 'normal', region: null, rare: false }, { day: 0, from: 'before', gen: 1 })
  // Lo que queda por repartir: morfos y colores, desde el primero; adaptaciones, desde el último, para que no se tapen.
  const deal = (left: number[], col: typeof MORPH | typeof REGION | typeof RARE, list: readonly LifeRow[]): void => {
    left.forEach((_, i) => {
      for (const r of list) if (r[col] === 0 && take(left, i)) r[col] = i + 1
    })
  }
  deal(morphs, MORPH, rows)
  // El color raro no se ve bajo un morfo: antes, a los corrientes.
  deal(rares, RARE, [...rows].sort((a, b) => Math.min(1, a[MORPH] ?? 0) - Math.min(1, b[MORPH] ?? 0)))
  deal(regions, REGION, [...rows].reverse())
  // De las hojas nuevas, las que casan con un nacimiento del árbol familiar son suyas.
  const births = have.kin.map((k) => unpackKin(k))
  for (const r of rows.slice(old).reverse()) {
    const i = births.map((k) => sameLook(k, unpackLife(r))).lastIndexOf(true)
    if (i < 0) continue
    r[GEN] = births.splice(i, 1)[0]?.gen ?? 1
    r[FROM] = originCode('born')
  }
  // La generación más alta del recinto es de alguien: si no consta de quién, del último en llegar.
  const newest = rows[rows.length - 1]
  if (newest && have.gen > 1 && !rows.some((r) => (r[GEN] ?? 1) >= have.gen)) newest[GEN] = have.gen
}
