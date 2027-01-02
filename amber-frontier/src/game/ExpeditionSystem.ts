import type { CombatPulse } from './audio/MusicSystem'
import { mulberry } from './world/AtlasSystem'
import { Crossroads } from './world/Crossroads'
import { ISLAND_LENGTH, islandOf, lairsOf, mod, nearest, ringOf, seedFrom, type Island } from './world/Island'
import { Leg, marchAt, newAhead, type AheadStation } from './world/Journey'
import { NIGHT_WATCH, ADVANCE, ANCESTRAL, APEX_MECHANICS, ATTACK, BAIT, biomeDifficulty, bossShieldPct, CALF, CLUES, COMBAT, DIFFICULTY_CURVE, DINO_BOX, DOME, DUG_CLEAR, DUO, EXPEDITION, FATIGUE, FEVER, FIELD_STATIONS, FIELD_SUPPLIES, HERD_SCENE, HURT, ISLAND, JOURNEY, PERFECT_CALM, QUICK_USE, RAID, REPUTATION, RESCUE_PAIR, RETO, SIDE_FORK, STALK, STANCE, STUDY_ACT, stationFocus, stationOfStage, STATUS, SYNERGY, TACTICS, TARGET_LOCK, TEMPERAMENT, TRUST, TURRET, VEHICLES, WAVE_EVENTS, WAVE_VIEW, DESTINATION, type ApexMechanic, type CoreApexBoss, type FieldStationType } from './config'
import { NOCTURNAL } from './nocturnal'
import { affinityOf, newStances, parseStances, pulseOf, type AffinityEffect, type StanceState } from './combat/Affinity'
import { StatusSet } from './combat/Status'
import { parseReport, TacticalLog, type TacticalReport } from './combat/TacticalLog'
import { duoPartner, isDuoLevel, type WaveEventKind } from './combat/WaveEvents'
import { afflict, apexOf, bossAtkMult, bossHpMult, castUltimate, comfortLevel, containmentShot, coreApex, effectOf, ELITE_AFFIXES, enemiesInWave, enemyAtk, enemyHp, fadeFlash, flashHit, isColossal, isFormation, overcharge, readiness, Squad, squadDps, squadPower, strike, turretPulse, waveRecovery, type EnemyAffix, type Formation, type ShotKind } from './combat/Combat'
import { useSupply, type SuppliesState } from './combat/FieldSupplies'
import type { DroneMode, QuickId } from './crew/FieldCrew'
import { endlessFoe, isMark, type RaidFoe, type RaidKind, type RaidPlan } from './endgame/Challenge'
import { SPECIALIST_IDS, type SpecialistId } from './SpecialistSystem'
import { canStage, halfOf, HERD_KINDS, herdBit, HerdScene, type HerdKind } from './HerdScene'
import { RescuePair } from './RescuePair'
import { newCamp, Stalk, type StalkCamp } from './StalkSystem'
import { canCharge, type AttackPlan } from './Standoff'
import { catchChance } from './FieldRisk'
import { isForkPick, isForkPref, type ForkPick, type ForkPref } from './SideFork'
import { actMove, ALL_STUDIES, isHunter, nerveOf, pairWait, perform, STUDY_KINDS, studyAct, takesTwo, reachOf, type ActRoom, type StudyKind } from './StudyActs'
import { ALL_SPECIES, isSpeciesId, perSpecies, RARITIES, SPECIES, TEMPERAMENT_OF, TRUST_OF, TRUSTS, type BodySize, type Diet, type SpeciesDef, type SpeciesId, type Trust } from './speciesCatalog'
import { appearsIn, demoBiomeAllowed } from './demo'
import { randInt, randRange, type Rng } from './types'
import { BIOMES, isPlayableBiome, LEGACY_UNLOCK, PLAYABLE_BIOMES, RIFT, isSea, type PlayableBiomeId } from './world/biomes'

/**
 * Expedición de campo: cada nivel de isla son 6 estaciones automáticas (`FIELD_STATIONS.cycle`): dos excavaciones,
 * dos safaris documentales, un rescate urgente y el Hito Apex. Nadie ataca a un animal en libertad: el motor es el
 * mismo de siempre, pero `hp` es el trabajo que falta (estrato por retirar, expediente por completar, animal por
 * estabilizar), los golpes del equipo son trabajo hecho y los del «enemigo», el desgaste del entorno sobre el
 * Aguante de Campo. Si el Aguante se agota, el equipo se reagrupa 3 s y repite la estación (o baja un nivel tras
 * 2 fallos seguidos en el Hito Apex): nunca se atasca. Los clics son opcionales. La pelea de verdad queda para las
 * fugas del Parque (`ContainmentEmergencySystem`) y el Simulacro de la Arena (estación `containment`).
 */
export type TrailEventKind = 'track' | 'nest' | 'fossil' | 'encounter'
/** `breach`: un nadador que salta fuera del agua. */
export type DinoPose = 'idle' | 'walk' | 'eat' | 'roar' | 'breach'
/** Lo que se hace con el objetivo en curso: una estación de campo o contenerlo (solo en la Arena del santuario). */
export type StationKind = FieldStationType | 'containment'

export interface TrailEvent {
  kind: TrailEventKind
  /** Posición en pantalla (px desde la izquierda de la franja). */
  x: number
  /** Especie asociada (huella, nido, encuentro) o del ADN del fósil. */
  species: SpeciesId
  /** Progreso de la tarea (huella/nido/fósil) 0..1. */
  progress: number
  /** Encuentro: calma 0..calmMax y estrés 0..100. */
  calm: number
  stress: number
  /** Calma necesaria (sube con la rareza y el nivel de expedición). */
  calmNeeded: number
  photoTimer: number
  pose: DinoPose
  poseTimer: number
  /** Revelado por la Bengala de Rastreo (siempre especie rara o fósil de ámbar). */
  flared: boolean
  /** Fósil con huevo de ámbar garantizado. */
  amber: boolean
  /** Variante de color rara (Feromona de Ámbar o Bengala): llega al parque como rara. */
  rareVariant: boolean
  active: boolean
  // ---- combate
  hp: number
  maxHp: number
  shield: number
  maxShield: number
  atk: number
  elite: boolean
  boss: boolean
  affix: EnemyAffix
  /** (L4·3) Estados alterados (objeto propio, reciclado). */
  readonly status: StatusSet
  sedate: number
  /** Ataque cargado del Jefe: segundos restantes del aviso (−1 = sin carga). */
  charge: number
  chargeCd: number
  shieldCd: number
  attackT: number
  /** (L4·41) Segundos desde su último golpe (solo presentación). */
  struckT: number
  struckBig: boolean
  /** Destello al recibir un golpe (s) y tiempo hasta que pueda volver a destellar. */
  hitFlash: number
  flashRest: number
  /** Animación de sometimiento (s restantes, −1 = combatiendo). */
  subdue: number
  /** (L2·21) Ventana «curiosa» de Calma Perfecta: s restantes (≤0 cerrada) y espera hasta la próxima. */
  curious: number
  curiousCd: number
  /** Calma Perfecta ya lograda en este encuentro. */
  perfect: boolean
  /** (L3·1) Jefe Apex Desatado (2.ª fase) y su variante: embestida doble o escudo de emergencia. */
  unleashed: boolean
  ram: boolean
  /** Segundo golpe de la embestida doble: s restantes (−1 = ninguno). */
  ramFollow: number
  /** (L3·4) Llamada de Manada: este dinosaurio ataca más rápido. */
  haste: boolean
  /** (L3·4) Nube de Esporas: s hasta la próxima nube. */
  sporeT: number
  /** (L3·5) Dardos de Ámbar cargados contra este Jefe. */
  darted: boolean
  /** (L3·27) Variante Ancestral (Sima Geotérmica o modificador semanal): más dura, más ADN y fondos. */
  ancestral: boolean
  /** (L4·4) Emboscada Aérea: cae en picado y abre con un golpe telegrafiado (se apaga tras darlo). */
  ambush: boolean
  /** (L4·4) Cae en picado mientras se acerca (solo presentación). */
  diving: boolean
  /** (L4·4) Botín extra del evento de oleada (fracción de fondos). */
  bounty: number
  /** (L4·7) Portador de la Fiebre de Ámbar: huye sin atacar. */
  fever: boolean
  /** (Extra·2) Segundos de forcejeo y cansancio acumulado (daño extra que recibe). */
  fightT: number
  tired: number
  /** Ficha de Jefe Apex principal (null = Jefe secundario, de isla exterior o dinosaurio normal). */
  core: CoreApexBoss | null
  /** Su mecánica: s hasta la próxima vez (−1 = sin reloj), veces que ha saltado, s que quedan de regeneración y si ya la frenaron. */
  apexT: number
  apexN: number
  apexLeft: number
  apexCut: boolean
  /** Frenesí Glacial: ataque acumulado (fracción). */
  frenzy: number
  // ---- estación de campo
  station: StationKind
  /** El objetivo es un yacimiento (excavación o Yacimiento Colosal), no un animal. */
  site: boolean
  /** Veta dorada: s que le quedan a la vista (≤0 = no se ve), s hasta que asome (−1 = no saldrá) y si ya se tocó. */
  vein: number
  veinCd: number
  golden: boolean
  /** Fotos hechas a este objetivo y si alguna fue Foto de Portada. */
  photos: number
  cover: boolean
  /** Duración de la despedida (`subdue` cuenta hacia atrás desde aquí). */
  outro: number
  /** Paseo de un animal en su rutina: puesto, destino y hacia dónde mira (1 = al equipo). */
  homeX: number
  roamTo: number
  face: 1 | -1
}

/** (L4·5) Cría perdida detrás de su adulto. */
export interface LostCalf {
  /** `waiting`: asustada; `saved`: corre hacia el equipo; `gone`: se marcha. */
  state: 'none' | 'waiting' | 'saved' | 'gone'
  species: SpeciesId
  /** Segundos que quedan (empieza a contar al trabar combate). */
  left: number
  /** Salida de escena: s restantes. */
  leave: number
  /** Centro en la franja (px). */
  x: number
}

/**
 * (L3·25/27/29) Modificadores de la expedición que fija GameWorld cada segundo: Expedición Semanal
 * (dieta única, Élites, dureza y botín), variantes Ancestrales y especie migratoria del día.
 */
export interface ExpeditionMods {
  /** Solo aparece esta dieta (el Jefe Apex no cambia); null = todas. */
  diet: Diet | null
  eliteMult: number
  enemyHpMult: number
  enemyAtkMult: number
  lootMult: number
  /** Todos los enemigos son Ancestrales. */
  ancestral: boolean
  /** Especie migratoria del día y la isla a la que llegó (aparece ×3 allí). */
  migrant: SpeciesId | null
  migrantBiome: PlayableBiomeId | null
  /** (L4·76) Especie objetivo del reto: aparece mucho más y nunca falta en la última oleada antes del Jefe. */
  target: SpeciesId | null
}

/** (L4·74–75) Incursión en curso: ocupa el sitio de la expedición, que espera aparte tal como estaba. */
export interface RaidRun {
  readonly kind: RaidKind
  readonly foes: readonly RaidFoe[]
  /** Oleada en curso: 1–5 en el Simulacro, la profundidad en la Expedición Sin Fin. */
  wave: number
  /** Oleadas superadas y segundos que lleva. */
  cleared: number
  time: number
  /** Terminada: s que quedan antes de volver a la expedición, y si se ganó. */
  outro: number
  won: boolean
}

/** (L3·2) Maniobras Coordinadas (Definitiva Combinada). */
export type ComboId = 'seismic_net' | 'sedative_flash' | 'biosonic' | 'smart_mesh' | 'laser_scan'
export function comboOf(a: SpecialistId, b: SpecialistId): ComboId {
  // (L4·13) Las dos Maniobras propias de la Bio-Ingeniera.
  if (a === 'engineer' || b === 'engineer') {
    const other = a === 'engineer' ? b : a
    if (other === 'ranger') return 'smart_mesh'
    if (other === 'paleontologist') return 'laser_scan'
  }
  if (a === 'photographer' || b === 'photographer') return 'sedative_flash'
  if (a === 'vet' || b === 'vet') return 'biosonic'
  return 'seismic_net'
}

/** (1) Pistas del suelo: huellas en lodo, ramas rotas, nidos vacíos, escamas mudadas. */
export type ClueKind = 'mud' | 'branch' | 'nest' | 'scale'
export const CLUE_KINDS: readonly ClueKind[] = ['mud', 'branch', 'nest', 'scale']
export interface ClueSpot {
  active: boolean
  kind: ClueKind
  x: number
}

/** (3) Cebos de expedición. */
export type BaitId = 'ferns' | 'meat' | 'fish' | 'pheromone' | 'resin'
export const BAIT_IDS: readonly BaitId[] = ['ferns', 'meat', 'fish', 'pheromone', 'resin']
/** Dietas a las que atrae cada cebo (la Feromona atrae a la variante rara). */
const BAIT_DIETS: Readonly<Record<BaitId, readonly Diet[]>> = {
  ferns: ['herbivore'],
  meat: ['carnivore'],
  fish: ['swimmer', 'flyer'],
  pheromone: [],
  /** (L2·19) Resina de Ámbar: atrae a las especies del bioma aún no descubiertas. */
  resin: [],
}
/** (L2·21) Encuentros con ventana de Calma Perfecta: raros, legendarios y especies curiosas. */
export function curiousEligible(id: SpeciesId): boolean {
  const r = SPECIES[id].rarity
  return r === 'rare' || r === 'legendary' || TEMPERAMENT_OF[id] === 'curious'
}

export function isBaitId(v: unknown): v is BaitId {
  return typeof v === 'string' && (BAIT_IDS as readonly string[]).includes(v)
}

export interface ExpeditionState {
  biome: PlayableBiomeId
  /** Nivel de expedición por bioma (sube al vencer al Jefe Apex si `autoAdvance`). */
  level: Record<PlayableBiomeId, number>
  /** (Extra·2) Nivel más alto alcanzado en cada isla: se puede volver a cualquiera de los conquistados. */
  best: Record<PlayableBiomeId, number>
  /** (Extra·3) Islas que siguen abiertas aunque falten expediciones (partidas anteriores y premios de reputación). */
  opened: PlayableBiomeId[]
  /** Oleada actual 1..COMBAT.waves (la última es el Jefe Apex). */
  stage: number
  /** Dinosaurios sometidos en la oleada actual. */
  eventsDone: number
  completed: Record<PlayableBiomeId, number>
  /** Dinosaurios sometidos en total. */
  rescues: number
  /** Cebo de la expedición en curso (se gasta al completarla). */
  bait: BaitId | null
  /** Radar de especies raras 0–100 (lo llenan las pistas). */
  radar: number
  /** Especie revelada por el radar: el próximo encuentro (se ve su silueta). */
  revealed: SpeciesId | null
  /** Derrotas del escuadrón (reagrupamientos). */
  escapes: number
  cluesFound: number
  /** v4: avanzar solo al siguiente nivel y derrotas seguidas contra el Jefe Apex. */
  autoAdvance: boolean
  /** Definitiva automática del líder al llenar la energía (activa por defecto). */
  autoUltimate: boolean
  bossFails: number
  /** Victorias contra el Jefe del nivel actual (Dominio: hacen falta COMBAT.clearsToAdvance). */
  clears: number
  /** Nivel de cada isla que se resistió (por él se bajó) y el Poder que tenía el equipo: no se reintenta igual de débil. */
  walls: Partial<Record<PlayableBiomeId, { level: number; power: number }>>
  /** (L3·3) Formación del escuadrón. */
  formation: Formation
  /** (L3·7) Ímpetu: oleadas seguidas superadas sin caer (0–10). */
  momentum: number
  /** (L3·ajuste) Destino de la expedición en curso (se explora al vencer al Jefe Apex). */
  destination: DestinationKind
  /** Semilla del mundo: de ella sale todo lo que hay en cada isla (`world/Island.ts`). */
  seed: number
  /** Dónde está el equipo en la isla (px desde su inicio; −1 = aún no ha llegado) y guaridas ya exploradas (un bit por región). */
  pos: number
  cleared: number
  /** (Extra·5) El otro destino de la encrucijada mientras se pueda elegir, y el preferido cuando salga. */
  destAlt: DestinationKind | null
  destPref: DestinationKind | null
  /** (L5·27) Guardia nocturna: las salidas se hacen de noche, sea la hora que sea. */
  nightWatch: boolean
  /** (L5·28) Qué hace el equipo en un desvío si nadie elige, y lo último que hizo. */
  forkPref: ForkPref
  forkLast: ForkPick | null
  /** (L3·27) Sima Geotérmica abierta (Crónica completa o 1 Nueva Reserva); no se pierde nunca. */
  riftOpen: boolean
  /** (L4·23) Cuenca del Pérmico abierta por una Nueva Reserva (si no, por expediciones). */
  permianOpen: boolean
  /** (L4·2) Modo de disparo de cada especialista. */
  stances: StanceState
  /** (L4·8) El Domo de Emergencia ya se usó en esta expedición. */
  domeUsed: boolean
  /** (L4·7) Esquirlas de ámbar reunidas para el próximo Huevo de Ámbar. */
  amberShards: number
  /** (L4·10) Último Registro Táctico. */
  report: TacticalReport | null
  /** «El Acecho»: safaris seguidos sin ninguno, depredador al que se ha mandado seguir (`any`: el que sea) y safaris que faltan para poder encargar otro. */
  stalk: { since: number; wanted: SpeciesId | 'any' | null; rest: number; peace: number }
  /** (L5·22) Safaris seguidos sin ver una escena de manada. */
  herdSince: number
}

/** (L3·ajuste) Destinos: Guarida del Apex, Hábitat del Apex y Base de investigación abandonada. */
export type DestinationKind = 'cave' | 'nest' | 'outpost' | 'pit' | 'tower' | 'geode' | 'station' | 'dock' | 'arena' | 'shaft'
/**
 * (L4·27) Fosa de Fósiles, Torre de Radio, Geoda de Ámbar, Estación Meteorológica y Muelle Hundido. La Arena de
 * Contención y el Pozo de la Sima (L4·74–75) no salen en ninguna expedición: solo son el escenario de las incursiones.
 */
export const DESTINATION_KINDS: readonly DestinationKind[] = ['cave', 'nest', 'outpost', 'pit', 'tower', 'geode', 'station', 'dock']
/**
 * Destinos de agua en islas de agua y de tierra en las de tierra: en la Laguna solo hay gruta, base submarina y
 * Muelle Hundido; el Muelle no sale en ninguna otra. Bajo tierra no hay torre ni estación.
 */
export function destinationAllowed(kind: DestinationKind, biome: PlayableBiomeId): boolean {
  return lairsOf(biome).includes(kind)
}
export function isDestinationKind(v: unknown): v is DestinationKind {
  return typeof v === 'string' && (DESTINATION_KINDS as readonly string[]).includes(v)
}

/** Poderes de equipo para las tareas que no son de combate (fotos, ADN extra, fósiles). */
export interface TeamPowers {
  tracker: number
  vet: number
  photographer: number
  paleontologist: number
  /** Escáner Geológico activo: más hallazgos. */
  findMult: number
  /** Ráfaga Documental: multiplica fondos de fotos. */
  photoMult: number
  /** (10) Excavación del evento del mundo: fósiles ×2. */
  fossilMult: number
  /** (9) Patentes Genéticas: calma extra. */
  calmMult: number
}

export type ExpeditionOutcome =
  | { type: 'dna'; species: SpeciesId; amount: number; source: TrailEventKind; x: number }
  | { type: 'egg'; species: SpeciesId; x: number }
  | { type: 'funds'; amount: number; x: number }
  /** `min`: estrellas aseguradas (pose especial); `site`: la foto es del yacimiento, no de un animal. */
  | { type: 'photo'; species: SpeciesId; value: number; pose: DinoPose; x: number; rare: boolean; min: 0 | 2 | 3; site: boolean; scene: HerdKind | null }
  /** Esquirlas de ámbar de una excavación (y el Huevo de Ámbar, si con ellas se completa). */
  | { type: 'shards'; n: number; egg: SpeciesId | null; x: number }
  | { type: 'rescued'; species: SpeciesId; rare: boolean; x: number }
  | { type: 'fled'; species: SpeciesId; x: number; xp: number }
  /** `passed`: la pista la ha recogido el equipo al pasar (nadie la había tocado). */
  | { type: 'radar'; full: boolean; species: SpeciesId | null; passed: boolean; x: number }
  | { type: 'stage'; stage: number }
  /** El equipo ha llegado al sitio de la isla al que se le mandó. */
  | { type: 'arrived'; kind: TripKind; ref: number; x: number }
  | { type: 'complete'; biome: PlayableBiomeId; level: number; funds: number; xp: number }
  // ---- combate
  | { type: 'hit'; amount: number; crit: boolean; x: number; onSquad: boolean; effect: AffinityEffect }
  | { type: 'defeated'; species: SpeciesId; elite: boolean; boss: boolean; rare: boolean; ancestral: boolean; funds: number; dna: number; xp: number; x: number; by: SpecialistId; station: StationKind; site: boolean; /** Foto de Portada lograda, y acabado con el equipo tranquilo. */ cover: boolean; calm: boolean; /** (L4·6) Dúo: 0 = Jefe normal, 1 = cae el primero, 2 = cae el último. */ duo: 0 | 1 | 2 }
  | { type: 'ultimate'; id: SpecialistId; auto: boolean; x: number }
  /** (Extra·2) El dinosaurio se cansa, y repliegue a un nivel que se pueda con soltura. */
  | { type: 'tired'; x: number }
  | { type: 'retreat'; level: number }
  /** `darts`: se habían gastado dardos en ese Jefe (el Seguro los devuelve, L4·77). */
  | { type: 'squadDown'; levelDown: boolean; darts: boolean; species: SpeciesId }
  | { type: 'parried'; x: number }
  | { type: 'charge'; x: number }
  | { type: 'heal'; amount: number }
  | { type: 'unleashed'; ram: boolean; x: number }
  /** Un Jefe principal usa su mecánica (`n` = veces en este combate), o el escuadrón se la corta (`full`: del todo). */
  | { type: 'apex'; kind: ApexMechanic; n: number; x: number }
  | { type: 'apexCut'; kind: 'regen' | 'spore_cloud'; full: boolean; x: number }
  | { type: 'combo'; combo: ComboId; a: SpecialistId; b: SpecialistId; x: number }
  | { type: 'momentum'; n: number }
  | { type: 'destination'; kind: DestinationKind; rations: number; wood: number; stone: number; funds: number; supply: boolean; egg: SpeciesId | null }
  // ---- (L4) combate táctico avanzado
  | { type: 'miss'; x: number }
  | { type: 'overload'; amount: number; x: number }
  | { type: 'deepSedation'; x: number }
  | { type: 'waveEvent'; kind: WaveEventKind; species: SpeciesId }
  | { type: 'calf'; saved: boolean; species: SpeciesId; x: number }
  /** (L5·23) Rescate doble: se ve que son dos, la cría queda libre y las dos están a salvo. */
  | { type: 'pair'; what: 'met' | 'freed' | 'safe'; species: SpeciesId; x: number }
  | { type: 'dome' }
  | { type: 'feverStart'; species: SpeciesId }
  | { type: 'feverDrop'; funds: number; x: number }
  | { type: 'feverEnd'; won: boolean; species: SpeciesId; funds: number; shards: number; egg: SpeciesId | null; x: number }
  | { type: 'report'; report: TacticalReport }
  /** (L4·19) Insumo rápido usado solo, y (L4·16) actuación del dron en combate. */
  | { type: 'quick'; id: QuickId }
  /** (L4·74–75) Oleada de una incursión superada, incursión terminada y vuelta a la expedición. */
  | { type: 'raidWave'; kind: RaidKind; wave: number; boss: boolean }
  | { type: 'raidEnd'; kind: RaidKind; won: boolean; wave: number; time: number }
  | { type: 'raidHome' }
  | { type: 'drone'; mode: DroneMode; amount: number }
  // ---- «El Acecho»
  | { type: 'stalk'; what: StalkStep; species: SpeciesId; kind: StudyKind; x: number }
  /** (L5·22) Empieza una escena de manada, o uno de ellos se luce o avisa a los suyos. */
  | { type: 'herd'; what: 'start' | 'call'; species: SpeciesId; kind: HerdKind; x: number }
  /** Se ha presenciado algo que casi nadie ha visto, o los descubrieron y vuelven con lo que habían anotado (`study`, 0–1). */
  | { type: 'studied'; species: SpeciesId; kind: StudyKind; x: number }
  /** Le han plantado cara a un animal y se ha calmado: un estudio que solo se consigue así. */
  | { type: 'faced'; species: SpeciesId; x: number }
  | { type: 'halfStudy'; species: SpeciesId; study: number; funds: number; dna: number; xp: number; x: number }
  /** Ha ganado él: se vuelven con un herido y sin estudio. */
  | { type: 'beaten'; species: SpeciesId; xp: number; x: number }
  /** Una manada en un safari: los ha visto y duda; se arrima a comer de la mano; o huyen todos y queda lo poco que se anotó. */
  | { type: 'stare'; species: SpeciesId; x: number }
  | { type: 'hand'; species: SpeciesId; x: number }
  | { type: 'spooked'; species: SpeciesId; funds: number; dna: number; xp: number; x: number }

/** Lo que va pasando en un acecho. */
export type StalkStep = 'ambush' | 'face' | 'stand' | 'gather' | 'rush' | 'held' | 'slip' | 'calm' | 'trail' | 'creep' | 'watch' | 'sniff' | 'look' | 'safe' | 'snap' | 'still' | 'greet' | 'study' | 'climax' | 'spotted' | 'run' | 'halt' | 'lost' | 'hit' | 'snatch' | 'cage' | 'landed'

export function newExpeditionState(seed = 1): ExpeditionState {
  return {
    biome: 'fern_valley',
    level: { fern_valley: 1, amber_canyon: 1, tar_marsh: 1, frost_plateau: 1, coral_lagoon: 1, ash_peaks: 1, geothermal_rift: 1, ochre_dunes: 1, primordial_canopy: 1, magnolia_vale: 1, permian_basin: 1, mirror_salt: 1, golden_grove: 1, twilight_deep: 1 },
    stage: 1,
    eventsDone: 0,
    completed: { fern_valley: 0, amber_canyon: 0, tar_marsh: 0, frost_plateau: 0, coral_lagoon: 0, ash_peaks: 0, geothermal_rift: 0, ochre_dunes: 0, primordial_canopy: 0, magnolia_vale: 0, permian_basin: 0, mirror_salt: 0, golden_grove: 0, twilight_deep: 0 },
    rescues: 0,
    bait: null,
    radar: 0,
    revealed: null,
    escapes: 0,
    cluesFound: 0,
    best: { fern_valley: 1, amber_canyon: 1, tar_marsh: 1, frost_plateau: 1, coral_lagoon: 1, ash_peaks: 1, geothermal_rift: 1, ochre_dunes: 1, primordial_canopy: 1, magnolia_vale: 1, permian_basin: 1, mirror_salt: 1, golden_grove: 1, twilight_deep: 1 },
    opened: [],
    autoAdvance: true,
    autoUltimate: true,
    bossFails: 0,
    clears: 0,
    walls: {},
    formation: 'balanced',
    momentum: 0,
    destination: 'cave',
    seed,
    pos: -1,
    cleared: 0,
    destAlt: null,
    destPref: null,
    nightWatch: false,
    forkPref: 'turns',
    forkLast: null,
    riftOpen: false,
    permianOpen: false,
    stances: newStances(),
    domeUsed: false,
    amberShards: 0,
    report: null,
    stalk: { since: 0, wanted: null, rest: 0, peace: 0 },
    herdSince: 0,
  }
}

export function totalCompleted(s: ExpeditionState): number {
  let n = 0
  for (const b of PLAYABLE_BIOMES) n += s.completed[b]
  return n
}

