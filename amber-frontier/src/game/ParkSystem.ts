import { newParkCombatBonuses, type ParkCombatBonuses } from './combat/Combat'
import { AMPHIBIAN, BREEDING, ENRICH, ETHOLOGY, GENOME, GROWTH, HABITAT, INCIDENTS, LAB, MORPHS, NICKNAME_MAX, PARK, SHOWCASE, PARK_COMBAT, REPUTATION, SANCTUARY, SOCIAL, SUPPLIES, VISITORS } from './config'
import { SPECIAL_MORPHS, type GenomeSystem, type MorphId } from './sanctuary/Genome'
import { asRec, posInt } from './ExpeditionSystem'
import { AMPHIBIOUS, HORN_PLAYERS, isPeacefulHerbivore, isRivalCarnivore, isSocial, isSpeciesId, NOCTURNAL, PACK_HUNTERS, perSpecies, PLAN_OF, RARITIES, SPECIES, SPECIES_IDS, TREETOP_BROWSERS, type SpeciesId } from './speciesCatalog'
import { randRange, type Rng } from './types'

/**
 * Santuario: un recinto por especie con Bienestar (0–100 %), Nivel de Cerca (1–5) y Atractivo.
 * Los visitantes generan Fondos/min. Los incidentes de contención son opcionales: un carnívoro con
 * bienestar bajo prueba la cerca, se avisa en la franja y se calma con un clic (o lo hace solo el
 * Veterinario en modo idle). Nunca se destruye progreso ni muere ningún dinosaurio.
 */
export interface EnclosureState {
  welfare: number
  fence: number
  /** Individuos y cuántos de ellos son variante de color rara. */
  count: number
  rare: number
  /** (10) Cría natural: segundos acumulados de bienestar alto, huevo (s restantes, −1 sin huevo), crías y su edad (s). */
  bond: number
  egg: number
  babies: number
  babyAge: number
  /** (16) Individuos con morfo especial: [albino, melanístico, ámbar dorado, emplumado]. */
  morphs: number[]
  /** (F3·29) Hábitat elegido para el recinto; el preferido de la especie da +15 de bienestar. */
  habitat: HabitatId
  /** (L2·36) Enriquecimiento instalado (comedero, alimentador, percha térmica o tronco rascador). */
  enrich: boolean
  /** (L3·14) Generación más alta nacida en el Parque (1 = fundadores; G2, G3... por cría natural). */
  gen: number
}

/** (F3·29) Hábitats personalizables por recinto. */
export type HabitatId = 'forest' | 'plains' | 'swamp' | 'rocky' | 'snow' | 'water'
export const HABITAT_IDS: readonly HabitatId[] = ['forest', 'plains', 'swamp', 'rocky', 'snow', 'water']
const HABITAT_OF_BIOME = {
  fern_valley: 'forest', amber_canyon: 'plains', tar_marsh: 'swamp',
  frost_plateau: 'snow', ash_peaks: 'rocky', coral_lagoon: 'water', geothermal_rift: 'rocky',
  ochre_dunes: 'plains', primordial_canopy: 'forest', magnolia_vale: 'forest', permian_basin: 'rocky', mirror_salt: 'plains',
} as const satisfies Record<string, HabitatId>

/** Hábitat preferido: acuáticos en agua, voladores en roquedal y el resto según su bioma de origen. */
export function preferredHabitat(id: SpeciesId): HabitatId {
  const def = SPECIES[id]
  if (def.diet === 'swimmer') return 'water'
  if (def.diet === 'flyer') return 'rocky'
  // (L4·38) Los semiacuáticos quieren orilla y agua: marisma, sea cual sea su bioma.
  if (AMPHIBIOUS.has(id)) return 'swamp'
  return HABITAT_OF_BIOME[def.biome]
}

function isHabitat(v: unknown): v is HabitatId {
  return typeof v === 'string' && (HABITAT_IDS as readonly string[]).includes(v)
}

/** (6) Suministros del santuario. */
export type SupplyId = 'forage' | 'protein' | 'power'
export const SUPPLY_IDS: readonly SupplyId[] = ['forage', 'protein', 'power']

export interface ParkState {
  level: number
  enclosures: Partial<Record<SpeciesId, EnclosureState>>
  fundsEarned: number
  incidentsResolved: number
  supplies: Record<SupplyId, number>
  autoRestock: boolean
  /** (7) Buena voluntad: sube al resolver incidentes (factor Seguridad de la reputación). */
  goodwill: number
  /** Subvenciones ya cobradas (una por estrella alcanzada). */
  grantsClaimed: number
  tips: number
  naturalHatched: number
  /** (L2·16) Apodos por especie y un único Favorito (insignia dorada en la tira y en la tarjeta). */
  nicknames: Partial<Record<SpeciesId, string>>
  favorite: SpeciesId | null
  /** (L2·29) Recintos fijados en exhibición (prioridad sobre el orden automático). */
  pinned: SpeciesId[]
  /** (L3·17) Parada del Museo de Esqueletos en el Safari (opcional). */
  museumStop: boolean
  /** (L3·18) Cúpula de Refugio Climático comprada. */
  dome: boolean
  /** (L3·20) Niveles de la Cafetería de Campo y de la Tienda de Fósiles (0–5). */
  cafe: number
  shop: number
  /** (L3·22) Taller del Safari: velocidad, cosecha y doble muestra (0–3). */
  workshop: { speed: number; harvest: number; dna: number }
  /** (L3·19) Tours VIP cobrados y (L3·23) último festival anunciado. */
  tours: number
  festivalSeen: string
}

export type WalkerPose = 'walk' | 'idle' | 'eat' | 'roar'
/** (15) Etapas de crecimiento. */
export type GrowthStage = 'hatchling' | 'juvenile' | 'adult' | 'alpha'
/** (14, 20) Conducta visible encima de la pose: dormir, beber, sacudirse, exhibirse y escenas. */
export type WalkerAct = 'none' | 'sleep' | 'drink' | 'shake' | 'display' | 'stretch' | 'play' | 'perch' | 'pack' | 'leap' | 'dive'
/** (19) Burbujas de estado 12×12. */
export type BubbleId = 'none' | 'drop' | 'heart' | 'note' | 'bolt' | 'zzz'

/** Dinosaurio paseando por el parque (estado de presentación, reciclado sin asignar por frame). */
export interface ParkWalker {
  species: SpeciesId
  rare: boolean
  /** Cría natural (se dibuja más pequeña y juega en vez de rugir). */
  baby: boolean
  stage: GrowthStage
  morph: MorphId
  /** (17) Dimorfismo sutil y (variación) patrón 0/1. */
  female: boolean
  /** (L2·12) patternSeed 0–3: variación sutil por individuo (caché LRU de variantes). */
  patternSeed: number
  /** (L2·16) Es el Favorito (el primero de su recinto lleva la insignia dorada). */
  fav: boolean
  act: WalkerAct
  bubble: BubbleId
  bubbleT: number
  x: number
  dir: 1 | -1
  pose: WalkerPose
  timer: number
  /** Zona del recinto (px) donde pasea. */
  minX: number
  maxX: number
  /** (L4·38) x donde empieza la poza del recinto mixto (−1 si no es semiacuático). */
  shoreX: number
  /** Fase propia para el vuelo sinusoidal y el ciclo de pasos. */
  phase: number
}

/** (4) Tipos de incidente: ninguno castiga ni hiere; todos se resuelven con un clic o solos. */
export type IncidentKind = 'breach' | 'generator' | 'vet' | 'storm' | 'filter' | 'mesh'

