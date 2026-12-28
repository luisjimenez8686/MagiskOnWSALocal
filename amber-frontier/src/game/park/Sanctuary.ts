import { SANCTUARY, SEASON_BY_MONTH } from '../config'
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../speciesCatalog'
import { randRange, type Rng } from '../types'
import type { WeatherKind } from '../world/biomes'
import { ParkSystem, preferredHabitat, VISITOR_PROFILES, type VisitorProfile } from '../ParkSystem'

/** Estación real del año (hemisferio norte). */
export type Season = (typeof SEASON_BY_MONTH)[number]

/** (L3·23) Festival de cada estación: se activa solo, sin coste. */
export const FESTIVAL_IDS = ['bloom', 'nightSafari', 'migration', 'aurora'] as const
export type FestivalId = (typeof FESTIVAL_IDS)[number]
export const FESTIVAL_OF_SEASON: Readonly<Record<Season, FestivalId>> = {
  spring: 'bloom', summer: 'nightSafari', autumn: 'migration', winter: 'aurora',
}
/** Colores de los banderines de cada festival (claro, oscuro, acento). */
export const FESTIVAL_COLORS: Readonly<Record<FestivalId, readonly [string, string, string]>> = {
  bloom: ['#f9a8d4', '#be185d', '#fef08a'],
  nightSafari: ['#818cf8', '#312e81', '#fde68a'],
  migration: ['#fbbf24', '#9a3412', '#fef3c7'],
  aurora: ['#5eead4', '#0f766e', '#e0f2fe'],
}

/** (L3·20, 22) Mejoras de 5 y 3 niveles. */
export type StallId = 'cafe' | 'shop'
export type WorkshopId = 'speed' | 'harvest' | 'dna'
export const WORKSHOP_IDS: readonly WorkshopId[] = ['speed', 'harvest', 'dna']

export interface UpgradeCost {
  funds: number
  wood: number
  stone: number
}

/** Coste del siguiente nivel de un puesto (o null si está al máximo). */
export function stallCost(level: number): UpgradeCost | null {
  if (level >= SANCTUARY.stallMax) return null
  return {
    funds: Math.round(SANCTUARY.stallFundsBase * Math.pow(SANCTUARY.stallFundsGrowth, level)),
    wood: SANCTUARY.stallWood * (level + 1),
    stone: SANCTUARY.stallStone * (level + 1),
  }
}

/** Coste del siguiente nivel del Taller del Safari (o null si está al máximo). */
export function workshopCost(level: number): UpgradeCost | null {
  if (level >= SANCTUARY.workshopMax) return null
  return {
    funds: Math.round(SANCTUARY.workshopFundsBase * Math.pow(SANCTUARY.workshopFundsGrowth, level)),
    wood: SANCTUARY.workshopWood * (level + 1),
    stone: SANCTUARY.workshopStone * (level + 1),
  }
}

/** (L3·18) Penalización de bienestar por clima, reducida por la Cúpula. */
export function weatherWelfarePenalty(kind: WeatherKind, dome: boolean): number {
  return SANCTUARY.weatherWelfare[kind] * (dome ? SANCTUARY.domeFactor : 1)
}

/** ¿Clima que pide refugio (luces cálidas de la Cúpula)? */
export function isHarshWeather(kind: WeatherKind): boolean {
  return SANCTUARY.weatherWelfare[kind] > 0
}

/**
 * (L3·19) Monorraíl del horizonte: un tren cruza de izquierda a derecha y descansa fuera de la vista.
 * Cada 8–12 min ofrece un Tour VIP durante 60 s: el tren va despacio, sin pausas, y un clic cobra la propina.
 * Estado puro (posición en px de pantalla); nada se asigna por frame.
 */
export class Monorail {
  /** x del morro del tren (px de pantalla); el tren mide TRAIN_W. */
  x = -80
  /** Segundos de descanso fuera de la vista antes de la siguiente pasada. */
  private gap = 6
  tourReady = false
  /** Segundos que le quedan al Tour abierto. */
  tourLeft = 0
  /** Segundos hasta el próximo Tour. */
  tourTimer: number = SANCTUARY.tourMin