/** Desbloqueo por expediciones o, para la Laguna, por la reputación del santuario. */
export function isBiomeUnlocked(s: ExpeditionState, biome: PlayableBiomeId, stars = 0): boolean {
  if (!demoBiomeAllowed(biome)) return false
  if (biome === RIFT) return s.riftOpen
  // (L4·23) La Cuenca del Pérmico también se abre con 1 Nueva Reserva.
  if (biome === 'permian_basin' && s.permianOpen) return true
  if (s.opened.includes(biome) || totalCompleted(s) >= BIOMES[biome].unlockExpeditions) return true
  return biome === 'coral_lagoon' && stars >= REPUTATION.lagoonStars
}

/** Distancia (px) entre el dinosaurio en combate y los siguientes de la cola. */
export const QUEUE_GAP = 70
/** Distancia (centro a centro) a la que se detiene un dinosaurio frente al líder, por tamaño. */
export const STOP_GAP: Readonly<Record<BodySize, number>> = { small: 58, medium: 76, large: 98, huge: 114 }
const MAX_QUEUE = 4
const SIZE_ORDER: readonly BodySize[] = ['small', 'medium', 'large', 'huge']

/** Yacimiento ya excavado: se queda a la vista, con el fósil al aire, mientras el equipo lo mide, lo enyesa y lo recoge. */
export interface DugSite {
  active: boolean
  /** Empieza otra tanda: se va cubriendo. */
  leaving: boolean
  x: number
  species: SpeciesId
  boss: boolean
  serial: number
  fade: number
}
const MAX_DUG = 5
/** Vuelta a la isla por la que se empieza a contar. */
const LAPS = 100

/** Animal del que el equipo se ha despedido: se marcha andando. */
export interface GoneAnimal {
  active: boolean
  species: SpeciesId
  elite: boolean
  boss: boolean
  x: number
  /** s andando (negativo: aún no se ha dado la vuelta) y a qué paso (px/s). */
  t: number
  pace: number
  /** Se lleva a sus crías detrás. */
  /** Crías que la siguen; si es la de un rescate doble, a qué distancia de ella va (px). */
  young: 0 | 1 | 2
  kid: number
}

/** Sitios de la isla a los que se puede mandar al equipo: un paraje, el embarcadero, la bocamina, un desvío o un punto cualquiera. */
export type TripKind = 'mark' | 'harbor' | 'mine' | 'sky' | ForkPick | 'ground'
export interface Trip {
  on: boolean
  kind: TripKind
  /** Cuál (el índice del paraje) y dónde se para el equipo (px del mundo). */
  ref: number
  x: number
  /** s que se queda mirando, y si ya ha llegado. */
  stay: number
  there: boolean
}
/** Lo que sobresale algo clavado en el suelo hacia la izquierda de su sitio (px): con esto fuera, aún no se ve. */
const AHEAD_EDGE = 80
/** Por debajo de esta velocidad (px/s) la manada se da por parada. */
const HERD_STILL = 2

/** Marcha que arranca y frena con suavidad (0–1 → 0–1). */
const RAMP = 0.28
function glide(u: number): number {
  const top = 1 / (1 - RAMP)
  if (u < RAMP) return (top * u * u) / (2 * RAMP)
  if (u > 1 - RAMP) return 1 - (top * (1 - u) * (1 - u)) / (2 * RAMP)
  return top * (u - RAMP / 2)
}

export class ExpeditionSystem {
  /** Enemigo en curso. Un solo objeto reciclado: sin asignaciones por frame. */
  readonly event: TrailEvent = {
    kind: 'encounter', x: 0, species: 'triceratops', progress: 0, calm: 0, stress: 0, calmNeeded: 100,
    photoTimer: 0, pose: 'idle', poseTimer: 0, flared: false, amber: false, rareVariant: false, active: false,
    hp: 1, maxHp: 1, shield: 0, maxShield: 0, atk: 1, elite: false, boss: false, affix: 'none', status: new StatusSet(), sedate: 0,
    charge: -1, chargeCd: 0, shieldCd: 0, attackT: 0, struckT: 99, struckBig: false, hitFlash: 0, flashRest: 0, subdue: -1, curious: 0, curiousCd: 0, perfect: false,
    unleashed: false, ram: false, ramFollow: -1, haste: false, sporeT: 0, darted: false, ancestral: false,
    ambush: false, diving: false, bounty: 0, fever: false, fightT: 0, tired: 0,
    core: null, apexT: -1, apexN: 0, apexLeft: 0, apexCut: false, frenzy: 0,
    station: 'excavation', site: true, vein: 0, veinCd: -1, golden: false, photos: 0, cover: false, outro: 0.4, homeX: 0, roamTo: 0, face: 1,
  }
  /** (L3·25/27/29) Modificadores activos (los rellena GameWorld; objeto reutilizado). */
  readonly mods: ExpeditionMods = { diet: null, eliteMult: 1, enemyHpMult: 1, enemyAtkMult: 1, lootMult: 1, ancestral: false, migrant: null, migrantBiome: null, target: null }
  /** Cola de la oleada (especies); `event` es `queue[eventsDone]`. Array fijo reutilizado. */
  readonly queue: SpeciesId[] = ['triceratops', 'triceratops', 'triceratops', 'triceratops']
  queueLen = 1
  /** (L3·ajuste) Élite y afijo de cada puesto de la cola, decididos al formarse la oleada (se ven antes de llegar). */
  readonly queueElite: boolean[] = [false, false, false, false]
  readonly queueAffix: EnemyAffix[] = ['none', 'none', 'none', 'none']
  /** Escala de las distancias de la cola según el ancho de la ventana. */
  gapScale = 1
  /** Separación entre los dinosaurios en espera (se reparten hasta el borde derecho). */
  waitGap = 140
  /** La transición en curso es la entrada de una oleada nueva desde el borde (todos caminan juntos). */
  private entering = false
  /** Marcha en curso: el equipo va hasta la estación siguiente, a pie o en el vehículo (`leg`). */
  marching = false
  readonly leg = new Leg()
  /** Siguen en el vehículo, que se ha parado solo para cambiar de rumbo. */
  aboard = false
  /** Falta gente por subir al vehículo: que espere (lo pone GameWorld cuando la escena está a la vista). */
  boarding = false
  /**
   * Regiones de la isla, contadas sin parar: la de las estaciones de esta expedición, la de la guarida a la que va (la
   * misma, o la siguiente si se toma el otro camino) y la de la última guarida explorada.
   */
  site = 0
  lair = 0
  explored = -1
  /** El equipo va adonde se le ha mandado, aunque haya que volver atrás. */
  ordered = false
  /** Visita encargada a un sitio de la isla. */
  readonly trip: Trip = { on: false, kind: 'ground', ref: -1, x: 0, stay: 0, there: false }
  /** Opacidad de lo que es de la isla: en una incursión se funde con su escenario, y al volver, al revés. */
  islandA = 1
  /** Escenario de la incursión: borde izquierdo y fundido de entrada; y el de la que acaba de terminar, que se desvanece. */
  destX = 0
  destFadeIn = 1
  destPrevKind: DestinationKind = 'arena'
  destPrevX = 0
  destPrevA = 0
  /** Sitio al que se vuelve tras una incursión. */
  private homeDistance = 0
  /** Lo que espera en la estación siguiente, visto de lejos. */
  readonly ahead: AheadStation = newAhead()
  /** 0–1 de la exploración de la guarida (−1 = no se está explorando). */
  private exploreU = -1
  /** Opacidad de lo que está clavado en la estación en curso (menos de 1 solo si apareció ya a la vista). */
  siteFade = 1
  /** Safari en marcha: velocidad de la manada (px/s), camino que le queda y s hasta que eche a andar o se pare. */
  herdV = 0
  private herdLeft = 0
  /** Matas tras las que se esconde el equipo para acercarse a una manada: x de la primera, cuántas y su azar. Clavadas en el suelo. */
  /** `edge`: hasta dónde quedan por delante cuando el que guiaba la manada ya no está entre ellas. */
  readonly cover = { x: -1e4, n: 0, seed: 0, edge: 1e9 }
  /** s que le quedan al animal con la cabeza levantada, mirando hacia el equipo. */
  wary = 0
  private waryCd = 0
  /** El carácter de la manada de este safari: el de quien la guía. */
  herd: Trust = 'wary'
  /** Una esquiva los ha visto: s hasta que se decide a huir (mientras, nadie se mueve). Y s que hace que huyeron todos (cuenta atrás). */
  private nerves = 0
  fled = 0
  /** Una manada esquiva que aún no los ha mirado: al llegar es lo primero que hace, y hasta entonces nadie empieza. */
  private alert = false
  /** No va a huir: en cuanto se decida, carga. */
  private hot = false
  /** Hoy está de malas: la primera vez que los mire, se les encara. */
  private temper = false
  /** Una sociable se arrima a comer de la mano: s que le quedan (0: no) y s hasta la próxima vez. */
  hand = 0
  private handCd = 0
  private herdT = 0
  private herdOn = false
  /** (Extra·5) Cartel de la encrucijada. */
  readonly sign = new Crossroads()
  /** Distancia inicial y duración de la transición en curso (tiempo constante aunque la distancia cambie). */
  private approach = 1
  private approachTime = 1
  /** Daño ya sufrido por cada puesto de la cola antes de llegar al frente (salpicadura). */
  private readonly wounds = new Float64Array(MAX_QUEUE)
  /** (L4·4) Evento de la oleada en curso y oleadas que faltan para el próximo. */
  waveEvent: WaveEventKind | null = null
  private wavesToEvent: number
  /** (L4·4) Manada Protectora: turno del escudo (true = el del frente) y s restantes. */
  guardFront = true
  private guardT = 0
  /** (L4·5) Cría perdida (objeto reciclado). */
  /** (L5·23) La cría atrapada junto a su madre en un rescate doble. */
  readonly pair = new RescuePair()
  readonly calf: LostCalf = { state: 'none', species: 'triceratops', left: 0, leave: 0, x: 0 }
  /** (L4·6) Dúo de Caza: el Jefe de la oleada viene en pareja; s hasta el próximo golpe de apoyo. */
  duo = false
  twinT = 0
  private twinFromX = 0
  /** (L4·7) Fiebre de Ámbar: pendiente de empezar, s restantes y último décimo de vida que soltó botín. */
  private feverPending = false
  feverT = 0
  private feverMark = 1
  /** «El Acecho» en curso, y px/s a los que anda quien lo sigue (o corre el animal si los descubre). */
  readonly stalk = new Stalk()
  /** El puesto de ahora y el del acecho anterior, que sigue donde se dejó. */
  readonly camps: readonly [StalkCamp, StalkCamp] = [newCamp(), newCamp()]
  private camp = 0
  private chaseV = 0
  /** Los fija GameWorld: lo que ocultan la noche y la niebla (0–1), la mano del equipo para esto (0–1) y lo ya presenciado de cada especie (bits). */
  concealment = 0
  stalkSkill = 0
  studied: ((id: SpeciesId) => number) | null = null
  /** (L5·22) Lo que está haciendo la manada, y las escenas ya fotografiadas de cada especie (bits). */
  readonly scene = new HerdScene()
  staged: ((id: SpeciesId) => number) | null = null
  /** Azar del último safari que se formó: lo comparten el acecho y las escenas, para no mover el de la expedición. */
  private fate: Rng | null = null
  /** Borde derecho del vehículo o de quien aún corre hacia él (px de la pantalla): el animal nunca llega. */
  vehicleRear = 0
  /** Lo que ha dejado dicho quien juega para cuando un animal cargue. */
  onAttack: AttackPlan = 'auto'
  /** Nadie mira la expedición (o ha pedido calma): no hay a quien preguntar. */
  unattended = false
  /** Queda gente por bajar del vehículo o muy atrás: el rastro espera. */
  strays = false
  /** Alguien asoma aún por delante del puesto. */
  exposed = false
  /** El jugador lleva a quien abre la marcha y no quiere avanzar: nadie lo hace. */
  leadStops = false
  /** (L4·9) Puesto de la cola marcado como objetivo prioritario (−1 = ninguno). */
  private lockSlot = -1
  /** (L4·10) Contadores de la expedición en curso. */
  readonly log = new TacticalLog()
  /** Escuadrón en combate (HP, energía, buffs y proyectiles). */
  readonly squad = new Squad()
  /** Líder actual (lo fija GameWorld): su Definitiva es la que se dispara. */
  leader: SpecialistId = 'tracker'
  /** (Fase 2) Bono de daño de Maestría de Campo por especie (lo rellena GameWorld). */
  readonly mastery: Record<SpeciesId, number> = perSpecies(() => 0)
  /** Pistas del suelo (pool fijo, reciclado). */
  readonly clues: readonly ClueSpot[] = Array.from({ length: CLUES.max }, () => ({ active: false, kind: 'mud' as ClueKind, x: 0 }))
  private nextClue: number = CLUES.gapMin
  hasEvent = false
  /** El equipo camina (el mundo hace scroll) o está parado combatiendo. */
  walking = true
  /** El suelo se está moviendo en este tick, y px que le quedan por pasar en la transición en curso. */
  moving = false
  /**
   * Px que avanza el equipo en este tick, con sus decimales. El suelo pasa por píxeles enteros (`distance`), y todo lo que hay en él,
   * a la vez: nada tiembla sobre el terreno. `spare` = lo andado que aún no llega a un píxel (de −0,5 a 0,5).
   */
  flow = 0
  spare = 0
  ground = 0
  /** 0–1 de la transición en curso (la marcha arranca y frena con suavidad). */
  private approachU = 0
  /** Puesto que ocupa en pantalla el yacimiento en curso: el equipo va de uno a otro, no la roca hacia el equipo. */
  private siteSlot = 0
  /** Yacimientos ya excavados que siguen a la vista hasta que se levanta el campamento (reciclados). */
  readonly dug: readonly DugSite[] = Array.from({ length: MAX_DUG }, () => ({ active: false, leaving: false, x: 0, species: 'triceratops' as SpeciesId, boss: false, serial: -1, fade: 0 }))
  /** Animales que se marchan porque el equipo se va a otra parte (reciclados). */
  readonly gone: readonly GoneAnimal[] = Array.from({ length: MAX_QUEUE }, () => ({ active: false, species: 'triceratops' as SpeciesId, elite: false, boss: false, x: 0, t: 0, pace: JOURNEY.leave as number, young: 0 as 0 | 1 | 2, kid: 0 }))
  /** Número de orden del objetivo actual (solo para seguirle la pista mientras la cola avanza; no se guarda). */
  serial = 0
  /** Distancia recorrida (px) para el parallax. */
  distance = 0
  /** Coordenada x del frente del equipo (la fija la vista con resize). */
  teamFrontX = 200
  width = 1280
  private flareQueued = false
  /** (L2·21) Ventanas de Calma Perfecta activas (GameWorld las apaga en el tick oculto). */
  windows = true
  /** (L2·19) ¿Especie aún no descubierta? (lo enlaza GameWorld con el Álbum para la Resina de Ámbar). */
  undiscovered: ((id: SpeciesId) => boolean) | null = null
  /** (F3·26) Efecto del clima en el daño enemigo y en las variantes raras (lo fija GameWorld). */
  weatherEnemyAtk = 0
  /** (F5·42) Velocidad extra entre encuentros (todoterreno). */
  speedBonus = 0
  /** (L4·14–16) Los fija el mundo: radar y Élites extra, módulo del dron (null = sin dron) y uso automático de insumos. */
  radarMult = 1
  eliteBonus = 0
  drone: DroneMode | null = null
  autoQuick: Readonly<Record<QuickId, boolean>> = { battery: false, repair: false }
  weatherRare = 0
  /** (L4·25) Fracción de golpes enemigos que falla por el clima. */
  weatherMiss = 0
  /** (L3·2) Pareja del líder para la Maniobra Coordinada y si la sinergia la habilita en cada Definitiva. */
  comboPartner: SpecialistId | null = null
  comboAlways = false
  /** (L3·5) Insumos de Campo (los enlaza GameWorld). */
  supplies: SuppliesState | null = null
  /** (L3·4) La última Élite con Llamada de Manada acelera al siguiente de la cola. */
  private packNext = false
  /** (L3·8) Último especialista en golpear (a quien se atribuye el ADN de la baja). */
  private lastHit: SpecialistId = 'tracker'
  /** Especie de esta isla más cerca de llegar al Parque (la pone GameWorld): es la que pide auxilio en el rescate. */
  wanted: (() => SpeciesId | null) | null = null
  /** Poderes del último paso (la foto de un clic se paga igual que las demás). */
  private powers: TeamPowers | null = null
  private readonly out: ExpeditionOutcome[] = []
  /** (L4·74–75) Incursión en curso, la expedición que espera mientras tanto y la dureza de la oleada actual. */
  raid: RaidRun | null = null
  private home: ExpeditionState | null = null
  private foe: RaidFoe | null = null

  constructor(public state: ExpeditionState, private readonly rng: Rng) {
    this.wavesToEvent = randInt(rng, WAVE_EVENTS.everyMin, WAVE_EVENTS.everyMax)
    this.settle()
  }

  /** Partida cargada: se olvida lo que pasaba en la oleada anterior (los contadores empiezan de cero). */
  reload(): void {
    this.raid = this.home = this.foe = null
    this.squad.healScale = 1
    this.restartWave(false)
    this.clearDug()
    this.resetRun()
    this.destPrevA = 0
    this.explored = -1
    this.settle()
  }

  /** (L4·8/10) Nueva expedición: registro a cero. El Domo se rearma aparte (se guarda en la partida). */
  private resetRun(): void {
    this.log.reset()
    this.squad.mitigated = 0
  }

  get biome(): PlayableBiomeId {
    return this.state.biome
  }

  get level(): number {
    return this.state.level[this.state.biome]
  }

  get isBossWave(): boolean {
    return this.state.stage >= COMBAT.waves
  }

  /** Estación en curso. En el Simulacro de la Arena no hay estaciones: se contiene al dinosaurio. */
  get station(): StationKind {
    return this.raid?.kind === 'rush' ? 'containment' : stationOfStage(this.state.stage)
  }

  /** ¿El objetivo de la estación en curso es un yacimiento? (los que esperan, también). */
  get digging(): boolean {
    const st = this.station
    return st === 'excavation' || (st === 'apex_milestone' && isColossal(this.state.biome, this.level))
  }

  // ---------------------------------------------------------------- (L4·74–75) incursiones

  /** La expedición de verdad: durante una incursión, la que espera (islas, niveles y récords salen de aquí). */
  get campaign(): Readonly<ExpeditionState> {
    return this.home ?? this.state
  }

  /** Lo que se guarda en la partida: una incursión a medias no se guarda, pero lo que cuenta para siempre, sí. */
  get saved(): ExpeditionState {
    const h = this.home
    if (!h) return this.state
    return {
      ...this.state,
      seed: h.seed, pos: h.pos, cleared: h.cleared,
      biome: h.biome, level: h.level, stage: h.stage, eventsDone: h.eventsDone, bait: h.bait, clears: h.clears, bossFails: h.bossFails,
      momentum: h.momentum, destination: h.destination, destAlt: h.destAlt, domeUsed: h.domeUsed, report: h.report,
    }
  }

  /** Empieza una incursión con el escuadrón entero. La expedición en curso se queda esperando. */
  startRaid(plan: RaidPlan): void {
    this.leaveRaid()
    const h = this.state
    this.home = h
    this.raid = { kind: plan.kind, foes: plan.foes, wave: plan.from, cleared: 0, time: 0, outro: 0, won: false }
    // Islas abiertas, totales y modos de disparo se comparten; nivel, oleada y destino son de la incursión.
    this.state = {
      ...h, biome: plan.biome, level: { ...h.level }, bait: null, clears: 0, bossFails: 0, momentum: 0,
      destination: plan.kind === 'rush' ? 'arena' : 'shaft', destAlt: null, domeUsed: false,
    }
    this.homeDistance = this.distance
    this.destPrevA = 0
    this.halt()
    if (plan.biome !== h.biome) this.islandA = 0
    this.changeScene()
    this.restartWave(true)
    this.nextFoe(this.raid)
    this.freshSquad()
    // Todas las marcas empiezan igual: sin energía guardada.
    this.squad.energy = 0
    this.squad.healScale = plan.kind === 'rush' ? RAID.rushMedicine : 1
  }

  /** Fija el rival de la oleada en curso y su sitio en el ciclo (la 6.ª es siempre la del Jefe). */
  private nextFoe(r: RaidRun): void {
    const s = this.state
    const foe = r.kind === 'rush' ? (r.foes[r.wave - 1] ?? null) : endlessFoe(r.wave)
    this.foe = foe
    s.level[s.biome] = foe ? foe.level : 1
    s.stage = r.kind === 'rush' || isMark(r.wave) ? COMBAT.waves : ((r.wave - 1) % RAID.endlessMark) + 1
  }

  /** Entra (o se va) el escenario de una incursión. */
  private changeScene(): void {
    this.forgetTrail()
    this.destFadeIn = 0
    this.destX = this.raid ? this.destTarget() : 0
    this.clearDug()
    for (const c of this.clues) c.active = false
    for (const c of this.camps) c.on = false
    this.scene.pool = this.cover.x = -1e4
  }

  private freshSquad(): void {
    const sq = this.squad
    sq.hp = sq.stats.maxHp
    sq.regroup = 0
    sq.slowed = false
    sq.clearApex()
    sq.camouflaged = false
    sq.adrenaline = 0
    sq.dome = 0
  }

  private raidWaveDone(r: RaidRun, boss: boolean): void {
    r.cleared++
    const sq = this.squad
    if (r.kind === 'rush') sq.hp = Math.min(sq.stats.maxHp, sq.hp + sq.stats.maxHp * RAID.rushHeal)
    else sq.heal(waveRecovery(sq.stats), 'vet', true)
    const s = this.state
    if (r.kind === 'endless' && s.momentum < TACTICS.momentumMax) {
      s.momentum++
      this.out.push({ type: 'momentum', n: s.momentum })
    }
    this.out.push({ type: 'raidWave', kind: r.kind, wave: r.wave, boss })
    if (r.kind === 'rush' && r.wave >= r.foes.length) return this.endRaid(r, true)
    r.wave++
    this.nextFoe(r)
  }

  /** Se acabó: unos segundos con el resultado a la vista y de vuelta a la expedición. */
  private endRaid(r: RaidRun, won: boolean): void {
    r.won = won
    r.outro = RAID.outro
    this.clearWave()
    this.hasEvent = false
    this.walking = false
    if (!won) this.squad.regroup = RAID.outro
    this.out.push({ type: 'raidEnd', kind: r.kind, won, wave: r.cleared === 0 ? 0 : won ? r.wave : r.wave - 1, time: r.time })
  }

  /** Abandona la incursión (si la hay) y retoma la expedición donde estaba. Devuelve si había alguna. */
  leaveRaid(): boolean {
    const h = this.home
    if (!h) return false
    const prev = this.state.destination
    const same = this.state.biome === h.biome
    this.state = this.saved
    this.raid = this.home = this.foe = null
    this.squad.healScale = 1
    // El escenario se desvanece donde estaba y vuelve la isla, en el sitio en el que se dejó.
    this.destPrevKind = prev
    this.destPrevX = this.destX
    this.destPrevA = same ? 1 : 0
    this.islandA = same ? 0 : 1
    this.distance = this.homeDistance
    this.changeScene()
    this.restartWave(false)
    this.resetRun()
    this.freshSquad()
    return true
  }

  private readonly pulseNow: CombatPulse = { stage: 1, waves: COMBAT.waves, fighting: false, elite: false, event: false, squadHp: 1, combat: false, boss: false, bossHp: 1, unleashed: false, destination: false, dread: 0 }
  /** Cómo de apretada está la cosa, para la música (objeto reutilizado). */
  get pulse(): Readonly<CombatPulse> {
    const p = this.pulseNow
    const e = this.event
    p.stage = this.state.stage
    p.dread = this.stalk.dread
    p.fighting = e.active && !this.walking && !this.stalk.on
    p.elite = p.fighting && e.elite
    p.event = this.waveEvent !== null || this.duo || this.feverT > 0
    p.squadHp = this.squad.hp / Math.max(1, this.squad.stats.maxHp)
    p.combat = this.station === 'containment'
    p.boss = this.isBossWave
    p.bossHp = e.boss ? e.hp / Math.max(1, e.maxHp) : 1
    p.unleashed = e.boss && e.unleashed
    p.destination = this.exploring
    return p
  }

  resize(width: number): void {
    const front = this.teamFrontX
    this.fit(width)
    if (this.raid) this.destX = this.destTarget()
    // El equipo sigue en el mismo sitio de la isla, y lo que está en el suelo, a la misma distancia de él.
    const d = this.teamFrontX - front
    if (d === 0) return
    this.distance -= d
    this.homeDistance -= d
    this.ahead.x += d
    const e = this.event
    e.x += d
    e.homeX += d
    e.roamTo += d
    for (const q of this.dug) q.x += d
    for (const c of this.clues) c.x += d
    for (const g of this.gone) g.x += d
    for (const c of this.camps) c.x += d
    this.scene.pool += d
    this.cover.x += d
    this.cover.edge += d
    this.tickPlaces(0)
  }

  private fit(width: number): void {
    this.width = width
    // (L3·ajuste) Escuadra a la izquierda; la oleada en espera se reparte por todo el lado derecho.
    const front = Math.min(WAVE_VIEW.frontMax, Math.max(WAVE_VIEW.frontMin, width * WAVE_VIEW.frontRatio))
    this.teamFrontX = Math.round(Math.min(front, Math.max(170, width * WAVE_VIEW.narrow, Math.min(WAVE_VIEW.cornerMax, width * WAVE_VIEW.corner))))
    this.gapScale = Math.min(WAVE_VIEW.gapScaleMax, Math.max(1, width / 1280))
    const firstSlot = this.teamFrontX + WAVE_VIEW.fightOffset + WAVE_VIEW.firstGap * this.gapScale
    this.waitGap = Math.max(WAVE_VIEW.gapMin, (width - WAVE_VIEW.rightMargin - firstSlot) / Math.max(1, WAVE_VIEW.maxWaiting - 1))
  }

  /** Escenario de una incursión: se ve entero en el borde derecho. */
  destTarget(): number {
    return Math.max(this.width - DESTINATION.span[this.state.destination] - DESTINATION.margin, this.teamFrontX + DESTINATION.clear)
  }

  /** Dónde queda la guarida cuando el equipo llega a ella: en pantallas anchas no se para más lejos, y se ve entera. */
  get lairRest(): number {
    const view = this.width - Math.min(DESTINATION.span[this.state.destination] + DESTINATION.margin, JOURNEY.lairView)
    return Math.max(Math.min(view, this.teamFrontX + JOURNEY.lairReach), this.teamFrontX + DESTINATION.clear)
  }

  // ---------------------------------------------------------------- la isla

  get island(): Island {
    return islandOf(this.state.biome, this.state.seed)
  }

  /** Sitio de la isla en el que va el frente del equipo (px, contados sin parar). */
  get pos(): number {
    return this.distance + this.teamFrontX
  }

  /** Borde izquierdo en pantalla de la guarida de la región `n`, y si ya se ha explorado. */
  lairX(n: number): number {
    return this.island.lairAt(n) - this.distance
  }

  isCleared(n: number): boolean {
    return (this.state.cleared & (1 << ringOf(n))) !== 0
  }

  /** Sitio en el que se para el equipo para la estación `stage` (1–6). */
  placeOf(stage: number): number {
    return stage >= COMBAT.waves ? this.island.lairAt(this.lair) - (this.lairRest - this.teamFrontX) : this.island.siteAt(this.site, stage)
  }