export interface Incident {
  kind: IncidentKind
  species: SpeciesId
  /** Segundos activos (el Veterinario lo calma solo a los `incidentAutoSeconds`). */
  time: number
  x: number
}

/** (8) Perfiles de visitante. */
export type VisitorProfile = 'family' | 'photographer' | 'scientist' | 'vip'
export const VISITOR_PROFILES: readonly VisitorProfile[] = ['family', 'photographer', 'scientist', 'vip']

/** Visitante con perfil (estado de presentación reciclado; sus propinas sí son de juego). */
export interface Visitor {
  active: boolean
  profile: VisitorProfile
  x: number
  dir: 1 | -1
  /** Segundos que le quedan a la reacción visible (icono sobre la cabeza). */
  react: number
  cooldown: number
  phase: number
}

export type ParkOutcome =
  | { type: 'incident'; kind: IncidentKind; species: SpeciesId }
  | { type: 'incidentResolved'; kind: IncidentKind; species: SpeciesId; manual: boolean; funds: number }
  | { type: 'naturalEgg'; species: SpeciesId }
  | { type: 'naturalHatch'; species: SpeciesId }
  | { type: 'tip'; profile: VisitorProfile; amount: number; x: number }

/** Contexto de un paso del parque (lo rellena GameWorld sin asignar). */
export interface ParkStep {
  vetPower: number
  /** (F5·38) Poder del Guardabosques (acelera la resolución automática de incidentes). */
  rangerPower: number
  fundsMult: number
  raining: boolean
  stars: number
  night: boolean
}

export function newParkState(): ParkState {
  return {
    level: 1, enclosures: {}, fundsEarned: 0, incidentsResolved: 0,
    supplies: { forage: SUPPLIES.cap * 0.6, protein: SUPPLIES.cap * 0.6, power: SUPPLIES.cap * 0.6 },
    autoRestock: true, goodwill: 0, grantsClaimed: 0, tips: 0, naturalHatched: 0, nicknames: {}, favorite: null, pinned: [],
    museumStop: true, dome: false, cafe: 0, shop: 0, workshop: { speed: 0, harvest: 0, dna: 0 }, tours: 0, festivalSeen: '',
  }
}

function newEnclosure(rare: boolean, habitat: HabitatId): EnclosureState {
  return { welfare: 70, fence: 1, count: 1, rare: rare ? 1 : 0, bond: 0, egg: -1, babies: 0, babyAge: 0, morphs: [0, 0, 0, 0], habitat, enrich: false, gen: 1 }
}

export function fenceUpgradeCost(fence: number): number {
  return Math.round(PARK.fenceCostBase * Math.pow(PARK.fenceCostGrowth, fence - 1))
}

export function parkLevelCost(level: number): number | null {
  if (level >= PARK.maxParkLevel) return null
  return PARK.parkLevelCost[level] ?? null
}

/** Ancho reservado a la izquierda para el Laboratorio de Incubación. */
export const LAB_WIDTH = 150
/** Como mucho se dibujan estos paseantes por recinto (el resto cuenta igual para los fondos). */
const MAX_WALKERS_PER_ENCLOSURE = 3

/** Borde izquierdo (px) de la zona `index` de `count` recintos en una franja de `width` px. */
export function zoneLeft(index: number, count: number, width: number): number {
  const usable = Math.max(200, width - LAB_WIDTH - 20)
  return LAB_WIDTH + (index * usable) / Math.max(1, count)
}

/** (L4·38) x donde empieza la poza de un recinto mixto que ocupa de `left` a `right`. */
export function poolLeft(left: number, right: number): number {
  return left + (right - left) * AMPHIBIAN.shore
}

/** Ancho mínimo de un recinto en exhibición; decide cuántos caben a la vista (2–10). */
const EXHIBIT_MIN_WIDTH = 120

/** Recintos que caben a la vista en una franja de `width` px. */
export function exhibitSlots(width: number): number {
  const usable = Math.max(200, width - LAB_WIDTH - 20)
  return Math.max(2, Math.min(10, Math.floor(usable / EXHIBIT_MIN_WIDTH)))
}

export class ParkSystem {
  /** (F4·36) Conservación Pura: bienestar extra en todos los recintos. */
  welfareBonus = 0
  /** (L3·18) Penalización de bienestar por mal tiempo (ya reducida por la Cúpula; la fija GameWorld). */
  weatherPenalty = 0
  /** (L3·17) Esqueletos expuestos en el Museo (más VIPs). */
  museum = 0
  /** (L4·12) Pasiva de la Bio-Ingeniera: producción de suministros. */
  supplyMult = 1
  /** (L3·23) Festivales: ritmo de cría natural y atractivo nocturno. */
  bondMult = 1
  nightAppealMult = 1
  readonly walkers: ParkWalker[] = []
  /** Recintos a la vista (los más atractivos); el resto vive en la reserva y cuenta igual. */
  private readonly shown: SpeciesId[] = []
  private shownDirty = true
  /** (L2·30) Modo Vitrina: rota los recintos no fijados cada 10–15 min (lo enciende GameWorld desde Ajustes). */
  showcase = false
  /** (L2·40) Diorama Pacífico: no se abren incidentes nuevos. */
  quiet = false
  private showcaseOffset = 0
  private showcaseTimer: number = SHOWCASE.minSeconds
  incident: Incident | null = null
  width = 1280
  private readonly out: ParkOutcome[] = []
  /** La plantilla cambió (llegada, carga, ancho): reconstruir paseantes en el próximo paso. */
  private rosterDirty = true
  /** (8) Visitantes con perfil (pool fijo). */
  readonly visitors: readonly Visitor[] = Array.from({ length: VISITORS.max }, () => ({
    active: false, profile: 'family' as VisitorProfile, x: 0, dir: 1 as 1 | -1, react: 0, cooldown: 0, phase: 0,
  }))
  private incidentRoll = 0
  /** (18) Genoma (lo asigna GameWorld). */
  genome: GenomeSystem | null = null
  /** (14, 20) Contexto de etología. */
  private night = false
  private raining = false
  private shakeAll = false
  private readonly sceneTimer: Record<SpeciesId, number> = perSpecies(() => 0)

  private readonly combat: ParkCombatBonuses = newParkCombatBonuses()

  constructor(public state: ParkState, private readonly rng: Rng) {}

  /** Tras cargar una partida: la plantilla de paseantes se rehace. */
  /** (F4·35) Especie enfocada desde la vista de plano: siempre a la vista (sustituye a la última). */
  focus: SpeciesId | null = null

  setFocus(id: SpeciesId | null): void {
    this.focus = id && this.state.enclosures[id] ? id : null
    this.markRosterDirty()
  }

  markRosterDirty(): void {
    this.rosterDirty = true
    this.shownDirty = true
  }

  enclosure(id: SpeciesId): EnclosureState | undefined {
    return this.state.enclosures[id]
  }

