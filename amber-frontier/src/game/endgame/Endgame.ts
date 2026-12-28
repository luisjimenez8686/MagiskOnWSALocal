import { ENDGAME } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'
import { ALL_SPECIES, isSpeciesId, livesIn, type Diet, type SpeciesId } from '../speciesCatalog'
import { mulberry } from '../world/AtlasSystem'
import { newTraverse, parseTraverse, type TraverseState } from '../world/Traverse'
import { BASE_BIOMES, type BaseBiomeId, type BiomeId } from '../world/biomes'
import { isWeeklyMod, WEEKLY_MODS, type WeeklyMod } from './WeeklyMods'

/**
 * (L3·25–32) Endgame del archipiélago: lógica pura (sin DOM), estado guardado en una sección
 * opcional `endgame` que sobrevive a la Nueva Reserva (salvo la Expedición Semanal, que es por semana).
 *
 *  - Calendario local con protección anti-retroceso: el día efectivo nunca baja aunque el reloj del
 *    sistema se atrase (`maxDay`), así no se repiten semanas ni migraciones para farmear.
 *  - Expedición Semanal (25): semilla por semana ISO (lunes), 2 modificadores fijos y 3 premios.
 *  - Árbol de Patentes (28; la cuarta rama, L4·79): 4 ramas × 5 rangos; el rango k cuesta k patentes.
 *  - Migración Diaria (29): una especie rara o legendaria cambia de isla cada día (semilla por fecha).
 *  - Récords de sector (30), Tienda de Medallas (31) y Archivo de Récords Históricos (32).
 */

// ---------------------------------------------------------------- calendario

const DAY_MS = 86_400_000

/** Día local (0 = 1970-01-01 en hora local). */
export function localDay(ms: number): number {
  const d = new Date(ms)
  return Math.floor((ms - d.getTimezoneOffset() * 60_000) / DAY_MS)
}

/** Semana ISO que empieza en lunes (el 1970-01-01 fue jueves: el lunes 05 abre la semana 1). */
export function weekOfDay(day: number): number {
  return Math.floor((day + 3) / 7)
}

/** Día de la semana (0 = lunes … 6 = domingo). */
export function weekdayOf(day: number): number {
  return (((day + 3) % 7) + 7) % 7
}

// ---------------------------------------------------------------- Expedición Semanal

export { isWeeklyMod, WEEKLY_MODS, type WeeklyMod }

export interface WeeklyPlan {
  week: number
  mods: readonly [WeeklyMod, WeeklyMod]
  /** Isla sorteada (si aún no está abierta, se juega en la última isla base abierta). */
  biome: BaseBiomeId
}

/** Modificadores que no pueden ir juntos (dietas opuestas). */
function clash(a: WeeklyMod, b: WeeklyMod): boolean {
  return (a === 'carnivores' && b === 'herbivores') || (a === 'herbivores' && b === 'carnivores')
}

/** ¿Algún modificador solo tiene sentido en una isla de superficie? */
function needsLand(mods: readonly WeeklyMod[]): boolean {
  return mods.includes('fog') || mods.includes('carnivores') || mods.includes('herbivores')
}

/** Plan determinista de una semana: la misma semana da siempre los mismos 2 modificadores e isla. */
export function weeklyPlan(week: number): WeeklyPlan {
  const r = mulberry((Math.imul(week, 2654435761) ^ 0x5eed) >>> 0)
  const a = WEEKLY_MODS[Math.floor(r() * WEEKLY_MODS.length)] ?? 'fog'
  let b: WeeklyMod = a
  for (let guard = 0; guard < 32 && (b === a || clash(a, b)); guard++) b = WEEKLY_MODS[Math.floor(r() * WEEKLY_MODS.length)] ?? 'rich'
  if (b === a || clash(a, b)) b = a === 'rich' ? 'elites' : 'rich'
  // La Laguna es submarina: sin niebla ni dietas de tierra, esos modificadores no harían nada allí.
  const isles = needsLand([a, b]) ? BASE_BIOMES.filter((x) => x !== 'coral_lagoon') : BASE_BIOMES
  const biome = isles[Math.floor(r() * isles.length)] ?? 'fern_valley'
  return { week, mods: [a, b], biome }
}

/** Isla donde se juega la semanal: la sorteada o, si está cerrada, la anterior abierta en el orden base. */
export function weeklyBiome(plan: WeeklyPlan, unlocked: (b: BiomeId) => boolean): BaseBiomeId {
  const start = BASE_BIOMES.indexOf(plan.biome)
  const land = needsLand(plan.mods)
  for (let k = 0; k < BASE_BIOMES.length; k++) {
    const b = BASE_BIOMES[(start - k + BASE_BIOMES.length) % BASE_BIOMES.length]
    if (b === undefined || (land && b === 'coral_lagoon')) continue
    if (unlocked(b)) return b
  }
  return 'fern_valley'
}