  /** Primera región cuya estación `stage` no se ha quedado atrás. */
  private regionAhead(stage: number): number {
    const at = this.pos - ISLAND.slack
    const i = this.island
    let n = Math.floor(at / ISLAND.region) - 1
    while ((stage >= COMBAT.waves ? i.lairAt(n) - (this.lairRest - this.teamFrontX) : i.siteAt(n, stage)) < at) n++
    return n
  }

  /** Coloca al equipo en su sitio de la isla y decide el camino desde ahí. */
  private settle(): void {
    const s = this.state
    this.halt()
    this.forgetTrail()
    const landing = s.pos < 0
    if (landing) {
      // Recién desembarcado; una partida de antes, a unos pasos de su estación.
      this.site = this.lair = 0
      s.pos = s.stage <= 1 ? ISLAND.harbor.stand : mod(this.placeOf(s.stage) - ISLAND.steps, ISLAND_LENGTH)
    }
    // Se cuenta desde bien lejos del cero: el paisaje siempre tiene px por la izquierda.
    this.distance = Math.round(s.pos) + ISLAND_LENGTH * LAPS - this.teamFrontX
    this.spare = 0
    this.site = this.lair = this.regionAhead(s.stage)
    // Iba por el otro camino: a la guarida de la región siguiente.
    if (!landing && s.destination !== this.island.lairKind(this.site) && s.destination === this.island.lairKind(this.site + 1)) this.lair++
    this.openFork()
    this.tickPlaces(0)
  }

  /** Nada en marcha: ni tramo, ni encargo. */
  private halt(): void {
    this.leg.stop()
    this.trip.on = this.trip.there = this.ordered = this.aboard = false
  }

  /** Las estaciones que tocan desde donde está el equipo (tras un paseo, una bajada de nivel…). Si es la región de antes, sigue el rumbo elegido. */
  private replan(): void {
    const n = this.regionAhead(this.state.stage)
    const same = n === this.site
    this.site = n
    if (!same) this.lair = n
    this.openFork(!same)
  }

  /** Cambia de mundo: otra semilla, islas nuevas. Se conserva todo lo demás. */
  setSeed(seed: number): boolean {
    if (this.raid || seed === this.state.seed) return false
    this.state.seed = seed >>> 0
    this.arrive()
    return true
  }

  /** Desembarca: se empieza por el embarcadero. */
  private arrive(): void {
    this.state.pos = -1
    this.state.cleared = 0
    this.explored = -1
    this.destPrevA = 0
    this.clearDug()
    for (const g of this.gone) g.active = false
    for (const c of this.camps) c.on = false
    this.scene.pool = this.cover.x = -1e4
    for (const c of this.clues) c.active = false
    this.restartWave(true)
    this.settle()
  }

  /** ¿Está el equipo recorriendo la guarida del Hito que acaba de terminar? */
  get exploring(): boolean {
    return this.exploreU >= 0
  }

  /** Camino (px) que falta para llegar a la guarida. */
  get toLair(): number {
    return this.raid ? 0 : Math.max(0, this.placeOf(COMBAT.waves) - this.pos)
  }

  /** Camino nuevo: se olvida lo que se veía venir. */
  private forgetTrail(): void {
    this.ahead.on = this.ahead.stale = false
    this.exploreU = -1
    this.herdV = this.herdLeft = 0
  }

  /** Lo que se veía venir ya no toca: se queda en su sitio hasta que se pierda de vista. */
  private dropAhead(): void {
    const a = this.ahead
    if (a.on && a.x > -AHEAD_EDGE * 4 && a.x < this.width + AHEAD_EDGE) a.stale = true
    else a.on = false
  }

  /** Lo que tiene sitio fijo en la isla, el escenario de una incursión y sus fundidos. */
  private tickPlaces(dt: number): void {
    const s = this.state
    if (this.raid) {
      const target = this.destTarget()
      if (this.destX > target && this.moving) this.destX = Math.max(target, this.destX - DESTINATION.approachSpeed * dt)
      else if (this.destX < target) this.destX = Math.min(target, this.destX + DESTINATION.approachSpeed * dt)
      if (this.destFadeIn < 1) this.destFadeIn = Math.min(1, this.destFadeIn + dt / DESTINATION.fadeSeconds)
      this.islandA = Math.max(0, this.islandA - dt / DESTINATION.fadeSeconds)
    } else {
      this.destPrevA = Math.max(0, this.destPrevA - dt / DESTINATION.fadeSeconds)
      this.islandA = Math.min(1, this.islandA + dt / DESTINATION.fadeSeconds)
      s.pos = mod(this.pos, ISLAND_LENGTH)
    }
    const mist = dt / JOURNEY.mist
    const a = this.ahead
    if (this.siteFade < 1) this.siteFade = Math.min(1, this.siteFade + mist)
    if (a.on && a.fade < 1) a.fade = Math.min(1, a.fade + mist)
    if (a.stale && (a.x < -AHEAD_EDGE * 8 || a.x > this.width + AHEAD_EDGE)) a.on = a.stale = false
    if (this.raid) return
    this.sign.tick(dt, this.island.signAt(this.site, FIELD_STATIONS.siteGap * this.gapScale) - this.distance)
    // (Extra·5) Pasado el cartel (o con el Jefe delante) ya no se cambia de rumbo.
    if (s.destAlt && this.forkPassed) s.destAlt = null
  }

  private get forkPassed(): boolean {
    return this.isBossWave || this.sign.passed(this.teamFrontX)
  }

  /** (Extra·5) Los dos rumbos del cartel de la región: su guarida y la siguiente. Si aún no se ha pasado, se puede elegir. */
  private openFork(fresh = true): void {
    const s = this.state
    const i = this.island
    s.destination = i.lairKind(this.lair)
    s.destAlt = i.lairKind(this.lair === this.site ? this.site + 1 : this.site)
    this.sign.tick(0, i.signAt(this.site, FIELD_STATIONS.siteGap * this.gapScale) - this.distance)
    this.sign.raise(s.destination, s.destAlt)
    if (this.forkPassed) s.destAlt = null
    else if (fresh && s.destAlt === s.destPref) this.swapDestination()
  }

  /** (Extra·5) Toma el otro camino de la encrucijada. */
  swapDestination(): boolean {
    const s = this.state
    const alt = s.destAlt
    if (!alt || this.raid) return false
    this.lair = this.lair === this.site ? this.site + 1 : this.site
    s.destAlt = s.destination
    s.destination = alt
    this.sign.flip(s.destination, s.destAlt)
    return true
  }

  // ---------------------------------------------------------------- mandar al equipo a un sitio

  /** ¿Se le puede mandar a algún sitio ahora? */
  get canOrder(): boolean {
    return this.raid === null && !this.event.fever && !this.feverPending && !this.stalk.chased && this.stalk.phase !== 'rest'
  }

  /** «Ir aquí»: el equipo deja lo que está haciendo, va a ver un sitio de la isla (`x`) y sigue desde allí. */
  visit(kind: TripKind, x: number, ref = -1): boolean {
    if (!this.canOrder) return false
    const t = this.trip
    this.breakOff()
    t.on = true
    t.there = false
    t.kind = kind
    t.ref = ref
    t.x = nearest(x, this.pos)
    t.stay = kind === 'ground' ? 0 : kind === 'vein' || kind === 'lookout' ? SIDE_FORK[kind].stay : JOURNEY.visit
    // Aún subían al vehículo: solo cambia el rumbo.
    if (this.leg.on && !this.leg.through) this.setOut(t.x - this.pos, 0, false)
    return true
  }

  /**
   * (L5·28) El desvío al que se está llegando por el camino de siempre, si aún da tiempo a pensárselo: la región en la que está,
   * contada sin parar (−1 = ninguno).
   */
  get forkAhead(): number {
    const leg = this.leg
    if (!this.canOrder || !leg.on || leg.dir < 0 || leg.through || leg.rush || this.trip.on || this.ordered || this.exploring || this.stalk.on || this.event.active) return -1
    for (const f of this.island.forks) {
      const way = nearest(Math.min(f.vein, f.lookout) - ISLAND.fork.stand, this.pos) - this.pos
      if (way > 0 && way < leg.left && way > leg.soon(SIDE_FORK.seconds) + SIDE_FORK.room) return Math.floor((this.pos + way) / ISLAND.region)
    }
    return -1
  }

  /** Va a la guarida de una región (0–5): a la estación que toque de esa región, y de ahí a su guarida. */
  goToLair(ring: number): boolean {
    if (!this.canOrder) return false
    const stage = this.state.stage
    const i = this.island
    const at = (n: number): number => (stage >= COMBAT.waves ? i.lairAt(n) : i.siteAt(n, stage))
    let n = ring
    while (at(n) < this.pos - ISLAND_LENGTH / 2) n += ISLAND.regions
    while (at(n) > this.pos + ISLAND_LENGTH / 2) n -= ISLAND.regions
    // Ya se va hacia ella, o basta con cambiar de guarida.
    if (!this.trip.on && n === (stage >= COMBAT.waves ? this.lair : this.site)) {
      if (this.lair !== n) {
        this.lair = n
        this.openFork()
      }
      return true
    }
    this.breakOff()
    this.trip.on = this.trip.there = false
    this.site = this.lair = n
    this.openFork()
    this.ordered = true
    return true
  }

  /** Deja lo que tuviera entre manos: los animales se marchan, los yacimientos se cubren y lo que esté en marcha frena. */
  private breakOff(): void {
    const e = this.event
    if (this.hasEvent) {
      if (e.site) {
        this.leaveDug(e)
        for (let k = 1; k <= this.waitingCount; k++) this.coverDug(this.waitingX(k), this.queue[this.state.eventsDone + k] ?? e.species)
      } else {
        this.leave(e.species, e.elite, e.boss, e.x)
        for (let k = 1; k <= this.waitingCount; k++) this.leave(this.queue[this.state.eventsDone + k] ?? e.species, this.queueElite[this.state.eventsDone + k] ?? false, false, this.waitingX(k))
        if (this.twinStanding) this.leave(this.queue[1] ?? e.species, false, true, this.twinX())
      }
    }
    if (this.leg.on && !this.leg.waiting) {
      this.leg.cut()
      this.leg.through = true
    }
    this.dropAhead()
    this.herdLeft = 0
    this.restartWave(false)
  }

  /** Un animal que ya no se va a documentar (o a tratar) se marcha andando por donde vino. */
  private leave(species: SpeciesId, elite: boolean, boss: boolean, x: number, pace: number = JOURNEY.leave, t = -this.rng() * 1.2, young: 0 | 1 | 2 = 0, kid = 0): void {
    if (x > this.width + 120) return
    for (const g of this.gone) {
      if (g.active) continue
      g.active = true
      g.species = species
      g.elite = elite
      g.boss = boss
      g.x = x
      g.pace = pace
      g.t = t
      g.young = young
      g.kid = kid
      return
    }
  }

  private tickGone(dt: number): void {
    for (const g of this.gone) {
      if (!g.active) continue
      g.t += dt
      if (g.t > 0) g.x += g.pace * Math.min(1, g.t) * dt
      if (g.x > this.width + 160 || g.x < -260) g.active = false
    }
  }

  /** Un tick del paseo encargado. */
  private tour(dt: number): void {
    const t = this.trip
    const leg = this.leg
    this.moving = false
    if (leg.on) {
      this.walking = true
      this.advance(leg.step(dt, this.boarding))
      if (!leg.done) return
      const again = leg.through
      this.aboard = again && leg.ride
      leg.stop()
      if (!t.on) {
        if (!this.ordered) this.replan()
        return
      }
      if (!again) return this.reach()
    }
    if (t.there) {
      this.walking = false
      t.stay -= dt
      if (t.stay > 0) return
      // (Las dos: si se queda «ya hemos llegado», el equipo seguiría de paseo en vez de ponerse a trabajar.)
      t.on = t.there = false
      this.replan()
      return
    }
    const way = t.x - this.pos
    if (Math.abs(way) < 6) return this.reach()
    this.setOut(way, 0, false)
  }

  private reach(): void {
    const t = this.trip
    t.there = true
    this.aboard = false
    this.out.push({ type: 'arrived', kind: t.kind, ref: t.ref, x: t.x })
  }

  /** Alarga (o acorta) la visita en curso: GameWorld la usa mientras el equipo está bajo tierra. */
  hold(seconds: number): void {
    if (this.trip.on && this.trip.there) this.trip.stay = seconds
  }

  /** Echa a andar `way` px: a pie si es un paseo hacia delante; si no, en el vehículo. */
  private setOut(way: number, seconds: number, rush: boolean): void {
    const D = JOURNEY.drive
    const leg = this.leg
    const px = Math.abs(way)
    const aboard = this.aboard
    this.aboard = false
    if (!aboard && way >= 0 && (px <= D.from || rush)) return leg.walk(px, seconds)
    // Aún están subiendo: se cambia de rumbo sin volver a empezar.
    const t = leg.waiting ? leg.t : 0
    leg.drive(px, way < 0 ? -1 : 1, this.pickup, this.lookBack, aboard)
    leg.t = t
  }

  /** Lo que se adelanta el vehículo a por la gente y, hacia el oeste, la vista (px). Los afina GameWorld, que sabe dónde está cada uno. */
  pickup: number = JOURNEY.drive.pickup
  lookBack: number = JOURNEY.drive.pickup

  /** Se cancela el paseo: el equipo se para donde esté y sigue con la expedición desde allí. */
  cancelVisit(): boolean {
    const t = this.trip
    if (!t.on) return false
    t.on = t.there = false
    const leg = this.leg
    if (leg.on && !leg.waiting) {
      leg.cut()
      leg.through = true
    } else {
      leg.stop()
      this.replan()
    }
    return true
  }

  /** Botín de explorar un destino de la expedición en curso. */
  destLoot(kind: DestinationKind, level = this.level): { rations: number; wood: number; stone: number; funds: number } {
    const loot = DESTINATION.loot[kind]
    const lv = 1 + DESTINATION.levelScale * (level - 1)
    return {
      rations: Math.round(loot.rations * lv),
      wood: Math.round(loot.wood * lv),
      stone: Math.round(loot.stone * lv),
      funds: Math.round(EXPEDITION.completeFunds * level * loot.funds),
    }
  }

  /** Cambia de bioma (reinicia la expedición en curso, sin perder nada guardado). Se llega por mar: al embarcadero. */
  setBiome(biome: PlayableBiomeId, stars = 0): boolean {
    if (this.raid || !isPlayableBiome(biome) || !isBiomeUnlocked(this.state, biome, stars) || biome === this.state.biome) return false
    this.state.biome = biome
    this.state.clears = 0
    this.state.revealed = null
    // El encargo de seguir a un depredador que aquí no vive se olvida.
    const w = this.state.stalk.wanted
    if (w !== null && w !== 'any' && !this.here(SPECIES[w])) this.state.stalk.wanted = null
    this.arrive()
    return true
  }

  /** Bengala de Rastreo: el próximo dinosaurio es una especie rara (variante de color rara). */
  flare(): void {
    this.flareQueued = true
  }

  /** Elige el cebo de esta expedición (uno por expedición: no se cambia hasta completarla). */
  setBait(b: BaitId): boolean {
    if (this.raid || this.state.bait !== null) return false
    this.state.bait = b
    // Lo que espera más allá de la vista también lo ha olido.
    const a = this.ahead
    if (a.on && !a.boss && a.x > this.width + AHEAD_EDGE) this.rollAhead()
    return true
  }

  /** Clic en una pista del suelo: llena el radar; al 100 % revela la silueta del próximo raro. */
  clickClue(c: ClueSpot): readonly ExpeditionOutcome[] {
    this.out.length = 0
    if (!c.active) return this.out
    c.active = false
    this.state.cluesFound++
    return this.addRadar(CLUES.radarPerClue)
  }

  /** (L4·16) El dron señala una pista nueva delante del equipo. Devuelve si quedaba sitio. */
  revealClue(): boolean {
    for (const c of this.clues) {
      if (c.active) continue
      c.active = true
      c.kind = CLUE_KINDS[randInt(this.rng, 0, CLUE_KINDS.length - 1)] ?? 'mud'
      c.x = this.teamFrontX + 150 + Math.floor(this.rng() * 160)
      return true
    }
    return false
  }

  /** ¿Hay existencias y sirve de algo usar este insumo ahora? */
  canQuick(id: QuickId): boolean {
    const sq = this.squad
    if (this.supplies === null || this.supplies[id] <= 0 || sq.regroup > 0) return false
    return id === 'battery' ? sq.energy < COMBAT.energyMax : sq.hp < sq.stats.maxHp
  }

  /** (L4·19) Batería de Sobrecarga (+40 % de energía) o Kit de Reparación (+30 % de vida). */
  useQuick(id: QuickId): boolean {
    const sq = this.squad
    if (this.supplies === null || !this.canQuick(id) || !useSupply(this.supplies, id)) return false
    if (id === 'battery') sq.energy = Math.min(COMBAT.energyMax, sq.energy + COMBAT.energyMax * FIELD_SUPPLIES.battery.effect)
    else sq.heal(FIELD_SUPPLIES.repair.effect, 'engineer', true)
    return true
  }

  /** Suma al radar de rareza (pistas del suelo y matorrales del terreno). */
  addRadar(amount: number): readonly ExpeditionOutcome[] {
    this.out.length = 0
    this.radarUp(amount, false, 0)
    return this.out
  }

  private radarUp(amount: number, passed: boolean, x: number): void {
    const s = this.state
    s.radar = Math.min(100, s.radar + amount * this.radarMult)
    const full = s.radar >= 100
    if (full) {
      s.radar = 0
      s.revealed = this.rareSpecies()
      this.flareQueued = true
    }
    this.out.push({ type: 'radar', full, species: full ? s.revealed : null, passed, x: Math.round(x) })
  }

  /** Lo que ha dejado el último clic (lista reutilizada: no guardarla). */
  get clicked(): readonly ExpeditionOutcome[] {
    return this.out
  }

  /**
   * Clic opcional sobre el objetivo o el líder: para la ráfaga del Hito Apex si está en el aviso, extrae la veta
   * dorada, hace la foto de una pose especial o da la Calma Perfecta; si no hay nada de eso, impulso de ritmo
   * durante 3 s (con enfriamiento). Los resultados quedan en `clicked`.
   */
  impulse(): 'parry' | 'counter' | 'boost' | 'perfect' | 'vein' | 'pose' | 'scene' | 'still' | 'snapshot' | 'treat' | 'dart' | 'flare' | null {
    this.out.length = 0
    const e = this.event
    // En un acecho, un clic es la orden de quedarse quietos o una foto a escondidas.
    if (this.stalk.on && this.hasEvent && e.active) {
      // Con el animal encarado, tocarlo es decir que se quedan.
      if (this.stalk.phase === 'face') {
        this.chooseAttack('stand')
        return null
      }
      const r = this.stalk.click()
      if (r === 'dart') this.throwAt(e, 'vet')
      else if (r === 'flare') this.throwAt(e, 'ranger')
      if (r === 'snapshot' && this.powers) this.shoot(e, this.powers, STALK.shot.value)
      return r === 'hush' ? null : r
    }
    // Una manada esquiva los ha visto: a la orden, nadie se mueve y se le pasa.
    if (this.staring) {
      this.nerves = 0
      this.alert = this.hot = false
      return 'still'
    }
    if (this.fled > 0) return null
    // (L3·6) El golpe cargado en curso tiene prioridad: bloquearlo.
    if (this.hasEvent && e.active && telegraphs(e) && e.charge >= 0) {
      e.charge = -1
      e.ramFollow = -1
      e.chargeCd = this.chargeEvery(e)
      const stopped = e.atk * chargeMult(e)
      this.squad.perf.add('block', this.leader, stopped)
      this.squad.mitigated += stopped
      // (L4·4) Bloquear el picado de la Emboscada Aérea deja al volador aturdido.
      if (e.ambush) {
        e.ambush = false
        e.status.apply('stun', WAVE_EVENTS.ambush.parryStun)
      }
      // (L3·6) Contragolpe: interceptar el golpe del Jefe da Adrenalina al escuadrón.
      if (e.boss) this.squad.adrenaline = TACTICS.adrenalineSeconds
      return e.boss ? 'counter' : 'parry'
    }
    if (this.hasEvent && e.active && e.subdue < 0 && e.vein > 0 && !e.golden) {
      // Veta dorada: un buen trozo de estrato de golpe y el doble de ámbar.
      e.vein = 0
      e.golden = true
      e.hp = Math.max(1, e.hp - e.maxHp * FIELD_STATIONS.vein.extract)
      return 'vein'
    }
    // (L5·22) La foto de una escena de manada, en el instante bueno.
    if (this.scene.prime && this.hasEvent && e.active && this.powers) {
      this.sceneShot(e, this.powers, HERD_SCENE.photo.prime)
      return 'scene'
    }
    // (L2·21) Calma Perfecta: clic durante la ventana curiosa.
    if (this.hasEvent && e.active && e.subdue < 0 && e.curious > 0 && !e.perfect) {
      e.curious = 0
      e.perfect = true
      if (e.station === 'safari') {
        // Pose especial: la foto sale al momento y con al menos 2 estrellas.
        e.hp = Math.max(1, e.hp - e.maxHp * PERFECT_CALM.calm)
        if (this.powers) this.shoot(e, this.powers, 1, FIELD_STATIONS.poseStars)
        return 'pose'
      }
      // (L3·1) La ventana del Jefe Desatado vale más.
      e.hp = Math.max(1, e.hp - e.maxHp * PERFECT_CALM.calm * (e.unleashed ? TACTICS.unleashCalm : 1))
      e.atk *= 1 - PERFECT_CALM.stress
      e.pose = 'idle'
      return 'perfect'
    }
    const sq = this.squad
    if (sq.boostCd > 0 || sq.regroup > 0) return null
    sq.boost = COMBAT.boostSeconds
    sq.boostCd = COMBAT.boostCooldown
    if (this.hasEvent && e.active) this.attack('tracker', COMBAT.boostDamage)
    return 'boost'
  }

  /** Antiguo Protocolo de Calma: ahora cura al escuadrón (lo usa la habilidad del Veterinario). */
  calmEncounter(): void {
    this.squad.heal(COMBAT.ultHeal * 0.5)
  }

  /** Disipa las esporas (cura del Veterinario o Perímetro Seguro del Guardabosques). Devuelve si había nube de un Jefe. */
  cleanse(): boolean {
    return this.squad.purge()
  }

  /** Lo mismo, desde dentro del combate: lo anuncia. */
  private clearSpores(e: TrailEvent): void {
    if (this.squad.purge()) this.out.push({ type: 'apexCut', kind: 'spore_cloud', full: true, x: Math.round(e.x) })
  }

  setAutoAdvance(v: boolean): void {
    this.state.autoAdvance = v
  }

  setAutoUltimate(v: boolean): void {
    this.state.autoUltimate = v
    this.squad.autoUltimate = v
  }

  /** (L3·3) Cambia la formación (sin interrumpir el combate). */
  setFormation(f: Formation): void {
    this.state.formation = f
  }

  /** Cadencia del golpe cargado: Jefe (más rápido en embestida doble) o Carga Pesada. */
  private chargeEvery(e: TrailEvent): number {
    return e.boss ? COMBAT.bossChargeEvery * (e.ram ? TACTICS.ramChargeEvery : 1) : TACTICS.heavyEvery
  }

  /** Avanza `dt` s. Devuelve los resultados de este paso (lista reutilizada: no guardarla). */
  update(dt: number, p: TeamPowers): readonly ExpeditionOutcome[] {
    this.out.length = 0
    this.powers = p
    this.flow = 0
    const sq = this.squad
    sq.tickBuffs(dt)
    this.tickPlaces(dt)
    this.tickGone(dt)
    const raid = this.raid
    if (raid) {
      if (raid.outro > 0) {
        raid.outro -= dt
        this.walking = this.moving = false
        if (raid.outro <= 0 && this.leaveRaid()) this.out.push({ type: 'raidHome' })
        return this.out
      }
      raid.time += dt
    }
    if (sq.regroup > 0) {
      // Reagrupamiento tras caer: quietos, luego HP al 100 % y se repite la oleada.
      this.walking = this.moving = false
      sq.regroup -= dt
      if (sq.regroup <= 0) {
        sq.regroup = 0
        sq.hp = sq.stats.maxHp
      }
      return this.out
    }
    if (this.trip.on || (this.leg.on && this.leg.through)) {
      this.tour(dt)
      return this.out
    }
    if (this.exploreU >= 0) {
      this.explore(dt)
      return this.out
    }
    if (!this.hasEvent) {
      if (this.feverPending) this.prepareFever(this.event)
      else {
        if (this.state.eventsDone === 0) this.fillQueue()
        this.prepare(this.event)
      }
      this.hasEvent = true
    }
    const e = this.event
    this.moving = false
    if (!e.active) {
      // El equipo camina y el suelo pasa bajo sus pies; el resto del acercamiento lo anda el animal por su cuenta.
      this.walking = true
      const leg = this.leg
      let u: number
      if (this.marching) {
        this.advance(leg.step(dt * (1 + this.speedBonus), this.boarding))
        u = leg.done ? 1 : leg.u
        const stopX = this.stopXOf(e)
        e.x = u >= 1 ? stopX : stopX + leg.dir * leg.left + (this.approach - this.ground) * (1 - this.strideAt(u))
        this.approachU = u
        if (u >= 1) leg.stop()
      } else {
        const from = this.approachU
        u = this.approachU = Math.min(1, from + (dt * (1 + this.speedBonus)) / this.approachTime)
        const left = 1 - glide(u)
        this.travel(this.ground * (1 - glide(from) - left))
        const stopX = this.stopXOf(e)
        e.x = u >= 1 ? stopX : stopX + this.ground * left + (this.approach - this.ground) * (1 - glide(u))
      }
      if (!this.marching || this.ground < DUG_CLEAR) for (const d of this.dug) if (d.active && d.leaving && (d.fade -= dt / FIELD_STATIONS.dugFade) <= 0) d.active = false
      if (u >= 1) {
        e.active = true
        e.homeX = e.roamTo = e.x
        this.walking = false
      }
      if (u >= 1 && this.stalk.on) this.stalkStep('trail')
      if (u >= 1 && this.scene.phase === 'way') {
        this.scene.start()
        this.herdStep('start')
      }
    } else if (this.stalk.on) this.tickStalk(e, dt, p)
    else if (e.fever) this.chase(e, dt)
    else if (this.fled > 0) {
      // Se han ido todos: el equipo se queda mirando cómo se alejan.
      this.walking = false
      if ((this.fled -= dt) <= 0) {
        this.state.eventsDone = this.queueLen - 1
        this.finishEvent()
      }
      return this.out
    }
    else {
      this.walking = false
      this.fight(e, dt, p)
    }
    this.tickCalf(dt)
    this.tickPair(dt)
    if (this.scene.on && e.active) this.tickScene(e, dt, p)
    else if (!this.stalk.on) this.animatePose(e, dt)
    this.tickCamps(e, dt)
    return this.out
  }

  /** El puesto está donde se agacha el equipo; una vez levantado, clavado en el suelo. */
  private tickCamps(e: TrailEvent, dt: number): void {
    const k = this.stalk
    for (const c of this.camps) {
      if (!c.on) continue
      c.fade = Math.min(1, c.fade + dt / JOURNEY.mist)
      if (c.haul === 0) continue
      c.drop = Math.max(0, Math.min(1, c.drop + (c.haul * dt) / ATTACK.cage.drop))
      if (c.haul < 0 && c.drop <= 0) c.on = false
      else if (c.haul > 0 && c.drop >= 1) {
        c.haul = 0
        this.stalkStep('landed')
      }
    }
    const c = this.camps[this.camp]
    if (!c?.on || !k.on || k.open) return
    if (k.facing && isSea(this.state.biome)) {
      const off = this.teamFrontX - c.x
      c.x += Math.max(-ATTACK.cage.tow * dt, Math.min(ATTACK.cage.tow * dt, off))
    } else if (k.phase === 'way') {
      c.gap = this.watchGap(e.species)
      c.x = e.x - c.gap
    } else if (k.phase === 'trail' || k.quiet) {
      c.gap = this.watchGap(e.species)
      c.x = this.teamFrontX + this.spare + k.left
    }
  }