  /**
   * (Combate F3) Bonos permanentes del Parque al escuadrón: cada especie aporta según rareza, nivel de
   * cerca/tanque y bienestar (≥95 % → 115 %, 75–94 % → 100 %, <75 % → 60 %; nunca negativo), repartido
   * por plano corporal y dieta. Devuelve un objeto reutilizado (no guardarlo ni modificarlo).
   */
  getParkCombatBonuses(): ParkCombatBonuses {
    const b = this.combat
    b.atk = b.hp = b.def = b.crit = b.critDmg = b.aps = b.energy = b.regen = b.shieldPen = b.bossRes = b.airDmg = 0
    let vigorous = 0
    let silent = 0
    for (const id of SPECIES_IDS) {
      const en = this.state.enclosures[id]
      if (!en || en.count <= 0) continue
      // (L3·10) Vigoroso y Cazador Silencioso: bonos al escuadrón por especie con el rasgo (con tope).
      if (this.genome && this.genome.has(id, 'vigorous')) vigorous++
      if (this.genome && this.genome.has(id, 'silent')) silent++
      const def = SPECIES[id]
      const eff = en.welfare >= PARK_COMBAT.euphoria ? PARK_COMBAT.euphoriaMult : en.welfare >= PARK_COMBAT.okFrom ? 1 : PARK_COMBAT.lowMult
      const v = (PARK_COMBAT.rarity[RARITIES.indexOf(def.rarity)] ?? 0) * (1 + PARK_COMBAT.perFence * (en.fence - 1)) * eff
      switch (PLAN_OF[id]) {
        case 'ceratopsian':
        case 'thyreophoran':
          b.def += v * 0.5
          b.hp += v
          break
        case 'sauropod':
          b.hp += v * 1.2
          b.regen += v * 0.5
          break
        case 'pterosaur':
          b.energy += v * 1.5
          b.airDmg += v * 2
          break
        case 'marine':
          b.shieldPen += v * 2
          b.bossRes += v
          break
        // (L4·31) Los cuatro planos nuevos.
        case 'crocodilian':
          b.def += v * 0.5
          b.shieldPen += v * 1.5
          break
        case 'glider':
          b.crit += v * 0.5
          b.airDmg += v * 2
          break
        case 'synapsid':
          b.hp += v * 0.8
          b.atk += v * 0.5
          break
        case 'fish':
          b.shieldPen += v * 1.5
          b.critDmg += v * 2
          break
        default:
          if (def.diet !== 'carnivore') {
            b.hp += v * 0.6
            b.atk += v * 0.4
          } else if (def.size === 'small' || def.size === 'medium') {
            b.aps += v * 0.8
            b.crit += v * 0.5
          } else {
            b.atk += v
            b.critDmg += v * 2
          }
      }
    }
    b.hp += Math.min(LAB.vigorousCap, vigorous * LAB.vigorousHp)
    b.crit += Math.min(LAB.silentCap, silent * LAB.silentCrit)
    return b
  }

  /** (L3·14) Bono de atractivo del linaje de un recinto. */
  static lineageBonus(e: EnclosureState): number {
    return Math.min(LAB.lineageCap, LAB.lineageAppeal * (e.gen - 1))
  }

  /** Especies con recinto, en orden fijo del catálogo. */
  species(out: SpeciesId[]): SpeciesId[] {
    out.length = 0
    for (const id of SPECIES_IDS) if (this.state.enclosures[id]) out.push(id)
    return out
  }

  get speciesCount(): number {
    let n = 0
    for (const id of SPECIES_IDS) if (this.state.enclosures[id]) n++
    return n
  }

  get dinoCount(): number {
    let n = 0
    for (const id of SPECIES_IDS) n += this.state.enclosures[id]?.count ?? 0
    return n
  }

  /**
   * Llega un dinosaurio (rescatado o incubado). Crea el recinto si no existía. Los nacidos en la
   * incubadora llegan como cría (`hatchling`); los rescates, como adultos.
   */
  addDino(id: SpeciesId, rare: boolean, morph: MorphId = 'normal', baby = false): void {
    let e = this.state.enclosures[id]
    if (e) {
      e.count++
      if (rare) e.rare++
    } else {
      e = newEnclosure(rare, SPECIES[id].diet === 'swimmer' ? 'water' : AMPHIBIOUS.has(id) ? 'swamp' : 'plains')
      this.state.enclosures[id] = e
      this.shownDirty = true
    }
    const mi = SPECIAL_MORPHS.indexOf(morph)
    if (mi >= 0) e.morphs[mi] = (e.morphs[mi] ?? 0) + 1
    if (baby) {
      e.babies++
      e.babyAge = 0
    }
    this.rosterDirty = true
  }

  /** (16) Individuos con algún morfo especial. */
  static morphCount(e: EnclosureState): number {
    let n = 0
    for (const v of e.morphs) n += v
    return n
  }

  /** (15) El recinto tiene un Alfa (manada asentada y feliz). */
  hasAlpha(id: SpeciesId): boolean {
    const e = this.state.enclosures[id]
    return !!e && e.count - e.babies >= GROWTH.alphaMinCount && e.welfare >= GROWTH.alphaMinWelfare
  }

  /** (15) Etapa de las crías del recinto. */
  static babyStage(e: EnclosureState): GrowthStage {
    return e.babyAge >= BREEDING.growAfter * GROWTH.juvenileAt ? 'juvenile' : 'hatchling'
  }

  upgradeFence(id: SpeciesId): boolean {
    const e = this.state.enclosures[id]
    if (!e || e.fence >= PARK.maxFence) return false
    e.fence++
    return true
  }

  /** (F3·29) Cambia el hábitat del recinto (el coste lo cobra GameWorld). */
  setHabitat(id: SpeciesId, h: HabitatId): boolean {
    const e = this.state.enclosures[id]
    if (!e || e.habitat === h) return false
    e.habitat = h
    return true
  }

  habitatMatches(id: SpeciesId): boolean {
    const e = this.state.enclosures[id]
    return !!e && e.habitat === preferredHabitat(id)
  }

  upgradeLevel(): boolean {
    if (this.state.level >= PARK.maxParkLevel) return false
    this.state.level++
    return true
  }

  /** Bienestar al que tiende un recinto. */
  targetWelfare(id: SpeciesId, vetPower: number): number {
    const e = this.state.enclosures[id]
    if (!e) return 0
    const def = SPECIES[id]
    let w = PARK.welfareBase + e.fence * PARK.welfarePerFence + vetPower * 10 + (this.state.level - 1) * 2
    w -= Math.max(0, e.count - 1) * PARK.crowdingPenalty
    const g = this.genome
    // (18) Escamas Resilientes: menos penalización por cerca insuficiente; Instinto Social: compañía.
    const fenceK = g && g.has(id, 'resilient') ? 1 - GENOME.resilient : 1
    if (e.fence < def.fenceReq) w -= PARK.underFencePenalty * (def.fenceReq - e.fence) * fenceK
    if (g && g.has(id, 'social') && e.count >= 2) w += GENOME.social
    // (L2·32) Bono de Manada (compensa el hacinamiento) y (L2·36) enriquecimiento.
    if (this.isHerd(id)) w += SOCIAL.herdWelfare
    if (e.enrich) w += ENRICH.welfare
    // (5) Vecinos: herbívoros pacíficos juntos están más tranquilos; carnívoros rivales se inquietan.
    if (this.peacefulNeighbor(id)) w += SOCIAL.peacefulNeighbor
    if (this.rivalNeighbor(id) !== null) w -= SOCIAL.rivalPenalty
    // (L3·10) Instinto de Manada: un vecino con el rasgo tranquiliza al recinto.
    if (g && (this.neighborHas(id, -1, 'pack') || this.neighborHas(id, 1, 'pack'))) w += LAB.packWelfare
    // (6) Sin suministros, el bienestar objetivo baja (nunca mueren ni enferman).
    if (this.shortOf(id)) w -= SUPPLIES.shortagePenalty
    if (e.habitat === preferredHabitat(id)) w += HABITAT.welfareBonus
    w += this.welfareBonus
    w -= this.weatherPenalty
    return Math.max(5, Math.min(100, w))
  }

  /** Vecino inmediato (a la vista) a la izquierda (-1) o a la derecha (+1). */
  private neighbor(id: SpeciesId, side: -1 | 1): SpeciesId | null {
    const shown = this.exhibited()
    const i = shown.indexOf(id)
    if (i < 0) return null
    return shown[i + side] ?? null
  }

