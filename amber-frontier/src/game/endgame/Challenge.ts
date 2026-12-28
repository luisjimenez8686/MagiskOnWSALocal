import { APEX_BOSSES, DIFFICULTY_CURVE, EXPANSION, levelAtk, levelHp, RAID, RETO } from '../config'
import { bossPower, recommendedPower } from '../combat/Combat'
import { asRec, posInt } from '../ExpeditionSystem'
import { livesIn, PALEO, SPECIES_IDS, V1_SPECIES, type SpeciesId } from '../speciesCatalog'
import type { Rng } from '../types'
import { mulberry } from '../world/AtlasSystem'
import { BIOME_IDS, RIFT, V1_BIOMES, isSea, type BiomeId, type PlayableBiomeId } from '../world/biomes'
import { WEEKLY_MODS, type WeeklyMod } from './WeeklyMods'

/**
 * (L4·74–76) Desafíos: el Simulacro de Contención (5 Jefes Apex seguidos), la Expedición Sin Fin (hasta caer) y los
 * retos `RETO-XXXX` que se comparten con un código de 4 letras. Lógica pura y determinista.
 */

// ---------------------------------------------------------------- incursiones

export type RaidKind = 'rush' | 'endless'

/** Un rival de una incursión: especie (null = la que toque en la isla), nivel y ajuste fino de su dureza. */
export interface RaidFoe {
  species: SpeciesId | null
  level: number
  hp: number
  atk: number
}

export interface RaidPlan {
  kind: RaidKind
  biome: PlayableBiomeId
  /** Simulacro: los 5 Jefes en orden. Sin Fin: vacío (se calcula cada oleada). */
  foes: readonly RaidFoe[]
  /** Primera oleada (Sin Fin puede empezar más abajo). */
  from: number
}

/** Nivel (con decimales) en el que un enemigo pide `ratio` veces el Poder del nivel 1, con el tramo suavizado. */
function levelFor(ratio: number): number {
  const c = DIFFICULTY_CURVE
  const soft = Math.sqrt(levelHp(c.softenStartLevel) * levelAtk(c.softenStartLevel))
  return ratio <= soft
    ? 1 + Math.log(Math.max(1, ratio)) / Math.log(Math.sqrt(c.hpPerLevel * c.atkPerLevel))
    : c.softenStartLevel + Math.log(ratio / soft) / Math.log(Math.sqrt(c.hpPerLevelLate * c.atkPerLevelLate))
}

/** Nivel y ajuste con los que ese Jefe pide exactamente `power`. */
export function foeAt(id: SpeciesId, biome: PlayableBiomeId, power: number): RaidFoe {
  const level = Math.max(1, Math.floor(levelFor(power / bossPower(id, biome, 1))))
  const k = power / bossPower(id, biome, level)
  return { species: id, level, hp: k, atk: k }
}

const LAND_ISLES: readonly PlayableBiomeId[] = BIOME_IDS.filter((b) => !isSea(b) && b !== RIFT)

/** Barajado determinista (Fisher–Yates). */
function shuffled<T>(list: readonly T[], r: Rng): T[] {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    const x = a[i] as T
    a[i] = a[j] as T
    a[j] = x
  }
  return a
}

/** Poder de referencia: el del nivel más duro que ya se ha alcanzado en cualquier isla. */
export function referencePower(best: Readonly<Record<PlayableBiomeId, number>>, open: (b: PlayableBiomeId) => boolean): number {
  let p = 0
  for (const b of BIOME_IDS) if (open(b)) p = Math.max(p, recommendedPower(b, best[b]))
  return p
}

/** Los 5 Jefes de la semana: distintos, de tierra y de islas ya abiertas, del más ligero al más pesado. */
export function rushBosses(week: number, open: (b: PlayableBiomeId) => boolean): SpeciesId[] {
  const r = mulberry((Math.imul(week, 2246822519) ^ 0xa9e) >>> 0)
  const pool: SpeciesId[] = []
  for (const b of LAND_ISLES) if (open(b)) for (const id of APEX_BOSSES[b]) if (!pool.includes(id)) pool.push(id)
  return shuffled(pool, r).slice(0, RAID.rushBosses).sort((a, b) => PALEO[a][1] - PALEO[b][1])
}

/** Isla cuyo terreno sirve de escenario esa semana. */
export function rushBiome(week: number, open: (b: PlayableBiomeId) => boolean): PlayableBiomeId {
  const r = mulberry((Math.imul(week, 3266489917) ^ 0x51a) >>> 0)
  return shuffled(LAND_ISLES, r).find(open) ?? 'fern_valley'
}