  /** Bajo el agua, y a descubierto: les bajan la jaula de observación encima. La que había más adelante, si se ve, la suben. */
  private lowerCage(e: TrailEvent): void {
    if (!isSea(this.state.biome)) return
    const old = this.camps[this.camp]
    // Si ya casi estaban dentro de la suya, esa les vale: solo hay que acercarla.
    if (old?.on && !this.stalk.open && Math.abs(old.x - this.teamFrontX) < ATTACK.cage.near) return
    if (old?.on) old.haul = -1
    const c = this.camps[(this.camp = 1 - this.camp)]
    if (!c) return
    c.on = true
    c.seed = this.stalk.seed
    c.species = e.species
    c.x = this.teamFrontX
    c.trail = 0
    c.gap = 0
    c.fade = 1
    c.haul = 1
    c.drop = 0
    this.stalkStep('cage')
  }

  /** El equipo avanza `step` px (o vuelve atrás): todo lo que está en el suelo pasa a la vez, y por píxeles enteros. */
  private travel(step: number): void {
    if (step === 0) return
    this.moving = true
    this.flow += step
    this.spare += step
    const shown = Math.round(this.spare)
    if (shown === 0) return
    this.spare -= shown
    this.distance += shown
    this.scrollWorld(shown)
  }

  /** Avanza un tramo del camino. En el vehículo hay movimiento aunque el encuadre espere. */
  private advance(step: number): void {
    this.travel(step)
    if (this.leg.rolling) this.moving = true
  }

  /** Parte (0–1) de lo que el animal anda por su cuenta; el del Hito Apex sale tarde de su guarida. */
  private strideAt(u: number): number {
    return this.marching && this.event.boss ? glide(Math.max(0, (u - JOURNEY.apexOut) / (1 - JOURNEY.apexOut))) : glide(u)
  }

  private exploreAt(u: number): number {
    return marchAt(u * JOURNEY.explore.seconds, JOURNEY.explore.seconds)
  }

  /** Terminado el Hito, el equipo recorre la guarida y la registra antes de seguir camino. */
  private explore(dt: number): void {
    const from = this.exploreU
    const u = Math.min(1, from + dt / JOURNEY.explore.seconds)
    this.walking = true
    this.moving = false
    this.travel(JOURNEY.explore.ground * (this.exploreAt(u) - this.exploreAt(from)))
    this.exploreU = u >= 1 ? -1 : u
  }

  /**
   * Safari en marcha: la manada pasea a ratos hacia la derecha y el equipo la acompaña, así que en pantalla apenas se
   * mueve y lo que pasa es la isla. Se para a pastar, a posar o cuando se acaba el tramo.
   */
  private strollHerd(e: TrailEvent, dt: number): void {
    const h = JOURNEY.herd
    this.herdT -= dt
    if (this.herdT <= 0) {
      this.herdOn = !this.herdOn
      const span = this.herdOn ? h.walk : h.graze
      this.herdT = randRange(this.rng, span[0], span[1])
    }
    const go = this.herdOn && !this.scene.on && !this.alert && this.nerves <= 0 && e.subdue < 0 && e.curious <= 0 && e.curiousCd > 0
    // Frena a tiempo para no pasarse del tramo.
    const goal = go ? Math.min(h.speed, Math.sqrt(2 * h.accel * Math.max(0, this.herdLeft))) : 0
    const v = (this.herdV += Math.max(-h.accel * dt, Math.min(h.accel * dt, goal - this.herdV)))
    const step = Math.min(this.herdLeft, v * dt)
    if (step <= 0) return
    this.herdLeft -= step
    this.travel(step)
  }

  /** Dureza extra de los salvajes de ahora (Semanal y Ancestrales): cuenta para medir la preparación. */
  private get hardness(): number {
    return this.mods.enemyHpMult * (this.isAncestral ? ANCESTRAL.hp : 1)
  }

  /**
   * (Extra·2) Preparación del escuadrón para el nivel siguiente de la isla (1 = listo). Si ese nivel ya se resistió,
   * cuenta además lo que ha mejorado el equipo desde entonces: así no rebota entre dos niveles.
   */
  get nextReadiness(): number {
    const s = this.state
    const ready = readiness(this.squad.stats, s.biome, this.level + 1, this.hardness)
    const wall = s.walls[s.biome]
    return wall === undefined || this.level + 1 < wall.level ? ready : Math.min(ready, squadPower(this.squad.stats) / (wall.power * ADVANCE.learn))
  }

  /** El nivel en curso se ha resistido: se recuerda con el Poder que tenía el equipo. */
  private rememberWall(): void {
    this.state.walls[this.state.biome] = { level: this.level, power: Math.max(1, squadPower(this.squad.stats)) }
  }

  /** Victorias contra el Jefe que pide el nivel actual: 1 si el siguiente se queda corto para el escuadrón. */
  get clearsNeeded(): number {
    return this.nextReadiness * ADVANCE.easy >= 1 ? 1 : COMBAT.clearsToAdvance
  }

  /** Elige a mano un nivel ya conquistado de la isla actual (apaga el avance automático). */
  setLevel(level: number): boolean {
    if (this.raid) return false
    const s = this.state
    const to = Math.min(s.best[s.biome], Math.max(1, Math.floor(level)))
    if (to === s.level[s.biome]) return false
    s.autoAdvance = false
    this.moveToLevel(to)
    return true
  }

  private moveToLevel(level: number): void {
    const s = this.state
    s.level[s.biome] = level
    s.best[s.biome] = Math.max(s.best[s.biome], level)
    s.clears = 0
    s.bossFails = 0
    this.restartWave(true)
  }

  /** (Extra·2) Repliegue táctico: el combate no avanza, así que se baja al nivel que el escuadrón lleva con soltura. */
  private retreat(): void {
    const s = this.state
    const level = Math.min(this.level - 1, comfortLevel(this.squad.stats, s.biome, this.level, this.hardness))
    this.rememberWall()
    this.moveToLevel(level)
    this.out.push({ type: 'retreat', level })
  }

  private restartWave(fromStart: boolean): void {
    if (fromStart) {
      // Otra vez desde el principio: la guarida se queda atrás sin explorar.
      this.dropAhead()
      this.exploreU = -1
      this.herdV = this.herdLeft = 0
      this.state.stage = 1
      this.state.domeUsed = false
      this.resetRun()
    }
    this.state.eventsDone = 0
    this.exploreU = -1
    this.herdV = 0
    this.clearWave()
    this.feverPending = false
    this.event.fever = false
    this.hasEvent = false
    this.walking = true
    if (!this.leg.through && !this.leg.waiting) this.leg.stop()
    if (fromStart && !this.raid) this.replan()
  }

  /** Olvida lo propio de una oleada: evento, cría, heridas en espera y objetivo marcado. */
  private clearWave(): void {
    for (const d of this.dug) d.leaving = true
    this.wounds.fill(0)
    this.lockSlot = -1
    this.waveEvent = null
    this.duo = false
    this.calf.state = 'none'
    this.pair.stop()
    if (this.stalk.facing) this.squad.turret = 0
    this.stalk.stop()
    this.scene.stop()
    this.herd = 'wary'
    this.nerves = this.fled = this.hand = 0
    this.alert = this.hot = this.temper = false
  }

  /** (L3·25) Empieza la expedición de cero en la isla actual (al activar la semanal). */
  restart(stage = 1): void {
    this.restartWave(true)
    this.state.stage = Math.min(COMBAT.waves, Math.max(1, stage))
    if (this.raid || stage <= 1) return
    // Empezar por una estación más allá (tomas del tráiler y pruebas): el equipo ya está a unos pasos de ella.
    this.state.pos = -1
    this.settle()
  }

  /** Px de suelo que faltan para que acabe la transición en curso. */
  get groundAhead(): number {
    if (this.exploring) return JOURNEY.explore.ground * (1 - this.exploreAt(this.exploreU))
    // Tras el rastro queda aún lo que se hace a pie.
    const foot = this.stalk.on ? this.stalk.left : 0
    if (this.leg.on) return this.leg.dir > 0 ? this.leg.left + foot : 0
    if (foot > 0) return foot
    return this.hasEvent && !this.event.active && !this.event.fever ? this.ground * (1 - glide(this.approachU)) : 0
  }

  /** Px que le quedan por pasear a la manada a la que acompañan (0 = no se mueve del sitio). */
  get herdAhead(): number {
    return this.hasEvent && this.event.active ? this.herdLeft : 0
  }

  /** Yacimiento en el que no se va a trabajar: se cubre otra vez. */
  private coverDug(x: number, species: SpeciesId): void {
    this.keepDug(x, species, false)
  }

  /** Lo excavado se queda a la vista en su sitio. */
  private leaveDug(e: TrailEvent): void {
    this.keepDug(e.x, e.species, e.boss)
  }

  private keepDug(x: number, species: SpeciesId, boss: boolean): void {
    let slot = this.dug[0]
    for (const d of this.dug) {
      if (!d.active) {
        slot = d
        break
      }
      if (slot && d.serial < slot.serial) slot = d
    }
    if (!slot) return
    slot.active = true
    slot.leaving = false
    slot.x = x
    slot.species = species
    slot.boss = boss
    slot.serial = this.serial
    slot.fade = 1
  }

  private clearDug(): void {
    for (const d of this.dug) d.active = false
  }

  /** Todo lo que está clavado en el suelo se desplaza a la vez; cada cierto camino aparece una pista. */
  private scrollWorld(step: number): void {
    this.ahead.x -= step
    this.scene.pool -= step
    this.cover.x -= step
    this.cover.edge -= step
    for (const g of this.gone) g.x -= step
    for (const c of this.camps) {
      c.x -= step
      // El de ahora no se quita aunque aún quede lejos.
      if (this.stalk.on && !this.stalk.open && c === this.camps[this.camp]) continue
      if (c.x + c.gap + AHEAD_EDGE * 2 < 0 || c.x - c.trail > this.width + AHEAD_EDGE * 4) c.on = false
    }
    for (const d of this.dug) {
      if (!d.active) continue
      d.x -= step
      if (d.x < -AHEAD_EDGE * 2 || d.x > this.width + AHEAD_EDGE * 2) d.active = false
    }
    for (const c of this.clues) {
      if (!c.active) continue
      c.x -= step
      // Nadie la ha tocado: la recoge el equipo al pasar.
      if (c.x > this.teamFrontX - CLUES.reach) continue
      c.active = false
      this.radarUp(CLUES.radarPassed, true, c.x)
    }
    this.nextClue -= Math.max(0, step)
    if (this.nextClue > 0) return
    this.nextClue = randRange(this.rng, CLUES.gapMin, CLUES.gapMax)
    for (const c of this.clues) {
      if (c.active) continue
      c.active = true
      c.kind = CLUE_KINDS[randInt(this.rng, 0, CLUE_KINDS.length - 1)] ?? 'mud'
      c.x = this.width + randRange(this.rng, 10, 60)
      return
    }
  }

  /** Especies de la oleada (sin asignar: reescribe el array fijo). */
  private fillQueue(): void {
    this.clearWave()
    if (this.isBossWave) {
      this.queue[0] = this.foe?.species ?? apexOf(this.state.biome, this.level)
      this.queueLen = 1
      // (L4·6) Dúo de Caza cada 3 niveles desde el 10 (en las incursiones, los Jefes vienen de uno en uno).
      if (!this.raid && isDuoLevel(this.level)) {
        this.duo = true
        this.queue[1] = duoPartner(this.state.biome, this.level)
        this.queueLen = 2
        this.twinT = COMBAT.enemyAttackEvery * 1.5
      }
      return
    }
    const st = this.station
    const rescue = st === 'rescue'
    const a = this.ahead
    if (a.on && !a.stale && a.stage === this.state.stage) {
      // Es lo que se veía venir de lejos.
      this.queueLen = a.n
      for (let i = 0; i < a.n; i++) {
        this.queue[i] = a.species[i] ?? 'triceratops'
        this.queueElite[i] = a.elite[i] ?? false
        this.queueAffix[i] = a.affix[i] ?? 'none'
      }
      if (a.pair) this.beginPair()
    } else {
      this.queueLen = this.countOf(this.state.stage)
      this.rollSlots(this.state.stage, this.queueLen, this.queue, this.queueElite, this.queueAffix)
      if (this.rollPair(this.state.stage, this.queueAffix)) this.beginPair()
    }
    // (L4·76) La especie objetivo del reto cierra la última oleada antes del Jefe, y esa oleada no trae eventos.
    if (this.targetWave) {
      this.queue[this.queueLen - 1] = this.mods.target ?? 'triceratops'
      return
    }
    if (st === 'safari') {
      if (this.rollStalk() || (this.wavesToEvent > 1 && this.rollScene())) {
        // También cuenta para el siguiente suceso, que no se retrasa.
        if (this.wavesToEvent > 1) this.wavesToEvent--
        return
      }
      this.settleHerd()
      // El día que la manada ya tiene bastante con un suceso, nadie más la enfada.
      if (this.wavesToEvent > 1) this.rollTemper()
    }
    // Los eventos de manada son cosa del safari; a una excavación solo puede caerle la lluvia de meteoritos.
    if (--this.wavesToEvent <= 0 && !rescue && this.startWaveEvent(st === 'excavation')) {
      this.wavesToEvent = randInt(this.rng, WAVE_EVENTS.everyMin, WAVE_EVENTS.everyMax)
      this.herd = 'wary'
      this.alert = false
    }
    // (L4·5) Cría perdida tras el primer dinosaurio de la oleada (no en estampidas ni emboscadas, ni en un yacimiento).
    if (st !== 'excavation' && this.state.stage >= CALF.fromStage && this.waveEvent !== 'stampede' && this.waveEvent !== 'ambush' && this.rng() < CALF.chance && !this.pair.on) this.placeCalf()
  }

  /**
   * La manada tiene el carácter de quien la guía: si otro es más receloso que ella, no anda ahí. Hasta que no se sabe acechar
   * (las primeras expediciones), una esquiva se comporta como una prudente.
   */
  private settleHerd(): void {
    if (this.raid) return
    const lead = this.queue[0] ?? 'triceratops'
    this.herd = TRUST_OF[lead]
    const top = TRUSTS.indexOf(this.herd)
    for (let i = 1; i < this.queueLen; i++) if (TRUSTS.indexOf(TRUST_OF[this.queue[i] ?? lead]) > top) this.queue[i] = lead
    if (this.herd === 'elusive' && !this.stalkKnown) this.herd = 'wary'
    this.alert = this.herd === 'elusive'
  }

  /** ¿Está hoy de malas quien guía la manada? Si es así, en cuanto los mire se les encara. */
  private rollTemper(): void {
    const own = this.fate
    const lead = this.queue[0]
    if (own === null || lead === undefined || this.herd !== 'wary' || this.state.stalk.peace > 0 || this.queueElite[0] === true || !canCharge(lead)) return
    this.temper = own() < ATTACK.stare[nerveOf(lead) === 'charge' ? 'charge' : 'bluff']
  }

  // ---------------------------------------------------------------- «El Acecho»

  /** Se manda seguir el rastro de un animal en el próximo safari (`any`: el que sea). `null` lo cancela. */
  orderStalk(id: SpeciesId | 'any' | null): boolean {
    const k = this.state.stalk
    if (id === null) {
      const had = k.wanted !== null
      k.wanted = null
      return had
    }
    if (this.raid || k.rest > 0 || !this.canStalk(id)) return false
    k.wanted = id
    return true
  }

  /** ¿Ya se sabe acechar? Tras las primeras expediciones completas (`STALK.from`). */
  get stalkKnown(): boolean {
    return totalCompleted(this.state) >= STALK.from
  }

  /** ¿Vive en esta isla un animal al que seguir (ese, o alguno)? Todos son salvajes: a cualquiera se le puede acechar. */
  canStalk(id: SpeciesId | 'any' = 'any'): boolean {
    if (id !== 'any') return this.here(SPECIES[id])
    for (const s of ALL_SPECIES) if (this.here(s)) return true
    return false
  }

  /** ¿Toca seguir un rastro en este safari? Del azar de siempre se toma un solo número: el resto sale de él. */
  private rollStalk(): boolean {
    const s = this.state
    const k = s.stalk
    this.fate = null
    if (this.raid || this.flareQueued || (k.wanted === null && !this.stalkKnown)) return false
    const own = (this.fate = mulberry(Math.floor(this.rng() * 4294967296)))
    if (k.peace > 0) k.peace--
    // Si quien anda por ahí es una especie esquiva, casi siempre se la sigue a ella: a la vista no hay manera.
    const lead = this.queue[0]
    const shy = lead !== undefined && TRUST_OF[lead] === 'elusive' ? lead : null
    // Si hoy toca un suceso de la manada, el rastro se deja para el siguiente (salvo que lo pida quien juega).
    const go = own() < (shy ? STALK.shy : STALK.chance) || k.since >= STALK.atLeast
    const id = k.wanted !== null || (go && this.wavesToEvent > 1) ? this.pickQuarry(own, k.wanted ?? shy) : null
    if (id === null) {
      k.since++
      if (k.rest > 0) k.rest--
      return false
    }
    // Sin sitio para seguir un rastro (se repite la estación pegados a la siguiente) se queda para otra vez.
    if (this.hideEnd(id) - this.pos < STALK.trailMin) return false
    const game = isHunter(id) ? this.pickPrey(own, id) : null
    // Mejor algo que aún no se haya visto de esa especie.
    const seen = this.studied?.(id) ?? 0
    let kind: StudyKind = 'roar'
    let n = 0
    for (let pass = 0; pass < 2 && n === 0; pass++) {
      for (let i = 0; i < STUDY_KINDS.length; i++) {
        const c = STUDY_KINDS[i]
        if (c === undefined || (c === 'hunt' && game === null && isHunter(id)) || (pass === 0 && (seen & (1 << i)) !== 0)) continue
        if (own() * ++n < 1) kind = c
      }
    }
    this.queueLen = 1
    this.plain(0, id)
    // Tras quién corre; o, si es cosa de dos, otro de los suyos.
    this.stalk.begin(id, kind, takesTwo(studyAct(id, kind)) ? id : kind === 'hunt' ? game : null, Math.floor(own() * 4294967296))
    return true
  }

  // ---------------------------------------------------------------- (L5·22) escenas de manada

  /** De vez en cuando la manada está haciendo algo que casi nunca se ve. Mejor algo que aún no se haya fotografiado de esa especie. */
  private rollScene(): boolean {
    const s = this.state
    const own = this.fate
    if (own === null || this.queueLen < 2) return false
    if (s.herdSince < HERD_SCENE.atLeast && own() >= HERD_SCENE.chance) {
      s.herdSince++
      return false
    }
    const lead = this.queue[0] ?? 'triceratops'
    const seen = this.staged?.(lead) ?? 0
    let kind: HerdKind | null = null
    let n = 0
    for (let pass = 0; pass < 2 && kind === null; pass++) for (const k of HERD_KINDS) {
      if (!canStage(lead, k) || (pass === 0 && (seen & herdBit(k)) !== 0)) continue
      if (own() * ++n < 1) kind = k
    }
    if (kind === null) return false
    // Es cosa de dos de la misma especie; a beber van juntos los que haya.
    const second = this.queue[1]
    if (second !== lead && !(kind === 'waterhole' && second !== undefined && canStage(second, 'waterhole'))) this.plain(1, lead)
    s.herdSince = 0
    this.scene.begin(kind, lead, this.queue[1] ?? lead)
    return true
  }

  /** ¿Es una manada en libertad de las que se dejan ver de cerca? Entonces nadie se esconde. */
  get friendly(): boolean {
    return (this.hasEvent || this.event.active) && this.isSafari(this.event) && this.herd === 'sociable'
  }

  /** Una especie esquiva los ha descubierto y duda si huir. */
  get staring(): boolean {
    return this.nerves > 0
  }

  /** ¿Se está (o se va a estar) ante una manada en libertad de las que recelan? Entonces todo se hace a escondidas. */
  get wild(): boolean {
    // Entre un animal y el siguiente no hay encuentro durante un instante, y la manada sigue ahí.
    return (this.hasEvent || this.event.active) && this.isHerd(this.event)
  }

  /** Vale también mientras se prepara el encuentro. */
  private isHerd(e: TrailEvent): boolean {
    return this.herd !== 'sociable' && this.isSafari(e)
  }

  private isSafari(e: TrailEvent): boolean {
    return e.kind === 'encounter' && e.station === 'safari' && !e.boss && !e.fever && !this.stalk.on && this.raid === null
  }

  /** x de la mata i-ésima; −1e4 si cae en el agua del bebedero o no la hay. */
  coverX(i: number): number {
    const c = this.cover
    if (i >= c.n || c.x < -9e3) return -1e4
    const x = c.x + i * FIELD_STATIONS.wild.step + ((c.seed * 31 + i * 17) % 23) - 11
    return this.scene.pool > -9e3 && Math.abs(x - this.scene.pool) < this.scene.poolR + 40 ? -1e4 : x
  }

  /** Las matas que hay hasta la manada y las que irán quedando a mano mientras pasea. */
  private setCover(e: TrailEvent, stopX: number, way: number): void {
    if (!this.isHerd(e)) return
    const c = this.cover
    const w = FIELD_STATIONS.wild
    c.n = Math.min(w.max, w.back + 1 + Math.ceil(this.herdLeft / w.step))
    c.x = stopX + way - halfOf(e.species) - w.near - w.back * w.step
    c.seed = this.serial
    c.edge = 1e9
  }

  /** Px que se deja de más hasta una manada: a un animal salvaje no se le planta nadie al lado. */
  private get wildGap(): number {
    const w = FIELD_STATIONS.wild
    return this.isHerd(this.event) ? Math.round(w.gap * Math.max(0, Math.min(1, (this.width - w.room[0]) / (w.room[1] - w.room[0])))) : 0
  }

  /** Lo que se separan los dos (px, de centro a centro) si hay sitio. */
  private sceneGap(): number {
    const c = this.scene
    const both = halfOf(c.lead) + halfOf(c.mate)
    return c.kind === 'waterhole' ? both + HERD_SCENE.pool[SPECIES[c.lead].size] : c.kind === 'courtship' ? both - 4 : both + 14
  }

  /** Coloca la escena al echar a andar hacia ella: dónde se pone el segundo y, si van a beber, dónde está el agua. */
  private setScene(stopX: number, way: number): void {
    const c = this.scene
    if (!c.on) return
    if (c.kind === 'flyby') return
    const slot = this.slotX(1)
    const mine = halfOf(c.lead)
    const both = mine + halfOf(c.mate)
    c.poolR = c.kind === 'waterhole' ? HERD_SCENE.pool[SPECIES[c.lead].size] : 0
    const room = this.width - HERD_SCENE.shown - stopX
    // En una ventana estrecha se apiñan: siempre se ven los dos.
    const gap = Math.max(mine * 0.7, Math.min(room, this.sceneGap()))
    c.reach = stopX + gap - slot
    c.pool = c.kind === 'waterhole' ? stopX + way + mine + (gap - both) / 2 : -1e4
  }

  private tickScene(e: TrailEvent, dt: number, p: TeamPowers): void {
    const c = this.scene
    // Si algo se lo lleva antes de tiempo (un clic, una habilidad), el segundo vuelve a su sitio.
    if (e.subdue >= 0) return
    const was = c.pose(0)
    if (c.step(dt)) this.sceneShot(e, p, HERD_SCENE.photo.auto)
    if (!c.acting) return this.animatePose(e, dt)
    e.pose = c.pose(0)
    e.face = c.face(0)
    e.poseTimer = 0
    e.x = c.kind === 'flyby' ? e.homeX : e.homeX + c.dx(0)
    if (e.pose !== was && (e.pose === 'roar' || e.pose === 'breach')) this.herdStep('call')
  }

  private herdStep(what: 'start' | 'call'): void {
    this.out.push({ type: 'herd', what, species: this.scene.lead, kind: this.scene.kind, x: Math.round(this.event.x) })
  }

  private sceneShot(e: TrailEvent, p: TeamPowers, mult: number): void {
    this.scene.shot = true
    this.shoot(e, p, mult, 3, this.scene.kind)
  }

  /** A quién se sigue: al encargado o, si no, a uno de la isla (antes a los que nunca se han visto y a los que les queda algo por enseñar). */
  private pickQuarry(rng: Rng, wanted: SpeciesId | 'any' | null): SpeciesId | null {
    this.dietOk = this.dietAvailable
    if (wanted !== null && wanted !== 'any' && this.here(SPECIES[wanted])) return wanted
    let hunters = 0
    let rest = 0
    for (const s of ALL_SPECIES) {
      if (isHunter(s.id)) hunters += this.quarryWeight(s)
      else rest += this.quarryWeight(s)
    }
    if (hunters + rest <= 0) return null
    const hunt = rng() < STALK.hunters ? hunters > 0 : rest <= 0
    let r = rng() * (hunt ? hunters : rest)
    let last: SpeciesId | null = null
    for (const s of ALL_SPECIES) {
      const w = isHunter(s.id) === hunt ? this.quarryWeight(s) : 0
      if (w <= 0) continue
      last = s.id
      if ((r -= w) <= 0) break
    }
    return last
  }

  private quarryWeight(s: SpeciesDef): number {
    if (!this.here(s)) return 0
    const c = STALK.want
    return this.weightOf(s.id) * (this.undiscovered?.(s.id) ? c.unseen : (this.studied?.(s.id) ?? 0) === ALL_STUDIES ? 1 : c.missing)
  }

  /** Tras quién corre: un animal de la isla que no cace y más pequeño que él. */
  private pickPrey(rng: Rng, id: SpeciesId): SpeciesId | null {
    const size = SIZE_ORDER.indexOf(SPECIES[id].size)
    const sea = SPECIES[id].diet === 'swimmer'
    let n = 0
    let prey: SpeciesId | null = null
    for (const s of ALL_SPECIES) {
      if (s.id === id || !this.here(s) || isHunter(s.id) || (s.diet === 'swimmer') !== sea || s.diet === 'flyer' || SIZE_ORDER.indexOf(s.size) >= size) continue
      if (rng() * ++n < 1) prey = s.id
    }
    return prey
  }

  private stalkStep(what: StalkStep): void {
    const k = this.stalk
    if (what === 'trail' || what === 'creep' || what === 'watch' || what === 'study') k.enter(what)
    if (what === 'trail') this.chaseV = 0
    this.out.push({ type: 'stalk', what, species: k.species, kind: k.kind, x: Math.round(this.event.x) })
  }

  /** Del primero del equipo al animal observado: de lejos, pero a la vista. A una especie sociable, de cerca. */
  private watchGap(id: SpeciesId): number {
    const g = TRUST_OF[id] === 'sociable' ? TRUST.open : STALK.gap
    return Math.max(STOP_GAP[SPECIES[id].size], Math.min(g.max, (this.width - this.teamFrontX) * g.share))
  }

  /** Hasta dónde se arrima a curiosear una especie sociable. */
  get meetX(): number {
    const k = this.stalk
    const o = TRUST.open
    return Math.min(this.stopX, Math.round(this.teamFrontX + Math.max(STOP_GAP[SPECIES[k.species].size] * o.near, this.watchGap(k.species) * o.meet) + k.left))
  }

  /** Lo más lejos que puede quedar el puesto: el animal no llega a lo que haya en la estación siguiente. */
  private hideEnd(id: SpeciesId): number {
    const reach = this.watchGap(id) + STOP_GAP[SPECIES[id].size] + STALK.gap.clear
    return this.placeOf(this.state.stage + 1) + FIELD_STATIONS.digGap - FIELD_STATIONS.digBox.w / 2 - reach
  }