  static readonly TRAIN_W = 74
  static readonly TRAIN_H = 14
  /** y del techo del tren en la franja de 140 px (sobre el raíl del horizonte). */
  static readonly TRAIN_Y = 35

  constructor(private readonly rng: Rng) {}

  get visible(): boolean {
    return this.gap <= 0
  }

  /** Avanza; devuelve 'ready' al abrirse un Tour y 'missed' si se cierra sin cobrarse. */
  update(dt: number, width: number, active: boolean): 'ready' | 'missed' | null {
    if (!active) {
      this.tourReady = false
      this.gap = Math.max(this.gap, 1)
      return null
    }
    let ev: 'ready' | 'missed' | null = null
    if (this.tourReady) {
      this.tourLeft -= dt
      if (this.tourLeft <= 0) {
        this.tourReady = false
        ev = 'missed'
      }
    } else {
      this.tourTimer -= dt
      if (this.tourTimer <= 0) {
        this.tourTimer = randRange(this.rng, SANCTUARY.tourMin, SANCTUARY.tourMax)
        this.tourReady = true
        this.tourLeft = SANCTUARY.tourWindow
        ev = 'ready'
      }
    }
    if (this.gap > 0) {
      this.gap -= dt
      // Con un Tour abierto el tren sale enseguida.
      if (this.tourReady) this.gap = Math.min(this.gap, 0.5)
      if (this.gap <= 0) this.x = -Monorail.TRAIN_W - 4
      return ev
    }
    this.x += SANCTUARY.trainSpeed * (this.tourReady ? 0.45 : 1) * dt
    if (this.x > width + 4) {
      this.x = -Monorail.TRAIN_W - 4
      this.gap = this.tourReady ? 0.5 : randRange(this.rng, SANCTUARY.trainGapMin, SANCTUARY.trainGapMax)
    }
    return ev
  }

  /** ¿(x, y) toca el tren con el Tour abierto? */
  hit(x: number, y: number): boolean {
    if (!this.tourReady || !this.visible) return false
    return x >= this.x - 6 && x <= this.x + Monorail.TRAIN_W + 6 && y >= Monorail.TRAIN_Y - 16 && y <= Monorail.TRAIN_Y + Monorail.TRAIN_H + 6
  }

  /** Cobra el Tour abierto. */
  claim(): boolean {
    if (!this.tourReady) return false
    this.tourReady = false
    this.tourLeft = 0
    return true
  }
}

/** (L3·24) Tipos de comentario de los visitantes (avisos primero). */
export const COMMENT_KINDS = [
  'fenceLow', 'supplies', 'welfare', 'habitat', 'weather', 'leap', 'babies', 'alpha', 'museum', 'festival', 'stalls', 'happy',
  'survey', 'surveyHappy', 'district', 'nursery', 'inspection', 'meal', 'exhibit', 'openDoors',
] as const
export type CommentKind = (typeof COMMENT_KINDS)[number]
const WARNINGS: ReadonlySet<CommentKind> = new Set<CommentKind>(['fenceLow', 'supplies', 'welfare', 'habitat', 'weather'])

export interface VisitorComment {
  kind: CommentKind
  species: SpeciesId | null
  profile: VisitorProfile
  warn: boolean
}

/** Lo que el feed necesita saber además del parque. */
export interface CommentContext {
  museum: number
  festival: FestivalId | null
  harsh: boolean
  dome: boolean
  stalls: number
  /** (L4·65) Hay inspectores en el parque. */
  inspection: boolean
}

/**
 * (L3·24) Registro de comentarios: cada 40–70 s un visitante deja una observación útil sobre el santuario.
 * Los avisos tienen prioridad; nunca se repite el último comentario. Se guardan los 5 últimos (más nuevo primero).
 */
export class CommentFeed {
  readonly list: VisitorComment[] = []
  private timer = 12
  private readonly kinds: CommentKind[] = []
  private readonly subjects: (SpeciesId | null)[] = []

  constructor(private readonly rng: Rng) {}

  /** Avanza; devuelve true si llegó un comentario nuevo. */
  update(dt: number, park: ParkSystem, ctx: CommentContext): boolean {
    if (park.speciesCount === 0) return false
    this.timer -= dt
    if (this.timer > 0) return false
    this.timer = randRange(this.rng, SANCTUARY.commentMin, SANCTUARY.commentMax)
    return this.generate(park, ctx)
  }

