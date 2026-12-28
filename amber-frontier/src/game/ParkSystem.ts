import { nextGen, pairFrom, parseKin, recordBirth, type KinRow, type Look, type Pair, type Profile } from './park/Lineage'
import { newParkCombatBonuses, softenPark, type ParkCombatBonuses } from './combat/Combat'
import { AERIAL, AMPHIBIAN, BREEDING, CARE, CLINIC, CONTAINMENT_EMERGENCY, DISTRICTS, ENRICH, ETHOLOGY, EXHIBITION, PLANT_HUNT, GENOME, GROWTH, HABITAT, INCIDENTS, INCUBATOR, LAB, LIFE, MINERALOGY, MORPHS, NICKNAME_MAX, NURSERY, GROVE, MEAL, OPEN_DAYS, PARK, PARK_CAM, PARK_COMBAT, PARK_MAP, PERSONA, REPUTATION, SANCTUARY, SHOWCASE, SOCIAL, SOCIAL_LIFE, MEADOW, SUMMIT, SUPPLIES, SURVEY, THEME, VIEWPOINT, VISITORS } from './config'
import { REGION_IDS, SPECIAL_MORPHS, type GenomeSystem, type MorphId, type RegionId, type TraitId } from './sanctuary/Genome'
import { asRec, posInt } from './ExpeditionSystem'
import { AMPHIBIOUS, HORN_PLAYERS, isPeacefulHerbivore, isRivalCarnivore, isSocial, isSpeciesId, NOCTURNAL, PACK_HUNTERS, perSpecies, PLAN_OF, RARITIES, SPECIES, SPECIES_IDS, TREETOP_BROWSERS, vocalFamily, type SpeciesId } from './speciesCatalog'
import type { BiomeId } from './world/biomes'
import type { DinoFamily } from './combat/Affinity'
import { bondLevel, CareSystem, type CareOutcome, type WishKind } from './park/Care'
import { exhibits } from './park/Exhibition'
import { GuidedTour, type TourStop } from './park/GuidedTour'
import { districtId, isHabitat, preferredHabitat, type DistrictId, type HabitatId } from './park/Habitat'
import { addEscape, byAge, celebrate, dateRows, enroll, feastDue, feastsToday, leaderOf, lifeNumber, parade, parseLives, personaOf, settle, settled, unpackLife, type Life, type LifeRow, type Origin, type PersonaId } from './park/Life'
import { MealShow, newMeal, type MealState } from './park/MealShow'
import { NurserySystem } from './park/Nursery'
import type { PieceId } from './park/Pedestals'
import { buildMap, kindOf, plotWidth, ParkCamera, viewSpot, type Landmark, type Plot } from './park/ParkMap'
import { onErrand, SocialLife, type SocialHost } from './park/Social'
import type { CladeId } from './progression/Cladogram'
import { canShare, hostIn, mateIn, parseMeadows, sharedWidth } from './park/Meadow'
import { MAX_SUPPLY_CAP } from './sanctuary/Boons'
import { cleanText } from './text'
import { plantOf, sameEra } from './paleoFlora'
import { randRange, type Rng } from './types'
import { mulberry } from './world/AtlasSystem'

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
  /** (16) Individuos con cada morfo especial, en el orden de SPECIAL_MORPHS; y (L4·52) con cada adaptación (REGION_IDS). */
  morphs: number[]
  regions: number[]
  /** (F3·29) Hábitat elegido para el recinto; el preferido de la especie da +15 de bienestar. */
  habitat: HabitatId
  /** (L2·36) Enriquecimiento instalado (comedero, alimentador, percha térmica o tronco rascador). */
  enrich: boolean
  /** (L5·2) Jardinería Aérea: orquídeas y brotes colgantes del Cielo. */
  aerial: boolean
  /** (L5·17) Planta fósil de su arboleda: 0 = ninguna, 1 = ginkgo. */
  flora: number
  /** (L5·4) Los últimos nacidos aquí, con sus progenitores (ver `park/Lineage`). */
  kin: KinRow[]
  /** (L5·31–40) Hoja de vida de cada individuo, de más antiguo a más nuevo (ver `park/Life`). */
  life: LifeRow[]
  /** (L3·14) Generación más alta nacida en el Parque (1 = fundadores; G2, G3... por cría natural). */
  gen: number
  /** (Extra·5) Confianza ganada con los cuidados: da el nivel de vínculo y no baja nunca. */
  trust: number
  /** (L4·63) Vacuna preventiva: segundos que quedan sin incidentes en el recinto. */
  vaccine: number
  /** Perímetro Reforzado tras una emergencia de contención: segundos que quedan de bienestar extra. */
  reinforced: number
}

export type { KinRow, Pair, Profile } from './park/Lineage'
export { HABITAT_IDS, preferredHabitat, type HabitatId } from './park/Habitat'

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
  /** (L5·37) Praderas Mixtas: parejas que comparten recinto. */
  meadows: [SpeciesId, SpeciesId][]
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
  /** (Extra·5) Cuidados dados a mano. */
  cares: number
  /** (L4·62) Guardería de Crías y (L4·63) Clínica Veterinaria construidas. */
  nursery: boolean
  clinic: boolean
  /** (L5·41) Hora de Comida: cuánto falta para la próxima y cuántas van. */
  meal: MealState
  /** (L5·42) Paradas explicadas en las visitas guiadas a pie. */
  guided: number
  /** (L5·43) Mirador Fotográfico construido en la plaza. */
  viewpoint: boolean
  /** (L5·50) Segundos que quedan de Puertas Abiertas (solo corren con el Parque a la vista). */
  openDoors: number
}

export type WalkerPose = 'walk' | 'idle' | 'eat' | 'roar'
/** (15) Etapas de crecimiento. */
export type GrowthStage = 'hatchling' | 'juvenile' | 'adult' | 'alpha'
/** (14, 20) Conducta visible encima de la pose: dormir, beber, sacudirse, exhibirse y escenas. */
export type WalkerAct = 'none' | 'sleep' | 'drink' | 'shake' | 'display' | 'stretch' | 'butt' | 'perch' | 'pack' | 'leap' | 'dive' | 'shelter' | 'graze' | 'circle' | 'chase' | 'puddle' | 'ride' | 'gaze' | 'checkup'
  /** (L5·31, 32, 35) Retozar, otear, lucirse, curiosear, saludar al vecino, guiar a la manada y seguir al líder. */
  | 'frolic' | 'watch' | 'pose' | 'peek' | 'greet' | 'lead' | 'follow'
  /** (L5·41) Acude a la Hora de Comida. */
  | 'feast'
/** (19) Burbujas de estado 12×12, y (L5·31–32) lo que siente al ver a otro o al posar. */
export type BubbleId = 'none' | 'drop' | 'heart' | 'note' | 'bolt' | 'zzz' | 'friend' | 'rival' | 'wary' | 'curious' | 'flash'

/** Dinosaurio paseando por el parque (estado de presentación, reciclado sin asignar por frame). */
export interface ParkWalker {
  species: SpeciesId
  rare: boolean
  /** Cría natural (se dibuja más pequeña y juega en vez de rugir). */
  baby: boolean
  /** (L4·62) Está jugando en la guardería, no en su recinto. */
  crib: boolean
  stage: GrowthStage
  morph: MorphId
  /** (L4·52) Marca de la isla con cuyo clima se incubó. */
  region: RegionId | null
  /** (17) Dimorfismo sutil y (variación) patrón 0/1. */
  female: boolean
  /** (L2·12) patternSeed 0–3: variación sutil por individuo (caché LRU de variantes). */
  patternSeed: number
  /** (L2·16) Es el Favorito (el primero de su recinto lleva la insignia dorada). */
  fav: boolean
  /** (L5·31, 40) Número de su hoja de vida (0 = sin ella) y su carácter; (L5·35) si guía a la manada. */
  life: number
  persona: PersonaId
  lead: boolean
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
  /** Bordes de su recinto. */
  left: number
  right: number
  /** (L4·38) x donde empieza la poza del recinto mixto (−1 si no es semiacuático). */
  shoreX: number
  /** Fase propia para el vuelo sinusoidal y el ciclo de pasos. */
  phase: number
  /** Altura de vuelo o profundidad de nado: 0 arriba, 1 abajo; y hacia dónde va. */
  lane: number
  laneGoal: number
  /** Posadero elegido (perchY < 0 = ninguno) y cuánto se ha posado (0 volando, 1 posado). */
  perchX: number
  perchY: number
  /** Segundos que lleva en el aire desde que despegó (voladores). */
  aired: number
  settle: number
  /** x del enriquecimiento al que se dirige (NaN = a ninguno). */
  goal: number
  /** (L5·32, 35) Segundos que espera antes de ponerse en marcha y hacia dónde mira al llegar. */
  hold: number
  face: 1 | -1
  /** (L4·44) Ángulo del vuelo en círculo (rad): 0 a la derecha del todo; la mitad de senos positivos va hacia la izquierda, por detrás. */
  turn: number
  /** (Extra·5) Lo que pide y cuánto le queda (s); y el cuidado que está recibiendo, con los segundos que lleva. */
  wish: WishKind | 'none'
  wishT: number
  care: WishKind | 'none'
  careT: number
  /** Se ha escapado: no está en su recinto hasta que el equipo lo devuelva. */
  out: boolean
  /** Recogido en su refugio mientras hay una emergencia en su recinto: de 0 (a la vista) a 1. */
  tucked: number
}

/** Aspecto de un individuo concreto, para seguirlo fuera de su recinto, y dónde estaba (px del parque). */
export interface ParkLook {
  rare: boolean
  morph: MorphId
  region: RegionId | null
  stage: GrowthStage
  female: boolean
  patternSeed: number
  x: number
  homeX: number
}

/** Salpicadura de un salto en el Oceanario. */
export interface Splash {
  x: number
  /** Segundos desde que empezó (apagada si supera DISTRICTS.splashSeconds). */
  t: number
  /** 0–1 según la talla. */
  size: number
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

/** (L5·34) Aniversario celebrado en un recinto: cuántos lo cumplen, los meses del más señalado y el nivel de vínculo si subió. */
export interface Feast {
  readonly species: SpeciesId
  readonly guests: number
  readonly months: number
  readonly level: number
}
const NO_FEASTS: readonly Feast[] = []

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
  /** (L5·41) Sitio al que va corriendo a ver la Hora de Comida (NaN = a ninguno). */
  post: number
  /** (L5·43) Segundos que le quedan posando en el Mirador. */
  pose: number
}

export type ParkOutcome =
  | { type: 'incident'; kind: IncidentKind; species: SpeciesId }
  | { type: 'incidentResolved'; kind: IncidentKind; species: SpeciesId; manual: boolean; funds: number }
  | { type: 'naturalEgg'; species: SpeciesId }
  | { type: 'naturalHatch'; species: SpeciesId }
  | { type: 'tip'; profile: VisitorProfile; amount: number; x: number }
  /** (L5·41) Empieza o termina una Hora de Comida; al acabar, lo que ha dejado el público. */
  | { type: 'meal'; stage: 'start' | 'end'; species: SpeciesId; tips: number }
  /** (L5·42) La visita guiada termina una parada. */
  | { type: 'guide'; stop: TourStop; amount: number; x: number }
  | CareOutcome

/** Contexto de un paso del parque (lo rellena GameWorld sin asignar). */
export interface ParkStep {
  vetPower: number
  /** (F5·38) Poder del Guardabosques (acelera la resolución automática de incidentes). */
  rangerPower: number
  fundsMult: number
  raining: boolean
  stars: number
  night: boolean
  /** (Extra·5) El Parque clásico está a la vista: los animales pueden pedir cosas. */
  open: boolean
}

export function newParkState(): ParkState {
  return {
    level: 1, enclosures: {}, fundsEarned: 0, incidentsResolved: 0,
    supplies: { forage: SUPPLIES.cap * 0.6, protein: SUPPLIES.cap * 0.6, power: SUPPLIES.cap * 0.6 },
    autoRestock: true, goodwill: 0, grantsClaimed: 0, tips: 0, naturalHatched: 0, nicknames: {}, favorite: null, pinned: [], meadows: [],
    museumStop: true, dome: false, cafe: 0, shop: 0, workshop: { speed: 0, harvest: 0, dna: 0 }, tours: 0, festivalSeen: '', cares: 0,
    nursery: false, clinic: false, meal: newMeal(), guided: 0, viewpoint: false, openDoors: 0,
  }
}

function newEnclosure(rare: boolean, habitat: HabitatId): EnclosureState {
  return { welfare: 70, fence: 1, count: 1, rare: rare ? 1 : 0, bond: 0, egg: -1, babies: 0, babyAge: 0, morphs: SPECIAL_MORPHS.map(() => 0), regions: REGION_IDS.map(() => 0), habitat, enrich: false, aerial: false, flora: 0, kin: [], life: [], gen: 1, trust: 0, vaccine: 0, reinforced: 0 }
}

export function fenceUpgradeCost(fence: number): number {
  return Math.round(PARK.fenceCostBase * Math.pow(PARK.fenceCostGrowth, fence - 1))
}

export function parkLevelCost(level: number): number | null {
  if (level >= PARK.maxParkLevel) return null
  return PARK.parkLevelCost[level] ?? null
}

/** (L5·37) Los fijados son recintos: el de una Pradera Mixta va a nombre de la primera de la pareja, y una sola vez. */
function foldPins(s: ParkState): void {
  s.pinned = s.pinned.map((id) => hostIn(s.meadows, id)).filter((id, i, l) => l.indexOf(id) === i)
}

/** Ancho del Laboratorio de Incubación, al principio del parque. */
export const LAB_WIDTH: number = PARK_MAP.lab