  /** Del rastro al puesto camuflado, la observación y cómo termina. */
  private tickStalk(e: TrailEvent, dt: number, p: TeamPowers): void {
    const k = this.stalk
    k.t += dt
    if (e.subdue >= 0) {
      // Visto lo que había que ver, el animal se va tranquilo y el equipo aguarda escondido.
      this.walking = false
      e.face = -1
      e.pose = 'walk'
      e.x += STALK.stroll * Math.min(1, STALK.outro - e.subdue) * dt
      if ((e.subdue -= dt) >= 0) return
      this.leave(e.species, false, false, e.x, STALK.stroll, 1, k.kind === 'young' ? 2 : 0)
      this.endStalk()
      return
    }
    this.log.seconds += dt
    e.face = 1
    if (k.mate.on || !k.met) this.tickMate(e, dt)
    switch (k.phase) {
      case 'trail':
      case 'creep': {
        this.walking = true
        const creep = k.phase === 'creep'
        // A una especie sociable se va andando, a la vista, y no hay últimos metros que hacer agachados.
        const floor = creep || k.open ? 0 : Math.min(STALK.creep, k.trail * 0.4)
        const accel = JOURNEY.herd.accel * dt
        const wait = this.strays && k.t < STALK.gather
        const goal = wait || this.leadStops ? 0 : Math.min(creep ? STALK.pace.creep : STALK.pace.trail, Math.sqrt(2 * JOURNEY.herd.accel * k.left))
        this.chaseV += Math.max(-accel, Math.min(accel, goal - this.chaseV))
        const step = Math.min(k.left - floor, this.chaseV * dt)
        k.left -= step
        this.travel(step)
        e.x = e.homeX = e.roamTo = this.stopXOf(e)
        e.pose = 'eat'
        // Con alguien adelantado se espera a que estén juntos: así a nadie lo pilla solo.
        if (k.turns && !this.exposed && this.state.stalk.peace <= 0) {
          this.ambushed(e)
          return
        }
        if (k.left > floor + 0.01) return
        // Nadie empieza a mirar hasta que están todos a cubierto.
        if (creep && this.exposed && k.t < STALK.gather) return
        if (creep || k.open) {
          k.left = this.chaseV = 0
          this.stalkStep('watch')
        } else this.stalkStep('creep')
        return
      }
      case 'watch': {
        this.walking = false
        if (k.open) {
          this.befriend(e, dt)
          return
        }
        const beat = k.watch(dt, this.concealment, this.stalkSkill)
        e.hp = Math.max(1, e.maxHp * (1 - k.study))
        e.pose = k.mood === 'feed' ? 'eat' : 'idle'
        // Al mirar da un paso hacia ellos; luego vuelve a lo suyo.
        const home = this.stopXOf(e) - (k.mood === 'look' ? STALK.step : 0)
        const step = FIELD_STATIONS.roamSpeed * 1.6 * dt
        e.x += Math.max(-step, Math.min(step, home - e.x))
        if (beat === 'none') return
        if (beat === 'spotted') this.discovered(e)
        else this.stalkStep(beat)
        return
      }
      case 'study': {
        this.walking = false
        e.hp = 1
        const home = this.stopXOf(e)
        // Si es cosa de dos, la escena espera a que llegue el otro.
        if (k.t <= dt && this.mateLate(e, home)) {
          k.t = 0
          e.pose = 'idle'
          return
        }
        const u = k.t / STALK.scene
        if (k.act === 'hunt') {
          // Se agacha, arranca, y la presa se le escapa por poco.
          const reach = Math.max(0, Math.min(STALK.lunge, (this.width - home) * 0.55))
          e.x = home + reach * lungeAt(u)
          e.face = u > 0.2 && u < 0.72 ? -1 : 1
          e.pose = u < 0.3 ? 'idle' : 'walk'
          k.fast = u >= 0.3 && u < 0.72
        } else {
          const m = this.actNow
          perform(k.act, u, bellowOf(e.species), this.roomOf(e.species, home), m, k.mate)
          e.x = home + m.dx
          e.pose = m.pose
          e.face = m.face
          k.dy = m.dy
          k.fast = m.fast
          if (k.mate.on) k.mate.x = home + k.mate.dx
        }
        if (!k.shown && u >= STALK.photoAt) {
          k.shown = true
          this.shoot(e, p, 1, 3)
          this.stalkStep('climax')
        }
        if (u >= 1) this.wonStalk(e)
        return
      }
      case 'face':
        this.walking = false
        this.faceOff(e, dt)
        return
      case 'stand':
        this.walking = false
        this.holdOut(e, dt)
        return
      case 'calm':
        this.walking = false
        e.pose = k.t < ATTACK.calm * 0.45 ? 'idle' : 'eat'
        this.foldTurret(dt)
        if (!k.shown && k.t >= ATTACK.photoAt) {
          k.shown = true
          this.shoot(e, p, 1, 3)
        }
        if (k.t >= ATTACK.calm) this.wonStand(e)
        return
      case 'charge':
      case 'flee':
        this.foldTurret(dt)
        this.escape(e, dt)
        return
      case 'bluff':
        this.walking = false
        this.bluff(e)
        return
      case 'bolt':
        this.walking = false
        this.bolt(e, dt)
        if (k.lost || k.t > STALK.bolt.rest) k.enter('rest')
        return
      case 'rest': {
        this.walking = this.moving = false
        // Quien se espanta sigue corriendo hasta perderse de vista.
        if (!k.lost) this.bolt(e, dt)
        if (k.lost && k.t >= STALK[k.nerve === 'charge' ? 'flee' : k.nerve].rest) this.failStalk(e)
      }
    }
  }

  /** De cerca: come, se arrima a ver quiénes son, se deja medir y vuelve a lo suyo. */
  private befriend(e: TrailEvent, dt: number): void {
    const k = this.stalk
    const stop = this.stopXOf(e)
    const beat = k.befriend(dt, Math.abs(e.x - stop) < 1)
    e.hp = Math.max(1, e.maxHp * (1 - k.study))
    const goal = k.mood === 'look' ? this.meetX : stop
    const step = TRUST.open.pace * dt
    const d = goal - e.x
    e.x += Math.max(-step, Math.min(step, d))
    const far = Math.abs(d) > step
    e.face = far && d > 0 ? -1 : 1
    // Junto a ellos, olisquea lo que le ofrecen.
    e.pose = far ? 'walk' : k.mood === 'look' && k.moodT % 3.4 < 1.1 ? 'idle' : 'eat'
    if (beat !== 'none') this.stalkStep(beat)
  }

  /** Lo que hace ahora el animal de la escena (reutilizado). */
  private readonly actNow = actMove()
  private readonly room: ActRoom = { own: 0, mate: 0, reach: 0, left: 0, right: 0 }

  /** El sitio que hay para la escena alrededor de `home`. */
  private roomOf(id: SpeciesId, home: number): ActRoom {
    const r = this.room
    r.own = halfOf(id)
    r.mate = r.own
    r.reach = reachOf(id)
    // En un duelo les da la espalda: la cola puede quedar por detrás de las matas del puesto.
    r.left = Math.max(0, home - this.teamFrontX - r.own * (this.stalk.act === 'duel' ? STUDY_ACT.duel.tail : 0.62) - 8)
    r.right = this.width - home
    return r
  }

  /** ¿Falta por llegar el segundo de la escena? */
  private mateLate(e: TrailEvent, home: number): boolean {
    const k = this.stalk
    return takesTwo(k.act) && (!k.mate.on || k.mate.x > home + pairWait(k.act, this.roomOf(e.species, home)) + 0.5)
  }

  /** El segundo de la escena: entra paseando mientras se observa al primero, espera su momento y, si algo va mal, se marcha. */
  private tickMate(e: TrailEvent, dt: number): void {
    const k = this.stalk
    const n = k.mate
    if (!n.on) {
      if (!takesTwo(k.act) || !(k.phase === 'study' || (k.phase === 'watch' && k.study >= (k.open ? TRUST.open.entrance : STALK.entrance)))) return
      k.met = n.on = true
      n.x = this.width + halfOf(e.species) + 12
      n.v = n.dy = 0
    }
    const out = this.width + halfOf(e.species) + 30
    if (k.phase === 'watch' || (k.phase === 'study' && k.t <= dt)) {
      const goal = this.stopXOf(e) + pairWait(k.act, this.roomOf(e.species, this.stopXOf(e)))
      const d = n.x - goal
      n.face = 1
      n.fast = false
      n.dy = 0
      n.v = d > 0.5 ? Math.max(20, Math.min(k.phase === 'study' ? 120 : 62, d * 0.9)) : 0
      n.x = Math.max(goal, n.x - n.v * dt)
      n.pose = n.v > 0 ? 'walk' : k.phase === 'watch' && k.mood === 'feed' ? 'eat' : 'idle'
      return
    }
    if (k.phase === 'study') return
    n.face = -1
    n.pose = 'walk'
    n.fast = true
    n.dy = 0
    n.v = Math.min(STALK.bolt.run[SPECIES[e.species].size], n.v + STALK.bolt.accel * dt)
    n.x += n.v * dt
    if (n.x > out) n.on = false
  }

  /** Los ha visto. Un cazador se encara y va a cargar (a veces, también quien sabe defenderse). Los demás amagan o se espantan. */
  private discovered(e: TrailEvent): void {
    const k = this.stalk
    this.stalkStep('spotted')
    k.from = e.x
    this.chaseV = 0
    if (k.charges) this.confront(e)
    else if (k.nerve !== 'charge') k.enter(k.nerve)
  }

  // ---------------------------------------------------------------- «Cara a cara»

  /** Lo preparado que va el equipo para los animales de este nivel (1 = lo justo). */
  get edge(): number {
    return readiness(this.squad.stats, this.state.biome, this.level, this.hardness)
  }

  /** ¿Se encara este animal, estando todos a la vista? El azar es el del safari: no mueve el de la expedición. */
  private provoked(e: TrailEvent, chance: number): boolean {
    const own = this.fate
    if (own === null || this.raid || this.state.stalk.peace > 0 || !canCharge(e.species) || !this.wild) return false
    if (this.waveEvent !== null || this.scene.on || this.calf.state !== 'none' || this.trip.on || this.leg.on || e.elite || e.flared || e.rareVariant || e.ancestral) return false
    return own() < chance
  }

  /** Un animal de la manada no huye: se les encara. Los demás se marchan y él es ya lo único que importa. */
  private spring(e: TrailEvent): void {
    const s = this.state
    const left = this.queueLen - s.eventsDone
    for (let i = this.waitingCount; i >= 1; i--) {
      const id = this.queue[s.eventsDone + i] ?? e.species
      this.leave(id, this.queueElite[s.eventsDone + i] ?? false, false, this.waitingX(i), STALK.bolt.run[SPECIES[id].size], -0.16 * i)
    }
    this.queueLen = s.eventsDone + 1
    this.nerves = this.wary = this.hand = this.herdV = this.herdLeft = 0
    this.alert = this.hot = false
    e.curious = 0
    this.endCalf(true)
    // Las matas se quedan como estaban: él pasa corriendo por detrás de las de delante.
    this.cover.edge = e.x - halfOf(e.species) + 8
    const k = this.stalk
    k.spring(e.species, left, Math.floor((this.fate ?? this.rng)() * 4294967296))
    k.from = e.x
    this.confront(e)
    this.lowerCage(e)
  }

  /** Lo seguían, y ha dado la vuelta: viene a su encuentro antes de que lleguen al puesto. */
  private ambushed(e: TrailEvent): void {
    const k = this.stalk
    e.x = Math.min(e.x, this.width + halfOf(e.species) + 20)
    k.left = 0
    k.from = e.x
    this.confront(e)
    k.arrived = false
    this.stalkStep('ambush')
    this.lowerCage(e)
  }

  private confront(e: TrailEvent): void {
    this.state.stalk.peace = ATTACK.rest
    this.chaseV = 0
    this.stalk.confront(this.edge, this.onAttack, this.unattended)
    e.pose = bellowOf(e.species)
    this.stalkStep('face')
  }

  /** Huir o plantarle cara. false si no hay nada que elegir (o ya se ha elegido). */
  chooseAttack(what: 'flee' | 'stand'): boolean {
    const k = this.stalk
    if (k.phase !== 'face' || k.choice !== null) return false
    k.choice = what
    return true
  }

  /** Desde dónde carga: a la distancia de siempre, o lo que haga falta para que coja carrera, sin salirse de la vista. */
  private standX(e: TrailEvent): number {
    const half = halfOf(e.species)
    const far = Math.max(this.stopXOf(e), this.teamFrontX + half * 0.8 + ATTACK.run.clear + ATTACK.run.min)
    return Math.min(far, Math.max(this.width - half * ATTACK.run.shown, this.teamFrontX + half * 0.8))
  }

  /** Lo más que se acerca, si nadie lo para: el morro a un paso de la gente. En una ventana pequeña, algo más, para que haya carrera. */
  private closeX(e: TrailEvent): number {
    const half = halfOf(e.species)
    const least = this.standX(e) - ATTACK.run.min
    return Math.max(this.teamFrontX + half * 0.55, Math.min(this.teamFrontX + half * 0.8 + ATTACK.run.clear, least))
  }

  /** Vuelve a su sitio y se encara otra vez. true cuando está. */
  private takePlace(e: TrailEvent, dt: number): boolean {
    const d = this.standX(e) - e.x
    const step = ATTACK.run.back[SPECIES[e.species].size] * dt
    this.stalk.fast = false
    if (Math.abs(d) <= step) {
      e.x += d
      e.face = 1
      e.pose = 'idle'
      return true
    }
    e.x += Math.sign(d) * step
    e.face = d > 0 ? -1 : 1
    e.pose = 'walk'
    return false
  }

  /** Brama y coge distancia mientras el equipo cierra filas y se decide qué hacer. */
  private faceOff(e: TrailEvent, dt: number): void {
    const k = this.stalk
    if (!k.arrived) {
      // Viene corriendo; al llegar a su distancia, brama, y entonces hay que decidirse.
      const mark = this.standX(e)
      e.x = Math.max(mark, e.x - ATTACK.run.entry * dt)
      e.pose = 'walk'
      k.arrived = e.x <= mark
      k.fast = !k.arrived
      k.t = 0
      if (k.arrived) this.stalkStep('gather')
      return
    }
    let ready = false
    if (k.t < ATTACK.menace) e.pose = bellowOf(e.species)
    else {
      ready = this.takePlace(e, dt)
      if (ready && k.t % 2.6 < 1) e.pose = bellowOf(e.species)
    }
    if (k.choice === null && k.t >= k.limit) k.choice = k.planned(this.onAttack)
    if (k.choice === 'flee') this.retreatFrom(e)
    else if (k.choice === 'stand' && ready) {
      k.stood = true
      k.enter('stand')
      k.fight.begin()
      this.squad.deployTurret(1)
      this.stalkStep('stand')
    }
  }

  /** Todos al vehículo, que da la vuelta; el animal ruge y sale detrás. */
  private retreatFrom(e: TrailEvent): void {
    this.stalk.fast = false
    this.stalk.escape(catchChance(this.edge))
    this.stalk.enter('charge')
    e.face = 1
    e.pose = bellowOf(e.species)
    this.stalkStep('run')
    this.leg.drive(STALK.flee.ground, -1, this.pickup, this.lookBack, false, STALK.flee)
  }

  /** Le aguantan las cargas: se prepara, arranca y o lo frenan las bengalas o se cuela y hay que apartarse. */
  private holdOut(e: TrailEvent, dt: number): void {
    const k = this.stalk
    const f = k.fight
    const r = ATTACK.round
    const was = f.phase === 'rush' ? f.t / r.rush : 0
    const beat = f.step(dt, f.phase !== 'back' || this.takePlace(e, dt))
    const mark = this.standX(e)
    const run = mark + RUN_UP - this.closeX(e)
    k.fast = f.phase === 'rush' || (f.phase === 'halt' && f.t < BRAKE)
    switch (f.phase) {
      case 'gather': {
        // Brama, escarba y se echa hacia atrás para arrancar.
        const u = Math.min(1, f.t / f.wait)
        e.x = mark + RUN_UP * u * u
        e.pose = u < 0.42 ? bellowOf(e.species) : 'idle'
        break
      }
      case 'rush': {
        const u = f.t / r.rush
        e.x = mark + RUN_UP - run * rushAt(u)
        e.pose = 'walk'
        this.fendOff(e, was, u)
        break
      }
      case 'halt': {
        // Clava las patas: aún resbala un poco.
        const w = Math.min(1, f.t / BRAKE)
        e.x = mark + RUN_UP - run * (ATTACK.run.half + BRAKE_RUN * (1 - (1 - w) ** 2))
        e.pose = w < 1 ? 'walk' : f.t < r.halt * 0.62 ? 'idle' : bellowOf(e.species)
        break
      }
      case 'slip':
        // Muerde, embiste o sacude la cola (`EnemyStrike`), y luego brama delante de ellos.
        e.x = mark + RUN_UP - run
        e.pose = f.sinceBlow > BLOW_DONE ? bellowOf(e.species) : 'idle'
        break
      default:
    }
    if (this.squad.turretT > 0) this.squad.turretT -= dt
    this.squad.turret = Math.max(this.squad.turret, TURRET.deploySeconds)
    if (this.squad.turret > TURRET.deploySeconds) this.squad.turret = Math.max(TURRET.deploySeconds, this.squad.turret - dt)
    if (beat === 'gather' || beat === 'rush' || beat === 'slip') this.stalkStep(beat)
    else if (beat === 'hit') {
      if (f.mortal) {
        k.beaten = true
        this.state.stalk.peace = Math.max(this.state.stalk.peace, HURT.peace)
      }
      this.stalkStep('hit')
    }
    else if (beat === 'halt') {
      this.throwAt(e, 'ranger', true)
      this.stalkStep('held')
    } else if (beat === 'won') {
      k.fast = false
      e.pose = 'idle'
      k.enter('calm')
      this.stalkStep('calm')
    } else if (beat === 'lost') this.retreatFrom(e)
  }

  /** Lo que le lanzan mientras corre: primero la torreta y los dardos, y al final el destello de la cámara. */
  private fendOff(e: TrailEvent, from: number, to: number): void {
    for (const [at, id] of VOLLEY) if (from < at && to >= at) {
      if (id === null) {
        this.squad.fire('turret_pulse', 0, Math.round(e.x), 0, false)
        this.squad.turretT = TURRET.every
      } else this.throwAt(e, id)
    }
  }

  private throwAt(e: TrailEvent, id: SpecialistId, strong = false): void {
    this.squad.fire(containmentShot(id, false, false, isSea(this.state.biome)), SPECIALIST_IDS.indexOf(id), Math.round(e.x), 0, strong)
  }

  /** La torreta se pliega en cuanto deja de hacer falta. */
  private foldTurret(dt: number): void {
    const sq = this.squad
    if (sq.turret > 0) sq.turret = Math.max(0, Math.min(sq.turret, TURRET.deploySeconds) - dt)
  }

  /** Se le ha pasado y deja que lo estudien de frente: vale por el acecho entero, o por toda la manada, y algo más. */
  private wonStand(e: TrailEvent): void {
    const k = this.stalk
    const s = this.state.stalk
    s.since = 0
    if (!k.sudden && s.wanted !== null) {
      s.wanted = null
      s.rest = STALK.rest
    }
    const herd = k.herd * ATTACK.loot.herd
    const worth = TRUST.loot[k.trust]
    e.bounty = (k.sudden ? herd : STALK.loot.funds * worth) - 1
    e.outro = STALK.outro
    this.squad.turret = 0
    this.out.push({ type: 'faced', species: k.species, x: Math.round(e.x) })
    this.subdue(e, (k.sudden ? herd : STALK.loot.dna * worth) * ATTACK.loot.dna, k.sudden ? herd : STALK.loot.xp * worth)
  }

  /** Amaga: brama, corre hacia el puesto, frena en seco levantando la tierra, resopla… y se da la vuelta. */
  private bluff(e: TrailEvent): void {
    const k = this.stalk
    const b = STALK.bluff
    const reach = Math.max(0, Math.min(b.reach, k.from - this.teamFrontX - b.clear - halfOf(e.species) * 0.8))
    const u = Math.max(0, Math.min(1, (k.t - b.roar) / b.run))
    const was = k.fast
    k.fast = u > 0 && u < 1 && reach > 4
    // Arranca con ganas y clava las patas al final.
    e.x = k.from - reach * (u < 0.72 ? 0.86 * (u / 0.72) ** 1.4 : 0.86 + 0.14 * (1 - ((1 - u) / 0.28) ** 2))
    e.pose = k.fast ? 'walk' : bellowOf(e.species)
    if (was && !k.fast) this.stalkStep('halt')
    if (k.t < b.roar + b.run + b.snort) return
    k.lost = true
    this.leave(e.species, false, false, e.x, b.leave, 0)
    this.stalkStep('lost')
    k.enter('rest')
  }

  /** Se espanta: levanta la cabeza de golpe, se da la vuelta y huye hasta perderse de vista. */
  private bolt(e: TrailEvent, dt: number): void {
    const k = this.stalk
    const b = STALK.bolt
    e.pose = 'idle'
    if (k.phase === 'bolt' && k.t < b.start) return
    const { size, diet } = SPECIES[e.species]
    e.face = -1
    e.pose = 'walk'
    k.fast = true
    this.chaseV = Math.min(b.run[size], this.chaseV + b.accel * dt)
    e.x += this.chaseV * dt
    if (diet === 'flyer') k.dy = Math.max(-b.climb, k.dy - b.rise * dt)
    if (e.x < this.width + halfOf(e.species) + 30) return
    k.lost = true
    this.stalkStep('lost')
  }

  /** Fin del acecho. Si queda alguien más a la vista, se va por su cuenta. */
  private endStalk(): void {
    const k = this.stalk
    if (k.mate.on) this.leave(k.species, false, false, k.mate.x, STALK.stroll, 1)
    k.stop()
    this.finishEvent()
  }

  /**
   * Huida en el vehículo con el animal detrás: les pisa los talones, y a veces los alcanza y se lleva parte de la carga. Al rato se
   * planta, ruge y se marcha.
   */
  private escape(e: TrailEvent, dt: number): void {
    const k = this.stalk
    const f = STALK.flee
    const leg = this.leg
    const was = this.distance
    const sped = this.flow
    this.walking = true
    if (leg.on) this.advance(leg.step(dt, this.boarding))
    if (!k.lost) {
      e.x -= this.distance - was
      if (k.phase === 'charge') {
        // Si le plantaron cara, mientras corren al vehículo él se aparta para volver a cargar.
        if (k.stood && this.takePlace(e, dt)) e.pose = bellowOf(e.species)
        if (k.t >= STALK.charge) k.enter('flee')
      } else if (k.t < f.seconds) {
        const stop = this.vehicleRear + STOP_GAP[SPECIES[e.species].size] * 0.84 + f.gap
        // Les pisa los talones: gana terreno, lo pierde y lo vuelve a ganar.
        const near = stop + f.surge * (1 - Math.cos(k.t * 2.1))
        const flow = dt > 0 ? (sped - this.flow) / dt : 0
        const goal = Math.max(0, Math.min(f.run, flow + (e.x - near) * 1.8))
        this.chaseV += Math.max(-f.accel * 2 * dt, Math.min(f.accel * dt, goal - this.chaseV))
        e.x = Math.max(Math.min(e.x, stop), e.x - this.chaseV * dt)
        e.pose = this.chaseV > 12 ? 'walk' : bellowOf(e.species)
        if (k.t >= ATTACK.catch.at - ATTACK.blow.at && leg.loaded && e.x - stop < f.surge * 1.6) k.lunge()
        if (k.grab(dt)) this.stalkStep('snatch')
      } else this.giveUp(e)
    }
    if (leg.on && !leg.done) return
    leg.stop()
    if (!k.lost) this.giveUp(e)
    k.enter('rest')
  }

  /** Deja de perseguirlos: se da la vuelta y vuelve a lo suyo. */
  private giveUp(e: TrailEvent): void {
    this.stalk.lost = true
    this.leave(e.species, false, false, e.x, STALK.stroll)
    this.stalkStep('lost')
  }

  /** Expediente completo: foto de tres estrellas, mucho ADN y algo que casi nadie ha visto. */
  private wonStalk(e: TrailEvent): void {
    const k = this.stalk
    const s = this.state.stalk
    s.since = 0
    if (s.wanted !== null) {
      s.wanted = null
      s.rest = STALK.rest
    }
    const worth = TRUST.loot[k.trust]
    e.bounty = STALK.loot.funds * worth - 1
    e.outro = STALK.outro
    const x = Math.round(e.x)
    const first = ((this.studied?.(k.species) ?? 0) & (1 << STUDY_KINDS.indexOf(k.kind))) === 0
    this.out.push({ type: 'studied', species: k.species, kind: k.kind, x })
    if (first) this.out.push({ type: 'shards', n: 1, egg: this.addShards(1), x })
    this.subdue(e, STALK.loot.dna * worth, STALK.loot.xp * worth)
  }

  /** Los descubrieron: se vuelve con lo que dio tiempo a anotar. Si era un encargo, en el próximo safari se intenta otra vez. */
  private failStalk(e: TrailEvent): void {
    const k = this.stalk
    if (!k.sudden) this.state.stalk.since = 0
    this.squad.turret = 0
    // De una manada a la vista queda una parte de lo que faltaba por documentar.
    const share = k.sudden ? ATTACK.loot.fled * k.herd : STALK.loot.partial * Math.max(STALK.loot.partialMin, k.study) * TRUST.loot[k.trust]
    const loot = k.sudden ? HERD_LOOT : STALK.loot
    if (k.beaten) {
      // Ha podido con ellos: las notas se quedaron allí y la etapa no cuenta. Hay que volver a intentarlo.
      this.out.push({ type: 'beaten', species: k.species, xp: Math.round(this.baseXp * loot.xp * share), x: Math.round(this.teamFrontX) })
      k.stop()
      this.restartWave(false)
      return
    }
    this.out.push({
      type: 'halfStudy', species: k.species, study: k.sudden ? ATTACK.loot.fled : k.study, x: Math.round(this.teamFrontX),
      funds: Math.round(this.killFunds(e, FIELD_STATIONS.safariFunds * loot.funds * share)),
      dna: Math.max(1, Math.round(this.baseDna(e) * loot.dna * share)),
      xp: Math.round(this.baseXp * loot.xp * share),
    })
    this.endStalk()
  }

  /** Objetivos de una estación. Un rescate es un solo animal. */
  private countOf(stage: number): number {
    return stationOfStage(stage) === 'rescue' ? 1 : Math.min(MAX_QUEUE, enemiesInWave(this.level))
  }

  /** Decide especie, Élite y afijo de los `n` objetivos de una estación. El del rescate es siempre un ejemplar de Élite. */
  private rollSlots(stage: number, n: number, species: SpeciesId[], elites: boolean[], affixes: EnemyAffix[]): void {
    const rescue = stationOfStage(stage) === 'rescue'
    // (L3·5) Señuelo Acústico: +15 % de aparición de Élites.
    const lure = this.supplies !== null && this.supplies.lure > 0 ? 1 + FIELD_SUPPLIES.lure.effect : 1
    const chance = Math.min(0.9, (COMBAT.eliteChance[stage - 1] ?? 0) * lure * this.mods.eliteMult * (1 + this.eliteBonus))
    for (let i = 0; i < n; i++) {
      species[i] = (rescue ? this.calling() : null) ?? this.rollSpecies()
      const elite = rescue || this.rng() < chance
      let affix: EnemyAffix = elite ? (ELITE_AFFIXES[randInt(this.rng, 0, ELITE_AFFIXES.length - 1)] ?? 'armored') : 'none'
      if (elite && isSea(this.state.biome) && this.rng() < 0.4) affix = 'current'
      elites[i] = elite
      affixes[i] = affix
    }
  }