export function rushPlan(week: number, power: number, open: (b: PlayableBiomeId) => boolean): RaidPlan {
  const biome = rushBiome(week, open)
  const foes = rushBosses(week, open).map((id, i) => {
    const f = foeAt(id, biome, power * (RAID.rushPower[i] ?? 1))
    return { ...f, atk: f.atk * RAID.rushAtk }
  })
  return { kind: 'rush', biome, foes, from: 1 }
}

/** Nivel de la oleada `depth` de la Expedición Sin Fin, con decimales. */
export function endlessLevel(depth: number): number {
  return 1 + (Math.max(1, depth) - 1) * RAID.endlessStep
}

/** Rival de la oleada: el nivel entero, y lo que falta hasta el siguiente como dureza. */
export function endlessFoe(depth: number): RaidFoe {
  const lv = endlessLevel(depth)
  const level = Math.floor(lv + 1e-9)
  return { species: null, level, hp: Math.max(1, levelHp(lv) / levelHp(level)), atk: Math.max(1, levelAtk(lv) / levelAtk(level)) }
}

/**
 * Oleada en la que se empieza: el punto de control a la mitad del récord, o antes si el escuadrón de ahora (tras una
 * Nueva Reserva, por ejemplo) no está para tanto.
 */
export function endlessStart(record: number, power: number): number {
  let d = Math.floor((record * RAID.endlessCheckpoint) / RAID.endlessMark) * RAID.endlessMark
  while (d > 0 && recommendedPower(RIFT, Math.round(endlessLevel(d + 1))) > power * RAID.endlessEase) d -= RAID.endlessMark
  return d + 1
}

export function endlessPlan(record: number, power: number): RaidPlan {
  return { kind: 'endless', biome: RIFT, foes: [], from: endlessStart(record, power) }
}

/** ¿Es una oleada de Jefe Apex? */
export function isMark(depth: number): boolean {
  return depth % RAID.endlessMark === 0
}

/** Ámbar Puro de una marca. */
export function markAmber(depth: number): number {
  let i = 0
  for (const at of RAID.endlessAmberAt) if (depth >= at) i++
  return RAID.endlessAmber[i] ?? 0
}

/**
 * Ámbar que se cobra al superar la marca `depth`: todas las de hoy sin cobrar hasta ella, y el doble por las que
 * mejoran el récord. `paid` = marca más alta cobrada hoy.
 */
export function endlessPay(depth: number, paid: number, record: number): number {
  let sum = 0
  for (let d = Math.floor(paid / RAID.endlessMark + 1) * RAID.endlessMark; d <= depth; d += RAID.endlessMark) sum += markAmber(d) * (d > record ? 2 : 1)
  return sum
}

/** Marcas de las incursiones (sobreviven a la Nueva Reserva). */
export interface RaidRecords {
  // Simulacro
  week: number
  /** Jefes cobrados esta semana, mejor tiempo de la semana y de siempre (s; 0 = sin marca), y victorias. */
  paid: number
  weekBest: number
  best: number
  wins: number
  // Sin Fin
  /** Récord de profundidad, día en curso y marca más alta cobrada hoy. */
  depth: number
  day: number
  dayPaid: number
}

export function newRaidRecords(): RaidRecords {
  return { week: 0, paid: 0, weekBest: 0, best: 0, wins: 0, depth: 0, day: 0, dayPaid: 0 }
}

export function parseRaidRecords(v: unknown): RaidRecords {
  const o = asRec(v)
  return {
    week: posInt(o['week'], 0, 0, 1e7),
    paid: posInt(o['paid'], 0, 0, RAID.rushBosses),
    weekBest: posInt(o['weekBest'], 0, 0, 1e7),
    best: posInt(o['best'], 0, 0, 1e7),
    wins: posInt(o['wins'], 0, 0, 1e9),
    depth: posInt(o['depth'], 0, 0, 1e5),
    day: posInt(o['day'], 0, 0, 1e7),
    dayPaid: posInt(o['dayPaid'], 0, 0, 1e5),
  }
}

// ---------------------------------------------------------------- retos con código

export interface Reto {
  biome: BiomeId
  mods: readonly [WeeklyMod, WeeklyMod]
  species: SpeciesId
  /** Semana de creación, módulo `RETO.weeks`. */
  week: number
}