/** (L4·38) x donde empieza la poza de un recinto mixto que ocupa de `left` a `right`. */
export function poolLeft(left: number, right: number): number {
  return left + (right - left) * AMPHIBIAN.shore
}

export class ParkSystem implements SocialHost {
  /** (F4·36) Conservación Pura: bienestar extra en todos los recintos. */
  welfareBonus = 0
  /** (L3·18) Penalización de bienestar por mal tiempo (ya reducida por la Cúpula; la fija GameWorld). */
  weatherPenalty = 0
  /** (L3·17) Esqueletos expuestos en el Museo (más VIPs). */
  museum = 0
  /** (L5·2) Minerales expuestos en el Ala de Mineralogía, un bit por cada uno, y cuántos son. */
  minerals = 0
  mineralCount = 0
  /** (L5·10) Qué hay en cada pedestal de la plaza, y si hay algo (lo fija GameWorld). */
  honour: readonly (PieceId | null)[] = []
  honoured = false
  /** (L4·12) Pasiva de la Bio-Ingeniera: producción de suministros. */
  supplyMult = 1
  /** (L4·71, 78 y 79) Mejoras permanentes que fija GameWorld: tope de suministros, consumos, incidentes, cría y propinas. */
  supplyCap: number = SUPPLIES.cap
  /** (L5·44) Rama del Cladograma que expone el Museo esta semana (null si está cerrado; la fija GameWorld). */
  exhibit: CladeId | null = null
  /** (L4·71) Hay Centro de I+D en el recorrido. */
  rnd = false
  powerUse = 1
  foodUse = 1
  incidentRate = 1
  breedBonus = 0
  tipBonus = 0
  /** (L3·23) Festivales: ritmo de cría natural y atractivo nocturno. */
  bondMult = 1
  nightAppealMult = 1
  readonly walkers: ParkWalker[] = []
  /** Especies del parque en el orden de sus recintos, y el plano completo (con sus tramos de paso). */
  private readonly shown: SpeciesId[] = []
  private plotList: readonly Plot[] = []
  private readonly plotById = new Map<SpeciesId, Plot>()
  private readonly order = new Map<SpeciesId, number>()
  private mapDirty = true
  private mapSig = -1
  /** Cambia cada vez que el plano se rehace: el dibujo sabe así cuándo repintar. */
  mapRev = 0
  readonly camera = new ParkCamera()
  /** Paseo automático de la cámara (Ajustes). */
  touring = true
  /** Salpicaduras del Oceanario (pool fijo), público en pie (s) y dónde empezó la ola. */
  readonly splashes: readonly Splash[] = Array.from({ length: 6 }, () => ({ x: 0, t: 99, size: 0 }))
  cheer = 0
  cheerX = 0
  /** Función del Oceanario: segundos que quedan (0 = no hay), en qué laguna y cuenta atrás hasta la siguiente. */
  showLeft = 0
  showPlot: Plot | null = null
  private showTimer: number = DISTRICTS.showFirst
  private showTurn = 0
  /** (L2·40) Diorama Pacífico: no se abren incidentes nuevos. */
  quiet = false
  incident: Incident | null = null
  /** Emergencia de contención en curso: qué especie falta de su recinto y cuál de sus paseantes es. */
  private awayId: SpeciesId | null = null
  private awayIndex = 0
  /** (L5·40) Número de su hoja de vida. */
  private awayLife = 0
  width = 1280
  private readonly out: ParkOutcome[] = []
  /** La plantilla cambió (llegada, carga, ancho): reconstruir paseantes en el próximo paso. */
  private rosterDirty = true
  /** (8) Visitantes con perfil (pool fijo). */
  readonly visitors: readonly Visitor[] = Array.from({ length: VISITORS.pool }, () => ({
    active: false, profile: 'family' as VisitorProfile, x: 0, dir: 1 as 1 | -1, react: 0, cooldown: 0, phase: 0, post: NaN, pose: 0,
  }))
  /** (L5·43) Centro del Mirador (px del parque; NaN = sin construir) y espera hasta que pose alguien más. */
  viewX = NaN
  private poseWait = 0
  private incidentRoll = 0
  /** (18) Genoma (lo asigna GameWorld). */
  genome: GenomeSystem | null = null
  /** (14, 20) Contexto de etología. */
  private night = false
  /** El Parque está a la vista y en calma. */
  private open = false
  private raining = false
  private shakeAll = false
  private readonly sceneTimer: Record<SpeciesId, number> = perSpecies(() => 0)

  /** (L4·61) Distrito temático de cada recinto que forma parte de uno. */
  private readonly themes = new Map<SpeciesId, DistrictId>()
  private readonly themeHeads = new Set<SpeciesId>()
  private themesDirty = true
  /** (L4·62) Juegos de la guardería y su tramo del parque (null si no se ha construido). */
  readonly nursery: NurserySystem
  /** (L4·66) Familia más pedida en la encuesta de la semana (la fija GameWorld). */
  survey: DinoFamily | null = null
  /** (L4·63) Segundos que tarda ahora en resolverse solo un incidente. */
  autoSeconds: number = PARK.incidentAutoSeconds

  private readonly combat: ParkCombatBonuses = newParkCombatBonuses()
  private readonly combatRaw: ParkCombatBonuses = newParkCombatBonuses()
  /** (Extra·5) Vínculo con los animales. */
  readonly care: CareSystem
  private readonly careOut: CareOutcome[] = []

  /** Azar de la vida social y del carácter: el suyo, para no mover las tiradas de los demás. */
  private readonly whim: Rng = mulberry(0x3117)
  /** (L5·31, 32, 35) Carácter, saludos entre recintos y marcha tras el líder. */
  readonly social: SocialLife = new SocialLife(this, this.whim)
  /** (L5·41, 42) Hora de Comida y visita guiada a pie, con el mismo azar aparte. */
  readonly meals: MealShow = new MealShow(this.whim)
  readonly guide: GuidedTour = new GuidedTour(this.whim)
  /** (L5·34) Día local de hoy (0 hasta que lo dice GameWorld) y especies que celebran un aniversario. */
  today = 0
  private readonly feasts = new Set<SpeciesId>()

  constructor(public state: ParkState, private readonly rng: Rng) {
    this.care = new CareSystem(rng, this.whim)
    this.nursery = new NurserySystem(rng, this.whim)
  }

  /** (F4·35) Especie enfocada desde la vista de plano: la cámara va a su recinto. */
  focus: SpeciesId | null = null

  setFocus(id: SpeciesId | null): void {
    this.focus = id && this.state.enclosures[id] ? id : null
    if (this.focus) this.lookAt(this.focus)
  }

  /** Tras cargar una partida: el plano y la plantilla de paseantes se rehacen. */
  markRosterDirty(): void {
    this.rosterDirty = true
    this.mapDirty = true
    this.themesDirty = true
  }

  enclosure(id: SpeciesId): EnclosureState | undefined {
    return this.state.enclosures[id]
  }

  /**
   * (Combate F3) Bonos permanentes del Parque al escuadrón, ya suavizados: la suma de todas las especies pasa por una
   * curva de rendimiento decreciente (`PARK_COMBAT_CAPS.park`). Cada especie y cada nivel de recinto sigue sumando,
   * pero ningún bono llega a su tope. Devuelve un objeto reutilizado (no guardarlo).
   */
  getParkCombatBonuses(): ParkCombatBonuses {
    return softenPark(this.getParkCombatBonusesRaw(), this.combat)
  }