  // ---------------------------------------------------------------- lo que se ve venir

  /** ¿Lo que hay en esa estación está clavado en el suelo? (yacimientos y animal atrapado; las manadas llegan andando). */
  private anchored(stage: number): boolean {
    return stage >= COMBAT.waves ? isColossal(this.state.biome, this.level) : stationOfStage(stage) !== 'safari'
  }

  /** Dónde quedará lo que se ve venir cuando el equipo llegue a su altura. */
  get aheadStop(): number {
    const a = this.ahead
    if (a.site) return this.teamFrontX + (a.boss ? FIELD_STATIONS.colossalGap : FIELD_STATIONS.digGap)
    return this.teamFrontX + STOP_GAP[SPECIES[a.species[0] ?? 'triceratops'].size] * 1.1
  }

  /** Lo que hay en la estación `stage`, que ya está en su sitio de la isla. */
  private foresee(stage: number): void {
    const a = this.ahead
    a.on = true
    a.stale = false
    a.stage = stage
    a.boss = stage >= COMBAT.waves
    a.site = a.boss || stationOfStage(stage) === 'excavation'
    this.rollAhead()
    a.x = this.aheadStop + this.placeOf(stage) - this.pos
    a.fade = a.x > this.width + AHEAD_EDGE || a.x < -AHEAD_EDGE * 8 ? 1 : 0
  }

  private rollAhead(): void {
    const a = this.ahead
    a.n = a.boss ? 1 : this.countOf(a.stage)
    a.pair = false
    if (a.boss) {
      a.species[0] = apexOf(this.state.biome, this.level)
      a.elite[0] = false
      a.affix[0] = 'none'
      return
    }
    this.rollSlots(a.stage, a.n, a.species, a.elite, a.affix)
    if (this.mods.target !== null && a.stage === COMBAT.waves - 1) a.species[a.n - 1] = this.mods.target
    a.pair = this.rollPair(a.stage, a.affix)
  }

  /** El ejemplar que pide auxilio, si hoy puede verse en esta isla. */
  private calling(): SpeciesId | null {
    const id = this.wanted?.() ?? null
    this.dietOk = this.dietAvailable
    return id !== null && this.here(SPECIES[id]) ? id : null
  }

  /** (L4·76) ¿Es la oleada en la que la especie objetivo no puede faltar? */
  private get targetWave(): boolean {
    return this.mods.target !== null && this.state.stage === COMBAT.waves - 1
  }

  /** (L4·4) Elige y prepara el evento de la oleada. Devuelve false si ninguno encaja en esta isla. */
  private startWaveEvent(digging: boolean): boolean {
    if (digging) return this.rng() < WAVE_EVENTS.digMeteors && this.setWaveEvent('meteors', null)
    const diet = this.mods.diet
    const lagoon = isSea(this.state.biome)
    const small = lagoon || (diet !== null && diet !== 'herbivore') ? null : this.pickSpecies('herbivore', true)
    const flyer = lagoon || (diet !== null && diet !== 'flyer') ? null : this.pickSpecies('flyer', false)
    let r = randInt(this.rng, 0, 1 + (small !== null ? 1 : 0) + (flyer !== null ? 1 : 0))
    let kind: WaveEventKind
    if (r-- === 0) kind = 'guard'
    else if (r-- === 0) kind = 'meteors'
    else if (small !== null && r-- === 0) kind = 'stampede'
    else kind = 'ambush'
    return this.setWaveEvent(kind, kind === 'stampede' ? small : flyer)
  }

  /** Aplica un evento a la oleada recién formada (`id` = protagonista de la Estampida o la Emboscada). */
  private setWaveEvent(kind: WaveEventKind, id: SpeciesId | null): boolean {
    if ((kind === 'stampede' || kind === 'ambush') && id === null) return false
    this.waveEvent = kind
    if (kind === 'stampede' && id !== null) {
      this.queueLen = Math.min(MAX_QUEUE, WAVE_EVENTS.stampede.count)
      for (let i = 0; i < this.queueLen; i++) this.plain(i, id)
    } else if (kind === 'ambush' && id !== null) this.plain(0, id)
    else if (kind === 'guard') {
      // Dos de la misma especie que se turnan el escudo.
      this.queueLen = WAVE_EVENTS.guard.count
      const pair = this.queue[0] ?? this.rollSpecies()
      for (let i = 0; i < this.queueLen; i++) this.plain(i, pair)
      this.guardFront = false
      this.guardT = 0
    }
    this.out.push({ type: 'waveEvent', kind, species: this.queue[0] ?? 'triceratops' })
    return true
  }

  /** Puesto de la cola sin Élite ni afijo. */
  private plain(i: number, id: SpeciesId): void {
    this.queue[i] = id
    this.queueElite[i] = false
    this.queueAffix[i] = 'none'
  }

  /** Especie de una dieta que vive aquí, al azar (con `smallest`, solo entre las de menor tamaño). */
  private pickSpecies(diet: Diet, smallest: boolean): SpeciesId | null {
    let rank = SIZE_ORDER.length
    if (smallest) for (const s of ALL_SPECIES) if (s.diet === diet && this.here(s)) rank = Math.min(rank, SIZE_ORDER.indexOf(s.size))
    let n = 0
    for (const s of ALL_SPECIES) if (s.diet === diet && this.here(s) && (!smallest || SIZE_ORDER.indexOf(s.size) === rank)) n++
    if (n === 0) return null
    let k = randInt(this.rng, 0, n - 1)
    for (const s of ALL_SPECIES) {
      if (s.diet !== diet || !this.here(s) || (smallest && SIZE_ORDER.indexOf(s.size) !== rank)) continue
      if (k-- === 0) return s.id
    }
    return null
  }

  // ---------------------------------------------------------------- (L4·5) cría perdida

  private placeCalf(): void {
    this.calf.state = 'waiting'
    this.calf.species = this.queue[0] ?? 'triceratops'
    this.calf.left = CALF.seconds
    this.calf.leave = 0
  }

  /** Clic en la cría: queda a salvo al momento. */
  saveCalf(): readonly ExpeditionOutcome[] {
    this.out.length = 0
    if (this.calf.state === 'waiting') this.endCalf(true)
    return this.out
  }

  private endCalf(saved: boolean): void {
    const c = this.calf
    if (c.state !== 'waiting') return
    c.state = saved ? 'saved' : 'gone'
    c.leave = CALF.leaveSeconds
    this.out.push({ type: 'calf', saved, species: c.species, x: Math.round(this.event.x) })
  }

  private tickCalf(dt: number): void {
    const c = this.calf
    if (c.state === 'none') return
    if (c.state === 'waiting') {
      // Pegada a la cola de su adulto.
      c.x = this.event.x + DINO_BOX[SPECIES[c.species].size].w / 2 + CALF.gap
      if (!this.event.active || this.event.subdue >= 0) return
      c.left -= dt
      if (c.left <= 0) this.endCalf(false)
      return
    }
    // Al salir de escena corre hacia el equipo o se pierde entre la maleza.
    c.x += c.state === 'saved' ? ((this.teamFrontX - c.x) * dt) / Math.max(dt, c.leave) : CALF.runSpeed * dt
    c.leave -= dt
    if (c.leave <= 0) c.state = 'none'
  }

  // ---------------------------------------------------------------- (L5·23) rescate doble

  /** ¿Hay una cría junto al animal atrapado de esa estación? Al objetivo de un reto se le busca a solas. */
  private rollPair(stage: number, affixes: EnemyAffix[]): boolean {
    if (stationOfStage(stage) !== 'rescue' || this.raid || this.mods.target !== null || this.rng() >= RESCUE_PAIR.chance) return false
    // Una madre no se esconde de quien viene a por su cría.
    if (affixes[0] === 'chameleon') affixes[0] = 'none'
    return true
  }

  private beginPair(): void {
    const id = this.queue[0] ?? 'triceratops'
    this.pair.begin(id, this.teamFrontX + STOP_GAP[SPECIES[id].size] * 1.1, this.width)
  }

  /** Dónde está la cría del rescate doble. */
  get cubX(): number {
    return this.event.x + this.pair.dx
  }

  private tickPair(dt: number): void {
    const p = this.pair
    const e = this.event
    if (!p.on || !this.hasEvent) return
    // Se avisa en cuanto se ven las dos, aún de camino.
    if (!p.met && (e.active || Math.max(e.x, this.cubX) < this.width)) {
      p.met = true
      this.out.push({ type: 'pair', what: 'met', species: e.species, x: Math.round(e.x) })
    }
    if (!e.active) return
    if (p.step(dt, e.subdue >= 0 ? 0 : e.hp / e.maxHp)) this.out.push({ type: 'pair', what: 'freed', species: e.species, x: Math.round(this.cubX) })
  }

  /** Clic en la cría atrapada: se calma, y su madre con ella. */
  soothePair(): boolean {
    const e = this.event
    if (!this.hasEvent || !e.active || e.subdue >= 0 || !this.pair.soothe()) return false
    e.hp = Math.max(1, e.hp - e.maxHp * RESCUE_PAIR.soothe)
    return true
  }

  // ---------------------------------------------------------------- (L4·6/9) pareja y objetivo prioritario

  /** ¿Sigue en pie el segundo Jefe del Dúo detrás del primero? */
  get twinStanding(): boolean {
    return this.duo && this.hasEvent && this.event.boss && this.state.eventsDone === 0
  }

  twinX(): number {
    return this.event.x + DUO.gap
  }

  /** Marca (o desmarca) al k-ésimo dinosaurio en espera como objetivo prioritario. */
  toggleLock(k: number): boolean {
    if (k < 1 || k > this.waitingCount) return false
    const slot = this.state.eventsDone + k
    this.lockSlot = this.lockSlot === slot ? -1 : slot
    return this.lockSlot === slot
  }

  /** ¿Es el k-ésimo en espera el objetivo prioritario? */
  isLocked(k: number): boolean {
    return this.lockSlot >= 0 && this.lockSlot === this.state.eventsDone + k
  }

  /** Vida (0–1) con la que llegará al frente el k-ésimo en espera. */
  waitingHp(k: number): number {
    const i = this.state.eventsDone + k
    return i < this.queueLen ? 1 - (this.wounds[i] ?? 0) / this.hpAt(i) : 1
  }

  /** Vida máxima del puesto `i` de la cola (cálculo puro: sirve para dibujar barras antes de que llegue). */
  private hpAt(i: number): number {
    const boss = this.isBossWave
    const elite = !boss && (this.queueElite[i] ?? false)
    const kind = boss ? bossHpMult(this.state.biome, this.queue[i] ?? 'triceratops') * (this.duo ? DUO.hp : 1) : elite ? COMBAT.eliteHp : 1
    const event = this.waveEvent === 'stampede' ? WAVE_EVENTS.stampede.hp : this.waveEvent === 'guard' ? WAVE_EVENTS.guard.hp : 1
    return Math.max(1, Math.round(enemyHp(this.queue[i] ?? 'triceratops', this.state.biome, this.level) * kind * event * this.mods.enemyHpMult * (this.foe?.hp ?? 1) * (this.isAncestral ? ANCESTRAL.hp : 1) * this.workload(boss) * this.shyness(i) * (this.pair.on ? RESCUE_PAIR.work : 1)))
  }

  /** Documentar a una especie sociable cuesta menos; a una esquiva, más. */
  private shyness(i: number): number {
    return this.station === 'safari' && !this.raid ? TRUST.work[TRUST_OF[this.queue[i] ?? 'triceratops']] : 1
  }

  /** En la isla se anda más y cada tarea pide menos; el Hito Apex y las incursiones, lo de siempre. */
  private workload(boss: boolean): number {
    return boss || this.raid ? 1 : JOURNEY.work
  }

  /** Daño salpicado: al objetivo prioritario o, si no hay, al siguiente de la cola. */
  private splash(amount: number): void {
    const next = this.state.eventsDone + 1
    if (next >= this.queueLen) return
    const i = this.lockSlot >= next && this.lockSlot < this.queueLen ? this.lockSlot : next
    // (L4·4) En su turno, el compañero de la Manada Protectora está cubierto.
    if (this.waveEvent === 'guard' && !this.guardFront) return
    this.wounds[i] = Math.min(this.hpAt(i) * TARGET_LOCK.woundCap, (this.wounds[i] ?? 0) + amount)
  }

  // ---------------------------------------------------------------- (L4·7) Fiebre de Ámbar

  /** Un portador de ámbar pacífico entra corriendo. Reutiliza el enemigo único. */
  private prepareFever(e: TrailEvent): void {
    this.feverPending = false
    this.clearWave()
    this.queueLen = 1
    this.plain(0, this.rollSpecies())
    // La Bengala y la silueta del radar se reservan para el próximo dinosaurio salvaje.
    const flare = this.flareQueued
    this.flareQueued = false
    this.prepare(e, true)
    this.flareQueued = flare
    e.outro = FEVER.outro
    e.fever = true
    e.rareVariant = false
    e.elite = false
    e.maxHp = Math.max(1, Math.round(squadDps(this.squad.stats) * FEVER.killSeconds))
    e.hp = e.maxHp
    e.maxShield = e.shield = 0
    e.perfect = true
    this.feverT = FEVER.seconds
    this.feverMark = 1
    this.approachTime = FEVER.entrySeconds
    this.ground = Math.min(this.ground, FEVER.entryGround)
    this.out.push({ type: 'feverStart', species: e.species })
  }

  /** Persecución: el equipo corre detrás, el portador huye y suelta botín con cada décimo de vida. */
  private chase(e: TrailEvent, dt: number): void {
    this.walking = true
    // Se persigue hasta la primera estación, que ya está ahí.
    const room = Math.max(0, this.placeOf(1) - JOURNEY.herd.ground / 2 - this.pos)
    this.travel(Math.min(FEVER.runSpeed, Math.sqrt(JOURNEY.pace * room)) * dt)
    fadeFlash(e, dt)
    if (e.subdue >= 0) {
      e.subdue -= dt
      if (e.subdue < 0) this.endFever()
      return
    }
    if (this.feverT <= 0) {
      e.x += FEVER.fleeSpeed * dt
      if (e.x > this.width + 80) this.endFever()
      return
    }
    this.feverT -= dt
    const wobble = Math.sin(this.feverT * 1.7) * 12
    const goal = this.stopXOf(e) + FEVER.runOffset + wobble
    e.x += Math.max(-60 * dt, Math.min(60 * dt, goal - e.x))
    this.volley(e, dt)
    const normal = this.killFunds(e, 1)
    while (this.feverMark > FEVER.dropEvery && e.hp <= e.maxHp * (this.feverMark - FEVER.dropEvery)) {
      this.feverMark -= FEVER.dropEvery
      this.out.push({ type: 'feverDrop', funds: Math.max(1, Math.round(normal * FEVER.dropFunds)), x: Math.round(e.x) })
    }
    const won = e.hp <= 0
    if (!won && this.feverT > 0) return
    if (won) {
      e.hp = 0
      e.subdue = e.outro
    }
    this.feverT = 0
    const shards = won ? randInt(this.rng, FEVER.shardsMin, FEVER.shardsMax) : FEVER.shardsFled
    const egg = this.addShards(shards)
    this.out.push({ type: 'feverEnd', won, species: e.species, funds: won ? Math.round(normal * FEVER.winFunds) : 0, shards, egg, x: Math.round(e.x) })
  }

  /** Suma esquirlas de ámbar; con las suficientes se forma un Huevo de Ámbar de una especie rara. */
  addShards(n: number): SpeciesId | null {
    const s = this.state
    s.amberShards += n
    if (s.amberShards < FEVER.shardsPerEgg) return null
    s.amberShards -= FEVER.shardsPerEgg
    return this.rareSpecies()
  }

  private endFever(): void {
    this.event.fever = false
    this.hasEvent = false
    this.walking = true
  }

  /** x a la que se queda (o se quedará) el objetivo en curso. */
  get stopX(): number {
    return this.stopXOf(this.event)
  }

  /** x del siguiente de la cola cuando el actual esté en su sitio (−1 si no hay más). */
  get nextX(): number {
    return this.waitingCount > 0 ? this.slotX(1) : -1
  }

  /** Dónde se queda el objetivo en curso (0) o el k-ésimo de los que esperan. */
  restX(k: number): number {
    return k === 0 ? this.stopX : this.slotX(k)
  }

  /** Puesto fijo k (k ≥ 1) de la cola de espera. */
  private slotX(k: number): number {
    // Los yacimientos van a distancias iguales: al avanzar se mueve el suelo entero, no la roca.
    if (this.event.site) return this.stopXOf(this.event) + k * FIELD_STATIONS.siteGap * this.gapScale
    return this.teamFrontX + this.wildGap + WAVE_VIEW.fightOffset + WAVE_VIEW.firstGap * this.gapScale + (k - 1) * this.waitGap
  }

  /**
   * (L3·ajuste) Posición del k-ésimo dinosaurio en espera. Quietos en su puesto durante el combate; en una
   * transición cada uno avanza al puesto siguiente a la vez que el nuevo rival llega al frente, y al entrar
   * una oleada caminan todos juntos desde el borde derecho.
   */
  waitingX(k: number): number {
    const e = this.event
    // (L5·22) En una escena de manada el segundo se pone junto al primero, y a los demás no los pisa.
    const c = this.scene
    const slot = this.slotX(k) + (c.on ? (k === 1 ? c.reach + (c.kind === 'flyby' || !c.acting ? 0 : c.dx(1)) : Math.max(0, c.reach)) : 0)
    if (e.active) return slot
    const rem = e.x - this.stopXOf(e)
    if (this.entering || e.site) return slot + rem
    return slot + this.waitGap * Math.max(0, Math.min(1, rem / Math.max(1, this.approach)))
  }

  /** (L4·4) Altura extra (px) de la Emboscada Aérea mientras cae en picado. */
  get diveHeight(): number {
    const e = this.event
    if (!e.diving || !this.hasEvent) return 0
    const p = Math.max(0, Math.min(1, (e.x - this.stopXOf(e)) / Math.max(1, this.approach)))
    return WAVE_EVENTS.ambush.dive * p
  }

  /** Cuántos dinosaurios de la oleada esperan detrás del actual (se dibujan a la derecha). */
  get waitingCount(): number {
    if (!this.hasEvent || this.event.boss || this.fled > 0) return 0
    return Math.max(0, Math.min(WAVE_VIEW.maxWaiting, this.queueLen - 1 - this.state.eventsDone))
  }

  private prepare(e: TrailEvent, fever = false): void {
    const s = this.state
    this.serial++
    // La Bengala espera si toca el Jefe… o la especie objetivo del reto.
    const target = this.targetWave && s.eventsDone === this.queueLen - 1
    const flared = this.flareQueued && !this.isBossWave && !target
    if (!target) this.flareQueued = false
    if (flared) {
      this.queue[s.eventsDone] = s.revealed ?? this.rarestSpecies()
      s.revealed = null
      if (this.pair.on) this.beginPair()
    }
    const id = this.queue[s.eventsDone] ?? this.rollSpecies()
    const level = this.level
    e.kind = 'encounter'
    e.species = id
    e.flared = flared
    e.amber = false
    e.rareVariant = flared || (s.bait === 'pheromone' && this.rng() < BAIT.bonus) || this.rng() < this.weatherRare
    e.boss = this.isBossWave
    // Estación de campo: qué se hace con este objetivo.
    const st = fever ? 'safari' : this.station
    e.station = st
    e.site = !fever && this.digging
    e.outro = st === 'containment' ? CONTAINMENT_OUTRO : FIELD_STATIONS.outro[st]
    e.vein = 0
    e.golden = false
    const vein = FIELD_STATIONS.vein
    e.veinCd = st === 'excavation' && this.windows && this.rng() < vein.chance ? randRange(this.rng, vein.first[0], vein.first[1]) : -1
    e.photos = 0
    e.cover = false
    e.face = 1
    // Élite y afijo ya decididos al formarse la oleada (se veían en la cola).
    e.elite = !e.boss && (this.queueElite[s.eventsDone] ?? false)
    e.affix = e.elite ? (this.queueAffix[s.eventsDone] ?? 'armored') : 'none'
    e.unleashed = false
    e.ram = false
    e.ramFollow = -1
    e.haste = this.packNext
    this.packNext = false
    e.sporeT = TACTICS.sporesEvery * 0.5
    e.ancestral = this.isAncestral
    // Los Dardos de Ámbar duran todo el combate contra el Jefe: también para el segundo del Dúo.
    if (!(this.duo && s.eventsDone > 0)) e.darted = e.boss && this.supplies !== null && useSupply(this.supplies, 'darts')
    this.squad.camouflaged = e.affix === 'chameleon'
    this.squad.slowed = false
    // Jefe Apex principal: su ficha y su mecánica empiezan de cero.
    this.squad.clearApex()
    e.core = e.boss ? coreApex(s.biome, id) : null
    e.apexT = firstApex(e.core)
    e.apexN = 0
    e.apexLeft = 0
    e.apexCut = false
    e.frenzy = 0
    const anc = e.ancestral ? ANCESTRAL : null
    const locked = this.lockSlot === s.eventsDone && s.eventsDone > 0
    if (this.lockSlot <= s.eventsDone) this.lockSlot = -1
    const eventAtk = this.waveEvent === 'stampede' ? WAVE_EVENTS.stampede.atk : 1
    const atkMult = (e.boss ? bossAtkMult(s.biome, id) * (this.duo ? DUO.atk : 1) : e.elite ? COMBAT.eliteAtk : 1) * this.mods.enemyAtkMult * (this.foe?.atk ?? 1) * (anc ? anc.atk : 1) * eventAtk * (locked ? 1 - TARGET_LOCK.atk : 1) / this.workload(e.boss)
    e.maxHp = this.hpAt(s.eventsDone)
    e.hp = Math.max(1, e.maxHp - Math.round(this.wounds[s.eventsDone] ?? 0))
    e.bounty = this.waveEvent === 'stampede' ? WAVE_EVENTS.stampede.funds : this.waveEvent === 'guard' ? WAVE_EVENTS.guard.funds : 0
    e.fever = false
    // (Si la Bengala cambió al protagonista por uno de tierra, no hay picado.)
    e.ambush = e.diving = this.waveEvent === 'ambush' && s.eventsDone === 0 && SPECIES[id].diet === 'flyer'
    if (s.eventsDone === 0 && this.calf.state === 'waiting') this.calf.species = id
    e.atk = enemyAtk(id, s.biome, level) * atkMult * (e.affix === 'frenzy' ? 1 + COMBAT.frenzyAtk : 1) * (1 + this.weatherEnemyAtk) * (e.site ? 1 : TEMPERAMENT[TEMPERAMENT_OF[id]].atk)
    e.curious = 0
    e.curiousCd = randRange(this.rng, PERFECT_CALM.firstMin, PERFECT_CALM.firstMax)
    e.perfect = false
    e.fightT = 0
    e.tired = 0
    // Escudo periódico de los Jefes; el de Corriente llega a los 9 s aunque el nivel aún no traiga escudo de salida.
    const periodic = e.boss ? bossShieldPct(level) : 0
    e.shield = Math.round(e.maxHp * (e.affix === 'current' ? COMBAT.currentShield : periodic))
    e.maxShield = e.core?.mechanic === 'current_shield' ? Math.round(e.maxHp * Math.max(periodic, APEX_MECHANICS.current_shield.shield)) : e.shield
    e.status.reset()
    // (L4·9) El objetivo prioritario llega ralentizado.
    if (locked) e.status.apply('slow', TARGET_LOCK.slowSeconds)
    e.sedate = 0
    e.charge = -1
    e.chargeCd = e.ambush ? WAVE_EVENTS.ambush.delay : this.chargeEvery(e)
    e.shieldCd = DIFFICULTY_CURVE.bossShieldEverySec
    e.attackT = COMBAT.enemyAttackEvery
    e.struckT = 99
    e.hitFlash = 0
    e.flashRest = 0
    e.subdue = -1
    e.progress = 0
    e.calm = 0
    e.stress = 0
    e.photoTimer = 0
    e.pose = 'idle'
    e.poseTimer = randRange(this.rng, 1, 3)
    this.wary = this.nerves = this.hand = 0
    this.hot = false
    if (this.state.eventsDone === 0) this.waryCd = this.handCd = this.alert ? 0 : randRange(this.rng, ...FIELD_STATIONS.wild.first)
    e.active = false
    this.squad.doubleDna = false
    // (L3·ajuste) La oleada entra desde el borde derecho; los siguientes salen de su puesto de espera.
    const prevX = e.x
    this.entering = s.eventsDone === 0
    this.marching = this.entering && this.raid === null && !fever
    const slot = this.siteSlot
    this.siteSlot = e.site && !e.boss ? Math.min(s.eventsDone, this.siteRoom) : 0
    let stopX = this.stopXOf(e)
    if (this.entering && this.scene.on && this.scene.kind !== 'flyby') {
      // (L5·22) En una ventana estrecha se corren a la izquierda para que quepan los dos.
      const c = this.scene
      const fits = this.width - this.sceneGap() - halfOf(c.mate) * HERD_SCENE.fits
      c.shift = Math.round(Math.max(0, stopX - Math.max(halfOf(c.lead) + HERD_SCENE.team, fits)))
      stopX -= c.shift
    }
    if (this.marching) return this.march(e, stopX)
    if (this.entering) this.siteFade = e.site ? 0 : 1
    // (L5·22) Si estaba en plena escena de manada, sale de donde le ha pillado.
    const from = this.slotX(1) + (this.scene.on ? this.scene.reach : 0)
    if (!this.entering) this.scene.stop()
    e.x = this.entering ? Math.max(this.width + 30, stopX + QUEUE_GAP) : Math.max(prevX, from, stopX + QUEUE_GAP)
    if (e.site) e.x = this.entering ? stopX + FIELD_STATIONS.siteEntry : stopX + (slot + 1 - this.siteSlot) * FIELD_STATIONS.siteGap * this.gapScale
    // (L4·6) El segundo Jefe del Dúo avanza desde donde estaba, no desde la cola.
    if (this.duo && s.eventsDone > 0) e.x = Math.max(this.twinFromX, stopX + 1)
    this.approach = Math.max(0, e.x - stopX)
    this.approachU = 0
    if (this.entering) {
      this.setScene(stopX, 0)
      this.setCover(e, stopX, 0)
    }
    // Dentro de una tanda la cámara no se mueve (salvo unos pasos con la manada); en la Arena se camina hacia cada rival.
    const stroll = st === 'safari' && !this.raid ? Math.min(this.herdLeft, JOURNEY.herd.step) : 0
    if (!this.entering) this.herdLeft -= stroll
    this.ground = e.site ? this.approach : st === 'containment' ? Math.min(this.approach, WAVE_VIEW.scrollPerTransition) : this.entering ? WAVE_VIEW.entryScroll : stroll
    this.approachTime = (this.entering ? (e.site || st === 'containment' ? WAVE_VIEW.entrySeconds : WAVE_VIEW.herdSeconds) : e.site && this.approach === 0 ? FIELD_STATIONS.siteNext : COMBAT.transition) * (this.waveEvent === 'stampede' ? WAVE_EVENTS.stampede.time : 1)
  }