  private neighborHas(id: SpeciesId, side: -1 | 1, trait: 'pack'): boolean {
    const n = this.neighbor(id, side)
    return n !== null && this.genome !== null && this.genome.has(n, trait)
  }

  /** (5) ¿Herbívoro pacífico con un vecino herbívoro pacífico? */
  peacefulNeighbor(id: SpeciesId): boolean {
    if (!isPeacefulHerbivore(id)) return false
    const l = this.neighbor(id, -1)
    const r = this.neighbor(id, 1)
    return (l !== null && isPeacefulHerbivore(l)) || (r !== null && isPeacefulHerbivore(r))
  }

  /** (5) Carnívoro rival vecino (aviso suave en la Tableta), o null. */
  rivalNeighbor(id: SpeciesId): SpeciesId | null {
    if (!isRivalCarnivore(id)) return null
    const l = this.neighbor(id, -1)
    if (l !== null && isRivalCarnivore(l)) return l
    const r = this.neighbor(id, 1)
    return r !== null && isRivalCarnivore(r) ? r : null
  }

  /** (5) Manada: especie social con 3+ individuos. */
  isHerd(id: SpeciesId): boolean {
    const e = this.state.enclosures[id]
    return !!e && isSocial(id) && e.count >= SOCIAL.herdSize
  }

  /** (6) Suministro que consume la especie (forraje o proteína). */
  static foodOf(id: SpeciesId): SupplyId {
    return SPECIES[id].diet === 'herbivore' ? 'forage' : 'protein'
  }

  shortOf(id: SpeciesId): boolean {
    const sup = this.state.supplies
    return sup[ParkSystem.foodOf(id)] <= 0 || sup.power <= 0
  }

  /** (6) Producción y consumo por minuto de un suministro (objeto reutilizado: leerlo al momento). */
  supplyRate(k: SupplyId): Readonly<{ prod: number; use: number }> {
    const prod = SUPPLIES.stationPerMinute * this.state.level * this.supplyMult
    let use = 0
    for (const id of SPECIES_IDS) {
      const e = this.state.enclosures[id]
      if (!e) continue
      if (k === 'power') use += SUPPLIES.powerPerEnclosure
      else if (ParkSystem.foodOf(id) === k) {
        const eff = this.genome && this.genome.has(id, 'efficient') ? 1 - GENOME.efficient : 1
        use += e.count * (k === 'forage' ? SUPPLIES.foragePerDino : SUPPLIES.proteinPerDino) * eff
      }
    }
    this.rate.prod = prod
    this.rate.use = use
    return this.rate
  }
  private readonly rate = { prod: 0, use: 0 }

  /** Avanza los suministros `seconds` (también ausente: lo limita GameWorld a 12 h). */
  advanceSupplies(seconds: number): void {
    for (const k of SUPPLY_IDS) {
      const r = this.supplyRate(k)
      const v = this.state.supplies[k] + ((r.prod - r.use) / 60) * seconds
      this.state.supplies[k] = Math.max(0, Math.min(SUPPLIES.cap, v))
    }
  }

  /** Compra un lote; devuelve el coste o 0 si ya está lleno. */
  restock(k: SupplyId): number {
    const room = SUPPLIES.cap - this.state.supplies[k]
    if (room < 1) return 0
    const n = Math.min(SUPPLIES.batch, room)
    this.state.supplies[k] += n
    return Math.ceil(n * SUPPLIES.costPerUnit)
  }

  static restockCost(): number {
    return Math.ceil(SUPPLIES.batch * SUPPLIES.costPerUnit)
  }

  /** Bienestar medio (para la reputación). */
  averageWelfare(): number {
    let sum = 0
    let n = 0
    for (const id of SPECIES_IDS) {
      const e = this.state.enclosures[id]
      if (!e) continue
      sum += e.welfare
      n++
    }
    return n === 0 ? 0 : sum / n
  }

  /** Fracción de recintos con la cerca que piden. */
  securityRatio(): number {
    let ok = 0
    let n = 0
    for (const id of SPECIES_IDS) {
      const e = this.state.enclosures[id]
      if (!e) continue
      n++
      if (e.fence >= SPECIES[id].fenceReq) ok++
    }
    return n === 0 ? 0 : ok / n
  }

  /** Atractivo de un recinto (visitantes): crece con los individuos con rendimiento decreciente. */
  appeal(id: SpeciesId): number {
    const e = this.state.enclosures[id]
    if (!e) return 0
    const def = SPECIES[id]
    const crowd = Math.pow(e.count, 0.8)
    const rareBonus = 1 + 0.5 * e.rare
    const herd = this.isHerd(id) ? 1 + SOCIAL.herdAppeal : 1
    const babies = e.babies > 0 ? 1 + BREEDING.babyAppeal : 1
    // (15, 16, 18) Alfa, morfos y genoma.
    const alpha = this.hasAlpha(id) ? 1 + GROWTH.alphaAppeal : 1
    const morphs = 1 + MORPHS.appeal * ParkSystem.morphCount(e)
    const g = this.genome
    const gene = g ? (1 + (g.purity(id) >= 75 ? GENOME.appealAt75 : 0) + (g.has(id, 'bright') ? GENOME.brightAppeal : 0)) : 1
    // (L3·10/14) Bioluminiscente de noche y linaje por generaciones.
    const glow = g && this.night && g.has(id, 'glow') ? 1 + LAB.bioluminescentNight : 1
    const lineage = 1 + ParkSystem.lineageBonus(e)
    // (L3·23) Safari Nocturno: más atractivo de noche.
    const night = this.night ? this.nightAppealMult : 1
    return def.appeal * crowd * rareBonus * herd * babies * alpha * morphs * gene * glow * lineage * night * (0.4 + 0.6 * (e.welfare / 100))
  }

  /** Fondos por minuto sin multiplicadores externos (racha, Pomodoro, habilidades). */
  baseFundsPerMinute(): number {
    let appeal = 0
    let n = 0
    for (const id of SPECIES_IDS) {
      if (!this.state.enclosures[id]) continue
      appeal += this.appeal(id)
      n++
    }
    if (n === 0) return 0
    const variety = 1 + PARK.varietyBonus * (n - 1)
    const level = 1 + PARK.parkLevelBonus * (this.state.level - 1)
    return appeal * PARK.fundsPerAppealMinute * variety * level
  }

  /** Protocolo de Calma: bienestar a todos los recintos y el incidente en curso se resuelve. */
  calmProtocol(): readonly ParkOutcome[] {
    this.out.length = 0
    for (const id of SPECIES_IDS) {
      const e = this.state.enclosures[id]
      if (e) e.welfare = Math.min(100, e.welfare + PARK.calmProtocolWelfare)
    }
    if (this.incident) this.resolveIncident(false)
    return this.out
  }

  /** (F5·38) Perímetro Seguro del Guardabosques: resuelve el incidente abierto. */
  secureIncident(): readonly ParkOutcome[] {
    this.out.length = 0
    if (this.incident) this.resolveIncident(false)
    return this.out
  }

  /** Clic del jugador sobre la alerta. */
  clickIncident(): readonly ParkOutcome[] {
    this.out.length = 0
    if (this.incident) this.resolveIncident(true)
    return this.out
  }