/** Efecto en combate de un par de modificadores (multiplicadores y dieta única). */
export interface WeeklyEffect {
  diet: Diet | null
  eliteMult: number
  enemyHpMult: number
  enemyAtkMult: number
  lootMult: number
  ancestral: boolean
  fog: boolean
}

export function weeklyEffect(mods: readonly WeeklyMod[], out: WeeklyEffect): WeeklyEffect {
  out.diet = null
  out.eliteMult = 1
  out.enemyHpMult = 1
  out.enemyAtkMult = 1
  out.lootMult = 1
  out.ancestral = false
  out.fog = false
  for (const m of mods) {
    switch (m) {
      case 'fog': out.fog = true; out.enemyHpMult *= 1.1; break
      case 'carnivores': out.diet = 'carnivore'; break
      case 'herbivores': out.diet = 'herbivore'; break
      case 'elites': out.eliteMult *= 2.5; out.lootMult *= 1.15; break
      case 'ancestral': out.ancestral = true; break
      case 'glass': out.enemyAtkMult *= 1.5; out.lootMult *= 1.25; break
      case 'titans': out.enemyHpMult *= 1.5; out.lootMult *= 1.2; break
      case 'rich': out.lootMult *= 1.5; out.enemyHpMult *= 1.2; break
    }
  }
  return out
}

export interface WeeklyState {
  week: number
  active: boolean
  /** Jefes Apex vencidos en la semanal esta semana (0..3; cada uno da un premio). */
  clears: number
  /** Semanas completadas con los 3 premios (permanente). */
  fullWeeks: number
}

export interface WeeklyReward {
  medals: number
  fossils: number
  amber: number
}

export function weeklyReward(tier: number): WeeklyReward {
  const i = Math.max(0, Math.min(ENDGAME.weeklyTiers - 1, tier - 1))
  return { medals: ENDGAME.weeklyMedals[i] ?? 0, fossils: ENDGAME.weeklyFossils[i] ?? 0, amber: ENDGAME.weeklyAmber[i] ?? 0 }
}

// ---------------------------------------------------------------- Migración diaria

export interface Migration {
  day: number
  species: SpeciesId
  from: BaseBiomeId
  to: BaseBiomeId
}

/** Especies que pueden migrar: raras o legendarias de tierra o aire (las acuáticas no salen del agua). */
const MIGRANTS: readonly SpeciesId[] = ALL_SPECIES.filter((s) => (s.rarity === 'rare' || s.rarity === 'legendary') && s.diet !== 'swimmer').map((s) => s.id)

/** Migración del día (determinista por fecha local): especie y la isla a la que llega (nunca la Laguna). */
export function migrationFor(day: number): Migration {
  const r = mulberry((Math.imul(day, 2246822519) ^ 0x9e3779b9) >>> 0)
  const species = MIGRANTS[Math.floor(r() * MIGRANTS.length)] ?? 'trex'
  const def = ALL_SPECIES.find((s) => s.id === species)
  const native = def?.biome
  const from: BaseBiomeId = (BASE_BIOMES as readonly BiomeId[]).includes(native ?? 'fern_valley') ? (native as BaseBiomeId) : 'fern_valley'
  // A una isla donde no vive (así su ADN se consigue de verdad fuera de su bioma).
  const land = BASE_BIOMES.filter((b) => b !== from && b !== 'coral_lagoon' && (def === undefined || !livesIn(def, b)))
  const to = land[Math.floor(r() * land.length)] ?? 'fern_valley'
  return { day, species, from, to }
}

// ---------------------------------------------------------------- Árbol de Patentes

/** (L4·79) La cuarta rama, Santuario y Visitantes, reparte sus bonos en `sanctuary/Boons.ts`. */
export const PATENT_BRANCHES = ['eco', 'geno', 'exp', 'visit'] as const
export type PatentBranch = (typeof PATENT_BRANCHES)[number]

export interface PatentTree {
  eco: number
  geno: number
  exp: number
  visit: number
  /** Reasignación gratuita pendiente (se concede al fundar una Nueva Reserva). */
  freeRespec: boolean
}

/** Patentes gastadas en una rama de rango `rank` (1 + 2 + … + rank). */
export function rankCost(rank: number): number {
  return (rank * (rank + 1)) / 2
}

export function patentsSpent(t: PatentTree): number {
  let n = 0
  for (const b of PATENT_BRANCHES) n += rankCost(t[b])
  return n
}