  /**
   * La suma bruta, sin la curva (pruebas y ayudas de la interfaz): cada especie aporta según rareza, nivel de
   * cerca/tanque, Vínculo y bienestar (≥95 % → 115 %, 75–94 % → 100 %, <75 % → 60 %; nunca negativo), repartido por
   * plano corporal y dieta. Objeto reutilizado.
   */
  getParkCombatBonusesRaw(): ParkCombatBonuses {
    const b = this.combatRaw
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
      const v = (PARK_COMBAT.rarity[RARITIES.indexOf(def.rarity)] ?? 0) * (1 + PARK_COMBAT.perFence * (en.fence - 1)) * eff * (bondLevel(en.trust) >= CARE.squadLevel ? CARE.squadMult : 1)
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
  addDino(id: SpeciesId, rare: boolean, morph: MorphId = 'normal', baby = false, region: RegionId | null = null, pair: Pair | null = null, from: Origin = baby ? 'lab' : 'before'): void {
    let e = this.state.enclosures[id]
    if (e) {
      e.count++
      if (rare) e.rare++
    } else {
      e = newEnclosure(rare, SPECIES[id].diet === 'swimmer' ? 'water' : AMPHIBIOUS.has(id) ? 'swamp' : 'plains')
      this.state.enclosures[id] = e
      this.mapDirty = true
    }
    const mi = SPECIAL_MORPHS.indexOf(morph)
    if (mi >= 0) e.morphs[mi] = (e.morphs[mi] ?? 0) + 1
    if (region) e.regions[REGION_IDS.indexOf(region)] = (e.regions[REGION_IDS.indexOf(region)] ?? 0) + 1
    // (L5·4) Cría dirigida: queda apuntada con sus progenitores y su generación.
    const gen = pair ? recordBirth(e.kin, { morph, region }, pair, nextGen(e.kin, pair)).gen : 1
    e.gen = Math.max(e.gen, gen)
    enroll(e.life, { morph, region, rare }, { day: this.today, from, gen })
    if (baby) {
      e.babies++
      e.babyAge = 0
    }
    this.rosterDirty = true
  }

  /** (L5·4) Adultos del recinto agrupados por su aspecto, repartidos igual que los que pasean. */
  adultProfiles(id: SpeciesId): readonly Profile[] {
    const e = this.enclosure(id)
    const out: Profile[] = []
    if (!e) return out
    // (L5·40) Con una hoja por individuo se sabe quién es quién; si hay más, de lo que dicen las cuentas.
    if (e.count <= LIFE.keep) {
      for (const r of this.herd(id).adults) {
        const { morph, region } = unpackLife(r)
        const same = out.find((p) => p.morph === morph && p.region === region)
        if (same) same.n++
        else out.push({ morph, region, n: 1 })
      }
      return out
    }
    const n = Math.max(0, e.count - e.babies)
    const regional = Math.min(n, e.regions.reduce((a, b) => a + b, 0))
    let idx = 0
    let left = e.morphs[0] ?? 0
    for (let i = 0; i < n; i++) {
      while (idx < SPECIAL_MORPHS.length && left <= 0) left = e.morphs[++idx] ?? 0
      const morph = SPECIAL_MORPHS[idx] ?? 'normal'
      left--
      const region = regionAt(e, n - 1 - i, regional)
      const same = out.find((p) => p.morph === morph && p.region === region)
      if (same) same.n++
      else out.push({ morph, region, n: 1 })
    }
    return out
  }

  /** (16) Individuos con algún morfo especial. */
  static morphCount(e: EnclosureState): number {
    let n = 0
    for (const v of e.morphs) n += v
    return n
  }

  /** (16, L4·51–52) Atractivo extra de los morfos (el mítico vale más) y de las adaptaciones regionales. */
  static oddityAppeal(e: EnclosureState): number {
    let n = 0
    for (let i = 0; i < e.morphs.length; i++) n += (e.morphs[i] ?? 0) * (SPECIAL_MORPHS[i] === 'amber_crystal' ? MORPHS.crystalAppeal : MORPHS.appeal)
    for (const r of e.regions) n += r * MORPHS.regionAppeal
    return n
  }

  /** (L4·54) Especies del Parque con un rasgo (las de una isla o de una familia, si se pide). */
  traitCount(trait: TraitId, biome: BiomeId | null = null, family: ReturnType<typeof vocalFamily> | null = null): number {
    const g = this.genome
    if (!g) return 0
    let n = 0
    for (const id of SPECIES_IDS) {
      if (!this.state.enclosures[id] || !g.has(id, trait)) continue
      if (biome !== null && SPECIES[id].biome !== biome) continue
      if (family !== null && vocalFamily(id) !== family) continue
      n++
    }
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
    // (L5·37) En una Pradera Mixta la cerca es una sola.
    const m = this.mateOf(id)
    const o = m === null ? undefined : this.state.enclosures[m]
    if (o) o.fence = Math.max(o.fence, e.fence)
    return true
  }

  /** (F3·29) Cambia el hábitat del recinto (el coste lo cobra GameWorld). */
  setHabitat(id: SpeciesId, h: HabitatId): boolean {
    const e = this.state.enclosures[id]
    if (!e || e.habitat === h) return false
    e.habitat = h
    const m = this.mateOf(id)
    const o = m === null ? undefined : this.state.enclosures[m]
    if (o) o.habitat = h
    this.themesDirty = true
    return true
  }

  // ---------------------------------------------------------------- (L4·61–66) santuario avanzado

  /** Recorre los recintos en orden y agrupa los seguidos que comparten hábitat preferido y ya lo tienen puesto. */
  private refreshThemes(): void {
    this.themesDirty = false
    this.themes.clear()
    this.themeHeads.clear()
    const list = this.exhibited()
    let from = 0
    for (let i = 1; i <= list.length; i++) {
      const a = list[i - 1] as SpeciesId
      const b = list[i]
      if (b !== undefined && this.habitatMatches(a) && this.habitatMatches(b) && districtId(a) === districtId(b)) continue
      if (i - from >= THEME.min) {
        for (let k = from; k < i; k++) this.themes.set(list[k] as SpeciesId, districtId(a))
        this.themeHeads.add(list[from] as SpeciesId)
      }
      from = i
    }
  }

  /** (L4·61) Distrito temático al que pertenece un recinto, o null. */
  districtOf(id: SpeciesId): DistrictId | null {
    // Antes el plano: si cambió, `exhibited` ya marca los distritos para rehacerlos.
    this.plots()
    if (this.themesDirty) this.refreshThemes()
    return this.themes.get(id) ?? null
  }

  /** ¿Es el primer recinto de su distrito? (allí va el letrero grande) */
  isDistrictHead(id: SpeciesId): boolean {
    return this.districtOf(id) !== null && this.themeHeads.has(id)
  }

  /** Distritos formados ahora mismo. */
  get districtCount(): number {
    this.plots()
    if (this.themesDirty) this.refreshThemes()
    return this.themeHeads.size
  }

  /** (L4·62) Crías que aún están en sus primeros minutos (cero sin guardería). */
  static newborns(e: EnclosureState): number {
    return e.babies > 0 && e.babyAge < NURSERY.seconds ? e.babies : 0
  }

  /** (L4·62) ¿Hay crías recién nacidas con la guardería abierta? */
  get nurseryBusy(): boolean {
    if (!this.state.nursery) return false
    for (const id of SPECIES_IDS) {
      const e = this.state.enclosures[id]
      if (e && ParkSystem.newborns(e) > 0) return true
    }
    return false
  }

  /** (L4·62) Crías de esa especie que están jugando en la guardería (las del aire y el mar se quedan en su recinto). */
  private inCrib(id: SpeciesId, e: EnclosureState): number {
    return this.state.nursery && kindOf(id) === 'land' ? ParkSystem.newborns(e) : 0
  }

  /** (L4·62) Especies con crías en la guardería, hasta llenar `out` (para el corralito del Safari). Devuelve cuántas. */
  cribSpecies(out: SpeciesId[], max: number): number {
    out.length = 0
    for (const id of SPECIES_IDS) {
      const e = this.state.enclosures[id]
      if (e && out.length < max && this.inCrib(id, e) > 0) out.push(id)
    }
    return out.length
  }

  /** (L4·63) Vacuna un recinto: sin incidentes durante unas horas. */
  vaccinate(id: SpeciesId): boolean {
    const e = this.state.enclosures[id]
    if (!e || !this.state.clinic) return false
    e.vaccine = CLINIC.vaccineSeconds
    return true
  }

  /** (L4·64) Recintos que se pueden fijar: dos más con la Reserva Patrimonio Mundial. */
  get maxPins(): number {
    return this.state.level >= SUMMIT.heritageLevel ? SUMMIT.pinsHeritage : SUMMIT.pins
  }

  // ---------------------------------------------------------------- (L5·37) Pradera Mixta

  /** Con quién comparte recinto, o null. */
  mateOf(id: SpeciesId): SpeciesId | null {
    return mateIn(this.state.meadows, id)
  }

  /** Especies del parque con las que podría compartir recinto ahora mismo. */
  meadowOptions(id: SpeciesId): SpeciesId[] {
    const st = this.state
    if (!st.enclosures[id] || !isPeacefulHerbivore(id) || this.mateOf(id) !== null || st.meadows.length >= MEADOW.max) return []
    return SPECIES_IDS.filter((o) => st.enclosures[o] && canShare(id, o) && this.mateOf(o) === null)
  }

  /** Px de recorrido que ahorra compartir recinto. */
  meadowSaving(id: SpeciesId, mate: SpeciesId): number {
    const a = plotWidth(id)
    const b = plotWidth(mate)
    return a + b + PARK_MAP.trail - sharedWidth(a, b)
  }

  /** Quita la cerca que las separa: un solo recinto, con la mejor cerca de las dos y el hábitat que prefieren si alguna ya lo tenía. */
  joinMeadow(id: SpeciesId, mate: SpeciesId): boolean {
    const a = this.state.enclosures[id]
    const b = this.state.enclosures[mate]
    if (!a || !b || !this.meadowOptions(id).includes(mate)) return false
    this.state.meadows.push([id, mate])
    a.fence = b.fence = Math.max(a.fence, b.fence)
    const best = preferredHabitat(id)
    a.habitat = b.habitat = a.habitat === best || b.habitat === best ? best : a.habitat
    foldPins(this.state)
    this.markRosterDirty()
    return true
  }

  /** Vuelve a levantar la cerca: cada una a su recinto. */
  splitMeadow(id: SpeciesId): boolean {
    const i = this.state.meadows.findIndex((p) => p[0] === id || p[1] === id)
    if (i < 0) return false
    this.state.meadows.splice(i, 1)
    this.markRosterDirty()
    return true
  }

  /** (L4·68) Fijado de su mismo parque que quedaría al otro lado al moverlo, o null si ya está en el borde. */
  pinNeighbor(id: SpeciesId, dir: -1 | 1): SpeciesId | null {
    id = hostIn(this.state.meadows, id)
    const row = this.state.pinned.filter((o) => kindOf(o) === kindOf(id))
    const i = row.indexOf(id)
    return i < 0 ? null : (row[i + dir] ?? null)
  }

  /** (L4·68) Mueve un recinto fijado un puesto a la izquierda o a la derecha dentro de su parque. */
  movePin(id: SpeciesId, dir: -1 | 1): boolean {
    id = hostIn(this.state.meadows, id)
    const other = this.pinNeighbor(id, dir)
    if (other === null) return false
    const pins = this.state.pinned
    const a = pins.indexOf(id)
    const b = pins.indexOf(other)
    pins[a] = other
    pins[b] = id
    this.markRosterDirty()
    return true
  }

  /** (L4·66) ¿Es de la familia más pedida esta semana? */
  inDemand(id: SpeciesId): boolean {
    return this.survey !== null && vocalFamily(id) === this.survey
  }

  /** (L4·66) Recintos en exhibición de esa familia. */
  get demandCount(): number {
    let n = 0
    for (const id of SPECIES_IDS) if (this.state.enclosures[id] && this.inDemand(id)) n++
    return n
  }

  /** (L4·62) Crías que juegan ahora en la guardería. */
  get newbornCount(): number {
    let n = 0
    for (const id of SPECIES_IDS) {
      const e = this.state.enclosures[id]
      if (e) n += this.inCrib(id, e)
    }
    return n
  }

  /** x donde empieza el paseo del público. */
  get promenadeFrom(): number {
    return LAB_WIDTH + 4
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
    // (L4·62) Con guardería, las recién nacidas no aprietan el recinto.
    w -= Math.max(0, e.count - (this.state.nursery ? ParkSystem.newborns(e) : 0) - 1) * PARK.crowdingPenalty
    if (this.districtOf(id) !== null) w += THEME.welfare
    const g = this.genome
    // (18) Escamas Resilientes: menos penalización por cerca insuficiente; Instinto Social: compañía.
    const fenceK = g && g.has(id, 'resilient') ? 1 - GENOME.resilient : 1
    if (e.fence < def.fenceReq) w -= PARK.underFencePenalty * (def.fenceReq - e.fence) * fenceK
    if (g && g.has(id, 'social') && e.count >= 2) w += GENOME.social
    // (L4·54) Anfibio: con lluvia, está en su elemento.
    if (g && this.raining && g.has(id, 'amphibian')) w += LAB.amphibianWelfare
    // (L2·32) Bono de Manada (compensa el hacinamiento) y (L2·36) enriquecimiento.
    if (this.isHerd(id)) w += SOCIAL.herdWelfare
    if (e.enrich) w += ENRICH.welfare
    if (e.aerial) w += AERIAL.welfare
    if (e.flora > 0) w += GROVE.welfare
    // (Extra·5) Un animal que confía vive más tranquilo.
    w += bondLevel(e.trust) * CARE.welfarePerLevel
    // (5) Vecinos: herbívoros pacíficos juntos están más tranquilos; carnívoros rivales se inquietan.
    if (this.peacefulNeighbor(id)) w += SOCIAL.peacefulNeighbor
    if (this.rivalNeighbor(id) !== null) w -= SOCIAL.rivalPenalty
    // (L3·10) Instinto de Manada: un vecino con el rasgo tranquiliza al recinto.
    if (g && (this.neighborHas(id, -1, 'pack') || this.neighborHas(id, 1, 'pack'))) w += LAB.packWelfare
    // (6) Sin suministros, el bienestar objetivo baja (nunca mueren ni enferman).
    if (this.shortOf(id)) w -= SUPPLIES.shortagePenalty
    if (e.habitat === preferredHabitat(id)) w += HABITAT.welfareBonus
    if (e.reinforced > 0) w += CONTAINMENT_EMERGENCY.reinforced.welfare
    w += this.welfareBonus
    w -= this.weatherPenalty
    return Math.max(5, Math.min(100, w))
  }

  /** Vecino inmediato, dentro del mismo parque, a la izquierda (-1) o a la derecha (+1). */
  private neighbor(id: SpeciesId, side: -1 | 1): SpeciesId | null {
    const shown = this.exhibited()
    const i = this.order.get(id)
    const n = i === undefined ? undefined : shown[i + side]
    return n !== undefined && kindOf(n) === kindOf(id) ? n : null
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
      if (k === 'power') use += SUPPLIES.powerPerEnclosure * this.powerUse
      else if (ParkSystem.foodOf(id) === k) {
        const eff = this.genome && this.genome.has(id, 'efficient') ? 1 - GENOME.efficient : 1
        use += e.count * (k === 'forage' ? SUPPLIES.foragePerDino : SUPPLIES.proteinPerDino) * eff * this.foodUse
      }
    }
    this.rate.prod = prod
    this.rate.use = use
    return this.rate
  }
  private readonly rate = { prod: 0, use: 0 }

  /** Avanza los suministros `seconds`. */
  private advanceSupplies(seconds: number): void {
    for (const k of SUPPLY_IDS) {
      const r = this.supplyRate(k)
      const v = this.state.supplies[k] + ((r.prod - r.use) / 60) * seconds
      this.state.supplies[k] = Math.max(0, Math.min(Math.max(this.supplyCap, this.state.supplies[k]), v))
    }
  }

  /** Compra un lote; devuelve el coste o 0 si ya está lleno. */
  restock(k: SupplyId): number {
    const room = this.supplyCap - this.state.supplies[k]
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
    const morphs = 1 + ParkSystem.oddityAppeal(e)
    const g = this.genome
    const gene = g ? (1 + (g.purity(id) >= 75 ? GENOME.appealAt75 : 0) + (g.has(id, 'bright') ? GENOME.brightAppeal : 0)) : 1
    // (L3·10/14) Bioluminiscente de noche y linaje por generaciones.
    const glow = g && this.night && g.has(id, 'glow') ? 1 + LAB.bioluminescentNight : 1
    const lineage = 1 + ParkSystem.lineageBonus(e)
    const bond = 1 + CARE.appealPerLevel * bondLevel(e.trust)
    // (L3·23) Safari Nocturno: más atractivo de noche.
    const night = this.night ? this.nightAppealMult : 1
    // (L4·61) Distrito temático.
    const theme = this.districtOf(id) !== null ? 1 + THEME.appeal : 1
    const garden = (e.aerial ? 1 + AERIAL.appeal : 1) * groveAppeal(id, e.flora)
    // (L5·37) Ecosistema Vivo.
    const living = this.mateOf(id) !== null ? 1 + MEADOW.appeal : 1
    return def.appeal * crowd * rareBonus * herd * babies * alpha * morphs * gene * glow * lineage * bond * night * theme * garden * living * (0.4 + 0.6 * (e.welfare / 100))
  }