  private resolveIncident(manual: boolean): void {
    const inc = this.incident
    if (!inc) return
    const e = this.state.enclosures[inc.species]
    if (e) e.welfare = Math.min(100, e.welfare + PARK.incidentWelfareRestore)
    const funds = Math.round(PARK.incidentBonusFunds * (manual ? 2 : 1) * (1 + (this.state.level - 1) * 0.5))
    this.state.incidentsResolved++
    this.state.goodwill += INCIDENTS.goodwill
    if (inc.kind === 'generator') this.state.supplies.power = Math.max(this.state.supplies.power, SUPPLIES.cap * 0.3)
    this.out.push({ type: 'incidentResolved', kind: inc.kind, species: inc.species, manual, funds })
    this.incident = null
  }

  private openIncident(kind: IncidentKind, id: SpeciesId): void {
    this.incident = { kind, species: id, time: 0, x: this.zoneCenter(id) }
    this.out.push({ type: 'incident', kind, species: id })
  }

  /** (4) Incidentes de mantenimiento y tormenta (como mucho uno a la vez). */
  private rollIncidents(dt: number, raining: boolean): void {
    if (this.incident || this.quiet || this.speciesCount === 0) return
    const shown = this.exhibited()
    const pick = shown[Math.floor(this.rng() * shown.length)]
    if (!pick) return
    const r = this.rng()
    // (L2·31) Tormenta: asusta a los herbívoros grandes en exhibición.
    if (raining && r < INCIDENTS.stormChancePerSecond * dt) {
      const big = shown.find((id) => SPECIES[id].diet === 'herbivore' && (SPECIES[id].size === 'large' || SPECIES[id].size === 'huge'))
      if (big) return this.openIncident('storm', big)
    }
    if (r < INCIDENTS.maintenanceChancePerSecond * dt) {
      const e = this.state.enclosures[pick]
      const diet = SPECIES[pick].diet
      // (L2·31) Incidentes temáticos: filtro del tanque (acuáticos) y revisión de malla (aviarios).
      const kind: IncidentKind = diet === 'swimmer' ? 'filter' : diet === 'flyer' ? 'mesh' : e && e.welfare < INCIDENTS.vetWelfare ? 'vet' : 'generator'
      return this.openIncident(kind, pick)
    }
  }

  /** (10) Cría natural: pareja feliz → huevo → cría visible → adulto. */
  private breed(id: SpeciesId, e: EnclosureState, dt: number): void {
    if (e.babies > 0) {
      const before = ParkSystem.babyStage(e)
      e.babyAge += dt
      if (ParkSystem.babyStage(e) !== before) this.rosterDirty = true
      if (e.babyAge >= BREEDING.growAfter) {
        e.babies = 0
        e.babyAge = 0
        this.rosterDirty = true
      }
    }
    if (e.egg >= 0) {
      e.egg -= dt
      if (e.egg <= 0) {
        e.egg = -1
        e.count++
        e.babies++
        e.babyAge = 0
        // (L3·14) La cría registra su generación: una más que la más alta del recinto.
        e.gen = Math.min(99, e.gen + 1)
        this.state.naturalHatched++
        this.rosterDirty = true
        this.out.push({ type: 'naturalHatch', species: id })
      }
      return
    }
    if (e.count < 2 || e.count >= BREEDING.maxCount || e.welfare < BREEDING.minWelfare) {
      e.bond = Math.max(0, e.bond - dt)
      return
    }
    e.bond += dt * this.bondMult
    if (e.bond >= BREEDING.layAfter) {
      e.bond = 0
      e.egg = BREEDING.hatchAfter
      this.out.push({ type: 'naturalEgg', species: id })
    }
  }

  /** Avanza `dt` s. Devuelve los fondos ganados en el paso por `fundsOut[0]` y los sucesos. */
  update(dt: number, step: ParkStep, fundsOut: number[]): readonly ParkOutcome[] {
    this.out.length = 0
    if (this.raining && !step.raining) this.shakeAll = true
    this.raining = step.raining
    this.night = step.night
    // (L2·30) Modo Vitrina: siguiente turno de recintos cada 10–15 min.
    if (this.showcase) {
      this.showcaseTimer -= dt
      if (this.showcaseTimer <= 0) {
        this.showcaseTimer = randRange(this.rng, SHOWCASE.minSeconds, SHOWCASE.maxSeconds)
        this.showcaseOffset += Math.max(1, exhibitSlots(this.width) - this.state.pinned.length)
        this.markRosterDirty()
      }
    }
    this.advanceSupplies(dt)
    for (const id of SPECIES_IDS) {
      const e = this.state.enclosures[id]
      if (!e) continue
      const target = this.targetWelfare(id, step.vetPower)
      const drift = PARK.welfareDrift * dt
      e.welfare = e.welfare < target ? Math.min(target, e.welfare + drift) : Math.max(target, e.welfare - drift)
      if (!this.incident && SPECIES[id].diet === 'carnivore' && e.welfare < PARK.incidentWelfare && this.rng() < PARK.incidentChancePerSecond * dt) {
        this.openIncident('breach', id)
      }
      this.breed(id, e, dt)
    }
    // Las tiradas de incidentes de mantenimiento van a 1 Hz (no dependen de los FPS).
    this.incidentRoll += dt
    if (this.incidentRoll >= 1) {
      this.incidentRoll -= 1
      this.rollIncidents(1, step.raining)
    }
    if (this.incident) {
      const inc = this.incident
      inc.time += dt
      const e = this.state.enclosures[inc.species]
      const calm = this.genome && this.genome.has(inc.species, 'docile') ? 1 - GENOME.docile : 1
      if (e && inc.kind !== 'breach') e.welfare = Math.max(5, e.welfare - INCIDENTS.drainPerSecond * calm * dt)
      // (F5·38) El Guardabosques acude antes que nadie: cuanto más fuerte, antes lo resuelve solo.
      const auto = PARK.incidentAutoSeconds / (1 + PARK.rangerAutoPerPower * Math.max(0, step.rangerPower))
      if (inc.time >= auto) this.resolveIncident(false)
    }
    this.updateVisitors(dt, step.stars)
    const visitors = 1 + REPUTATION.fundsPerStar * step.stars
    const funds = (this.baseFundsPerMinute() / 60) * dt * step.fundsMult * visitors
    this.state.fundsEarned += funds
    fundsOut[0] = funds
    this.updateWalkers(dt)
    return this.out
  }

  resize(width: number): void {
    if (width === this.width) return
    this.width = width
    this.rosterDirty = true
    this.shownDirty = true
  }

  /** Centro (px) de la zona de un recinto en la franja del parque. */
  zoneCenter(id: SpeciesId): number {
    const z = this.zoneOf(id)
    return Math.round((z.min + z.max) / 2)
  }

  /**
   * Especies en exhibición, de izquierda a derecha: las de más atractivo de catálogo (después, orden
   * del catálogo). Estable: solo cambia al llegar una especie nueva o cambiar el ancho.
   */
  exhibited(): readonly SpeciesId[] {
    if (this.shownDirty) {
      this.shownDirty = false
      this.shown.length = 0
      for (const id of SPECIES_IDS) if (this.state.enclosures[id]) this.shown.push(id)
      this.shown.sort((a, b) => SPECIES[b].appeal - SPECIES[a].appeal || SPECIES_IDS.indexOf(a) - SPECIES_IDS.indexOf(b))
      // (L2·30) Modo Vitrina: el resto de la lista gira por turnos.
      const n = this.shown.length
      if (this.showcase && n > 0) {
        const off = this.showcaseOffset % n
        const rotated = this.shown.slice(off).concat(this.shown.slice(0, off))
        this.shown.length = 0
        for (const id of rotated) this.shown.push(id)
      }
      // (L2·29) Los fijados van primero.
      const pins = this.state.pinned
      this.shown.sort((a, b) => Number(pins.includes(b)) - Number(pins.includes(a)))
      this.shown.length = Math.min(this.shown.length, exhibitSlots(this.width))
      const f = this.focus
      if (f && this.state.enclosures[f] && !this.shown.includes(f)) this.shown[this.shown.length - 1] = f
      // A la vista se ordenan como en el catálogo (la reserva no se dibuja).
      this.shown.sort((a, b) => SPECIES_IDS.indexOf(a) - SPECIES_IDS.indexOf(b))
    }
    return this.shown
  }