/** 32 símbolos sin los que se confunden al leerlos (0/O, 1/I). */
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
/** Parejas de modificadores posibles, en orden fijo. (L5·100) Con los del juego base, igual que las islas y las especies: es lo que cabe en cuatro letras. */
const CODED = WEEKLY_MODS.slice(0, EXPANSION.weeklyMods)
const PAIRS: readonly (readonly [WeeklyMod, WeeklyMod])[] = CODED.flatMap((a, i) => CODED.slice(i + 1).map((b) => [a, b] as const))

/** Mezcla reversible de 20 bits: códigos parecidos no se parecen entre sí. */
const MASK = 0xfffff
const mix = (n: number): number => {
  let x = (Math.imul(n, 0x9e375) + 0x3c6ef) & MASK
  x ^= x >>> 9
  return (Math.imul(x, 0x4f1bd) + 0x1b873) & MASK
}
/** Inverso de un impar módulo 2^20 (Newton). */
const inverse = (a: number): number => {
  let x = a
  for (let i = 0; i < 5; i++) x = Math.imul(x, 2 - Math.imul(a, x))
  return x & MASK
}
const unmix = (n: number): number => {
  let x = Math.imul((n - 0x1b873) & MASK, inverse(0x4f1bd)) & MASK
  x = x ^ (x >>> 9) ^ (x >>> 18)
  return Math.imul((x - 0x3c6ef) & MASK, inverse(0x9e375)) & MASK
}

/** ¿Encajan esos dos modificadores en esa isla? (sin dietas opuestas, ni niebla o dietas de tierra bajo el agua). */
export function pairFits(a: WeeklyMod, b: WeeklyMod, biome: BiomeId): boolean {
  if (a === b) return false
  const both = (x: WeeklyMod): boolean => a === x || b === x
  if (both('carnivores') && both('herbivores')) return false
  if (isSea(biome) && (both('fog') || both('carnivores') || both('herbivores'))) return false
  return !(biome === RIFT && (both('ancestral') || both('fog')))
}

/** Especies que pueden ser el objetivo de un reto en esa isla. */
export function retoSpecies(biome: BiomeId): SpeciesId[] {
  return V1_SPECIES.filter((s) => livesIn(s, biome)).map((s) => s.id)
}

export function encodeReto(r: Reto): string {
  const pair = PAIRS.findIndex(([a, b]) => (a === r.mods[0] && b === r.mods[1]) || (a === r.mods[1] && b === r.mods[0]))
  const n = mix((BIOME_IDS.indexOf(r.biome) << 16) | (Math.max(0, pair) << 11) | (SPECIES_IDS.indexOf(r.species) << 4) | (r.week % RETO.weeks))
  let s = ''
  for (let i = 3; i >= 0; i--) s += ALPHABET[(n >>> (i * 5)) & 31] ?? '2'
  return s
}

/** Código (con o sin `RETO-`) → reto, o null si no lo es. */
export function decodeReto(code: string): Reto | null {
  const c = code.trim().toUpperCase().replace(/^RETO[-\s]?/, '')
  if (c.length !== 4) return null
  let n = 0
  for (const ch of c) {
    const i = ALPHABET.indexOf(ch)
    if (i < 0) return null
    n = (n << 5) | i
  }
  n = unmix(n)
  const biome = V1_BIOMES[n >>> 16]
  const pair = PAIRS[(n >>> 11) & 31]
  const species = V1_SPECIES[(n >>> 4) & 127]
  if (!biome || !pair || !species || !pairFits(pair[0], pair[1], biome) || !livesIn(species, biome)) return null
  return { biome, mods: [pair[0], pair[1]], species: species.id, week: n & 15 }
}

/** Semanas que lleva hecho un código (0 = de esta). */
export function retoAge(r: Reto, week: number): number {
  return (((week - r.week) % RETO.weeks) + RETO.weeks) % RETO.weeks
}

/** Reto al azar entre las islas abiertas. */
export function randomReto(rng: Rng, week: number, open: (b: BiomeId) => boolean): Reto {
  const isles = V1_BIOMES.filter(open)
  const biome = isles[Math.floor(rng() * isles.length)] ?? 'fern_valley'
  const pairs = PAIRS.filter(([a, b]) => pairFits(a, b, biome))
  const mods = pairs[Math.floor(rng() * pairs.length)] ?? (['elites', 'rich'] as const)
  const pool = retoSpecies(biome)
  return { biome, mods, species: pool[Math.floor(rng() * pool.length)] ?? 'triceratops', week: week % RETO.weeks }
}