  /**
   * El equipo echa a andar hacia la estación en curso. Lo que hay en ella ya estaba en su sitio (se veía venir) y lo de la
   * siguiente queda clavado más allá: nada aparece de golpe ni cambia de sitio.
   */
  private march(e: TrailEvent, stopX: number): void {
    const stage = this.state.stage
    const a = this.ahead
    const place = this.placeOf(stage)
    const own = a.on && !a.stale && a.stage === stage
    const hunt = this.stalk.on
    const planted = e.site || e.station === 'rescue' || hunt
    let way = own ? a.x - stopX : place - this.pos - this.spare
    if (hunt) {
      // Los últimos metros se hacen a pie, tras el rastro. El animal ya está allí y no se mueve.
      const room = this.hideEnd(e.species) - this.pos
      this.stalk.left = this.stalk.trail = Math.max(Math.min(STALK.trailMin, room), Math.min(this.stalk.open ? TRUST.open.trail : STALK.trail + STALK.creep, room - Math.max(0, way)))
      way = Math.min(way, room - this.stalk.left)
      stopX += this.stalk.left
      const c = this.stalk.open ? undefined : this.camps[(this.camp = 1 - this.camp)]
      if (c) {
        c.on = true
        c.seed = this.stalk.seed
        c.species = e.species
        c.trail = this.stalk.trail
        c.fade = 0
        c.haul = 0
        c.drop = 1
      }
    }
    // Solo se vuelve atrás si se ha mandado: al repetir una estación se sigue donde se esté.
    if (!this.ordered) way = Math.max(0, way)
    this.ordered = false
    const at = stopX + way
    this.siteFade = own ? a.fade : !planted || at > this.width + AHEAD_EDGE || at < -AHEAD_EDGE * 8 ? 1 : 0
    if (own) a.on = false
    // Lo de la estación siguiente ya está ahí, más lejos.
    if (stage < COMBAT.waves && (!a.on || a.stale) && this.anchored(stage + 1)) this.foresee(stage + 1)
    this.herdLeft = JOURNEY.roams[stage - 1] ? Math.max(0, Math.min(JOURNEY.herd.ground, this.placeOf(stage + 1) - this.pos - way - JOURNEY.herd.ground / 2)) : 0
    this.herdOn = false
    this.herdT = 1
    const rush = this.waveEvent === 'stampede'
    if (rush && way > 0) way = Math.min(way, JOURNEY.herd.stampede)
    // Lo que el animal anda por su cuenta: entra desde el borde o viene de un poco más allá.
    const ownWalk = planted ? 0 : way < 0 ? QUEUE_GAP : Math.max(this.width + 30 - stopX - way, QUEUE_GAP)
    e.x = stopX + way + ownWalk
    this.setScene(stopX, way)
    this.setCover(e, stopX, way)
    this.ground = Math.abs(way)
    this.approach = this.ground + ownWalk
    this.approachU = 0
    // Sin camino por delante (se repite la estación) solo se espera a que llegue el animal o a que se despeje el sitio.
    this.setOut(way, rush ? WAVE_VIEW.herdSeconds * WAVE_EVENTS.stampede.time : planted ? JOURNEY.mist : WAVE_VIEW.herdSeconds, rush)
    this.approachTime = this.leg.total
  }

  /** Cuántos yacimientos, además del primero, caben a lo ancho sin mover la cámara. */
  private get siteRoom(): number {
    return Math.max(0, Math.floor((this.width - FIELD_STATIONS.siteMargin - this.teamFrontX - FIELD_STATIONS.digGap) / (FIELD_STATIONS.siteGap * this.gapScale)))
  }

  /** Dónde queda en pantalla lo de esta estación cuando el equipo para ante ello. Con `spare`, queda clavado al suelo que se ve. */
  private stopXOf(e: TrailEvent): number {
    const front = this.teamFrontX + this.spare
    if (e.site) return front + (e.boss ? FIELD_STATIONS.colossalGap : FIELD_STATIONS.digGap + this.siteSlot * FIELD_STATIONS.siteGap * this.gapScale)
    // A un depredador se le observa de lejos; mientras se sigue su rastro, más lejos aún.
    if (this.stalk.on) return front + this.watchGap(e.species) + this.stalk.left
    const x = front + this.wildGap + STOP_GAP[SPECIES[e.species].size] * (e.boss ? 1.2 : e.elite ? 1.1 : 1)
    return x - (this.state.eventsDone === 0 ? this.scene.shift : 0)
  }

  /** (L3·27) Los enemigos de la Sima (o con el modificador semanal) son Ancestrales. */
  get isAncestral(): boolean {
    return this.state.biome === RIFT || this.mods.ancestral
  }

  /** Peso de aparición con el cebo aplicado (+30 % a las dietas que atrae). */
  private weightOf(id: SpeciesId): number {
    const d = SPECIES[id]
    // (L3·25) Modificador semanal de dieta única: el resto no aparece (salvo que no quede ninguna).
    if (this.mods.diet !== null && d.diet !== this.mods.diet && this.dietOk && this.mods.target !== id) return 0
    // (L3·29) Especie migratoria del día: ×3 en la isla a la que llegó.
    const mig = this.mods.migrant === id && this.mods.migrantBiome === this.state.biome ? ANCESTRAL.migrantWeight : 1
    // (L5·27) De guardia nocturna sale más la fauna que anda de noche.
    const night = this.state.nightWatch && NOCTURNAL[id] !== undefined ? 1 + NIGHT_WATCH.fauna : 1
    return this.baitWeight(id, d) * mig * (this.mods.target === id ? RETO.weight : 1) * night
  }

  /** (L3·29) ¿Puede aparecer aquí? Las del bioma y la especie migratoria del día en su isla de llegada. */
  private here(s: SpeciesDef): boolean {
    return appearsIn(s, this.state.biome) || (this.mods.migrant === s.id && this.mods.migrantBiome === this.state.biome)
  }

  /** ¿Hay alguna especie de la dieta del modificador en este bioma? (si no, se ignora). */
  private get dietAvailable(): boolean {
    const diet = this.mods.diet
    if (diet === null) return false
    for (const s of ALL_SPECIES) if (s.diet === diet && this.here(s)) return true
    return false
  }

  private baitWeight(id: SpeciesId, d: (typeof SPECIES)[SpeciesId]): number {
    const bait = this.state.bait
    if (bait === 'resin') return this.undiscovered !== null && this.undiscovered(id) ? d.weight * (1 + BAIT.bonus) : d.weight
    return bait !== null && BAIT_DIETS[bait].includes(d.diet) ? d.weight * (1 + BAIT.bonus) : d.weight
  }

  /** Calculado una vez por tirada (no por especie). */
  private dietOk = false

  private rollSpecies(): SpeciesId {
    this.dietOk = this.dietAvailable
    let total = 0
    let first: SpeciesId = 'triceratops'
    for (const s of ALL_SPECIES) {
      if (!this.here(s)) continue
      if (total === 0) first = s.id
      total += this.weightOf(s.id)
    }
    let r = this.rng() * total
    for (const s of ALL_SPECIES) {
      if (!this.here(s)) continue
      r -= this.weightOf(s.id)
      if (r <= 0) return s.id
    }
    return first
  }

  /** Una especie rara o legendaria del bioma al azar (lo que revela el radar). */
  private rareSpecies(): SpeciesId {
    let n = 0
    for (const s of ALL_SPECIES) if (this.here(s) && RARITIES.indexOf(s.rarity) >= 2) n++
    let k = randInt(this.rng, 0, Math.max(0, n - 1))
    for (const s of ALL_SPECIES) {
      if (!this.here(s) || RARITIES.indexOf(s.rarity) < 2) continue
      if (k-- === 0) return s.id
    }
    return this.rarestSpecies()
  }

  private rarestSpecies(): SpeciesId {
    let best: SpeciesId = this.rollSpecies()
    let w = Infinity
    for (const s of ALL_SPECIES) if (this.here(s) && s.weight < w) { w = s.weight; best = s.id }
    return best
  }

  // ---------------------------------------------------------------- combate

  /** Un ataque de un especialista contra el objetivo actual (sin asignar). */
  private attack(id: SpecialistId, mult = 1): void {
    const e = this.event
    if (e.subdue >= 0) return
    const sq = this.squad
    const stance = this.state.stances[id]
    const tactical = stance === 'tactical'
    const crit = this.rng() < sq.critNow
    // Maestría de la especie, Dardos de Ámbar y el especialista propio de cada estación (+20 % de eficacia).
    const k = mult * (1 + (this.mastery[e.species] ?? 0)) * (e.darted ? 1 + FIELD_SUPPLIES.darts.effect : 1) * (e.station !== 'containment' ? stationFocus(e.station, id) : 1)
    const dmg = strike(sq, e, id, stance, crit, k)
    const effect = effectOf(e, id, stance)
    this.log.add(pulseOf(id, stance), dmg, effect)
    this.lastHit = id
    // (L3·4) Medicina de campo, Guardabosques o Bio-Ingeniera disipan la Nube de Esporas.
    if (sq.slowed && (id === 'vet' || id === 'ranger' || id === 'engineer')) sq.slowed = false
    sq.addEnergy(COMBAT.energyPerHit * (this.waveEvent === 'meteors' ? 1 + WAVE_EVENTS.meteors.perHit : 1))
    const x = Math.round(e.x)
    if (!e.fever && afflict(sq, e, id, tactical, crit)) this.out.push({ type: 'deepSedation', x })
    if (id === 'vet' && !tactical && !e.fever) this.calmApex(e, x)
    if (id === 'paleontologist' && !tactical) this.splash(dmg * COMBAT.splash)
    // Foto de Portada: un acierto pleno del Fotógrafo con un animal delante.
    if (crit && id === 'photographer' && !e.site) e.cover = true
    sq.fire(e.station === 'containment' ? containmentShot(id, tactical, crit, isSea(this.state.biome)) : FIELD_SHOT[e.site ? 'excavation' : e.station][id], SPECIALIST_IDS.indexOf(id), x, 0, crit)
    this.out.push({ type: 'hit', amount: Math.max(1, Math.round(dmg)), crit, x, onSquad: false, effect })
  }

  /** La sedación frena la regeneración del Jefe a la mitad; la Sedación Profunda la corta del todo. */
  private calmApex(e: TrailEvent, x: number): void {
    if (e.apexLeft <= 0 || (e.apexCut && e.status.deep <= 0)) return
    e.apexCut = true
    if (e.status.deep > 0) e.apexLeft = 0
    this.out.push({ type: 'apexCut', kind: 'regen', full: e.apexLeft <= 0, x })
  }

  /** (L4·12) Torreta Bio-Sónica: pulsos rápidos que sobrecargan al objetivo. */
  private tickTurret(e: TrailEvent, dt: number): void {
    const sq = this.squad
    const dmg = turretPulse(sq, e, dt)
    if (dmg < 0) return
    const effect = affinityOf(e.species, 'acoustic')
    this.log.add('acoustic', dmg, effect)
    this.lastHit = 'engineer'
    if (!e.fever) overcharge(sq, e, 'engineer')
    const x = Math.round(e.x)
    sq.fire(e.station === 'containment' ? 'turret_pulse' : 'scan_wave', 0, x, 0, false)
    this.out.push({ type: 'hit', amount: Math.max(1, Math.round(dmg)), crit: false, x, onSquad: false, effect })
  }

  /** (L4·16) Dron en combate: fotos extra o micro-curación, según su módulo. */
  private tickDrone(e: TrailEvent, dt: number, p: TeamPowers): void {
    const sq = this.squad
    if (this.drone === null || this.drone === 'scan') return
    sq.droneT += dt
    if (this.drone === 'photo') {
      if (sq.droneT < VEHICLES.dronePhotoEvery) return
      sq.droneT = 0
      this.out.push({ type: 'drone', mode: 'photo', amount: this.shoot(e, p, VEHICLES.dronePhotoValue) })
    } else if (sq.droneT >= VEHICLES.droneMedEvery) {
      sq.droneT = 0
      this.out.push({ type: 'drone', mode: 'medic', amount: Math.round(sq.heal(VEHICLES.droneMedHeal, 'engineer', true)) })
    }
  }

  /** Hace una foto del objetivo (al Álbum si es un animal; si es un yacimiento, solo se vende). Devuelve su valor. */
  private shoot(e: TrailEvent, p: TeamPowers, mult: number, min: 0 | 2 | 3 = 0, scene: HerdKind | null = null): number {
    const value = this.photoValue(e, p, mult)
    e.photos++
    this.out.push({ type: 'photo', species: e.species, value, pose: e.pose, x: Math.round(e.x), rare: e.rareVariant, min, site: e.site, scene })
    return value
  }

  /** (L5·28) Valor de una foto tomada desde el mirador: un animal tranquilo, pastando. */
  viewPhoto(species: SpeciesId, p: TeamPowers): number {
    return Math.round(EXPEDITION.photoFundsBase * p.photographer * 1.3 * p.photoMult * (1 + (this.level - 1) * 0.15) * rarityMult(species))
  }

  /** Valor de una foto del objetivo en curso. */
  private photoValue(e: TrailEvent, p: TeamPowers, mult: number): number {
    const poseMult = e.pose === 'roar' || e.pose === 'breach' ? 1.6 : e.pose === 'eat' ? 1.3 : 1
    return Math.round(EXPEDITION.photoFundsBase * p.photographer * poseMult * p.photoMult * (1 + (this.level - 1) * 0.15) * rarityMult(e.species) * mult)
  }

  /** (L4·19) Insumos rápidos automáticos ante un Jefe Apex. */
  private autoQuickUse(e: TrailEvent, dt: number): void {
    const sq = this.squad
    if (sq.quickCd > 0) sq.quickCd -= dt
    if (!e.boss || sq.quickCd > 0 || sq.hp <= 0) return
    const id: QuickId | null = this.autoQuick.repair && sq.hp < sq.stats.maxHp * QUICK_USE.repairBelow ? 'repair'
      : this.autoQuick.battery && sq.energy < COMBAT.energyMax * QUICK_USE.batteryBelow ? 'battery' : null
    if (id === null || !this.useQuick(id)) return
    sq.quickCd = QUICK_USE.cooldown
    this.out.push({ type: 'quick', id })
  }

  /** Ataques automáticos del escuadrón, cada uno a su ritmo y en su modo. */
  private volley(e: TrailEvent, dt: number): void {
    const sq = this.squad
    const aps = sq.apsNow
    for (const id of SPECIALIST_IDS) {
      sq.timers[id] -= dt * aps
      if (sq.timers[id] > 0) continue
      const tactical = this.state.stances[id] === 'tactical'
      sq.timers[id] += 1 / (COMBAT.role[id][1] * (tactical ? STANCE.aps[id] : 1))
      this.attack(id, tactical ? STANCE.dmg[id] : 1)
      if (e.hp <= 0) break
    }
  }