  /** (L2·29) Fija o suelta un recinto en exhibición (como mucho tantos como huecos hay en la franja). */
  togglePin(id: SpeciesId): boolean {
    const pins = this.state.pinned
    const i = pins.indexOf(id)
    if (i >= 0) pins.splice(i, 1)
    else {
      if (!this.state.enclosures[id] || pins.length >= exhibitSlots(this.width)) return false
      pins.push(id)
    }
    this.markRosterDirty()
    return true
  }

  isPinned(id: SpeciesId): boolean {
    return this.state.pinned.includes(id)
  }

  /** (L2·36) Instala el enriquecimiento de un recinto. */
  enrich(id: SpeciesId): boolean {
    const e = this.state.enclosures[id]
    if (!e || e.enrich) return false
    e.enrich = true
    this.markRosterDirty()
    return true
  }

  /** (L2·16) Apodo del recinto (vacío lo borra). */
  setNickname(id: SpeciesId, name: string): void {
    const clean = cleanNickname(name)
    if (clean) this.state.nicknames[id] = clean
    else delete this.state.nicknames[id]
  }

  nickname(id: SpeciesId): string | null {
    return this.state.nicknames[id] ?? null
  }

  /** (L2·16) Marca (o desmarca) el único Favorito del santuario. */
  setFavorite(id: SpeciesId | null): void {
    this.state.favorite = id !== null && this.state.favorite === id ? null : id
    this.rosterDirty = true
  }

  isExhibited(id: SpeciesId): boolean {
    return this.exhibited().includes(id)
  }

  private zoneOf(id: SpeciesId): { min: number; max: number; shore: number } {
    const shown = this.exhibited()
    const idx = shown.indexOf(id)
    // En la reserva: el aviso de incidente aparece en el extremo derecho de la franja.
    if (idx < 0) return { min: this.width - 70, max: this.width - 30, shore: -1 }
    const n = shown.length
    const left = zoneLeft(idx, n, this.width)
    const right = zoneLeft(idx + 1, n, this.width)
    return { min: left + 16, max: right - 16, shore: poolLeft(left, right) }
  }

  /** Reconstruye la lista de paseantes solo cuando cambia la plantilla (nunca por frame). */
  private rebuildWalkers(): void {
    if (!this.rosterDirty) return
    this.rosterDirty = false
    this.walkers.length = 0
    for (const id of this.exhibited()) {
      const e = this.state.enclosures[id]
      if (!e) continue
      const z = this.zoneOf(id)
      const adults = Math.max(0, e.count - e.babies)
      const nAdults = Math.min(MAX_WALKERS_PER_ENCLOSURE, adults)
      const shown = nAdults + Math.min(1, e.babies)
      const alpha = this.hasAlpha(id)
      const babyStage = ParkSystem.babyStage(e)
      const seedBase = SPECIES_IDS.indexOf(id)
      // Morfos repartidos entre los paseantes adultos (los raros de color van primero).
      let morphIdx = 0
      let morphLeft = e.morphs[0] ?? 0
      for (let i = 0; i < shown; i++) {
        const baby = i >= nAdults
        while (morphIdx < SPECIAL_MORPHS.length && morphLeft <= 0) {
          morphIdx++
          morphLeft = e.morphs[morphIdx] ?? 0
        }
        let morph: MorphId = 'normal'
        if (!baby && morphIdx < SPECIAL_MORPHS.length && morphLeft > 0) {
          morph = SPECIAL_MORPHS[morphIdx] ?? 'normal'
          morphLeft--
        }
        this.walkers.push({
          species: id,
          rare: !baby && i < e.rare && morph === 'normal',
          baby,
          stage: baby ? babyStage : alpha && i === 0 ? 'alpha' : 'adult',
          morph,
          female: i % 2 === 1,
          patternSeed: (i * 3 + seedBase) & 3,
          fav: i === 0 && this.state.favorite === id,
          act: 'none',
          bubble: 'none',
          bubbleT: 0,
          x: randRange(this.rng, z.min, Math.max(z.min + 1, z.max)),
          dir: this.rng() < 0.5 ? 1 : -1,
          pose: 'walk',
          timer: randRange(this.rng, 1, 4),
          minX: z.min,
          maxX: Math.max(z.min + 1, z.max),
          shoreX: AMPHIBIOUS.has(id) ? z.shore : -1,
          phase: this.rng() * Math.PI * 2,
        })
      }
    }
  }

  /** (19) Muestra una burbuja de estado un rato. */
  private bubble(w: ParkWalker, b: BubbleId): void {
    w.bubble = b
    w.bubbleT = ETHOLOGY.bubbleSeconds
  }

  /** (19) Burbuja según el estado del recinto (o ninguna). */
  private moodBubble(w: ParkWalker): void {
    const id = w.species
    const e = this.state.enclosures[id]
    if (!e) return
    const r = this.rng()
    if (this.incident && this.incident.species === id) this.bubble(w, 'bolt')
    else if (this.shortOf(id)) this.bubble(w, 'drop')
    else if (this.rivalNeighbor(id) !== null && r < 0.3) this.bubble(w, 'bolt')
    else if (e.welfare >= 90 && r < 0.25) this.bubble(w, 'heart')
    else if (this.isHerd(id) && r < 0.2) this.bubble(w, 'note')
  }

  /** (20) Escena emergente de un recinto: manada al trote, cuello a las copas o juego de cuernos. */
  private scene(id: SpeciesId): void {
    let first: ParkWalker | null = null
    let n = 0
    for (const w of this.walkers) {
      if (w.species !== id || w.baby || w.act === 'sleep') continue
      n++
      if (PACK_HUNTERS.has(id)) {
        if (!first) first = w
        w.act = 'pack'
        w.pose = 'walk'
        w.dir = first.dir
        w.timer = ETHOLOGY.sceneSeconds
        this.bubble(w, 'note')
      } else if (TREETOP_BROWSERS.has(id)) {
        w.act = 'stretch'
        w.pose = 'idle'
        w.timer = ETHOLOGY.sceneSeconds
      } else if (HORN_PLAYERS.has(id)) {
        if (!first) {
          first = w
          continue
        }
        if (n > 2) continue
        // Dos ceratopsios se encaran en el centro del recinto y entrechocan los cuernos.
        const mid = (w.minX + w.maxX) / 2
        first.x = mid + 12
        w.x = mid - 12
        first.dir = -1
        w.dir = 1
        for (const p of [first, w]) {
          p.act = 'play'
          p.pose = 'roar'
          p.timer = ETHOLOGY.sceneSeconds
          this.bubble(p, 'note')
        }
      } else if (SPECIES[id].diet === 'flyer') {
        w.act = 'perch'
        w.pose = 'idle'
        w.timer = ETHOLOGY.sceneSeconds + 2
      }
    }
  }

  /** (L3·34) Pausa visual: todos los de tierra se acercan a beber. */
  private watering = false
  addWelfareAll(n: number): void {
    for (const id of SPECIES_IDS) {
      const e = this.state.enclosures[id]
      if (e) e.welfare = Math.min(100, e.welfare + n)
    }
  }
  setWatering(on: boolean): void {
    if (on === this.watering) return
    this.watering = on
    // Todos a la vez: los que duermen o están en escena también (al terminar retoman su vida).
    if (on) for (const w of this.walkers) w.timer = 0
  }