/** Marca de un amigo leída de un texto como `RETO-7KQM · L12 · 3:41`. */
export interface RetoText {
  code: string
  level: number
  time: number
}

/** Busca un reto (y, si la hay, la marca) dentro de cualquier texto pegado. */
export function readReto(text: string): RetoText | null {
  const up = text.toUpperCase()
  const m = /RETO[-\s]?([2-9A-HJ-NP-Z]{4})(?![0-9A-Z])/.exec(up) ?? /^\s*([2-9A-HJ-NP-Z]{4})\s*$/.exec(up)
  const code = m?.[1]
  if (!code || !decodeReto(code)) return null
  const rest = up.slice((m?.index ?? 0) + (m?.[0].length ?? 0))
  const lv = /L\s?(\d{1,4})/.exec(rest)
  const tm = /(\d{1,4}):([0-5]\d)/.exec(rest)
  return { code, level: lv ? Number(lv[1]) : 0, time: tm ? Number(tm[1]) * 60 + Number(tm[2]) : 0 }
}

/** Quién va por delante: primero el nivel, luego el tiempo. 1 = yo, −1 = el rival, 0 = empate o falta una marca. */
export function compareMarks(me: { level: number; best: number }, rival: { level: number; time: number }): -1 | 0 | 1 {
  if (rival.level === 0 || me.level === 0) return 0
  if (me.level !== rival.level) return me.level > rival.level ? 1 : -1
  if (me.best === 0 || rival.time === 0 || me.best === rival.time) return 0
  return me.best < rival.time ? 1 : -1
}

export interface RetoMark {
  code: string
  /** Mayor nivel superado y el mejor tiempo en ese nivel (s; 0 = sin marca). */
  level: number
  best: number
  /** Marca del amigo (0 = no la hay). */
  rivalLevel: number
  rivalTime: number
}

export interface RetoState {
  /** Reto en curso o null. */
  active: string | null
  week: number
  /** Premios cobrados esta semana y retos superados en total. */
  paid: number
  wins: number
  marks: RetoMark[]
}

export function newRetoState(): RetoState {
  return { active: null, week: 0, paid: 0, wins: 0, marks: [] }
}

export function markOf(s: RetoState, code: string): RetoMark | null {
  return s.marks.find((m) => m.code === code) ?? null
}

/** La marca de un código, creándola delante si hace falta (se guardan los más recientes). */
export function touchMark(s: RetoState, code: string): RetoMark {
  let m = markOf(s, code)
  if (m) return m
  m = { code, level: 0, best: 0, rivalLevel: 0, rivalTime: 0 }
  s.marks.unshift(m)
  if (s.marks.length > RETO.kept) {
    // El que está en marcha no se olvida nunca.
    let at = s.marks.length - 1
    while (at > 1 && s.marks[at]?.code === s.active) at--
    s.marks.splice(at, 1)
  }
  return m
}

/** Apunta un nivel superado: manda el nivel y, a igual nivel, el tiempo. Devuelve si mejora la marca. */
export function noteReto(m: RetoMark, level: number, time: number): boolean {
  const secs = Math.max(1, Math.round(time))
  if (level > m.level) {
    m.level = level
    m.best = secs
    return true
  }
  if (level === m.level && (m.best === 0 || secs < m.best)) {
    m.best = secs
    return true
  }
  return false
}

export function parseReto(v: unknown): RetoState {
  const s = newRetoState()
  const o = asRec(v)
  s.week = posInt(o['week'], 0, 0, 1e7)
  s.paid = posInt(o['paid'], 0, 0, RETO.rewardsPerWeek)
  s.wins = posInt(o['wins'], 0, 0, 1e9)
  const list = Array.isArray(o['marks']) ? (o['marks'] as readonly unknown[]) : []
  for (const raw of list) {
    if (s.marks.length >= RETO.kept) break
    const m = asRec(raw)
    const code = m['code']
    if (typeof code !== 'string' || !/^[2-9A-HJ-NP-Z]{4}$/.test(code) || !decodeReto(code) || markOf(s, code)) continue
    s.marks.push({ code, level: posInt(m['level'], 0, 0, 9999), best: posInt(m['best'], 0, 0, 1e7), rivalLevel: posInt(m['rivalLevel'], 0, 0, 9999), rivalTime: posInt(m['rivalTime'], 0, 0, 1e7) })
  }
  const act = o['active']
  if (typeof act === 'string' && markOf(s, act)) s.active = act
  return s
}