/** Bonos permanentes del árbol (multiplicadores aditivos sobre 1). */
export interface TreeBonus {
  funds: number
  breed: number
  dna: number
  morph: number
  damage: number
  xp: number
}

export function treeBonus(t: PatentTree, out: TreeBonus): TreeBonus {
  out.funds = ENDGAME.ecoFunds * t.eco
  out.breed = ENDGAME.ecoBreed * t.eco
  out.dna = ENDGAME.genoDna * t.geno
  out.morph = ENDGAME.genoMorph * t.geno
  out.damage = ENDGAME.expDamage * t.exp
  out.xp = ENDGAME.expXp * t.exp
  return out
}

// ---------------------------------------------------------------- Récords de sector

export interface SectorRecord {
  code: number
  /** Nivel máximo alcanzado en el bioma con el sector activo. */
  level: number
  /** Mejor tiempo (s) en vencer al Jefe Apex con el sector activo (0 = sin marca). */
  best: number
}

export function recordOf(list: readonly SectorRecord[], code: number): SectorRecord | null {
  for (const r of list) if (r.code === code) return r
  return null
}

/** Inserta o mejora el récord (los más recientes primero; tope ENDGAME.sectorRecords). */
export function noteRecord(list: SectorRecord[], code: number, level: number, time: number): boolean {
  let r = recordOf(list, code)
  let improved = false
  if (!r) {
    r = { code, level: 0, best: 0 }
    list.unshift(r)
    if (list.length > ENDGAME.sectorRecords) list.length = ENDGAME.sectorRecords
  }
  if (level > r.level) {
    r.level = level
    improved = true
  }
  if (time > 0 && (r.best === 0 || time < r.best)) {
    r.best = Math.round(time)
    improved = true
  }
  return improved
}

/** m:ss de un tiempo en segundos. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// ---------------------------------------------------------------- Tienda de Medallas

export const SHOP_ITEMS = ['palette0', 'palette1', 'palette2', 'palette3', 'statue', 'arch', 'lanterns', 'bait', 'catalyst'] as const
export type ShopItem = (typeof SHOP_ITEMS)[number]
export const DECOR_IDS = ['statue', 'arch', 'lanterns'] as const
export type DecorId = (typeof DECOR_IDS)[number]

export function shopPrice(item: ShopItem): number {
  switch (item) {
    case 'statue': return ENDGAME.shopStatue
    case 'arch': return ENDGAME.shopArch
    case 'lanterns': return ENDGAME.shopLanterns
    case 'bait': return ENDGAME.shopBait
    case 'catalyst': return ENDGAME.shopCatalyst
    default: return ENDGAME.shopPalette
  }
}

export interface ShopState {
  /** Paletas exclusivas compradas (bits 0..3 → paletas 8..11 del Guardarropa). */
  palettes: number
  /** Decoraciones del Parque compradas (bits en el orden de DECOR_IDS). */
  decor: number
  /** Catalizadores de Morfo de la tienda (se gastan antes que el Ámbar Puro). */
  catalysts: number
}

export function hasDecor(s: ShopState, id: DecorId): boolean {
  return (s.decor & (1 << DECOR_IDS.indexOf(id))) !== 0
}

/** ¿Está comprado (para artículos de una sola vez)? Los consumibles nunca cuentan como comprados. */
export function owned(s: ShopState, item: ShopItem): boolean {
  switch (item) {
    case 'palette0': return (s.palettes & 1) !== 0
    case 'palette1': return (s.palettes & 2) !== 0
    case 'palette2': return (s.palettes & 4) !== 0
    case 'palette3': return (s.palettes & 8) !== 0
    case 'statue': case 'arch': case 'lanterns': return hasDecor(s, item)
    default: return false
  }
}

// ---------------------------------------------------------------- Archivo de Récords Históricos

export interface ArchiveState {
  maxCrit: number
  deepest: number
  focusSeconds: number
  bestStreak: number
  skeletons: number
  kills: number
  ancestralKills: number
  photos: number
  /** (L4·73) Subvenciones completadas, un bit por proyecto (sale de su sección: no se guarda aquí). */
  grants: number
  /** (L5·93) Obsequio de Pionero de la Demo (`PIONEER`). */
  pioneer: number
}

// ---------------------------------------------------------------- estado y guardado

export interface ResearchCounters {
  /** Fotos de un Alfa (Élite o Jefe Apex) bajo la lluvia. */
  alphaRain: number
  abyssKills: number
  migrantKills: number
}