  private updateWalkers(dt: number): void {
    this.rebuildWalkers()
    // (20) Escenas: un temporizador por especie en exhibición.
    for (const id of this.exhibited()) {
      const left = this.sceneTimer[id] - dt
      if (left > 0) {
        this.sceneTimer[id] = left
        continue
      }
      this.sceneTimer[id] = randRange(this.rng, ETHOLOGY.sceneMin, ETHOLOGY.sceneMax)
      if (left > -1 && !this.night) this.scene(id)
    }
    const shake = this.shakeAll
    this.shakeAll = false
    for (const w of this.walkers) {
      w.phase += dt
      w.timer -= dt
      if (w.bubbleT > 0) {
        w.bubbleT -= dt
        if (w.bubbleT <= 0) w.bubble = 'none'
      }
      const diet = SPECIES[w.species].diet
      // (14) Al salir de la lluvia, todos los de tierra se sacuden el agua.
      if (shake && diet !== 'swimmer') {
        w.act = 'shake'
        w.pose = 'idle'
        w.timer = ETHOLOGY.shakeSeconds
      }
      if (w.timer <= 0) this.decide(w, diet)
      if (w.pose !== 'walk') continue
      const speed = SPECIES[w.species].walkSpeed * (w.baby ? 1.4 : 1) * (w.act === 'pack' ? ETHOLOGY.packSpeed : 1)
      w.x += w.dir * speed * dt
      if (w.x < w.minX) {
        w.x = w.minX
        w.dir = 1
      } else if (w.x > w.maxX) {
        w.x = w.maxX
        w.dir = -1
      }
    }
  }

  /** Nueva conducta de un paseante cuando se le acaba la anterior. */
  private decide(w: ParkWalker, diet: string): void {
    const r = this.rng()
    w.act = 'none'
    if (this.watering && diet !== 'swimmer' && diet !== 'flyer') {
      w.act = 'drink'
      w.pose = 'eat'
      w.timer = randRange(this.rng, 1, 2)
      return
    }
    // (14) De noche duermen acurrucados (los nocturnos y los nadadores siguen activos).
    const wade = ParkSystem.wade(w)
    if (this.night && !NOCTURNAL.has(w.species) && diet !== 'swimmer' && r < ETHOLOGY.nightSleep) {
      if (wade > 0) {
        // (L4·38) Los semiacuáticos salen a dormir a la orilla.
        w.pose = 'walk'
        w.dir = -1
        w.timer = 2
        return
      }
      w.act = 'sleep'
      w.pose = 'idle'
      w.timer = randRange(this.rng, 6, 12)
      this.bubble(w, 'zzz')
      return
    }
    const carn = diet === 'carnivore'
    // Las crías no rugen: corretean (paseo rápido) y juegan.
    if (w.baby) w.pose = r < 0.75 ? 'walk' : 'idle'
    else w.pose = r < 0.5 ? 'walk' : r < 0.75 ? 'idle' : r < 0.92 ? 'eat' : carn || r > 0.97 ? 'roar' : 'idle'
    w.timer = w.pose === 'roar' ? 1.4 : randRange(this.rng, 2, 5)
    if (w.pose === 'walk' && this.rng() < 0.4) w.dir = w.dir === 1 ? -1 : 1
    const r2 = this.rng()
    // (14) Beber (herbívoros), lucirse (gorguera del Dilophosaurus, maza del Ankylosaurus), posarse.
    if (w.pose === 'eat' && diet === 'herbivore' && r2 < 0.35) w.act = 'drink'
    if ((w.species === 'dilophosaurus' || w.species === 'ankylosaurus') && (w.pose === 'roar' || (w.pose === 'idle' && r2 < 0.4))) {
      w.act = 'display'
      w.pose = 'roar'
      w.timer = 1.8
    }
    if (diet === 'flyer' && w.pose === 'idle' && r2 < 0.5) {
      w.act = 'perch'
      w.timer = randRange(this.rng, 4, 7)
    }
    // (L2·14) Los acuáticos saltan fuera del agua de vez en cuando (los visitantes lo celebran).
    if (diet === 'swimmer' && !w.baby && r2 < ETHOLOGY.leapChance) {
      w.act = 'leap'
      w.pose = 'roar'
      w.timer = ETHOLOGY.leapSeconds
    }
    // (L4·38) Recinto mixto: alternan paseo por la piedra, vadeo y buceo.
    if (w.shoreX >= 0 && !w.baby && w.act === 'none') {
      if (w.pose === 'walk') w.dir = this.rng() < 0.7 ? (wade > 0.5 ? -1 : 1) : w.dir
      else if (wade >= 1 && w.pose !== 'roar' && r2 < AMPHIBIAN.diveChance) {
        w.act = 'dive'
        w.pose = 'idle'
        w.timer = AMPHIBIAN.diveSeconds
      }
    }
    // (L2·36) Enriquecimiento: de vez en cuando se acerca a usarlo (come, se calienta o se rasca) con un corazón.
    if (!w.baby && w.act === 'none' && this.state.enclosures[w.species]?.enrich && r2 > 1 - ENRICH.useChance) {
      w.x = Math.max(w.minX, w.maxX - 6)
      w.dir = 1
      w.pose = diet === 'flyer' ? 'idle' : 'eat'
      if (diet === 'flyer') w.act = 'perch'
      w.timer = randRange(this.rng, 3, 5)
      this.bubble(w, 'heart')
    }
    if (w.bubbleT <= 0) this.moodBubble(w)
    // (8) Un rugido, una comida o una cría jugando: los visitantes cercanos reaccionan y dan propina.
    if (w.pose === 'roar' || w.pose === 'eat' || (w.baby && w.pose === 'walk')) this.wow(w.x)
  }

  /** (L4·38) Cuánto se ha metido en la poza: 0 en la orilla, 1 en lo hondo. */
  static wade(w: ParkWalker): number {
    return w.shoreX < 0 ? 0 : Math.min(1, Math.max(0, (w.x - w.shoreX) / AMPHIBIAN.bank))
  }

  /** (L4·38) Píxeles que se hunde bajo el nivel del suelo (vadeando o buceando). */
  static sink(w: ParkWalker): number {
    const wade = ParkSystem.wade(w)
    if (wade <= 0) return 0
    const dive = w.act === 'dive' ? Math.min(1, w.timer / AMPHIBIAN.diveEase, (AMPHIBIAN.diveSeconds - w.timer) / AMPHIBIAN.diveEase) : 0
    return wade * AMPHIBIAN.sink + Math.max(0, dive) * AMPHIBIAN.dive
  }

  /** (L2·14) Progreso 0–1 de un salto en curso (0 si no salta). */
  static leapProgress(w: ParkWalker): number {
    return w.act === 'leap' ? Math.min(1, Math.max(0, 1 - w.timer / ETHOLOGY.leapSeconds)) : 0
  }

  /** Clic en un paseante: ruge o come (los visitantes cercanos reaccionan). */
  pokeWalker(w: ParkWalker): void {
    w.act = 'none'
    w.pose = w.baby ? 'walk' : SPECIES[w.species].diet === 'carnivore' ? 'roar' : 'eat'
    w.timer = 1.4
    this.wow(w.x)
  }

  // ---------------------------------------------------------------- (8) visitantes con perfil