  /** Fondos por minuto sin multiplicadores externos (racha, Pomodoro, habilidades). */
  baseFundsPerMinute(): number {
    let appeal = 0
    let n = 0
    for (const id of SPECIES_IDS) {
      if (!this.state.enclosures[id]) continue
      appeal += this.appeal(id) * (this.inDemand(id) ? 1 + SURVEY.funds : 1) * (exhibits(this.exhibit, id) ? 1 + EXHIBITION.bonus : 1)
      n++
    }
    if (n === 0) return 0
    const variety = 1 + PARK.varietyBonus * (n - 1)
    const level = 1 + PARK.parkLevelBonus * (this.state.level - 1)
    // (L5·43) Las fotos del Mirador corren de mano en mano.
    return appeal * PARK.fundsPerAppealMinute * variety * level * (this.state.viewpoint ? 1 + VIEWPOINT.funds : 1)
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

  /** Se escapa uno de los adultos de esa especie: deja su sitio vacío y copia su aspecto en `look`. */
  escapee(id: SpeciesId, look: ParkLook): void {
    this.rebuildWalkers()
    let adults = 0
    for (const w of this.walkers) if (w.species === id && !w.baby) adults++
    this.awayId = id
    this.awayIndex = Math.floor(this.rng() * Math.max(1, adults))
    look.rare = look.female = false
    look.morph = 'normal'
    look.region = null
    look.stage = 'adult'
    look.patternSeed = 0
    look.x = look.homeX = this.zoneCenter(id)
    this.awayLife = 0
    const w = this.markAway()
    this.awayLife = w?.life ?? 0
    if (!w) return
    look.rare = w.rare
    look.morph = w.morph
    look.region = w.region
    look.stage = w.stage
    look.female = w.female
    look.patternSeed = w.patternSeed
    look.x = look.homeX = w.x
    // Lo que pedía o estaba haciendo queda para otro momento.
    w.wish = w.care = 'none'
    w.act = 'none'
    w.bubble = 'none'
  }

  /** El fugado ya está en su recinto: sigue desde donde ha entrado (`x`). */
  comeHome(x: number): void {
    this.awayId = null
    for (const w of this.walkers) {
      if (!w.out) continue
      w.out = false
      w.x = Math.min(w.maxX, Math.max(w.minX, x))
      w.dir = -1
      w.pose = 'walk'
      w.goal = NaN
      w.timer = 3
    }
  }

  /** Con uno fuera, los demás se retiran a su refugio, cada uno hacia la linde que tiene más cerca. */
  private tuck(w: ParkWalker, dt: number): void {
    if (w.tucked >= 1) return
    w.phase += dt
    w.act = 'none'
    w.wish = w.care = 'none'
    w.bubble = 'none'
    w.goal = NaN
    w.pose = 'walk'
    w.timer = 0.5
    w.perchY = -1
    w.settle = Math.max(0, w.settle - dt * 2)
    w.dir = w.x * 2 >= w.minX + w.maxX ? 1 : -1
    w.x = Math.min(w.maxX, Math.max(w.minX, w.x + w.dir * SPECIES[w.species].walkSpeed * 1.6 * dt))
    w.tucked = Math.min(1, w.tucked + dt / DISTRICTS.tuckSeconds)
  }

  /** Marca al paseante que está fuera (también tras rehacer la plantilla). */
  private markAway(): ParkWalker | null {
    if (this.awayId === null) return null
    let i = 0
    let last: ParkWalker | null = null
    for (const w of this.walkers) {
      if (w.species !== this.awayId || w.baby) continue
      last = w
      // Una vez que se sabe quién es, por su hoja: que la plantilla cambie no lo cambia por otro.
      if (this.awayLife > 0 ? w.life === this.awayLife : i++ === this.awayIndex) break
    }
    if (last) last.out = true
    return last
  }

  /** Perímetro Reforzado: el recinto reparado queda mejor que antes durante un rato. */
  reinforce(id: SpeciesId): void {
    const e = this.state.enclosures[id]
    if (!e) return
    const c = CONTAINMENT_EMERGENCY.reinforced
    if (e.reinforced <= 0) e.welfare = Math.min(100, e.welfare + c.welfare)
    e.reinforced = c.seconds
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
    if (inc.kind === 'generator') this.state.supplies.power = Math.max(this.state.supplies.power, this.supplyCap * 0.3)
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
    const safe = (id: SpeciesId): boolean => (this.state.enclosures[id]?.vaccine ?? 0) > 0
    // (L2·31) Tormenta: asusta a los herbívoros grandes en exhibición.
    if (raining && r < INCIDENTS.stormChancePerSecond * this.incidentRate * dt) {
      const big = shown.find((id) => !safe(id) && SPECIES[id].diet === 'herbivore' && (SPECIES[id].size === 'large' || SPECIES[id].size === 'huge'))
      if (big) return this.openIncident('storm', big)
    }
    if (r < INCIDENTS.maintenanceChancePerSecond * this.incidentRate * dt && !safe(pick)) {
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
      const crib = this.inCrib(id, e)
      e.babyAge += dt
      // Crece o deja la guardería y vuelve con los suyos.
      if (ParkSystem.babyStage(e) !== before || this.inCrib(id, e) !== crib) this.rosterDirty = true
      if (e.babyAge >= BREEDING.growAfter) {
        e.babies = 0
        e.babyAge = 0
        this.rosterDirty = true
      }
    }
    if (e.egg >= 0) {
      e.egg -= dt
      if (e.egg <= 0) {
        this.naturalHatch(e)
        this.out.push({ type: 'naturalHatch', species: id })
      }
      return
    }
    if (e.count < 2 || e.count >= BREEDING.maxCount || e.welfare < BREEDING.minWelfare) {
      e.bond = Math.max(0, e.bond - dt)
      return
    }
    e.bond += dt * (this.bondMult + this.breedBonus) * (bondLevel(e.trust) >= CARE.breedLevel ? CARE.breedMult : 1)
    if (e.bond >= BREEDING.layAfter) {
      e.bond = 0
      e.egg = BREEDING.hatchAfter
      this.out.push({ type: 'naturalEgg', species: id })
    }
  }

  private naturalHatch(e: EnclosureState): void {
    e.egg = -1
    e.count++
    e.babies++
    e.babyAge = 0
    // (L3·14) La cría registra su generación: una más que la más alta del recinto.
    e.gen = Math.min(99, e.gen + 1)
    // (L5·4) Sus padres son los dos primeros adultos que se ven en el recinto.
    const id = SPECIES_IDS.find((s) => this.state.enclosures[s] === e)
    const adults = id ? this.adultProfiles(id) : []
    const mom = adults[0]
    const dad = mom && mom.n > 1 ? mom : adults[1] ?? mom
    if (mom && dad) recordBirth(e.kin, PLAIN, pairFrom(e.kin, mom, dad, e.babies - 1), e.gen)
    enroll(e.life, { ...PLAIN, rare: false }, { day: this.today, from: 'born', gen: e.gen })
    this.state.naturalHatched++
    this.rosterDirty = true
  }

  /** Los nidos tampoco esperan a nadie: especies cuyo huevo se abrió en `seconds` de ausencia, a ritmo de reposo. */
  nestsAway(seconds: number): readonly SpeciesId[] {
    const born: SpeciesId[] = []
    for (const id of SPECIES_IDS) {
      const e = this.enclosure(id)
      if (!e || e.egg < 0) continue
      e.egg -= seconds * INCUBATOR.restRate
      if (e.egg > 0) continue
      this.naturalHatch(e)
      born.push(id)
    }
    return born
  }

  /** Avanza `dt` s. Devuelve los fondos ganados en el paso por `fundsOut[0]` y los sucesos. */
  update(dt: number, step: ParkStep, fundsOut: number[]): readonly ParkOutcome[] {
    this.out.length = 0
    if (this.raining && !step.raining) this.shakeAll = true
    if (!this.raining && step.raining) this.takeCover()
    this.raining = step.raining
    this.night = step.night
    this.open = step.open && !this.quiet
    this.advanceSupplies(dt)
    for (const id of SPECIES_IDS) {
      const e = this.state.enclosures[id]
      if (!e) continue
      const target = this.targetWelfare(id, step.vetPower)
      const drift = PARK.welfareDrift * dt
      e.welfare = e.welfare < target ? Math.min(target, e.welfare + drift) : Math.max(target, e.welfare - drift)
      if (e.reinforced > 0) e.reinforced = Math.max(0, e.reinforced - dt)
      if (e.vaccine > 0) e.vaccine = Math.max(0, e.vaccine - dt)
      else if (!this.incident && !this.quiet && SPECIES[id].diet === 'carnivore' && e.welfare < PARK.incidentWelfare && this.rng() < PARK.incidentChancePerSecond * this.incidentRate * dt) {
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
    // (L4·63) Con la Clínica, el equipo tarda un 30 % menos.
    this.autoSeconds = (PARK.incidentAutoSeconds / (1 + PARK.rangerAutoPerPower * Math.max(0, step.rangerPower))) * (this.state.clinic ? CLINIC.autoMult : 1)
    if (this.incident) {
      const inc = this.incident
      inc.time += dt
      const e = this.state.enclosures[inc.species]
      const calm = this.genome && this.genome.has(inc.species, 'docile') ? 1 - GENOME.docile : 1
      if (e && inc.kind !== 'breach') e.welfare = Math.max(5, e.welfare - INCIDENTS.drainPerSecond * calm * dt)
      // (F5·38) El Guardabosques acude antes que nadie: cuanto más fuerte, antes lo resuelve solo.
      if (inc.time >= this.autoSeconds) this.resolveIncident(false)
    }
    this.updateVisitors(dt, step.stars)
    const visitors = 1 + REPUTATION.fundsPerStar * step.stars
    const funds = (this.baseFundsPerMinute() / 60) * dt * step.fundsMult * visitors
    this.state.fundsEarned += funds
    fundsOut[0] = funds
    this.camera.update(dt, this.worldWidth, this.width, this.touring, this.nextStop)
    this.updateWalkers(dt)
    this.updateShow(dt)
    this.programme(dt, step.open)
    this.care.update(dt, this, step.open && !this.quiet, this.careOut)
    this.flushCare()
    return this.out
  }

  /** (L5·41, 42, 50) Lo que hay hoy en el programa del Parque: la comida, la visita guiada y las Puertas Abiertas. */
  private programme(dt: number, open: boolean): void {
    if (open && this.state.openDoors > 0) this.state.openDoors = Math.max(0, this.state.openDoors - dt)
    const id = this.meals.plot?.id ?? null
    const stage = this.meals.update(dt, this, open)
    if (stage !== null) {
      const species = stage === 'start' ? this.meals.plot?.id ?? null : id
      if (species !== null) this.out.push({ type: 'meal', stage, species, tips: Math.round(this.meals.tips) })
      // Si la cámara iba paseando, se queda a verlo.
      if (stage === 'start' && species !== null && this.touring) this.lookAt(species, MEAL.seconds + 3)
    }
    const pay = this.guide.update(dt, this, open)
    if (pay) {
      this.state.guided++
      this.state.tips += pay.amount
      this.out.push({ type: 'guide', stop: pay.stop, amount: pay.amount, x: pay.x })
    }
  }

  /** (L5·50) Abre las puertas: guirnaldas y más visitantes durante cinco minutos. */
  openDoors(): void {
    // Si ya había fiesta, se alarga sin que las guirnaldas se descuelguen y vuelvan a subir.
    this.state.openDoors = OPEN_DAYS.seconds - this.openLevel * OPEN_DAYS.fade
  }

  /** (L5·50) Cuánto de colgadas están las guirnaldas (0–1): entran y se van poco a poco. */
  get openLevel(): number {
    const left = this.state.openDoors
    return left <= 0 ? 0 : Math.min(1, left / OPEN_DAYS.fade, (OPEN_DAYS.seconds - left) / OPEN_DAYS.fade)
  }

  get isOpenDay(): boolean {
    return this.state.openDoors > 0
  }

  /** ¿Falta alguien de ese recinto por una emergencia de contención? */
  isAway(id: SpeciesId): boolean {
    return this.awayId === id
  }

  /** (L5·45) Quién luce en el escaparate de la Tienda de Fósiles: tu Favorito, si hay tienda y vive en el Parque. */
  get showcase(): SpeciesId | null {
    const f = this.state.favorite
    return f !== null && this.state.shop > 0 && this.state.enclosures[f] ? f : null
  }

  resize(width: number): void {
    if (width === this.width) return
    this.width = width
    this.mapDirty = true
  }

  // ---------------------------------------------------------------- plano y cámara

  /** Plano del parque, de izquierda a derecha. Se rehace solo al cambiar lo que lo define. */
  plots(): readonly Plot[] {
    const st = this.state
    const sig = st.level * 16 + (st.cafe > 0 ? 1 : 0) + (st.shop > 0 ? 2 : 0) + (this.museum > 0 ? 4 : 0) + (st.nursery ? 8 : 0) + (this.rnd ? 1024 : 0) + (this.minerals !== 0 ? 2048 : 0) + (this.honoured ? 4096 : 0) + (st.viewpoint ? 8192 : 0)
    if (this.mapDirty || sig !== this.mapSig) this.remap(sig)
    return this.plotList
  }

  /** (L4·95) Aparte de `plots`, que se consulta miles de veces por segundo: con los cierres de aquí dentro pedía memoria en cada una. */
  private remap(sig: number): void {
    const st = this.state
    this.mapDirty = false
    this.mapSig = sig
    this.mapRev++
    this.rosterDirty = true
    const before = this.plotList
    this.plotList = buildMap({
      species: SPECIES_IDS.filter((id) => st.enclosures[id]), pinned: st.pinned, meadows: st.meadows, level: st.level,
      cafe: st.cafe > 0, shop: st.shop > 0, museum: this.museum > 0, minerals: this.minerals !== 0, honour: this.honoured, viewpoint: st.viewpoint, nursery: st.nursery, rnd: this.rnd, view: this.width,
    })
    this.shown.length = 0
    this.plotById.clear()
    this.order.clear()
    for (const p of this.plotList) for (const id of [p.id, p.mate]) if (id !== null) {
      this.order.set(id, this.shown.length)
      this.shown.push(id)
      this.plotById.set(id, p)
    }
    this.themesDirty = true
    const crib = this.plotList.find((p) => p.kind === 'nursery')
    if (crib) this.nursery.place(crib.left, crib.right)
    const plaza = st.viewpoint ? this.plotList.find((p) => p.kind === 'plaza') : undefined
    this.viewX = plaza ? plaza.left + viewSpot(plaza.right - plaza.left, st.cafe > 0, st.shop > 0, this.honoured) : NaN
    this.follow(before)
    // Los paseantes se mudan con el plano: ni un fotograma en el sitio del recinto anterior.
    this.rebuildWalkers()
  }

  /** Al cambiar el plano, la vista (o el viaje en curso) sigue ante el mismo recinto o edificio. */
  private follow(before: readonly Plot[]): void {
    const mid = this.camera.goal + this.width / 2
    const was = before.find((p) => mid < p.right)
    if (!was) return
    // Sin especie propia (sendero, jardín, istmo): vale el recinto que lo precede.
    const own = was.id !== null ? was : before[before.indexOf(was) - 1]
    const now = own && own.id !== null ? this.plotById.get(own.id) : this.plotList.find((p) => p.kind === was.kind)
    const from = own && own.id !== null ? own : was
    if (now && now.left !== from.left) this.camera.shift(now.left - from.left)
  }

  /** Largo del parque entero, en px. */
  get worldWidth(): number {
    const l = this.plots()
    return l[l.length - 1]?.right ?? this.width
  }

  /** Especies del parque, de izquierda a derecha. */
  exhibited(): readonly SpeciesId[] {
    this.plots()
    return this.shown
  }

  /** Recinto de una especie. */
  plotOf(id: SpeciesId): Plot | null {
    this.plots()
    return this.plotById.get(id) ?? null
  }

  /** ¿Cae ese punto (px del parque) dentro de un estanque del Oceanario? */
  inTank(px: number): boolean {
    for (const p of this.plots()) if (px < p.right) return px >= p.left && p.kind === 'lagoon'
    return false
  }

  /** Centro del recinto de una especie, en px del parque. */
  zoneCenter(id: SpeciesId): number {
    const p = this.plotOf(id)
    return p ? Math.round((p.left + p.right) / 2) : 0
  }

  /** ¿Se ve ese tramo (con `pad` px de margen)? */
  inView(left: number, right: number, pad = 0): boolean {
    return right > this.camera.x - pad && left < this.camera.x + this.width + pad
  }

  /** Lleva la cámara al recinto de una especie. */
  lookAt(id: SpeciesId, hold: number = PARK_CAM.focusHold): void {
    if (this.plotOf(id)) this.camera.go(this.zoneCenter(id) - this.width / 2, this.worldWidth, this.width, hold)
  }

  /** Lleva la cámara a un punto del parque y se queda ahí un buen rato. */
  watch(x: number, hold: number = PARK_CAM.focusHold): void {
    this.camera.go(x - this.width / 2, this.worldWidth, this.width, hold)
  }

  /** Siguiente parada del paseo: el próximo recinto o edificio, centrado en la vista. */
  private readonly nextStop = (x: number): number => {
    for (const p of this.plotList) {
      for (const c of p.stops) {
        const at = Math.round(c - this.width / 2)
        if (at > x + 1) return at
      }
    }
    return Infinity
  }

  /** ¿Existe ya esa parte del parque? */
  has(place: Landmark): boolean {
    return this.plots().some((p) => p.kind === place)
  }

  /** Salta a la entrada de uno de los parques. */
  visit(place: Landmark): void {
    // El Aviario y el Oceanario se visitan desde su edificio de entrada.
    const gate = place === 'aviary' ? 'glasshouse' : place === 'lagoon' ? 'tunnel' : place
    const p = this.plots().find((q) => q.kind === gate)
    if (p) this.camera.go(p.left - 30, this.worldWidth, this.width, PARK_CAM.manualHold)
  }

  /** Mueve la cámara una zancada. */
  pan(dir: 1 | -1): void {
    this.camera.step(dir, this.worldWidth, this.width)
  }

  /** Lleva la cámara a un punto del parque (0 = entrada, 1 = final). */
  scrub(f: number): void {
    this.camera.set(f * Math.max(0, this.worldWidth - this.width), this.worldWidth, this.width)
  }

  /** Qué parte del parque hay en el centro de la vista. */
  get place(): Landmark {
    const x = this.camera.x + this.width / 2
    let at: Landmark = 'entrance'
    for (const p of this.plots()) {
      if (p.left > x) break
      if (p.kind === 'glasshouse') at = 'aviary'
      else if (p.kind === 'tunnel') at = 'lagoon'
      else if (p.kind === 'entrance' || p.kind === 'land' || p.kind === 'plaza' || p.kind === 'end') at = p.kind
      else if (p.kind === 'rnd') at = this.has('aviary') ? 'aviary' : 'plaza'
    }
    return at
  }

  /** (L2·29) Fija o suelta un recinto: los fijados (hasta 10, o 12 en el último nivel) van los primeros de su parque. */
  togglePin(id: SpeciesId): boolean {
    id = hostIn(this.state.meadows, id)
    const pins = this.state.pinned
    const i = pins.indexOf(id)
    if (i >= 0) pins.splice(i, 1)
    else {
      if (!this.state.enclosures[id] || pins.length >= this.maxPins) return false
      pins.push(id)
    }
    this.markRosterDirty()
    return true
  }

  isPinned(id: SpeciesId): boolean {
    return this.state.pinned.includes(hostIn(this.state.meadows, id))
  }

  /** (L2·36) Instala el enriquecimiento de un recinto. */
  enrich(id: SpeciesId): boolean {
    const e = this.state.enclosures[id]
    if (!e || e.enrich) return false
    e.enrich = true
    this.mapRev++
    return true
  }

  /** (L5·2) Planta la Jardinería Aérea del recinto (lo que cuesta lo cobra GameWorld). */
  plantAerial(id: SpeciesId): boolean {
    const e = this.state.enclosures[id]
    if (!e || e.aerial) return false
    e.aerial = true
    return true
  }

  /** (L5·17, L5·60) Planta la arboleda fósil del recinto, o cambia la que hay por otra (las semillas las cobra GameWorld). */
  plantGrove(id: SpeciesId, flora: number): boolean {
    const e = this.state.enclosures[id]
    if (!e || e.flora === flora) return false
    e.flora = flora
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

  /** Tramo por el que se mueve el centro del animal (con su media anchura ya descontada). */
  private zoneOf(z: Plot, id: SpeciesId): { min: number; max: number; shore: number } {
    const size = SPECIES[id].size
    const land = z.kind === 'land'
    const pad = land ? DISTRICTS.landHalf[size] : (z.kind === 'lagoon' ? DISTRICTS.shore : DISTRICTS.mast) + DISTRICTS.halfW[size]
    const mid = (z.left + z.right) / 2
    return { min: Math.min(mid - 6, z.left + pad), max: Math.max(mid + 6, z.right - pad), shore: land ? poolLeft(z.left, z.right) : -1 }
  }

  /** (L5·40) Hojas de vida del recinto, siempre al día con sus cuentas, repartidas en adultos y crías. */
  private herd(id: SpeciesId): { adults: LifeRow[]; cubs: LifeRow[] } {
    const e = this.state.enclosures[id]
    if (!e) return { adults: [], cubs: [] }
    if (!settled(e.life, e)) settle(e.life, e)
    if (this.today > 0) dateRows(e.life, this.today)
    const h = byAge(e.life, e.babies)
    h.adults = parade(h.adults)
    return h
  }

  /** (L5·40) Hoja de vida de cada individuo, de más antiguo a más nuevo; y (L5·35) el número de quien manda. */
  lives(id: SpeciesId): readonly Life[] {
    this.herd(id)
    return (this.state.enclosures[id]?.life ?? []).map((r) => unpackLife(r))
  }

  leaderOf(id: SpeciesId): number {
    const l = leaderOf(this.herd(id).adults)
    return l ? lifeNumber(l) : 0
  }

  /** Números de las hojas de las que aún son crías. */
  cubsOf(id: SpeciesId): readonly number[] {
    return this.herd(id).cubs.map((r) => lifeNumber(r))
  }

  /** Paseante nuevo en su sitio de salida. */
  private stroller(o: Pick<ParkWalker, 'species' | 'rare' | 'baby' | 'crib' | 'stage' | 'morph' | 'region' | 'fav' | 'life' | 'lead' | 'x' | 'dir' | 'pose' | 'timer' | 'minX' | 'maxX' | 'left' | 'right' | 'shoreX' | 'phase' | 'lane' | 'laneGoal' | 'aired'>, old: ParkWalker | undefined): ParkWalker {
    const n = Math.max(0, o.life - 1)
    return {
      ...o,
      persona: personaOf(o.species, o.life),
      female: n % 2 === 1,
      patternSeed: (n * 3 + SPECIES_IDS.indexOf(o.species)) & 3,
      act: 'none', bubble: 'none', bubbleT: 0, perchX: 0, perchY: -1, settle: 0, goal: NaN, hold: 0, face: 1, turn: 0,
      wish: old ? old.wish : 'none', wishT: old ? old.wishT : 0, care: 'none', careT: 0, out: false, tucked: 0,
    }
  }

  /** Rehace los paseantes solo cuando cambia la plantilla; quien ya estaba sigue donde estaba. */
  private rebuildWalkers(): void {
    const plots = this.plots()
    if (!this.rosterDirty) return
    this.rosterDirty = false
    const before = this.walkers.slice()
    this.walkers.length = 0
    for (const plot of plots) {
      if (plot.kind === 'nursery') this.fillCrib(plot, before)
      if (plot.id !== null) this.stock(plot, plot.id, before)
      // (L5·37) En la Pradera Mixta, las dos especies andan por todo el recinto.
      if (plot.mate !== null) this.stock(plot, plot.mate, before)
    }
    this.markAway()
  }

  /** Dónde queda quien ya estaba cuando se rehace el plano: en el mismo punto de su recinto. */
  private static movedX(old: ParkWalker, plot: Plot, id: SpeciesId, min: number, max: number): number {
    if (plot.right - plot.left === old.right - old.left) return min + old.x - old.minX
    // (L5·37) Al abrir la cerca, cada especie sigue en su mitad; al levantarla, se reparten por la suya.
    if (plot.mate === null) return min + (max - min) * (old.x - old.minX) / Math.max(1, old.maxX - old.minX)
    return plot.mate === id ? max - (old.maxX - old.x) : min + old.x - old.minX
  }

  /** Paseantes de una especie en su recinto. */
  private stock(plot: Plot, id: SpeciesId, before: readonly ParkWalker[]): void {
    const e = this.state.enclosures[id]
    if (!e) return
    const z = this.zoneOf(plot, id)
    const herd = this.herd(id)
    const max = (SPECIES[id].diet === 'flyer' ? DISTRICTS.aloft : DISTRICTS.shown)[SPECIES[id].size]
    const list = herd.adults.slice(0, max)
    // (L5·35) Si no caben todos, el líder siempre sale: ocupa el sitio del último.
    const boss = leaderOf(herd.adults)
    if (boss && list.length > 0 && !list.includes(boss)) list[list.length - 1] = boss
    const nAdults = list.length
    const cubs = herd.cubs.slice(this.inCrib(id, e)).slice(0, 1)
    const shown = nAdults + cubs.length
    const alpha = this.hasAlpha(id)
    const babyStage = ParkSystem.babyStage(e)
    const seedBase = SPECIES_IDS.indexOf(id)
    const maxX = Math.max(z.min + 1, z.max)
    for (let i = 0; i < shown; i++) {
      const row = (i < nAdults ? list[i] : cubs[i - nAdults]) as LifeRow
      const baby = i >= nAdults
      const l = unpackLife(row)
      const old = before.find((w) => w.species === id && !w.crib && w.life === l.n)
      const lead = row === boss
      // Reparto áureo: los del mismo recinto, a sitios y alturas distintos desde el principio.
      const spot = ParkSystem.roomOf(id) > 0 ? (i + (plot.mate === null ? 0.5 : plot.mate === id ? 0.75 : 0.25)) / shown : ((i + 1) * 0.618 + seedBase * 0.37) % 1
      this.walkers.push(this.stroller({
        species: id,
        rare: !baby && l.rare && l.morph === 'normal',
        baby,
        crib: false,
        stage: baby ? babyStage : alpha && lead ? 'alpha' : 'adult',
        morph: baby ? 'normal' : l.morph,
        region: baby ? null : l.region,
        fav: i === 0 && this.state.favorite === id,
        life: l.n,
        lead,
        x: old ? Math.min(maxX, Math.max(z.min, ParkSystem.movedX(old, plot, id, z.min, maxX))) : z.min + (maxX - z.min) * spot,
        dir: old ? old.dir : this.rng() < 0.5 ? 1 : -1,
        pose: 'walk',
        timer: randRange(this.rng, 1, 4),
        minX: z.min,
        maxX,
        left: plot.left,
        right: plot.right,
        shoreX: AMPHIBIOUS.has(id) ? z.shore : -1,
        phase: old ? old.phase : this.rng() * Math.PI * 2,
        lane: old ? old.lane : (spot * 1.7) % 1,
        laneGoal: old ? old.laneGoal : (spot * 2.3) % 1,
        aired: this.rng() * DISTRICTS.minAir,
      }, old))
    }
  }

  /** (L4·62) Las recién nacidas de tierra, en la guardería: hasta dos por especie. */
  private fillCrib(plot: Plot, before: readonly ParkWalker[]): void {
    const min = plot.left + NURSERY.margin
    const max = plot.right - NURSERY.margin
    let n = 0
    // Primero dos de cada especie; si queda sitio, las demás.
    for (const [a, b] of [[0, 2], [2, NURSERY.shown]] as const) for (const id of this.shown) {
      const e = this.state.enclosures[id]
      if (!e) continue
      const own = this.inCrib(id, e)
      if (own <= a) continue
      for (const row of this.herd(id).cubs.slice(a, Math.min(b, own))) {
        if (n >= NURSERY.shown) return
        const life = lifeNumber(row)
        const old = before.find((w) => w.crib && w.species === id && w.life === life)
        this.walkers.push(this.stroller({
          species: id, rare: false, baby: true, crib: true, stage: 'hatchling', morph: 'normal', region: null, fav: false, life, lead: false,
          x: old ? Math.min(max, Math.max(min, min + old.x - old.minX)) : min + (max - min) * (((n + 1) * 0.618) % 1),
          dir: old ? old.dir : n % 2 === 0 ? 1 : -1,
          pose: 'idle', timer: randRange(this.rng, 0.3, 2), minX: min, maxX: max, left: plot.left, right: plot.right, shoreX: -1,
          phase: old ? old.phase : this.rng() * Math.PI * 2, lane: old ? old.lane : 0, laneGoal: 0, aired: 0,
        }, old))
        // Quien estaba subida al balancín, ahí sigue.
        const cub = this.walkers[this.walkers.length - 1]
        if (cub && old && old.act === 'ride') {
          cub.act = 'ride'
          cub.settle = old.settle
          cub.timer = old.timer
          cub.goal = Number.isNaN(old.goal) ? NaN : old.goal + min - old.minX
        }
        n++
      }
    }
  }

  /** (L5·36) Revisión hecha: la cría se queda tan contenta y su especie, un poco mejor cuidada. */
  private checked(w: ParkWalker): void {
    const e = this.state.enclosures[w.species]
    if (e) e.welfare = Math.min(100, e.welfare + NURSERY.vet.welfare)
    this.bubble(w, 'heart')
    this.wow(w.x)
  }

  // ---------------------------------------------------------------- (L5·34) aniversarios

  /**
   * Empieza (o sigue) el día `today`: pone fecha a las hojas que no la tenían y celebra los aniversarios. Cada recinto recibe un
   * regalo de vínculo por fecha, mayor si alguno cumple años enteros. Devuelve lo celebrado (vacío casi siempre).
   */
  newDay(today: number): readonly Feast[] {
    if (today <= 0 || today === this.today) return NO_FEASTS
    this.today = today
    const out: Feast[] = []
    this.feasts.clear()
    for (const id of SPECIES_IDS) {
      const e = this.state.enclosures[id]
      if (!e) continue
      this.herd(id)
      let guests = 0
      let months = 0
      for (const r of e.life) {
        const k = feastDue(r, today)
        if (k > 0) {
          celebrate(r, today)
          guests++
          // Si coinciden varios, se anuncia el más señalado: años enteros antes que meses.
          if (months === 0 || (k % 12 === 0) > (months % 12 === 0) || ((k % 12 === 0) === (months % 12 === 0) && k > months)) months = k
        }
        if (feastsToday(r, today)) this.feasts.add(id)
      }
      if (guests === 0) continue
      const before = bondLevel(e.trust)
      e.trust = Math.min(CARE.levels[CARE.levels.length - 1] ?? 0, e.trust + (months % 12 === 0 ? LIFE.year : LIFE.month))
      const level = bondLevel(e.trust)
      out.push({ species: id, guests, months, level: level > before ? level : 0 })
    }
    return out
  }

  /** ¿Celebra hoy un aniversario alguno de ese recinto? */
  feasting(id: SpeciesId): boolean {
    return this.feasts.has(id)
  }

  /** (L5·40) El que se había escapado ha vuelto sano y salvo: queda en su hoja. */
  creditEscape(id: SpeciesId): void {
    const e = this.state.enclosures[id]
    const row = e?.life.find((r) => lifeNumber(r) === this.awayLife)
    if (row) addEscape(row)
  }

  /** ¿Está ese paseante cerca de la vista? (los demás esperan quietos). */
  isLive(w: ParkWalker): boolean {
    return this.inView(w.left, w.right, this.width * PARK_CAM.live)
  }

  /** (19) Muestra una burbuja de estado un rato. */
  private bubble(w: ParkWalker, b: BubbleId): void {
    this.say(w, b)
  }

  say(w: ParkWalker, b: BubbleId, seconds: number = ETHOLOGY.bubbleSeconds): void {
    w.bubble = b
    w.bubbleT = seconds
  }

  get isNight(): boolean {
    return this.night
  }

  get isWet(): boolean {
    return this.raining
  }

  /** ¿Está ese recinto para escenas? (ni atienden a uno, ni falta otro, ni hay un incidente) */
  settledIn(id: SpeciesId): boolean {
    return !this.tended(id) && this.awayId !== id && this.incident?.species !== id
  }

  /** x del visitante más cercano a `x`, si está a la vista del recinto (NaN si no hay nadie). */
  guestNear(x: number): number {
    let best = NaN
    let gap = VISITORS.sight * 2
    for (const v of this.visitors) {
      if (!v.active || Math.abs(v.x - x) >= gap) continue
      gap = Math.abs(v.x - x)
      best = v.x
    }
    return best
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

  /** (L4·44) Empieza a llover: los recintos con crías no esperan a su siguiente escena. */
  private takeCover(): void {
    for (const p of this.plotList) {
      for (const id of [p.id, p.mate]) if (id !== null && (this.state.enclosures[id]?.babies ?? 0) > 0) this.sceneTimer[id] = Math.min(Math.max(0, this.sceneTimer[id]), randRange(this.rng, ETHOLOGY.rainMin, ETHOLOGY.rainMax))
    }
  }

  /** (L4·44) Bajo la lluvia, un adulto se acerca a la cría y se queda encima para que no se moje. */
  private shelter(id: SpeciesId): boolean {
    const diet = SPECIES[id].diet
    if (diet === 'flyer' || diet === 'swimmer') return false
    let cub: ParkWalker | null = null
    for (const w of this.walkers) if (w.species === id && w.baby && !w.crib) cub ??= w
    if (!cub) return false
    let adult: ParkWalker | null = null
    for (const w of this.walkers) {
      if (w.species !== id || w.baby || ParkSystem.wade(w) > 0) continue
      if (!adult || Math.abs(w.x - cub.x) < Math.abs(adult.x - cub.x)) adult = w
    }
    if (!adult) return false
    const side = adult.x <= cub.x ? 1 : -1
    const tuck = DISTRICTS.landHalf[SPECIES[id].size] * 0.22
    const at = Math.min(adult.maxX, Math.max(adult.minX, cub.x - side * tuck))
    adult.goal = at
    adult.act = cub.act = 'shelter'
    cub.goal = NaN
    cub.x = Math.min(cub.maxX, Math.max(cub.minX, at + side * tuck))
    cub.pose = 'idle'
    cub.dir = side === 1 ? -1 : 1
    // Espera al adulto y luego se queda con él.
    cub.timer = Math.abs(at - adult.x) / (SPECIES[id].walkSpeed * 1.3) + ETHOLOGY.shelterSeconds
    return true
  }

  /** (20) Escena emergente de un recinto: manada al trote, cuello a las copas, topes, comedero o vuelo en círculo. */
  private scene(id: SpeciesId): void {
    if (this.raining && this.shelter(id)) return
    // (L5·35) A menudo, la escena la pone el líder de la manada.
    if (!this.raining && this.whim() < SOCIAL_LIFE.lead && this.social.march(id)) return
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
        const reach = DISTRICTS.landHalf[SPECIES[id].size] * 0.92
        const [l, r] = first.x < w.x ? [first, w] : [w, first]
        l.goal = Math.max(w.minX, mid - reach)
        r.goal = Math.min(w.maxX, mid + reach)
        l.act = r.act = 'butt'
      } else if (SPECIES[id].diet === 'flyer') {
        // Uno planea en círculo dentro de la red; los demás se posan a mirar.
        if (n === 1 && w.perchY < 0) this.circle(w)
        else this.perch(w, 'perch', ETHOLOGY.sceneSeconds + 5)
      } else if (SPECIES[id].diet === 'herbivore') {
        // Va el que tenga más cerca el comedero; sin comedero, mordisquea lo que crece a sus pies.
        const at = this.feederX(w)
        if (!first || Math.abs(w.x - at) < Math.abs(first.x - at)) first = w
      }
    }
    if (first && SPECIES[id].diet === 'herbivore' && !TREETOP_BROWSERS.has(id) && !HORN_PLAYERS.has(id)) this.toFeeder(first)
  }

  private tended(id: SpeciesId): boolean {
    for (const w of this.walkers) if (w.species === id && w.care !== 'none') return true
    return false
  }

  /** (L4·44) Va al comedero (o, sin él, ramonea donde está). */
  toFeeder(w: ParkWalker): void {
    if (this.state.enclosures[w.species]?.enrich) {
      w.goal = this.feederX(w)
      w.act = 'graze'
    } else this.graze(w)
  }

  /** x desde la que un adulto alcanza el comedero de su recinto. */
  feederX(w: ParkWalker): number {
    // En los recintos mixtos el comedero está en la orilla, no al otro lado de la poza.
    const at = w.shoreX >= 0 ? Math.max(w.left + DISTRICTS.enrich, w.shoreX - 34) : w.right - DISTRICTS.enrich
    return Math.min(w.maxX, Math.max(w.minX, at - DISTRICTS.landHalf[SPECIES[w.species].size] * 0.7))
  }

  /** (L4·44) Mordisquea y mastica sin prisa: caen hojas. */
  graze(w: ParkWalker): void {
    w.act = 'graze'
    w.pose = 'eat'
    w.timer = ETHOLOGY.grazeSeconds
    this.bubble(w, 'heart')
  }

  /** Radio (px) del vuelo en círculo en ese recinto. */
  static circleRadius(w: ParkWalker): number {
    return Math.min(ETHOLOGY.circleRadius, (w.maxX - w.minX) / 2)
  }

  /** (L4·44) Empieza a planear en círculo, desde donde está y hacia donde iba. */
  circle(w: ParkWalker): void {
    const r = ParkSystem.circleRadius(w)
    if (r < ETHOLOGY.circleMinRadius) return
    const a = Math.acos(Math.min(1, Math.max(-1, (w.x - (w.minX + w.maxX) / 2) / r)))
    w.turn = w.dir === -1 ? a : -a
    w.act = 'circle'
    w.pose = 'walk'
    w.goal = NaN
    w.timer = ETHOLOGY.circleSeconds
  }

  /** Avanza por la elipse: hacia la izquierda pasa por detrás y más alto; hacia la derecha, por delante. */
  private advanceCircle(w: ParkWalker, dt: number): void {
    const r = ParkSystem.circleRadius(w)
    const mid = (w.minX + w.maxX) / 2
    w.turn += (ETHOLOGY.circleSpeed / r) * dt
    const x = mid + Math.cos(w.turn) * r
    // Si estaba fuera de la elipse, entra en ella sin saltos.
    const step = ETHOLOGY.circleSpeed * 1.6 * dt
    w.x += Math.max(-step, Math.min(step, x - w.x))
    w.dir = Math.sin(w.turn) > 0 ? -1 : 1
    w.laneGoal = 0.42 - 0.3 * Math.sin(w.turn)
  }

  /**
   * (L4·44) Tope de cabezas: fase `p` de la embestida en curso, posición `back` −1 (atrás del todo) … 0 (cabeza
   * con cabeza), fracción `hit` 0–1 desde el último choque (−1 si aún no) y `ease`, cuánto ha entrado en escena.
   */
  static readonly bout = { p: 0, back: 0, hit: -1, ease: 0 }
  static buttAt(w: ParkWalker): typeof ParkSystem.bout {
    const b = ParkSystem.bout
    const total = ETHOLOGY.buttCycle * ETHOLOGY.butts
    const t = total - w.timer
    const p = (t / ETHOLOGY.buttCycle) % 1
    b.p = p
    // Retrocede mirando al otro, agacha la cabeza, carga y rebota un poco.
    b.back = p < 0.45 ? -Math.sin((p / 0.45) * Math.PI * 0.5) : p < 0.58 ? -1 : p < 0.7 ? -1 + (p - 0.58) / 0.12 : -Math.sin(((p - 0.7) / 0.3) * Math.PI) * 0.16
    b.hit = p >= 0.7 ? (p - 0.7) / 0.3 : -1
    b.ease = Math.max(0, Math.min(1, t / 0.5, w.timer / 0.6))
    return b
  }

  /** Llegó a su sitio para el tope: si el otro ya espera, empiezan a la vez. */
  private faceOff(w: ParkWalker, dt: number): void {
    w.dir = w.x < (w.minX + w.maxX) / 2 ? 1 : -1
    w.pose = 'idle'
    w.timer = ETHOLOGY.buttWait
    let later = false
    for (const o of this.walkers) {
      if (o === w) later = true
      if (o === w || o.species !== w.species || o.act !== 'butt' || o.pose !== 'idle' || !Number.isNaN(o.goal)) continue
      w.pose = o.pose = 'roar'
      w.timer = ETHOLOGY.buttCycle * ETHOLOGY.butts
      // Al que aún no le ha tocado moverse en este paso se le descuenta ahora: así chocan en el mismo fotograma.
      o.timer = w.timer + (later ? dt : 0)
      this.bubble(w, 'note')
      this.wow(w.x)
      return
    }
  }

  /** `w` deja el tope a medias (lo llaman o lo atienden): su pareja también lo deja. */
  partWays(w: ParkWalker): void {
    if (w.act !== 'butt') return
    for (const o of this.walkers) {
      if (o === w || o.species !== w.species || o.act !== 'butt') continue
      o.act = 'none'
      o.goal = NaN
      o.pose = 'idle'
      o.timer = 0.8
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

  /** (20) Descuenta el tiempo hasta la siguiente escena de una especie y, si toca, la empieza. */
  private cue(id: SpeciesId, dt: number): void {
    const left = this.sceneTimer[id] - dt
    if (left > 0) {
      this.sceneTimer[id] = left
      return
    }
    // (Extra·5) Mientras atienden a uno (o falta uno), su recinto espera para la siguiente escena.
    if (this.tended(id) || this.awayId === id || this.meals.at(id)) {
      this.sceneTimer[id] = CARE.holdScene
      return
    }
    this.sceneTimer[id] = randRange(this.rng, ETHOLOGY.sceneMin, ETHOLOGY.sceneMax)
    if (left > -1 && !this.night) this.scene(id)
  }

  private updateWalkers(dt: number): void {
    this.rebuildWalkers()
    // (20) Escenas: un temporizador por recinto cercano a la vista.
    for (const p of this.plotList) {
      if (p.id === null || !this.inView(p.left, p.right)) continue
      this.cue(p.id, dt)
      if (p.mate !== null) this.cue(p.mate, dt)
    }
    const shake = this.shakeAll
    this.shakeAll = false
    if (this.state.nursery) {
      const seen = this.nursery.update(dt, this.walkers, this.night)
      if (seen) this.checked(seen)
    }
    this.social.update(dt, this.open)
    for (const w of this.walkers) {
      if (!this.isLive(w) || w.out) continue
      if (this.awayId === w.species && !w.crib) {
        this.tuck(w, dt)
        continue
      }
      if (w.tucked > 0) w.tucked = Math.max(0, w.tucked - dt / DISTRICTS.tuckSeconds)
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
      if (w.crib) this.nursery.settle(w, dt)
      if (w.crib && w.care === 'none') {
        if (this.nursery.play(w, dt, this.night)) {
          if (this.rng() < 0.3) this.bubble(w, w.act === 'puddle' ? 'drop' : 'note')
          this.wow(w.x)
        }
        continue
      }
      if (w.timer <= 0) this.decide(w, diet)
      if (diet === 'flyer' || diet === 'swimmer') this.drift(w, dt)
      if (w.act === 'circle') {
        this.advanceCircle(w, dt)
        continue
      }
      if (w.act === 'leap') {
        this.advanceLeap(w, dt)
        continue
      }
      if (w.perchY >= 0) continue
      if (!Number.isNaN(w.goal)) {
        const errand = onErrand(w)
        if (errand && w.hold > 0) {
          // (L5·35) El líder llama; los demás esperan su turno para arrancar.
          w.hold -= dt
          w.pose = w.act === 'lead' && diet !== 'swimmer' ? 'roar' : 'idle'
          if (w.act === 'lead') w.dir = w.goal >= w.x ? 1 : -1
          w.timer = Math.max(w.timer, 0.5)
          continue
        }
        // (L2·36) Va andando hasta el enriquecimiento y entonces lo usa.
        const dx = w.goal - w.x
        const pace = w.act === 'lead' || w.act === 'follow' ? SOCIAL_LIFE.pace : w.act === 'greet' ? SOCIAL_LIFE.greetPace : w.act === 'feast' ? MEAL.pace : 1.3
        const step = SPECIES[w.species].walkSpeed * (w.care === 'play' ? CARE.chase : pace) * dt
        w.pose = 'walk'
        w.dir = dx >= 0 ? 1 : -1
        if (w.act !== 'butt' && w.act !== 'shelter' && w.act !== 'lead' && w.act !== 'follow' && this.blocked(w)) {
          // Otro ya lo está usando: lo deja para luego.
          w.goal = NaN
          if (w.act === 'graze' || w.act === 'feast' || errand) w.act = 'none'
          continue
        }
        if (Math.abs(dx) > step) {
          w.x += w.dir * step
          w.timer = Math.max(w.timer, 0.5)
          continue
        }
        w.x = w.goal
        w.goal = NaN
        if (w.care === 'play') {
          w.pose = 'idle'
          continue
        }
        if (w.act === 'feast') {
          // (L5·41) Come sin levantar la cabeza hasta que se recoge todo.
          w.dir = w.face
          w.pose = this.meals.served ? 'eat' : 'idle'
          w.timer = Math.max(1, this.meals.left)
          this.bubble(w, 'heart')
          continue
        }
        if (errand) {
          this.social.arrive(w)
          continue
        }
        if (w.act === 'butt') {
          this.faceOff(w, dt)
          continue
        }
        if (w.act === 'shelter') {
          // Se queda sobre la cría, mirándola.
          for (const o of this.walkers) if (o.species === w.species && o.baby && o.act === 'shelter') w.dir = o.x >= w.x ? 1 : -1
          w.pose = 'idle'
          w.timer = ETHOLOGY.shelterSeconds
          this.bubble(w, 'heart')
          this.wow(w.x)
          continue
        }
        w.dir = 1
        if (w.act === 'graze' || diet === 'herbivore') {
          this.graze(w)
          continue
        }
        w.pose = 'eat'
        w.timer = randRange(this.rng, 3, 5)
        this.bubble(w, 'heart')
        continue
      }
      // (L5·31) El que otea mira primero a un lado y luego al otro.
      if (w.act === 'watch' && w.timer < PERSONA.seconds.watch / 2) w.dir = w.face
      if (w.pose !== 'walk') continue
      const speed = SPECIES[w.species].walkSpeed * (w.baby ? 1.4 : 1) * (w.act === 'pack' ? ETHOLOGY.packSpeed : w.act === 'frolic' ? PERSONA.frolic : 1)
      if (this.blocked(w)) {
        // Llega junto a otro: da media vuelta o, si tampoco hay sitio, se queda un rato a su lado.
        w.dir = w.dir === 1 ? -1 : 1
        if (this.blocked(w)) {
          w.pose = 'idle'
          w.timer = Math.min(w.timer, 2)
          continue
        }
      }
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

  /** Distancia que guardan dos adultos (0: vuelan o nadan cada uno a su altura y se cruzan sin estorbarse). */
  private static roomOf(id: SpeciesId): number {
    const { diet, size } = SPECIES[id]
    const D = DISTRICTS
    if (diet === 'flyer') return 0
    if (diet === 'swimmer') return size === 'large' || size === 'huge' ? D.halfW[size] * D.room.water : 0
    return D.landHalf[size] * (AMPHIBIOUS.has(id) ? D.room.shore : D.room.land)
  }

  /** ¿Hay otro adulto de su recinto justo delante? Las crías se cuelan entre las patas. */
  private blocked(w: ParkWalker): boolean {
    const room = w.baby ? 0 : ParkSystem.roomOf(w.species)
    if (room <= 0) return false
    for (const o of this.walkers) {
      if (o === w || o.baby || o.left !== w.left || o.crib) continue
      const d = (o.x - w.x) * w.dir
      // (L5·37) Entre las dos especies de una Pradera Mixta, la distancia de hocico con hocico.
      if (d > 0 && d < (o.species === w.species ? room : (DISTRICTS.landHalf[SPECIES[w.species].size] + DISTRICTS.landHalf[SPECIES[o.species].size]) * MEADOW.nose)) return true
    }
    return false
  }

  /** Vuelo y nado: cambio suave de altura, y bajada al posadero elegido. */
  private drift(w: ParkWalker, dt: number): void {
    const D = DISTRICTS
    const d = w.laneGoal - w.lane
    w.lane += Math.sign(d) * Math.min(Math.abs(d), D.drift * dt)
    const resting = w.act === 'perch' || w.act === 'sleep'
    if (w.perchY < 0) {
      w.aired += dt
      return
    }
    w.aired = 0
    if (!resting) {
      // Despega: remonta y, ya en el aire, deja libre el posadero.
      w.settle = Math.max(0, w.settle - dt / D.settle)
      if (w.settle === 0) w.perchY = -1
      return
    }
    const dx = w.perchX - w.x
    if (Math.abs(dx) > 1) {
      w.dir = dx > 0 ? 1 : -1
      w.x += w.dir * Math.min(Math.abs(dx), D.glide * dt)
    }
    if (Math.abs(dx) < D.glide * D.settle) w.settle = Math.min(1, w.settle + dt / D.settle)
  }

  /** Busca un posadero libre de su talla; sin sitio, recién despegado o si es el último en el aire, sigue volando. */
  perch(w: ParkWalker, act: 'perch' | 'sleep', seconds: number): void {
    if (w.aired < DISTRICTS.minAir) return
    let mates = 0
    let resting = 0
    for (const o of this.walkers) {
      if (o === w || o.species !== w.species) continue
      mates++
      if (o.perchY >= 0) resting++
    }
    if (mates > 0 && resting >= mates) return
    const small = SPECIES[w.species].size === 'small' || w.baby
    const list: readonly (readonly number[])[] = small ? DISTRICTS.highPerches : DISTRICTS.lowPerches
    const from = Math.floor(this.rng() * list.length)
    for (let i = 0; i < list.length; i++) {
      const q = list[(from + i) % list.length]
      if (!q) continue
      const x = w.left + (w.right - w.left) * (q[0] ?? 0)
      const y = q[1] ?? 0
      if (this.walkers.some((o) => o !== w && o.species === w.species && o.perchY === y && Math.abs(o.perchX - x) < 1)) continue
      // Un gigante posado no puede asomar por el borde de la red.
      w.perchX = small ? x : Math.min(w.maxX, Math.max(w.minX, x))
      w.perchY = y
      w.act = act
      w.pose = 'idle'
      w.timer = mates === 0 ? Math.min(seconds, DISTRICTS.lone) : seconds
      return
    }
  }

  // ---------------------------------------------------------------- Oceanario

  /** Centro (px desde arriba) de un nadador de alto `h`, salto incluido. */
  static swimY(w: ParkWalker, h: number): number {
    return ParkSystem.swimAt(w.lane, h, ParkSystem.leapProgress(w))
  }

  private static swimAt(lane: number, h: number, p: number): number {
    const D = DISTRICTS
    const a = D.surface + 4 + h / 2
    const b = D.bed - h / 2
    const y = b > a ? a + (b - a) * lane : (a + b) / 2
    return p > 0 ? y + (D.surface - D.leapRise - y) * Math.pow(Math.sin(p * Math.PI), 0.8) : y
  }

  /** Centro (px desde arriba) de un volador de alto `h` en pleno vuelo. */
  static flyY(w: ParkWalker, h: number): number {
    const D = DISTRICTS
    const a = D.ceiling + h / 2
    const b = D.floor - 6 - h / 2
    return b > a ? a + (b - a) * w.lane : (a + b) / 2
  }

  leap(w: ParkWalker): void {
    // Salta hacia donde tiene agua por delante.
    const run = DISTRICTS.leapSpeed * ETHOLOGY.leapSeconds
    if (w.dir === 1 ? w.x + run > w.maxX : w.x - run < w.minX) w.dir = w.x < (w.minX + w.maxX) / 2 ? 1 : -1
    w.act = 'leap'
    w.pose = 'roar'
    w.timer = ETHOLOGY.leapSeconds
  }

  /** Avance del salto: cruza la superficie dos veces, y cada vez salpica y levanta al público. */
  private advanceLeap(w: ParkWalker, dt: number): void {
    const D = DISTRICTS
    const size = SPECIES[w.species].size
    const y = ParkSystem.swimY(w, D.bodyH[size])
    const y0 = ParkSystem.swimAt(w.lane, D.bodyH[size], Math.min(1, Math.max(0, 1 - (w.timer + dt) / ETHOLOGY.leapSeconds)))
    w.x = Math.min(w.maxX, Math.max(w.minX, w.x + w.dir * D.leapSpeed * dt))
    if (y0 > D.surface === y > D.surface) return
    const k = size === 'small' ? 0.4 : size === 'medium' ? 0.6 : size === 'large' ? 0.8 : 1
    const s = this.splashes.find((q) => q.t >= D.splashSeconds)
    if (s) {
      s.x = w.x + w.dir * D.halfW[size] * (y < y0 ? 0.35 : 0.2)
      s.t = 0
      s.size = k
    }
    this.cheer = D.cheer
    this.cheerX = w.x
  }

  /** Función del Oceanario: cada rato, en una laguna a la vista, saltan por turnos con surtidores y público en pie. */
  private updateShow(dt: number): void {
    const D = DISTRICTS
    for (const s of this.splashes) if (s.t < D.splashSeconds) s.t += dt
    if (this.cheer > 0) this.cheer = Math.max(0, this.cheer - dt)
    if (this.showLeft <= 0) {
      this.showTimer -= dt
      // La función espera a que acabe la Hora de Comida.
      if (this.showTimer > 0 || this.meals.on) return
      // La laguna más centrada de las que se ven enteras.
      let best = Infinity
      this.showPlot = null
      for (const p of this.plotList) {
        if (p.kind !== 'lagoon' || p.left < this.camera.x || p.right > this.camera.x + this.width) continue
        const d = Math.abs((p.left + p.right - this.width) / 2 - this.camera.x)
        if (d < best) {
          best = d
          this.showPlot = p
        }
      }
      if (!this.showPlot) {
        this.showTimer = 1
        return
      }
      this.showTimer = D.showEvery
      this.showLeft = D.showSeconds
      this.showTurn = 0
      return
    }
    const turn = Math.floor((D.showSeconds - this.showLeft) / D.showGap)
    this.showLeft = Math.max(0, this.showLeft - dt)
    // Deja libre el final para el aplauso.
    if (turn < this.showTurn || this.showLeft < D.cheer) return
    this.showTurn = turn + 1
    const star = this.showPlot?.id ?? null
    let n = 0
    for (const w of this.walkers) if (w.species === star && !w.baby && w.care === 'none') n++
    if (n === 0) return
    let k = turn % n
    for (const w of this.walkers) {
      if (w.species !== star || w.baby || w.care !== 'none' || k-- > 0) continue
      if (w.act !== 'leap') {
        w.goal = NaN
        this.leap(w)
        this.wow(w.x, true)
      }
      return
    }
  }

  /** Nueva conducta de un paseante cuando se le acaba la anterior. */
  private decide(w: ParkWalker, diet: string): void {
    const r = this.rng()
    w.act = 'none'
    if (diet === 'flyer' || diet === 'swimmer') {
      // Cada uno en su franja de altura: se cruzan sin taparse.
      let n = 0
      let i = 0
      for (const o of this.walkers) {
        if (o.species !== w.species) continue
        if (o === w) i = n
        n++
      }
      w.laneGoal = (((i + Math.floor(this.rng() * 2)) % n) + this.rng()) / n
    }
    if (this.watering && diet !== 'swimmer' && diet !== 'flyer') {
      w.act = 'drink'
      w.pose = 'eat'
      w.timer = randRange(this.rng, 1, 2)
      return
    }
    // (14) De noche duermen acurrucados (los nocturnos y los nadadores siguen activos).
    const wade = ParkSystem.wade(w)
    if (this.night && !NOCTURNAL.has(w.species) && diet !== 'swimmer' && r < ETHOLOGY.nightSleep + SocialLife.night(w)) {
      if (wade > 0) {
        // (L4·38) Los semiacuáticos salen a dormir a la orilla.
        w.pose = 'walk'
        w.dir = -1
        w.timer = 2
        return
      }
      if (diet === 'flyer') {
        // Los voladores bajan a dormir a su posadero.
        this.perch(w, 'sleep', randRange(this.rng, DISTRICTS.nightRestMin, DISTRICTS.nightRestMax))
        // `perch` cambia la conducta solo si encuentra sitio.
        if ((w.act as WalkerAct) !== 'sleep') return this.cruise(w)
      } else {
        w.act = 'sleep'
        w.pose = 'idle'
        w.timer = randRange(this.rng, 6, 12)
      }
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
    if (diet === 'flyer' && w.pose !== 'walk' && w.pose !== 'roar') {
      // Nadie se queda parado en el aire: o se posa o sigue volando.
      w.pose = 'walk'
      if (r2 < DISTRICTS.perchChance) this.perch(w, 'perch', randRange(this.rng, DISTRICTS.restMin, DISTRICTS.restMax))
    }
    // (L2·14) Los acuáticos saltan fuera del agua de vez en cuando (los visitantes lo celebran).
    if (diet === 'swimmer' && !w.baby && r2 < ETHOLOGY.leapChance) this.leap(w)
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
      if (diet === 'flyer') {
        this.perch(w, 'perch', randRange(this.rng, DISTRICTS.restMin, DISTRICTS.restMax))
        if ((w.act as WalkerAct) === 'perch') this.bubble(w, 'heart')
      } else {
        w.goal = this.feederX(w)
        w.pose = 'walk'
      }
    }
    // (L5·31) A veces manda el carácter.
    this.social.whim(w)
    if (w.bubbleT <= 0) this.moodBubble(w)
    // (8) Un rugido, una comida o una cría jugando: los visitantes cercanos reaccionan y dan propina.
    if (w.pose === 'roar' || w.pose === 'eat' || (w.baby && w.pose === 'walk')) this.wow(w.x, diet === 'swimmer')
  }

  /** Sin posadero libre: otra vuelta por el aviario. */
  private cruise(w: ParkWalker): void {
    w.pose = 'walk'
    w.timer = randRange(this.rng, 2, 5)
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

  /** (Extra·5) Atiende a mano lo que pide un animal. */
  attend(w: ParkWalker): readonly ParkOutcome[] {
    this.out.length = 0
    if (w.wish !== 'none') this.state.cares++
    this.care.attend(w, this, true, this.careOut)
    this.wow(w.x, SPECIES[w.species].diet === 'swimmer')
    this.flushCare()
    return this.out
  }

  private flushCare(): void {
    for (const o of this.careOut) this.out.push(o)
    this.careOut.length = 0
  }

  /** Clic en un paseante: ruge o come (los visitantes cercanos reaccionan). */
  pokeWalker(w: ParkWalker): void {
    // En el Oceanario, un clic pide un salto.
    if (SPECIES[w.species].diet === 'swimmer' && !w.baby) {
      // Con alguien buceando a su lado, el salto espera.
      if (w.act !== 'leap' && w.care !== 'caress') this.leap(w)
      this.wow(w.x, true)
      return
    }
    this.partWays(w)
    w.act = 'none'
    w.goal = NaN
    w.pose = w.baby ? 'walk' : SPECIES[w.species].diet === 'carnivore' ? 'roar' : 'eat'
    w.timer = 1.4
    this.wow(w.x)
  }

  // ---------------------------------------------------------------- (8) visitantes con perfil

  private updateVisitors(dt: number, stars: number): void {
    const usual = this.speciesCount === 0 ? 0 : Math.min(VISITORS.max, VISITORS.base + VISITORS.perStar * stars)
    // (L5·50) En las Puertas Abiertas vienen la mitad más.
    const want = this.isOpenDay ? Math.min(VISITORS.pool, Math.ceil(usual * OPEN_DAYS.visitors)) : usual
    // Pasean cerca de la vista: por el paseo entero, del Laboratorio al mirador.
    const lo = Math.max(LAB_WIDTH + 4, this.camera.x - 40)
    const hi = Math.min(this.worldWidth - 12, this.camera.x + this.width + 40)
    let n = 0
    if (this.poseWait > 0) this.poseWait -= dt
    for (let i = 0; i < this.visitors.length; i++) {
      const v = this.visitors[i]
      if (!v?.active) continue
      n++
      v.phase += dt
      if (v.react > 0) v.react -= dt
      if (v.cooldown > 0) v.cooldown -= dt
      this.stroll(v, i, dt, lo, hi)
      if (v.x < lo - 8 || v.x > hi + 8) {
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
      // Con el paseo casi vacío (tras un salto de cámara) aparecen ya repartidos; si no, entran por los lados.
      v.x = n < want / 2 ? randRange(this.rng, lo + 8, Math.max(lo + 9, hi - 8)) : v.dir === 1 ? lo : hi
      v.react = 0
      v.cooldown = 0
      v.post = NaN
      v.pose = 0
      v.phase = this.rng() * 10
      return
    }
  }

  /** Un visitante pasea, corre a ver la Hora de Comida, posa en el Mirador o se queda quieto mientras reacciona. */
  private stroll(v: Visitor, i: number, dt: number, lo: number, hi: number): void {
    const meal = this.meals.plot
    if (meal === null) v.post = NaN
    else if (Number.isNaN(v.post) && meal.right > lo && meal.left < hi) v.post = Math.min(hi - 24, Math.max(lo + 24, this.meals.spot(i, this.visitors.length)))
    if (v.pose > 0) {
      v.pose -= dt
      if (v.pose <= 0) this.pay(v, 1)
      return
    }
    // Se paran mientras reaccionan.
    if (v.react > 0) return
    if (!Number.isNaN(v.post)) {
      const d = v.post - v.x
      const step = VISITORS.walkSpeed * MEAL.hurry * dt
      if (Math.abs(d) > step) v.dir = d > 0 ? 1 : -1
      v.x += Math.abs(d) <= step ? d : v.dir * step
      return
    }
    const step = VISITORS.walkSpeed * dt
    // (L5·43) Al pasar por el Mirador, de uno en uno, se hacen la foto.
    if (this.poseWait <= 0 && Math.abs(v.x - this.viewX) <= step && v.cooldown <= 0) {
      v.x = this.viewX
      v.pose = VIEWPOINT.pose
      this.poseWait = VIEWPOINT.every + VIEWPOINT.pose
      return
    }
    v.x += v.dir * step
  }

  /** (L3·20) Puestos: la Cafetería mima a las Familias y la Tienda de Fósiles a los Fotógrafos. */
  stallMult(p: VisitorProfile): number {
    // (L5·2) A los Científicos les pesa lo que haya en el Ala de Mineralogía.
    if (p === 'scientist') return 1 + MINERALOGY.tips * this.mineralCount
    const lv = p === 'family' ? this.state.cafe : p === 'photographer' ? this.state.shop : 0
    // (L5·45) Con tu Favorito en el escaparate, la tienda deja algo más.
    const window = p === 'photographer' && this.showcase !== null ? 1 + SHOWCASE.tips : 1
    // (L4·62) Con crías jugando en la guardería, las Familias dejan más.
    return (1 + SANCTUARY.stallTipPerLevel * lv) * (p === 'family' && this.nurseryBusy ? 1 + NURSERY.familyTips : 1) * window
  }

  private rollProfile(): VisitorProfile {
    const w = VISITORS.weight
    // (L3·17) Cada esqueleto del Museo atrae más VIPs.
    // (L4·54) Y cada especie Majestuosa, más todavía.
    const vip = (w.vip + this.museum * SANCTUARY.museumVipWeightPerSkeleton) * (1 + Math.min(LAB.majesticCap, this.traitCount('majestic') * LAB.majesticVip))
    const family = w.family * (this.nurseryBusy ? NURSERY.familyWeight : 1)
    // (L5·43) El Mirador es un imán para las cámaras.
    const photographer = w.photographer * (this.state.viewpoint ? VIEWPOINT.photographers : 1)
    let r = this.rng() * (family + photographer + w.scientist + vip)
    if ((r -= family) < 0) return 'family'
    if ((r -= photographer) < 0) return 'photographer'
    if ((r -= w.scientist) < 0) return 'scientist'
    return 'vip'
  }

  /** Algo emocionante en `x`: los visitantes cercanos reaccionan (icono) y dejan propina. Un salto se ve de lejos. */
  wow(x: number, far = false): void {
    for (const v of this.visitors) {
      if (!v.active || v.cooldown > 0 || v.pose > 0 || Math.abs(v.x - x) > VISITORS.sight * (far ? 3 : 1)) continue
      v.react = 2.2
      // (L5·41) Delante de la Hora de Comida, el doble.
      const meal = this.meals.covers(v.x) && this.meals.covers(x)
      const paid = this.pay(v, meal ? MEAL.tips : 1)
      if (meal) this.meals.tips += paid
    }
  }

  /** Un visitante deja propina. */
  private pay(v: Visitor, k: number): number {
    v.cooldown = VISITORS.tipCooldown
    const amount = Math.max(1, Math.round(VISITORS.tipBase * VISITORS.tipMult[v.profile] * this.state.level * this.stallMult(v.profile) * (1 + this.tipBonus) * k))
    this.state.tips += amount
    this.out.push({ type: 'tip', profile: v.profile, amount, x: Math.round(v.x) })
    return amount
  }
}

/** Una cría natural nace con el aspecto corriente de su especie. */
const PLAIN: Look = { morph: 'normal', region: null }

/** Adaptación del adulto número `k` contando desde el último (null si ya se han repartido todas). */
function regionAt(e: EnclosureState, k: number, total: number): RegionId | null {
  if (k < 0 || k >= total) return null
  let left = k
  for (let i = 0; i < REGION_IDS.length; i++) {
    left -= e.regions[i] ?? 0
    if (left < 0) return REGION_IDS[i] ?? null
  }
  return null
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
    // L4·52: adaptaciones regionales (las partidas anteriores empiezan sin ellas).
    const rraw = Array.isArray(e['regions']) ? e['regions'] : []
    const regions = REGION_IDS.map((_, i) => posInt(rraw[i], 0, 0, count))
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
      regions,
      // v4: hábitats (las partidas anteriores empiezan en llanura).
      habitat: isHabitat(e['habitat']) ? e['habitat'] : SPECIES[k].diet === 'swimmer' ? 'water' : 'plains',
      // L2: enriquecimiento (las partidas anteriores empiezan sin él).
      enrich: e['enrich'] === true,
      // L5·2: Jardinería Aérea (las partidas anteriores empiezan sin ella).
      aerial: e['aerial'] === true,
      // L5·17: arboleda fósil (las partidas anteriores empiezan sin ella).
      flora: posInt(e['flora'], 0, 0, GROVE.kinds),
      // L5·4: nacidos con sus progenitores (las partidas anteriores empiezan sin registro).
      kin: parseKin(e['kin']),
      life: [],
      // L3·14: linaje (las partidas anteriores empiezan en la generación fundadora).
      gen: posInt(e['gen'], 1, 1, 99),
      // Extra·5: vínculo (las partidas anteriores empiezan sin él).
      trust: num(e['trust'], 0, 0, CARE.levels[CARE.levels.length - 1] ?? 0),
      // L4·63: vacuna (las partidas anteriores empiezan sin ella).
      vaccine: num(e['vaccine'], 0, 0, CLINIC.vaccineSeconds),
      // v9: Perímetro Reforzado (las partidas anteriores empiezan sin él).
      reinforced: num(e['reinforced'], 0, 0, CONTAINMENT_EMERGENCY.reinforced.seconds),
    }
    // L5·31–40: hojas de vida (en las partidas anteriores salen de lo que consta de cada recinto).
    const now = base.enclosures[k] as EnclosureState
    now.life = parseLives(e['life'], now)
  }
  // v2: suministros, reputación y propinas.
  const sup = asRec(o['supplies'])
  for (const k of SUPPLY_IDS) base.supplies[k] = num(sup[k], base.supplies[k], 0, SUPPLIES.cap * MAX_SUPPLY_CAP)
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
  for (const v of pins) if (isSpeciesId(v) && base.enclosures[v] && !base.pinned.includes(v) && base.pinned.length < (base.level >= SUMMIT.heritageLevel ? SUMMIT.pinsHeritage : SUMMIT.pins)) base.pinned.push(v)
  // L5·37: Praderas Mixtas (las partidas anteriores empiezan sin ninguna).
  base.meadows = parseMeadows(o['meadows'], (v): v is SpeciesId => isSpeciesId(v) && base.enclosures[v] !== undefined)
  foldPins(base)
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
  base.cares = posInt(o['cares'], 0, 0, 1e9)
  base.festivalSeen = typeof fs === 'string' && fs.length <= 16 ? fs : ''
  // L4·62–63: guardería y clínica (las partidas anteriores empiezan sin ellas).
  base.nursery = o['nursery'] === true && base.level >= NURSERY.level
  base.clinic = o['clinic'] === true && base.level >= CLINIC.level
  // L5·41–50: programa del Parque (las partidas anteriores empiezan con la primera comida por llegar y sin Mirador).
  const meal = asRec(o['meal'])
  base.meal = { wait: num(meal['wait'], MEAL.first, 0, MEAL.every), served: posInt(meal['served'], 0, 0, 1e9) }
  base.guided = posInt(o['guided'], 0, 0, 1e9)
  base.viewpoint = o['viewpoint'] === true && base.level >= VIEWPOINT.level
  base.openDoors = num(o['openDoors'], 0, 0, OPEN_DAYS.seconds)
  return base
}

/** (L5·60) Atractivo de una arboleda: algo más si la planta y el animal vivieron a la vez. */
export function groveAppeal(id: SpeciesId, flora: number): number {
  const plant = plantOf(flora)
  return plant === null ? 1 : 1 + GROVE.appeal + (sameEra(plant, id) ? PLANT_HUNT.era : 0)
}

/** (L2·16) Apodo limpio: sin caracteres de control, espacios recortados y longitud máxima. */
export const cleanNickname = (v: string): string => cleanText(v, NICKNAME_MAX)

function num(v: unknown, fallback: number, min: number, max: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback
}