export interface EndgameState {
  /** Mayor día local visto (anti-retroceso del reloj). */
  maxDay: number
  weekly: WeeklyState
  /** Encargos de la Dra. Mar Arce: hito actual (0..15) y la Crónica vista alguna vez. */
  research: { step: number; unlocked: boolean }
  counters: ResearchCounters
  tree: PatentTree
  records: SectorRecord[]
  shop: ShopState
  archive: ArchiveState
  /** (L4·30) Travesía del Archipiélago (opcional en guardados anteriores). */
  traverse: TraverseState
}

export function newEndgame(): EndgameState {
  return {
    maxDay: 0,
    weekly: { week: 0, active: false, clears: 0, fullWeeks: 0 },
    research: { step: 0, unlocked: false },
    counters: { alphaRain: 0, abyssKills: 0, migrantKills: 0 },
    tree: { eco: 0, geno: 0, exp: 0, visit: 0, freeRespec: false },
    records: [],
    shop: { palettes: 0, decor: 0, catalysts: 0 },
    archive: { maxCrit: 0, deepest: 0, focusSeconds: 0, bestStreak: 0, skeletons: 0, kills: 0, ancestralKills: 0, photos: 0, grants: 0, pioneer: 0 },
    traverse: newTraverse(),
  }
}

/** Día efectivo con protección anti-retroceso (actualiza `maxDay`). */
export function effectiveDay(s: EndgameState, nowMs: number): number {
  const d = localDay(nowMs)
  // Más de 60 días por delante: fue un reloj mal puesto, se vuelve al día real para no congelar el calendario.
  if (d > s.maxDay || s.maxDay - d > 60) s.maxDay = d
  return s.maxDay
}

const BIG = 1e12

/** Lee la sección `endgame` (opcional): nunca lanza; todo lo ausente o inválido toma su valor por defecto. */
export function parseEndgame(v: unknown): EndgameState {
  const base = newEndgame()
  const o = asRec(v)
  base.maxDay = posInt(o['maxDay'], 0, 0, 10_000_000)
  const w = asRec(o['weekly'])
  base.weekly.week = posInt(w['week'], 0, 0, 10_000_000)
  base.weekly.active = w['active'] === true
  base.weekly.clears = posInt(w['clears'], 0, 0, ENDGAME.weeklyTiers)
  base.weekly.fullWeeks = posInt(w['fullWeeks'], 0, 0, 1e6)
  const r = asRec(o['research'])
  base.research.step = posInt(r['step'], 0, 0, 15)
  base.research.unlocked = r['unlocked'] === true
  const c = asRec(o['counters'])
  base.counters.alphaRain = posInt(c['alphaRain'], 0, 0, 1e9)
  base.counters.abyssKills = posInt(c['abyssKills'], 0, 0, 1e9)
  base.counters.migrantKills = posInt(c['migrantKills'], 0, 0, 1e9)
  const t = asRec(o['tree'])
  for (const b of PATENT_BRANCHES) base.tree[b] = posInt(t[b], 0, 0, ENDGAME.treeRanks)
  base.tree.freeRespec = t['freeRespec'] === true
  const recs = Array.isArray(o['records']) ? (o['records'] as unknown[]) : []
  for (const item of recs) {
    if (base.records.length >= ENDGAME.sectorRecords) break
    const rr = asRec(item)
    const code = posInt(rr['code'], -1, -1, 9999)
    if (code < 0 || recordOf(base.records, code)) continue
    base.records.push({ code, level: posInt(rr['level'], 0, 0, 9999), best: posInt(rr['best'], 0, 0, 1e7) })
  }
  const sh = asRec(o['shop'])
  base.shop.palettes = posInt(sh['palettes'], 0, 0, (1 << ENDGAME.exclusivePalettes) - 1)
  base.shop.decor = posInt(sh['decor'], 0, 0, (1 << DECOR_IDS.length) - 1)
  base.shop.catalysts = posInt(sh['catalysts'], 0, 0, 999)
  const a = asRec(o['archive'])
  base.archive.maxCrit = posInt(a['maxCrit'], 0, 0, BIG)
  base.archive.deepest = posInt(a['deepest'], 0, 0, 9999)
  base.archive.focusSeconds = posInt(a['focusSeconds'], 0, 0, BIG)
  base.archive.bestStreak = posInt(a['bestStreak'], 0, 0, 1e6)
  base.archive.skeletons = posInt(a['skeletons'], 0, 0, 1e6)
  base.archive.kills = posInt(a['kills'], 0, 0, BIG)
  base.archive.ancestralKills = posInt(a['ancestralKills'], 0, 0, BIG)
  base.archive.photos = posInt(a['photos'], 0, 0, BIG)
  base.archive.pioneer = posInt(a['pioneer'], 0, 0, 2)
  base.traverse = parseTraverse(o['traverse'])
  return base
}

export { isSpeciesId }