  private updateVisitors(dt: number, stars: number): void {
    const want = this.speciesCount === 0 ? 0 : Math.min(VISITORS.max, VISITORS.base + VISITORS.perStar * stars)
    let n = 0
    for (const v of this.visitors) {
      if (!v.active) continue
      n++
      v.phase += dt
      if (v.react > 0) v.react -= dt
      if (v.cooldown > 0) v.cooldown -= dt
      // Se paran mientras reaccionan.
      if (v.react <= 0) v.x += v.dir * VISITORS.walkSpeed * dt
      if (v.x < LAB_WIDTH + 4 || v.x > this.width - 12) {
        v.active = false
        n--
      }
    }
    if (n >= want) return
    for (const v of this.visitors) {
      if (v.active) continue
      v.active = true
      v.profile = this.rollProfile()
      v.dir = this.rng() < 0.5 ? 1 : -1
      v.x = v.dir === 1 ? LAB_WIDTH + 6 : this.width - 14
      v.react = 0
      v.cooldown = 0
      v.phase = this.rng() * 10
      return
    }
  }

  /** (L3·20) Puestos: la Cafetería mima a las Familias y la Tienda de Fósiles a los Fotógrafos. */
  stallMult(p: VisitorProfile): number {
    const lv = p === 'family' ? this.state.cafe : p === 'photographer' ? this.state.shop : 0
    return 1 + SANCTUARY.stallTipPerLevel * lv
  }

  private rollProfile(): VisitorProfile {
    const w = VISITORS.weight
    // (L3·17) Cada esqueleto del Museo atrae más VIPs.
    const vip = w.vip + this.museum * SANCTUARY.museumVipWeightPerSkeleton
    let r = this.rng() * (w.family + w.photographer + w.scientist + vip)
    if ((r -= w.family) < 0) return 'family'
    if ((r -= w.photographer) < 0) return 'photographer'
    if ((r -= w.scientist) < 0) return 'scientist'
    return 'vip'
  }

  /** Algo emocionante en `x`: los visitantes cercanos reaccionan (icono) y dejan propina. */
  private wow(x: number): void {
    for (const v of this.visitors) {
      if (!v.active || v.cooldown > 0 || Math.abs(v.x - x) > VISITORS.sight) continue
      v.react = 2.2
      v.cooldown = VISITORS.tipCooldown
      const amount = Math.max(1, Math.round(VISITORS.tipBase * VISITORS.tipMult[v.profile] * this.state.level * this.stallMult(v.profile)))
      this.state.tips += amount
      this.out.push({ type: 'tip', profile: v.profile, amount, x: Math.round(v.x) })
    }
  }
}

export function parsePark(v: unknown): ParkState {
  const base = newParkState()
  const o = asRec(v)
  base.level = posInt(o['level'], 1, 1, PARK.maxParkLevel)
  base.fundsEarned = typeof o['fundsEarned'] === 'number' && Number.isFinite(o['fundsEarned']) ? Math.max(0, o['fundsEarned']) : 0
  base.incidentsResolved = posInt(o['incidentsResolved'], 0, 0, 1e9)
  const enc = asRec(o['enclosures'])
  for (const [k, raw] of Object.entries(enc)) {
    if (!isSpeciesId(k)) continue
    const e = asRec(raw)
    const count = posInt(e['count'], 0, 0, 999)
    if (count === 0) continue
    const babies = posInt(e['babies'], 0, 0, count)
    const mraw = Array.isArray(e['morphs']) ? e['morphs'] : []
    // v3: morfos (las partidas anteriores empiezan sin morfos).
    const morphs = SPECIAL_MORPHS.map((_, i) => posInt(mraw[i], 0, 0, count))
    base.enclosures[k] = {
      welfare: typeof e['welfare'] === 'number' && Number.isFinite(e['welfare']) ? Math.min(100, Math.max(0, e['welfare'])) : 70,
      fence: posInt(e['fence'], 1, 1, PARK.maxFence),
      count,
      rare: posInt(e['rare'], 0, 0, count),
      // v2: cría natural (las partidas v1 empiezan sin huevos ni crías).
      bond: num(e['bond'], 0, 0, BREEDING.layAfter),
      egg: typeof e['egg'] === 'number' && Number.isFinite(e['egg']) && e['egg'] >= 0 ? Math.min(BREEDING.hatchAfter, e['egg']) : -1,
      babies,
      babyAge: babies > 0 ? num(e['babyAge'], 0, 0, BREEDING.growAfter) : 0,
      morphs,
      // v4: hábitats (las partidas anteriores empiezan en llanura).
      habitat: isHabitat(e['habitat']) ? e['habitat'] : SPECIES[k].diet === 'swimmer' ? 'water' : 'plains',
      // L2: enriquecimiento (las partidas anteriores empiezan sin él).
      enrich: e['enrich'] === true,
      // L3·14: linaje (las partidas anteriores empiezan en la generación fundadora).
      gen: posInt(e['gen'], 1, 1, 99),
    }
  }
  // v2: suministros, reputación y propinas.
  const sup = asRec(o['supplies'])
  for (const k of SUPPLY_IDS) base.supplies[k] = num(sup[k], base.supplies[k], 0, SUPPLIES.cap)
  base.autoRestock = o['autoRestock'] !== false
  base.goodwill = posInt(o['goodwill'], 0, 0, 1e9)
  base.grantsClaimed = posInt(o['grantsClaimed'], 0, 0, 5)
  base.tips = num(o['tips'], 0, 0, 1e15)
  base.naturalHatched = posInt(o['naturalHatched'], 0, 0, 1e9)
  // L2: apodos y Favorito (las partidas anteriores empiezan sin ellos).
  const nick = asRec(o['nicknames'])
  for (const id of SPECIES_IDS) {
    const v = nick[id]
    if (typeof v === 'string') {
      const clean = cleanNickname(v)
      if (clean) base.nicknames[id] = clean
    }
  }
  const fav = o['favorite']
  base.favorite = isSpeciesId(fav) ? fav : null
  const pins = Array.isArray(o['pinned']) ? o['pinned'] : []
  for (const v of pins) if (isSpeciesId(v) && base.enclosures[v] && !base.pinned.includes(v) && base.pinned.length < 10) base.pinned.push(v)
  // L3·17–24: santuario profundo (las partidas anteriores empiezan sin mejoras y con la parada del Museo).
  base.museumStop = o['museumStop'] !== false
  base.dome = o['dome'] === true && base.level >= SANCTUARY.domeLevel
  base.cafe = posInt(o['cafe'], 0, 0, SANCTUARY.stallMax)
  base.shop = posInt(o['shop'], 0, 0, SANCTUARY.stallMax)
  const ws = asRec(o['workshop'])
  base.workshop = {
    speed: posInt(ws['speed'], 0, 0, SANCTUARY.workshopMax),
    harvest: posInt(ws['harvest'], 0, 0, SANCTUARY.workshopMax),
    dna: posInt(ws['dna'], 0, 0, SANCTUARY.workshopMax),
  }
  base.tours = posInt(o['tours'], 0, 0, 1e9)
  const fs = o['festivalSeen']
  base.festivalSeen = typeof fs === 'string' && fs.length <= 16 ? fs : ''
  return base
}

/** (L2·16) Apodo limpio: sin caracteres de control, espacios recortados y longitud máxima. */
export function cleanNickname(v: string): string {
  let out = ''
  for (const ch of v) {
    const c = ch.codePointAt(0) ?? 0
    if (c < 32 || c === 127) continue
    out += ch
  }
  return [...out.trim()].slice(0, NICKNAME_MAX).join('')
}

function num(v: unknown, fallback: number, min: number, max: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback
}