  /** Primer candidato (rotando desde `start` dentro de los `n` primeros) que no esté ya en el feed; -1 si no hay. */
  private freshFrom(start: number, n: number): number {
    for (let k = 0; k < n; k++) {
      const i = (start + k) % n
      let dup = false
      for (const c of this.list) if (c.kind === this.kinds[i] && c.species === (this.subjects[i] ?? null)) dup = true
      if (!dup) return i
    }
    return -1
  }

  /** Genera un comentario ya (también lo usa la prueba de UI). */
  generate(park: ParkSystem, ctx: CommentContext): boolean {
    this.kinds.length = 0
    this.subjects.length = 0
    const add = (k: CommentKind, s: SpeciesId | null): void => {
      this.kinds.push(k)
      this.subjects.push(s)
    }
    for (const id of SPECIES_IDS) {
      const e = park.state.enclosures[id]
      if (!e) continue
      if (e.fence < SPECIES[id].fenceReq) add('fenceLow', id)
      if (park.shortOf(id)) add('supplies', id)
      if (e.welfare < 45) add('welfare', id)
      if (e.habitat !== preferredHabitat(id)) add('habitat', id)
    }
    if (ctx.harsh && !ctx.dome) add('weather', null)
    const warnings = this.kinds.length
    // (L4·66) La familia de la semana: la piden (con el nombre de alguien de esa familia) o la celebran si está.
    let asked = false
    for (const id of park.exhibited()) {
      if (park.inDemand(id)) {
        asked = true
        add('surveyHappy', id)
      }
      if (park.isDistrictHead(id)) add('district', id)
    }
    if (park.survey && !asked) add('survey', null)
    if (park.nurseryBusy) add('nursery', null)
    if (ctx.inspection) add('inspection', null)
    if (park.meals.plot?.id) add('meal', park.meals.plot.id)
    if (park.isOpenDay) add('openDoors', null)
    if (park.exhibit) add('exhibit', null)
    for (const id of park.exhibited()) {
      const e = park.state.enclosures[id]
      if (!e) continue
      if (SPECIES[id].diet === 'swimmer') add('leap', id)
      if (e.babies > 0 || e.egg >= 0) add('babies', id)
      if (park.hasAlpha(id)) add('alpha', id)
      if (e.welfare >= 80 && e.habitat === preferredHabitat(id)) add('happy', id)
    }
    if (ctx.museum > 0) add('museum', null)
    if (ctx.festival) add('festival', null)
    if (ctx.stalls > 0) add('stalls', null)
    if (this.kinds.length === 0) return false
    // Avisos con prioridad (70 %) si los hay; si no, cualquier observación.
    const pool = warnings > 0 && this.rng() < 0.7 ? warnings : this.kinds.length
    // Primero una observación que no esté ya en el feed (del grupo elegido y, si no, de todas).
    const start = Math.floor(this.rng() * pool)
    let i = this.freshFrom(start, pool)
    if (i < 0) i = this.freshFrom(Math.floor(this.rng() * this.kinds.length), this.kinds.length)
    if (i < 0) i = start
    const kind = this.kinds[i] ?? 'happy'
    const profile = VISITOR_PROFILES[Math.floor(this.rng() * VISITOR_PROFILES.length)] ?? 'family'
    const c: VisitorComment = this.list.length >= SANCTUARY.commentKeep ? (this.list.pop() as VisitorComment) : { kind, species: null, profile, warn: false }
    c.kind = kind
    c.species = this.subjects[i] ?? null
    c.profile = profile
    c.warn = WARNINGS.has(kind)
    this.list.unshift(c)
    return true
  }
}

/** ¿Alguna especie de la isla tiene un Alfa, un morfo o un individuo raro? (L3·21) */
export function panoramaSubject(park: ParkSystem, species: readonly SpeciesId[]): SpeciesId | null {
  for (const id of species) {
    const e = park.state.enclosures[id]
    if (!e) continue
    if (park.hasAlpha(id) || ParkSystem.morphCount(e) > 0 || e.rare > 0) return id
  }
  return null
}