  private fight(e: TrailEvent, dt: number, p: TeamPowers): void {
    const sq = this.squad
    const st = sq.stats
    const x = Math.round(e.x)
    fadeFlash(e, dt)
    e.struckT += dt
    if (e.station === 'safari' && !this.raid) this.strollHerd(e, dt)
    // Sometimiento: estrellas y destello ámbar; al terminar, siguiente dinosaurio.
    if (e.subdue >= 0) {
      e.subdue -= dt
      if (e.subdue < 0) this.finishEvent()
      return
    }
    this.log.seconds += dt
    // Nadie mueve un dedo hasta que se le pase.
    if (this.nerves > 0 || this.alert) return
    // (L4·3) Estados alterados; la Sobrecarga Estática atraviesa el escudo al estallar.
    const burst = e.status.tick(dt)
    if (burst > 0) {
      e.hp -= burst
      flashHit(e)
      sq.perf.add('dmg', sq.staticBy, burst)
      this.log.add(pulseOf(sq.staticBy, this.state.stances[sq.staticBy]), burst, 0)
      this.out.push({ type: 'overload', amount: Math.max(1, Math.round(burst)), x })
    }
    if (e.sedate > 0) e.sedate -= dt
    if (this.waveEvent === 'meteors') sq.addEnergy(WAVE_EVENTS.meteors.perSecond * dt)
    if (this.waveEvent === 'guard') this.tickGuard(e, dt)
    // (L2·21) Ventana curiosa en raros/legendarios y especies curiosas (no en el tick oculto de 1 Hz).
    if (e.curious > 0) e.curious -= dt
    else if (this.windows && !this.scene.on && !e.perfect && !e.site && (e.station === 'safari' || curiousEligible(e.species))) {
      e.curiousCd -= dt
      if (e.curiousCd <= 0 && this.herdV < HERD_STILL) {
        e.curious = PERFECT_CALM.window
        if (e.station === 'safari') {
          // Pose especial del safari: se planta, ruge (o salta) y aguanta un poco más.
          e.curious = FIELD_STATIONS.poseSeconds
          e.pose = SPECIES[e.species].diet === 'swimmer' ? 'breach' : 'roar'
          e.poseTimer = FIELD_STATIONS.poseSeconds
        }
        e.curiousCd = randRange(this.rng, PERFECT_CALM.everyMin, PERFECT_CALM.everyMax)
      }
    }
    // Veta dorada de la excavación: asoma un momento, como mucho una vez.
    if (e.vein > 0) e.vein -= dt
    else if (e.veinCd > 0 && (e.veinCd -= dt) <= 0) {
      e.veinCd = -1
      e.vein = FIELD_STATIONS.vein.seconds
    }
    // (Extra·2) Cansancio: cede cada vez más y ya no se regenera ni levanta el escudo.
    e.fightT += dt
    if (e.fightT > FATIGUE.after) {
      if (e.tired === 0) this.out.push({ type: 'tired', x })
      e.tired = Math.min(FATIGUE.max, (e.fightT - FATIGUE.after) * FATIGUE.perSecond)
    }
    if (e.affix === 'regen' && e.tired === 0) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * COMBAT.regenPerSecond * dt)
    if (e.affix === 'spores') {
      e.sporeT -= dt
      if (e.sporeT <= 0) {
        e.sporeT = TACTICS.sporesEvery
        sq.slowed = true
      }
    }
    // (L3·1) Jefe Apex Desatado al 50 %.
    if (e.boss && !e.unleashed && e.hp > 0 && e.hp <= e.maxHp * (e.core?.enragedThreshold ?? TACTICS.unleashAt)) this.unleash(e)
    if (e.core !== null) this.tickApex(e, e.core, dt, x)
    sq.bleedOut(dt)
    // Escudo periódico del Jefe en niveles avanzados.
    if (e.boss && e.maxShield > 0 && e.shield <= 0 && e.tired === 0) {
      e.shieldCd -= dt
      if (e.shieldCd <= 0) {
        e.shield = e.maxShield
        e.shieldCd = DIFFICULTY_CURVE.bossShieldEverySec
        if (e.core?.mechanic === 'current_shield') this.apexFx(e, 'current_shield', x)
      }
    }
    // Ataques del escuadrón (todos a la vez, cada uno a su ritmo).
    if (e.hp > 0) this.volley(e, dt)
    this.tickTurret(e, dt)
    this.tickDrone(e, dt, p)
    // Veterinario: cura periódica. Fotógrafo: flash de punto débil y fotos para el Álbum.
    sq.healTimer -= dt
    if (sq.healTimer <= 0) {
      sq.healTimer = COMBAT.vetHealEvery
      const healed = sq.heal((COMBAT.vetHeal + st.regen * 0.25) * (this.state.stances.vet === 'tactical' ? 1 + STANCE.cryoHeal : 1))
      this.clearSpores(e)
      if (healed > 0.5) this.out.push({ type: 'heal', amount: Math.round(healed) })
    }
    sq.flashTimer -= dt
    if (sq.flashTimer <= 0) {
      sq.flashTimer = COMBAT.weakSpotEvery
      const strobe = this.state.stances.photographer === 'tactical'
      sq.weakSpot = COMBAT.weakSpotSeconds * (strobe ? STANCE.strobeWeakSpot : 1)
      // (L3·4) El flash del Fotógrafo revela la Piel Camaleónica.
      sq.camouflaged = false
      this.shoot(e, p, strobe ? STANCE.strobePhoto : 1)
    }
    // Definitiva automática del líder.
    if (sq.autoUltimate && sq.energy >= COMBAT.energyMax && e.hp > 0) this.ultimate(true)
    // (L5·22) Con la manada en plena escena nadie da el estudio por terminado.
    if (this.scene.on) e.hp = Math.max(e.hp, e.maxHp * HERD_SCENE.hold)
    if (e.hp <= 0) return this.subdue(e)
    // Ataques del enemigo (el aturdimiento los detiene).
    if (e.status.stun <= 0 && e.status.deep <= 0) this.enemyTurn(e, dt)
    if (this.twinStanding) this.twinTurn(dt)
    this.autoQuickUse(e, dt)
    // (L4·8) Domo de Emergencia: también frena el golpe que habría tumbado al escuadrón.
    if (!this.state.domeUsed && sq.hp < st.maxHp * DOME.at) this.deployDome()
    if (sq.hp <= 0) this.squadDown(e)
    else if (e.fightT > (e.boss ? ADVANCE.retreatBossSeconds : ADVANCE.retreatSeconds)) {
      if (this.raid) this.endRaid(this.raid, false)
      else if (this.level > 1) this.retreat()
    }
  }

  /** Mecánica propia de un Jefe principal: solo relojes y números. Dormido o aturdido, espera a despertar. */
  private tickApex(e: TrailEvent, core: CoreApexBoss, dt: number, x: number): void {
    if (e.apexLeft > 0 && e.hp > 0) {
      const m = APEX_MECHANICS.regen
      const step = Math.min(dt, e.apexLeft)
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * m.perSecond * (e.apexCut ? m.sedated : 1) * step)
      e.apexLeft = Math.max(0, e.apexLeft - dt)
    }
    if (e.apexT < 0) return
    e.apexT = Math.max(0, e.apexT - dt)
    if (e.apexT > 0 || e.hp <= 0 || e.status.stun > 0 || e.status.deep > 0) return
    const sq = this.squad
    switch (core.mechanic) {
      case 'roar_slow':
        e.apexT = APEX_MECHANICS.roar_slow.every
        sq.roared = APEX_MECHANICS.roar_slow.seconds
        this.bellow(e, 1.4)
        break
      case 'spore_cloud':
        e.apexT = APEX_MECHANICS.spore_cloud.every
        sq.spores = APEX_MECHANICS.spore_cloud.seconds
        break
      case 'glacial_frenzy':
        e.frenzy = Math.min(APEX_MECHANICS.glacial_frenzy.max, e.frenzy + APEX_MECHANICS.glacial_frenzy.atk)
        // En el tope ya no crece: el reloj se para.
        e.apexT = e.frenzy < APEX_MECHANICS.glacial_frenzy.max - 1e-9 ? APEX_MECHANICS.glacial_frenzy.every : -1
        break
      default:
        e.apexT = -1
        return
    }
    this.apexFx(e, core.mechanic, x)
  }

  private apexFx(e: TrailEvent, kind: ApexMechanic, x: number): void {
    e.apexN++
    this.out.push({ type: 'apex', kind, n: e.apexN, x })
  }

  /** (L4·8) Una vez por expedición: escudo del 25 % de la vida durante 6 s. */
  private deployDome(): void {
    const sq = this.squad
    this.state.domeUsed = true
    sq.hp = Math.max(1, sq.hp)
    sq.raiseShield(sq.stats.maxHp * DOME.shield, DOME.seconds, 'ranger')
    sq.dome = DOME.seconds
    this.out.push({ type: 'dome' })
  }

  /** (L4·4) Manada Protectora: el escudo pasa de uno a otro mientras los dos sigan en pie. */
  private tickGuard(e: TrailEvent, dt: number): void {
    if (this.state.eventsDone + 1 >= this.queueLen) return
    this.guardT -= dt
    if (this.guardT > 0) return
    this.guardFront = !this.guardFront
    this.guardT = WAVE_EVENTS.guard.turn
    e.maxShield = Math.max(1, Math.round(e.maxHp * WAVE_EVENTS.guard.shield))
    e.shield = this.guardFront ? e.maxShield : 0
  }

  /** (L4·6) El segundo Jefe del Dúo apoya a contratiempo. */
  private twinTurn(dt: number): void {
    this.twinT -= dt
    if (this.twinT > 0) return
    this.twinT += COMBAT.enemyAttackEvery
    const d = this.squad.takeHit(this.event.atk * DUO.support, true, this.poise(this.event.species))
    this.out.push({ type: 'hit', amount: Math.round(d), crit: false, x: this.teamFrontX, onSquad: true, effect: 0 })
  }

  /** (L4·54) Fracción de daño que quita el rasgo Aplomo contra un Jefe de esa especie (la fija GameWorld). */
  poise: (id: SpeciesId) => number = () => 0

  /** (L4·3) Un golpe contra el escuadrón: si está desorientado, puede fallar. Devuelve si acertó. */
  private strike(e: TrailEvent, raw: number, crit: boolean): boolean {
    e.struckT = 0
    e.struckBig = crit
    // (L4·25) La Tormenta de Arena también hace fallar golpes.
    const miss = 1 - (1 - (e.status.disorient > 0 ? STATUS.disorientMiss : 0)) * (1 - this.weatherMiss)
    if (miss > 0 && this.rng() < miss) {
      this.squad.mitigated += raw
      this.out.push({ type: 'miss', x: Math.round(e.x) })
      return false
    }
    const d = this.squad.takeHit(raw, e.boss, e.boss ? this.poise(e.species) : 0)
    this.out.push({ type: 'hit', amount: Math.round(d), crit, x: this.teamFrontX, onSquad: true, effect: 0 })
    return true
  }

  private enemyTurn(e: TrailEvent, dt: number): void {
    const x = Math.round(e.x)
    // (L4·3) Ralentizado: prepara los golpes más despacio (el aviso ya empezado no se alarga).
    const pace = dt * (e.status.slow > 0 ? 1 - STATUS.slow : 1)
    const atk = e.atk * (1 + e.frenzy) * (e.sedate > 0 ? 1 - COMBAT.sedate : 1)
    // (L3·1) Segundo golpe de la embestida doble.
    if (e.ramFollow >= 0) {
      e.ramFollow -= dt
      if (e.ramFollow < 0) this.strike(e, atk * (e.core?.chargeMult ?? COMBAT.bossChargeMult) * TACTICS.ramSecond, true)
    }
    const heavy = e.affix === 'heavy'
    if (telegraphs(e)) {
      if (e.charge >= 0) {
        e.charge -= dt
        if (e.charge < 0) {
          // Golpe cargado: lo absorben DEF, escudo y curación (o se bloquea con un clic a tiempo).
          const landed = this.strike(e, atk * chargeMult(e), true)
          if (landed && e.core?.mechanic === 'volcanic_bleed') {
            this.squad.bleed = APEX_MECHANICS.volcanic_bleed.seconds
            this.apexFx(e, 'volcanic_bleed', x)
          }
          e.ambush = false
          e.chargeCd = this.chargeEvery(e)
          if (e.ram) e.ramFollow = 0.35
          this.bellow(e, 1)
        }
        return
      }
      e.chargeCd -= pace
      if (e.chargeCd <= 0) {
        e.charge = chargeTime(e)
        this.out.push({ type: 'charge', x })
        return
      }
      // (L3·4) Carga Pesada: solo golpea con el ataque telegrafiado.
      if (heavy) return
    }
    e.attackT -= pace
    if (e.attackT > 0) return
    e.attackT += COMBAT.enemyAttackEvery * (e.haste ? 1 - TACTICS.packCallAps : 1)
    this.strike(e, atk, false)
    if (e.station === 'containment' && e.pose !== 'roar') this.bellow(e, 0.6)
  }

  /** El animal ruge (un yacimiento, no). */
  private bellow(e: TrailEvent, seconds: number): void {
    if (e.site) return
    e.pose = 'roar'
    e.poseTimer = seconds
  }

  /** Definitiva del líder (la energía debe estar llena). */
  ultimate(auto = false): boolean {
    const sq = this.squad
    const e = this.event
    if (sq.energy < COMBAT.energyMax || !this.hasEvent || !e.active || e.subdue >= 0 || sq.regroup > 0 || this.stalk.on) return false
    sq.energy = 0
    sq.ultCount++
    const x = Math.round(e.x)
    // (L3·2) Maniobra Coordinada: con sinergia plena en cada Definitiva, o cada 3 Definitivas.
    const partner = this.comboPartner
    if (partner !== null && partner !== this.leader && (this.comboAlways || sq.ultCount % TACTICS.comboEvery === 0)) {
      const power = 1 + TACTICS.comboPower
      this.castUlt(this.leader, power)
      if (e.hp > 0) this.castUlt(partner, power)
      const combo = comboOf(this.leader, partner)
      // (L4·13) Malla Inteligente: escudo para todos. Escáner Láser: marca el punto débil.
      if (combo === 'smart_mesh') sq.raiseShield(sq.stats.maxHp * SYNERGY.meshShield, SYNERGY.meshShieldSeconds, 'engineer')
      else if (combo === 'laser_scan') sq.weakSpot = Math.max(sq.weakSpot, COMBAT.weakSpotSeconds * 2)
      this.out.push({ type: 'combo', combo, a: this.leader, b: partner, x })
    } else this.castUlt(this.leader, 1)
    this.out.push({ type: 'ultimate', id: this.leader, auto, x })
    return true
  }

  /** Efecto de la Definitiva de un especialista con potencia `power` (1 = normal). */
  private castUlt(id: SpecialistId, power: number): void {
    const e = this.event
    const hit = castUltimate(this.squad, e, id, power)
    if (id === 'vet' || id === 'ranger') this.clearSpores(e)
    if (hit > 0) this.attack(id, hit)
    // El Pulso Sísmico alcanza también a los que esperan.
    if (id === 'paleontologist') this.splash(this.squad.stats.atk.paleontologist * COMBAT.ultQuakeDamage * COMBAT.splash * power)
  }

  /** (L3·1) Segunda fase del Jefe Apex: rugido, más ataque, embestida doble o escudo y ventana de calma. */
  private unleash(e: TrailEvent): void {
    e.unleashed = true
    e.atk *= e.core?.enragedAtkMult ?? TACTICS.unleashAtk
    e.ram = this.rng() < 0.5
    if (e.ram) e.chargeCd = Math.min(e.chargeCd, 1.5)
    else {
      const sh = Math.round(e.maxHp * TACTICS.emergencyShield)
      e.maxShield = Math.max(e.maxShield, sh)
      e.shield = Math.max(e.shield, sh)
    }
    if (!e.site) e.curious = TACTICS.unleashWindow
    e.perfect = false
    this.bellow(e, 1.4)
    this.out.push({ type: 'unleashed', ram: e.ram, x: Math.round(e.x) })
    if (e.core?.mechanic === 'regen') {
      e.apexLeft = APEX_MECHANICS.regen.seconds
      this.apexFx(e, 'regen', Math.round(e.x))
    }
  }

  /** Fondos por someter al dinosaurio en curso (`mult` = Élite, Jefe…). */
  private killFunds(e: TrailEvent, mult: number): number {
    const level = this.level
    const loot = this.mods.lootMult * (e.ancestral ? ANCESTRAL.funds : 1)
    return COMBAT.fundsBase * (1 + 0.35 * (level - 1)) * biomeDifficulty(this.state.biome) * rarityMult(e.species) * mult * (1 + COMBAT.photoFunds) * (this.squad.strobe > 0 ? COMBAT.ultStrobeFunds : 1) * loot * this.raidLoot
  }

  /** (L4·74) Los Jefes del Simulacro son dinosaurios del santuario: su botín es menor. */
  private get raidLoot(): number {
    return this.raid?.kind === 'rush' ? RAID.rushLoot : 1
  }

  /** ADN y experiencia de un estudio cualquiera, antes de lo que sume cada caso. */
  private baseDna(e: TrailEvent): number {
    return COMBAT.dnaBase * rarityMult(e.species) * (1 + COMBAT.paleoDna + this.squad.stats.dna) * (this.squad.doubleDna ? 2 : 1) * (e.ancestral ? ANCESTRAL.dna : 1) * this.mods.lootMult * this.raidLoot
  }

  private get baseXp(): number {
    return COMBAT.xpBase * (1 + 0.3 * (this.level - 1))
  }

  /** `dnaMult` y `xpMult`: lo que vale de más un acecho. */
  private subdue(e: TrailEvent, dnaMult = 1, xpMult = 1): void {
    const s = this.state
    const sq = this.squad
    e.hp = 0
    e.charge = -1
    e.subdue = e.outro
    e.vein = 0
    e.curious = 0
    e.apexLeft = 0
    const x = Math.round(e.x)
    // Safari: ningún expediente se cierra sin su foto evaluada.
    if (e.station === 'safari' && e.photos === 0 && this.powers) this.shoot(e, this.powers, 1)
    sq.clearApex()
    s.rescues++
    // (L4·6) Cada Jefe del Dúo da la mitad del botín (y entre los dos, +50 % de ADN).
    const duo = !e.boss || !this.duo ? 0 : s.eventsDone === 0 ? 1 : 2
    const share = duo === 0 ? 1 : DUO.share
    // (L3·25/27) `killFunds` incluye el modificador semanal y las variantes Ancestrales; (L4·4) y el evento.
    const funds = Math.round(this.killFunds(e, (e.boss ? 6 : e.elite ? COMBAT.eliteFunds : 1) * (e.station === 'safari' ? FIELD_STATIONS.safariFunds : 1) * share * (1 + e.bounty)))
    const dna = Math.max(1, Math.round(this.baseDna(e) * dnaMult * (e.boss ? 4 : e.elite ? COMBAT.eliteDna : 1) * (e.station === 'excavation' ? FIELD_STATIONS.digDna : 1) * (this.pair.on ? RESCUE_PAIR.dna : 1) * (duo === 0 ? 1 : share * (1 + DUO.bonus))))
    const xp = Math.round(this.baseXp * xpMult * (e.boss ? 5 * share : e.elite ? 2 : 1))
    if (e.affix === 'pack_call') this.packNext = true
    this.out.push({ type: 'defeated', species: e.species, elite: e.elite, boss: e.boss, rare: e.rareVariant, ancestral: e.ancestral, funds, dna, xp, x, by: this.lastHit, station: e.station, site: e.site, cover: e.cover, calm: sq.hp >= sq.stats.maxHp * SYNERGY.calmHp, duo })
    if (e.station === 'excavation' && this.rng() < FIELD_STATIONS.digShard) {
      const n = e.golden ? FIELD_STATIONS.vein.amber : 1
      this.out.push({ type: 'shards', n, egg: this.addShards(n), x })
    }
    // (L4·5) Con el adulto dormido, la cría ya puede acercarse.
    this.endCalf(true)
    if (this.pair.on) this.out.push({ type: 'pair', what: 'safe', species: e.species, x })
    if (duo === 1) this.twinFromX = this.twinX()
    if (e.boss && !this.raid && duo !== 1 && this.rng() < 0.25) this.out.push({ type: 'egg', species: e.species, x })
  }

  private squadDown(e: TrailEvent): void {
    const s = this.state
    const sq = this.squad
    sq.regroup = COMBAT.regroupSeconds
    sq.energy = Math.min(sq.energy, COMBAT.energyMax * 0.5)
    sq.slowed = false
    sq.clearApex()
    sq.adrenaline = 0
    s.escapes++
    sq.dome = 0
    this.log.downs++
    if (this.raid) return this.endRaid(this.raid, false)
    // (L3·7) Al caer se pierde el Ímpetu.
    if (s.momentum > 0) {
      s.momentum = 0
      this.out.push({ type: 'momentum', n: 0 })
    }
    let levelDown = false
    if (e.boss) {
      // (L4·10) Registro Táctico de la caída.
      this.pushReport(this.level, false)
      s.bossFails++
      if (s.bossFails >= COMBAT.bossFailsToLevelDown && s.level[s.biome] > 1) {
        this.rememberWall()
        s.level[s.biome]--
        s.clears = 0
        s.bossFails = 0
        levelDown = true
      }
    }
    this.out.push({ type: 'squadDown', levelDown, darts: e.darted, species: e.species })
    this.restartWave(levelDown)
  }

  /** (L4·10) Guarda y anuncia el Registro Táctico (GameWorld añade la mejora recomendada). */
  private pushReport(level: number, won: boolean): void {
    const report = this.log.report(this.state.biome, level, won, this.squad.mitigated)
    this.state.report = report
    this.out.push({ type: 'report', report })
  }

  private finishEvent(): void {
    const e = this.event
    if (e.site) this.leaveDug(e)
    // Madre y cría se van juntas, a la vista de todos.
    if (this.pair.on) {
      this.leave(e.species, e.elite, false, e.x + JOURNEY.leave * e.outro, JOURNEY.leave, 1, 1, this.pair.dx)
      this.pair.stop()
    }
    this.hasEvent = false
    this.walking = true
    const s = this.state
    s.eventsDone++
    if (s.eventsDone < this.queueLen) return
    s.eventsDone = 0
    if (this.raid) return this.raidWaveDone(this.raid, this.event.boss)
    // Oleada superada: recuperación parcial (más con saurópodos en el Parque).
    this.squad.heal(waveRecovery(this.squad.stats), 'vet', true)
    // (L3·7) Ímpetu: +1 carga por oleada superada sin reagruparse.
    if (s.momentum < TACTICS.momentumMax) {
      s.momentum++
      this.out.push({ type: 'momentum', n: s.momentum })
    }
    if (s.stage < COMBAT.waves) {
      s.stage++
      this.out.push({ type: 'stage', stage: s.stage })
      return
    }
    // Jefe Apex vencido: nivel superado.
    const level = s.level[s.biome]
    // (L4·10) Registro de la expedición y contadores a cero; (L4·8) el Domo vuelve a estar listo.
    this.pushReport(level, true)
    this.resetRun()
    s.domeUsed = false
    // (L4·7) Con el Ímpetu al máximo, el Jefe puede abrir la Fiebre de Ámbar.
    this.feverPending = s.momentum >= TACTICS.momentumMax && this.rng() < FEVER.chance
    s.completed[s.biome]++
    s.clears++
    if (level >= (s.walls[s.biome]?.level ?? Infinity)) delete s.walls[s.biome]
    // (Extra·2) Sube al dominar el nivel y estar preparado para el siguiente; si aún no, sigue entrenando aquí.
    if (s.autoAdvance && s.clears >= this.clearsNeeded && this.nextReadiness >= 1) {
      s.level[s.biome] = level + 1
      s.best[s.biome] = Math.max(s.best[s.biome], level + 1)
      s.clears = 0
    } else s.clears = Math.min(s.clears, COMBAT.clearsToAdvance)
    s.stage = 1
    s.bossFails = 0
    s.bait = null
    // (L3·ajuste) Exploración del destino: botín según el tipo y el nivel; después se elige el siguiente.
    const kind = s.destination
    this.out.push({
      type: 'destination',
      kind,
      ...this.destLoot(kind, level),
      supply: kind === 'outpost',
      egg: kind === 'nest' && this.rng() < DESTINATION.nestEggChance ? this.rollSpecies() : null,
    })
    // Las de hace dos regiones vuelven a estar como si nadie hubiera pasado.
    s.cleared = (s.cleared & (1 << ringOf(this.lair - 1))) | (1 << ringOf(this.lair))
    this.explored = this.lair
    this.site = this.lair = this.lair + 1
    this.openFork()
    this.exploreU = 0
    this.foresee(1)
    this.out.push({
      type: 'complete',
      biome: s.biome,
      level,
      funds: Math.round(EXPEDITION.completeFunds * level),
      xp: Math.round(EXPEDITION.completeXp * (1 + (level - 1) * 0.3)),
    })
  }

  private animatePose(e: TrailEvent, dt: number): void {
    e.poseTimer -= dt
    if (e.site) {
      e.pose = 'idle'
      return
    }
    if (e.station === 'safari' && e.active && !e.fever) return this.routine(e, dt)
    if (e.poseTimer > 0) return
    const r = this.rng()
    if ((e.active && e.station !== 'containment') || (this.marching && e.station === 'rescue')) {
      // Rescate o estudio: aguarda quieto y se queja de vez en cuando.
      e.pose = r < 0.75 ? 'idle' : 'roar'
      e.poseTimer = e.pose === 'roar' ? 1.2 : randRange(this.rng, 1.8, 4)
      return
    }
    e.pose = e.active ? (r < 0.55 ? 'idle' : r < 0.8 ? 'roar' : 'eat') : 'walk'
    e.poseTimer = e.pose === 'roar' ? 1.2 : randRange(this.rng, 1.2, 3)
  }

  /** Una esquiva los ha visto y se decide: casi siempre huye, y con ella toda la manada. Devuelve si se han ido. */
  private falter(e: TrailEvent, dt: number): boolean {
    // Con el expediente ya cerrado no le da tiempo a espantarse.
    if (e.subdue >= 0) this.nerves = 0
    if (this.nerves <= 0 || (this.nerves -= dt) > 0) return false
    this.nerves = 0
    this.alert = false
    const c = TRUST.herd
    // Ni una esquiva huye siempre: si tiene con qué, a veces planta cara ella.
    if (!this.hot) {
      if (this.rng() >= c.spook - c.hidden * this.concealment - c.skill * this.stalkSkill) return false
      this.hot = this.provoked(e, ATTACK.shy)
    }
    if (this.hot) {
      this.spring(e)
      return true
    }
    const s = this.state
    const share = c.loot * (this.queueLen - s.eventsDone)
    for (let k = this.waitingCount; k >= 0; k--) {
      const id = k === 0 ? e.species : (this.queue[s.eventsDone + k] ?? e.species)
      this.leave(id, k === 0 ? e.elite : (this.queueElite[s.eventsDone + k] ?? false), false, k === 0 ? e.x : this.waitingX(k), STALK.bolt.run[SPECIES[id].size], -0.16 * k)
    }
    this.wary = 0
    this.fled = c.outro
    this.endCalf(true)
    this.out.push({
      type: 'spooked', species: e.species, x: Math.round(e.x),
      funds: Math.round(this.killFunds(e, FIELD_STATIONS.safariFunds * share)),
      dna: Math.max(1, Math.round(this.baseDna(e) * share)),
      xp: Math.round(this.baseXp * share),
    })
    return true
  }

  /** Una sociable da unos pasos hacia el equipo y come de lo que le ofrecen; luego vuelve con los suyos. */
  private takeHand(e: TrailEvent, dt: number): void {
    const h = TRUST.herd.hand
    if (this.hand <= 0) {
      this.hand = randRange(this.rng, ...h.seconds) + h.step / FIELD_STATIONS.roamSpeed
      this.handCd = randRange(this.rng, ...h.every)
      this.out.push({ type: 'hand', species: e.species, x: Math.round(e.x) })
    }
    if (e.subdue >= 0 || (this.hand -= dt) <= 0) {
      this.hand = 0
      e.poseTimer = 0
      return
    }
    const step = FIELD_STATIONS.roamSpeed * dt
    const d = e.homeX - h.step - e.x
    e.x += Math.max(-step, Math.min(step, d))
    e.face = 1
    e.pose = Math.abs(d) > step ? 'walk' : 'eat'
    e.roamTo = e.homeX
    e.poseTimer = 0.2
  }

  /** Safari: el animal hace su vida (pasea, come, ruge o salta) mientras el equipo lo documenta. */
  private routine(e: TrailEvent, dt: number): void {
    if (this.wary > 0) this.wary -= dt
    this.waryCd -= dt
    if (this.nerves > 0 && this.falter(e, dt)) return
    if (this.hand > 0 || (this.friendly && e.subdue < 0 && this.herdV <= HERD_STILL && (this.handCd -= dt) <= 0)) return this.takeHand(e, dt)
    if (this.herdV > HERD_STILL) {
      // La manada en marcha: va hacia la derecha, igual que el equipo.
      e.pose = 'walk'
      e.face = -1
      e.homeX = e.roamTo = e.x
      e.poseTimer = 0.2
      return
    }
    if (e.pose === 'walk') {
      const d = e.roamTo - e.x
      const step = FIELD_STATIONS.roamSpeed * dt
      if (Math.abs(d) <= step) {
        e.x = e.roamTo
        e.poseTimer = 0
      } else e.x += Math.sign(d) * step
    }
    if (this.waryCd <= 0 && e.subdue < 0 && (e.pose === 'idle' || e.pose === 'eat' || e.poseTimer <= 0) && this.wild) {
      // Levanta la cabeza y mira hacia el equipo: ahí no se mueve nadie.
      e.pose = 'idle'
      e.face = 1
      this.wary = e.poseTimer = randRange(this.rng, ...FIELD_STATIONS.wild.stare)
      const shy = this.herd === 'elusive' && !e.flared
      this.alert = this.alert && shy
      this.waryCd = randRange(this.rng, ...(shy ? TRUST.herd.look : FIELD_STATIONS.wild.look))
      this.hot = !shy && this.temper && this.provoked(e, 1)
      this.temper = false
      if (shy || this.hot) {
        this.nerves = TRUST.herd.reflex
        this.wary = e.poseTimer = Math.max(this.wary, this.nerves + 0.6)
        this.out.push({ type: 'stare', species: e.species, x: Math.round(e.x) })
      }
      return
    }
    if (e.poseTimer > 0 || e.subdue >= 0) return
    const c = FIELD_STATIONS.routine
    let r = this.rng()
    // Al pararse, tan pronto sigue mirando camino adelante como se vuelve hacia el equipo.
    if (this.rng() < 0.5) e.face = 1
    if ((r -= c.walk) < 0) {
      e.pose = 'walk'
      e.roamTo = e.homeX + (e.x > e.homeX + FIELD_STATIONS.roam / 2 ? 0 : FIELD_STATIONS.roam)
      e.face = e.roamTo > e.x ? -1 : 1
      e.poseTimer = 6
    } else if ((r -= c.eat) < 0) {
      e.pose = 'eat'
      e.poseTimer = randRange(this.rng, 1.8, 3.4)
    } else if (r - c.roar < 0) {
      e.pose = SPECIES[e.species].diet === 'swimmer' ? 'breach' : 'roar'
      e.poseTimer = 1.4
    } else {
      e.pose = 'idle'
      e.poseTimer = randRange(this.rng, 1, 2.2)
    }
  }
}

/** Cómo se hace notar un animal: ruge o, en el agua, salta. */
const bellowOf = (id: SpeciesId): DinoPose => (SPECIES[id].diet === 'swimmer' ? 'breach' : 'roar')

/** Lo que vale un animal cualquiera de una manada, para lo que se conserva de ella. */
const HERD_LOOT = { funds: 1, dna: 1, xp: 1 } as const

/** Px que se echa atrás antes de arrancar, s que tarda en frenar en seco y parte de la carrera que resbala mientras. */
const RUN_UP = 8
/** s desde el golpe hasta que se recompone y brama. */
const BLOW_DONE = 0.75
const BRAKE = 0.45
const BRAKE_RUN = 0.187
/** Parte recorrida de la carga (0–1): arranca con ganas y llega ya frenando. */
function rushAt(u: number): number {
  const { judge } = ATTACK.round
  const { half } = ATTACK.run
  if (u < judge) return half * (Math.max(0, u) / judge) ** 1.5
  return half + (1 - half) * (1 - (1 - Math.min(1, (u - judge) / (1 - judge))) ** 1.26)
}
/** En qué momento de la carga dispara cada cual (null: la torreta sónica). */
const VOLLEY: readonly (readonly [number, SpecialistId | null])[] = [[0.1, null], [0.2, 'tracker'], [0.3, null], [0.38, 'vet'], [0.5, null], [0.56, 'photographer']]

/** Por dónde va (0–1) el depredador que se lanza a por una presa, falla y vuelve. */
function lungeAt(u: number): number {
  const ease = (k: number): number => k * k * (3 - 2 * k)
  if (u < 0.3) return 0
  if (u < 0.62) return ease((u - 0.3) / 0.32)
  return u < 0.72 ? 1 : 1 - ease((u - 0.72) / 0.28)
}

/** Segundos del sometimiento en la Arena. */
const CONTAINMENT_OUTRO = 0.4

/** ¿Avisa de sus golpes cargados? (Jefes, Carga Pesada y el picado de la Emboscada Aérea). */
export function telegraphs(e: TrailEvent): boolean {
  return e.boss || e.affix === 'heavy' || e.ambush
}

/** Segundos que dura el aviso de su golpe cargado. */
export function chargeTime(e: TrailEvent): number {
  return e.ambush ? WAVE_EVENTS.ambush.warn : e.affix === 'heavy' ? TACTICS.heavyTime : e.core?.telegraphSec ?? COMBAT.bossChargeTime
}

/** (L4·41) Segundos hasta su próximo golpe, o Infinity si no prepara ninguno. */
export function nextHit(e: TrailEvent): number {
  if (e.ramFollow >= 0) return e.ramFollow
  if (e.charge >= 0) return e.charge
  return e.affix === 'heavy' || e.ambush ? Infinity : e.attackT
}

function chargeMult(e: TrailEvent): number {
  return e.ambush ? WAVE_EVENTS.ambush.mult : e.boss ? e.core?.chargeMult ?? COMBAT.bossChargeMult : TACTICS.heavyMult
}

/** Segundos hasta la primera vez de una mecánica con reloj propio (−1 = no lo lleva: la disparan otros momentos). */
function firstApex(core: CoreApexBoss | null): number {
  switch (core?.mechanic) {
    case 'roar_slow': return APEX_MECHANICS.roar_slow.every
    case 'spore_cloud': return APEX_MECHANICS.spore_cloud.every
    case 'glacial_frenzy': return APEX_MECHANICS.glacial_frenzy.every
    default: return -1
  }
}

/** Con qué trabaja cada especialista en cada estación: nada de esto hace daño a un animal. */
const FIELD_SHOT: Readonly<Record<FieldStationType, Readonly<Record<SpecialistId, ShotKind>>>> = {
  excavation: { tracker: 'pick_chip', vet: 'scanner_beam', photographer: 'camera_flash', paleontologist: 'pick_chip', ranger: 'pick_chip', engineer: 'scan_wave' },
  safari: { tracker: 'scanner_beam', vet: 'scan_wave', photographer: 'camera_flash', paleontologist: 'scanner_beam', ranger: 'scan_wave', engineer: 'scan_wave' },
  rescue: { tracker: 'scan_wave', vet: 'med_pulse', photographer: 'camera_flash', paleontologist: 'scanner_beam', ranger: 'med_pulse', engineer: 'scan_wave' },
  apex_milestone: { tracker: 'scan_wave', vet: 'med_pulse', photographer: 'camera_flash', paleontologist: 'scanner_beam', ranger: 'med_pulse', engineer: 'scan_wave' },
}

export function rarityMult(id: SpeciesId): number {
  const r = SPECIES[id].rarity
  return r === 'legendary' ? 3 : r === 'rare' ? 2 : r === 'uncommon' ? 1.4 : 1
}

export function parseExpedition(v: unknown): ExpeditionState {
  const base = newExpeditionState()
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return base
  const o = v as Record<string, unknown>
  if (isPlayableBiome(o['biome'])) base.biome = o['biome']
  const lv = asRec(o['level'])
  const done = asRec(o['completed'])
  const best = asRec(o['best'])
  for (const b of PLAYABLE_BIOMES) {
    base.level[b] = posInt(lv[b], 1, 1, 9999)
    base.completed[b] = posInt(done[b], 0, 0, 1e9)
    base.best[b] = Math.max(base.level[b], posInt(best[b], 1, 1, 9999))
  }
  // (Extra·3) Islas abiertas con las reglas anteriores: una partida sin este campo conserva las que ya tenía.
  if (Array.isArray(o['opened'])) base.opened = o['opened'].filter(isPlayableBiome)
  else {
    const total = totalCompleted(base)
    base.opened = PLAYABLE_BIOMES.filter((b) => total >= (LEGACY_UNLOCK[b] ?? Infinity))
  }
  // v4: la oleada se guarda; el progreso dentro de la oleada se reinicia al cargar.
  base.stage = posInt(o['stage'], 1, 1, COMBAT.waves)
  base.eventsDone = 0
  base.autoAdvance = o['autoAdvance'] !== false
  base.autoUltimate = o['autoUltimate'] !== false
  base.bossFails = posInt(o['bossFails'], 0, 0, COMBAT.bossFailsToLevelDown)
  base.clears = posInt(o['clears'], 0, 0, COMBAT.clearsToAdvance)
  const walls = asRec(o['walls'])
  for (const b of PLAYABLE_BIOMES) {
    const w = asRec(walls[b])
    const level = posInt(w['level'], 0, 0, 9999)
    const power = posInt(w['power'], 0, 0, 1e12)
    if (level > 1 && power > 0) base.walls[b] = { level, power }
  }
  base.rescues = posInt(o['rescues'], 0, 0, 1e9)
  // (L3) Formación e Ímpetu (opcionales: las partidas anteriores empiezan en equilibrada y 0).
  base.formation = isFormation(o['formation']) ? o['formation'] : 'balanced'
  base.momentum = posInt(o['momentum'], 0, 0, TACTICS.momentumMax)
  base.destination = isDestinationKind(o['destination']) ? o['destination'] : 'cave'
  base.permianOpen = o['permianOpen'] === true
  base.riftOpen = o['riftOpen'] === true
  base.nightWatch = o['nightWatch'] === true
  if (isForkPref(o['forkPref'])) base.forkPref = o['forkPref']
  if (isForkPick(o['forkLast'])) base.forkLast = o['forkLast']
  // (L4) Modos de disparo, Domo, esquirlas y último registro (opcionales).
  base.stances = parseStances(o['stances'])
  base.domeUsed = o['domeUsed'] === true
  base.amberShards = posInt(o['amberShards'], 0, 0, FEVER.shardsPerEgg - 1)
  base.report = parseReport(o['report'])
  // v2: cebo, radar y silueta revelada (las partidas v1 empiezan sin ellos).
  base.bait = isBaitId(o['bait']) ? o['bait'] : null
  base.radar = posInt(o['radar'], 0, 0, 99)
  base.revealed = isSpeciesId(o['revealed']) ? o['revealed'] : null
  base.escapes = posInt(o['escapes'], 0, 0, 1e9)
  base.cluesFound = posInt(o['cluesFound'], 0, 0, 1e9)
  if (!isBiomeUnlocked(base, base.biome, 5)) base.biome = 'fern_valley'
  // «El Acecho» (opcional: las partidas anteriores empiezan sin ninguno a la vista).
  const stalk = asRec(o['stalk'])
  base.stalk.since = posInt(stalk['since'], 0, 0, STALK.atLeast)
  base.stalk.rest = posInt(stalk['rest'], 0, 0, STALK.rest)
  base.stalk.peace = posInt(stalk['peace'], 0, 0, Math.max(ATTACK.rest, HURT.peace))
  base.herdSince = posInt(o['herdSince'], 0, 0, HERD_SCENE.atLeast)
  const wanted = stalk['wanted']
  if (wanted === 'any' || (isSpeciesId(wanted) && appearsIn(SPECIES[wanted], base.biome))) base.stalk.wanted = wanted
  if (!destinationAllowed(base.destination, base.biome)) base.destination = 'cave'
  // Mundo por semilla: una partida anterior recibe la suya, siempre la misma, y empieza junto a su estación.
  const seed = o['seed']
  base.seed = typeof seed === 'number' && Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff ? seed : (seedFrom(`${JSON.stringify(o['completed'] ?? '')}${base.rescues}${base.cluesFound}`) ?? 1)
  const pos = o['pos']
  base.pos = typeof pos === 'number' && pos >= 0 && pos < ISLAND_LENGTH ? pos : -1
  base.cleared = posInt(o['cleared'], 0, 0, (1 << ISLAND.regions) - 1)
  // (Extra·5) Destino preferido (opcional); la encrucijada sale de la isla.
  if (isDestinationKind(o['destPref'])) base.destPref = o['destPref']
  return base
}

export function asRec(v: unknown): Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
}

export function posInt(v: unknown, fallback: number, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback
  return Math.floor(Math.min(max, Math.max(min, v)))
}
