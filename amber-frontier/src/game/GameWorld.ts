import { t, type TranslationKey } from '../i18n'
import { ATTACK, AERIAL, CAMP_VISIT, OBSERVATORY, GROVE, PHENOMENA, RAIL, RELAY, RESIN, SUNKEN, THERMAL, VAULT, ROOTS, LINEAGE, VOYAGE, BUDGET, CLINIC, CONTAINMENT_EMERGENCY, GRANTS, INSPECTION, NURSERY, PANELS, PRESENCE, RAID, RECYCLE, RETO, RETURN, ROUND, SUMMIT, SURVEY, HURT } from './config'
import { INSPECT_RANKS, InspectionSystem, newInspectionState } from './park/Inspection'
import { exhibitionClade, exhibitionDays, featured } from './park/Exhibition'
import { coverHours } from './park/Stores'
import { surveyFamily } from './park/Survey'
import { farVoices } from './audio/FarVoices'
import { ParkChoir } from './park/ParkChoir'
import type { SafariStop } from './park/SafariSystem'
import { rigOf, type ProtocolId } from './ContainmentRig'
import { ContainmentEmergencySystem, type DrillBlock, type EmergencyOutcome, type EmergencyStep } from './ContainmentEmergencySystem'
import { AlbumSystem, momentOf, newAlbumState, photoStars, type PhotoMoment } from './AlbumSystem'
import { ABYSS, CALF, DESK, DINO_BOX, DISTRICTS, DUO, FEVER, FIELD_STATIONS, PLANT_HUNT, QUIZ, SPARES, GROWTH, DESTINATION, ENRICH, FIELD_SUPPLIES, LAB, ONBOARDING, PHOTO_STARS, PRODUCTIVITY, PROTOCOL, RESCUE_PAIR, SANCTUARY, SEASON_BY_MONTH, TACTICS, WAVE_VIEW } from './config'
import { CommentFeed, FESTIVAL_OF_SEASON, isHarshWeather, Monorail, panoramaSubject, stallCost, weatherWelfarePenalty, workshopCost, type CommentContext, type FestivalId, type StallId, type WorkshopId } from './park/Sanctuary'
import { craftSupply, newSupplies, SUPPLY_IDS as FIELD_SUPPLY_IDS, useSupply, type CraftResult, type SupplyId as FieldSupplyId, type SuppliesState } from './combat/FieldSupplies'
import {
  crewFx, newCrew, newCrewFx, PET_IDS, rationCap, toggleRelic, unlockRelic, vehicleCost, type CrewState, type DroneMode, type PetId, type QuickId,
  type RelicId,
} from './crew/FieldCrew'
import {
  awardMedals, hasNews, letterCount, type LetterId, newLetterFacts, type NewMedal, newServiceFacts, newSquadLife,
  readDiary, rename, sendLetters, SERVICE, type ServiceStat, type SquadLife, unreadPages, writeDiary,
} from './crew/SquadLife'
import { CELEBRATE, HOMECOMING, KEEPSAKE, PARK_CHOIR, MASTERY_HATCH, SERVICE_GOAL, SOFT_NIGHT } from './config'
import { HERD_SCENE, NIGHT_FX, NIGHT_WATCH, SIDE_FORK, SKY, SMALL_SCENE, STALK, STILL_CAMERA, TRAVERSE, TRUST, WEATHER } from './config'
import { beginTraverse, currentLeg, endTraverse, rollLegs, wavesDone } from './world/Traverse'
import { COMMAND, CREW_STAGE, ENGINEER, FIELD_PROPS, PETS, TURRET, VEHICLE_GAP } from './config'
import { ResponseTeam } from './world/ResponseTeam'
import { cubHalf } from './RescuePair'
import { crewScene, CrewStage, MAX_SPOTS, type CrewMember } from './world/CrewStage'
import { DEMO_MODE, demoBiomeAllowed, demoSpeciesAllowed } from './demo'
import { newRoutineState, Routine, type DailyKind, type OnboardStep } from './progression/Routine'
import { SYNERGY, VEHICLES, ATLAS, CALIBRATION, COMBAT, GENOME, HABITAT, SECTOR_FX, TERRAIN, WEATHER_FX, type ApexMechanic, type WeatherFx, MORPHS, PARK_COMBAT, RESOURCES, SAFARI, UNLOCK } from './config'
import { catchChance, FieldRisk, lossOf, newFieldRisk, type Blow, type Loss } from './FieldRisk'
import { Spill, type SpillKind } from './Spill'
import { apexOf, computeSquad, coreApex, defeatValue, formationLoot, masteryBonus, masteryRank, recommendedPower, squadPower, unlockDefeats, type Formation, type SquadBuffs } from './combat/Combat'
import { BAIT, CARE, CLUES, CROSSROADS, ENERGY, ETHOLOGY, EXPEDITION, GAME_HEIGHT, GROUND_Y, ISLAND, ISLAND_VIEW, JOURNEY, LANDMARK, laneY, MAX_DT, MEADOW, MINE, NEXT, POMODORO, PX_PER_METRE, PRESTIGE, REPUTATION, SUPPLIES, TEAM_LAYOUT, WONDER, WORLD_EVENTS } from './config'
import { EventQueue, FloatingTextPool, ToastQueue, type VocalFamily } from './events/FxEvents'
import type { CombatPulse } from './audio/MusicSystem'
import { halfOf, type HerdKind } from './HerdScene'
import { ALL_STUDIES, studyAct, type StudyKind } from './StudyActs'
import { FORK_PICKS, forkPlan, SideFork, type ForkPick, type ForkPref } from './SideFork'
import { STOP_GAP, telegraphs, ExpeditionSystem, isBiomeUnlocked, newExpeditionState, totalCompleted, type BaitId, type ClueSpot, type DestinationKind, type DinoPose, type ExpeditionOutcome, type StalkStep, type StationKind, type TeamPowers, type TripKind } from './ExpeditionSystem'
import { formatNumber } from './format'
import { AmbientParticles, type AmbientKind } from './graphics/AmbientParticles'
import { CameraShake } from './graphics/CameraShake'
import { ParticleSystem } from './graphics/ParticleSystem'
import { IncubatorSystem, newIncubatorState, type IncubatorOutcome } from './IncubatorSystem'
import { fenceUpgradeCost, groveAppeal, HABITAT_IDS, newParkState, parkLevelCost, ParkSystem, SUPPLY_IDS, type IncidentKind, type ParkOutcome, type ParkStep, type ParkWalker, type SupplyId } from './ParkSystem'
import { ContractSystem, newContractState, type ContractKind } from './sanctuary/ContractSystem'
import { bits, COMMON_MORPH_MASK, COMMON_MORPHS, GenomeSystem, HIGH_BIOMES, newGenome, type MorphId, REGION_IDS, regionFor, regionName, SPECIAL_MORPHS, type TraitId } from './sanctuary/Genome'
import { INCLUSION_IDS, type InclusionId, LabSystem, newLabState, type PieceDrop, SKELETON_BONUS, SKELETON_IDS, type SkeletonId, type SpareKind } from './sanctuary/Lab'
import { pieceHome, pieceLeads, type PieceLead } from './sanctuary/pieceGuide'
import { continentMedals, continentView, type ContinentView } from './continents'
import { DailyQuizSystem, type QuizResult } from './DailyQuizSystem'
import { floraOf, followTrail, knowsPlant, type PlantId } from './paleoFlora'
import { keepShot } from './SafariStrip'
import { CONTINENT_IDS, type ContinentId } from './worldMap'
import { newPrestigeState, patentsFor, type PrestigeState } from './sanctuary/Prestige'
import { computeReputation, newReputation } from './sanctuary/Reputation'
import { calSeal, cheapestUpgrade, nextCost, type ModuleChoice, type NextPiece } from './progression/Calibration'
import { WorldEventSystem, type WorldEventKind, type WorldEventOutcome } from './sanctuary/WorldEventSystem'
import { chainBoost, PomodoroSystem } from './PomodoroSystem'
import { FocusReportSystem } from './FocusReportSystem'
import { CLADE_IDS, Cladogram, cladeBonusAt, CLADE_BONUS } from './progression/Cladogram'
import { AchievementSystem, achievementName, type AchievementId, type AchievementStats } from './progression/AchievementSystem'
import { comeBack, newWorkday, type ReturnReport, type Workday } from './progression/Workday'
import { Presence } from './Presence'
import { dateKey, weekday, newStreakState, StreakSystem } from './progression/StreakSystem'
import type { LoadedGame, SaveData } from './SaveSystem'
import { EXHIBITION, MEAL, OPEN_DAYS, PEDESTAL, SAVE, SURPRISE, VIEWPOINT } from './config'
import { DEFAULT_SETTINGS, isCalm, pomodoroPlan, type Settings } from './Settings'
import { EyeBreak } from './wellbeing/EyeBreak'
import { FocusLog } from './wellbeing/FocusLog'
import { DayLog, newDayReport, type DayReport } from './wellbeing/DayLog'
import { miniGait, MiniWalk } from './MiniWalk'
import { inSpan, minuteOf, quietChange, quietSlotAt, type QuietMode, type QuietSlot } from './wellbeing/QuietHours'
import { BreakCare } from './wellbeing/BreakCare'
import { BreakTeam } from './world/BreakTeam'
import { markSeen, newNoveltyFlags, noveltyOf, type NoveltyFlags, type NoveltyNow, type NoveltySeen, type NoveltySpot } from './progression/Novelty'
import { BREAK_CARE, EYE_BREAK, SPECIALIST, STREAK, WEEKEND } from './config'
import {
  ABILITY_OF, GEAR_SLOTS, type SpecBranch, newTeamState, SPECIALIST_COLOR, SPECIALIST_IDS, SpecialistSystem,
  type GearSlot, type SpecialistId,
  callSquad, pieceName, specialistName, specialistRank,
} from './SpecialistSystem'
import type { Stance } from './combat/Affinity'
import { recommendUpgrade } from './combat/TacticalLog'
import { appearsIn } from './demo'
import { fossilFind, vocalFamily, type FossilFind } from './speciesCatalog'
import { FEATHERED, livesIn, ALL_SPECIES, RARITIES, RARITY_COLOR, SPECIES, SPECIES_IDS, TRUST_OF, type SpeciesId } from './speciesCatalog'
import { pointInRect, type Rect, type Rng } from './types'
import { BIOME_IDS, BIOMES, PLAYABLE_BIOMES, WEATHER_COLOR, isSea, type BiomeId, type PlayableBiomeId, type WeatherKind } from './world/biomes'
import { SYNERGIES, synergyLevel } from './progression/Synergy'
import { PHOTO_FRAME_IDS } from './PhotoFrames'
import { isPioneer, ownCrest, PIONEER } from './progression/Pioneer'
import { cosmeticMask, type Crest, editCrest, type LiveryState, newLivery, PAINT_IDS, type PaintId, paintUnlocked, packCrest, STYLE_IDS, type StyleId, styleUnlocked } from './progression/Livery'
import { goalText, NextSteps, type Goal } from './progression/NextSteps'
import { newPanelFacts, newPanelState, ProgressionGates, type PanelFacts, type PanelId } from './ProgressionGates'
import { newWardrobe, PALETTE_COUNT, palettesUnlocked, plainWardrobe, SHOP_PALETTES_END, TOTAL_PALETTES, type WardrobeState } from './progression/Wardrobe'
import { APEX_ROTATION } from './combat/Combat'
import { APEX_BOSSES, digLayer, ENDGAME, LIFE, SITE_DUST, siteOf } from './config'
import {
  clock, effectiveDay, localDay, migrationFor, newEndgame, noteRecord, owned, PATENT_BRANCHES, patentsSpent, rankCost, recordOf, shopPrice, treeBonus,
  type ArchiveState, weekdayOf, weeklyBiome, weeklyEffect, weeklyPlan, weeklyReward, weekOfDay, type EndgameState, type Migration, type PatentBranch, type SectorRecord,
  type ShopItem, type TreeBonus, type WeeklyEffect, type WeeklyPlan,
} from './endgame/Endgame'
import {
  compareMarks, decodeReto, encodeReto, endlessPay, endlessPlan, isMark, markOf, noteReto, pairFits, randomReto, readReto, referencePower, rushBiome,
  rushBosses, rushPlan, touchMark, type RaidKind, type RaidPlan, type Reto, type RetoText,
} from './endgame/Challenge'
import { census, grantGoals, GRANT_IDS, grantMask, grantReady, grantReward, newGrants, noteGrants, palettePrize, type GrantId, type GrantProgress, type GrantReward } from './endgame/Grants'
import { barterLeft, docked, isTaken, offersFor, surplusLot, tickBarter, type BarterGood, type BarterOffer, type SurplusPrize } from './sanctuary/Barter'
import { computeBoons, newBoons, type Boons } from './sanctuary/Boons'
import { addScrap, rationFunds, salvage, salvageOf, type InsuranceMode } from './sanctuary/Recycle'
import { nextTech, techCost, techMask, TECH_IDS, branchOf, type TechId } from './sanctuary/TechTree'
import { newWorks, type WorksState } from './sanctuary/Works'
import { budgetPerk, budgetReached } from './progression/Budget'
import { RESEARCH_COUNT, researchReward, researchView, type ResearchCtx, type ResearchView } from './endgame/Research'
import { BASE_BIOMES, isOuterBiome, RIFT, type BaseBiomeId, type OuterBiomeId } from './world/biomes'
import { AtlasSystem, mulberry, newAtlasState, SECTORS, SKETCH_PLATES, sectorCodeText, seededSector, type Decision } from './world/AtlasSystem'
import { DayNightSystem, type DayPhase } from './world/DayNightSystem'
import { TerrainSystem, type TerrainOutcome, type TerrainSpot } from './world/TerrainSystem'
import { harborKey, ISLAND_LENGTH, forkKey, islandOf, mineKey, mod, nearest, newSeed, padKey, ringOf } from './world/Island'
import { IslandView, type Shot } from './world/IslandView'
import { neighbours, supplyLines } from './world/SeaRoutes'
import { isWonder, LANDMARKS_PER_BIOME, LandmarkTrail, sightKey, SKETCH_GIFT, type LandmarkSpot } from './world/Landmarks'
import { linked, type VaultPrize } from './world/Depths'
import { levelText, mineLevel, skyLevel, skyMetres, skyY, skyZoneOf, zoneOf } from './world/Levels'
import { canUpgrade, colOf, floorY, newMineState, saveMine, spendMinerals, stock, toolCost, upgradeTool, type MineField, type MineState, type MineToolId } from './world/Mine'
import { BIOME_MINERALS, MINERAL_COLOR, MINERAL_IDS, MINERAL_TIER } from './world/Minerals'
import { MineVisit, type MineUse } from './world/MineVisit'
import { Command, type CommandEnd, type CommandKey, type CommandPlace, type CommandUse } from './Command'
import { canUpgradeSky, newSkyState, saveSky, skyCost, upgradeSky, type SkyField, type SkyFind, type SkyGood, type SkyState, type SkyToolId } from './world/Sky'
import { SkyVisit, type SkyTouch } from './world/SkyVisit'
import { newLogFacts, ReserveLogSystem } from './ReserveLogSystem'
import { anyPiece, earnPieces, newHonour, newPieceFacts, placePiece, type HonourState, type PieceId } from './park/Pedestals'
import { PackRegistry, type PackFile } from './packs/PackRegistry'
import { packKey } from './packs/packKey'
import { ParkVisit, showPens } from './ParkVisit'
import { encodePark, readPark, type ParkCard } from './ParkVisitCodec'
import { SeaVoyage } from './world/SeaVoyage'
import { CampVisitor, type CampAnecdote, type Guest } from './CampVisitor'
import { PhenomenaSystem, type PhenomenaScene, type PhenomenonId } from './PhenomenaSystem'
import { inheritOdds, pairFrom, pickInherited, sameLook, type Look } from './park/Lineage'
import type { Origin } from './park/Life'
import { WeatherSystem } from './world/WeatherSystem'

/**
 * Mundo de Amber Frontier: une equipo, expedición, parque, laboratorio, álbum y productividad.
 * Lógica pura (sin DOM ni Electron). Las dos vistas, Expedición y Parque, se simulan SIEMPRE a la vez;
 * el modo solo decide cuál se dibuja y recibe clics (se alterna en 1 clic).
 */
import { SafariSystem, type SafariOutcome, type WildEnv } from './park/SafariSystem'
import { bondLevel, bondStep, CareSystem, MAX_BOND, type CareOutcome } from './park/Care'
import { fenceMaterials, newResourceState, parkMaterials, type ResourceState } from './sanctuary/Resources'
import { newUniqueState, UNIQUE_TIER_COLOR, UniqueSystem, type UniqueSource } from './progression/UniqueSystem'

export type GameMode = 'expedition' | 'park'

/** (L3·25) Clima único con Niebla Perpetua. */
const FOG_ONLY: readonly WeatherKind[] = ['fog']

export { DINO_BOX }
/** Altura de vuelo (centro) del Pteranodon sobre el suelo. */
export const FLYER_ALTITUDE = 46
/** Profundidad de nado (centro) de los acuáticos sobre el fondo de la Laguna. */
export const SWIM_ALTITUDE = 40

function ambientFor(mode: GameMode, biome: PlayableBiomeId): AmbientKind {
  if (mode === 'park') return 'butterflies'
  if (biome === 'magnolia_vale') return 'petals'
  if (biome === 'mirror_salt') return 'glints'
  if (biome === 'golden_grove') return 'leaves'
  if (biome === 'twilight_deep') return 'marine'
  return biome === 'amber_canyon' || biome === 'ochre_dunes' || biome === 'permian_basin' ? 'dust' : biome === 'coral_lagoon' ? 'bubbles' : biome === 'frost_plateau' ? 'snow' : biome === 'ash_peaks' || biome === 'geothermal_rift' ? 'embers' : 'spores'
}

export type BuyResult = 'ok' | 'funds' | 'max' | 'locked' | 'materials'
/** (L5·4) Por qué no se puede criar a una pareja: falta uno, bienestar bajo, ya hay huevo suyo, cola llena o poco ADN. */
export type BreedBlock = 'pair' | 'welfare' | 'queued' | 'full' | 'dna'
/** (L4·71) Resultado de investigar una tecnología. */
export type TechResult = BuyResult | 'fossils'

/** Caja de clic del dron perdido (centro a esta altura sobre el suelo). */
export const DRONE_ALTITUDE = 70
/** (L3·ajuste) Nombres del destino de la expedición y de los insumos de campo. */
/** Un sitio de la isla: `ref` = región de la guarida o número del paraje; `x` = dónde se para el equipo (px del mundo). */
export interface IslandPlace {
  kind: TripKind | 'lair'
  ref: number
  x: number
}
export const DEST_NAME: Readonly<Record<DestinationKind, TranslationKey>> = { cave: 'dest.cave', nest: 'dest.nest', outpost: 'dest.outpost', pit: 'dest.pit', tower: 'dest.tower', geode: 'dest.geode', station: 'dest.station', dock: 'dest.dock', arena: 'dest.arena', shaft: 'dest.shaft' }
/** Lo que se anuncia al cerrar cada estación. */
/** (L5·21) Lo que asoma en el yacimiento. */
const FIND_FLOAT: Readonly<Record<FossilFind, TranslationKey>> = {
  skull: 'float.find.skull',
  claw: 'float.find.claw',
  ammonite: 'float.find.ammonite',
  vertebra: 'float.find.vertebra',
}
const STATION_DONE: Readonly<Record<StationKind, TranslationKey>> = {
  excavation: 'float.stationDig', safari: 'float.stationSafari', rescue: 'float.stationRescue', apex_milestone: 'float.stationApex', containment: 'float.subdued',
}
/** Color de los avances de cada estación: ámbar al excavar, turquesa al documentar, verde al estabilizar. */
const WORK_COLOR: Readonly<Record<StationKind, string>> = {
  excavation: '#fcd9a0', safari: '#a5f3fc', rescue: '#bbf7d0', apex_milestone: '#bbf7d0', containment: '#f8fafc',
}
/** Migas del cebo que caen mientras el animal come. */
const BAIT_CRUMBS: readonly string[] = ['#86efac', '#d9a066', '#f5e6b8']
const APEX_COLOR: Readonly<Record<ApexMechanic, string>> = {
  regen: '#7dd3fc', roar_slow: '#fdba74', current_shield: '#38bdf8', spore_cloud: '#bef264', glacial_frenzy: '#bae6fd', volcanic_bleed: '#fb923c',
}
const SUPPLY_NAME: Readonly<Record<FieldSupplyId, TranslationKey>> = { darts: 'ui.supplies.darts', lure: 'ui.supplies.lure', extraction: 'ui.supplies.extraction', battery: 'ui.supplies.battery', repair: 'ui.supplies.repair' }

/** (Extra·5) Cifras de cada ventaja del vínculo, para sus textos. */
const BOND_PERK = {
  a: Math.round(CARE.appealPerLevel * 100), w: CARE.welfarePerLevel, b: Math.round((CARE.breedMult - 1) * 100), s: Math.round((CARE.squadMult - 1) * 100),
}
const INCIDENT_TITLE: Readonly<Record<IncidentKind, TranslationKey>> = {
  breach: 'toast.incident',
  generator: 'toast.incidentGenerator',
  vet: 'toast.incidentVet',
  storm: 'toast.incidentStorm',
  filter: 'toast.incidentFilter',
  mesh: 'toast.incidentMesh',
}
const INCIDENT_TEXT: Readonly<Record<IncidentKind, TranslationKey>> = {
  breach: 'toast.incidentText',
  generator: 'toast.incidentGeneratorText',
  vet: 'toast.incidentVetText',
  storm: 'toast.incidentStormText',
  filter: 'toast.incidentFilterText',
  mesh: 'toast.incidentMeshText',
}

/** Lo que se va cayendo de una mochila rota. */
const LEAKS = ['note', 'coin', 'vial', 'coin'] as const satisfies readonly SpillKind[]

export interface GameWorldOptions {
  rng?: Rng
  hourNow?: () => number
}

export class GameWorld {
  mode: GameMode = 'expedition'
  /** Parque-safari en islas (el Rover lleva al equipo de isla en isla). */
  readonly safari = new SafariSystem()
  /** (L5·8) Visita a la Reserva de otra persona (solo mirar). */
  readonly visit = new ParkVisit()
  /** (L3·19) Monorraíl del horizonte y Tour VIP. */
  readonly monorail: Monorail
  /** (L3·24) Comentarios de visitantes (los 5 últimos). */
  readonly comments: CommentFeed
  /** (L3·23) Festival de la estación real (automático). */
  festival: FestivalId | null = null
  private readonly commentCtx: CommentContext = { museum: 0, festival: null, harsh: false, dome: false, stalls: 0, inspection: false }
  /** Hallazgos únicos (una sola vez cada uno, bonos permanentes). */
  readonly uniques: UniqueSystem
  private readonly rosterBuf: SpeciesId[] = []
  /** Fondos disponibles y totales ganados (para logros y tarjeta). */
  funds = 0
  totalFunds = 0
  settings: Settings = { ...DEFAULT_SETTINGS }
  width = 1280
  time = 0
  /** (L2·24) Último disparo de los combos Foto de Portada y Muestra Intacta (s de juego). */
  private coverAt = -1e9
  /** ¿Ya se celebró la foto de portada de este encuentro? */
  private coverSaid = false
  /** (L5·21) Ya se ha dicho qué asoma en este yacimiento. */
  private findSaid = false
  private intactAt = -1e9

  readonly rng: Rng
  readonly team: SpecialistSystem
  readonly expedition: ExpeditionSystem
  readonly park: ParkSystem
  /** Fugas del Parque: la única contención con el motor de combate fuera de la Arena. */
  readonly emergency: ContainmentEmergencySystem
  readonly incubator: IncubatorSystem
  readonly album: AlbumSystem
  readonly streak: StreakSystem
  readonly achievements = new AchievementSystem()
  readonly pomodoro = new PomodoroSystem()
  readonly weather: WeatherSystem
  /** (F3·27) Terreno interactivo de la expedición. */
  readonly terrain: TerrainSystem
  /** Parajes del camino. */
  readonly trail: LandmarkTrail
  /** Último sitio de la isla señalado (con el ratón o desde la barra). */
  readonly place: IslandPlace = { kind: 'ground', ref: -1, x: 0 }
  /** Lo que se está mirando de la isla: normalmente, al equipo. */
  readonly view = new IslandView()
  private readonly shot: Shot = { left: 0, right: 0, lead: 0, first: 0, ahead: 0, going: false }
  /** Px que se ha deslizado el paisaje en la ventana en este paso. */
  private slid = 0
  /** (F5·41) Guardarropa cosmético. */
  wardrobe: WardrobeState = newWardrobe()
  /** (L4·46 y 48) Pintura de los vehículos y emblema de la Reserva. */
  livery: LiveryState = newLivery()
  /** Cosméticos ganados en el último segundo (-1: partida recién cargada, no se avisa). */
  private cosmetics = -1
  /** (F4) Atlas del archipiélago. */
  readonly atlas: AtlasSystem
  /** (F4) Efectos combinados de clima, campamento, avistamiento, sector sembrado y decisión final. */
  private readonly fx = { funds: 0, dna: 0, xp: 0, atk: 0, enemyAtk: 0, rare: 0, luck: 0, miss: 0, fossil: 0, heal: 0, energy: 0 }
  readonly dayNight: DayNightSystem
  readonly particles: ParticleSystem
  readonly ambient: AmbientParticles
  /** El equipo repartido por la escena: dónde está cada uno, hacia dónde mira y qué hace (solo presentación). */
  readonly cast = new CrewStage()
  private readonly crewScene = crewScene()
  private crewBiome: BiomeId | null = null
  /** El mismo equipo en la emergencia del Parque (posiciones en px del parque). */
  readonly response = new ResponseTeam()
  readonly shake: CameraShake
  readonly floats = new FloatingTextPool()
  readonly toasts = new ToastQueue()
  readonly events = new EventQueue()
  readonly contracts: ContractSystem
  /** (L4·65) Visitas de Inspectores (sobreviven a la Nueva Reserva). */
  readonly inspection: InspectionSystem
  readonly worldEvents: WorldEventSystem
  /** (7) Reputación recalculada a 1 Hz (objeto reutilizado). */
  readonly reputation = newReputation()
  prestige: PrestigeState = newPrestigeState()
  /** (18) Genoma por especie (se conserva al fundar una nueva reserva). */
  readonly genome = new GenomeSystem(newGenome())
  /** (L3·9–16) Laboratorio Vivo: esqueletos, Ámbar Puro, cámara, catalizador, micro-ámbar e inclusiones. */
  readonly lab: LabSystem
  /** (L4·55) Ramas del árbol evolutivo estudiadas y sus bonos (salen del Álbum: no se guardan aparte). */
  readonly cladogram = new Cladogram()
  /** (Extra·5) Próximos pasos. */
  readonly next = new NextSteps()
  /** (L5·1) Módulos de la Tableta ya destapados. */
  readonly panels = new ProgressionGates()
  private readonly panelBuf: PanelFacts = newPanelFacts()
  private readonly goalsDone: Goal[] = []
  private forkHinted = false
  /** (Combate F3) Foco del Escuadrón tras un Pomodoro: segundos restantes. */
  focusLeft = 0
  /** (Extra·4) Próxima pieza que mejorar (objeto reutilizado) y s hasta la compra automática. */
  private readonly nextPiece: NextPiece = { id: 'tracker', slot: 'gear', funds: 0, stone: 0 }
  private autoGearIn: number = CALIBRATION.autoEvery
  private readonly squadBuffs: SquadBuffs = { focus: false, hungry: false, weatherAtk: 0, formation: 'balanced', momentum: 0, defMult: 0, healMult: 0 }
  /** (L3·5) Insumos de Campo fabricados. */
  supplies: SuppliesState = newSupplies()
  /** (L4·14–19) Reliquias, mascota, módulo del dron y vehículo; `crewFx` es la suma de sus efectos. */
  crew: CrewState = newCrew()
  readonly crewFx = newCrewFx()
  /** Raciones, madera y piedra. */
  resources: ResourceState = newResourceState()
  /** La mina de cada isla (lo excavado, minerales y mejoras) y la bajada en curso. */
  mine: MineState = newMineState()
  readonly mineVisit = new MineVisit(this.mine)
  /** Experiencia ganada picando que aún no llega a un punto. */
  private mineXp = 0
  /** Los pilares del cielo de cada isla (puentes, hallazgos, materiales y mejoras) y la subida en curso. */
  sky: SkyState = newSkyState()
  readonly skyVisit = new SkyVisit(this.sky)
  /** Con la ventana oculta (1 Hz) los eventos del mundo no avanzan. */
  private hidden = false
  /** (L4·69) Cuenta reutilizada de la Ronda General. */
  private readonly roundView = { supplies: 0, fences: 0 }
  private readonly visitView = { days: 0, contracts: 0 }
  /** (L4·70) Descanso de cada puesto del Laboratorio y del Museo (s): saltar de isla no reparte premios sin parar. */
  private readonly stationRest: number[] = [0, 0, 0, 0]
  private readonly parkStep: ParkStep = { vetPower: 1, rangerPower: 1, fundsMult: 1, raining: false, stars: 0, night: false, open: false }
  /** La historia solo avanza con alguien delante: sin nadie, el equipo descansa en la base (`resting`). */
  readonly presence = new Presence()
  resting = false
  /** (L5·3) Travesía por mar entre dos islas. Solo se zarpa si hay quien la pinte (`sails`, lo pone la ventana). */
  readonly voyage = new SeaVoyage()
  /** (L5·7) Bitácora de la Reserva. */
  readonly reserveLog = new ReserveLogSystem()
  private readonly logFacts = newLogFacts()
  /** (L5·54) Pregunta del día. */
  readonly quiz = new DailyQuizSystem()
  /** (L5·10) Pedestales de la plaza y paquetes cosméticos de `packs/`. */
  honour: HonourState = newHonour()
  private readonly pieceFacts = newPieceFacts()
  private readonly newPieces: PieceId[] = []
  readonly packs = new PackRegistry()
  /** El emblema que se ve: el propio o el de un paquete. */
  crest: Readonly<Crest> = this.livery.crest
  /** (L5·6) Quien se asoma al campamento mientras el equipo descansa. */
  readonly camp = new CampVisitor()
  /** (L5·61–70) Nombres, diarios, insignias y cartas del equipo. */
  squad: SquadLife = newSquadLife()
  private readonly serviceFacts = newServiceFacts()
  private readonly letterFacts = newLetterFacts()
  private readonly newMedals: NewMedal[] = []
  private readonly newLetters: LetterId[] = []
  /** (L5·62) La despedida del campamento: quién la dice, qué línea y cuánto le queda (s). */
  readonly homecoming = { left: 0, who: 'tracker' as SpecialistId, line: 1 }
  /** (L5·5) Fenómenos del archipiélago. */
  readonly phenomena = new PhenomenaSystem()
  private readonly phenomenaScene: PhenomenaScene = { sky: false, coast: false, phase: 'day', wet: false, distance: 0, width: 0 }
  sails = false
  /** (L4·80) La jornada en curso y el resumen de la anterior, pendiente de enseñar (la UI lo consume). */
  session: Workday = newWorkday()
  returnReport: ReturnReport | null = null
  /** Reloj de juego (s): se para con el equipo en la base; `time` sigue para que la escena respire. */
  private played = 0

  /** Segundos desde el último pulso genérico de actividad. */
  private sinceActivity = Infinity
  /** (F6·44/48) Tutorial, tareas diarias y flujo. */
  readonly routine = new Routine(newRoutineState())
  /** (F6·48) Segundos de actividad continua y si el flujo está activo (+20 % fondos y XP). */
  flowSeconds = 0
  flowActive = false
  /** (L3·34) Pausa visual 20-20-20, (L3·35) diario de enfoque y (L3·39) ahorro de batería (lo fija main.ts). */
  readonly eyeBreak = new EyeBreak()
  readonly focusLog = new FocusLog([])
  /** (L4·85) Pomodoros y rescates por día, (L4·87) aviso del descanso y el equipo descansando en la plaza. */
  readonly dayLog = new DayLog([])
  /** (L5·73) Boletín semanal de enfoque. */
  readonly bulletin = new FocusReportSystem()
  /** Hora local, en minutos del día ((L5·71) reloj de la escena). */
  localMinute = 0
  /** (L5·75) Ahora mismo toca luz suave (noche de oficina). */
  softLight = false
  /** (L5·96) Con menos movimiento: el ajuste o, si nadie lo ha tocado, lo que pida el sistema. Lo pone `main.ts`. */
  still = false
  /** Con menos movimiento el paseo automático del Parque no arranca solo: hay que pedirlo. */
  tourAsked = false
  /** (L5·74) Franja tranquila en curso; `quietHold` = se están eligiendo las horas: que no cambie nada a mitad. */
  quietSlot: QuietSlot | null = null
  quietHold = false
  /** (L5·76) El paseo por la cinta mínima, con su propio azar: verla no cambia nada de la partida. */
  readonly mini = new MiniWalk(mulberry(0x4d1a1))
  /** (L5·84) Coros del Parque, con su propio azar; y (L5·87) cuándo se celebró algo por última vez. */
  readonly choir = new ParkChoir(mulberry(PARK_CHOIR.seed))
  private cheered = -Infinity
  /** (L5·81) Quién se oye a lo lejos, y de qué sitio es la lista. */
  private farAt = ''
  private farList: readonly VocalFamily[] = []
  private quietWas: QuietMode | null = null
  private clockSecond = -1
  readonly breakCare = new BreakCare()
  readonly breakTeam = new BreakTeam()
  private readonly dayBuf = newDayReport()
  /** (L4·89) Lo ya visto y lo que tiene novedades (se recalcula cada segundo y al abrir un sitio). */
  private seen: NoveltySeen = { hatched: 0, skeletons: 0, notes: 0, research: 0, letters: 0 }
  readonly novelty: NoveltyFlags = newNoveltyFlags()
  private readonly noveltyBuf: NoveltyNow = { hatched: 0, skeletons: 0, notes: 0, research: 0, letters: 0, pages: 0, eggReady: false, claims: 0, researchReady: false, question: false }
  lowPower = false
  /** (L3·33) ×2 mientras dura la Guardia Dominical. */
  sundayMult = 1
  private sundayDay = ''
  /** (L3·25–32) Endgame del archipiélago (sobrevive a la Nueva Reserva salvo la semanal en curso). */
  endgame: EndgameState = newEndgame()
  /** (L3·25) Plan de la semana en curso y (L3·29) migración del día (se recalculan al cambiar). */
  weekly: WeeklyPlan = weeklyPlan(0)
  migration: Migration = migrationFor(0)
  private readonly weeklyFx: WeeklyEffect = { diet: null, eliteMult: 1, enemyHpMult: 1, enemyAtkMult: 1, lootMult: 1, ancestral: false, fog: false }
  private readonly treeFx: TreeBonus = { funds: 0, breed: 0, dna: 0, morph: 0, damage: 0, xp: 0 }
  private readonly researchCtx: ResearchCtx = {
    alphaRain: 0, abyssKills: 0, skeletons: 0, deepest: 0, riftRuns: 0, ancestralKills: 0, fullWeeks: 0, migrantKills: 0,
    morphs: 0, parkLevel: 1, patentsInvested: 0, bestSectorLevel: 0, weeklyClears: 0,
  }
  private readonly researchBuf: ResearchView = { id: 'alpha_rain', value: 0, target: 1, ready: false }
  /** Hito de Mar Arce ya avisado como listo (para avisar una sola vez). */
  private researchToasted = -1
  /** (L3·30) Segundos de la expedición en curso en el nivel actual (récord de tiempo del sector). */
  levelTime = 0
  /** (L4·29) Isla cuyo fenómeno nocturno está activo (null de día o en las demás islas). */
  nightBiome: OuterBiomeId | null = null
  /** (L4·71–77) Economía científica (sobrevive a la Nueva Reserva) y la suma de sus mejoras permanentes. */
  works: WorksState = newWorks()
  readonly boons: Boons = newBoons()
  /** (L4·73) Lo que cuentan las subvenciones, una vez por segundo. */
  private readonly grantNow: GrantProgress = newGrants().best
  private readonly grantBuf: GrantId[] = []
  /** (L4·78) Hitos ya avisados (−1 = recién cargada la partida). */
  private budgetSeen = -1
  /** (L4·76) Reto en curso, descifrado. */
  private reto: Reto | null = null
  /** (L4·74) Tiempo de la expedición que espera mientras dura una incursión. */
  private homeTime = 0
  private offerKey = ''
  private offers: readonly BarterOffer[] = []
  /** (L4·30) Se están cobrando resultados de la expedición (solo eso cuenta para la prima de la Travesía). */
  private onTrail = false
  /** Los dinosaurios también ganan: heridos y lo recogido en la salida, que aún se puede perder. */
  readonly risk = new FieldRisk(newFieldRisk())
  /** Lo que se cae al recibir un golpe, y s desde que algo embistió el vehículo. */
  readonly spill = new Spill(mulberry(0x5b111ed0))
  rammed = 99
  /** (L4·30) La etapa actual de la Travesía acaba de terminar: se cambia de isla al acabar de cobrar. */
  private legDone = false
  /** (L2·5) Fosa Abisal activa (Laguna avanzada de noche). */
  abyss = false
  /** (L2·7) Estación del parque (mes real). */
  season: (typeof SEASON_BY_MONTH)[number] = 'summer'
  private readonly emergencyStep: EmergencyStep
  private readonly emergencyPulse: CombatPulse = { stage: 1, waves: 1, fighting: true, elite: false, event: false, squadHp: 1, combat: true, boss: true, bossHp: 1, unleashed: false, destination: false, dread: 0 }
  /** Una emergencia llevó sola al Parque (o cambió el Safari por la vista clásica): al acabar se deja como estaba. */
  private emergencyParked = false
  private emergencySafari = false
  /** (F6·48) El descanso del Pomodoro llevó al Parque: al acabar se vuelve a la expedición. */
  private breakParked = false
  private secondTimer = 0
  private readonly powers: TeamPowers = { tracker: 1, vet: 1, photographer: 1, paleontologist: 1, findMult: 1, photoMult: 1, fossilMult: 1, calmMult: 1 }
  private readonly formationBuf: SpecialistId[] = []
  private readonly levelUps: SpecialistId[] = []
  private readonly newAchievements: AchievementId[] = []
  private readonly fundsBuf: number[] = [0]
  /** (L3·48) También alimenta las estadísticas de Steam (`src/platform/steamStats.ts`). */
  readonly stats: AchievementStats = {
    rescues: 0, speciesInPark: 0, hatched: 0, rareHatched: 0, parkLevel: 1, fundsEarned: 0, pomodoros: 0, canyonExpeditions: 0, incidents: 0, albumSeen: 0,
    photos: 0, threeStars: 0, sectors: 0, camps: 0, chronicle: false, rangerLevel: 1, specFull: false, synergyMax: false,
    dailyDone: 0, flows: 0, prestiges: 0, onboarded: false, lagoonRuns: 0, frontierBiomes: 0, morphsSeen: 0, stars: 0,
    skeletons: 0, riftRuns: 0, ancestralKills: 0, fullWeeks: 0, researchSteps: 0, deepest: 0, abyssKills: 0, migrantKills: 0, kills: 0,
    bestStreak: 0, focusSeconds: 0, services: 0, crystals: 0, regionals: 0, clades: 0, inclusions: 0,
    engineerMax: false, islands: 0, mineLevel: 0, skyLevel: 0, wonders: 0, epilogue: false, rushWins: 0, endlessMax: 0, inspectionsS: 0, districts: 0, petBond: 0, relics: 0, techs: 0,
  }
  private readonly hit: Rect = { x: 0, y: 0, width: 0, height: 0 }
  /** (Extra·5) Quién pide lo que hay bajo el cursor. */
  private wishAt: ParkWalker | null = null
  private wishSide: -1 | 0 | 1 = 0

  constructor(opts: GameWorldOptions = {}) {
    this.rng = opts.rng ?? Math.random
    this.team = new SpecialistSystem(newTeamState())
    callSquad(this.squad.names)
    this.expedition = new ExpeditionSystem(newExpeditionState(newSeed(this.rng)), this.rng)
    this.park = new ParkSystem(newParkState(), this.rng)
    this.park.genome = this.genome
    this.emergency = new ContainmentEmergencySystem(this.rng)
    this.emergencyStep = {
      stats: this.expedition.squad.stats, level: 1, biome: this.expedition.biome, stances: this.expedition.state.stances, leader: this.team.leader,
      autoUltimate: true, storm: false, blocked: false,
    }
    this.expedition.studied = (id) => this.album.state.entries[id].studies
    this.expedition.staged = (id) => this.album.state.entries[id].scenes
    this.expedition.undiscovered = (id) => !this.album.state.entries[id].seen
    this.expedition.wanted = () => this.nearestSpecies()
    // (L4·54) Aplomo: el equipo ya conoce a la familia de ese Jefe Apex.
    this.expedition.poise = (id) => Math.min(LAB.poiseCap, LAB.poise * this.park.traitCount('poise', null, vocalFamily(id)))
    this.incubator = new IncubatorSystem(newIncubatorState(), this.rng)
    this.incubator.quick = (id) => this.genome.has(id, 'quickhatch')
    this.incubator.sampled = (id, n) => {
      if (this.carrying) this.risk.sample(id, n)
    }
    this.squadBuffs.fit = this.risk.fit
    this.album = new AlbumSystem(newAlbumState())
    this.lab = new LabSystem(newLabState(), this.rng)
    this.monorail = new Monorail(this.rng)
    this.comments = new CommentFeed(this.rng)
    this.uniques = new UniqueSystem(newUniqueState(), this.rng)
    this.streak = new StreakSystem(newStreakState())
    this.contracts = new ContractSystem(newContractState())
    this.inspection = new InspectionSystem(newInspectionState(), this.rng)
    this.worldEvents = new WorldEventSystem(this.rng)
    this.weather = new WeatherSystem(this.rng)
    this.terrain = new TerrainSystem()
    this.trail = new LandmarkTrail()
    this.atlas = new AtlasSystem(newAtlasState(), this.rng)
    this.dayNight = new DayNightSystem(opts.hourNow ?? (() => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 }))
    this.particles = new ParticleSystem(this.rng)
    this.particles.groundY = GROUND_Y
    this.ambient = new AmbientParticles(this.rng, GAME_HEIGHT)
    this.shake = new CameraShake(this.rng)
    this.resize(this.width)
    this.refreshSquad()
    this.expedition.squad.hp = this.expedition.squad.stats.maxHp
  }

  // ---------------------------------------------------------------- modo y disposición

  setMode(mode: GameMode): void {
    if (mode === this.mode) return
    this.visit.end()
    this.releaseCommand('over')
    this.mode = mode
    if (mode === 'park') this.onboard('park')
    this.ambient.setKind(ambientFor(mode, this.expedition.biome))
    this.weather.sanitize(this.weatherOptions())
    this.applyWeatherFx()
    this.events.push({ type: 'modeChanged' })
  }

  toggleMode(): GameMode {
    this.setMode(this.mode === 'expedition' ? 'park' : 'expedition')
    return this.mode
  }

  resize(width: number): void {
    this.width = Math.max(320, Math.round(width))
    this.expedition.resize(this.width)
    this.park.resize(this.width)
    this.safari.resize(this.width)
    this.visit.safari.resize(this.width)
    this.ambient.resize(this.width)
  }

  /** (L5·22) Px que recorre un vuelo rasante hasta dar la vuelta, por detrás de todo el equipo. */
  get flybySpan(): number {
    const ex = this.expedition
    return ex.event.homeX - Math.max(40, this.specialistX(SPECIALIST_IDS.length - 1) - HERD_SCENE.swoop.past)
  }

  /** «El Acecho»: lo que ayuda a esconderse, y los latidos y el resuello que se oyen mientras dura (solo a la vista). */
  private stepStalk(dt: number): void {
    const ex = this.expedition
    const k = ex.stalk
    ex.onAttack = this.settings.onAttack
    ex.unattended = this.mode !== 'expedition' || this.hidden || isCalm(this.settings)
    if (!k.on && !ex.wild) return
    ex.concealment = this.weather.enabled && this.weather.kind === 'fog' ? STALK.cover.fog : this.fieldPhase === 'night' ? STALK.cover.night : 0
    ex.stalkSkill = Math.min(1, this.team.member('tracker').level / STALK.mastery)
    // De quien se deja ver de cerca no hay nada que temer: ni latidos ni resuello.
    if (!k.on || k.open || this.mode !== 'expedition' || this.hidden || k.phase === 'way') return
    if (k.phase !== 'rest' && (this.beatT -= dt) <= 0) {
      this.beatT = STALK.beat.calm + (STALK.beat.scared - STALK.beat.calm) * k.dread
      this.events.push({ type: 'stalk', what: 'beat' })
    }
    if ((k.phase === 'creep' || (k.phase === 'watch' && k.mood === 'feed')) && (this.breathT -= dt) <= 0) {
      this.breathT = STALK.breath[0] + (STALK.breath[1] - STALK.breath[0]) * ((k.t * 0.37) % 1)
      this.events.push({ type: 'stalk', what: 'breath' })
    }
  }

  /** s hasta el próximo latido y el próximo resoplido. */
  private beatT = 0
  private breathT = 1.5

  /** Seguir el rastro de un animal en el próximo safari (`any`: el que haya; null: dejarlo). */
  orderStalk(id: SpeciesId | 'any' | null): boolean {
    const ok = this.expedition.orderStalk(id)
    if (ok) this.events.push({ type: 'progressChanged' })
    return ok
  }

  /** Hay que elegir ahora, y hay alguien mirando a quien preguntárselo. */
  get choosing(): boolean {
    const k = this.expedition.stalk
    return k.phase === 'face' && k.arrived && k.choice === null && this.mode === 'expedition' && !this.hidden && !this.resting && !isCalm(this.settings)
  }

  /** Un animal va a cargar y es cosa de quien juega: huir o plantarle cara. false si ya está decidido. */
  chooseAttack(what: 'flee' | 'stand'): boolean {
    const ok = this.expedition.chooseAttack(what)
    if (ok) this.events.push({ type: 'click' })
    return ok
  }

  /** (L5·28) Los desvíos entre estaciones: el que se ofrece y lo que ya se ha hecho en esta vuelta. */
  readonly fork = new SideFork()
  private forkSeed = -1
  /** Lo que queda por cobrar y por fotografiar de la visita en curso, y s hasta el siguiente golpe de pico. */
  private forkDue = false
  private forkShots = 0
  private forkHit = 0
  /** s que se lleva esperando a que baje todo el mundo. */
  private deckWait = 0

  /** ¿Se conocen ya los desvíos? (tras las primeras expediciones, para no cargar el principio). */
  get forksKnown(): boolean {
    return totalCompleted(this.expedition.state) >= SIDE_FORK.runs
  }

  /** Hay un desvío por delante y alguien a quien preguntarle por cuál se tira. */
  get forking(): boolean {
    return this.fork.on && this.mode === 'expedition' && !this.hidden && !this.resting && !isCalm(this.settings)
  }

  /** Lo que hará el equipo si nadie elige (null = seguir de largo). */
  get forkAuto(): ForkPick | null {
    const s = this.expedition.state
    return forkPlan(s.forkPref, s.forkLast)
  }

  /** Lo que dejan las vistas del mirador. */
  get viewFunds(): number {
    return Math.round((SIDE_FORK.lookout.base + SIDE_FORK.lookout.funds * this.expedition.level) * (1 + this.uniques.bonus('funds')) * this.sundayMult)
  }

  setForkPref(v: ForkPref): void {
    this.expedition.state.forkPref = v
    this.events.push({ type: 'progressChanged' })
  }

  /** Se elige un camino; null = ninguno de los dos, se sigue hacia la estación. false si ya no hay nada que elegir. */
  takeFork(pick: ForkPick | null): boolean {
    const f = this.fork
    if (!f.on) return false
    f.close()
    return pick === null || this.sendFork(pick, f.region)
  }

  /** Manda al equipo a la veta o al mirador de una región (contada sin parar). */
  private sendFork(pick: ForkPick, region: number): boolean {
    const ex = this.expedition
    const at = ex.island.forks.find((q) => q.region === ringOf(region))
    if (!at || !ex.visit(pick, region * ISLAND.region + mod(at[pick], ISLAND.region) - ISLAND.fork.stand, region)) return false
    ex.state.forkLast = pick
    if (this.mode === 'expedition' && !this.hidden) this.floats.spawn(t('float.orderGo', { name: t(forkKey(pick)) }), this.specialistX(0), GROUND_Y - 92, '#fde68a', true)
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** Un tick de los desvíos: se ofrece el que haya por delante, decide el equipo si nadie dice nada y se cobra lo de cada uno. */
  private stepFork(dt: number): void {
    const ex = this.expedition
    const f = this.fork
    if (this.forkSeed !== ex.island.seed) {
      this.forkSeed = ex.island.seed
      f.reset()
    }
    const trip = ex.trip
    if (trip.on && (trip.kind === 'vein' || trip.kind === 'lookout')) {
      f.close()
      if (trip.there) this.workFork(trip.kind, dt)
      return
    }
    if (f.on) {
      // Si entretanto cambian de planes (otra orden, una incursión), ya no hay nada que elegir.
      if (!ex.canOrder || ex.ordered || trip.on || !ex.leg.on || this.mineVisit.on || this.skyVisit.on) f.close()
      else if (f.tick(dt)) this.takeFork(this.forkAuto)
      return
    }
    if (!this.forksKnown || this.voyage.on || this.mineVisit.on || this.skyVisit.on) return
    const n = ex.forkAhead
    if (n < 0 || n === f.asked || f.spent('vein', n) || f.spent('lookout', n)) return
    f.open(n)
    if (this.forking) this.events.push({ type: 'fork' })
  }

  /** En la veta se pica; desde el mirador se fotografía a la manada. Lo que deja cada sitio se cobra un poco antes de irse. */
  private workFork(kind: ForkPick, dt: number): void {
    const ex = this.expedition
    const trip = ex.trip
    const F = SIDE_FORK[kind]
    const show = this.mode === 'expedition' && !this.hidden
    // Nadie se va mientras quede alguien en la escalera.
    if (kind === 'lookout' && show && trip.stay < 0.5 && this.cast.raised && (this.deckWait += dt) < SIDE_FORK.lookout.wait) ex.hold(0.5)
    if (!this.forkDue) return
    const x = Math.round(ex.teamFrontX + ISLAND.fork.stand)
    if (kind === 'vein') {
      if (show && (this.forkHit -= dt) <= 0 && trip.stay < F.stay - 2) {
        this.forkHit = SIDE_FORK.vein.hit * (0.7 + ((Math.floor(this.time * 10) * 7) % 5) * 0.15)
        this.particles.puff(x + ((Math.floor(this.time * 10) * 13) % 60) - 30, GROUND_Y - 22, ['#f59e0b', '#fde68a', '#fffbeb'], 4, 6)
        this.events.push({ type: 'mine', what: 'pick' })
      }
    } else {
      const L = SIDE_FORK.lookout
      const next = L.shots[this.forkShots]
      if (next !== undefined && trip.stay <= next) {
        this.forkShots++
        const id = ex.island.herds[ringOf(trip.ref)]?.species ?? this.trackedSpecies()
        const who = this.cast.of('photographer')
        this.takePhoto(id, ex.viewPhoto(id, this.powers), 'eat', show ? Math.round(who.x) : x, L.stars, false, show, Math.round(who.rise))
      }
    }
    if (trip.stay > F.pay) return
    this.forkDue = false
    this.fork.spend(kind, trip.ref)
    if (kind === 'vein') {
      const id = this.trackedSpecies()
      this.gainSamples(id, SIDE_FORK.vein.dna)
      if (show) {
        this.floats.spawn(t('float.amberVein', { n: SIDE_FORK.vein.dna, name: SPECIES[id].name }), x, GROUND_Y - 84, '#fbbf24', true)
        this.particles.goldenAura(x, GROUND_Y - 26, 30, 14)
        this.particles.dnaSparkle(x, GROUND_Y - 34)
      }
      this.rollInclusion(LAB.inclusionChance.vein, x, show)
    } else {
      const funds = this.viewFunds
      this.earn(funds)
      if (show) {
        this.floats.spawn(t('float.lookout', { n: formatNumber(funds) }), x, GROUND_Y - 100, '#fde68a', true)
        this.particles.coins(x, GROUND_Y - 44, 6)
      }
      this.events.push({ type: 'coin' })
    }
    this.events.push({ type: 'progressChanged' })
  }

  /** (L5·28) Lo que queda de la veta de una región (contada sin parar): 0 intacta … 3 agotada. */
  veinStage(region: number): number {
    if (this.fork.spent('vein', region)) return 3
    const t = this.expedition.trip
    if (!t.on || !t.there || t.kind !== 'vein' || t.ref !== region || !this.forkDue) return 0
    const F = SIDE_FORK.vein
    return Math.max(0, Math.min(2, Math.floor(((F.stay - t.stay) / (F.stay - F.pay)) * 3)))
  }

  /** Mueve a cada especialista por la escena según lo que pasa. Fuera de la vista no se calcula: al volver, en su sitio. */
  private stepCrew(dt: number, scroll: number, shown: number): void {
    if (this.mode !== 'expedition' || this.hidden) {
      this.crewBiome = null
      this.expedition.boarding = this.expedition.strays = this.expedition.exposed = false
      this.expedition.vehicleRear = this.vehicleX - VEHICLE_GAP
      return
    }
    const ex = this.expedition
    const e = ex.event
    const s = this.crewScene
    const met = ex.hasEvent && e.kind === 'encounter' && !e.fever
    const exploring = ex.exploring
    s.ahead = ex.groundAhead
    const leg = ex.leg
    const visit = ex.trip
    // Tras un depredador: a pie por el rastro, agachados en el puesto y, si hay que salir corriendo, a recobrar el aliento.
    const k = ex.stalk
    s.hush = k.phase === 'trail' && !k.open
    s.still = k.watched
    s.rush = leg.rush
    // (L5·28) En la veta se trabaja como en un yacimiento; en el mirador, unos suben y otros esperan abajo.
    const vein = visit.there && visit.kind === 'vein'
    const lookout = visit.on && visit.kind === 'lookout'
    s.kind = ex.squad.regroup > 0 ? 'rest' : ex.squad.dome > 0 ? 'shelter' : leg.loaded || ex.aboard ? 'drive' : k.facing ? 'guard' : k.quiet ? 'stalk' : k.near || vein ? 'field' : k.phase === 'rest' ? 'rest' : k.on ? 'march' : exploring || visit.there ? 'explore'
      : visit.on || (leg.on && !ex.hasEvent) ? 'march' : !ex.hasEvent ? (s.kind === 'drive' ? 'march' : s.kind) : e.fever ? 'trail'
      : met && e.station === 'containment' ? 'guard' : ex.marching && !e.active && s.ahead > CREW_STAGE.fanOut ? 'march' : 'field'
    s.stroll = ex.herdV > CREW_STAGE.still
    // Un paraje por delante o a su altura: hay quien se acerca a mirarlo.
    const place = (s.kind === 'march' || visit.there) && this.landmarksShown ? this.trail.near(ex.teamFrontX * 0.6, this.width * CREW_STAGE.marchFar + 60) : null
    s.look = place ? place.x + place.w / 2 : -1
    s.lookHalf = place ? place.w * 0.3 : 0
    s.lookId = place ? place.serial : -1
    if (lookout) this.deckAt = visit.x + ISLAND.fork.stand
    s.deck = lookout || this.cast.raised ? this.deckAt - ex.distance : -1e4
    s.deckOpen = lookout && this.landmarksShown && visit.there && visit.stay > SIDE_FORK.lookout.down
    if (lookout && visit.there) {
      const h = ex.island.herds[ringOf(visit.ref)]
      s.look = h ? Math.max(1, nearest(h.x, ex.pos) - ex.distance) : this.width
    }
    s.scroll = scroll
    s.slack = scroll - shown
    // Cada vez que se cuela, el equipo cede unos pasos.
    s.front = ex.teamFrontX - (k.facing ? ATTACK.run.yield * k.fight.slips : 0)
    s.spacing = this.teamSpacing
    s.cub = 0
    // Entre un objetivo y el siguiente hay un tick sin ninguno: se queda lo que había.
    s.meet = !vein && (k.near || ex.friendly)
    s.seam = vein && s.kind === 'field'
    if (k.near && s.kind === 'field') {
      // La gente se reparte alrededor de donde el animal se arrima a curiosear.
      s.cx = ex.meetX
      s.half = this.spotHalf(e.species, false, false)
      s.big = false
      s.count = 1
      const p = s.spots[0]
      if (p) {
        p.done = false
        p.kind = 'animal'
        p.serial = ex.serial
        p.x = p.rest = s.cx
        p.half = s.half
      }
    } else if (vein && s.kind === 'field') {
      s.cx = visit.x + ISLAND.fork.stand - ex.distance
      s.half = SIDE_FORK.vein.half
      s.big = false
      s.count = 1
      const p = s.spots[0]
      if (p) {
        p.done = !this.forkDue
        p.kind = 'dig'
        p.serial = visit.ref + 0.25
        p.x = p.rest = s.cx
        p.half = s.half
      }
    } else if (exploring || visit.on || k.on || ex.fled > 0 || s.kind === 'march' || s.kind === 'drive') {
      s.count = 0
      s.big = false
    } else if (met) {
      s.cx = ex.stopX
      s.half = this.spotHalf(e.species, e.site, e.boss)
      s.big = e.boss
      s.count = Math.min(MAX_SPOTS, 1 + ex.waitingCount)
      for (let k = 0; k < s.count; k++) {
        const p = s.spots[k]
        if (!p) continue
        p.done = false
        p.kind = ex.digging ? 'dig' : ex.station === 'rescue' || ex.station === 'apex_milestone' ? 'patient' : 'animal'
        p.serial = ex.serial + k
        p.x = k === 0 ? e.x : ex.waitingX(k)
        p.rest = p.kind === 'dig' ? p.x : ex.restX(k) + s.ahead
        p.half = k === 0 ? s.half : this.spotHalf(ex.queue[ex.state.eventsDone + k] ?? e.species, e.site, false)
      }
      // (L5·23) Rescate doble: parte del equipo se queda con la cría.
      const cub = ex.pair.on && !ex.pair.freed ? s.spots[s.count] : undefined
      if (cub) {
        cub.done = false
        cub.kind = 'patient'
        // (Un número propio: los de la cola son enteros.)
        cub.serial = ex.serial + 0.5
        cub.x = ex.cubX
        cub.rest = ex.stopX + ex.pair.dx + s.ahead
        cub.half = cubHalf(e.species)
        s.cub = s.count++
      }
      for (const d of ex.dug) {
        const p = s.spots[s.count]
        if (!p || !d.active || d.leaving) continue
        p.done = true
        p.kind = 'dig'
        p.serial = d.serial
        p.x = p.rest = d.x
        p.half = this.spotHalf(d.species, true, d.boss)
        s.count++
      }
    }
    s.post = met && e.active && e.subdue < 0 && ex.squad.turret > 0 ? this.turretX : -1
    s.far = exploring ? Math.min(this.width - 40, ex.lairX(ex.explored) + DESTINATION.span[ex.island.lairKind(ex.explored)] * 0.9 - s.ahead) : k.on ? ex.teamFrontX + STALK.lead : s.kind === 'march' ? this.width * CREW_STAGE.marchFar : Math.min(this.width - 70, Math.max(ex.teamFrontX + (this.width - ex.teamFrontX) * 0.78, ex.waitingCount > 0 ? ex.waitingX(ex.waitingCount) + 110 : 0))
    // (L5·22) Ante una escena de manada nadie se mete por medio; y si pasan volando por encima, se agachan.
    const c = ex.scene
    s.swoop = -1e4
    s.clear = 1e9
    if (c.on && met) {
      if (c.kind !== 'flyby') {
        s.count = Math.min(s.count, 1)
        s.far = s.clear = Math.max(s.front - 20, s.cx - s.half - 8)
      } else if (e.active && c.acting && c.face(0) > 0) s.swoop = e.x + c.dx(0, this.flybySpan)
    }
    // De cerca, sí, pero sin cortarle el paso ni meterse entre él y los suyos.
    if (k.near) s.far = s.clear = Math.max(s.front + 20, s.cx - s.half * 0.4)
    s.truck = this.vehicleHome + CREW_STAGE.truck
    // Una manada en libertad: nadie pasa de la última mata, y quien va delante deja de adelantarse antes de llegar.
    s.wild = ex.wild && !vein && s.kind === 'field'
    if (ex.wild && (s.wild || (s.kind === 'march' && s.ahead < CREW_STAGE.wild.seek))) {
      const lim = Math.max(s.truck + CREW_STAGE.aisle + 60, ex.stopX - this.spotHalf(e.species, e.site, false) - FIELD_STATIONS.wild.near)
      s.far = Math.min(s.far, lim)
      if (s.wild) s.clear = Math.min(s.clear, lim)
      s.still = s.wild && e.active && ex.wary > 0
    }
    for (let i = 0; i < s.covers.length; i++) s.covers[i] = s.wild ? ex.coverX(i) : -1e4
    s.door = this.vehicleX + CREW_STAGE.truck
    s.away = leg.away || ex.aboard
    const pit = this.mineVisit
    if (pit.on) {
      // Suben a la jaula de la bocamina como si fuera un vehículo; abajo se mueven por su cuenta (`MineCrew`).
      s.kind = pit.phase === 'out' ? 'explore' : 'drive'
      s.door = this.mineMouth
      s.away = pit.phase !== 'board' && pit.phase !== 'out'
      s.look = -1
    }
    const up = this.skyVisit
    if (up.on) {
      // Lo mismo con el helicóptero del helipuerto; arriba se mueven por su cuenta (`SkyCrew`).
      s.kind = up.phase === 'out' ? 'explore' : 'drive'
      s.door = this.skyPad + SKY.heli.door
      s.away = up.phase !== 'board' && up.phase !== 'out'
      s.look = 1
    }
    s.width = this.width
    s.warn = met && e.active && (k.facing ? (k.phase === 'face' && (!k.arrived || k.t < ATTACK.menace)) || k.fight.phase === 'rush' : e.charge >= 0 && telegraphs(e))
    // Se les echa encima: a un lado, y en cuanto pasa el golpe, a cubrirse.
    const slip = k.phase === 'stand' && k.fight.phase === 'slip'
    s.dodge = slip && k.fight.sinceBlow < 0.3
    s.warn ||= slip
    s.hurt = this.risk.state.hurt
    s.won = (met && (e.subdue >= 0 || k.phase === 'calm')) || (vein && !this.forkDue)
    s.wet = isSea(ex.biome)
    if (this.crewBiome !== ex.biome) {
      this.crewBiome = ex.biome
      this.cast.place(s, this.formation())
    }
    this.cast.update(dt, s, this.formation())
    // El vehículo se adelanta hasta donde está la gente y espera a que suban todos (sin eternizarse).
    let sum = 0
    for (const m of this.cast.members) sum += m.x
    ex.pickup = Math.max(JOURNEY.drive.reach[0], Math.min(JOURNEY.drive.reach[1], sum / this.cast.members.length - s.truck))
    ex.lookBack = this.width * JOURNEY.drive.lookBack - s.truck
    // En la huida, el vehículo se queda donde quepa también lo que viene detrás.
    if (k.on) ex.lookBack = Math.min(this.width * STALK.flee.look, this.width - STALK.flee.gap - STOP_GAP[SPECIES[k.species].size] - STALK.flee.view + VEHICLE_GAP) - this.vehicleHome
    // Quien persigue al equipo nunca llega al vehículo ni al último que corre hacia él.
    ex.vehicleRear = this.vehicleX - VEHICLE_GAP
    ex.strays = ex.exposed = false
    const tail = this.specialistX(SPECIALIST_IDS.length - 1) - STALK.stray
    for (const m of this.cast.members) {
      // Por quien lleva el jugador no se espera, vaya donde vaya.
      const led = m.id === s.command?.who
      if (!m.aboard) ex.vehicleRear = Math.max(ex.vehicleRear, m.x + TEAM_LAYOUT.hitWidth / 2)
      if (m.aboard || (!led && m.x < tail)) ex.strays = true
      if (!led && m.x > ex.teamFrontX + TEAM_LAYOUT.hitWidth / 2) ex.exposed = true
    }
    this.boardWait = s.kind === 'drive' && leg.waiting && !this.cast.allAboard ? this.boardWait + dt : 0
    ex.boarding = this.boardWait > 0 && this.boardWait < JOURNEY.drive.board + CREW_STAGE.boardWait
  }

  /** (L5·28) Dónde está el mirador al que se ha subido (px del mundo). */
  private deckAt = 0
  /** s que lleva el vehículo esperando a la gente. */
  private boardWait = 0

  /** Medio ancho de un objetivo de la expedición: lo que ocupa la roca o el animal. */
  private spotHalf(species: SpeciesId, site: boolean, boss: boolean): number {
    if (site) return (boss ? FIELD_STATIONS.colossalBox.w : FIELD_STATIONS.digBox.w) / 2
    return STOP_GAP[SPECIES[species].size] * (boss ? 0.95 : 0.84)
  }

  /** Orden de la fila (líder primero). Lista reutilizada. */
  formation(): readonly SpecialistId[] {
    return this.team.formation(this.formationBuf)
  }

  /** x (centro) del especialista en la posición `slot` de la fila (0 = líder, delante). */
  specialistX(slot: number): number {
    return this.expedition.teamFrontX - Math.round(slot * this.teamSpacing)
  }

  /** Donde se planta la Torreta Bio-Sónica: delante del líder, a la vista. */
  get turretX(): number {
    return this.specialistX(0) + TURRET.ahead
  }

  /** (L4·20) Separación de la fila: se compacta para que quepan los 6, la mascota y el vehículo. */
  get teamSpacing(): number {
    const room = this.expedition.teamFrontX - VEHICLE_GAP - FIELD_PROPS.jeep.w - this.petRoom
    return Math.max(TEAM_LAYOUT.spacingMin, Math.min(TEAM_LAYOUT.spacing, room / (SPECIALIST_IDS.length - 1)))
  }

  private get petRoom(): number {
    return this.crew.pet === null ? 0 : PETS[this.crew.pet].room
  }

  /** (L4·15) Centro de la mascota: entre el último de la fila y el vehículo. */
  get petX(): number {
    return this.specialistX(SPECIALIST_IDS.length - 1) - TEAM_LAYOUT.hitWidth / 2 - Math.round(this.petRoom / 2) - 4
  }

  /**
   * (L4·20) Punto de referencia del vehículo cuando acompaña al equipo (la mascota camina delante de él). En una ventana
   * estrecha no hay sitio para que vaya detrás: se queda entero a la vista y la gente, por delante.
   */
  get vehicleHome(): number {
    const behind = this.specialistX(SPECIALIST_IDS.length - 1) - this.petRoom
    return this.expedition.teamFrontX < WAVE_VIEW.frontMin ? Math.max(behind, TEAM_LAYOUT.vehicleMin) : behind
  }

  /** Y dónde está ahora: en los tramos largos se adelanta, va y viene. */
  get vehicleX(): number {
    const { leg, spare } = this.expedition
    // Mientras suben o bajan está aparcado, clavado al suelo; en marcha, a la cámara.
    return this.vehicleHome + Math.round(leg.shift + (leg.on && leg.ride && !leg.rolling ? spare : 0))
  }

  /** ¿Cámara quieta? Mientras nadie lo toque, va con «reducir el movimiento». */
  get stillCamera(): boolean {
    return this.settings.stillCamera ?? this.still
  }

  /** Lo que tiene que caber en la pantalla mientras se avanza: el equipo, el vehículo si van en él y el animal al que acompañan. */
  private frameTeam(): Shot {
    const s = this.shot
    const ex = this.expedition
    const { leg, event } = ex
    // En una ventana pequeña no cabe el grupo entero con sitio por delante: entran y salen por los lados.
    const small = this.width < SMALL_SCENE
    let left = Infinity
    let right = -Infinity
    let sum = 0
    let n = 0
    for (const m of this.cast.members) if (!m.aboard) {
      left = Math.min(left, m.x)
      right = Math.max(right, m.x)
      sum += m.x
      n++
    }
    const nose = this.vehicleX - VEHICLE_GAP
    const long = FIELD_PROPS.jeep.w
    if (n === 0) {
      // Todos en el vehículo. En una ventana pequeña basta con que se vea media carrocería.
      const east = !leg.on || leg.dir > 0
      left = small ? nose - (east ? long * 0.5 : long * 0.3) : nose - long
      right = small ? nose - (east ? long * 0.7 : long * 0.5) : nose
      s.lead = nose
      s.first = nose - long
      // Huyendo, también quien los persigue, si no se ha quedado muy atrás.
      if (!small && ex.stalk.chased) left = Math.min(left, Math.max(left - STILL_CAMERA.room, event.x - halfOf(event.species)))
    } else {
      s.lead = right
      s.first = left
      const mid = sum / n
      const half = TEAM_LAYOUT.hitWidth / 2
      left = small ? mid - half : left - half
      right = small ? mid + half : right + half
      // El vehículo que viene a buscarlos, o del que bajan.
      if (!small && leg.on && leg.ride) {
        left = Math.min(left, nose - long)
        right = Math.max(right, nose)
      }
    }
    const herd = ex.stalk.on ? 0 : ex.herdAhead
    if (herd > 0) right = Math.max(right, event.x + (small ? 0 : halfOf(event.species)))
    s.left = left
    s.right = right
    s.ahead = herd > 0 ? herd : leg.on ? leg.left : ex.groundAhead
    // El vehículo que ya ha llegado no va a ninguna parte, aunque aún se estén bajando.
    s.going = ex.exploring || s.ahead > 0
    return s
  }

  /** La mascota viaja con ellos: sube cuando el vehículo pasa a buscarla y baja donde se para. */
  get petAboard(): boolean {
    const g = this.expedition.leg
    return g.on && g.ride && g.shift > this.petX - this.vehicleHome - CREW_STAGE.truck
  }

  /** Centro de un dinosaurio del evento de expedición (y hacia arriba desde el suelo). */
  eventCenterY(species: SpeciesId): number {
    const box = DINO_BOX[SPECIES[species].size]
    const diet = SPECIES[species].diet
    if (diet === 'flyer') return GROUND_Y - FLYER_ALTITUDE
    if (diet === 'swimmer') return GROUND_Y - SWIM_ALTITUDE
    return GROUND_Y - box.h / 2
  }

  /** (L4·5) Centro de la cría perdida (a la altura del vientre de su adulto). */
  calfCenterY(species: SpeciesId): number {
    const diet = SPECIES[species].diet
    if (diet === 'flyer' || diet === 'swimmer') return this.eventCenterY(species) + CALF.floatDrop
    return GROUND_Y - (DINO_BOX[SPECIES[species].size].h * GROWTH.hatchlingScale) / 2
  }

  walkerCenterY(w: ParkWalker): number {
    const { diet, size } = SPECIES[w.species]
    const h = DISTRICTS.bodyH[size]
    if (diet === 'swimmer') return ParkSystem.swimY(w, h)
    if (diet === 'flyer') {
      const y = ParkSystem.flyY(w, h)
      return w.perchY < 0 ? y : y + (w.perchY - h / 2 - y) * w.settle
    }
    return this.eventCenterY(w.species) + ParkSystem.sink(w)
  }

  /** (Extra·5) Bocadillos de lo que piden los animales, en px de la ventana. `side` ≠ 0: está fuera de la vista, por ahí. */
  readonly wishes: readonly { walker: ParkWalker | null; x: number; y: number; side: -1 | 0 | 1 }[] = Array.from({ length: CARE.maxWishes }, () => ({ walker: null, x: 0, y: 0, side: 0 as -1 | 0 | 1 }))

  private placeWishes(): void {
    let n = 0
    let left = 0
    let right = 0
    if (this.mode === 'park' && this.settings.parkView === 'classic') {
      for (const w of this.park.walkers) {
        const s = w.wish === 'none' ? undefined : this.wishes[n]
        if (!s) continue
        n++
        const { diet, size } = SPECIES[w.species]
        const x = this.parkX(w.x)
        const wild = diet === 'flyer' || diet === 'swimmer'
        const top = wild ? this.walkerCenterY(w) - DISTRICTS.bodyH[size] / 2 : GROUND_Y + 4 + ParkSystem.sink(w) - CARE.tall[size] * (w.baby ? 0.5 : 1)
        s.walker = w
        s.side = x < CARE.edge ? -1 : x > this.width - CARE.edge ? 1 : 0
        s.x = s.side === 0 ? x : s.side < 0 ? CARE.edge : this.width - CARE.edge
        s.y = s.side === 0 ? Math.max(x > this.width - CARE.navWidth ? CARE.navTop : CARE.minTop, top - CARE.above) : CARE.edgeY + CARE.hitH * (s.side < 0 ? left++ : right++)
      }
    }
    for (; n < this.wishes.length; n++) {
      const s = this.wishes[n]
      if (s) s.walker = null
    }
  }

  /** (F3·26) Efectos del clima actual (ninguno si el clima dinámico está apagado). */
  get weatherFx(): WeatherFx {
    return WEATHER_FX[this.weather.enabled ? this.weather.kind : 'clear']
  }

  /** (L4·25) Eclipse Breve: solo de día y a cielo abierto (ni bajo el agua, ni en la Sima, ni con niebla perpetua). */
  private get eclipseChance(): number {
    const b = this.expedition.biome
    if (this.mode === 'park' || isSea(b) || b === RIFT || this.fieldPhase === 'night' || this.weeklyFx.fog) return 0
    return WEATHER.eclipseChance
  }

  private weatherOptions(): readonly WeatherKind[] {
    if (this.mode === 'park') return BIOMES.fern_valley.weathers
    // (L3·25) Niebla Perpetua de la Expedición Semanal o de un reto.
    if (this.weeklyFx.fog) return FOG_ONLY
    return BIOMES[this.expedition.biome].weathers
  }

  // ---------------------------------------------------------------- simulación

  /** Pulso genérico de actividad (teclado/ratón). Nunca se sabe qué tecla. */
  activityPulse(count = 1): void {
    if (!this.settings.activityEnabled) return
    this.sinceActivity = 0
    const n = Math.max(1, Math.min(10, count))
    this.team.chargeAll(ENERGY.perPulse * n)
    this.expedition.squad.addEnergy(COMBAT.energyPerPulse * n)
  }

  // ---------------------------------------------------------------- combate

  /** Recalcula las estadísticas del escuadrón (equipo + bonos del Parque + Foco). 1 Hz y al cargar. */
  refreshSquad(): void {
    const sq = this.expedition.squad
    this.squadBuffs.focus = this.focusLeft > 0
    this.squadBuffs.hungry = this.resources.rations <= 0
    const pb = this.park.getParkCombatBonuses()
    this.uniques.applyCombat(pb)
    // (L3·9, L4·39) Esqueletos completos de combate.
    pb.atk += this.lab.skeletonBonus('atk') + this.treeFx.damage + this.boons.damage
    pb.hp += this.lab.skeletonBonus('hp') + this.boons.hp
    pb.def += this.lab.skeletonBonus('def')
    pb.crit += this.lab.skeletonBonus('crit')
    // (L4·55) Ramas del cladograma.
    const cl = this.cladogram.fx
    pb.atk += cl.atk
    pb.hp += cl.hp
    pb.def += cl.def
    pb.crit += cl.crit
    // (L4·13–15) Reliquias, mascota y Malla Inteligente.
    const c = this.crewFx
    pb.atk += c.atk
    pb.hp += c.hp
    pb.crit += c.crit
    pb.aps += c.aps
    pb.energy += c.energy + this.fx.energy
    this.squadBuffs.defMult = c.def + (synergyLevel(this.team.state, 'engineer', 'ranger') > 0 ? SYNERGY.meshDef : 0)
    this.squadBuffs.healMult = c.heal + this.fx.heal
    this.squadBuffs.formation = this.expedition.state.formation
    this.squadBuffs.momentum = this.expedition.state.momentum
    computeSquad(this.team.state, pb, this.squadBuffs, sq.stats)
    if (sq.hp > sq.stats.maxHp) sq.hp = sq.stats.maxHp
    this.expedition.leader = this.team.state.leader
    this.expedition.supplies = this.supplies
    // (L3·2) Pareja del líder para la Maniobra Coordinada: la de mayor sinergia.
    const lead = this.team.state.leader
    let partner: SpecialistId | null = null
    let best = -1
    for (const s of SYNERGIES) {
      if (s.a !== lead && s.b !== lead) continue
      const lv = synergyLevel(this.team.state, s.a, s.b)
      if (lv > best) {
        best = lv
        partner = s.a === lead ? s.b : s.a
      }
    }
    this.expedition.comboPartner = partner
    this.expedition.comboAlways = best >= TACTICS.comboSynergyLevel
    sq.autoUltimate = this.expedition.state.autoUltimate
  }

  /** Poder del Escuadrón y Poder Recomendado del nivel actual (o de otro bioma). */
  get squadPower(): number {
    return squadPower(this.expedition.squad.stats)
  }

  recommended(biome: PlayableBiomeId = this.expedition.biome): number {
    return recommendedPower(biome, this.expedition.state.level[biome])
  }

  setAutoUltimate(v: boolean): void {
    this.expedition.setAutoUltimate(v)
    this.events.push({ type: 'progressChanged' })
  }

  /** (L3·3) Formación del escuadrón (1 clic). */
  setFormation(f: Formation): void {
    this.expedition.setFormation(f)
    this.refreshSquad()
    this.events.push({ type: 'progressChanged' })
  }

  /** (L4·2) Modo de disparo de un especialista. */
  setStance(id: SpecialistId, stance: Stance): void {
    this.expedition.state.stances[id] = stance
    this.events.push({ type: 'click' })
    this.events.push({ type: 'progressChanged' })
  }

  /** (L3·5) Fabrica un Insumo de Campo con Madera, Piedra y Raciones. */
  craft(id: FieldSupplyId): CraftResult {
    const r = craftSupply(this.supplies, id, this.resources)
    if (r === 'ok') {
      if (this.resources.rations <= 0) this.refreshSquad()
      this.events.push({ type: 'coin' })
      this.events.push({ type: 'progressChanged' })
    }
    return r
  }

  /** (L5·27) Hora a la que se sale al campo: la del reloj o, con la guardia nocturna, siempre de noche. */
  get fieldPhase(): DayPhase {
    return this.expedition.state.nightWatch ? 'night' : this.dayNight.phase
  }

  /** Hora de lo que se está viendo: el campo tiene la suya; el Parque, la del reloj. */
  get scenePhase(): DayPhase {
    return this.mode === 'expedition' ? this.fieldPhase : this.dayNight.phase
  }

  /** (L5·27) Pone o quita la guardia nocturna. El paisaje cambia de hora con el mismo fundido que al anochecer. */
  setNightWatch(v: boolean): void {
    const s = this.expedition.state
    if (s.nightWatch === v) return
    s.nightWatch = v
    this.toasts.push(t(v ? 'toast.watchOn' : 'toast.watchOff'), t(v ? 'toast.watchOnText' : 'toast.watchOffText'), '#a5b4fc', 5)
    this.events.push({ type: 'progressChanged' })
  }

  setAutoAdvance(v: boolean): void {
    this.expedition.setAutoAdvance(v)
    this.events.push({ type: 'progressChanged' })
  }

  /** ¿La especie ya está desbloqueada para el Parque? (recinto, o bajas suficientes) */
  isUnlocked(id: SpeciesId): boolean {
    return this.park.enclosure(id) !== undefined || this.album.state.entries[id].defeats >= this.defeatsNeeded(id)
  }

  /** (Extra·3) Bajas que pide hoy la especie: menos cuando el Parque está empezando. */
  defeatsNeeded(id: SpeciesId): number {
    return unlockDefeats(id, this.park.speciesCount)
  }

  /** Especie de la isla en curso con más avance hacia el Parque (null si no falta ninguna empezada). */
  private nearestSpecies(): SpeciesId | null {
    let best: SpeciesId | null = null
    let most = 0
    for (const id of SPECIES_IDS) {
      if (this.park.enclosure(id) || !appearsIn(SPECIES[id], this.expedition.biome)) continue
      const k = this.album.state.entries[id].defeats / this.defeatsNeeded(id)
      if (k > most) {
        most = k
        best = id
      }
    }
    return best
  }

  /** De quién son los rastros del camino: la especie de la isla a la que menos le falta para llegar al Parque. */
  private trackedSpecies(): SpeciesId {
    let best = this.expedition.event.species
    let least = Infinity
    for (const id of SPECIES_IDS) {
      const seen = this.album.state.entries[id].defeats
      if (seen <= 0 || this.park.enclosure(id) || !appearsIn(SPECIES[id], this.expedition.biome)) continue
      const left = this.defeatsNeeded(id) - seen
      if (left >= least) continue
      least = left
      best = id
    }
    return best
  }

  /** (Extra·2) Sube o baja a mano entre los niveles ya conquistados de la isla actual. */
  stepLevel(delta: number): boolean {
    if (!this.expedition.setLevel(this.expedition.level + delta)) return false
    this.levelTime = 0
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** Aplica los rangos de Maestría de Campo de todas las especies al motor de combate. */
  private syncMastery(): void {
    for (const id of SPECIES_IDS) {
      const d = this.album.state.entries[id].defeats
      this.expedition.mastery[id] = this.park.enclosure(id) ? masteryBonus(masteryRank(d)) : 0
    }
  }

  /** Suma bajas y desbloquea la especie al cruzar su umbral. Devuelve true si se desbloqueó. */
  private addDefeats(id: SpeciesId, n: number, rare: boolean, x: number, show: boolean, toast: boolean): boolean {
    this.session.defeats += n
    this.daily('defeat', n)
    return this.addCredits(id, n, rare, x, show, toast)
  }

  /** Créditos hacia el Parque: por objetivos cumplidos o por rastros estudiados en el camino. */
  private addCredits(id: SpeciesId, n: number, rare: boolean, x: number, show: boolean, toast: boolean): boolean {
    const before = this.album.state.entries[id].defeats
    const total = this.album.defeat(id, n)
    const need = this.defeatsNeeded(id)
    if (this.park.enclosure(id)) {
      const r0 = masteryRank(before)
      const r1 = masteryRank(total)
      this.expedition.mastery[id] = masteryBonus(r1)
      if (r1 > r0 && toast) this.toasts.push(t('toast.mastery', { name: SPECIES[id].name }), t('toast.masteryText', { rank: r1, n: Math.round(masteryBonus(r1) * 100) }), '#fbbf24', 5)
      return false
    }
    if (total < need) return false
    this.onRescued(id, rare, x, show)
    if (toast) this.toasts.push(t('toast.unlocked'), t('toast.unlockedText', { name: SPECIES[id].name, n: need }), RARITY_COLOR[SPECIES[id].rarity], 6)
    return true
  }

  /** ¿Cuenta como enfoque real ahora? (actividad reciente o Pomodoro en foco) */
  get focused(): boolean {
    return this.sinceActivity <= ENERGY.activityWindow || this.pomodoro.isFocus
  }

  /** Multiplicador de fondos del parque: racha × Pomodoro × Ráfaga Documental × Patentes. */
  get fundsMult(): number {
    return this.sundayMult * (1 + this.streak.bonus) * this.pomodoro.rewardMult * this.team.fundsMult * this.patentMult * (1 + this.fx.funds) * (1 + this.lab.skeletonBonus('funds')) * this.sanctuaryMult
  }

  /** (L3·17, 19) Museo (+3 % por esqueleto expuesto) y Monorraíl (+10 % en Nv. 5+). */
  get sanctuaryMult(): number {
    // (L5·44) Los de la exposición de la semana, un cuarto más.
    return 1 + (this.lab.completeCount + EXHIBITION.bonus * featured(this.park.exhibit, this.isComplete)) * SANCTUARY.museumFundsPerSkeleton + (this.hasMonorail ? SANCTUARY.monorailFunds : 0) + (this.hasHeritage ? SUMMIT.heritageFunds : 0)
  }

  private readonly isComplete = (id: SkeletonId): boolean => this.lab.complete(id)

  /** (L4·64) Centro de Genómica Avanzada (Nv. 7) y Reserva Patrimonio Mundial (Nv. 8). */
  get hasGenomics(): boolean {
    return this.park.state.level >= SUMMIT.genomicsLevel
  }

  get hasHeritage(): boolean {
    return this.park.state.level >= SUMMIT.heritageLevel
  }

  get hasMonorail(): boolean {
    return this.park.state.level >= SANCTUARY.monorailLevel
  }

  /** (L3·19) El tren se ve (y se puede tocar) en el Parque con el horizonte a la vista. */
  get trainVisible(): boolean {
    const s = this.settings
    return this.mode === 'park' && !this.visit.on && this.hasMonorail && s.viewMode !== 'focus' && (s.parkView === 'safari' || s.sceneryMode === 'full')
  }

  /** (L3·17) Esqueletos completos como máscara de bits (orden de SKELETON_IDS). */
  get museumMask(): number {
    let m = 0
    for (let i = 0; i < SKELETON_IDS.length; i++) {
      const id = SKELETON_IDS[i]
      if (id && this.lab.complete(id)) m |= 1 << i
    }
    return m
  }

  /** (L3·17) El Museo abre con el primer esqueleto restaurado. */
  get museumOpen(): boolean {
    return this.lab.completeCount > 0
  }

  /** (L3·18) ¿Mal tiempo ahora (tormenta, lluvia o ceniza)? */
  get harshWeather(): boolean {
    return this.weather.enabled && isHarshWeather(this.weather.kind)
  }

  /** (11) Patentes Genéticas: +5 % de fondos cada una. */
  get patentMult(): number {
    return (1 + PRESTIGE.fundsPerPatent * this.prestige.patents) * (1 + this.treeFx.funds + this.cladogram.fx.funds + this.boons.funds)
  }

  get stars(): number {
    return this.reputation.stars
  }

  /** Fondos por minuto actuales (para la UI). */
  fundsPerMinute(): number {
    return this.park.baseFundsPerMinute() * this.fundsMult * (1 + REPUTATION.fundsPerStar * this.stars)
  }

  /** Avanza la simulación. `now` = reloj real (ms) para Pomodoro y racha. */
  /** Hora del último paso (ms): la fecha de lo que ocurre en él. */
  private clockNow = 0

  update(rawDt: number, now: number): void {
    this.clockNow = now
    const dt = Math.min(MAX_DT, Math.max(0, rawDt))
    this.time += dt
    this.localClock(now)
    if (this.settings.strip === 'mini' && !this.hidden) this.strollMini(dt)
    if (this.restStep(dt, now)) return
    this.played += dt
    this.sinceActivity += dt
    this.team.update(dt)
    if (this.focusLeft > 0) this.focusLeft = Math.max(0, this.focusLeft - dt)
    this.fillPowers()
    if (this.team.state.autoAbilities) this.autoAbilities()

    const wasWalking = this.expedition.walking
    const before = this.expedition.distance
    // En el mar la expedición espera; si se cambia de vista, la travesía termina.
    if (this.voyage.on && (this.mode !== 'expedition' || this.hidden)) this.voyage.skip()
    if (this.voyage.update(dt)) this.events.push({ type: 'landfall' })
    this.stepStalk(dt)
    this.readyCommand()
    this.handleExpedition(this.expedition.update(this.voyage.on ? 0 : dt, this.powers))
    if (this.expedition.hasEvent && this.expedition.event.kind === 'encounter' && this.expedition.event.active) this.eat(dt)
    const scrolled = this.expedition.distance - before
    if (scrolled !== 0) this.explore(Math.abs(scrolled) * JOURNEY.mapShare)
    // El reloj del nivel se para mientras dura una incursión.
    if (!this.expedition.raid) this.levelTime += dt
    const ex = this.expedition
    const gaze = this.view.px
    const calm = this.stillCamera
    this.view.still = this.mineVisit.view.still = this.skyVisit.view.still = this.park.camera.still = this.safari.still = this.visit.safari.still = calm
    if (this.mode !== 'expedition' || (ex.raid !== null && (!calm || this.view.away))) this.view.reset()
    else this.view.update(dt, ex.distance, ex.width, this.frameTeam())
    // Lo que se ha deslizado de verdad lo que se ve; un cambio de encuadre no es un deslizamiento.
    const slid = scrolled + this.view.px - gaze
    this.slid = Math.abs(slid) > this.width * 0.2 ? 0 : slid
    if (this.mode === 'expedition' && ex.raid === null) this.terrain.update(dt, ex.island, ex.distance, this.view.off, ex.width, ex.teamFrontX, this.weather.raining || (this.weather.enabled && this.weather.kind === 'storm'))
    if (ex.raid === null) this.meetLandmark(this.trail.update(ex.island, ex.distance, this.view.off, ex.width, ex.teamFrontX))
    if (this.mode === 'expedition' && scrolled !== 0) {
      this.particles.scroll(scrolled)
      this.floats.scroll(scrolled)
    }
    if (this.mode === 'expedition') {
      if (!wasWalking && this.expedition.walking) this.events.push({ type: 'track' })
      else if (wasWalking && !this.expedition.walking && this.expedition.event.active) this.events.push({ type: 'station', kind: this.expedition.event.station, stage: 'start' })
    }
    this.stepMine(dt)
    this.stepSky(dt)
    this.stepFork(dt)
    if (this.levelGoal !== null) this.stepLevels(dt)
    this.stepCrew(dt, ex.flow, scrolled)
    this.stepCommand(dt)

    const ps = this.parkStep
    ps.vetPower = this.powers.vet
    ps.rangerPower = this.team.power('ranger')
    ps.fundsMult = this.fundsMult
    ps.raining = this.weather.raining
    ps.stars = this.stars
    ps.night = this.dayNight.phase === 'night'
    ps.open = this.parkShown
    this.handlePark(this.park.update(dt, ps, this.fundsBuf))
    this.stepChoir(dt)
    const es = this.emergencyContext()
    // En una reunión (o con el Diorama Pacífico) no queda ninguna a medias: la cierran los drones.
    if (this.emergency.active && isCalm(this.settings)) this.handleEmergency(this.emergency.standDown())
    this.handleEmergency(this.emergency.update(dt, this.park, es))
    this.response.step(dt, this.emergency, this.park.worldWidth, this.formation(), this.parkShown)
    this.placeWishes()
    // (L4·65) Los inspectores solo cuentan el tiempo con la ventana a la vista.
    if (this.inspection.active && !this.hidden) {
      const met = this.inspection.met
      const rank = this.inspection.update(dt, this.park)
      if (this.inspection.met && !met) this.surpriseMet()
      this.endInspection(rank)
    }
    // (L3·19) Monorraíl: un Tour VIP cada 8–12 min.
    const tour = this.monorail.update(dt, this.width, this.trainVisible)
    if (tour === 'ready' && !this.hidden) {
      this.toasts.push(t('toast.tourReady'), t('toast.tourReadyText'), '#fde68a', 6)
      this.events.push({ type: 'tour' })
    }
    this.handleSafari(this.safari.update(dt, (this.sinceActivity <= ENERGY.activityWindow ? 1.5 : 1) * (1 + this.uniques.bonus('safari') + this.boons.safari + this.boons.speed)))
    if (this.visit.on && !this.hidden) this.stepVisit(dt)
    this.handleWorld(this.worldEvents.update(dt, !this.hidden && this.mode === 'expedition' && !this.mineVisit.below && !this.skyVisit.above, this.width))
    this.earn(this.fundsBuf[0] ?? 0)
    // (L2·39) Concentración de Campo: la incubación avanza un 20 % más rápido.
    this.incubator.speedMult = this.incubatorSpeed(this.focused)
    this.handleIncubator(this.incubator.update(this.flowActive ? dt * (1 + PRODUCTIVITY.flowHatch) : dt, this.focused, this.powers.paleontologist))

    // (L3·35) Antes de que cambie de estado: los últimos segundos del foco también cuentan.
    if (this.secondTimer + dt >= 1 || this.pomodoro.remaining(now) <= 0) this.logFocus(now)
    const pomo = this.pomodoro.update(now)
    if (pomo === 'completed') this.onPomodoroDone()
    else if (pomo !== null) this.onBreakOver(pomo === 'nextFocus')
    const well = this.risk.mend(dt)
    if (well) this.onHealed(well)
    this.updateFlow(dt)
    this.updateEyeBreak(dt)
    this.stepBreak(dt)

    if (!this.hidden) this.stepPhenomena(dt)

    this.secondTimer += dt
    if (this.secondTimer >= 1) {
      this.secondTimer -= 1
      this.everySecond(now)
    }

    if (this.weather.enabled !== this.settings.weatherEnabled) this.weather.enabled = this.settings.weatherEnabled
    // (L2·40) Diorama Pacífico: sin incidentes nuevos ni avisos.
    this.park.quiet = isCalm(this.settings) || this.emergency.active
    this.toasts.muted = isCalm(this.settings)
    this.park.touring = this.tours
    if (this.weather.update(dt, this.weatherOptions(), this.eclipseChance)) this.onWeatherChange()
    this.dayNight.update(dt)
    this.particles.update(dt)
    if (!this.lowPower) this.ambient.update(dt, this.mode === 'expedition' ? this.slid : 0)
    this.drip(dt)
    if (this.spill.busy) this.spill.step(dt, this.mode === 'expedition' ? scrolled : 0, isSea(this.expedition.biome))
    if (this.rammed < 99) this.rammed += dt
    this.floats.update(dt)
    this.toasts.update(dt)
    this.shake.update(dt)
  }

  /**
   * Sin nadie delante no pasa nada: ni expedición, ni Parque, ni encargos. El equipo descansa en la base y todo queda
   * como estaba, salvo los huevos: siguen al calor y su tiempo se cuenta al volver. Devuelve true mientras dura.
   */
  private restStep(dt: number, now: number): boolean {
    this.presence.limit = this.settings.restMinutes * 60
    const gap = this.presence.step(dt, now)
    const away = this.presence.away
    if (away !== this.resting) {
      this.resting = away
      if (away) this.toBase()
      else this.fromBase(now)
    }
    if (!away) {
      if (this.homecoming.left > 0) this.homecoming.left -= dt
      this.camp.bye(dt, this.width)
      return false
    }
    this.camp.rest(dt, this.width, this.firePet !== null, this.pickGuest)
    this.pomodoro.hold(gap)
    // Lo único que sigue: la hora del día sobre la base y los avisos que ya estaban en pantalla.
    this.dayNight.update(dt)
    this.toasts.update(dt)
    this.shake.update(dt)
    return true
  }

  /** ¿Se ve el campamento? También un momento después de volver: se levantan, quien lidera dice unas palabras y se va quien estaba de visita. */
  get campShown(): boolean {
    return this.resting || this.camp.leaving > 0 || this.homecoming.left > 0
  }

  /** (L5·6) El Favorito del Parque, si puede venir andando o volando, o un dinosaurio pequeño de la isla. */
  private readonly pickGuest = (): Guest | null => {
    const fav = this.park.state.favorite
    let id: SpeciesId | undefined
    if (fav !== null && SPECIES[fav].diet !== 'swimmer' && this.park.state.enclosures[fav]) id = fav
    else {
      const small = SPECIES_IDS.filter((k) => SPECIES[k].size === 'small' && SPECIES[k].diet !== 'swimmer' && SPECIES[k].diet !== 'flyer')
      const local = small.filter((k) => livesIn(SPECIES[k], this.expedition.biome))
      const list = local.length > 0 ? local : small.filter((k) => livesIn(SPECIES[k], 'fern_valley'))
      const known = list.filter((k) => this.album.state.entries[k].seen)
      const from = known.length > 0 ? known : list
      id = from[Math.floor(this.session.seconds + this.session.defeats) % Math.max(1, from.length)]
    }
    if (id === undefined) return null
    const { size } = SPECIES[id]
    return { species: id, big: size === 'large' || size === 'huge', half: DINO_BOX[size].w * 0.9 }
  }

  /** (L5·6) La visita se cuenta al volver: una foto de 3 estrellas para el Álbum o algo de ADN. */
  private campStory(): CampAnecdote | null {
    const g = this.camp.guest
    if (!g) return null
    const s = this.camp.leave((this.session.seconds % 97) / 97, this.album.state.entries[g.species].stars >= 3)
    if (!s) return null
    if (s.photo) {
      this.album.photo(s.species, CAMP_VISIT.photo, 'idle', 3)
      this.earn(CAMP_VISIT.photo)
    } else {
      this.album.see(s.species)
      this.incubator.addDna(s.species, s.dna)
    }
    return s
  }

  private toBase(): void {
    this.releaseCommand('over')
    this.homecoming.left = 0
    this.sinceActivity = Infinity
    this.updateFlow(0)
  }

  /** Alguien ha vuelto: el equipo sale descansado hacia donde lo dejó. */
  private fromBase(now: number): void {
    // Una incursión no regala la curación.
    if (!this.expedition.raid) this.expedition.squad.hp = this.expedition.squad.stats.maxHp
    const away = comeBack(this.session, now)
    this.sayHello(away)
    this.endAbsence(away)
  }

  /** (L5·62) Antes de salir hacia la isla, quien lidera da la bienvenida. */
  private sayHello(away: number): void {
    if (away < HOMECOMING.min || !this.settings.banter || this.hidden || this.settings.viewMode === 'focus') return
    const h = this.homecoming
    h.left = HOMECOMING.seconds
    h.who = this.team.leader
    h.line = away >= RETURN.awaySeconds ? HOMECOMING.lines + 1 : 1 + (Math.floor(this.session.seconds) % HOMECOMING.lines)
  }

  /** Fin de una pausa pedida a mano (bandeja): es una ausencia más, y el Pomodoro también la espera. */
  endPause(now: number): void {
    this.presence.resume()
    if (this.resting) return
    const away = comeBack(this.session, now)
    this.pomodoro.hold(away * 1000)
    this.endAbsence(away)
  }

  /** Pone al día los huevos tras `away` s de ausencia y, si fue larga, cierra la jornada y prepara su resumen. */
  private endAbsence(away: number): void {
    const day = this.session
    const long = away >= RETURN.awaySeconds
    if (long) this.session = newWorkday(day.last, day.gone)
    const born = this.eggsAway(away)
    const visit = this.campStory() ?? undefined
    if (long || visit) {
      if (!visit && day.seconds < RETURN.minPlayed && born.length === 0) return
      let low = 0
      for (const k of SUPPLY_IDS) if (this.park.state.supplies[k] < this.park.supplyCap * SUPPLIES.restockBelow) low++
      this.returnReport = { day, away: Math.floor(away), born, eggs: this.incubator.state.queue.length, low, visit, brief: !long }
    } else if (born.length > 1) this.toasts.push(t('toast.bornAway'), t('toast.bornAwayText', { n: born.length }), '#fbbf24', 6)
    else if (born[0]) this.toasts.push(t('toast.bornAway'), SPECIES[born[0]].name, '#fbbf24', 6)
    else if (away >= PRESENCE.welcomeSeconds) this.toasts.push(t('toast.backToWork'), t('toast.backToWorkText'), '#86efac', 5)
  }

  /** Lo único que avanza sin nadie: la incubadora (a ritmo de reposo) y los nidos. Devuelve las crías nacidas. */
  private eggsAway(seconds: number): readonly SpeciesId[] {
    this.fillPowers()
    this.incubator.speedMult = this.incubatorSpeed(false)
    const born: SpeciesId[] = []
    for (const o of this.handleIncubator(this.incubator.rest(seconds, this.powers.paleontologist), true)) born.push(o)
    for (const id of this.park.nestsAway(seconds)) {
      this.nestHatched(id)
      born.push(id)
    }
    if (born.length > 0) this.events.push({ type: 'hatch', rare: false })
    return born
  }

  /** Reloj real (ms) sin contar las ausencias: con él corren los contratos y el barco. */
  workClock(now: number): number {
    return (this.resting ? this.session.last : now) - this.session.gone
  }

  /** Paso con la ventana oculta (1 Hz): se trocea en pasos de MAX_DT sin efectos visuales. */
  hiddenTick(seconds: number, now: number): void {
    this.clockNow = now
    this.hidden = true
    this.expedition.windows = false
    let left = seconds
    while (left > 0) {
      const step = Math.min(MAX_DT, left)
      this.update(step, now)
      left -= step
    }
    this.hidden = false
    this.expedition.windows = true
  }

  private fillPowers(): void {
    const p = this.powers
    p.tracker = this.team.power('tracker')
    p.vet = this.team.power('vet')
    p.photographer = this.team.power('photographer')
    p.paleontologist = this.team.power('paleontologist')
    p.findMult = this.team.findMult
    p.photoMult = this.team.fundsMult * (this.phenomena.has('flock') ? 1 + PHENOMENA.photo : 1)
    p.fossilMult = this.worldEvents.fossilMult * (1 + this.fossilBonus)
    p.calmMult = 1 + PRESTIGE.calmPerPatent * this.prestige.patents
  }

  private everySecond(now: number): void {
    this.expedition.squad.perf.second()
    this.session.seconds++
    this.session.dna += this.incubator.takeGained()
    this.session.last = now
    // (Extra·4) «Mejorar solo»: compra de vez en cuando y deja la mitad de los fondos para lo demás.
    if (this.team.state.autoGear && --this.autoGearIn <= 0) {
      this.autoGearIn = CALIBRATION.autoEvery
      this.upgradeAllGear(this.funds * CALIBRATION.autoReserve)
    }
    this.crewSecond()
    // (L2·46) Tiers visuales desbloqueados: el mejor equipo alcanzado por cada especialista.
    for (const id of SPECIALIST_IDS) {
      const g = this.team.member(id).gear
      const c = this.wardrobe[id]
      c.best = Math.max(c.best, g.gear, g.outfit, g.gadget)
    }
    // (L2·7) Estación del parque según el mes real.
    this.season = SEASON_BY_MONTH[new Date(now).getMonth()] ?? 'summer'
    // (L2·5) Fosa Abisal: la Laguna avanzada de noche.
    const abyss = this.expedition.biome === 'coral_lagoon' && this.fieldPhase === 'night' && this.expedition.state.completed.coral_lagoon >= ABYSS.minRuns
    if (abyss !== this.abyss) {
      this.abyss = abyss
      if (abyss && this.mode === 'expedition') this.toasts.push(t('toast.abyss'), t('toast.abyssText'), '#22d3ee', 6)
    }
    // (L4·29) Fenómeno nocturno de las islas nuevas.
    const b = this.expedition.biome
    const night = this.fieldPhase === 'night' && isOuterBiome(b) ? b : null
    if (night !== this.nightBiome) {
      this.nightBiome = night
      if (night && this.mode === 'expedition') this.toasts.push(t(`night.${night}.name`), t(`night.${night}.fx`), '#a5b4fc', 6)
    }
    if (this.routine.ensureDay(dateKey(new Date(now)))) this.events.push({ type: 'progressChanged' })
    this.refreshNovelty()
    this.panelSecond()
    this.atlasSecond()
    this.endgameSecond(now)
    this.worksSecond(now)
    this.vehicleSecond()
    this.labSecond()
    this.cladeSecond(true)
    this.banterSecond()
    // Recalcula efectos (sinergias por nivel) y el escuadrón.
    this.applyWeatherFx()
    this.sanctuarySecond()
    this.safari.setRoster(this.park.species(this.rosterBuf), this.park.state.museumStop && this.museumOpen)
    // (21) Vocalizaciones del Parque: un dinosaurio que ruge o se exhibe puede llamar (si no hay un coro en marcha).
    if (!this.choir.singing && !this.hidden && this.mode === 'park' && !this.visit.on && this.rng() < ETHOLOGY.vocalChance) {
      for (const wk of this.park.walkers) {
        if (wk.out || wk.tucked > 0 || (wk.pose !== 'roar' && wk.act !== 'display' && wk.act !== 'stretch')) continue
        this.events.push({ type: 'vocal', family: vocalFamily(wk.species) })
        break
      }
    }
    const today = dateKey(new Date(now))
    this.streakSecond(today)
    if (this.bulletin.check(new Date(now), this.focusLog.days, this.dayLog.days)) {
      this.toasts.push(t('toast.bulletin'), t('toast.bulletinText'), '#fbbf24', 6)
      this.events.push({ type: 'bulletin' })
    }
    this.feastSecond(localDay(now))
    this.nextSecond()
    this.logSecond(today)
    this.squadSecond(today, true)
    this.honourSecond(true)
    // (Extra·5) La primera encrucijada de cada sesión se explica.
    if (!this.forkHinted && this.mode === 'expedition' && this.forkOpen && this.expedition.sign.x < this.width - CROSSROADS.offscreen) {
      this.forkHinted = true
      this.toasts.push(t('toast.fork'), t('toast.forkText'), '#fbbf24', 6)
    }
    if (this.sinceActivity <= ENERGY.activityWindow || this.pomodoro.isFocus) {
      if (this.streak.tick(today, 1)) this.onStreakDay()
    }
    const s = this.stats
    s.rescues = this.expedition.state.rescues
    s.speciesInPark = this.park.speciesCount
    s.hatched = this.incubator.state.hatched
    s.rareHatched = this.incubator.state.rareHatched
    s.parkLevel = this.park.state.level
    s.fundsEarned = this.totalFunds
    s.pomodoros = this.pomodoro.completed
    s.canyonExpeditions = this.expedition.state.completed.amber_canyon
    s.incidents = this.park.state.incidentsResolved
    s.albumSeen = this.album.seenCount
    s.photos = this.album.state.totalPhotos
    s.threeStars = this.album.threeStarCount
    s.sectors = this.atlas.totalSectors()
    s.camps = this.totalCamps()
    s.chronicle = this.chronicleComplete
    s.rangerLevel = this.team.member('ranger').level
    s.specFull = this.anySpecFull()
    s.synergyMax = this.anySynergyMax()
    s.dailyDone = this.routine.state.tasksDone
    s.flows = this.routine.state.flows
    s.prestiges = this.prestige.count
    s.onboarded = !this.routine.onboarding
    const done = this.expedition.state.completed
    s.lagoonRuns = done.coral_lagoon
    s.frontierBiomes = (done.tar_marsh > 0 ? 1 : 0) + (done.frost_plateau > 0 ? 1 : 0) + (done.ash_peaks > 0 ? 1 : 0)
    let morphs = 0
    for (const id of SPECIES_IDS) if (this.album.state.entries[id].morphs > 0) morphs++
    s.morphsSeen = morphs
    s.crystals = this.album.crystalCount
    s.regionals = this.album.regionalCount
    s.clades = this.cladogram.atLeast(2)
    s.inclusions = this.lab.inclusionCount
    s.stars = this.stars
    // (L3·48) El archivo histórico cuenta toda la cuenta, no solo la reserva actual.
    const eg = this.endgame
    s.skeletons = eg.archive.skeletons
    s.riftRuns = done.geothermal_rift
    s.ancestralKills = eg.archive.ancestralKills
    s.fullWeeks = eg.weekly.fullWeeks
    s.researchSteps = eg.research.step
    s.deepest = eg.archive.deepest
    s.abyssKills = eg.counters.abyssKills
    s.migrantKills = eg.counters.migrantKills
    s.kills = eg.archive.kills
    s.bestStreak = eg.archive.bestStreak
    s.focusSeconds = eg.archive.focusSeconds
    s.services = (this.museumOpen ? 1 : 0) + (this.park.state.cafe > 0 ? 1 : 0) + (this.park.state.shop > 0 ? 1 : 0)
    // (L4·92) Mundo, desafíos y Parque al completo.
    const eng = this.team.member('engineer')
    s.engineerMax = eng.spec.every((b) => b !== 0) && GEAR_SLOTS.every((k) => eng.gear[k] >= SPECIALIST.maxGearTier)
    s.islands = 0
    s.mineLevel = 0
    s.skyLevel = 0
    for (const b of BIOME_IDS) {
      if (this.atlas.sectors(b) > 0) s.islands++
      s.mineLevel = Math.max(s.mineLevel, this.mine.islands[b]?.deep ?? 0)
      s.skyLevel = Math.max(s.skyLevel, this.sky.islands[b]?.high ?? 0)
    }
    s.wonders = this.atlas.wonders()
    s.epilogue = this.atlas.state.epilogue
    s.rushWins = this.works.raids.wins
    s.endlessMax = this.works.raids.depth
    s.inspectionsS = this.inspection.state.wins[INSPECT_RANKS.length - 1] ?? 0
    s.districts = this.park.districtCount
    s.petBond = 0
    for (const id of PET_IDS) s.petBond = Math.max(s.petBond, bondLevel(this.park.enclosure(id)?.trust ?? 0))
    s.relics = this.crew.relics.length
    s.techs = this.works.tech.length
    for (const id of this.achievements.check(s, this.newAchievements)) {
      this.toasts.push(t('toast.achievement'), achievementName(id), '#f59e0b', 5)
      this.events.push({ type: 'achievement', id })
    }
    // (7) Reputación y subvenciones (una por estrella alcanzada en esta reserva).
    const before = this.reputation.stars
    computeReputation(this.park, this.album.state, this.reputation, this.boons.reputation)
    const ps = this.park.state
    while (ps.grantsClaimed < this.reputation.stars) {
      ps.grantsClaimed++
      const grant = REPUTATION.grantPerStar * ps.grantsClaimed
      this.earn(grant)
      this.toasts.push(t('toast.star', { n: ps.grantsClaimed }), t('toast.grant', { n: formatNumber(grant) }), '#fde047', 6)
      this.events.push({ type: 'progressChanged' })
    }
    if (before < REPUTATION.lagoonStars && this.reputation.stars >= REPUTATION.lagoonStars && !isBiomeUnlocked(this.expedition.state, 'coral_lagoon')) {
      this.expedition.state.opened.push('coral_lagoon')
      this.toasts.push(t('toast.biomeUnlocked'), BIOMES.coral_lagoon.name, '#22d3ee', 6)
    }
    // (9) Contratos (anti-retroceso del reloj dentro del sistema).
    if (this.contracts.tick(this.workClock(now), 1 + 0.5 * (this.park.state.level - 1))) {
      if (before > 0 || this.contracts.state.completed > 0) this.toasts.push(t('toast.contracts'), t('toast.contractsText'), '#93c5fd', 5)
      this.events.push({ type: 'progressChanged' })
    }
    // (6) Reabastecimiento automático.
    if (ps.autoRestock) for (const k of SUPPLY_IDS) if (ps.supplies[k] < this.park.supplyCap * SUPPLIES.restockBelow) this.restock(k)
  }

  // ---------------------------------------------------------------- Fase 1: acciones nuevas

  /** (3) Compra el cebo de la expedición en curso. */
  setBait(b: BaitId): BuyResult {
    if (this.expedition.raid) return 'locked'
    if (this.expedition.state.bait !== null) return 'max'
    if (!this.spend(BAIT.costPerLevel * this.expedition.level)) return 'funds'
    this.expedition.setBait(b)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  baitCost(): number {
    return BAIT.costPerLevel * this.expedition.level
  }

  /** (6) Compra un lote de suministro. */
  restock(k: SupplyId): BuyResult {
    const cost = ParkSystem.restockCost()
    if (this.funds < cost) return 'funds'
    const paid = this.park.restock(k)
    if (paid === 0) return 'max'
    this.funds -= paid
    return 'ok'
  }

  setAutoRestock(on: boolean): void {
    this.park.state.autoRestock = on
  }

  /** (9) Cobra un contrato. */
  claimContract(i: number): boolean {
    const c = this.contracts.claim(i)
    if (!c) return false
    this.earn(c.funds)
    // (L3·23) Migración Ámbar: +15 % de fósiles en los contratos de otoño.
    if (this.festival === 'migration' && c.fossils > 0) this.contracts.state.fossils += Math.max(1, Math.round(c.fossils * SANCTUARY.festivalMigration))
    this.toasts.push(t('toast.contractDone'), t('toast.contractReward', { n: formatNumber(c.funds), f: c.fossils, m: c.medals }), '#93c5fd', 5)
    this.events.push({ type: 'coin' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** Canje: Fósiles → Huevo de Ámbar de una especie ya vista. */
  exchangeFossils(): boolean {
    let n = 0
    for (const d of ALL_SPECIES) if (this.album.state.entries[d.id].seen) n++
    if (n === 0 || !this.contracts.spendFossils(FOSSILS_PER_EGG)) return false
    let k = Math.floor(this.rng() * n)
    for (const d of ALL_SPECIES) {
      if (!this.album.state.entries[d.id].seen) continue
      if (k-- === 0) {
        const kept = this.incubator.addAmberEgg(d.id)
        this.toasts.push(t('toast.amberEgg'), kept ? d.name : t('toast.amberEggToDna'), '#f59e0b')
        break
      }
    }
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** (11) ¿Se puede fundar una Nueva Reserva? (5 estrellas o Crónica principal completa) */
  get canPrestige(): boolean {
    return this.stars >= PRESTIGE.stars || this.chronicleComplete
  }

  /** La Crónica principal (Fase 4) la marca su sistema; hasta entonces, falso. */
  chronicleComplete = false

  patentsOnPrestige(): number {
    return patentsFor(this.park.speciesCount)
  }

  /** (11) Nueva Reserva: conserva álbum, logros, ajustes, racha, contratos y patentes. */
  newReserve(): boolean {
    if (!this.canPrestige) return false
    this.leaveRaid()
    this.mineVisit.stop()
    this.skyVisit.stop()
    if (this.works.reto.active !== null) this.stopReto()
    const gained = this.patentsOnPrestige()
    this.prestige.count++
    this.prestige.patents += gained
    this.funds = 0
    this.team.state = newTeamState()
    // El mundo es el mismo: se vuelve a desembarcar en él.
    const { destPref, seed, nightWatch, forkPref } = this.expedition.state
    this.expedition.state = newExpeditionState(seed)
    this.expedition.state.destPref = destPref
    this.expedition.state.nightWatch = nightWatch
    this.expedition.state.forkPref = forkPref
    this.expedition.hasEvent = false
    this.expedition.reload()
    this.view.reset()
    this.park.state = newParkState()
    this.park.incident = null
    this.park.markRosterDirty()
    this.incubator.state = newIncubatorState()
    this.atlas.resetForPrestige()
    this.next.state.list.length = 0
    // (L3·27/28) La Sima sigue abierta y el Árbol de Patentes se puede reasignar gratis.
    this.expedition.state.riftOpen = true
    this.expedition.state.permianOpen = true
    this.endgame.tree.freeRespec = true
    this.endgame.weekly.active = false
    endTraverse(this.endgame.traverse)
    // (L4·14–17) Reliquias, mascota y dron se conservan; el vehículo se vuelve a equipar.
    this.crew.vehicle = 0
    this.applyWeatherFx()
    computeReputation(this.park, this.album.state, this.reputation, this.boons.reputation)
    this.toasts.push(t('toast.newReserve', { n: this.prestige.count }), t('toast.patents', { n: gained }), '#c084fc', 7)
    this.events.push({ type: 'complete' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** Depuración: lanza un evento del mundo ya. */
  forceWorldEvent(kind: WorldEventKind): void {
    this.worldEvents.force(kind, this.width)
  }

  /** (L5·5) ¿Se ve el cielo abierto, y es una costa con marea? */
  phenomenaNow(): PhenomenaScene {
    const s = this.phenomenaScene
    const field = this.mode === 'expedition'
    const surface = field && !this.mineVisit.below && !this.skyVisit.above && !this.voyage.on && this.expedition.raid === null
    s.sky = surface ? !isSea(this.expedition.biome) : !field && !this.visit.on && this.settings.parkView !== 'safari'
    s.coast = surface && (isSea(this.expedition.biome) || this.expedition.biome === 'tar_marsh')
    s.phase = this.scenePhase
    s.wet = this.weather.enabled && (this.weather.kind === 'rain' || this.weather.kind === 'storm')
    s.distance = this.expedition.distance
    s.width = this.width
    return s
  }

  /** (L5·7) Lo que haya pasado por primera vez entra en la Bitácora con la fecha de hoy. */
  private logSecond(day: string): void {
    const f = this.logFacts
    const log = this.reserveLog
    const album = this.album.state.entries
    const crystal = 1 << SPECIAL_MORPHS.indexOf('amber_crystal')
    if (!log.has('rescue')) f.rescue = SPECIES_IDS.find((id) => album[id].rescued > 0) ?? null
    if (!log.has('hatch')) f.hatch = SPECIES_IDS.find((id) => album[id].hatched > 0) ?? null
    if (!log.has('crystal')) f.crystal = SPECIES_IDS.find((id) => (album[id].morphs & crystal) !== 0) ?? null
    if (!log.has('contained')) f.contained = this.emergency.state.contained > 0 ? this.emergency.foe.species : null
    if (!log.has('wonder')) f.wonder = BIOME_IDS.find((b) => this.atlas.state.wonders[b]) ?? null
    f.apex.length = 0
    let deep = 0
    let high = 0
    for (const b of BIOME_IDS) {
      if (this.expedition.campaign.level[b] > 1) f.apex.push(b)
      deep = Math.max(deep, this.mine.islands[b]?.deep ?? 0)
      high = Math.max(high, this.sky.islands[b]?.high ?? 0)
    }
    f.inspectS = (this.inspection.state.wins[INSPECT_RANKS.length - 1] ?? 0) > 0
    f.clades = this.cladogram.atLeast(2) === CLADE_IDS.length
    f.mineDeep = deep >= MINE.galleries
    f.skyTop = high >= SKY.levels
    f.allWonders = this.atlas.wonders() === PLAYABLE_BIOMES.length
    f.epilogue = this.atlas.state.epilogue
    f.reserves = this.prestige.count
    if (log.check(f, day)) this.events.push({ type: 'progressChanged' })
  }

  /** (L5·61, 67, 70) Páginas de diario, insignias y cartas que tocan. Una partida de antes las recibe sin aviso (`tell` falso). */
  private squadSecond(day: string, tell: boolean): void {
    const s = this.squad
    const f = this.serviceFacts
    let rescues = 0
    let hatched = 0
    for (const id of SPECIES_IDS) {
      const e = this.album.state.entries[id]
      rescues += e.rescued
      hatched += e.hatched
    }
    let metres = 0
    for (const b of BIOME_IDS) metres += this.atlas.state.explored[b]
    let cal = 0
    for (const id of SPECIALIST_IDS) for (const k of GEAR_SLOTS) cal += this.team.member(id).cal[k]
    f.studies = this.album.studyCount
    f.sectors = this.atlas.totalSectors()
    f.km = Math.floor(metres / 1000)
    f.rescues = rescues
    f.hatched = hatched
    f.cares = this.park.state.cares
    f.stars3 = this.album.state.threeStar
    f.photos = this.album.state.totalPhotos
    f.portraits = this.album.threeStarCount
    f.blocks = this.mine.tiles
    f.digs = this.mine.skeletons
    f.inclusions = this.lab.inclusionCount
    f.contained = this.emergency.state.contained
    f.incidents = this.park.state.incidentsResolved
    f.drills = this.works.raids.wins
    f.calibrations = cal
    f.spans = this.sky.bridges + this.sky.zips
    f.techs = this.works.tech.length
    const l = this.letterFacts
    l.crystal = this.album.crystalCount
    l.species = this.album.seenCount
    l.focus = Math.floor(this.endgame.archive.focusSeconds / 3600)
    l.mine = l.sky = 0
    for (const b of BIOME_IDS) {
      l.mine = Math.max(l.mine, this.mine.islands[b]?.deep ?? 0)
      l.sky = Math.max(l.sky, this.sky.islands[b]?.high ?? 0)
    }
    let fresh = false
    for (const id of SPECIALIST_IDS) {
      if (!writeDiary(s, id, this.team.member(id).level)) continue
      fresh = true
      if (tell) this.toasts.push(t('toast.diary', { who: specialistName(id) }), t('toast.diaryText', { n: s.pages[id] }), SPECIALIST_COLOR[id], 6)
    }
    for (const m of awardMedals(s, f, this.newMedals)) {
      fresh = true
      if (!tell) continue
      this.toasts.push(t('toast.medal', { name: t(`medal.${SERVICE[m.id][m.i as 0 | 1 | 2]}`) }), specialistName(m.id), SPECIALIST_COLOR[m.id], 7)
      this.events.push({ type: 'complete' })
    }
    for (const id of sendLetters(s, l, day, this.newLetters)) {
      fresh = true
      if (tell) this.toasts.push(t('toast.letter'), t(`letter.${id}.title`), '#f0abfc', 8)
    }
    if (fresh && tell) this.events.push({ type: 'progressChanged' })
  }

  /** (L5·70) Lo que lleva una insignia hacia su meta. */
  serviceCount(k: ServiceStat): number {
    return Math.min(this.serviceFacts[k], SERVICE_GOAL[k])
  }

  /** (L5·61) Se ha abierto el diario de alguien: sus páginas dejan de ser nuevas. */
  openDiary(id: SpecialistId): void {
    if (!hasNews(this.squad, id)) return
    readDiary(this.squad, id)
    this.refreshNovelty()
  }

  /** (L5·68) Pone nombre a alguien del equipo; vacío, vuelve a llamarse por su oficio. */
  renameSpecialist(id: SpecialistId, name: string): void {
    const before = this.squad.names[id]
    rename(this.squad, id, name)
    if (this.squad.names[id] === before) return
    callSquad(this.squad.names)
    this.events.push({ type: 'progressChanged' })
  }

  /** (L5·63) Recuerdos a la vista en el claro del campamento: la caja de fósiles, los faroles y el escudo de la canoa. */
  get keepsakes(): number {
    const skeletons = Math.max(this.lab.completeCount, this.endgame.archive.skeletons) >= KEEPSAKE.skeletons
    const level = this.prestige.count > 0 ? 99 : this.park.state.level
    return (skeletons ? 1 : 0) | (level >= KEEPSAKE.parkLevel ? 2 : 0) | (level >= KEEPSAKE.reserveLevel ? 4 : 0)
  }

  /** (L5·10) Piezas de la plaza que se acaban de ganar. Una partida de antes las recibe sin aviso (`tell` falso). */
  private honourSecond(tell: boolean): void {
    const f = this.pieceFacts
    f.trophy = this.inspection.state.wins[INSPECT_RANKS.length - 1] ?? 0
    f.fountain = this.lab.inclusionCount
    f.model = 0
    for (const b of BIOME_IDS) if (this.atlas.sectors(b) > 0) f.model++
    f.bell = this.emergency.state.contained
    for (const id of earnPieces(this.honour, f, this.newPieces)) {
      if (!tell) continue
      this.toasts.push(t('toast.piece'), t('toast.pieceText', { name: t(`honour.${id}`) }), '#fbbf24', 7)
      this.events.push({ type: 'complete' })
      this.events.push({ type: 'progressChanged' })
    }
  }

  /** (L5·10) Lo que lleva cada pieza hacia su meta. */
  pieceCount(id: PieceId): number {
    return Math.min(this.pieceFacts[id], PEDESTAL.goal[id])
  }

  /** (L5·10) Pone, cambia de sitio o retira una pieza de los pedestales de la plaza. */
  placePiece(id: PieceId, slot: number): boolean {
    if (!placePiece(this.honour, id, slot)) return false
    this.showHonour()
    this.events.push({ type: 'click' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  private showHonour(): void {
    this.park.honour = [...this.honour.slots]
    this.park.honoured = anyPiece(this.honour.slots)
  }

  private stepPhenomena(dt: number): void {
    for (const o of this.phenomena.update(dt, this.phenomenaNow())) {
      if (o.type === 'boonEnd') {
        if (o.id === 'rainbow') this.applyWeatherFx()
        continue
      }
      if (o.type === 'start') {
        const p = PHENOMENA
        const n: Record<PhenomenonId, number> = { comets: p.hatch * 100, flock: p.photo * 100, lowTide: p.dna, rainbow: p.welfare }
        this.toasts.push(t(`phenomenon.${o.id}.name`), t(`phenomenon.${o.id}.text`, { n: Math.round(n[o.id]), m: Math.round(p.boonSeconds / 60) }), '#fde68a', 8)
        this.events.push({ type: 'phenomenon' })
        if (o.id === 'rainbow') this.applyWeatherFx()
        continue
      }
      // Lo que descubre la marea: ADN de una especie de esa costa que ya se conozca.
      const id = this.tideSpecies()
      this.incubator.addDna(id, PHENOMENA.dna)
      this.contracts.add('dna', PHENOMENA.dna)
      if (o.x < 0 || o.x > this.width) continue
      this.floats.spawn(t('float.dna', { n: PHENOMENA.dna }), o.x, GROUND_Y - 20, '#5eead4')
      this.particles.dnaSparkle(o.x, GROUND_Y - 6)
      this.events.push({ type: 'dna' })
    }
  }

  /** De la isla y ya vista en el Álbum; si no hay ninguna, la que se tiene delante. */
  private tideSpecies(): SpeciesId {
    const known = SPECIES_IDS.filter((id) => SPECIES[id].biome === this.expedition.biome && this.album.state.entries[id].seen)
    return known[this.phenomena.state.seen.reduce((a, b) => a + b, Math.floor(this.phenomena.t)) % Math.max(1, known.length)] ?? this.expedition.event.species
  }

  private handleWorld(list: readonly WorldEventOutcome[]): void {
    for (const o of list) {
      if (o.type === 'worldStart') {
        this.toasts.push(t(`world.${o.kind}.name`), t(`world.${o.kind}.start`), '#38bdf8', 5)
        this.events.push({ type: 'track' })
        continue
      }
      if (!o.success) continue
      if (o.kind === 'drone') {
        const id = this.expedition.event.species
        this.incubator.addDna(id, WORLD_EVENTS.droneDna)
        this.album.see(id)
        const x = this.worldEvents.event.x
        this.floats.spawn(t('float.dna', { n: WORLD_EVENTS.droneDna }), x, GROUND_Y - DRONE_ALTITUDE - 14, '#fbbf24')
        this.particles.dnaSparkle(x, GROUND_Y - DRONE_ALTITUDE)
        this.contracts.add('dna', WORLD_EVENTS.droneDna)
        this.events.push({ type: 'dna' })
      } else if (o.kind === 'convoy') {
        const funds = Math.round(WORLD_EVENTS.convoyFunds * this.expedition.level) * this.sundayMult
        this.earn(funds)
        for (const k of SUPPLY_IDS) this.park.state.supplies[k] = Math.max(this.park.state.supplies[k], Math.min(this.park.supplyCap, this.park.state.supplies[k] + WORLD_EVENTS.convoySupplies))
        this.toasts.push(t('world.convoy.name'), t('world.convoy.done', { n: formatNumber(funds) }), '#38bdf8', 5)
        this.events.push({ type: 'coin' })
      }
    }
  }

  /** (L4·30) ¿Lo que se gana ahora cuenta para la prima de la Travesía? (una incursión no). */
  private get touring(): boolean {
    return this.onTrail && this.endgame.traverse.active && !this.expedition.raid
  }

  /** Lo que se gana ahora va en el morral de la salida: hasta terminarla, se puede perder. */
  private get carrying(): boolean {
    return this.onTrail && !this.expedition.raid
  }

  private earn(amount: number): void {
    if (amount <= 0) return
    if (this.carrying) this.risk.gather(amount)
    this.funds += amount
    this.totalFunds += amount
    this.session.funds += amount
    if (this.touring) this.endgame.traverse.funds += amount
  }

  // ---------------------------------------------------------------- resultados

  /** (L5·22) Foto de una escena de manada: la primera de cada una deja su sello en el Álbum y ADN de más. */
  private onScene(id: SpeciesId, kind: HerdKind, x: number, show: boolean): void {
    if (show) this.particles.goldenAura(x, GROUND_Y - 30, 12, 10)
    if (!this.album.scene(id, kind)) return
    const dna = Math.round(SPECIES[id].dnaForEgg * HERD_SCENE.first)
    this.incubator.addDna(id, dna)
    this.addGenome(id, dna)
    this.contracts.add('dna', dna)
    this.toasts.push(t('toast.herd.first', { name: SPECIES[id].name }), t('toast.herd.firstText', { what: t(`herd.kind.${kind}`), n: dna }), '#fbbf24', 6)
    this.events.push({ type: 'progressChanged' })
  }

  // ---------------------------------------------------------------- cuando ganan ellos

  /** A quién alcanza: a quien tiene más cerca, si aún está sano; si hay dos igual de cerca, a veces al otro. */
  private nearestTo(seed: number): SpecialistId {
    let one: CrewMember | null = null
    let two: CrewMember | null = null
    for (const m of this.cast.members) {
      if (this.risk.isHurt(m.id) || m.aboard) continue
      if (one === null || m.x > one.x) {
        two = one
        one = m
      } else if (two === null || m.x > two.x) two = m
    }
    if (one !== null && two !== null && (seed & 1) === 1 && one.x - two.x < ATTACK.blow.beside) return two.id
    return one?.id ?? this.formation()[0] ?? 'tracker'
  }

  /** Dónde está lo que el animal va a alcanzar (o acaba de alcanzar): una persona o la trasera del vehículo. */
  get quarryX(): number {
    const k = this.expedition.stalk
    if (k.phase !== 'stand') return this.expedition.vehicleRear
    if (k.sinceBlow >= 0) return this.struckX
    return this.cast.of(this.nearestTo(k.seed + k.fight.slips)).x
  }
  private struckX = 0

  /** Se pierde por el camino una parte de lo recogido en esta salida (nunca lo que ya estaba en la base). */
  private lose(blow: Blow): Loss {
    const l = this.drop(lossOf(blow))
    this.risk.tear(lossOf(blow))
    if (blow === 'wound' || blow === 'rout') this.risk.state.beaten++
    return l
  }

  private drop(share: number): Loss {
    const r = this.resources
    const l = this.risk.spill(share, { funds: this.funds, wood: r.wood, stone: r.stone }, this.stockOf, this.spoil)
    this.funds -= l.funds
    r.wood -= l.wood
    r.stone -= l.stone
    return l
  }

  /** De vuelta en la base: lo recogido queda a salvo. Con las mochilas rotas, llegan con menos. */
  private unload(): void {
    const leaked = this.risk.leaked
    if (leaked > 0) {
      const what = this.goods(this.drop(leaked))
      if (what !== '') this.toasts.push(t('toast.torn'), t('toast.loss', { what }), '#fb923c', 6)
    }
    this.risk.secure()
  }

  /** Con las mochilas rotas, de vez en cuando se le cae algo a quien va andando. */
  private dripT = 0
  private drip(dt: number): void {
    if (this.risk.state.torn <= 0 || this.mode !== 'expedition' || this.hidden || this.lowPower) return
    if ((this.dripT -= dt) > 0) return
    const who = this.cast.members.find((m) => !m.aboard && (m.move === 'walk' || m.move === 'hike' || m.move === 'limp'))
    if (!who) return
    this.dripT = HURT.drip
    const kind = LEAKS[this.fxDir++ % LEAKS.length] ?? 'note'
    this.spill.toss(kind, who.x - 6 * who.face, 26, who.face === 1 ? -1 : 1, isSea(this.expedition.biome), 0.3)
  }
  private readonly stockOf = (id: SpeciesId): number => this.incubator.state.dna[id]
  private readonly spoil = (id: SpeciesId, n: number): void => this.incubator.spoil(id, n)

  /** «1 240 fondos · 12 de ADN · 3 de madera»; vacío si no hay nada. */
  private goods(l: Readonly<Loss>): string {
    const out: string[] = []
    if (l.funds > 0) out.push(t('loss.funds', { n: formatNumber(l.funds) }))
    if (l.dna > 0) out.push(t('loss.dna', { n: formatNumber(l.dna) }))
    if (l.wood > 0) out.push(t('loss.wood', { n: formatNumber(l.wood) }))
    if (l.stone > 0) out.push(t('loss.stone', { n: formatNumber(l.stone) }))
    return out.join(' · ')
  }

  private lossText(l: Readonly<Loss>): string {
    const what = this.goods(l)
    return what === '' ? t('toast.lossNone') : t('toast.loss', { what })
  }

  /** Lo que llevan encima en esta salida y aún se puede perder. */
  haulText(): string {
    const h = this.risk.state.haul
    return this.goods({ funds: Math.floor(h.funds), wood: Math.floor(h.wood), stone: Math.floor(h.stone), dna: this.risk.samples })
  }

  /** % de que los alcance si huyen ahora. */
  get catchRisk(): number {
    return Math.round(catchChance(this.expedition.edge) * 100)
  }

  /** Lo que se pierde, a la vista: salta por los aires y se queda en el suelo. */
  private scatter(l: Loss, x: number, y: number, cargo: boolean): void {
    const wet = isSea(this.expedition.biome)
    const drop = (kind: SpillKind, n: number): void => {
      for (let i = 0; i < n; i++) this.spill.toss(kind, x, y, this.fxDir++ % 3 === 0 ? 1 : -1, wet)
    }
    if (cargo) drop('crate', 2)
    drop('note', 2)
    if (l.funds > 0) drop('coin', 3)
    if (l.dna > 0) {
      drop('vial', 2)
      drop('amber', 1)
    }
    if (l.wood > 0) drop('wood', 1)
    if (l.stone > 0) drop('stone', 1)
    if (l.funds > 0) this.floats.spawn(t('float.loss.funds', { n: formatNumber(l.funds) }), x, GROUND_Y - 84, '#fca5a5')
    if (l.dna > 0) this.floats.spawn(t('float.loss.dna', { n: formatNumber(l.dna) }), x, GROUND_Y - 66, '#fdba74')
  }
  private fxDir = 0

  /** Un animal los ha alcanzado: a quien estaba más cerca, o al vehículo en plena huida. */
  private onBlow(what: 'hit' | 'snatch', id: SpeciesId, show: boolean): void {
    const k = this.expedition.stalk
    const cargo = what === 'snatch'
    const mortal = !cargo && k.fight.mortal
    const who = cargo ? null : this.nearestTo(k.seed + k.fight.slips)
    const name = who ? specialistName(who) : ''
    // Con dos de baja ya no hay más heridos: la tercera vez todo queda en el golpe.
    const down = mortal && who !== null && this.risk.wound(who, id)
    if (down) this.refreshSquad()
    const l = this.lose(cargo ? 'cargo' : mortal ? 'wound' : 'knock')
    this.struckWho = down ? who : null
    if (cargo) this.rammed = 0
    if (mortal) this.toasts.push(down ? t('toast.hurt', { name: SPECIES[id].name, who: name }) : t('float.attack.knock', { who: name }), this.lossText(l), '#f87171', 6)
    else if (cargo) this.toasts.push(t('toast.cargo', { name: SPECIES[id].name }), this.lossText(l), '#fb923c', 6)
    this.events.push({ type: 'progressChanged' })
    if (!show || this.hidden) return
    const x = (this.struckX = who ? this.cast.of(who).x : this.expedition.vehicleRear - 8)
    if (isSea(this.expedition.biome)) this.particles.puff(x + 16, GROUND_Y - 36, ['#a9e2f2', '#f2fdff', '#63bfe0'], 14, 16)
    else this.particles.puff(x + 6, GROUND_Y - 6, ['#8a5a34', '#d8b888', '#c2ab86'], 12, 14)
    if (who) {
      this.cast.knock(who, -1)
      this.floats.spawn(t(down ? 'float.attack.hurt' : 'float.attack.knock', { who: name }), x, GROUND_Y - 100, down ? '#f87171' : '#fb923c', true)
    } else this.floats.spawn(t('float.attack.cargo'), x, GROUND_Y - 100, '#fb923c', true)
    this.shake.shake(mortal ? 'medium' : 'light')
    this.scatter(l, x, 34, cargo)
  }
  /** A quién alcanzó la última vez. */
  private struckWho: SpecialistId | null = null

  /** Alguien ya está como nuevo. */
  private onHealed(id: SpecialistId): void {
    this.refreshSquad()
    this.toasts.push(t('toast.healed', { who: specialistName(id) }), t('toast.healedText'), '#86efac', 5)
    this.events.push({ type: 'progressChanged' })
  }

  /** ¿Se le puede curar ahora con raciones? */
  canTreat(id: SpecialistId): boolean {
    return this.risk.isHurt(id) && this.resources.rations >= this.risk.cureCost(id)
  }

  /** Botiquín, comida caliente y un rato de reposo: cuesta raciones y vuelve al trabajo en el acto. */
  treat(id: SpecialistId): boolean {
    if (!this.canTreat(id)) return false
    this.resources.rations -= this.risk.cureCost(id)
    this.risk.cure(id)
    this.refreshSquad()
    this.events.push({ type: 'emergency', stage: 'sedated' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** Lo que se dice, se oye y tiembla en cada momento de un acecho. */
  private onStalk(what: StalkStep, id: SpeciesId, kind: StudyKind, x: number, show: boolean): void {
    if (!show) return
    const crew = this.specialistX(1)
    const { nerve, act, open, sudden, fight } = this.expedition.stalk
    // De cerca no hay suspenso: solo la curiosidad de unos y otros.
    if (open && what !== 'climax') {
      if (what === 'trail') this.toasts.push(t('toast.meet.title'), t('toast.meet.text', { name: SPECIES[id].name }), '#86efac', 5)
      else if (what === 'greet') {
        this.floats.spawn(t('float.meet.greet'), x, GROUND_Y - 108, '#bbf7d0', true)
        this.events.push({ type: 'vocal', family: vocalFamily(id) })
      }
      return
    }
    // Quien se espanta no avisa de ningún peligro: solo se le oye a él.
    if (what !== 'spotted' || nerve !== 'bolt') this.events.push({ type: 'stalk', what })
    switch (what) {
      case 'trail':
        this.breathT = 1.5
        this.toasts.push(t('toast.stalk.trail'), t(nerve === 'charge' ? 'toast.stalk.trailText' : 'toast.stalk.trailWild'), nerve === 'charge' ? '#fca5a5' : '#fcd34d', 5)
        return
      case 'creep':
        this.floats.spawn(t('float.stalk.creep'), crew, GROUND_Y - 88, '#e2e8f0')
        return
      case 'look':
        this.floats.spawn(t('float.stalk.look'), crew, GROUND_Y - 84, '#fde047', true)
        return
      case 'still':
        this.floats.spawn(t('float.stalk.still'), crew, GROUND_Y - 84, '#a7f3d0', true)
        return
      case 'snap':
        this.floats.spawn(t('float.stalk.snap'), crew, GROUND_Y - 84, '#fb923c', true)
        this.particles.puff(this.led?.x ?? this.specialistX(2), GROUND_Y - 6, ['#8a5a34', '#d8b888', '#4d7c0f'], 7, 8)
        return
      case 'climax':
        this.floats.spawn(t(`stalk.act.${act}`), x, GROUND_Y - 108, '#fde047', true)
        if (act === 'roar' || act === 'duel') this.shake.shake('light')
        if (kind === 'roar' || act === 'hunt' || act === 'duel') this.events.push({ type: 'vocal', family: vocalFamily(id) })
        return
      case 'spotted':
        this.floats.spawn(t(nerve === 'bolt' ? 'float.stalk.bolt' : nerve === 'bluff' ? 'float.stalk.bluff' : 'float.stalk.spotted'), x, GROUND_Y - 108, nerve === 'bolt' ? '#fdba74' : '#f87171', true)
        if (nerve !== 'bolt') this.shake.shake('medium')
        this.events.push({ type: 'vocal', family: vocalFamily(id) })
        return
      case 'halt':
        // Frena en seco delante del puesto.
        this.shake.shake('light')
        this.particles.puff(x - 20, GROUND_Y - 4, ['#8a5a34', '#d8b888', '#c2ab86'], 9, 12)
        this.events.push({ type: 'vocal', family: vocalFamily(id) })
        return
      case 'ambush':
        this.floats.spawn(t('float.attack.ambush'), crew, GROUND_Y - 88, '#f87171', true)
        this.shake.shake('medium')
        return
      case 'face':
        // De una manada sale sin avisar; tras un rastro, ya se ha dicho que los ha visto.
        if (!sudden) return
        this.floats.spawn(t('float.attack.face'), x, GROUND_Y - 108, '#f87171', true)
        this.shake.shake('medium')
        this.events.push({ type: 'vocal', family: vocalFamily(id) })
        return
      case 'stand':
        this.floats.spawn(t('float.attack.stand'), crew, GROUND_Y - 88, '#e2e8f0', true)
        return
      case 'gather':
        this.events.push({ type: 'vocal', family: vocalFamily(id) })
        return
      case 'rush':
        this.shake.shake('light')
        this.particles.puff(x + 20, GROUND_Y - 4, ['#8a5a34', '#d8b888', '#c2ab86'], 8, 12)
        return
      case 'held':
        this.floats.spawn(t(fight.stopped >= fight.need ? 'float.attack.last' : 'float.attack.held'), x, GROUND_Y - 104, '#a7f3d0', true)
        this.shake.shake('light')
        this.particles.puff(x - 26, GROUND_Y - 22, ['#fffbeb', '#fde68a', '#fb923c'], 12, 12)
        return
      case 'slip':
        this.floats.spawn(t('float.attack.slip'), crew, GROUND_Y - 88, '#fb923c', true)
        this.shake.shake('light')
        this.particles.puff(x - 30, GROUND_Y - 4, ['#8a5a34', '#d8b888', '#c2ab86'], 12, 14)
        return
      case 'hit':
      case 'snatch':
        this.events.push({ type: 'vocal', family: vocalFamily(id) })
        return
      case 'cage':
        this.floats.spawn(t('float.attack.cage'), crew, GROUND_Y - 88, '#a5f3fc', true)
        return
      case 'landed':
        this.shake.shake('light')
        this.particles.puff(crew, GROUND_Y + 2, ['#d8c8a0', '#e8dcc0', '#a9e2f2'], 12, 10)
        return
      case 'calm':
        this.floats.spawn(t('float.attack.calm'), x, GROUND_Y - 108, '#a7f3d0', true)
        this.particles.goldenAura(x, GROUND_Y - 30, 14, 10)
        return
      case 'run':
        this.floats.spawn(t('float.stalk.run'), this.vehicleX, GROUND_Y - 96, '#fca5a5', true)
        return
      case 'lost':
        if (nerve !== 'bolt') this.floats.spawn(t('float.stalk.lost'), x, GROUND_Y - 100, '#cbd5e1')
        return
      default:
    }
  }

  private handleExpedition(list: readonly ExpeditionOutcome[]): void {
    const nested = this.onTrail
    this.onTrail = true
    this.resolveExpedition(list)
    this.onTrail = nested
    if (!nested && this.legDone) this.nextLeg()
  }

  private resolveExpedition(list: readonly ExpeditionOutcome[]): void {
    const show = this.mode === 'expedition'
    for (const o of list) {
      switch (o.type) {
        case 'dna': {
          this.incubator.addDna(o.species, o.amount)
          this.addGenome(o.species, o.amount)
          this.contracts.add('dna', o.amount)
          this.album.see(o.species)
          this.teamXp(EXPEDITION.eventXp)
          this.rollUnique('fossil', o.x, show)
          this.rollSkeleton(LAB.skeletonChance.fossil, o.x, show)
          this.rollInclusion(LAB.inclusionChance.fossil, o.x, show)
          if (show) {
            this.floats.spawn(t('float.dna', { n: o.amount }), o.x, GROUND_Y - 40, '#fbbf24')
            this.particles.dnaSparkle(o.x, GROUND_Y - 10)
          }
          this.events.push({ type: 'dna' })
          break
        }
        case 'egg': {
          const kept = this.incubator.addAmberEgg(o.species)
          this.toasts.push(t('toast.amberEgg'), kept ? SPECIES[o.species].name : t('toast.amberEggToDna'), '#f59e0b')
          if (show) this.particles.goldenAura(o.x, GROUND_Y - 6, 20, 12)
          break
        }
        case 'funds': {
          const amount = o.amount * this.sundayMult
          this.earn(amount)
          if (show) {
            this.floats.spawn(t('float.funds', { n: formatNumber(amount) }), o.x, GROUND_Y - 54, '#fde68a')
            this.particles.coins(o.x, GROUND_Y - 20, 4)
          }
          this.events.push({ type: 'coin' })
          break
        }
        case 'photo': {
          const moment = momentOf(o.pose, this.weather.raining, SPECIES[o.species].diet === 'swimmer')
          const stars = o.site ? 1 : Math.max(o.min, photoStars(moment, this.goldenLight, o.rare))
          const value = this.photoWorth(o.species, o.value, stars)
          this.earn(value)
          this.contracts.add('photo')
          this.daily('photo', 1)
          if (o.site) {
            // Foto del yacimiento: se vende, pero no es un retrato para el Álbum.
            if (show) this.floats.spawn(t('float.photo', { n: formatNumber(value) }), o.x, GROUND_Y - 70, '#fef3c7')
            this.events.push({ type: 'photo' })
            break
          }
          this.keepPhoto(o.species, value, moment, stars, o.x, show, 0, o.rare)
          if (o.scene !== null) this.onScene(o.species, o.scene, o.x, show)
          break
        }
        case 'herd':
          if (!show) break
          if (o.what === 'start') this.floats.spawn(t(`herd.kind.${o.kind}`), o.x, GROUND_Y - 104, '#fde68a', true)
          else this.events.push({ type: 'vocal', family: vocalFamily(o.species) })
          break
        case 'shards': {
          // Ámbar de la excavación: esquirlas para el próximo Huevo de Ámbar.
          if (show) {
            this.floats.spawn(t('float.shards', { n: o.n, t: this.expedition.state.amberShards, max: FEVER.shardsPerEgg }), o.x, GROUND_Y - 98, '#fbbf24', true)
            this.particles.puff(o.x, GROUND_Y - 24, ['#f59e0b', '#fde68a', '#fffbeb'], 8, 8)
          }
          if (o.egg !== null) this.keepAmberEgg(o.egg)
          break
        }
        case 'stalk':
          if (o.what === 'hit' || o.what === 'snatch') this.onBlow(o.what, o.species, show)
          this.onStalk(o.what, o.species, o.kind, o.x, show)
          break
        case 'beaten': {
          // Ha ganado él: sin estudio, con un herido y la etapa por repetir.
          this.album.see(o.species)
          this.teamXp(o.xp)
          const who = this.struckWho
          const left = who ? Math.ceil(this.risk.state.hurt[who] / 60) : 0
          this.toasts.push(t('toast.attack.lost', { name: SPECIES[o.species].name }), who && left > 0 ? t('toast.attack.lostText', { who: specialistName(who), n: left }) : t('toast.attack.again'), '#fca5a5', 6)
          break
        }
        case 'studied': {
          this.addCredits(o.species, Math.max(1, Math.round(STALK.loot.credits * TRUST.loot[TRUST_OF[o.species]])), false, o.x, show, true)
          // La primera vez que se presencia: ADN de más y su sello en el Álbum; con los tres, un Huevo de Ámbar.
          if (!this.album.study(o.species, o.kind)) break
          const dna = Math.round(SPECIES[o.species].dnaForEgg * STALK.loot.first)
          this.incubator.addDna(o.species, dna)
          this.addGenome(o.species, dna)
          this.contracts.add('dna', dna)
          this.toasts.push(t('toast.stalk.first', { name: SPECIES[o.species].name }), t('toast.stalk.firstText', { what: t(`stalk.act.${studyAct(o.species, o.kind)}`), n: dna }), '#fbbf24', 6)
          if (this.album.state.entries[o.species].studies === ALL_STUDIES) {
            const kept = this.incubator.addAmberEgg(o.species)
            this.toasts.push(t('toast.stalk.all', { name: SPECIES[o.species].name }), t(kept ? 'toast.amberEgg' : 'toast.amberEggToDna'), '#f59e0b', 6)
          }
          this.events.push({ type: 'progressChanged' })
          break
        }
        case 'faced': {
          this.addCredits(o.species, ATTACK.loot.credits, false, o.x, show, true)
          // Le han visto los ojos de cerca: la primera vez, ADN de más y su sello en el Álbum.
          if (!this.album.face(o.species)) break
          const dna = Math.round(SPECIES[o.species].dnaForEgg * ATTACK.loot.first)
          this.incubator.addDna(o.species, dna)
          this.addGenome(o.species, dna)
          this.contracts.add('dna', dna)
          this.toasts.push(t('toast.attack.first', { name: SPECIES[o.species].name }), t('toast.attack.firstText', { n: dna }), '#fbbf24', 6)
          this.events.push({ type: 'progressChanged' })
          break
        }
        case 'stare':
          // Una especie esquiva los ha visto: hay un momento para mandar que nadie se mueva.
          if (!show) break
          this.floats.spawn(t('float.stalk.look'), this.specialistX(1), GROUND_Y - 84, '#fde047', true)
          this.events.push({ type: 'stalk', what: 'look' })
          break
        case 'hand':
          if (show) this.floats.spawn(t('float.meet.hand'), o.x, GROUND_Y - 104, '#bbf7d0')
          break
        case 'spooked': {
          const funds = Math.round(o.funds * this.sundayMult * (1 + this.streak.bonus))
          this.earn(funds)
          this.incubator.addDna(o.species, o.dna)
          this.addGenome(o.species, o.dna)
          this.contracts.add('dna', o.dna)
          this.album.see(o.species)
          this.teamXp(o.xp)
          if (!show) break
          this.floats.spawn(t('float.stalk.bolt'), o.x, GROUND_Y - 108, '#fdba74', true)
          this.floats.spawn(t('float.funds', { n: formatNumber(funds) }), this.expedition.teamFrontX, GROUND_Y - 84, '#fde68a')
          this.floats.spawn(t('float.dna', { n: o.dna }), this.expedition.teamFrontX, GROUND_Y - 66, '#fbbf24')
          this.events.push({ type: 'vocal', family: vocalFamily(o.species) })
          this.toasts.push(t('toast.shy.title'), t('toast.shy.text', { name: SPECIES[o.species].name }), '#fdba74', 6)
          break
        }
        case 'halfStudy': {
          const funds = Math.round(o.funds * this.sundayMult * (1 + this.streak.bonus))
          this.earn(funds)
          this.incubator.addDna(o.species, o.dna)
          this.addGenome(o.species, o.dna)
          this.contracts.add('dna', o.dna)
          this.album.see(o.species)
          this.teamXp(o.xp)
          const { nerve, sudden } = this.expedition.stalk
          // Solo hay que ponerse a salvo de quien carga de verdad.
          this.toasts.push(t(nerve === 'bolt' ? 'toast.stalk.bolt' : nerve === 'bluff' ? 'toast.stalk.bluff' : sudden ? 'toast.attack.fled' : 'toast.stalk.flee'), t(sudden ? 'toast.attack.kept' : nerve === 'charge' ? 'toast.stalk.fleeText' : 'toast.stalk.kept', { n: Math.round(o.study * 100) }), '#fdba74', 5)
          if (show) {
            this.floats.spawn(t('float.funds', { n: formatNumber(funds) }), o.x, GROUND_Y - 84, '#fde68a')
            this.floats.spawn(t('float.dna', { n: o.dna }), o.x, GROUND_Y - 66, '#fbbf24')
          }
          break
        }
        case 'rescued':
          this.onRescued(o.species, o.rare, o.x, show)
          this.onboard('rescue')
          break
        case 'fled': {
          this.teamXp(o.xp)
          if (show) this.floats.spawn(t('float.fled'), o.x, GROUND_Y - 64, '#cbd5e1')
          break
        }
        case 'radar': {
          if (o.passed) {
            // La ha recogido el equipo al pasar: suma poco, pero suma.
            this.teamXp(CLUES.xpPassed)
            if (show) this.particles.goldenAura(o.x, GROUND_Y - 8, 5, 8)
          } else {
            this.contracts.add('clue')
            this.onboard('clue')
            this.teamXp(CLUES.xp)
          }
          if (o.full && o.species) {
            this.toasts.push(t('toast.radarFull'), t('toast.radarText', { name: SPECIES[o.species].name }), '#c084fc', 5)
            this.events.push({ type: 'ability', id: 'scan' })
          }
          if (!o.passed) this.events.push({ type: 'click' })
          break
        }
        case 'stage':
          // (L3·ajuste) Tramo del Jefe: el destino ya está a la vista.
          if (o.stage === COMBAT.waves) this.toasts.push(t('toast.destReached', { name: t(DEST_NAME[this.expedition.state.destination]) }), t('toast.destReachedText'), '#fbbf24', 4)
          this.addResources(RESOURCES.wave.rations, RESOURCES.wave.wood, RESOURCES.wave.stone, this.specialistX(0), false)
          this.handleWorld(this.worldEvents.stageDone())
          this.events.push({ type: 'progressChanged' })
          break
        case 'hit': {
          if (o.crit && !o.onSquad && o.amount > this.endgame.archive.maxCrit) this.endgame.archive.maxCrit = Math.round(o.amount)
          if (show && (o.crit || o.onSquad || o.amount >= 10)) {
            const y = o.onSquad ? GROUND_Y - 62 : GROUND_Y - 58 - (this.time * 37 % 14)
            // (L4·1) Verde: vulnerable al pulso; gris: lo resiste.
            const field = this.expedition.event.station !== 'containment'
            const color = o.onSquad ? (field ? '#fdba74' : '#f87171') : o.effect > 0 ? '#86efac' : o.effect < 0 ? '#94a3b8' : o.crit ? '#fde047' : WORK_COLOR[this.expedition.event.station]
            this.floats.spawn(formatNumber(o.amount), o.x + (o.onSquad ? 0 : (this.time * 53 % 20) - 10), y, color, o.crit)
          }
          const ev = this.expedition.event
          // Tiembla el suelo al picar un yacimiento colosal; a un animal en libertad nada lo sacude.
          if (show && o.crit && !o.onSquad && ev.boss && (ev.site || ev.station === 'containment')) this.shake.shake('light')
          if (!ev.cover) this.coverSaid = false
          else if (!this.coverSaid) {
            this.coverSaid = true
            if (show) this.floats.spawn(t('float.cover'), o.x, GROUND_Y - 100, '#fde047', true)
          }
          if (show && !o.onSquad) {
            if (ev.site) {
              const layer = digLayer(ev.hp / ev.maxHp)
              if (layer < 2) this.findSaid = false
              const emerges = layer === 2 && !this.findSaid
              if (emerges) {
                // (L5·21) La silueta del hallazgo asoma: se dice qué es y salta la última costra.
                this.findSaid = true
                this.floats.spawn(t(FIND_FLOAT[fossilFind(ev.species)]), o.x, GROUND_Y - 100, '#fde68a', false)
                this.particles.puff(o.x, GROUND_Y - 26, SITE_DUST[siteOf(this.expedition.biome)], 8, 18)
              }
              if (o.crit || emerges) this.events.push({ type: 'station', kind: ev.station, stage: 'work', layer })
              if (o.crit) this.particles.puff(o.x - 22, GROUND_Y - 26, SITE_DUST[siteOf(this.expedition.biome)], 3, 9)
            } else if (ev.station === 'safari' && ev.pose === 'eat') this.particles.puff(o.x - 30, this.eventCenterY(ev.species) + (SPECIES[ev.species].diet === 'flyer' || SPECIES[ev.species].diet === 'swimmer' ? 8 : DINO_BOX[SPECIES[ev.species].size].h / 2 - 5), BAIT_CRUMBS, 2, 7)
          }
          break
        }
        case 'defeated': {
          // El último golpe parte el bloque: la nube de polvo se abre y descubre el fósil.
          if (show && o.site) this.particles.puff(o.x, GROUND_Y - 26, SITE_DUST[siteOf(this.expedition.biome)], o.boss ? 26 : 16, o.boss ? 52 : 26)
          const focus = this.focusLeft > 0
          const loot = this.park.enclosure(o.species) && masteryRank(this.album.state.entries[o.species].defeats) > 0 ? 1 + UNLOCK.masteryLoot : 1
          // (L2·24) Sinergias pasivas con enfriamiento: Explorador + Fotógrafo (con una Foto de Portada) y Veterinario +
          // Paleontólogo (si el equipo termina entero).
          const tm = this.team.state
          const cover = o.cover && this.played - this.coverAt >= SYNERGY.procCooldown && synergyLevel(tm, 'tracker', 'photographer') > 0
          const intact = o.calm && this.played - this.intactAt >= SYNERGY.procCooldown && synergyLevel(tm, 'vet', 'paleontologist') > 0
          if (cover) this.coverAt = this.played
          if (intact) this.intactAt = this.played
          // (L3·3/5/7) Formación de Recolección, Bengala de Extracción e Ímpetu.
          const es = this.expedition.state
          const tactic = 1 + formationLoot(es.formation)
          const momentum = 1 + TACTICS.momentumPer * es.momentum
          const extraction = this.supplies.extraction > 0 ? 1 + FIELD_SUPPLIES.extraction.effect : 1
          const funds = Math.round(o.funds * this.sundayMult * loot * tactic * momentum * (1 + this.streak.bonus) * (1 + this.uniques.bonus('funds')) * (1 + this.crewFx.funds) * (cover ? SYNERGY.coverFunds : 1))
          const dna = Math.max(1, Math.round(o.dna * loot * tactic * extraction * (focus ? 1 + PARK_COMBAT.focusDna : 1) * (1 + this.uniques.bonus('dna')) * (1 + this.fx.dna) * (intact ? 1 + SYNERGY.intactDna : 1)))
          this.expedition.squad.perf.add('dna', o.by, dna)
          if (cover || intact) {
            const key = cover && intact ? 'float.comboBoth' : cover ? 'float.comboCover' : 'float.comboIntact'
            if (show) this.floats.spawn(t(key), o.x, GROUND_Y - 100, '#f0abfc', true)
            this.events.push({ type: 'synergyProc', cover, intact })
          }
          this.earn(funds)
          this.incubator.addDna(o.species, dna)
          this.addGenome(o.species, dna)
          this.contracts.add('dna', dna)
          this.teamXp(Math.round(o.xp * (focus ? 1 + PARK_COMBAT.focusXp : 1)))
          if (show) {
            this.floats.spawn(t(STATION_DONE[o.station], { n: formatNumber(funds) }), o.x, GROUND_Y - 84, '#fde68a', o.boss || o.elite)
            this.particles.coins(o.x, GROUND_Y - 20, o.boss ? 10 : o.elite ? 6 : 3)
            this.particles.dnaSparkle(o.x, GROUND_Y - 14)
            if (o.boss) this.shake.shake('medium')
            this.events.push({ type: 'station', kind: o.station, stage: 'done' })
          }
          if (o.boss) this.toasts.push(t(o.station === 'containment' ? 'toast.apexContained' : o.site ? 'toast.apexDug' : 'toast.apexDown'), SPECIES[o.species].name, '#f59e0b', 5)
          // (L4·74) Un Jefe del Simulacro cuenta como un Élite: es un dinosaurio del santuario.
          const drill = this.expedition.raid?.kind === 'rush'
          this.addDefeats(o.species, defeatValue(o.elite || drill, o.boss && !drill, coreApex(this.expedition.biome, o.species)), o.rare, o.x, show, true)
          // (L4·6) El Dúo tira el hallazgo único una sola vez y suma +50 % de probabilidad de fósil entre los dos.
          if (o.duo !== 1) this.rollUnique(drill ? 'elite' : o.boss ? 'boss' : o.elite ? 'elite' : 'normal', o.x, show)
          if (o.boss && !drill) this.rollSkeleton(LAB.skeletonChance.boss * (o.duo === 0 ? 1 : DUO.share * (1 + DUO.bonus)), o.x, show)
          this.noteDefeat(o.species, o.ancestral)
          this.events.push({ type: 'coin' })
          break
        }
        case 'ultimate': {
          // Las automáticas salen cada pocos segundos: un texto breve sobre el líder, sin ocupar los avisos.
          // En una estación de campo, cada Definitiva tiene su versión de trabajo.
          const field = this.expedition.event.station !== 'containment'
          const name = t(field ? `field.ult.${o.id}.name` : `ult.${o.id}.name`)
          if (!o.auto) this.toasts.push(name, t(field ? `field.ult.${o.id}.text` : `ult.${o.id}.text`), SPECIALIST_COLOR[o.id], 3)
          else if (show) this.floats.spawn(name, Math.round(this.cast.of(o.id).x), GROUND_Y - 98, SPECIALIST_COLOR[o.id])
          if (show) {
            this.particles.goldenAura(o.x, GROUND_Y - 30, 30, 16)
            this.shake.shake('light')
          }
          this.events.push({ type: 'ability', id: ABILITY_OF[o.id] })
          break
        }
        case 'squadDown': {
          // También aquí ha ganado el animal: algo se queda por el camino y, si estaban todos sanos, alguien sale herido.
          const l = this.lose('rout')
          const who = this.risk.wounded === 0 ? this.nearestTo(this.risk.state.beaten) : null
          if (who) {
            this.risk.wound(who, o.species)
            this.refreshSquad()
          }
          this.toasts.push(who ? t('toast.hurt', { name: SPECIES[o.species].name, who: specialistName(who) }) : t('toast.squadDown'),
            `${t(o.levelDown ? 'toast.squadDownLevel' : 'toast.squadDownText')} · ${this.lossText(l)}`, '#f87171', 6)
          if (show && !this.hidden) {
            const x = who ? this.cast.of(who).x : this.specialistX(0)
            if (who) this.cast.knock(who, -1)
            this.scatter(l, x, 34, false)
          }
          // (L4·77) El Seguro devuelve los dardos gastados en ese Jefe.
          if (o.darts && this.works.recycle.mode !== 'off') this.supplies.darts = Math.min(FIELD_SUPPLIES.max, this.supplies.darts + 1)
          this.events.push({ type: 'progressChanged' })
          break
        }
        case 'raidWave':
          this.onRaidWave(o.kind, o.wave, show)
          break
        case 'raidEnd':
          this.onRaidEnd(o.kind, o.won, o.wave, o.time)
          break
        case 'raidHome':
          this.raidScene()
          break
        case 'tired':
          if (show) this.floats.spawn(t('float.tired'), o.x, GROUND_Y - 100, '#fde68a', true)
          break
        case 'retreat':
          this.levelTime = 0
          this.toasts.push(t('toast.retreat'), t('toast.retreatText', { n: o.level }), '#93c5fd', 6)
          this.events.push({ type: 'progressChanged' })
          break
        case 'parried':
          if (show) this.floats.spawn(t('float.parry'), o.x, GROUND_Y - 90, '#7dd3fc', true)
          break
        case 'unleashed': {
          const ev = this.expedition.event
          const wild = ev.station === 'containment'
          this.toasts.push(t(wild ? 'toast.unleashed' : 'toast.critical'), t(wild ? (o.ram ? 'toast.unleashedRam' : 'toast.unleashedShield') : o.ram ? 'toast.criticalGust' : 'toast.criticalCrust', { name: SPECIES[ev.species].name }), wild ? '#ef4444' : '#fb923c', 4)
          if (!ev.site) this.events.push({ type: 'vocal', family: vocalFamily(ev.species) })
          if (show) {
            this.floats.spawn(t(wild ? 'float.unleashed' : 'float.critical'), o.x, GROUND_Y - 96, wild ? '#f87171' : '#fdba74', true)
            this.particles.puff(o.x, GROUND_Y - 30, ['#ef4444', '#f97316', '#fde047'], 12, 10)
            this.shake.shake('medium')
          }
          break
        }
        case 'apex':
          // Mecánica propia del Hito Apex: aviso la primera vez y texto corto las siguientes.
          if (o.n === 1) this.toasts.push(t(`apex.${o.kind}.name`), t(`apex.${o.kind}.text`), APEX_COLOR[o.kind], 5)
          if (show) this.floats.spawn(t(`apex.${o.kind}.name`), o.x, GROUND_Y - 104, APEX_COLOR[o.kind], true)
          if (o.kind === 'roar_slow') this.events.push({ type: 'vocal', family: vocalFamily(this.expedition.event.species) })
          break
        case 'apexCut':
          if (show) this.floats.spawn(t(o.kind === 'spore_cloud' ? 'apex.cut.spores' : o.full ? 'apex.cut.regen' : 'apex.cut.slow'), this.specialistX(0), GROUND_Y - 96, '#86efac', true)
          break
        case 'combo':
          this.toasts.push(t(`combo.${o.combo}`), t('toast.comboText', { a: specialistName(o.a), b: specialistName(o.b) }), '#f0abfc', 4)
          if (show) {
            this.floats.spawn(t(`combo.${o.combo}`), o.x, GROUND_Y - 104, '#f0abfc', true)
            this.particles.goldenAura(o.x, GROUND_Y - 30, 40, 22)
            this.shake.shake('medium')
          }
          this.events.push({ type: 'ability', id: ABILITY_OF[o.b] })
          this.events.push({ type: 'comboUlt' })
          break
        case 'quick':
          this.quickFeedback(o.id, show)
          break
        case 'drone':
          this.droneSweep = 0
          if (show && o.mode === 'medic' && o.amount > 0) {
            this.floats.spawn(t('float.droneMed', { n: formatNumber(o.amount) }), this.droneX, GROUND_Y - 84, '#6ee7b7')
            this.particles.goldenAura(this.droneX, GROUND_Y - 40, 26, 8)
          }
          break
        case 'miss':
          if (show) this.floats.spawn(t('float.miss'), o.x, GROUND_Y - 88, '#c4b5fd')
          break
        case 'overload':
          if (show) {
            this.floats.spawn(t('float.overload', { n: formatNumber(o.amount) }), o.x, GROUND_Y - 78, '#fde047', true)
            this.particles.puff(o.x, GROUND_Y - 34, ['#fde047', '#7dd3fc', '#fef9c3'], 8, 9)
          }
          break
        case 'deepSedation':
          if (show) this.floats.spawn(t(this.expedition.event.station === 'containment' ? 'float.deepSedation' : 'float.deepCalm'), o.x, GROUND_Y - 96, '#93c5fd', true)
          break
        case 'waveEvent':
          this.events.push({ type: 'waveEvent', kind: o.kind })
          break
        case 'calf': {
          if (!o.saved) {
            if (show) this.floats.spawn(t('float.calfLost'), o.x, GROUND_Y - 72, '#cbd5e1')
            break
          }
          // (L4·5) Cría a salvo: ADN extra y un empujón a la incubadora.
          const dna = Math.max(1, Math.round(SPECIES[o.species].dnaForEgg * CALF.dna))
          this.incubator.addDna(o.species, dna)
          this.addGenome(o.species, dna)
          const hasEgg = this.incubator.current !== null
          this.toasts.push(t('toast.calf'), t(hasEgg ? 'toast.calfText' : 'toast.calfDna', { name: SPECIES[o.species].name, dna, p: Math.round(CALF.incubator * 100) }), '#86efac', 5)
          if (hasEgg) this.handleIncubator(this.incubator.boost(CALF.incubator))
          if (show) this.particles.bond(o.x, GROUND_Y - 24)
          this.events.push({ type: 'rescue', species: o.species })
          this.events.push({ type: 'progressChanged' })
          break
        }
        case 'pair': {
          const { name, dnaForEgg } = SPECIES[o.species]
          if (o.what !== 'safe') {
            if (show && o.what === 'freed') {
              this.floats.spawn(t('float.pair.freed'), o.x, GROUND_Y - 72, '#bbf7d0', true)
              this.particles.bond(o.x, GROUND_Y - 24)
            }
            this.events.push(o.what === 'met' ? { type: 'waveEvent', kind: 'pair' } : { type: 'track' })
            break
          }
          // (L5·23) El doble de ADN ya va en el botín; aquí, el empujón al huevo (o ADN para el suyo) y el sello.
          const egg = this.incubator.current
          if (egg) this.handleIncubator(this.incubator.boost(RESCUE_PAIR.incubator))
          else {
            const dna = Math.max(1, Math.round(dnaForEgg * RESCUE_PAIR.egg))
            this.incubator.addDna(o.species, dna)
            this.addGenome(o.species, dna)
          }
          this.album.reunite(o.species)
          this.toasts.push(t('toast.pair', { name }), egg ? t('toast.pairEgg', { p: Math.round(RESCUE_PAIR.incubator * 100) }) : t('toast.pairDna'), '#86efac', 5)
          this.events.push({ type: 'progressChanged' })
          break
        }
        case 'dome':
          this.events.push({ type: 'dome' })
          if (show) {
            this.floats.spawn(t('float.dome'), this.specialistX(2), GROUND_Y - 88, '#7dd3fc', true)
            this.shake.shake('light')
          }
          break
        case 'feverStart':
          this.events.push({ type: 'fever' })
          break
        case 'feverDrop': {
          const amount = o.funds * this.sundayMult
          this.earn(amount)
          if (show) {
            this.floats.spawn(t('float.funds', { n: formatNumber(amount) }), o.x, GROUND_Y - 74, '#fde68a')
            this.particles.coins(o.x, GROUND_Y - 24, 3)
          }
          this.events.push({ type: 'coin' })
          break
        }
        case 'feverEnd': {
          const amount = o.funds * this.sundayMult
          this.earn(amount)
          if (o.won) {
            this.rollSkeleton(FEVER.fossilChance, o.x, show)
            this.rollUnique('fossil', o.x, show)
            this.rollInclusion(LAB.inclusionChance.vein, o.x, show)
          }
          this.toasts.push(t(o.won ? 'toast.feverWon' : 'toast.feverFled'), t(o.won ? 'toast.feverWonText' : 'toast.feverFledText', { f: formatNumber(amount), s: o.shards, n: this.expedition.state.amberShards, max: FEVER.shardsPerEgg }), '#fbbf24', 6)
          if (o.egg !== null) {
            const kept = this.incubator.addAmberEgg(o.egg)
            this.toasts.push(t('toast.amberEgg'), kept ? SPECIES[o.egg].name : t('toast.amberEggToDna'), '#f59e0b')
          }
          if (show && o.won) this.particles.goldenAura(o.x, GROUND_Y - 30, 40, 20)
          this.events.push({ type: o.won ? 'complete' : 'coin' })
          this.events.push({ type: 'progressChanged' })
          break
        }
        case 'report':
          // (L4·10) El consejo mira al Jefe que toca ahora (tras vencer ya puede ser el del nivel siguiente).
          o.report.tip = recommendUpgrade(this.team.state, this.expedition.state.stances, apexOf(this.expedition.biome, this.expedition.level), o.report.won)
          break
        case 'momentum':
          this.refreshSquad()
          if (show && o.n > 0) this.floats.spawn(t('float.momentum', { n: o.n }), this.specialistX(0), GROUND_Y - 92, '#fbbf24')
          break
        case 'charge':
          if (!this.expedition.event.site) this.events.push({ type: 'vocal', family: vocalFamily(this.expedition.event.species) })
          break
        case 'arrived':
          this.atPlace(o.kind, o.ref)
          break
        case 'heal':
          if (show) this.floats.spawn(`+${o.amount}`, this.specialistX(1), GROUND_Y - 70, '#86efac')
          break
        case 'destination': {
          // (L3·ajuste) Exploración del destino tras vencer al Jefe Apex.
          const name = t(DEST_NAME[o.kind])
          const x = Math.min(this.width - 60, this.expedition.lairX(this.expedition.explored) + DESTINATION.span[o.kind] / 2)
          const destFunds = o.funds * this.sundayMult
          this.earn(destFunds)
          this.floraClue(PLANT_HUNT.clues.destination)
          this.addResources(o.rations, o.wood, o.stone, x, show)
          this.toasts.push(t('toast.destExplored', { name }), t('toast.destLoot', { f: formatNumber(destFunds), r: o.rations * this.sundayMult, w: o.wood * this.sundayMult, s: o.stone * this.sundayMult }), '#fbbf24', 6)
          if (o.supply) {
            const free = FIELD_SUPPLY_IDS.filter((id) => this.supplies[id] < FIELD_SUPPLIES.max)
            const id = free[Math.floor(this.rng() * free.length)]
            if (id !== undefined) {
              this.supplies[id]++
              this.toasts.push(t('toast.destSupply'), t(SUPPLY_NAME[id]), '#a3e635', 5)
            } else if (this.works.recycle.mode !== 'off') {
              // (L4·77) No cabe ninguno más: se desmonta y vuelve como material.
              const m = salvageOf(FIELD_SUPPLY_IDS[Math.floor(this.rng() * FIELD_SUPPLY_IDS.length)] ?? 'lure')
              this.recovered(m.wood, m.stone, 0)
              this.toasts.push(t('toast.insured'), t('toast.insuredText', m), '#bef264', 5)
            }
          }
          if (o.egg !== null) {
            const kept = this.incubator.addAmberEgg(o.egg)
            this.toasts.push(t('toast.amberEgg'), kept ? SPECIES[o.egg].name : t('toast.amberEggToDna'), '#f59e0b')
          }
          // (L3·9/16) La exploración puede destapar una pieza fósil o, excavando, una inclusión.
          this.rollSkeleton(o.kind === 'pit' ? DESTINATION.pitSkeleton : LAB.skeletonChance.destination, x, show)
          if (o.kind !== 'nest') this.rollInclusion(o.kind === 'geode' ? DESTINATION.geodeInclusion : LAB.inclusionChance.excavation, x, show)
          this.destinationExtra(o.kind)
          if (show) this.particles.goldenAura(x, GROUND_Y - 20, 30, 16)
          this.events.push({ type: 'progressChanged' })
          break
        }
        case 'complete': {
          // (L3·5) Señuelo y Bengala de Extracción duran una expedición.
          useSupply(this.supplies, 'lure')
          useSupply(this.supplies, 'extraction')
          this.addResources(RESOURCES.level.rations, RESOURCES.level.wood, RESOURCES.level.stone, this.specialistX(0), show)
          this.handleWorld(this.worldEvents.stageDone())
          const levelFunds = o.funds * this.sundayMult
          this.earn(levelFunds)
          this.teamXp(o.xp)
          this.toasts.push(t('toast.expeditionDone', { biome: BIOMES[o.biome].name, level: o.level }), t('toast.expeditionReward', { n: formatNumber(levelFunds) }), '#a3e635', 5)
          this.onLevelComplete(o.biome, o.level)
          // Isla nueva al alcanzar sus expediciones (la Cuenca del Pérmico puede estar abierta desde antes).
          const total = totalCompleted(this.expedition.state)
          for (const b of BIOME_IDS) {
            if (BIOMES[b].unlockExpeditions !== total || !demoBiomeAllowed(b) || this.expedition.state.opened.includes(b) || (b === 'permian_basin' && this.expedition.state.permianOpen)) continue
            this.toasts.push(t('toast.biomeUnlocked'), BIOMES[b].name, isSea(b) ? '#22d3ee' : '#fb923c', 6)
          }
          // Salida terminada: lo recogido ya está en la base.
          this.unload()
          this.events.push({ type: 'complete' })
          this.events.push({ type: 'progressChanged' })
          break
        }
      }
    }
  }

  /** (L4·27) Hallazgo propio de cada destino nuevo. */
  private destinationExtra(kind: DestinationKind): void {
    const k = this.sundayMult
    if (kind === 'pit') {
      const n = DESTINATION.pitFossils * k
      this.contracts.state.fossils += n
      this.toasts.push(t('dest.pit'), t('toast.destPit', { n }), '#e7e5e4', 5)
    } else if (kind === 'tower') {
      const n = DESTINATION.towerMedals * k
      this.contracts.state.medals += n
      const s = this.expedition.state
      s.radar = Math.min(99, s.radar + DESTINATION.towerRadar)
      this.toasts.push(t('dest.tower'), t('toast.destTower', { n }), '#7dd3fc', 5)
    } else if (kind === 'geode') {
      const n = DESTINATION.geodeAmber * k
      this.lab.state.pureAmber = Math.min(99999, this.lab.state.pureAmber + n)
      this.toasts.push(t('dest.geode'), t('toast.destGeode', { n }), '#fbbf24', 5)
    } else if (kind === 'station') {
      this.teamXp(Math.round(EXPEDITION.completeXp * DESTINATION.stationXp * (1 + (this.expedition.level - 1) * 0.3)))
      if (this.weather.enabled) this.weather.forecast(this.weatherOptions())
      this.applyWeatherFx()
      this.toasts.push(t('dest.station'), t('toast.destStation', { w: t(`weather.${this.weather.kind}.name`) }), '#93c5fd', 5)
    } else if (kind === 'dock') {
      const pool = ALL_SPECIES.filter((s) => s.diet === 'swimmer')
      for (let i = 0; i < 2; i++) {
        const s = pool[Math.floor(this.rng() * pool.length)]
        if (!s) continue
        this.incubator.addDna(s.id, DESTINATION.dockDna * k)
        this.addGenome(s.id, DESTINATION.dockDna * k)
      }
      this.toasts.push(t('dest.dock'), t('toast.destDock', { n: DESTINATION.dockDna * 2 * k }), '#5eead4', 5)
    }
  }

  private onRescued(id: SpeciesId, rare: boolean, x: number, show: boolean): void {
    const def = SPECIES[id]
    this.album.rescued(id)
    this.contracts.add('rescue')
    this.daily('rescue', 1)
    this.teamXp(EXPEDITION.rescueXp)
    this.noteRescue()
    if (this.park.enclosure(id)) {
      // Especie repetida: muestra de ADN y donación de los visitantes (no se amontonan en el parque).
      const dna = Math.max(1, Math.round(def.dnaForEgg * EXPEDITION.duplicateDnaFraction))
      const funds = Math.round(EXPEDITION.duplicateFunds * this.expedition.level * this.sundayMult)
      this.incubator.addDna(id, dna)
      this.addGenome(id, dna)
      this.earn(funds)
      this.toasts.push(t('toast.duplicate', { name: def.name }), t('toast.duplicateReward', { dna, n: formatNumber(funds) }), '#5eead4')
      // (16) Un morfo raro siempre se queda en el santuario, aunque la especie ya esté.
      const morph = this.rollMorph(id)
      if (morph !== 'normal') this.welcomeMorph(id, morph, this.expedition.biome)
    } else {
      const morph = this.rollMorph(id)
      this.park.addDino(id, rare, morph, false, null, null, this.expedition.biome)
      this.session.species.push(id)
      if (morph !== 'normal') this.sealMorph(id, morph)
      this.toasts.push(t('toast.rescued'), t('toast.toPark', { name: def.name }), RARITY_COLOR[def.rarity], 5)
    }
    if (show) {
      this.floats.spawn(t('float.rescued'), x, GROUND_Y - 80, '#86efac', true)
      this.particles.bond(x, this.eventCenterY(id))
      this.shake.shake('light')
    }
    this.events.push({ type: 'rescue', species: id })
    this.events.push({ type: 'progressChanged' })
  }

  /** Cosecha de una isla del safari según su ambiente. */
  private harvest(env: WildEnv, x: number, show: boolean): void {
    const h = RESOURCES.harvest[env]
    // (L3·22) Taller: más recursos por parada.
    const k = 1 + SANCTUARY.workshopHarvest * this.park.state.workshop.harvest
    this.addResources(Math.round(h.rations * k), Math.round(h.wood * k), Math.round(h.stone * k), x, show)
  }

  /** Suma raciones, madera y piedra (con texto flotante si se ve). `bought` = compradas: sin Guardia Dominical. */
  addResources(rations: number, wood: number, stone: number, x: number, show: boolean, bought = false): void {
    const r = this.resources
    if (!bought) {
      rations *= this.sundayMult
      wood *= this.sundayMult
      stone *= this.sundayMult
      // (L5·29) Lo que llega de más por las líneas de suministro de la isla.
      if (this.carrying) {
        const b = this.expedition.biome
        rations += this.atlas.freight('rations', rations, b)
        wood += this.atlas.freight('wood', wood, b)
        stone += this.atlas.freight('stone', stone, b)
      }
      this.session.wood += wood
      this.session.stone += stone
      if (this.carrying) this.risk.gather(0, wood, stone)
      const tr = this.endgame.traverse
      if (this.touring) {
        tr.rations += rations
        tr.wood += wood
        tr.stone += stone
      }
    }
    const wasHungry = r.rations <= 0
    // (L4·17) El vehículo tiene un tope de raciones; lo que ya se llevaba de más no se pierde.
    if (rations > 0) {
      const before = r.rations
      r.rations = Math.max(before, Math.min(this.rationCap, before + rations))
      if (!bought) this.insure(rations - (r.rations - before))
      rations = r.rations - before
    }
    r.wood += wood
    r.stone += stone
    if (wasHungry && r.rations > 0) this.refreshSquad()
    if (show && rations + wood + stone > 0) {
      this.floats.spawn(t('float.resources', { r: rations, w: wood, s: stone }), x, GROUND_Y - 100, '#bef264')
    }
    this.events.push({ type: 'progressChanged' })
  }

  /** Compra raciones con fondos. */
  buyRations(): BuyResult {
    if (this.resources.rations >= this.rationCap) return 'max'
    if (!this.spend(RESOURCES.buyCost)) return 'funds'
    const before = this.resources.rations
    this.addResources(RESOURCES.buyAmount, 0, 0, 0, false, true)
    // (L4·77) Lo comprado no se recicla: los fondos no se cambian por madera.
    this.resources.bought += this.resources.rations - before
    return 'ok'
  }

  /** El escuadrón come mientras combate. */
  private eat(dt: number): void {
    const r = this.resources
    r.eatTimer += dt
    const every = RESOURCES.eatEvery * (1 + this.crewFx.thrift)
    if (r.eatTimer < every) return
    r.eatTimer -= every
    if (r.rations <= 0) return
    r.rations--
    if (r.bought > 0) r.bought--
    if (r.rations === 0) {
      this.toasts.push(t('toast.hungry'), t('toast.hungryText'), '#ef4444', 6)
      this.refreshSquad()
    }
  }

  /** (L4·70) ¿Ha descansado ya ese puesto? Si sí, empieza a contar otra vez. */
  private stationReady(station: number): boolean {
    // Quien espera la vuelta completa del Rover cobra siempre; el descanso solo frena los saltos a mano.
    if (this.safari.jumped && (this.stationRest[station] ?? 0) > this.played) return false
    this.stationRest[station] = this.played + (station < 2 ? SAFARI.labRest : SAFARI.museumRest)
    return true
  }

  /** (L4·70) Salta a otra isla del Safari. */
  safariJump(stop: SafariStop): boolean {
    this.safari.favorite = this.park.state.favorite
    return this.safari.jump(stop)
  }

  /** Tareas del safari: alimentar, revisión, foto y muestra de ADN junto a cada dinosaurio. */
  private handleSafari(list: readonly SafariOutcome[]): void {
    const show = this.mode === 'park' && !this.visit.on && !this.hidden
    const sx = this.safari.camX
    for (const o of list) {
      if (o.type === 'island') {
        const d0 = this.safari.dinos[0]
        if (show && d0 && d0.station < 0) this.events.push({ type: 'vocal', family: vocalFamily(d0.species) })
        // (L3·21) Parada panorámica ante un Alfa, un morfo o un individuo raro.
        const star = panoramaSubject(this.park, this.safari.islandSpecies)
        if (star) {
          const i = this.safari.dinos.findIndex((d) => d.station < 0 && d.species === star)
          if (i >= 0 && this.safari.panorama(i) && show) this.floats.spawn(t('float.panorama'), Math.round((this.safari.dinos[i]?.x ?? 0) - sx), GROUND_Y - 104, '#fef3c7')
        }
        continue
      }
      if (o.type === 'panorama') {
        const moment = momentOf('idle', this.weather.raining)
        this.album.photo(o.species, SANCTUARY.panoramaValue, moment, 3)
        this.contracts.add('photo')
        this.daily('photo', 1)
        if (show) {
          this.floats.spawn(t('float.panoramaShot'), Math.round(o.x - sx), GROUND_Y - 92, '#fde68a', true)
          this.events.push({ type: 'photo' })
        }
        continue
      }
      if ((o.type === 'museum' || o.type === 'lab') && !this.stationReady(o.station)) continue
      if (o.type === 'museum') {
        // (L3·17) Visita guiada: propina VIP y buena voluntad.
        const tip = Math.round(SANCTUARY.museumTip * this.park.state.level * (1 + 0.25 * this.lab.completeCount) * this.fundsMult * (1 + this.boons.tips))
        this.earn(tip)
        this.park.state.tips += tip
        this.park.state.goodwill += SANCTUARY.museumGoodwill
        if (show) {
          this.floats.spawn(t('float.museumTip', { n: formatNumber(tip) }), Math.round(o.x - sx), GROUND_Y - 86, '#fde68a')
          this.particles.goldenAura(o.x - sx, GROUND_Y - 30, 14, 10)
        }
        continue
      }
      if (o.type === 'harvest') {
        this.harvest(o.env, o.x - sx, show)
        continue
      }
      if (o.type === 'lab') {
        if (o.station === 0) {
          const egg = this.incubator.current
          if (egg) egg.progress += SAFARI.labEggSeconds
          if (show) this.floats.spawn(t('float.labEggs'), o.x - sx, GROUND_Y - 80, '#fde68a')
        } else {
          this.addResources(SAFARI.labRations, 0, 0, o.x - sx, show)
        }
        if (show) this.particles.goldenAura(o.x - sx, GROUND_Y - 30, 14, 10)
        continue
      }
      const tier = 1 + RARITIES.indexOf(SPECIES[o.species].rarity) * 0.5
      const x = o.x - sx
      const en = this.park.state.enclosures[o.species]
      switch (o.task) {
        case 'feed':
        case 'patrol':
        case 'repair':
        case 'checkup': {
          if (en) {
            en.welfare = Math.min(100, en.welfare + SAFARI.welfarePerTask)
            this.bonded(o.species, CareSystem.tend(en))
          }
          const funds = Math.round(SAFARI.fundsPerTask * tier * this.fundsMult)
          this.earn(funds)
          if (show) this.floats.spawn(t('float.funds', { n: formatNumber(funds) }), x - 20, GROUND_Y - 78, '#fde68a')
          break
        }
        case 'photo': {
          const moment = momentOf('idle', this.weather.raining)
          this.album.photo(o.species, SAFARI.photoValue, moment, photoStars(moment, this.goldenLight))
          this.contracts.add('photo')
          this.daily('photo', 1)
          this.onboard('clue')
          if (show) {
            this.floats.spawn(t('float.photo', { n: SAFARI.photoValue }), x, GROUND_Y - 90, '#fef3c7')
            this.events.push({ type: 'photo' })
          }
          break
        }
        case 'sample': {
          // (L3·22) Taller: probabilidad de doble muestra.
          const twice = this.rng() < SANCTUARY.workshopDna * this.park.state.workshop.dna ? 2 : 1
          const dna = Math.max(1, Math.round(SAFARI.dnaPerTask * tier * (1 + this.uniques.bonus('dna')))) * twice
          this.rollUnique('safari', x, show)
          this.incubator.addDna(o.species, dna)
          if (show) this.floats.spawn(t(twice > 1 ? 'float.dnaDouble' : 'float.dna', { n: dna }), x + 20, GROUND_Y - 66, twice > 1 ? '#fde047' : '#fbbf24', twice > 1)
          break
        }
      }
      if (show) this.particles.goldenAura(x, GROUND_Y - 30, 10, 8)
    }
  }

  // ---------------------------------------------------------------- (L5·8) visita a otra Reserva

  /** Lo que se ve de esta Reserva en su código. */
  parkCard(): ParkCard {
    return { crest: { ...this.livery.crest }, level: this.park.state.level, museum: this.museumMask, pens: showPens(this.park) }
  }

  /** Código para compartir; vacío si aún no hay recintos. */
  parkCode(): string {
    const card = this.parkCard()
    return card.pens.length > 0 ? encodePark(card) : ''
  }

  /** Con una contención en marcha el equipo no se puede ir. */
  get canVisit(): boolean {
    return !this.emergency.active && !this.resting
  }

  /** Lee un código y lleva al equipo allí. `false` si no es un código o no se puede salir ahora. */
  visitPark(text: string): boolean {
    const card = readPark(text)
    if (!card || !this.canVisit) return false
    this.setMode('park')
    this.visit.start(card, this.width)
    this.events.push({ type: 'modeChanged' })
    return true
  }

  /** De vuelta al Parque, tal como se dejó. */
  leaveVisit(): void {
    if (!this.visit.on) return
    this.visit.end()
    this.events.push({ type: 'modeChanged' })
  }

  /** El recorrido de la visita: se oye a los animales, y nada más. */
  private stepVisit(dt: number): void {
    for (const o of this.visit.update(dt)) {
      const d = this.visit.safari.dinos[0]
      if (o.type === 'island' && d && d.station < 0) this.events.push({ type: 'vocal', family: vocalFamily(d.species) })
    }
  }

  /** Recorrido del Rover que se está viendo: el de casa o el de la visita. */
  get tour(): SafariSystem {
    return this.visit.on ? this.visit.safari : this.safari
  }

  /** (L5·84) Al atardecer y con lluvia el Parque se contesta de recinto a recinto. En una emergencia, nadie canta. */
  private stepChoir(dt: number): void {
    if (this.mode !== 'park' || this.hidden || this.visit.on || this.emergency.active) {
      if (this.choir.singing) this.choir.stop()
      return
    }
    const c = this.choir.update(dt, this.park, this.dayNight.phase, this.weather.raining)
    if (c) this.events.push({ type: 'choir', part: c.part, pan: c.pan })
  }

  /** (L5·81) Familias que se oyen a lo lejos donde está la vista: las de la isla, las del Parque o, entre los pilares, quien vuela. */
  farVoices(): readonly VocalFamily[] {
    const park = this.mode === 'park'
    const place = park ? `park${Object.keys(this.park.state.enclosures).length}` : this.mineShown ? 'mine' : this.skyShown ? 'sky' : this.expedition.biome
    if (place !== this.farAt) {
      this.farAt = place
      const { biome } = this.expedition
      // Bajo tierra no llega nadie; en el Parque, los de tierra y aire (los de la laguna cantan bajo el agua).
      this.farList = place === 'mine' ? [] : farVoices(SPECIES_IDS.filter((id) => (park
        ? this.park.state.enclosures[id] !== undefined && SPECIES[id].diet !== 'swimmer'
        : appearsIn(SPECIES[id], biome) && (place !== 'sky' || SPECIES[id].diet === 'flyer'))))
    }
    return this.farList
  }

  /** (L5·86) Cómo viaja ahora el equipo de un piso a otro, si se está viendo. */
  get riding(): 'down' | 'up' | 'heli' | null {
    if (this.mode !== 'expedition' || this.hidden || this.resting) return null
    if (this.mineVisit.phase === 'ride') return this.mineVisit.sinking ? 'down' : 'up'
    return this.skyVisit.phase === 'ride' ? 'heli' : null
  }

  /**
   * (L5·87) Se conoce algo nuevo: pétalos (una especie) o gotas de ámbar (un esqueleto) sobre `x`, en px de escena. Nunca en calma ni
   * con la cinta mínima, y como mucho una cada pocos segundos. Devuelve si se ha visto algo.
   */
  celebrate(what: 'species' | 'skeleton', x: number): boolean {
    if (this.hidden || isCalm(this.settings) || this.settings.strip === 'mini' || this.visit.on || this.time - this.cheered < CELEBRATE.gap) return false
    this.cheered = this.time
    const off = this.mode === 'expedition' ? this.view.px : 0
    // La Tableta está en una punta de la barra: la lluvia se arrima hacia dentro para que caiga entera en la escena.
    const at = Math.max(CELEBRATE.spread, Math.min(this.width - CELEBRATE.spread, x)) + off
    const species = what === 'species'
    this.particles.petals(at, 62, CELEBRATE.spread, species ? PETALS : AMBER_DROPS, this.lowPower || this.softLight ? CELEBRATE.few : CELEBRATE.petals, species ? 'petal' : 'amber')
    return true
  }

  /** ¿Se ve ahora un recorrido en Rover? */
  get tourShown(): boolean {
    return this.mode === 'park' && (this.visit.on || this.settings.parkView === 'safari')
  }

  /** De px del parque a px de pantalla (la vista clásica sigue a la cámara; el Safari tiene la suya). */
  parkX(x: number): number {
    return this.settings.parkView === 'safari' ? x : x - this.park.camera.px
  }

  private handlePark(list: readonly ParkOutcome[]): void {
    for (const o of list) {
      if (o.type === 'incident') {
        this.toasts.push(t(INCIDENT_TITLE[o.kind]), t(INCIDENT_TEXT[o.kind], { name: SPECIES[o.species].name }), o.kind === 'breach' ? '#f87171' : '#fb923c', 6)
        this.events.push({ type: 'incident' })
      } else if (o.type === 'tip') {
        this.earn(o.amount)
        if (this.mode === 'park') this.floats.spawn(t('float.tip', { n: o.amount }), this.parkX(o.x), GROUND_Y - 46, '#fde68a')
      } else if (o.type === 'care') {
        this.cared(o)
      } else if (o.type === 'meal') {
        this.mealStage(o.stage, o.species, o.tips)
      } else if (o.type === 'guide') {
        this.earn(o.amount)
        if (this.mode === 'park') this.floats.spawn(t('float.tip', { n: o.amount }), this.parkX(o.x), GROUND_Y - 52, '#fde68a')
        this.events.push({ type: 'coin' })
      } else if (o.type === 'naturalEgg') {
        this.toasts.push(t('toast.naturalEgg'), SPECIES[o.species].name, '#fbbf24', 5)
      } else if (o.type === 'naturalHatch') {
        this.nestHatched(o.species)
        this.toasts.push(t('toast.naturalHatch'), SPECIES[o.species].name, '#86efac', 6)
        if (this.mode === 'park') this.particles.goldenAura(this.parkX(this.park.zoneCenter(o.species)), GROUND_Y - 16, 20, 12)
        this.events.push({ type: 'hatch', rare: false })
        this.events.push({ type: 'progressChanged' })
      } else {
        this.contracts.add('incident')
        this.earn(o.funds)
        if (this.mode === 'park') {
          const x = this.parkX(this.park.zoneCenter(o.species))
          this.floats.spawn(t(o.manual ? 'float.calmedManual' : 'float.calmedVet'), x, GROUND_Y - 70, '#5eead4')
          this.particles.bond(x, GROUND_Y - 30)
        }
        this.daily('incident', 1)
        this.events.push({ type: 'incidentResolved' })
      }
    }
  }

  /** (L5·41) Suena la campana de la Hora de Comida; al recogerlo todo, se cuenta lo que dejó el público. */
  private mealStage(stage: 'start' | 'end', id: SpeciesId, tips: number): void {
    if (stage === 'start') {
      this.toasts.push(t('toast.meal', { name: SPECIES[id].name }), t('toast.mealText', { n: MEAL.tips }), '#fdba74', 5)
      this.events.push({ type: 'tour' })
    } else if (tips > 0 && this.mode === 'park') this.floats.spawn(t('float.mealTips', { n: formatNumber(tips) }), this.parkX(this.park.zoneCenter(id)), GROUND_Y - 70, '#fdba74', true)
    this.events.push({ type: 'progressChanged' })
  }

  /** (L5·50) Puertas Abiertas: guirnaldas y más visitantes al subir de nivel el Parque o abrir un capítulo de la Crónica. */
  private openDoors(): void {
    if (this.park.speciesCount === 0) return
    this.park.openDoors()
    this.toasts.push(t('toast.openDoors'), t('toast.openDoorsText', { m: Math.round(OPEN_DAYS.seconds / 60) }), '#f9a8d4', 6)
  }

  // ---------------------------------------------------------------- emergencias de contención

  /** Lo que necesita la emergencia de este paso (objeto reutilizado). */
  private emergencyContext(): EmergencyStep {
    const c = this.emergencyStep
    c.stats = this.expedition.squad.stats
    c.level = this.expedition.level
    c.biome = this.expedition.biome
    c.stances = this.expedition.state.stances
    c.leader = this.team.leader
    c.autoUltimate = this.expedition.state.autoUltimate
    c.storm = this.weather.enabled && this.weather.kind === 'storm'
    c.blocked = this.hidden || isCalm(this.settings) || this.expedition.raid !== null || this.visit.on
    return c
  }

  /** ¿Se está viendo la contención en la franja? */
  get emergencyShown(): boolean {
    return this.emergency.active && this.parkShown
  }

  /** Cómo de apretada está la escena que se ve, para la música: la contención del Parque manda si se está mirando. */
  get scenePulse(): Readonly<CombatPulse> {
    const e = this.emergency
    if (!this.emergencyShown) return this.expedition.pulse
    const p = this.emergencyPulse
    p.squadHp = e.squad.hp / Math.max(1, e.squad.stats.maxHp)
    p.bossHp = e.foe.hp / Math.max(1, e.foe.maxHp)
    p.unleashed = e.foe.rallied || e.foe.charge >= 0
    p.destination = e.phase === 'sedated' || e.phase === 'return'
    return p
  }

  /** Suena la música de pelea: contención a la vista, o un Apex de la Arena. */
  get realCombat(): boolean {
    return this.emergencyShown || (this.expedition.station === 'containment' && this.expedition.isBossWave)
  }

  /** Hay una contención en marcha y desde aquí no se ve: el HUD ofrece ir (nunca en una reunión ni en Pacífico). */
  get emergencyAway(): boolean {
    if (!this.emergency.active || isCalm(this.settings)) return false
    const x = this.parkX(this.emergency.foe.x)
    return !this.parkShown || x < 0 || x > this.width
  }

  /** Se está viendo el Parque (y no el Safari ni la expedición). */
  private get parkShown(): boolean {
    return this.mode === 'park' && this.settings.parkView === 'classic' && !this.hidden && !this.visit.on
  }

  /** Alto del centro del animal fugado, en la franja. */
  get fugitiveY(): number {
    const id = this.emergency.foe.species
    return SPECIES[id].diet === 'swimmer' ? (DISTRICTS.surface + DISTRICTS.bed) / 2 : this.eventCenterY(id)
  }

  /** x en pantalla del especialista que ocupa la posición `slot` en la contención. */
  emergencyX(slot: number): number {
    const id = this.formation()[slot]
    const r = this.response
    return Math.round(this.parkX(id !== undefined && r.on ? r.cast.of(id).x : this.emergency.teamX - slot * CONTAINMENT_EMERGENCY.stage.spacing))
  }

  private handleEmergency(list: readonly EmergencyOutcome[]): void {
    if (list.length === 0) return
    const foe = this.emergency.foe
    const show = this.emergencyShown
    const x = Math.round(this.parkX(foe.x))
    const y = this.fugitiveY
    const team = this.emergencyX(0)
    for (const o of list) {
      switch (o.type) {
        case 'alert':
          this.toasts.push(t(o.drill ? 'toast.drill' : 'toast.escape'), t(o.drill ? 'toast.drillText' : 'toast.escapeText', { name: SPECIES[o.species].name, tool: t(`rig.${rigOf(o.species)}.name`) }), o.drill ? '#fbbf24' : '#f87171', 6)
          this.events.push({ type: 'emergency', stage: 'alert' })
          this.events.push({ type: 'vocal', family: vocalFamily(o.species) })
          if (o.drill || this.settings.autoFocusEmergency) this.goToEmergency(!o.drill)
          break
        case 'engage':
          if (show) this.events.push({ type: 'emergency', stage: 'engage' })
          break
        case 'hit': {
          if (!show || !(o.crit || o.onSquad || o.amount >= 10)) break
          const jitter = (this.time * 53 % 20) - 10
          if (o.onSquad) this.floats.spawn(formatNumber(o.amount), team, GROUND_Y - 66, '#fda4af', o.crit)
          else this.floats.spawn(formatNumber(o.amount), x + jitter, y - 24 - (this.time * 37 % 14), o.effect > 0 ? '#86efac' : o.effect < 0 ? '#94a3b8' : o.crit ? '#fde047' : '#f8fafc', o.crit)
          if (o.crit) {
            this.shake.shake('light')
            if (!o.onSquad) this.events.push({ type: 'emergency', stage: 'dart' })
          }
          break
        }
        case 'miss':
          if (show) this.floats.spawn(t('float.miss'), team, GROUND_Y - 80, '#94a3b8')
          break
        case 'charge':
          this.events.push({ type: 'vocal', family: vocalFamily(foe.species) })
          break
        case 'landed':
          if (show) this.shake.shake('medium')
          break
        case 'adrenaline':
          if (show) {
            this.floats.spawn(t('float.adrenalineShield'), x, y - 44, '#7dd3fc', true)
            this.particles.puff(x, y, ['#7dd3fc', '#e0f2fe'], 10, 8)
          }
          this.events.push({ type: 'vocal', family: vocalFamily(foe.species) })
          break
        case 'deepSedation':
          if (show) this.floats.spawn(t('float.deepSedation'), x, y - 44, '#a7f3d0', true)
          break
        case 'overload':
          if (show) this.floats.spawn(t('float.overload', { n: formatNumber(o.amount) }), x, y - 44, '#67e8f9', true)
          break
        case 'heal':
          if (show) this.floats.spawn(`+${o.amount}`, this.emergencyX(1), GROUND_Y - 70, '#86efac')
          break
        case 'ultimate':
          if (show) {
            this.floats.spawn(t(`ult.${o.id}.name`), team, GROUND_Y - 96, SPECIALIST_COLOR[o.id], true)
            this.shake.shake('light')
            this.events.push({ type: 'emergency', stage: 'ultimate' })
          }
          break
        case 'rig':
          if (show) {
            this.floats.spawn(t(`rig.${o.kind}.name`), x, y - 52, '#fde68a', true)
            this.events.push({ type: 'emergency', stage: o.kind })
          }
          break
        case 'bounce':
          if (show) {
            this.floats.spawn(t('float.bounce'), x, y - 44, '#fde047', true)
            this.particles.puff(x - DISTRICTS.landHalf[SPECIES[foe.species].size], GROUND_Y - 34, ['#fde68a', '#fbbf24'], 8, 8)
            this.shake.shake('light')
            this.events.push({ type: 'emergency', stage: 'bounce' })
          }
          break
        case 'backup':
          this.toasts.push(t('toast.drones'), t('toast.dronesText'), '#7dd3fc', 5)
          this.events.push({ type: 'emergency', stage: 'backup' })
          break
        case 'sedated':
          if (show) {
            this.floats.spawn(t('float.sedated'), x, y - 48, '#a7f3d0', true)
            this.particles.goldenAura(x, GROUND_Y - 24, 26, 14)
            this.shake.shake('light')
            this.events.push({ type: 'emergency', stage: 'sedated' })
          }
          break
        case 'resolved':
          this.settleEmergency(o, x, show)
          break
      }
    }
  }

  /** Vuelve a su recinto: se cobra (todo, o la recompensa base si acudieron los drones) y se repara el perímetro. */
  private settleEmergency(o: Extract<EmergencyOutcome, { type: 'resolved' }>, x: number, show: boolean): void {
    const C = CONTAINMENT_EMERGENCY
    const base = C.funds.base * (1 + C.funds.perLevel * (this.park.state.level - 1)) + this.fundsPerMinute() * C.funds.minutes
    const part = (o.won ? 1 : C.funds.backup) * (o.drill ? C.drill.rewards : 1)
    const funds = Math.round(base * part * (o.manual ? 1 + C.manual.funds : 1))
    this.earn(funds)
    this.teamXp(Math.round((C.xp.base + C.xp.perLevel * this.emergency.level) * part))
    const name = SPECIES[o.species].name
    if (!o.drill) {
      this.park.state.goodwill += o.won ? C.goodwill.contained : C.goodwill.backup
      this.park.state.incidentsResolved++
      this.contracts.add('incident')
      this.daily('incident', 1)
      if (o.won) this.park.reinforce(o.species)
      // (L5·25) Mínimo Estrés: vuelve a casa mejor de lo que salió. Estudio de Adrenalina: siempre hay muestras, y más.
      const how = this.emergency.state.protocol
      if (how === 'gentle') {
        const e = this.park.enclosure(o.species)
        if (e) e.welfare = Math.min(100, e.welfare + PROTOCOL.gentleWelfare)
      }
      if (o.manual || how === 'study') {
        const dna = Math.round((C.manual.dna[RARITIES.indexOf(SPECIES[o.species].rarity)] ?? 0) * (how === 'study' ? PROTOCOL.studyDna : 1))
        this.incubator.addDna(o.species, dna)
        this.addGenome(o.species, dna)
        this.contracts.add('dna', dna)
        if (show) this.floats.spawn(t('float.dna', { n: dna }), x, GROUND_Y - 46, '#fbbf24')
      }
    }
    const f = formatNumber(funds)
    if (o.drill) this.toasts.push(t(o.won ? 'toast.drillWon' : 'toast.drillBackup'), t('toast.drillDone', { f, s: Math.round(o.seconds) }), '#fbbf24', 6)
    else this.toasts.push(t(o.won ? 'toast.contained' : 'toast.containedBackup'), t(o.won ? 'toast.containedText' : 'toast.containedBackupText', { name, f }), '#86efac', 7)
    if (show) {
      this.floats.spawn(t('float.funds', { n: f }), x, GROUND_Y - 74, '#fde68a')
      this.particles.coins(x, GROUND_Y - 24, 6)
      this.particles.bond(x, GROUND_Y - 34)
    }
    this.events.push({ type: 'emergency', stage: 'resolved' })
    this.events.push({ type: 'progressChanged' })
    // Lo que la emergencia cambió sola vuelve a su sitio.
    if (this.emergencySafari) this.settings.parkView = 'safari'
    if (this.emergencyParked && this.mode === 'park') this.setMode('expedition')
    this.emergencyParked = this.emergencySafari = false
  }

  /** Un clic en la alerta: al Parque, delante de la fuga. `auto`: lo hace el juego solo, y luego vuelve. */
  goToEmergency(auto = false): boolean {
    const id = this.emergency.escaped
    if (id === null) return false
    if (this.mode !== 'park') {
      this.emergencyParked = auto
      this.setMode('park')
    } else if (!auto) this.emergencyParked = false
    if (this.settings.parkView === 'safari') {
      this.settings.parkView = 'classic'
      this.emergencySafari = true
    }
    this.park.watch(this.emergency.foe.standX - CONTAINMENT_EMERGENCY.stage.gap)
    return true
  }

  /** ¿Algo impide un Simulacro de Contención ahora? */
  drillBlock(): DrillBlock | null {
    return this.emergency.drillBlock(this.park, this.emergencyContext().blocked)
  }

  /** (L5·25) Con qué criterio se responde a las fugas. */
  setProtocol(id: ProtocolId): void {
    this.emergency.state.protocol = id
  }

  /** Simulacro de Contención pedido desde el Parque. */
  startDrill(): boolean {
    if (this.drillBlock() !== null) return false
    this.handleEmergency(this.emergency.startDrill(this.park, this.emergencyContext()))
    return this.emergency.active
  }

  /** Clic en el animal fugado: bloquea su golpe o apoya al equipo. */
  private assistEmergency(): void {
    if (!this.team.tryImpulse()) return
    const e = this.emergency
    const r = e.assist(this.emergencyContext())
    this.handleEmergency(e.clicked)
    const x = Math.round(this.parkX(e.foe.x))
    if (r === 'parry') {
      this.floats.spawn(t('float.parry'), x, this.fugitiveY - 44, '#fde047', true)
      this.floats.spawn(t('float.adrenaline'), this.emergencyX(0), GROUND_Y - 104, '#fb7185', true)
      this.particles.puff(x, this.fugitiveY, ['#fde047', '#fef3c7'], 10, 8)
      this.shake.shake('light')
    } else if (r === 'boost') this.particles.puff(x, GROUND_Y - 8, ['#a3e635', '#fef3c7'], 5, 4)
  }

  /** (Extra·5) Un animal ha recibido lo que pedía (a mano o del cuidador) o ha dado su regalo. */
  private cared(o: CareOutcome): void {
    const x = this.parkX(o.x)
    const y = Math.max(52, this.walkerCenterY(o.walker) - 34)
    if (o.kind === 'gift') {
      // El regalo es el mismo llegue quien llegue; a mano, doble.
      const tier = 1 + RARITIES.indexOf(SPECIES[o.species].rarity) * 0.5
      const dna = Math.max(1, Math.round(CARE.giftDna * tier * (o.manual ? 1 : 0.5)))
      this.incubator.addDna(o.species, dna)
      this.floats.spawn(t('float.careGift', { n: dna }), x, y, '#fbbf24', true)
    }
    if (o.manual) {
      const tip = Math.max(CARE.tipMin, Math.round(this.fundsPerMinute() * CARE.tipMinutes))
      this.earn(tip)
      this.daily('care', 1)
      if (o.kind !== 'gift') this.floats.spawn(o.loved ? t('float.careLoved') : t('float.care', { n: formatNumber(tip) }), x, y, o.loved ? '#f9a8d4' : '#fde68a', o.loved)
      this.particles.puff(x, y + 26, ['#fda4af', '#fb7185', '#fef3c7'], 8, 8)
    }
    this.bonded(o.species, o.level)
  }

  /** Aviso de un nivel nuevo de vínculo, con lo que trae. */
  private bonded(id: SpeciesId, level: number): void {
    if (level <= 0) return
    const name = this.park.nickname(id) ?? SPECIES[id].name
    this.toasts.push(t('toast.bond', { name, n: level, max: MAX_BOND }), t(`bond.perk${bondStep(level)}`, BOND_PERK), '#f9a8d4', 7)
    this.events.push({ type: 'progressChanged' })
  }

  /** (L5·34) Al empezar el día (o al abrir el juego), los aniversarios que tocan: un solo aviso para todos. */
  private feastSecond(day: number): void {
    const list = this.park.newDay(day)
    const top = list.reduce<(typeof list)[number] | null>((a, b) => (!a || (b.months % 12 === 0) > (a.months % 12 === 0) || ((b.months % 12 === 0) === (a.months % 12 === 0) && b.months > a.months) ? b : a), null)
    if (!top) return
    const full = top.months % 12 === 0
    const n = full ? top.months / 12 : top.months
    const time = t(full ? (n === 1 ? 'ui.life.year' : 'ui.life.years') : n === 1 ? 'ui.life.month' : 'ui.life.months', { n })
    const name = this.park.nickname(top.species) ?? SPECIES[top.species].name
    this.toasts.push(t('toast.feast'), list.length === 1 ? t('toast.feastOne', { name, time, b: full ? LIFE.year : LIFE.month }) : t('toast.feastMany', { n: list.length, name, time }), '#fbbf24', 8)
    this.events.push({ type: 'complete' })
    for (const f of list) this.bonded(f.species, f.level)
  }

  /** Una cría nacida en su nido. */
  private nestHatched(id: SpeciesId): void {
    this.album.hatched(id)
    this.contracts.add('hatch')
    this.session.hatched++
    this.dayLog.add(this.today, 'hatched')
  }

  /** Lo que sale de la incubadora. `away`: nacieron sin nadie delante (sin aviso por cría ni racha). Devuelve las crías. */
  private handleIncubator(list: readonly IncubatorOutcome[], away = false): readonly SpeciesId[] {
    if (list.length === 0) return NO_SPECIES
    const born: SpeciesId[] = []
    for (const o of list) {
      if (o.type === 'rareSecured') {
        this.toasts.push(t('toast.rareSecured'), SPECIES[o.species].name, '#c084fc')
        continue
      }
      if (o.type === 'crystalSecured') {
        this.toasts.push(t('toast.crystalSecured'), t('toast.crystalSecuredText', { name: SPECIES[o.species].name }), '#fde68a', 8)
        this.events.push({ type: 'complete' })
        continue
      }
      this.album.hatched(o.species)
      this.contracts.add('hatch')
      this.session.hatched++
      this.dayLog.add(this.today, 'hatched')
      this.daily('hatch', 1)
      // (15) Los nacidos en la incubadora llegan como cría; (16) pueden traer morfo.
      // (L5·4) De una pareja elegida, antes de la tirada corriente, lo que hereda de sus progenitores.
      const odds = o.pair ? inheritOdds(o.pair[0], o.pair[1]) : null
      const morph: MorphId = o.crystal ? 'amber_crystal' : (odds && pickInherited(odds.morphs, this.rng())) ?? this.rollMorph(o.species, o.catalyst, true)
      // (L4·52) Incubado con el clima de otra isla: a veces nace adaptado a él.
      const wants = regionFor(o.species, this.lab.state.chamber)
      const handed = odds && pickInherited(odds.regions, this.rng())
      // (L5·52) Un Suero de Adaptación solo se gasta en un huevo que pueda adaptarse.
      const region = handed ?? (wants && this.rng() < MORPHS.regionChance + (this.lab.takeSerum() ? SPARES.region : 0) ? wants : null)
      this.park.addDino(o.species, o.rare, morph, true, region, o.pair)
      if (morph !== 'normal') this.sealMorph(o.species, morph)
      if (region) {
        const isNew = this.album.region(o.species, REGION_IDS.indexOf(region))
        this.toasts.push(t(isNew ? 'toast.regionNew' : 'toast.region'), t('toast.morphText', { name: SPECIES[o.species].name, morph: regionName(region) }), '#93c5fd', 6)
      }
      born.push(o.species)
      if (away) {
        if (o.rare) this.toasts.push(t('toast.hatchedRare'), SPECIES[o.species].name, '#c084fc', 6)
        this.events.push({ type: 'progressChanged' })
        continue
      }
      this.noteRescue()
      this.toasts.push(t(o.rare ? 'toast.hatchedRare' : 'toast.hatched'), SPECIES[o.species].name, o.rare ? '#c084fc' : '#fbbf24', 6)
      if (this.mode === 'park') this.particles.goldenAura(70, GROUND_Y - 20, 30, 16)
      this.events.push({ type: 'hatch', rare: o.rare })
      this.events.push({ type: 'progressChanged' })
    }
    return born
  }

  /** (18) ADN al genoma: avisa al cruzar un tier de pureza. */
  private addGenome(id: SpeciesId, samples: number): void {
    const tier = this.genome.addDna(id, samples)
    if (tier > 0) {
      const slot = tier === GENOME.slot1 || tier === GENOME.slot2 || tier === GENOME.slot3
      this.toasts.push(t('toast.genomeTier', { n: tier }), t(slot ? 'toast.genomeSlot' : 'toast.genomeTierText', { name: SPECIES[id].name }), '#a78bfa', 5)
    }
  }

  /** Probabilidad de que un huevo de esa especie nazca con morfo (para la tirada y para la Tableta). */
  morphChance(id: SpeciesId, catalyst = false, hatching = true): number {
    const base = MORPHS.chance * (this.genome.purity(id) >= MORPHS.purityTier ? MORPHS.purityMult : 1) * (catalyst ? LAB.catalystMult : 1) * (1 + this.treeFx.morph)
    // (L4·58) La Resonancia Genética suma sus puntos solo a los huevos.
    return Math.min(1, base + (hatching && this.lab.resonating ? LAB.resonanceMorph : 0))
  }

  /** (16) Tirada de morfo (más probable con pureza genómica del 25 %). El mítico no sale aquí. */
  private rollMorph(id: SpeciesId, catalyst = false, hatching = false): MorphId {
    // (L5·27) De guardia nocturna, el Plumaje Luminoso (el último de la lista) sale un 20 % más; los demás, igual.
    const glow = !hatching && this.expedition.state.nightWatch ? NIGHT_WATCH.morph : 0
    if (this.rng() >= this.morphChance(id, catalyst, hatching) * (1 + glow / COMMON_MORPHS.length)) return 'normal'
    // (L3·11) Con catalizador, el morfo sale entre los que aún faltan en el Álbum.
    const seen = this.album.state.entries[id].morphs & COMMON_MORPH_MASK
    const missing = catalyst ? COMMON_MORPHS.length - bits(seen) : 0
    if (missing > 0) {
      let k = Math.floor(this.rng() * missing)
      for (let i = 0; i < COMMON_MORPHS.length; i++) {
        if (seen & (1 << i) || k-- > 0) continue
        return COMMON_MORPHS[i] ?? 'albino'
      }
    }
    return COMMON_MORPHS[Math.min(COMMON_MORPHS.length - 1, Math.floor(this.rng() * (COMMON_MORPHS.length + glow)))] ?? 'albino'
  }

  private sealMorph(id: SpeciesId, morph: MorphId): void {
    const isNew = this.album.morph(id, SPECIAL_MORPHS.indexOf(morph))
    this.toasts.push(t(isNew ? 'toast.morphNew' : 'toast.morph'), t('toast.morphText', { name: SPECIES[id].name, morph: t(`morph.${morph}`) }), '#f0abfc', 6)
  }

  private welcomeMorph(id: SpeciesId, morph: MorphId, from: Origin): void {
    this.park.addDino(id, false, morph, false, null, null, from)
    this.sealMorph(id, morph)
  }

  /** (18) Activa o quita un rasgo genómico. */
  toggleTrait(id: SpeciesId, trait: TraitId): boolean {
    const ok = this.genome.toggle(id, trait)
    if (ok) this.events.push({ type: 'progressChanged' })
    return ok
  }

  /** (L4·53) Guarda los rasgos de una especie en un hueco del Banco de Semillas. */
  bankTraits(slot: number, id: SpeciesId): boolean {
    const ok = this.lab.store(slot, this.genome.state[id].traits)
    if (ok) this.events.push({ type: 'progressChanged' })
    return ok
  }

  clearBank(slot: number): void {
    if (slot < 0 || slot >= LAB.bankSlots) return
    this.lab.state.bank[slot] = null
    this.events.push({ type: 'progressChanged' })
  }

  /** (L4·53) ¿Se le puede aplicar una combinación guardada? (genoma al 100 %) */
  canApplyBank(id: SpeciesId): boolean {
    return this.genome.purity(id) >= 100
  }

  /** Aplica una combinación guardada a una especie con el genoma completo. */
  applyBank(slot: number, id: SpeciesId): boolean {
    const set = this.lab.state.bank[slot]
    if (!set || !this.canApplyBank(id) || !this.genome.apply(id, set)) return false
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** Especies con el genoma completo que aún no han elegido ningún rasgo: las que rellena el Banco de un clic. */
  bankTargets(out: SpeciesId[]): SpeciesId[] {
    out.length = 0
    for (const id of SPECIES_IDS) if (this.canApplyBank(id) && this.genome.state[id].traits.length === 0) out.push(id)
    return out
  }

  /** (F3·27) Recompensas del terreno interactivo. */
  /** Los parajes se ven (y se pueden tocar) con el paisaje completo. */
  get landmarksShown(): boolean {
    return this.settings.viewMode !== 'focus' && this.settings.sceneryMode === 'full' && this.expedition.raid === null
  }

  /** El equipo pasa por un paraje: toma muestras y, si no se conocía, queda anotado en el Atlas. */
  private meetLandmark(s: LandmarkSpot | null): void {
    if (!s) return
    if (isWonder(s.kind)) {
      this.meetWonder(s)
      return
    }
    const b = this.expedition.biome
    this.floraClue(PLANT_HUNT.clues.landmark)
    const first = this.atlas.discover(b, s.bit)
    const id = this.sampleLandmark(s, first ? LANDMARK.foundDna : LANDMARK.dna, first ? LANDMARK.foundFunds : LANDMARK.funds, LANDMARK.traces)
    // (L5·26) Con la isla ya cartografiada, el equipo dibuja por su cuenta los que falten.
    if (!first && this.atlas.sectors(b) >= SECTORS) this.sketchLandmark(s)
    if (!first) return
    const n = this.atlas.landmarks(b)
    this.toasts.push(t('toast.landmark', { name: t(`landmark.${s.kind}`) }), t('toast.landmarkText', { species: SPECIES[id].name, n, max: LANDMARKS_PER_BIOME }), '#fcd34d', 5)
    if (n === LANDMARKS_PER_BIOME) {
      this.gainSamples(id, LANDMARK.setDna)
      this.toasts.push(t('toast.landmarkSet', { biome: BIOMES[b].name }), t('toast.landmarkSetText', { n: LANDMARK.setDna }), '#fbbf24', 7)
      this.events.push({ type: 'complete' })
    }
    this.events.push({ type: 'progressChanged' })
  }

  /** La maravilla de la isla: la primera vez se celebra; las demás es un paraje más, el mejor. */
  private meetWonder(s: LandmarkSpot): void {
    const first = this.atlas.behold(this.expedition.biome)
    const id = this.sampleLandmark(s, first ? WONDER.dna : LANDMARK.dna, first ? WONDER.funds : LANDMARK.funds, LANDMARK.traces)
    if (!first || !isWonder(s.kind)) return
    this.teamXp(WONDER.xp * this.expedition.level)
    if (this.mode === 'expedition' && !this.hidden) this.particles.goldenAura(Math.round(s.x + s.w / 2), GROUND_Y - 40, 40, 18)
    this.toasts.push(t('toast.wonder', { name: t(`wonder.${s.kind}`) }), t(`wonder.${s.kind}.text`), '#fde047', 9)
    if (this.atlas.wonders() === PLAYABLE_BIOMES.length) {
      this.gainSamples(id, WONDER.allDna)
      this.toasts.push(t('toast.wonderAll'), t('toast.wonderAllText', { n: WONDER.allDna }), '#fbbf24', 9)
    }
    this.events.push({ type: 'complete' })
    this.events.push({ type: 'progressChanged' })
  }

  /** Clave del nombre de la maravilla de la isla en curso; mientras no se ha visto, no se dice cuál es. */
  get wonderKey(): TranslationKey {
    const ex = this.expedition
    return this.atlas.state.wonders[ex.biome] ? sightKey(ex.island.wonder.kind) : 'ui.atlas.wonderUnknown'
  }

  /** Centro en pantalla del distintivo de un paraje. */
  pinX(s: LandmarkSpot): number {
    return LandmarkTrail.pinX(s, this.expedition.sign.x)
  }

  /** El equipo ha llegado al sitio al que se le mandó. */
  private atPlace(kind: TripKind, ref: number): void {
    const show = this.mode === 'expedition' && !this.hidden
    if (kind === 'mark') {
      const s = this.trail.spots.find((q) => q.serial === ref)
      if (!s) return
      if (!s.passed) {
        s.passed = true
        this.meetLandmark(s)
      }
      this.studyLandmark(s)
    } else if (kind === 'harbor') {
      // Junto al barco hay botiquín, agua y sombra: se sigue con todas las fuerzas.
      const hp = Math.round(this.expedition.squad.heal(1, 'vet', true))
      if (show && hp > 0) this.floats.spawn(`+${hp}`, this.specialistX(1), GROUND_Y - 70, '#86efac')
      if (show) this.floats.spawn(t('float.harborRest'), this.specialistX(0), GROUND_Y - 92, '#a7f3d0', true)
    } else if (kind === 'mine') this.mineVisit.enter(this.expedition.biome, this.expedition.island.seed, this.mineMouth, this.width, ref !== MINE_AUTO, ref)
    else if (kind === 'vein' || kind === 'lookout') {
      this.forkDue = !this.fork.spent(kind, ref)
      this.forkShots = 0
      this.forkHit = this.deckWait = 0
      if (!this.forkDue) this.expedition.hold(JOURNEY.visit)
    } else if (kind === 'sky') this.skyVisit.enter(this.expedition.biome, this.expedition.island.seed, this.skyPad, this.width, ref !== MINE_AUTO, ref)
  }

  // ---------------------------------------------------------------- la mina

  /** Dónde está el pozo de la mina en la ventana. */
  get mineMouth(): number {
    const ex = this.expedition
    return nearest(ex.island.mineX, ex.pos) - ex.distance
  }

  /** El subsuelo de la isla en curso (null si aún no ha bajado nadie). */
  get mineField(): MineField | null {
    const ex = this.expedition
    const i = this.mine.islands[ex.biome]
    return i && i.seed === ex.island.seed ? this.mineVisit.fieldOf(ex.biome, ex.island.seed) : null
  }

  /** ¿Se está viendo el subsuelo? */
  get mineShown(): boolean {
    return this.mode === 'expedition' && !this.hidden && !this.resting && this.mineVisit.below
  }

  /** Un paso de la mina: la bajada en curso o, si no hay nadie abajo, si toca entrar al pasar por delante. */
  private stepMine(dt: number): void {
    const v = this.mineVisit
    const ex = this.expedition
    const m = this.mine
    if (m.wait > 0) m.wait -= dt
    if (this.mineHoverLeft > 0) this.mineHoverLeft -= dt
    const trip = ex.trip
    if (!v.on) {
      // De camino, el encuentro siguiente ya está preparado: lo que cuenta es que no haya empezado.
      if (!m.auto || m.wait > 0 || !ex.canOrder || ex.ordered || trip.on || !ex.leg.on || ex.event.active || ex.exploring) return
      const x = ex.island.mineX - ISLAND.mine.stand
      const way = nearest(x, ex.pos) - ex.pos
      if (way > 0 && way < ISLAND.mine.notice) ex.visit('mine', x, MINE_AUTO)
      return
    }
    // Una incursión, otra isla u otro mundo se los llevan a otra parte.
    if (ex.raid !== null || !trip.on || !trip.there || trip.kind !== 'mine' || v.field?.isle.seed !== ex.island.seed) {
      v.stop()
      return
    }
    ex.hold(1)
    const seen = this.mode === 'expedition' && !this.hidden
    // Si se estaba mirando otro sitio de la isla, la vista vuelve para bajar con ellos.
    if (seen && this.view.away && v.phase === 'ride' && !v.below) this.view.home(this.width)
    const x = v.view.px
    const y = v.view.py
    v.update(dt, seen ? this.cast : null, this.formation(), this.width)
    if (seen && v.on) {
      this.particles.scroll(v.view.px - x, v.view.py - y)
      this.floats.scroll(v.view.px - x, v.view.py - y)
    }
    this.payMine()
    if (v.on) return
    m.wait = MINE.auto.every
    ex.hold(0.5)
    this.events.push({ type: 'progressChanged' })
  }

  /** Lo que ha pasado abajo: se paga, se anuncia y suena. */
  private payMine(): void {
    const v = this.mineVisit
    const m = this.mine
    const lv = this.expedition.level
    const rate = lv * (1 + this.uniques.bonus('funds'))
    const show = this.mineShown
    // Con mejores lámparas se ven muestras que antes se quedaban en la roca.
    const samples = (n: number): number => Math.round(n * (1 + MINE.tools.lamp * m.tools.lamp))
    for (const e of v.out) {
      const at = 'x' in e ? Math.round(e.x - v.view.x) : 0
      const y = 'y' in e ? Math.round(e.y - v.view.y) + GROUND_Y : 0
      switch (e.type) {
        case 'hit':
        case 'dug': {
          const big = e.type === 'dug'
          if (big) this.mineXp += MINE.xp.tile * lv
          if (show) {
            this.particles.chips(at - v.side * 8, y, e.what === 1 ? AMBER_CHIPS : e.what === 2 ? BONE_CHIPS : ROCK_CHIPS[e.rock] ?? BONE_CHIPS, big ? 7 : 3, -v.side)
            this.events.push({ type: 'mine', what: big ? 'break' : 'pick' })
          }
          if (!big || (e.what !== 1 && e.what !== 2)) break
          const amber = e.what === 1
          const funds = Math.round((amber ? MINE.funds.amber : MINE.funds.bone) * rate)
          const id = this.trackedSpecies()
          this.earn(funds)
          if (!amber) {
            const n = Math.floor(MINE.dna.bone * (1 + MINE.tools.lamp * m.tools.lamp) + this.rng())
            this.incubator.addDna(id, n)
            this.contracts.add('dna', n)
            break
          }
          this.gainSamples(id, samples(MINE.dna.amber))
          this.rollInclusion(LAB.inclusionChance.fossil, at, show)
          if (!show) break
          this.floats.spawn(t('float.dna', { n: samples(MINE.dna.amber) }), at, y - 14, '#fbbf24', true)
          this.particles.dnaSparkle(at, y)
          this.events.push({ type: 'mine', what: 'gem' })
          break
        }
        case 'ore': {
          const [lo, hi] = MINE.pieces
          // La vagoneta grande aprovecha lo que antes se perdía: la fracción se reparte a suertes.
          // (L5·11) Con el cable puesto, además, no se queda nada por el camino.
          const rail = v.field && linked(v.field, e.gallery) ? 1 + RAIL.yield : 1
          const n = Math.floor((lo + Math.floor(this.rng() * (hi - lo + 1))) * (1 + MINE.tools.cart * m.tools.cart) * rail + this.rng())
          const first = m.found[e.id] === 0
          const tier = MINERAL_TIER[e.id]
          m.minerals[e.id] += n
          m.found[e.id] += n
          this.earn(Math.round((MINE.funds.tier[tier] ?? 0) * rate + (first ? MINE.firstFind * rate : 0)))
          this.mineXp += MINE.xp.ore * lv
          const name = t(`mineral.${e.id}`)
          if (first) this.toasts.push(t('toast.mineral', { name }), t('toast.mineralText', { f: formatNumber(MINE.firstFind * rate) }), MINERAL_COLOR[e.id], 5)
          this.events.push({ type: 'progressChanged' })
          if (!show) break
          this.floats.spawn(t('float.mineral', { n, name }), at, y - 14, MINERAL_COLOR[e.id], tier === 2)
          this.particles.goldenAura(at, y + 6, 18, 5 + tier * 4)
          this.events.push({ type: 'mine', what: 'gem' })
          break
        }
        case 'skeleton': {
          this.earn(Math.round(MINE.funds.skeleton * rate))
          this.gainSamples(this.trackedSpecies(), samples(MINE.dna.skeleton))
          this.mineXp += MINE.xp.skeleton * lv
          this.toasts.push(t('toast.mineSkeleton'), t('toast.mineSkeletonText', { name: t(`skeleton.${e.id}`), f: formatNumber(MINE.funds.skeleton * rate), n: samples(MINE.dna.skeleton) }), '#fde68a', 7)
          this.rollSkeleton(1, at, false, e.id)
          if (show) this.particles.goldenAura(at, y + 20, 150, 26)
          this.events.push({ type: 'mine', what: 'find' })
          break
        }
        case 'cave': {
          this.earn(Math.round(MINE.funds.cave * rate))
          this.gainSamples(this.trackedSpecies(), samples(MINE.dna.cave))
          this.mineXp += MINE.xp.cave * lv
          this.toasts.push(t(`mine.cave.${e.kind}`), t('toast.mineCaveText', { f: formatNumber(MINE.funds.cave * rate), n: samples(MINE.dna.cave) }), CAVE_COLOR[e.kind], 6)
          if (show) this.particles.goldenAura(at, y + 20, 120, 18)
          this.events.push({ type: 'mine', what: 'find' })
          break
        }
        case 'torch':
        case 'frame':
          if (!show) break
          this.particles.puff(at, y, e.type === 'torch' ? EMBERS : WOOD_DUST, 5, 4)
          this.events.push({ type: 'mine', what: e.type === 'torch' ? 'torch' : 'timber' })
          break
        case 'cart':
          this.addResources(0, 0, MINE.cartStone, at, show)
          if (show) this.events.push({ type: 'mine', what: 'cart' })
          break
        case 'deeper':
          this.toasts.push(t('toast.mineDeeper', { n: levelText(mineLevel(e.gallery)) }), t('toast.mineDeeperText', { zone: t(`mine.zone.${zoneOf(e.gallery)}`), m: Math.round(floorY(e.gallery) / PX_PER_METRE) }), '#93c5fd', 7)
          this.events.push({ type: 'complete' })
          break
        case 'spent':
          this.earn(Math.round(MINE.spent * rate))
          this.toasts.push(t('toast.mineSpent'), t('toast.mineSpentText', { f: formatNumber(MINE.spent * rate) }), '#fbbf24', 8)
          this.events.push({ type: 'complete' })
          v.renew()
          break
        case 'rails':
          this.toasts.push(t('toast.rails'), t('toast.railsText', { n: levelText(mineLevel(e.gallery)), p: Math.round(RAIL.yield * 100) }), '#fdba74', 6)
          if (show) this.events.push({ type: 'mine', what: 'cable' })
          break
        case 'vault':
          this.payVault(e.stage, e.prize, e.gallery, at, y, show, rate)
          break
        case 'lake': {
          const funds = Math.round(SUNKEN.funds * rate)
          this.earn(funds)
          this.mineXp += SUNKEN.xp * lv
          this.toasts.push(t('toast.lake'), t('toast.lakeText', { n: levelText(mineLevel(e.gallery)), f: formatNumber(funds) }), CAVE_COLOR.lake, 7)
          if (show) this.particles.goldenAura(at, y + 20, 170, 22)
          this.events.push({ type: 'mine', what: 'grotto' })
          break
        }
        case 'fossil': {
          // Restos de un animal de mar: sirven sin pisar la costa (en la demo, si esa especie no está, cuentan para la que se sigue).
          const id = demoSpeciesAllowed(e.species) ? e.species : this.trackedSpecies()
          const n = samples(SUNKEN.dna)
          this.gainSamples(id, n)
          this.mineXp += SUNKEN.xp * lv
          this.toasts.push(t('toast.marine'), t('toast.marineText', { name: SPECIES[e.species].name, n }), '#5eead4', 6)
          this.events.push({ type: 'progressChanged' })
          if (!show) break
          this.floats.spawn(t('float.dna', { n }), at, y - 16, '#5eead4', true)
          this.particles.dnaSparkle(at, y)
          this.events.push({ type: 'mine', what: 'find' })
          break
        }
        case 'root': {
          this.earn(Math.round(ROOTS.funds * rate))
          this.floraClue(PLANT_HUNT.clues.roots)
          this.events.push({ type: 'progressChanged' })
          if (!show) break
          this.floats.spawn(t('float.seeds', { n: e.seeds }), at, y + 6, SEED_COLOR, true)
          this.particles.puff(at, y, SEED_DUST, 7, 6)
          this.events.push({ type: 'mine', what: 'seeds' })
          break
        }
        case 'relay':
          if (e.stage === 'rest') this.toasts.push(t('toast.relayMine', { n: levelText(mineLevel(RELAY.gallery)) }), t('toast.relayMineText'), '#fcd34d', 6)
          if (show) this.events.push({ type: 'mine', what: e.stage === 'rest' ? 'rest' : 'torch' })
          break
        case 'lift':
          if (!show && e.stage === 'stop') break
          this.events.push({ type: 'mine', what: e.stage === 'start' ? 'lift' : 'stop' })
          break
        case 'helm':
          if (e.what === 'torch' && this.resources.wood >= MINE.torchWood) {
            // (Lo que anuncia la antorcha llega en esta misma vuelta.)
            this.resources.wood -= MINE.torchWood
            v.build('torch', e.tile)
          } else if (show) this.floats.spawn(e.what === 'torch' ? t('float.needWood') : e.what === 'hard' ? t('float.vaultHard', { lv: VAULT.tool }) : t('float.command.deep'), e.what === 'deep' ? Math.round(-v.view.x) : at, y - 16, '#fca5a5')
          break
      }
    }
    v.out.length = 0
    if (this.mineXp < 1) return
    const xp = Math.floor(this.mineXp)
    this.mineXp -= xp
    this.teamXp(xp)
  }

  /** (L5·12) La bóveda sellada: se encuentra, se golpea y, al abrirse, da lo que guarda. */
  private payVault(stage: 'found' | 'hit' | 'open', prize: VaultPrize, gallery: number, at: number, y: number, show: boolean, rate: number): void {
    if (stage === 'hit') {
      if (!show) return
      this.particles.chips(at - 14, y + 8, ROCK_CHIPS[2] ?? BONE_CHIPS, 3, -1)
      this.particles.chips(at + 14, y + 8, ROCK_CHIPS[2] ?? BONE_CHIPS, 3, 1)
      this.events.push({ type: 'mine', what: 'slab' })
      return
    }
    const n = levelText(mineLevel(gallery))
    if (stage === 'found') {
      this.toasts.push(t('toast.vaultFound', { n }), t(this.mineVisit.crack ? 'toast.vaultFoundNow' : 'toast.vaultFoundText', { lv: VAULT.tool }), VAULT_COLOR, 9)
      this.events.push({ type: 'mine', what: 'grotto' })
      return
    }
    const funds = Math.round(VAULT.funds * rate)
    this.earn(funds)
    this.gainSamples(this.trackedSpecies(), VAULT.dna)
    this.mineXp += VAULT.xp * this.expedition.level
    // La pieza que falte o una inclusión; con la colección entera, siempre queda un buen filón.
    let got = ''
    if (prize === 'bones' && this.rollSkeleton(1, at, false)) got = t('vault.bones')
    if (prize === 'amber') {
      const id = this.lab.dropInclusion()
      this.spare('amber', at, false)
      if (id) {
        got = t('vault.amber', { name: t(`inclusion.${id}`) })
        this.events.push({ type: 'inclusion' })
        this.applyWeatherFx()
      }
    }
    if (got === '') got = t('vault.lode', { n: this.lode() })
    this.toasts.push(t('toast.vaultOpen', { n }), t('toast.vaultOpenText', { what: got, f: formatNumber(funds) }), VAULT_COLOR, 10)
    this.events.push({ type: 'mine', what: 'unseal' })
    this.events.push({ type: 'progressChanged' })
    if (!show) return
    this.particles.goldenAura(at, y + 20, 150, 26)
    this.shake.shake('light')
    this.floats.spawn(`+${formatNumber(funds)}`, at, y - 18, '#fde68a', true)
  }

  /** Un filón de los minerales hondos de la isla. Devuelve cuántas piezas. */
  private lode(): number {
    const [lo, hi] = VAULT.lode
    const total = lo + Math.floor(this.rng() * (hi - lo + 1))
    const ids = BIOME_MINERALS[this.expedition.biome].filter((id) => MINERAL_TIER[id] > 0)
    let sum = 0
    for (const id of ids) {
      const n = Math.max(1, Math.round((total / ids.length) * (MINERAL_TIER[id] === 2 ? 0.45 : 1.2)))
      this.mine.minerals[id] += n
      this.mine.found[id] += n
      sum += n
    }
    return sum
  }

  // ---------------------------------------------------------------- (L5·19, 20) relevos y ascensor de 16 niveles

  /** ¿Se puede montar ya el puesto de relevo de la mina? Hace falta que el pozo de alguna isla llegue a su nivel. */
  get relayMineOpen(): boolean {
    return Object.values(this.mine.islands).some((i) => i !== undefined && i.deep > RELAY.gallery)
  }
  get relaySkyOpen(): boolean {
    return Object.values(this.sky.islands).some((i) => i !== undefined && i.high > RELAY.tier)
  }

  /** Monta el puesto de relevo del nivel −5: sirve para todas las minas. */
  buildMineRelay(): BuyResult {
    if (this.mine.relay) return 'max'
    if (!this.relayMineOpen) return 'locked'
    if (this.funds < RELAY.mine.funds) return 'funds'
    if (!RELAY.mine.cost.every((n, tier) => stock(this.mine, tier) >= n)) return 'materials'
    this.funds -= RELAY.mine.funds
    spendMinerals(this.mine, RELAY.mine.cost)
    this.mine.relay = true
    return this.relayBuilt(mineLevel(RELAY.gallery))
  }

  /** Monta el refugio del nivel +3: sirve para todos los cielos. */
  buildSkyRelay(): BuyResult {
    const g = this.sky.goods
    const [fiber, orchid, stone] = RELAY.sky.cost
    if (this.sky.relay) return 'max'
    if (!this.relaySkyOpen) return 'locked'
    if (this.funds < RELAY.sky.funds) return 'funds'
    if (g.fiber < fiber || g.orchid < orchid || g.stone < stone) return 'materials'
    this.funds -= RELAY.sky.funds
    g.fiber -= fiber
    g.orchid -= orchid
    g.stone -= stone
    this.sky.relay = true
    return this.relayBuilt(skyLevel(RELAY.tier))
  }

  private relayBuilt(level: number): BuyResult {
    this.toasts.push(t('toast.relayBuilt', { n: levelText(level) }), t('toast.relayBuiltText'), '#fcd34d', 7)
    this.events.push({ type: 'levelUp' })
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** Nivel en el que están (0 = la superficie). */
  get level(): number {
    return this.mineVisit.on ? this.mineVisit.level : this.skyVisit.on ? this.skyVisit.level : 0
  }
  /** Nivel al que van, si van a alguno. */
  get heading(): number | null {
    const now = this.levelGoal ?? this.mineVisit.bound ?? this.skyVisit.bound
    if (now !== null) return now
    const trip = this.expedition.trip
    if (!trip.on || trip.there || trip.ref < 0) return null
    return trip.kind === 'mine' ? mineLevel(trip.ref) : trip.kind === 'sky' ? skyLevel(trip.ref) : null
  }

  /** Nivel que se ha pedido y al que aún no se ha llegado; s que se lleva intentando. */
  private levelGoal: number | null = null
  private goalFor = 0

  /** ¿Se puede ir a un nivel? Solo a los que ya están abiertos en esta isla. */
  canReach(n: number): boolean {
    if (this.resting || !this.expedition.canOrder) return false
    if (n === 0) return this.mineVisit.on || this.skyVisit.on
    if (n < 0) return this.panelShown('mine') && -n <= (this.mineField?.isle.deep ?? 1)
    return this.panelShown('sky') && n <= (this.skyField?.isle.high ?? 1)
  }

  /** (L5·20) Un clic y van: de cualquier nivel a cualquier otro, pasando por donde haga falta. */
  goToLevel(n: number): boolean {
    if (!this.canReach(n)) return false
    this.levelGoal = n
    this.goalFor = 0
    this.setMode('expedition')
    this.view.home(this.width)
    this.stepLevels(0)
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** Lleva la orden adelante: subir, bajar, cambiar de galería o de cima, cada cosa cuando se puede. */
  private stepLevels(dt: number): void {
    const n = this.levelGoal
    if (n === null) return
    const m = this.mineVisit
    const s = this.skyVisit
    // Una incursión, un descanso o demasiada espera: la orden se olvida.
    if ((this.goalFor += dt) > LEVEL_PATIENCE || this.expedition.raid !== null || this.resting) {
      this.levelGoal = null
      return
    }
    if (m.on) {
      const g = -n - 1
      if (n >= 0) {
        if (!m.leaving) m.leave()
      } else if ((m.phase === 'work' || m.phase === 'gather') && (m.gallery === g ? (m.phase === 'gather' ? m.travel(g) : (m.touch(), true)) : m.travel(g))) this.levelGoal = null
      return
    }
    if (s.on) {
      const q = n - 1
      if (n <= 0) {
        if (!s.leaving) s.leave()
      } else if ((s.phase === 'work' || s.phase === 'gather') && (s.tier === q ? (s.phase === 'gather' ? s.travel(q) : (s.touch(), true)) : s.travel(q))) this.levelGoal = null
      return
    }
    const trip = this.expedition.trip
    if (n === 0) this.levelGoal = null
    else if (trip.on && trip.there) return
    else if (n < 0 ? this.send('mine', -n - 1) : this.send('sky', n - 1)) this.levelGoal = null
  }

  /** Manda al equipo a la bocamina o al helipuerto, aunque ya fueran de camino a otro nivel. */
  private send(kind: 'mine' | 'sky', ref: number): boolean {
    const i = this.expedition.island
    return this.expedition.visit(kind, kind === 'mine' ? i.mineX - ISLAND.mine.stand : i.padX - ISLAND.pad.stand, ref)
  }

  /** ¿Se les puede mandar ahora a la mina? */
  get canMine(): boolean {
    const ex = this.expedition
    return !this.resting && ex.canOrder && !this.mineVisit.on && !this.skyVisit.on && !(ex.trip.on && ex.trip.kind === 'mine')
  }

  /** Manda al equipo a la mina de esta isla, esté donde esté; `gallery` = a qué galería bajan (−1 = donde lo dejaron). */
  orderMine(gallery = -1): boolean {
    const ex = this.expedition
    if (!this.canMine || !ex.visit('mine', ex.island.mineX - ISLAND.mine.stand, gallery)) return false
    this.setMode('expedition')
    this.view.home(this.width)
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** ¿Se les puede mandar ahora a ver la maravilla de la isla? */
  get canWonder(): boolean {
    const ex = this.expedition
    return !this.resting && ex.canOrder && !this.mineVisit.on && !this.skyVisit.on && !(ex.trip.on && ex.trip.kind === 'mark' && ex.trip.ref === ex.island.marks.length)
  }

  /** Manda al equipo a la maravilla de esta isla. */
  orderWonder(): boolean {
    const ex = this.expedition
    const q = ex.island.wonder
    if (!this.canWonder || !ex.visit('mark', q.x + q.w * LANDMARK.stand, ex.island.marks.length)) return false
    this.setMode('expedition')
    this.view.home(this.width)
    this.events.push({ type: 'progressChanged' })
    return true
  }

  setMineAuto(on: boolean): void {
    this.mine.auto = on
    this.events.push({ type: 'progressChanged' })
  }

  /** Mejora de la mina: se paga con minerales de cada categoría y con fondos. */
  upgradeMineTool(id: MineToolId): BuyResult {
    const cost = toolCost(this.mine, id)
    if (!cost) return 'max'
    if (this.funds < cost.funds) return 'funds'
    if (!canUpgrade(this.mine, id, this.funds)) return 'materials'
    this.funds -= cost.funds
    upgradeTool(this.mine, id)
    this.events.push({ type: 'levelUp' })
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** Casilla de la mina que hay bajo el ratón. */
  private readonly mineAt: { tile: number; use: MineUse } = { tile: -1, use: 'rock' }

  /** s que quedan de señalar la casilla que hay bajo el ratón. */
  mineHoverLeft = 0
  get mineHover(): number {
    return this.mineHoverLeft > 0 && this.mineShown ? this.mineAt.tile : -1
  }
  get mineHoverUse(): MineUse {
    return this.mineAt.use
  }

  /** ¿Se puede hacer algo en ese punto del subsuelo? Picar roca o colgar una antorcha en la pared. */
  private mineTarget(x: number, y: number): 'mine' | null {
    const v = this.mineVisit
    const q = v.at(x + v.view.px + this.view.px, y - GROUND_Y + v.view.py)
    this.mineHoverLeft = 0
    if (!q || (q.use === 'wall' && !v.canLight(q.tile))) return null
    this.mineHoverLeft = 1.4
    this.mineAt.tile = q.tile
    this.mineAt.use = q.use
    return 'mine'
  }

  private clickMine(x: number, y: number): void {
    const v = this.mineVisit
    const { tile, use } = this.mineAt
    if (use === 'vault' || use === 'lake' || use === 'root') {
      v.touch()
      if (use === 'root') v.pluck(tile)
      else if (use === 'lake') v.salvage(tile)
      else if (v.crack) v.ram(MINE.click)
      else this.floats.spawn(t('float.vaultHard', { lv: VAULT.tool }), x, y - 16, '#fca5a5')
      this.payMine()
      return
    }
    if (use === 'wall') {
      if (this.resources.wood < MINE.torchWood) {
        this.floats.spawn(t('float.needWood'), x, y - 12, '#fca5a5')
        return
      }
      this.resources.wood -= MINE.torchWood
      v.touch()
      v.build('torch', tile)
      this.payMine()
      return
    }
    const r = v.tap(tile)
    if (r === 'mark') this.floats.spawn(t('float.mineMark'), Math.round(colOf(tile) * MINE.tile - v.view.x), y - 16, '#fde68a')
    else if (r === 'full') this.floats.spawn(t('float.mineFull'), x, y - 16, '#fca5a5')
    this.payMine()
  }

  // ---------------------------------------------------------------- los pilares del cielo

  /** Dónde está el centro del helipuerto en la ventana. */
  get skyPad(): number {
    const ex = this.expedition
    return nearest(ex.island.padX, ex.pos) - ex.distance
  }

  /** El cielo de la isla en curso (null si aún no ha subido nadie). */
  get skyField(): SkyField | null {
    const ex = this.expedition
    const i = this.sky.islands[ex.biome]
    return i && i.seed === ex.island.seed ? this.skyVisit.fieldOf(ex.biome, ex.island.seed) : null
  }

  /** ¿Se está viendo el cielo (o la isla alejándose)? */
  get skyShown(): boolean {
    return this.mode === 'expedition' && !this.hidden && !this.resting && this.skyVisit.above
  }

  /** Un paso del cielo: la subida en curso o, si no hay nadie arriba, si toca despegar al pasar por el helipuerto. */
  private stepSky(dt: number): void {
    const v = this.skyVisit
    const ex = this.expedition
    const s = this.sky
    if (s.wait > 0) s.wait -= dt
    if (this.skyHoverLeft > 0) this.skyHoverLeft -= dt
    const trip = ex.trip
    if (!v.on) {
      if (!s.auto || s.wait > 0 || !ex.canOrder || ex.ordered || trip.on || !ex.leg.on || ex.event.active || ex.exploring || this.mineVisit.on) return
      const x = ex.island.padX - ISLAND.pad.stand
      const way = nearest(x, ex.pos) - ex.pos
      if (way > 0 && way < ISLAND.pad.notice) ex.visit('sky', x, MINE_AUTO)
      return
    }
    if (ex.raid !== null || !trip.on || !trip.there || trip.kind !== 'sky' || v.field?.isle.seed !== ex.island.seed) {
      v.stop()
      return
    }
    ex.hold(1)
    const seen = this.mode === 'expedition' && !this.hidden
    if (seen && this.view.away && v.phase === 'ride' && !v.above) this.view.home(this.width)
    const x = v.view.px
    const y = v.sink
    v.update(dt, seen ? this.cast : null, this.formation(), this.width)
    if (seen && v.on) {
      this.particles.scroll(v.view.px - x, y - v.sink)
      this.floats.scroll(v.view.px - x, y - v.sink)
    }
    this.paySky()
    if (v.on) return
    s.wait = SKY.auto.every
    ex.hold(0.5)
    this.events.push({ type: 'progressChanged' })
  }

  /** Suma materiales del cielo; un buen telescopio encuentra más. Devuelve cuántos. */
  private gainGoods(id: SkyGood, mult = 1): number {
    const [lo, hi] = SKY.goods[id]
    const n = Math.max(1, Math.floor((lo + Math.floor(this.rng() * (hi - lo + 1))) * mult * (1 + SKY.tools.scope * this.sky.tools.scope) + this.rng()))
    this.sky.goods[id] += n
    return n
  }

  /** Lo que ha pasado arriba: se paga, se anuncia y suena. */
  private paySky(): void {
    const v = this.skyVisit
    const lv = this.expedition.level
    const rate = lv * (1 + this.uniques.bonus('funds'))
    const show = this.skyShown
    for (const e of v.out) {
      const at = 'x' in e ? Math.round(e.x - v.view.x) : 0
      const y = 'y' in e ? Math.round(v.screenY(e.y)) : 0
      switch (e.type) {
        case 'heli':
          // El despegue ya se oye venir: solo suenan el arranque y la toma.
          if (e.stage !== 'off' && this.mode === 'expedition' && !this.hidden) this.events.push({ type: 'sky', what: e.stage })
          break
        case 'jump':
          if (show) this.events.push({ type: 'sky', what: 'glide' })
          break
        case 'rope':
          if (!show) break
          this.particles.puff(at, y - 4, WOOD_DUST, 5, 4)
          this.floats.spawn(t('float.skyRope'), at, y - 74, '#bae6fd', true)
          this.events.push({ type: 'sky', what: 'rope' })
          break
        case 'plank':
          if (!show) break
          this.particles.puff(at, y - 2, WOOD_DUST, 3, 4)
          this.events.push({ type: 'sky', what: 'plank' })
          break
        case 'work':
          if (!show) break
          this.particles.puff(at, y - 8, SKY_DUST[e.kind], 3, 5)
          this.events.push({ type: 'sky', what: 'work' })
          break
        case 'bridge': {
          const funds = Math.round(SKY.funds.bridge * (SKY.rise[v.tier] ?? 1) * rate)
          this.earn(funds)
          this.teamXp(Math.max(1, Math.round(SKY.xp.bridge * lv)))
          this.events.push({ type: 'progressChanged' })
          // El primer canopy de la partida se explica.
          if (e.way === 'zip' && e.first) this.toasts.push(t('toast.zip'), t('toast.zipText', { n: levelText(skyLevel(e.tier)) }), '#7dd3fc', 7)
          if (!show) break
          this.particles.goldenAura(at, y - 4, 130, 18)
          this.floats.spawn(t(e.way === 'zip' ? 'float.skyZip' : 'float.skyBridge', { n: formatNumber(funds) }), at, y - 74, '#fde68a', true)
          this.events.push({ type: 'sky', what: 'bridge' })
          break
        }
        case 'pick': {
          const id = e.good
          const n = this.gainGoods(id, 0.5)
          this.earn(Math.round(SKY.funds.pick * rate))
          if (!show) break
          this.floats.spawn(t('float.skyGood', { n, name: t(`skyGood.${id}`) }), at, y - 34, SKY_GOOD_COLOR[id], true)
          this.particles.goldenAura(at, y - 10, 16, 8)
          this.events.push({ type: 'sky', what: 'pick' })
          break
        }
        case 'balloon': {
          const funds = Math.round(SKY.funds.balloon * rate)
          this.earn(funds)
          if (!show) break
          this.floats.spawn(t('float.skyBalloon', { n: formatNumber(funds) }), at, y - 20, '#fef3c7', true)
          this.particles.goldenAura(at, y, 22, 12)
          this.events.push({ type: 'sky', what: 'balloon' })
          break
        }
        case 'find':
          this.paySkyFind(e.kind, e.tier, e.species, at, y, show, rate)
          break
        case 'ledge': {
          const n = Math.round(THERMAL.dna * (SKY.rise[e.tier] ?? 1) * (1 + SKY.tools.scope * this.sky.tools.scope))
          this.earn(Math.round(THERMAL.funds * (SKY.rise[e.tier] ?? 1) * rate))
          this.gainSamples(e.species, n)
          this.gainGoods('fiber', 0.5)
          this.toasts.push(t('toast.ledge'), t('toast.ledgeText', { name: SPECIES[e.species].name, n }), SKY_COLOR.nest, 6)
          this.events.push({ type: 'progressChanged' })
          if (!show) break
          this.particles.goldenAura(at, y, 60, 14)
          this.floats.spawn(t('float.dna', { n }), at, y - 20, SKY_COLOR.nest, true)
          this.events.push({ type: 'sky', what: 'find' })
          break
        }
        case 'resin': {
          const k = e.hand ? 1 : RESIN.idle
          const funds = Math.round(RESIN.funds * rate * k)
          this.earn(funds)
          this.gainSamples(this.trackedSpecies(), Math.max(1, Math.round(RESIN.dna * k)))
          if (!show) break
          if (e.hand) this.floats.spawn(t('float.resin', { n: formatNumber(funds) }), at, y - 14, '#fbbf24', true)
          this.particles.goldenAura(at, y - 4, 12, e.hand ? 9 : 4)
          this.events.push({ type: 'sky', what: 'resin' })
          break
        }
        case 'zipOn':
          if (show) this.events.push({ type: 'sky', what: 'zip' })
          break
        case 'zipOff':
          if (!show) break
          this.particles.puff(at, y - 2, WOOD_DUST, 3, 5)
          this.events.push({ type: 'sky', what: 'unhook' })
          break
        case 'relay':
          if (e.stage === 'rest') this.toasts.push(t('toast.relaySky', { n: levelText(skyLevel(RELAY.tier)) }), t('toast.relaySkyText'), '#fcd34d', 6)
          if (show && e.stage === 'rest') this.events.push({ type: 'sky', what: 'rest' })
          break
        case 'higher':
          this.toasts.push(t('toast.skyHigher', { n: levelText(skyLevel(e.tier)) }), t('toast.skyHigherText', { zone: t(`sky.zone.${skyZoneOf(e.tier)}`), m: skyMetres(e.tier) }), '#bae6fd', 7)
          this.events.push({ type: 'complete' })
          break
        case 'spent':
          this.earn(Math.round(SKY.spent * rate))
          this.toasts.push(t('toast.skySpent'), t('toast.skySpentText', { f: formatNumber(SKY.spent * rate) }), '#fbbf24', 8)
          this.events.push({ type: 'complete' })
          v.renew()
          break
      }
    }
    v.out.length = 0
  }

  /** Una cima explorada: cada hallazgo deja lo suyo. */
  private paySkyFind(kind: SkyFind, tier: number, species: SpeciesId, at: number, y: number, show: boolean, rate: number): void {
    const up = SKY.rise[tier] ?? 1
    const funds = Math.round(SKY.funds[kind] * up * rate)
    const scope = 1 + SKY.tools.scope * this.sky.tools.scope
    this.earn(funds)
    this.teamXp(Math.max(1, Math.round((kind === 'summit' ? SKY.xp.summit : SKY.xp.find) * up * this.expedition.level)))
    let extra = ''
    const dna = (id: SpeciesId, base: number): void => {
      const n = Math.round(base * up * scope)
      this.gainSamples(id, n)
      extra = t('float.dna', { n })
    }
    const goods = (id: SkyGood, mult = 1): void => {
      extra = t('float.skyGood', { n: this.gainGoods(id, mult), name: t(`skyGood.${id}`) })
    }
    switch (kind) {
      case 'nest':
        goods('fiber', 0.6)
        dna(species, SKY.dna.nest)
        break
      case 'fossil':
        dna(this.trackedSpecies(), SKY.dna.fossil)
        this.rollInclusion(LAB.inclusionChance.fossil, at, show)
        break
      case 'grove':
        goods('fiber')
        goods('orchid')
        this.floraClue(PLANT_HUNT.clues.grove)
        break
      case 'ruin':
        goods('stone')
        goods('fiber', 0.5)
        break
      case 'spring':
        this.expedition.squad.heal(1, 'vet', true)
        goods('orchid', 0.7)
        dna(this.trackedSpecies(), SKY.dna.spring)
        break
      case 'geode': {
        const list = BIOME_MINERALS[this.expedition.biome]
        const id = list[Math.floor(this.rng() * list.length)]
        goods('stone', 1.4)
        if (!id) break
        const [lo, hi] = SKY.gems
        const n = Math.round((lo + Math.floor(this.rng() * (hi - lo + 1))) * (MINERAL_TIER[id] === 2 ? 0.5 : 1))
        this.mine.minerals[id] += n
        this.mine.found[id] += n
        extra = t('float.mineral', { n, name: t(`mineral.${id}`) })
        break
      }
      case 'beacon':
        goods('stone', 0.7)
        break
      case 'summit':
        dna(this.trackedSpecies(), SKY.dna.summit)
        this.rollSkeleton(1, at, false)
        break
      case 'camp':
        this.addResources(SKY.wood, 0, 0, at, false)
        break
    }
    this.toasts.push(t(`sky.find.${kind}`), t(kind === 'nest' ? 'toast.skyNest' : 'toast.skyFind', { name: SPECIES[species].name, f: formatNumber(funds) }), SKY_COLOR[kind], kind === 'summit' ? 8 : 5)
    this.events.push({ type: 'progressChanged' })
    if (!show) return
    this.particles.goldenAura(at, y - 20, kind === 'summit' ? 150 : 100, kind === 'summit' ? 26 : 16)
    if (extra) this.floats.spawn(extra, at, y - 78, SKY_COLOR[kind], true)
    this.events.push({ type: 'sky', what: 'find' })
  }

  /** ¿Se les puede mandar ahora al helipuerto? */
  get canSky(): boolean {
    const ex = this.expedition
    return !this.resting && ex.canOrder && !this.mineVisit.on && !this.skyVisit.on && !(ex.trip.on && ex.trip.kind === 'sky')
  }

  /** Manda al equipo al helipuerto de esta isla, esté donde esté; `tier` = a qué altura suben (−1 = donde quede algo por ver). */
  orderSky(tier = -1): boolean {
    const ex = this.expedition
    if (!this.canSky || !ex.visit('sky', ex.island.padX - ISLAND.pad.stand, tier)) return false
    this.setMode('expedition')
    this.view.home(this.width)
    this.events.push({ type: 'progressChanged' })
    return true
  }

  // ---------------------------------------------------------------- (L5·16) el Observatorio

  /** ¿Está en marcha el Observatorio de esta isla? */
  get domeOn(): boolean {
    return this.skyField?.isle.dome ?? false
  }
  /** Altura en la que están sus ruinas, si ya se ha llegado a ella (−1 si no). */
  get domeTier(): number {
    const f = this.skyField
    return f && f.isle.high > f.heights.dome ? f.heights.dome : -1
  }

  restoreDome(): BuyResult {
    const f = this.skyField
    const g = this.sky.goods
    if (!f || this.domeTier < 0) return 'locked'
    if (f.isle.dome) return 'max'
    if (this.funds < OBSERVATORY.funds) return 'funds'
    if (g.fiber < OBSERVATORY.cost.fiber || g.stone < OBSERVATORY.cost.stone) return 'materials'
    this.funds -= OBSERVATORY.funds
    g.fiber -= OBSERVATORY.cost.fiber
    g.stone -= OBSERVATORY.cost.stone
    f.isle.dome = true
    f.version++
    this.toasts.push(t('toast.observ'), t('toast.observText', { b: BIOMES[f.biome].name }), '#93c5fd', 8)
    this.events.push({ type: 'levelUp' })
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** Los próximos climas de la isla en la que están. */
  get weatherAhead(): readonly WeatherKind[] {
    return this.weather.ahead(this.weeklyFx.fog ? FOG_ONLY : BIOMES[this.expedition.biome].weathers, OBSERVATORY.ahead)
  }

  /** ms que faltan para poder pedir otro clima. Con el reloj hacia atrás no se gana nada: cuenta la hora más tardía que se ha visto. */
  weatherWait(now = Date.now()): number {
    const s = this.sky
    if (s.called === 0) return 0
    return Math.max(0, s.called + OBSERVATORY.everyMs - now, s.lastSeen - CLOCK_SLACK - now)
  }

  /** Bajo la Laguna no llueve; en la Niebla Perpetua no hay ventana que valga. */
  canCall(kind: CalledWeather): boolean {
    return this.domeOn && this.weather.enabled && !this.weeklyFx.fog && (kind === 'clear' || !isSea(this.expedition.biome))
  }

  /** Ventana Despejada o Lluvia Suave sobre la isla: una vez por hora. */
  callWeather(kind: CalledWeather, now = Date.now()): boolean {
    if (!this.canCall(kind) || this.weatherWait(now) > 0) return false
    this.sky.called = now
    this.sky.lastSeen = Math.max(this.sky.lastSeen, now)
    this.setMode('expedition')
    if (this.weather.call(kind, OBSERVATORY.seconds)) this.applyWeatherFx()
    this.toasts.push(t(kind === 'clear' ? 'toast.callClear' : 'toast.callRain'), t('toast.callText', { m: Math.round(OBSERVATORY.seconds / 60) }), WEATHER_COLOR[kind], 6)
    this.events.push({ type: 'phenomenon' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  setSkyAuto(on: boolean): void {
    this.sky.auto = on
    this.events.push({ type: 'progressChanged' })
  }

  /** Mejora para el cielo: se paga con lo que se recoge arriba y con fondos. */
  upgradeSkyTool(id: SkyToolId): BuyResult {
    const cost = skyCost(this.sky, id)
    if (!cost) return 'max'
    if (this.funds < cost.funds) return 'funds'
    if (!canUpgradeSky(this.sky, id, this.funds)) return 'materials'
    this.funds -= cost.funds
    upgradeSky(this.sky, id)
    this.events.push({ type: 'levelUp' })
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** Lo que hay bajo el ratón en el cielo, y s que quedan de señalarlo. */
  skyAt: { what: SkyTouch; i: number } | null = null
  private skyHoverLeft = 0
  get skyHover(): { what: SkyTouch; i: number } | null {
    return this.skyHoverLeft > 0 && this.skyShown ? this.skyAt : null
  }

  private skyTarget(x: number, y: number): 'sky' | null {
    const v = this.skyVisit
    this.skyAt = v.touchAt(x + v.view.x, v.screenY(skyY(v.tier)) - y)
    this.skyHoverLeft = this.skyAt ? 1.4 : 0
    return this.skyAt ? 'sky' : null
  }

  private clickSky(x: number, y: number): void {
    const q = this.skyAt
    if (!q) return
    const r = this.skyVisit.tap(q)
    if (r === 'go') this.floats.spawn(t('float.skyGo', { name: t(`sky.find.${this.skyVisit.field?.peak(this.skyVisit.tier, q.i)?.kind ?? 'camp'}`) }), x, y - 24, '#fde68a', true)
    else if (r === 'soar') this.floats.spawn(t('float.updraft'), x, y - 24, '#fed7aa', true)
    else if (r === 'help') this.particles.puff(x, y, q.what === 'gap' ? WOOD_DUST : SKY_DUST[this.skyVisit.find], 3, 5)
    this.paySky()
  }

  /** Clic en su distintivo: se estudia a fondo, una sola vez. */
  private studyLandmark(s: LandmarkSpot): void {
    if (s.studied) return
    s.studied = true
    this.teamXp(LANDMARK.xp * this.expedition.level)
    this.sampleLandmark(s, LANDMARK.dna * LANDMARK.study, LANDMARK.funds * LANDMARK.study, LANDMARK.traces * LANDMARK.study)
    if (this.mode === 'expedition') this.particles.goldenAura(Math.round(this.pinX(s)), GROUND_Y - LANDMARK.pinY, 14, 12)
    this.floraClue(PLANT_HUNT.clues.study)
    this.sketchLandmark(s)
  }

  /** (L5·60) Indicios de una planta de otra era en esta isla; con los suficientes, se da con ella y trae sus semillas. */
  private floraClue(n: number): void {
    const id = followTrail(this.album.state.flora, this.expedition.biome, n, this.expedition.state.seed)
    if (id === null) return
    this.mine.seeds += PLANT_HUNT.seeds
    this.toasts.push(t('toast.plant', { name: t(`plant.${id}`) }), t('toast.plantText', { n: PLANT_HUNT.seeds, biome: BIOMES[this.expedition.biome].name }), SEED_COLOR, 8)
    this.events.push({ type: 'complete' })
    this.events.push({ type: 'progressChanged' })
  }

  /** (L5·26) La primera vez que se estudia un paraje en una isla, queda dibujado en el cuaderno y la isla rinde algo más para siempre. */
  private sketchLandmark(s: LandmarkSpot): void {
    if (isWonder(s.kind)) return
    const b = this.expedition.biome
    if (!this.atlas.sketch(b, s.bit)) return
    this.applyWeatherFx()
    const gift = t(SKETCH_GIFT[s.kind] === 'dna' ? 'ui.sketch.dna' : 'ui.sketch.funds', { p: Math.round(ATLAS.sketchGift * 100) })
    this.toasts.push(t('toast.sketch', { name: t(`landmark.${s.kind}`) }), t('toast.sketchText', { biome: BIOMES[b].name, gift, n: this.atlas.plates(), max: SKETCH_PLATES.length }), '#e7d3a1', 5)
    this.events.push({ type: 'sketch' })
    this.events.push({ type: 'progressChanged' })
  }

  /** Muestras y rastros de la especie de la isla que esté más cerca de llegar al Parque: explorar acerca al siguiente dinosaurio. */
  private sampleLandmark(s: LandmarkSpot, dna: number, perLevel: number, traces: number): SpeciesId {
    const id = this.trackedSpecies()
    const show = this.mode === 'expedition' && !this.hidden
    const x = Math.round(Math.max(60, s.x + s.w / 2))
    this.earn(Math.round(perLevel * this.expedition.level * (1 + this.uniques.bonus('funds'))))
    this.gainSamples(id, dna)
    this.addCredits(id, traces, false, x, show, true)
    if (show) {
      this.particles.dnaSparkle(x, GROUND_Y - 34)
      this.floats.spawn(t('float.landmark', { name: t(sightKey(s.kind)), n: dna }), x, GROUND_Y - 66, '#fde68a')
    }
    return id
  }

  /** (L5·28) Una foto hecha a propósito, fuera de un encuentro: `up` = px a los que está quien la hace. */
  private takePhoto(species: SpeciesId, base: number, pose: DinoPose, x: number, min: number, rare: boolean, show: boolean, up: number): void {
    const moment = momentOf(pose, this.weather.raining, SPECIES[species].diet === 'swimmer')
    const stars = Math.max(min, photoStars(moment, this.goldenLight, rare))
    const value = this.photoWorth(species, base, stars)
    this.earn(value)
    this.contracts.add('photo')
    this.daily('photo', 1)
    this.keepPhoto(species, value, moment, stars, x, show, up, rare)
  }

  /** Lo que vale una foto según las estrellas, el domingo, la racha y quien la hace. */
  private photoWorth(species: SpeciesId, base: number, stars: number): number {
    const bright = this.genome.has(species, 'bright') ? 1 + GENOME.bright : 1
    return Math.round(base * this.sundayMult * (1 + this.streak.bonus) * bright * (1 + this.crewFx.photo) * (1 + PHOTO_STARS.bonusPerStar * (stars - 1)))
  }

  /** Un retrato más para el Álbum, el archivo y los encargos. */
  private keepPhoto(species: SpeciesId, value: number, moment: PhotoMoment, stars: number, x: number, show: boolean, up: number, rare = false): void {
    const isNew = this.album.photo(species, value, moment, stars)
    // (L5·57) Los de tres estrellas se recuerdan para la Tira de Safari.
    if (stars >= 3) keepShot(this.album.state.shots, { species, rare, biome: this.expedition.biome, phase: this.dayNight.phase, weather: this.weather.kind, moment, at: this.clockNow })
    // (L3·26/32) Archivo y encargo de Mar Arce: un Alfa (Élite o Apex) fotografiado bajo la lluvia.
    this.endgame.archive.photos++
    const ev = this.expedition.event
    if (this.weather.raining && this.expedition.hasEvent && (ev.elite || ev.boss)) this.endgame.counters.alphaRain++
    this.onboard('clue')
    if (isNew) {
      this.toasts.push(t('toast.newSpecies'), SPECIES[species].name, RARITY_COLOR[SPECIES[species].rarity])
      this.events.push({ type: 'unlock', what: 'species' })
    }
    if (show) this.floats.spawn(t('float.photoStars', { n: formatNumber(value), s: stars }), x, GROUND_Y - 70 - up, stars >= 3 ? '#fde047' : '#fef3c7')
    this.events.push({ type: 'photo' })
  }

  private gainSamples(id: SpeciesId, dna: number): void {
    this.incubator.addDna(id, dna)
    this.album.see(id)
    this.contracts.add('dna', dna)
    this.events.push({ type: 'dna' })
  }

  private handleTerrain(out: readonly TerrainOutcome[]): void {
    for (const o of out) {
      if (o.type === 'amber') {
        const funds = Math.round(TERRAIN.amberFunds * this.expedition.level * (1 + this.uniques.bonus('funds')))
        this.funds += funds
        this.particles.coins(o.x, GROUND_Y - 10, 8)
        this.particles.goldenAura(o.x, GROUND_Y - 8, 26, 10)
        this.floats.spawn(t('float.funds', { n: formatNumber(funds) }), o.x, GROUND_Y - 40, '#fbbf24')
        this.rollUnique('fossil', o.x, true)
        this.rollInclusion(LAB.inclusionChance.vein, o.x, true)
      } else if (o.type === 'bush') {
        this.particles.puff(o.x, GROUND_Y - 12, ['#4d7c0f', '#65a30d', '#a3e635'], 10, 8)
        this.floats.spawn(t('float.rustle'), o.x, GROUND_Y - 40, '#a3e635')
        this.handleExpedition(this.expedition.addRadar(TERRAIN.bushRadar))
      } else if (o.type === 'tarpit' || o.type === 'coral') {
        const id = this.expedition.event.species
        const dna = o.type === 'tarpit' ? TERRAIN.tarpitDna : TERRAIN.coralDna
        this.incubator.addDna(id, dna)
        this.album.see(id)
        this.contracts.add('dna', dna)
        this.particles.dnaSparkle(o.x, GROUND_Y - 10)
        if (o.type === 'coral') {
          const funds = Math.round(TERRAIN.coralFunds * this.expedition.level * (1 + this.uniques.bonus('funds')))
          this.funds += funds
          this.particles.coins(o.x, GROUND_Y - 10, 6)
          this.floats.spawn(t('float.coral', { n: formatNumber(funds), d: dna }), o.x, GROUND_Y - 40, '#f9a8d4')
        } else {
          this.particles.puff(o.x, GROUND_Y - 8, ['#1c1917', '#44403c', '#78716c'], 8, 6)
          this.floats.spawn(t('float.tarpit', { n: dna }), o.x, GROUND_Y - 40, '#fbbf24')
          this.rollSkeleton(LAB.skeletonChance.tarpit, o.x, true)
        }
        this.events.push({ type: 'dna' })
      } else if (o.type === 'fissure') {
        this.particles.puff(o.x, GROUND_Y - 10, ['#f97316', '#fbbf24', '#57534e'], 10, 8)
        this.floats.spawn(t('float.fissure', { n: TERRAIN.fissureRadar }), o.x, GROUND_Y - 40, '#fb923c')
        this.handleExpedition(this.expedition.addRadar(TERRAIN.fissureRadar))
      } else if (o.type === 'bone') {
        // (L4·26) Hueso Semienterrado: pieza de esqueleto o fósiles.
        this.particles.puff(o.x, GROUND_Y - 10, ['#e7e5e4', '#d6b27a', '#c08a4a'], 12, 8)
        if (!this.rollSkeleton(TERRAIN.boneSkeleton, o.x, true)) {
          this.contracts.state.fossils += TERRAIN.boneFossils
          this.floats.spawn(t('float.bone', { n: TERRAIN.boneFossils }), o.x, GROUND_Y - 40, '#fde68a')
        }
      } else if (o.type === 'hangnest') {
        this.openNest(o.x)
      } else if (o.type === 'thermal') {
        const sq = this.expedition.squad
        const hp = Math.round(sq.heal(TERRAIN.thermalHeal, 'vet', true))
        this.team.chargeAll(TERRAIN.thermalEnergy)
        this.particles.puff(o.x, GROUND_Y - 16, ['#e9d5ff', '#c4b5fd', '#99f6e4'], 14, 10)
        this.floats.spawn(t('float.thermal', { n: formatNumber(hp), e: TERRAIN.thermalEnergy }), o.x, GROUND_Y - 46, '#c4b5fd')
      } else if (o.type === 'blossom') {
        this.teamXp(TERRAIN.blossomXp * this.expedition.level)
        this.addResources(TERRAIN.blossomRations, 0, 0, o.x, true)
        this.particles.puff(o.x, GROUND_Y - 34, ['#fbcfe8', '#f9a8d4', '#fef9c3'], 14, 10)
        this.floats.spawn(t('float.blossom', { n: TERRAIN.blossomXp * this.expedition.level }), o.x, GROUND_Y - 56, '#f9a8d4')
      } else if (o.type === 'salt') {
        const funds = Math.round(TERRAIN.saltFunds * this.expedition.level * (1 + this.uniques.bonus('funds')))
        this.earn(funds)
        this.addResources(0, 0, TERRAIN.saltStone, o.x, true)
        this.particles.puff(o.x, GROUND_Y - 12, ['#ffffff', '#fbcfe8', '#bae6fd'], 12, 8)
        this.floats.spawn(t('float.funds', { n: formatNumber(funds) }), o.x, GROUND_Y - 40, '#e0f2fe')
      } else {
        this.team.chargeAll(TERRAIN.geyserEnergy)
        this.particles.puff(o.x, GROUND_Y - 30, ['#f1f5f9', '#e2e8f0', '#bae6fd'], 14, 10)
        this.floats.spawn(t('float.geyser'), o.x, GROUND_Y - 60, '#bae6fd')
        this.shake.shake('light')
      }
    }
  }

  /** (L4·26) Nido Colgante: Huevo de Ámbar o ADN de una especie emplumada que vive en la isla. */
  private openNest(x: number): void {
    const local = FEATHERED.filter((id) => livesIn(SPECIES[id], this.expedition.biome))
    const list = local.length > 0 ? local : FEATHERED
    const id = list[Math.floor(this.rng() * list.length)] ?? 'deinonychus'
    this.album.see(id)
    this.particles.puff(x, GROUND_Y - 44, ['#a16207', '#fef3c7', '#4d7c0f'], 10, 8)
    if (this.rng() < TERRAIN.nestEgg) {
      const kept = this.incubator.addAmberEgg(id)
      this.toasts.push(t('toast.amberEgg'), kept ? SPECIES[id].name : t('toast.amberEggToDna'), '#f59e0b')
      this.particles.goldenAura(x, GROUND_Y - 44, 24, 12)
    } else {
      this.incubator.addDna(id, TERRAIN.nestDna)
      this.addGenome(id, TERRAIN.nestDna)
      this.contracts.add('dna', TERRAIN.nestDna)
      this.particles.dnaSparkle(x, GROUND_Y - 44)
      this.floats.spawn(t('float.nestDna', { n: TERRAIN.nestDna, name: SPECIES[id].name }), x, GROUND_Y - 66, '#fde68a')
    }
    this.events.push({ type: 'dna' })
    this.events.push({ type: 'progressChanged' })
  }

  /** (F3·26) Aplica los efectos del nuevo clima y lo anuncia. */
  private onWeatherChange(): void {
    this.applyWeatherFx()
    const k = this.weather.kind
    this.toasts.push(t(`weather.${k}.name`), t(`weather.${k}.fx`), WEATHER_COLOR[k], 6)
  }

  /** Recalcula los efectos combinados (clima + atlas) y los aplica a la escuadra y la expedición. */
  private applyWeatherFx(): void {
    this.applyBoons()
    const w = this.weatherFx
    const fx = this.fx
    fx.funds = w.funds; fx.dna = w.dna; fx.xp = w.xp; fx.atk = w.atk; fx.enemyAtk = w.enemyAtk; fx.rare = w.rare; fx.luck = w.luck
    fx.miss = w.miss; fx.fossil = w.fossil; fx.heal = w.heal; fx.energy = w.energy
    const b = this.expedition.biome
    // (L4·29) Fenómeno nocturno de la isla.
    const nf = this.nightBiome !== null && this.nightBiome === b ? NIGHT_FX[this.nightBiome] : null
    if (nf) {
      fx.funds += nf.funds; fx.dna += nf.dna; fx.xp += nf.xp; fx.rare += nf.rare; fx.luck += nf.luck; fx.heal += nf.heal
    }
    if (this.abyss) {
      fx.rare += ABYSS.rare
      fx.dna += ABYSS.dna
    }
    // (F4·34) Campamento base del bioma actual.
    const camp = this.atlas.state.camps[b]
    fx.funds += camp * ATLAS.campFundsPerLevel
    fx.xp += camp * ATLAS.campXpPerLevel
    fx.enemyAtk += camp * ATLAS.campEnemyAtkPerLevel
    // (L5·26) Parajes de la isla dibujados en el cuaderno.
    fx.funds += this.atlas.sketchBonus(b, 'funds')
    fx.dna += this.atlas.sketchBonus(b, 'dna')
    // (F4·33) Avistamiento en vivo en este bioma.
    if (this.atlas.sightingIn(b)) {
      fx.luck += ATLAS.sightingLuck
      fx.rare += ATLAS.sightingRare
    }
    // (F4·37) Sector sembrado activo en este bioma.
    const sec = this.atlas.activeSector()
    if (sec && sec.biome === b) {
      const m = SECTOR_FX[sec.mod]
      fx.funds += m.funds; fx.dna += m.dna; fx.xp += m.xp; fx.enemyAtk += m.enemyAtk; fx.rare += m.rare; fx.luck += m.luck
    }
    // (F5·43) Sinergias de pareja.
    const tm = this.team.state
    for (const s of SYNERGIES) {
      const lv = synergyLevel(tm, s.a, s.b)
      if (lv === 0) continue
      if (s.id === 'patrol') fx.rare += lv * SYNERGY.patrolRare
      else if (s.id === 'bioarchive') fx.dna += lv * SYNERGY.bioarchiveDna
      else if (s.id === 'report') fx.funds += lv * SYNERGY.reportFunds
      else if (s.id === 'rescue') fx.enemyAtk += lv * SYNERGY.rescueEnemyAtk
      else if (s.id === 'field') fx.xp += lv * SYNERGY.fieldXp
    }
    // (L4·14–17) Reliquias, mascota, sonda del vehículo y módulo del dron.
    const c = crewFx(this.crew, b, this.crewFx)
    fx.funds += c.funds
    fx.dna += c.dna
    fx.xp += c.xp
    this.expedition.radarMult = 1 + c.radar
    this.expedition.eliteBonus = c.elite
    this.expedition.drone = this.hasDrone ? this.crew.drone : null
    this.expedition.autoQuick = this.crew.auto
    this.park.supplyMult = 1 + ENGINEER.supplyBoost
    // (F5·42) Motor del vehículo de campo (santuario de nivel 2).
    this.expedition.speedBonus = (this.hasJeep ? VEHICLES.jeepSpeed : 0) + (this.flowActive ? PRODUCTIVITY.flowTrack : 0) + this.boons.speed
    // (F6·48) Flujo.
    if (this.flowActive) {
      fx.funds += PRODUCTIVITY.flowBonus
      fx.xp += PRODUCTIVITY.flowBonus
    }
    // (F4·36) Decisión final de la Crónica.
    const d = this.atlas.state.decision
    if (d === 'genomics') fx.dna += ATLAS.decisionDna
    // (L4·54) Alpinista: cada especie con el rasgo rinde en las islas altas y frías.
    if (HIGH_BIOMES.has(b)) {
      const k = Math.min(LAB.alpinistCap, LAB.alpinistYield * this.park.traitCount('alpinist'))
      fx.funds += k
      fx.dna += k
    }
    // (L4·55) Cladograma y (L4·58) Resonancia Genética.
    fx.xp += this.cladogram.fx.xp
    fx.dna += this.cladogram.fx.dna + (this.lab.resonating ? LAB.resonanceDna : 0)
    // (L2·47) Las dos Notas Perdidas del bioma actual: +5 % de ADN en él.
    if (this.atlas.studied(this.expedition.biome)) fx.dna += ATLAS.noteDna
    if (d === 'outreach') fx.funds += ATLAS.decisionFunds
    // (L3·23) Noche de Auroras: +20 % de XP en invierno.
    if (this.festival === 'aurora') fx.xp += SANCTUARY.festivalAurora
    // (L3·9/15/16) Esqueletos de ADN, impulso del micro-ámbar y suerte de las inclusiones.
    fx.dna += this.lab.skeletonBonus('dna') + this.lab.sampleDna
    // (L3·28) Árbol de Patentes: Genómica (+ADN) y Expedición (+XP).
    treeBonus(this.endgame.tree, this.treeFx)
    fx.dna += this.treeFx.dna + this.boons.dna
    fx.xp += this.treeFx.xp + this.boons.xp
    fx.luck += this.lab.inclusionCount * LAB.inclusionLuck
    this.park.welfareBonus = (d === 'conservation' ? ATLAS.decisionWelfare : 0) + (nf ? nf.welfare : 0) + this.boons.welfare + (this.phenomena.has('rainbow') ? PHENOMENA.welfare : 0)
    this.squadBuffs.weatherAtk = fx.atk
    this.expedition.weatherEnemyAtk = fx.enemyAtk
    this.expedition.weatherRare = fx.rare
    this.expedition.weatherMiss = fx.miss
    this.refreshSquad()
  }

  /** (F4) Efectos combinados actuales (para la interfaz). */
  get runFx(): Readonly<WeatherFx> {
    return this.fx
  }

  /** (F4·32) Metros recorridos: revelan sectores del bioma actual. */
  private explore(meters: number): void {
    const b = this.expedition.biome
    this.daily('explore', meters)
    if (!this.atlas.explore(b, meters)) return
    const n = this.atlas.sectors(b)
    this.toasts.push(t('toast.sector', { n, max: SECTORS }), BIOMES[b].name, '#93c5fd', 5)
    this.events.push({ type: 'progressChanged' })
    this.checkChronicle()
  }

  /** (F4·36) Comprueba si se abre un capítulo nuevo de la Crónica. */
  private checkChronicle(): void {
    const n = this.atlas.advanceChronicle({ species: this.park.speciesCount, parkLevel: this.park.state.level })
    if (n === 0) {
      if (this.atlas.closeBook()) this.onEpilogue()
      return
    }
    this.toasts.push(t('toast.chapter', { n }), t(`chronicle.ch${n}.title` as TranslationKey), '#f0abfc', 7)
    this.openDoors()
    this.events.push({ type: 'complete' })
    this.events.push({ type: 'progressChanged' })
  }

  /** (L4·91) La Crónica se cierra: las catorce islas están en el mapa. */
  private onEpilogue(): void {
    this.lab.state.pureAmber = Math.min(99999, this.lab.state.pureAmber + ATLAS.epilogueAmber)
    this.toasts.push(t('chronicle.epilogue.title'), t('toast.epilogue', { n: ATLAS.epilogueAmber }), '#fde047', 10)
    this.openDoors()
    if (this.mode === 'expedition' && !this.hidden) this.particles.goldenAura(this.specialistX(0), GROUND_Y - 30, 60, 24)
    this.events.push({ type: 'complete' })
    this.events.push({ type: 'progressChanged' })
  }

  /** (F4·33/37) Avistamientos y sector sembrado, una vez por segundo. */
  private atlasSecond(): void {
    const r = this.atlas.update(1, (b) => isBiomeUnlocked(this.expedition.state, b, this.stars))
    if (r.spawned) {
      this.toasts.push(t('toast.sighting', { name: SPECIES[r.spawned.species].name }), BIOMES[r.spawned.biome].name, '#fde047', 6)
      this.events.push({ type: 'progressChanged' })
    }
    if (r.changed) this.applyWeatherFx()
    this.chronicleTimer++
    if (this.chronicleTimer >= 5) {
      this.chronicleTimer = 0
      this.checkChronicle()
    }
    if (this.atlas.complete !== this.chronicleComplete) this.chronicleComplete = this.atlas.complete
  }

  private chronicleTimer = 0

  /** (F5·42) Motor mejorado del vehículo (santuario de nivel 2): +10 % de velocidad. El vehículo acompaña al equipo desde el principio. */
  get hasJeep(): boolean {
    return this.park.state.level >= VEHICLES.jeepParkLevel
  }

  /** (F5·42) Dron de reconocimiento (6 sectores cartografiados). */
  get hasDrone(): boolean {
    return this.atlas.totalSectors() >= VEHICLES.droneSectors
  }

  private droneTimer: number = VEHICLES.droneEvery
  /** Segundos desde el último barrido del dron (el render dibuja el cono mientras es < 1). */
  droneSweep = 9

  private vehicleSecond(): void {
    if (this.droneSweep < 9) this.droneSweep++
    if (!this.hasDrone || this.crew.drone !== 'scan' || this.mode !== 'expedition' || !this.expedition.walking) return
    this.droneTimer--
    if (this.droneTimer > 0) return
    this.droneTimer = VEHICLES.droneEvery
    this.droneSweep = 0
    this.events.push({ type: 'sonar' })
    if (this.rng() < VEHICLES.droneClue) this.expedition.revealClue()
    this.handleExpedition(this.expedition.addRadar(VEHICLES.droneRadar))
  }

  // ---------------------------------------------------------------- (L4·14–19) preparativos de la expedición

  /** x del dron (vuela sobre la segunda mitad de la fila). */
  get droneX(): number {
    return this.specialistX(0) - 64
  }

  /** (L4·13/14/17) Hallazgo extra de fósiles y piezas de esqueleto. */
  get fossilBonus(): number {
    // (L4·54) Fósil Vivo: las especies de esta isla con el rasgo enseñan dónde excavar.
    const living = Math.min(LAB.livingFossilCap, LAB.livingFossil * this.park.traitCount('livingfossil', this.expedition.biome))
    return living + this.crewFx.fossil + this.fx.fossil + (synergyLevel(this.team.state, 'engineer', 'paleontologist') > 0 ? SYNERGY.laserFossil : 0)
  }

  /** (L4·17) Raciones que caben en el vehículo. */
  get rationCap(): number {
    return Math.round((rationCap(this.crew) + this.boons.rations) * this.boons.rationCap)
  }

  private crewSecond(): void {
    const id = unlockRelic(this.crew, this.stats)
    if (id !== null) {
      this.toasts.push(t('toast.relic', { name: t(`relic.${id}.name`) }), t('toast.relicText'), '#f59e0b', 6)
      this.events.push({ type: 'complete' })
      this.events.push({ type: 'progressChanged' })
    }
  }

  /** (L4·14) Equipa o guarda una reliquia (sin coste). */
  toggleRelic(id: RelicId): boolean {
    if (!toggleRelic(this.crew, id)) return false
    this.crewChanged()
    return true
  }

  /** (L4·15) ¿Hay ya una cría rescatada de esta especie? */
  petAvailable(id: PetId): boolean {
    return this.album.state.entries[id].rescued > 0 || this.park.enclosure(id) !== undefined
  }

  /** (L5·63) La que duerme junto a la fogata: la que acompaña al equipo, la especie favorita si es de las suyas o la primera que haya. */
  get firePet(): PetId | null {
    if (this.crew.pet !== null) return this.crew.pet
    const fav = PET_IDS.find((id) => id === this.park.state.favorite)
    if (fav !== undefined && this.petAvailable(fav)) return fav
    return PET_IDS.find((id) => this.petAvailable(id)) ?? null
  }

  /** Lleva una cría con el equipo, o la deja en el Parque (null). */
  setPet(id: PetId | null): boolean {
    if (id !== null && (!PET_IDS.includes(id) || !this.petAvailable(id))) return false
    this.crew.pet = id
    this.crewChanged()
    return true
  }

  /** (L4·16) Módulo del dron. */
  setDroneMode(mode: DroneMode): void {
    this.crew.drone = mode
    this.expedition.squad.droneT = 0
    this.crewChanged()
  }

  /** (L4·17) Siguiente mejora de chasis del vehículo de campo (Madera y Piedra). */
  upgradeVehicle(): BuyResult {
    const cost = vehicleCost(this.crew)
    if (cost === null) return 'max'
    if (this.resources.wood < cost.wood || this.resources.stone < cost.stone) return 'materials'
    this.resources.wood -= cost.wood
    this.resources.stone -= cost.stone
    this.crew.vehicle++
    this.toasts.push(t('toast.vehicle', { n: this.crew.vehicle }), t(`vehicle.level.${this.crew.vehicle}` as TranslationKey), '#fbbf24', 5)
    this.events.push({ type: 'coin' })
    this.crewChanged()
    return 'ok'
  }

  /** (L4·19) Uso automático de un insumo rápido ante Jefes Apex. */
  setAutoQuick(id: QuickId, v: boolean): void {
    this.crew.auto[id] = v
    this.events.push({ type: 'progressChanged' })
  }

  /** (L4·19) Usa ya una Batería de Sobrecarga o un Kit de Reparación. */
  useQuick(id: QuickId): boolean {
    if (!this.expedition.useQuick(id)) return false
    this.quickFeedback(id, this.mode === 'expedition')
    this.events.push({ type: 'progressChanged' })
    return true
  }

  private quickFeedback(id: QuickId, show: boolean): void {
    if (show) {
      this.floats.spawn(t(id === 'battery' ? 'float.battery' : 'float.repair'), this.specialistX(1), GROUND_Y - 88, id === 'battery' ? '#fde047' : '#6ee7b7', true)
      this.particles.goldenAura(this.specialistX(2), GROUND_Y - 26, 40, 14)
    }
    this.events.push({ type: 'ability', id: id === 'battery' ? 'flare' : 'calmProtocol' })
  }

  private crewChanged(): void {
    this.applyWeatherFx()
    this.events.push({ type: 'click' })
    this.events.push({ type: 'progressChanged' })
  }

  /** (L4·12) Coste de subir una cerca con el descuento de la Bio-Ingeniera. */
  fenceCost(fence: number): number {
    return Math.ceil(fenceUpgradeCost(fence) * (1 - ENGINEER.fenceDiscount))
  }

  fenceMats(fence: number): { wood: number; stone: number } {
    const m = fenceMaterials(fence)
    return { wood: Math.ceil(m.wood * (1 - ENGINEER.fenceDiscount)), stone: Math.ceil(m.stone * (1 - ENGINEER.fenceDiscount)) }
  }

  /** (F5·43) Burbuja de diálogo activa: quién habla, qué línea y cuánto le queda. */
  readonly banter = { who: 'tracker' as SpecialistId, line: 0, left: 0, duo: null as 'mesh' | 'laser' | null }
  private banterTimer: number = SYNERGY.banterMin

  private banterSecond(): void {
    if (this.banter.left > 0) this.banter.left--
    if (!this.settings.banter || this.hidden) return
    this.banterTimer--
    if (this.banterTimer > 0) return
    this.banterTimer = SYNERGY.banterMin + Math.floor(this.rng() * (SYNERGY.banterMax - SYNERGY.banterMin))
    const who = SPECIALIST_IDS[Math.floor(this.rng() * SPECIALIST_IDS.length)] ?? 'tracker'
    this.banter.who = who
    this.banter.line = 1 + Math.floor(this.rng() * SYNERGY.banterLines)
    this.banter.left = SYNERGY.banterLife
    this.banter.duo = null
    // (L4·13) La Bio-Ingeniera a veces habla con su pareja de sinergia.
    if (who === 'engineer' && this.rng() < SYNERGY.duoChance) {
      this.banter.duo = this.rng() < 0.5 ? 'mesh' : 'laser'
      this.banter.line = 1 + Math.floor(this.rng() * SYNERGY.duoLines)
    }
  }

  /** (F4·34) Construye o mejora el campamento base de un bioma. */
  buildCamp(b: BiomeId): BuyResult {
    const cost = this.atlas.campCost(b)
    if (!cost) return 'max'
    if (!this.atlas.campReady(b)) return 'locked'
    if (this.resources.wood < cost.wood || this.resources.stone < cost.stone) return 'materials'
    if (!this.spend(cost.funds)) return 'funds'
    this.resources.wood -= cost.wood
    this.resources.stone -= cost.stone
    const before = supplyLines(this.atlas.state.camps, b)
    this.atlas.buildCamp(b)
    const camps = this.atlas.state.camps
    if (supplyLines(camps, b) > before) {
      const names = neighbours(b).filter((x) => camps[x] >= ATLAS.supply.camp).map((x) => BIOMES[x].name)
      this.toasts.push(t('toast.supply'), `${BIOMES[b].name} – ${names.join(', ')}`, '#fbbf24', 7)
      this.events.push({ type: 'supply' })
    } else this.toasts.push(t('toast.camp', { n: camps[b] }), BIOMES[b].name, '#fbbf24', 5)
    this.applyWeatherFx()
    this.checkChronicle()
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** (F4·36) Decisión final de la Crónica: completa la Crónica principal. */
  decideChronicle(d: Exclude<Decision, 'none'>): boolean {
    if (!this.atlas.decide(d)) return false
    this.chronicleComplete = true
    this.applyWeatherFx()
    this.toasts.push(t('toast.chronicleDone'), t(`chronicle.decision.${d}.name`), '#f0abfc', 8)
    this.events.push({ type: 'complete' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** (F4·37) Explora un Sector Inexplorado sembrado: lleva la expedición a su bioma. */
  startSector(code: number): 'ok' | 'locked' {
    const sec = seededSector(code)
    if (!isBiomeUnlocked(this.expedition.state, sec.biome, this.stars)) return 'locked'
    this.leaveRaid()
    this.atlas.startSector(code)
    this.levelTime = 0
    if (this.expedition.biome !== sec.biome) this.setBiome(sec.biome)
    this.applyWeatherFx()
    this.toasts.push(sectorCodeText(code), t(`sector.mod.${sec.mod}`), '#67e8f9', 6)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** Código aleatorio para un sector nuevo. */
  randomSectorCode(): number {
    return Math.floor(this.rng() * 10000)
  }

  // ---------------------------------------------------------------- (L3·25–32) Endgame del archipiélago

  /** 1 Hz: calendario (anti-retroceso), semana, migración, Sima, encargos, archivo y modificadores. */
  private endgameSecond(now: number): void {
    const eg = this.endgame
    // (L4·46–47) Pintura o marco recién ganado.
    const got = cosmeticMask(eg.archive)
    const fresh = this.cosmetics < 0 ? 0 : got & ~this.cosmetics
    this.cosmetics = got
    if (fresh !== 0) {
      PAINT_IDS.forEach((id, i) => { if (fresh & (1 << i)) this.toasts.push(t('toast.paint'), t(`paint.${id}`), '#fbbf24', 6) })
      PHOTO_FRAME_IDS.forEach((id, i) => { if (fresh & (1 << (i + PAINT_IDS.length))) this.toasts.push(t('toast.frame'), t(`photo.frame.${id}`), '#fbbf24', 6) })
      STYLE_IDS.forEach((id, i) => { if (fresh & (1 << (i + PAINT_IDS.length + PHOTO_FRAME_IDS.length))) this.toasts.push(t('toast.style'), t(`style.${id}`), '#fbbf24', 6) })
    }
    const day = effectiveDay(eg, now)
    const week = weekOfDay(day)
    const first = this.park.survey === null
    this.refreshSurvey(week, first)
    this.refreshExhibit(week, first)
    this.quizSecond(day)
    this.continentSecond()
    if (this.weekly.week !== week) this.weekly = weeklyPlan(week)
    if (eg.weekly.week !== week) {
      const fresh = eg.weekly.week !== 0
      eg.weekly.week = week
      eg.weekly.clears = 0
      eg.weekly.active = false
      if (fresh && this.weeklyAvailable) this.toasts.push(t('toast.weeklyNew'), this.weeklyModsText(), '#38bdf8', 6)
    }
    if (this.migration.day !== day) {
      const first = this.migration.day !== 0
      this.migration = migrationFor(day)
      if (first) this.toasts.push(t('toast.migration'), this.migrationText(), '#fde047', 6)
    }
    // (27) El Jefe Apex rotativo de la Sima cambia cada semana.
    APEX_ROTATION.rift = week % APEX_BOSSES.geothermal_rift.length
    // (27) Sima Geotérmica: Crónica completa o 1 Nueva Reserva.
    const opens = this.chronicleComplete || this.prestige.count >= 1
    if (opens && !this.expedition.state.riftOpen) {
      this.expedition.state.riftOpen = true
      this.toasts.push(t('toast.biomeUnlocked'), BIOMES.geothermal_rift.name, '#22d3ee', 8)
      this.events.push({ type: 'progressChanged' })
    }
    // (L4·23) Una Nueva Reserva abre también la Cuenca del Pérmico.
    if (this.prestige.count >= 1 && !this.expedition.state.permianOpen) {
      const already = isBiomeUnlocked(this.expedition.state, 'permian_basin')
      this.expedition.state.permianOpen = true
      if (!already) this.toasts.push(t('toast.biomeUnlocked'), BIOMES.permian_basin.name, '#fb923c', 8)
    }
    // (26) Encargos de la Dra. Mar Arce tras la Crónica.
    if (opens && !eg.research.unlocked) {
      eg.research.unlocked = true
      this.toasts.push(t('toast.researchOpen'), t('toast.researchOpenText'), '#f0abfc', 8)
    }
    const v = this.researchNow()
    if (v && v.ready && this.researchToasted !== eg.research.step) {
      this.researchToasted = eg.research.step
      this.toasts.push(t('toast.researchReady'), t(`research.${v.id}.title`), '#f0abfc', 6)
      this.events.push({ type: 'progressChanged' })
    }
    // (32) Archivo de Récords Históricos.
    const a = eg.archive
    for (const b of BIOME_IDS) a.deepest = Math.max(a.deepest, this.expedition.campaign.level[b] - 1)
    a.bestStreak = Math.max(a.bestStreak, this.streak.state.longest)
    a.skeletons = Math.max(a.skeletons, this.lab.completeCount)
    if (this.pomodoro.isFocus) a.focusSeconds++
    // (30) Récord de nivel del sector activo en su bioma.
    const sec = this.atlas.activeSector()
    if (sec && !this.expedition.raid && sec.biome === this.expedition.biome) noteRecord(eg.records, this.atlas.state.sectorCode, this.expedition.level - 1, 0)
    this.applyEndgameMods()
  }

  /** Vuelca a la expedición los modificadores de la semanal, la migración del día y el Árbol. */
  private applyEndgameMods(): void {
    const m = this.expedition.mods
    const reto = this.retoInPlay ? this.reto : null
    weeklyEffect(this.weeklyInPlay ? this.weekly.mods : reto ? reto.mods : [], this.weeklyFx)
    m.target = reto ? reto.species : null
    const w = this.weeklyFx
    m.diet = w.diet
    m.eliteMult = w.eliteMult
    m.enemyHpMult = w.enemyHpMult
    m.enemyAtkMult = w.enemyAtkMult
    m.lootMult = w.lootMult
    m.ancestral = w.ancestral
    m.migrant = DEMO_MODE || this.expedition.raid ? null : this.migration.species
    m.migrantBiome = this.migration.to
    treeBonus(this.endgame.tree, this.treeFx)
    if (w.fog && this.weather.enabled && this.weather.kind !== 'fog') this.weather.sanitize(this.weatherOptions())
  }

  /** Cuenta una baja para el Archivo y los encargos (Fosa Abisal, Ancestrales, migratoria). */
  private noteDefeat(species: SpeciesId, ancestral: boolean): void {
    const eg = this.endgame
    eg.archive.kills++
    if (ancestral) eg.archive.ancestralKills++
    if (this.abyss) eg.counters.abyssKills++
    if (species === this.migration.species && this.expedition.biome === this.migration.to) eg.counters.migrantKills++
  }

  /** Jefe Apex vencido: semanal (premios por tramo) y récord de tiempo del sector. */
  private onLevelComplete(biome: PlayableBiomeId, level: number): void {
    const eg = this.endgame
    const sec = this.atlas.activeSector()
    if (sec && sec.biome === biome && noteRecord(eg.records, this.atlas.state.sectorCode, level, this.levelTime)) {
      this.toasts.push(t('toast.sectorRecord'), t('toast.sectorRecordText', { code: sectorCodeText(this.atlas.state.sectorCode), level, time: clock(this.levelTime) }), '#67e8f9', 5)
    }
    if (this.retoInPlay) this.onRetoLevel(level, this.levelTime)
    this.levelTime = 0
    if (currentLeg(eg.traverse) === biome) this.legDone = true
    if (!this.weeklyInPlay || biome !== this.weeklyBiomeNow || eg.weekly.clears >= ENDGAME.weeklyTiers) return
    eg.weekly.clears++
    const r = weeklyReward(eg.weekly.clears)
    this.contracts.state.medals += r.medals
    this.contracts.state.fossils += r.fossils
    if (r.amber > 0) this.lab.state.pureAmber = Math.min(99999, this.lab.state.pureAmber + r.amber)
    this.toasts.push(t('toast.weeklyTier', { n: eg.weekly.clears, max: ENDGAME.weeklyTiers }), t('toast.weeklyReward', { m: r.medals, f: r.fossils, a: r.amber }), '#38bdf8', 6)
    if (eg.weekly.clears >= ENDGAME.weeklyTiers) {
      eg.weekly.fullWeeks++
      eg.weekly.active = false
      this.applyEndgameMods()
      this.weather.sanitize(this.weatherOptions())
    }
    this.events.push({ type: 'progressChanged' })
  }

  /** (25) La Expedición Semanal se abre con 5 expediciones completadas en la reserva (o tras la Crónica). */
  get weeklyAvailable(): boolean {
    return !DEMO_MODE && (totalCompleted(this.expedition.state) >= ENDGAME.weeklyMinRuns || this.expedition.state.riftOpen)
  }

  /** Isla donde se juega esta semana (la sorteada o la última base abierta). */
  get weeklyBiomeNow(): BaseBiomeId {
    return weeklyBiome(this.weekly, (b) => isBiomeUnlocked(this.expedition.state, b, this.stars))
  }

  /** ¿La semanal está activa y la expedición va por su isla? */
  get weeklyInPlay(): boolean {
    return this.endgame.weekly.active && !this.expedition.raid && this.expedition.biome === this.weeklyBiomeNow
  }

  /** Días para el próximo lunes (1..7). */
  get weeklyDaysLeft(): number {
    return 7 - weekdayOf(this.endgame.maxDay)
  }

  weeklyModsText(): string {
    return this.weekly.mods.map((m) => t(`weekly.mod.${m}`)).join(' + ')
  }

  startWeekly(): boolean {
    const w = this.endgame.weekly
    if (!this.weeklyAvailable || w.clears >= ENDGAME.weeklyTiers) return false
    this.leaveRaid()
    this.stopReto()
    this.stopTraverse()
    w.active = true
    const b = this.weeklyBiomeNow
    this.applyEndgameMods()
    // Se empieza desde la oleada 1: los modificadores valen para toda la expedición.
    if (this.expedition.biome !== b) this.setBiome(b)
    else this.expedition.restart()
    this.levelTime = 0
    this.applyEndgameMods()
    this.weather.sanitize(this.weatherOptions())
    this.applyWeatherFx()
    this.setMode('expedition')
    this.toasts.push(t('toast.weeklyStart'), this.weeklyModsText(), '#38bdf8', 6)
    this.events.push({ type: 'progressChanged' })
    return true
  }

  stopWeekly(): void {
    this.endgame.weekly.active = false
    this.applyEndgameMods()
    this.weather.sanitize(this.weatherOptions())
    this.applyWeatherFx()
    this.events.push({ type: 'progressChanged' })
  }

  // ---------------------------------------------------------------- (L4·30) Travesía del Archipiélago

  /** Islas abiertas ahora mismo. */
  get openIsles(): number {
    let n = 0
    for (const b of BIOME_IDS) if (isBiomeUnlocked(this.expedition.state, b, this.stars)) n++
    return n
  }

  get traverseAvailable(): boolean {
    return !DEMO_MODE && this.openIsles >= TRAVERSE.legs
  }

  /** Oleadas superadas del viaje en curso (0..18). */
  get traverseWaves(): number {
    return wavesDone(this.endgame.traverse, this.expedition.state.stage)
  }

  startTraverse(): boolean {
    const tr = this.endgame.traverse
    if (!this.traverseAvailable || tr.active) return false
    const legs = rollLegs(this.rng, (b) => isBiomeUnlocked(this.expedition.state, b, this.stars))
    if (!legs) return false
    this.leaveRaid()
    this.stopReto()
    if (this.endgame.weekly.active) this.stopWeekly()
    beginTraverse(tr, legs)
    this.legDone = false
    this.toasts.push(t('toast.traverseStart'), legs.map((b) => BIOMES[b].name).join(' · '), '#67e8f9', 7)
    this.enterLeg()
    this.setMode('expedition')
    return true
  }

  stopTraverse(): void {
    if (!this.endgame.traverse.active) return
    endTraverse(this.endgame.traverse)
    this.legDone = false
    this.toasts.push(t('toast.traverseStop'), t('toast.traverseStopText'), '#a8a29e', 4)
    this.events.push({ type: 'progressChanged' })
  }

  /** Lleva al equipo a la isla de la etapa en curso, desde la oleada 1. */
  private enterLeg(): void {
    const b = currentLeg(this.endgame.traverse)
    if (b === null) return
    if (this.expedition.biome === b) this.expedition.restart()
    else if (!this.setBiome(b)) {
      this.stopTraverse()
      return
    }
    this.levelTime = 0
    this.events.push({ type: 'progressChanged' })
  }

  /** Jefe de la etapa vencido: siguiente isla o, tras la tercera, prima del 35 % sobre todo lo ganado. */
  private nextLeg(): void {
    this.legDone = false
    const tr = this.endgame.traverse
    if (!tr.active) return
    if (tr.leg < TRAVERSE.legs - 1) {
      tr.leg++
      const b = currentLeg(tr)
      if (b !== null) this.toasts.push(t('toast.traverseLeg', { n: tr.leg + 1, max: TRAVERSE.legs }), BIOMES[b].name, '#67e8f9', 6)
      this.enterLeg()
      return
    }
    const k = TRAVERSE.bonus
    const funds = Math.round(tr.funds * k)
    const xp = Math.round(tr.xp * k)
    const [r, w, s] = [Math.round(tr.rations * k), Math.round(tr.wood * k), Math.round(tr.stone * k)]
    tr.runs++
    endTraverse(tr)
    this.earn(funds)
    this.teamXp(xp)
    this.addResources(r, w, s, this.specialistX(0), this.mode === 'expedition', true)
    this.toasts.push(t('toast.traverseDone'), t('toast.traverseReward', { f: formatNumber(funds), x: formatNumber(xp), r, w, s }), '#fde047', 9)
    if (this.mode === 'expedition') this.particles.goldenAura(this.specialistX(2), GROUND_Y - 30, 60, 24)
    this.events.push({ type: 'complete' })
    this.events.push({ type: 'progressChanged' })
  }

  // ---------------------------------------------------------------- (L4·71–80) economía científica

  /** Una vez por segundo: barco, subvenciones e hitos de presupuesto. */
  private worksSecond(now: number): void {
    const w = this.works
    const level = this.park.state.level
    if (tickBarter(w.barter, this.workClock(now), level, this.fundsPerMinute())) {
      w.barter.lot = surplusLot(w.barter.block, level, {
        wood: this.resources.wood, stone: this.resources.stone, dna: this.spareDna(0),
        piece: this.lab.completeCount < SKELETON_IDS.length, inclusion: this.lab.inclusionCount < INCLUSION_IDS.length,
      })
      if (this.park.speciesCount > 0) this.toasts.push(t('toast.barter'), t(w.barter.lot ? 'toast.barterLot' : 'toast.barterText'), '#7dd3fc', 5)
      this.events.push({ type: 'progressChanged' })
    }
    for (const id of noteGrants(w.grants, this.countGrants(), this.grantBuf)) {
      this.toasts.push(t('toast.grantReady'), t(`grant.${id}.name`), '#f0abfc', 6)
      this.events.push({ type: 'progressChanged' })
    }
    const n = budgetReached(this.totalFunds)
    if (this.budgetSeen >= 0) for (let i = this.budgetSeen; i < n; i++) {
      this.toasts.push(t('toast.budget', { n: formatNumber(BUDGET.marks[i] ?? 0) }), t(`budget.${budgetPerk(i)}`), '#fde047', 7)
      this.events.push({ type: 'complete' })
      this.events.push({ type: 'progressChanged' })
    }
    this.budgetSeen = n
    // Semana y día de las incursiones y los retos.
    const week = this.weekly.week
    const r = w.raids
    if (r.week !== week) {
      r.week = week
      r.paid = 0
      r.weekBest = 0
    }
    if (r.day !== this.endgame.maxDay) {
      r.day = this.endgame.maxDay
      r.dayPaid = 0
    }
    if (w.reto.week !== week) {
      w.reto.week = week
      w.reto.paid = 0
    }
  }

  /** Reparte por los sistemas las mejoras permanentes (I+D, hitos y rama Santuario y Visitantes). */
  private applyBoons(): void {
    const b = computeBoons(this.works.tech, this.totalFunds, this.endgame.tree.visit, this.boons)
    const p = this.park
    p.supplyCap = SUPPLIES.cap * b.supplyCap
    p.powerUse = b.powerUse
    p.foodUse = b.foodUse
    p.incidentRate = b.incidents
    p.breedBonus = b.breed
    p.tipBonus = b.tips
    p.rnd = this.works.tech.length > 0
    this.incubator.extraSlots = b.eggs
  }

  // (71) Centro de I+D

  hasTech(id: TechId): boolean {
    return this.works.tech.includes(id)
  }

  /** Tecnologías investigadas, un bit por cada una (para el edificio). */
  get techMask(): number {
    return techMask(this.works.tech)
  }

  /** Por qué no se puede investigar todavía ('ok' = se puede). */
  techState(id: TechId): TechResult {
    if (this.hasTech(id)) return 'max'
    if (nextTech(this.works.tech, branchOf(id)) !== id) return 'locked'
    const c = techCost(id)
    if (this.funds < c.funds) return 'funds'
    if (this.contracts.state.fossils < c.fossils) return 'fossils'
    return this.resources.wood < c.wood || this.resources.stone < c.stone ? 'materials' : 'ok'
  }

  buyTech(id: TechId): TechResult {
    const r = this.techState(id)
    if (r !== 'ok') return r
    const c = techCost(id)
    this.spend(c.funds)
    this.contracts.state.fossils -= c.fossils
    this.resources.wood -= c.wood
    this.resources.stone -= c.stone
    this.works.tech.push(id)
    this.applyWeatherFx()
    this.toasts.push(t('toast.tech', { n: this.works.tech.length, max: TECH_IDS.length }), t(`tech.${id}.name`), '#7dd3fc', 6)
    this.events.push({ type: 'complete' })
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  // (72) Barco de Suministros

  /** Los trueques del barco que está en el muelle: los 3 de siempre y, a veces, el Lote de Excedentes. */
  get barterOffers(): readonly BarterOffer[] {
    const b = this.works.barter
    const key = `${b.block}|${b.park}|${b.income}|${b.lot ? b.lot.give.n : 0}`
    if (key !== this.offerKey) {
      this.offerKey = key
      const usual = offersFor(b.block, b.park, b.income)
      this.offers = b.lot ? [...usual, b.lot] : usual
    }
    return this.offers
  }

  /** Milisegundos hasta el próximo barco. */
  barterLeft(now: number): number {
    return barterLeft(this.works.barter, this.workClock(now))
  }

  private stock(g: BarterGood): number {
    switch (g) {
      case 'funds': return this.funds
      case 'wood': return this.resources.wood
      case 'stone': return this.resources.stone
      case 'rations': return this.resources.rations
      case 'fossils': return this.contracts.state.fossils
      case 'amber': return this.lab.state.pureAmber
      case 'dna': return this.spareDna(0)
      case 'piece':
      case 'inclusion': return 0
      default: return this.supplies[g]
    }
  }

  private move(g: BarterGood, n: number): void {
    switch (g) {
      case 'funds': this.funds += n; break
      case 'wood': this.resources.wood += n; break
      case 'stone': this.resources.stone += n; break
      case 'rations': {
        const r = this.resources
        r.rations += n
        r.bought = Math.min(r.bought, r.rations)
        break
      }
      case 'fossils': this.contracts.state.fossils += n; break
      case 'amber': this.lab.state.pureAmber = Math.min(99999, this.lab.state.pureAmber + n); break
      case 'dna': this.spareDna(Math.max(0, -n)); break
      case 'piece':
      case 'inclusion': this.unwrap(g); break
      default: this.supplies[g] += n
    }
  }

  /** (L5·47) ADN que sobra: el de las especies con el genoma completo, salvo el objetivo del laboratorio. Con `take`, además lo entrega. */
  private spareDna(take: number): number {
    const dna = this.incubator.state.dna
    let all = 0
    for (const id of SPECIES_IDS) if (id !== this.lab.state.target && this.genome.purity(id) >= 100) all += dna[id]
    for (const id of SPECIES_IDS) {
      if (take <= 0) break
      if (id === this.lab.state.target || this.genome.purity(id) < 100) continue
      const n = Math.min(take, dna[id])
      dna[id] -= n
      take -= n
    }
    return all
  }

  // ---------------------------------------------------------------- (L5·54 y 56) Enciclopedia viva

  /** La pregunta del día, y el empujón que se quedó esperando un huevo. */
  private quizSecond(day: number): void {
    const fresh = this.quiz.ensure(day, this.expedition.state.seed, () => SPECIES_IDS.filter((id) => this.album.state.entries[id].seen && demoSpeciesAllowed(id)), QUIZ_POOL)
    if (fresh) this.events.push({ type: 'progressChanged' })
    if (this.quiz.state.owed <= 0 || !this.incubator.current) return
    this.quiz.state.owed--
    this.handleIncubator(this.incubator.boost(QUIZ.egg))
  }

  /** Contesta la pregunta del día. Acertar empuja el huevo y da un fósil; fallar, solo enseña la respuesta. */
  answerQuiz(i: number): QuizResult | null {
    const r = this.quiz.answer(i)
    if (r === null) return null
    if (r === 'right') {
      this.contracts.state.fossils += QUIZ.fossils
      if (this.incubator.current) this.handleIncubator(this.incubator.boost(QUIZ.egg))
      else this.quiz.state.owed = Math.min(9, this.quiz.state.owed + 1)
      this.events.push({ type: 'complete' })
    }
    this.events.push({ type: 'progressChanged' })
    return r
  }

  private readonly seenSpecies = (id: SpeciesId): boolean => this.album.state.entries[id].seen
  private continentsSeen = -1

  /** Lo descubierto de un continente. */
  continent(c: ContinentId): ContinentView {
    return continentView(c, this.seenSpecies, demoSpeciesAllowed)
  }

  /** Medallas por Continente: se miran solo cuando cambia lo visto; si llegan varias a la vez, un solo aviso. */
  private continentSecond(): void {
    const n = this.album.seenCount
    if (n === this.continentsSeen) return
    this.continentsSeen = n
    const paid = this.album.state.continents
    const names: string[] = []
    let medals = 0
    CONTINENT_IDS.forEach((c, i) => {
      const { rank } = this.continent(c)
      const had = paid[i] ?? 0
      if (rank <= had) return
      medals += continentMedals(had, rank)
      paid[i] = rank
      names.push(t('toast.continentRow', { name: t(`continent.${c}`), rank: t(`continent.rank.${rank as 1 | 2 | 3}`) }))
    })
    if (medals === 0) return
    this.contracts.state.medals += medals
    this.toasts.push(t('toast.continent', { n: medals }), names.join(' · '), '#fbbf24', 7)
    this.events.push({ type: 'complete' })
    this.events.push({ type: 'progressChanged' })
  }

  /** (L5·47) Abre el lote: una pieza de esqueleto que falta o una inclusión; si justo ya no falta, la otra. */
  private unwrap(prize: SurplusPrize): void {
    const piece = prize === 'piece' ? this.lab.dropPiece() : null
    const inclusion = piece ? null : this.lab.dropInclusion()
    if (piece) this.gainPiece(piece, 0, false)
    else if (inclusion) this.gainInclusion(inclusion, 0, false)
    else {
      const other = this.lab.dropPiece()
      if (other) this.gainPiece(other, 0, false)
    }
  }

  /** ¿Qué impide el trueque `i`? null = nada. */
  barterBlock(i: number): 'taken' | 'short' | 'full' | null {
    const o = this.barterOffers[i]
    if (!o || this.works.barter.block < 0 || isTaken(this.works.barter, i)) return 'taken'
    if ((o.get.good === 'piece' || o.get.good === 'inclusion') && this.lab.completeCount >= SKELETON_IDS.length && this.lab.inclusionCount >= INCLUSION_IDS.length) return 'taken'
    if (this.stock(o.give.good) < o.give.n) return 'short'
    const crate = FIELD_SUPPLY_IDS.find((id) => id === o.get.good)
    return crate !== undefined && this.supplies[crate] + o.get.n > FIELD_SUPPLIES.max ? 'full' : null
  }

  /** Hace el trueque entero o no hace nada. */
  trade(i: number): boolean {
    const o = this.barterOffers[i]
    if (!o || this.barterBlock(i) !== null) return false
    this.move(o.give.good, -o.give.n)
    this.move(o.get.good, o.get.n)
    const b = this.works.barter
    b.taken |= 1 << i
    b.trades++
    this.toasts.push(t('toast.traded'), t(docked(b) ? 'toast.tradedText' : 'toast.tradedAll'), '#7dd3fc', 4)
    this.events.push({ type: 'coin' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  // (73) Subvenciones Científicas

  private countGrants(): GrantProgress {
    const p = this.grantNow
    census(this.park.species(this.rosterBuf), p)
    p.rift = this.endgame.archive.ancestralKills
    p.genebank = this.incubator.state.hatched
    p.observatory = this.endgame.archive.photos
    p.births = this.park.state.naturalHatched
    p.route = 0
    for (const b of BIOME_IDS) p.route += this.expedition.campaign.best[b] - 1
    p.variation = this.stats.morphsSeen
    return p
  }

  /** Subvenciones listas para cobrar. */
  get grantsReady(): number {
    let n = 0
    for (const id of GRANT_IDS) if (grantReady(this.works.grants, id)) n++
    return n
  }

  /** Premio de la etapa en curso de un proyecto (null si ya está terminado). */
  grantReward(id: GrantId): GrantReward | null {
    const stage = this.works.grants.claimed[id]
    return stage >= GRANTS.stages ? null : grantReward(id, stage, this.fundsPerMinute())
  }

  claimGrant(id: GrantId): boolean {
    const s = this.works.grants
    if (!grantReady(s, id)) return false
    const r = this.grantReward(id)
    if (!r) return false
    s.claimed[id]++
    this.earn(r.funds)
    this.contracts.state.fossils += r.fossils
    this.contracts.state.medals += r.medals
    this.lab.state.pureAmber = Math.min(99999, this.lab.state.pureAmber + r.amber)
    this.endgame.archive.grants = grantMask(s)
    this.toasts.push(t('toast.grantPaid', { name: t(`grant.${id}.name`), n: s.claimed[id], max: grantGoals(id).length }), t('toast.grantReward', { f: formatNumber(r.funds), o: r.fossils, m: r.medals, a: r.amber }), '#f0abfc', 7)
    if (r.prize && 'palette' in r.prize) this.toasts.push(t('toast.grantPalette'), t(`wardrobe.grant${r.prize.palette}` as TranslationKey), '#fbbf24', 6)
    this.events.push({ type: 'complete' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  // (74–75) Incursiones: Simulacro de Contención y Expedición Sin Fin

  private readonly isOpen = (b: PlayableBiomeId): boolean => isBiomeUnlocked(this.expedition.state, b, this.stars)

  /** Los 5 Jefes de la semana (menos de 5 si aún faltan islas por abrir) y el escenario. */
  rushRoster(): { bosses: readonly SpeciesId[]; biome: PlayableBiomeId } {
    return { bosses: rushBosses(this.weekly.week, this.isOpen), biome: rushBiome(this.weekly.week, this.isOpen) }
  }

  get rushAvailable(): boolean {
    return !DEMO_MODE && totalCompleted(this.expedition.state) >= RAID.rushMinRuns && this.rushRoster().bosses.length >= RAID.rushBosses
  }

  get endlessAvailable(): boolean {
    return !DEMO_MODE && this.expedition.state.riftOpen
  }

  /** Oleada en la que empezaría ahora la Expedición Sin Fin. */
  get endlessFrom(): number {
    return this.endlessNow().from
  }

  private endlessNow(): RaidPlan {
    return endlessPlan(this.works.raids.depth, squadPower(this.expedition.squad.stats))
  }

  startRush(): boolean {
    if (!this.rushAvailable) return false
    const power = referencePower(this.expedition.campaign.best, this.isOpen)
    return this.beginRaid(rushPlan(this.weekly.week, power, this.isOpen), 'toast.rushStart', 'toast.rushStartText')
  }

  startEndless(): boolean {
    if (!this.endlessAvailable) return false
    return this.beginRaid(this.endlessNow(), 'toast.endlessStart', 'toast.endlessStartText')
  }

  /** Como los demás desafíos, lleva la vista a la expedición: quien pulsa «Empezar» en el Parque quiere verlo. */
  private beginRaid(plan: RaidPlan, title: TranslationKey, text: TranslationKey): boolean {
    this.leaveRaid()
    this.setMode('expedition')
    this.homeTime = this.levelTime
    this.expedition.startRaid(plan)
    this.raidScene()
    this.toasts.push(t(title), t(text, { n: plan.from }), '#fb923c', 6)
    this.events.push({ type: 'ability', id: 'scan' })
    return true
  }

  /** Deja la incursión y vuelve a la expedición donde estaba. Devuelve si había alguna en curso. */
  leaveRaid(): boolean {
    if (!this.expedition.leaveRaid()) return false
    this.raidScene()
    return true
  }

  /** El escenario ha cambiado de golpe (entra o sale una incursión): partículas, clima, terreno y modificadores. */
  private raidScene(): void {
    this.levelTime = this.homeTime
    this.applyEndgameMods()
    this.ambient.setKind(ambientFor(this.mode, this.expedition.biome))
    this.weather.sanitize(this.weatherOptions())
    this.applyWeatherFx()
    this.terrain.clear()
    this.trail.clear()
    this.events.push({ type: 'progressChanged' })
  }

  private onRaidWave(kind: RaidKind, wave: number, show: boolean): void {
    this.addResources(RESOURCES.wave.rations, RESOURCES.wave.wood, RESOURCES.wave.stone, this.specialistX(0), false)
    const r = this.works.raids
    if (kind === 'rush') {
      // Cada Jefe paga una vez por semana.
      const paid = r.paid < wave
      const medals = paid ? (RAID.rushMedals[wave - 1] ?? 0) : 0
      const fossils = paid ? (RAID.rushFossils[wave - 1] ?? 0) : 0
      r.paid = Math.max(r.paid, wave)
      this.contracts.state.medals += medals
      this.contracts.state.fossils += fossils
      this.toasts.push(t('toast.rushWave', { n: wave, max: RAID.rushBosses }), t(paid ? 'toast.rushWavePaid' : 'toast.rushWaveText', { m: medals, f: fossils }), '#fb923c', 5)
    } else {
      const record = wave > r.depth
      if (isMark(wave)) {
        const amber = endlessPay(wave, r.dayPaid, r.depth)
        r.dayPaid = Math.max(r.dayPaid, wave)
        this.lab.state.pureAmber = Math.min(99999, this.lab.state.pureAmber + amber)
        this.toasts.push(t('toast.endlessMark', { n: wave }), t(amber > 0 ? 'toast.endlessAmber' : 'toast.endlessPaid', { a: amber }), record ? '#fde047' : '#fb923c', 5)
      } else if (show) this.floats.spawn(t('float.depth', { n: wave }), this.specialistX(0), GROUND_Y - 104, record ? '#fde047' : '#fdba74', record)
      r.depth = Math.max(r.depth, wave)
    }
    this.events.push({ type: 'progressChanged' })
  }

  private onRaidEnd(kind: RaidKind, won: boolean, wave: number, time: number): void {
    const r = this.works.raids
    if (kind === 'endless') this.toasts.push(t('toast.endlessEnd', { n: wave }), t('toast.endlessEndText', { n: r.depth }), '#fb923c', 8)
    else if (!won) this.toasts.push(t('toast.rushLost'), t('toast.rushLostText', { n: wave, max: RAID.rushBosses }), '#f87171', 8)
    else {
      const secs = Math.max(1, Math.round(time))
      const record = r.best === 0 || secs < r.best
      r.wins++
      r.weekBest = r.weekBest === 0 ? secs : Math.min(r.weekBest, secs)
      r.best = r.best === 0 ? secs : Math.min(r.best, secs)
      this.toasts.push(t('toast.rushWon', { t: clock(secs) }), t(record ? 'toast.rushRecord' : 'toast.rushBest', { t: clock(r.best) }), '#fde047', 9)
      if (this.mode === 'expedition') this.particles.goldenAura(this.specialistX(2), GROUND_Y - 30, 60, 24)
      this.events.push({ type: 'complete' })
    }
    this.events.push({ type: 'progressChanged' })
  }

  // (76) Retos con código

  /** Los retos se abren a la vez que la Expedición Semanal. */
  get retoAvailable(): boolean {
    return this.weeklyAvailable
  }

  /** Reto en curso (null si no hay). */
  get currentReto(): Reto | null {
    return this.reto
  }

  /** ¿El reto está activo y la expedición va por su isla? */
  get retoInPlay(): boolean {
    return this.reto !== null && !this.expedition.raid && this.expedition.biome === this.reto.biome
  }

  /** Código de un reto hecho a medida, o null si los modificadores no encajan en esa isla. */
  makeReto(biome: BiomeId, mods: Reto['mods'], species: SpeciesId): string | null {
    if (!pairFits(mods[0], mods[1], biome) || !livesIn(SPECIES[species], biome)) return null
    return encodeReto({ biome, mods, species, week: this.weekly.week })
  }

  randomReto(): Reto {
    return randomReto(this.rng, this.weekly.week, this.isOpen)
  }

  /** Lee un texto pegado: si trae la marca de un amigo, la guarda para comparar. */
  importReto(text: string): RetoText | null {
    const r = readReto(text)
    if (!r) return null
    const m = touchMark(this.works.reto, r.code)
    if (r.level > 0) {
      m.rivalLevel = r.level
      m.rivalTime = r.time
    }
    this.events.push({ type: 'progressChanged' })
    return r
  }

  startReto(code: string): 'ok' | 'invalid' | 'locked' {
    const r = decodeReto(code)
    if (!r) return 'invalid'
    if (!this.retoAvailable || !this.isOpen(r.biome)) return 'locked'
    this.leaveRaid()
    this.stopTraverse()
    if (this.endgame.weekly.active) this.stopWeekly()
    const s = this.works.reto
    s.active = encodeReto(r)
    this.reto = r
    touchMark(s, s.active)
    this.applyEndgameMods()
    // Igual que la Semanal: desde la oleada 1, con los modificadores puestos.
    if (this.expedition.biome !== r.biome) this.setBiome(r.biome)
    else this.expedition.restart()
    this.levelTime = 0
    this.applyEndgameMods()
    this.weather.sanitize(this.weatherOptions())
    this.applyWeatherFx()
    this.setMode('expedition')
    this.toasts.push(t('toast.retoStart', { code: s.active }), r.mods.map((m) => t(`weekly.mod.${m}`)).join(' + '), '#67e8f9', 6)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  stopReto(): void {
    if (this.works.reto.active === null) return
    this.works.reto.active = null
    this.reto = null
    this.applyEndgameMods()
    this.weather.sanitize(this.weatherOptions())
    this.applyWeatherFx()
    this.events.push({ type: 'progressChanged' })
  }

  /** Nivel del reto superado: marca, comparación con el amigo y premio (el primero de cada código). */
  private onRetoLevel(level: number, time: number): void {
    const s = this.works.reto
    if (s.active === null) return
    const m = touchMark(s, s.active)
    const first = m.level === 0
    if (!noteReto(m, level, time)) return
    const mark = { code: s.active, level, time: clock(m.best) }
    const vs = compareMarks(m, { level: m.rivalLevel, time: m.rivalTime })
    this.toasts.push(t('toast.retoMark', mark), vs > 0 ? t('toast.retoAhead') : vs < 0 ? t('toast.retoBehind', { level: m.rivalLevel, time: m.rivalTime > 0 ? clock(m.rivalTime) : '—' }) : t('toast.retoShare'), '#67e8f9', 6)
    if (!first) return
    s.wins++
    if (s.paid >= RETO.rewardsPerWeek) return
    s.paid++
    this.contracts.state.medals += RETO.medals
    this.contracts.state.fossils += RETO.fossils
    this.toasts.push(t('toast.retoWon'), t('toast.retoReward', { m: RETO.medals, f: RETO.fossils }), '#fde047', 6)
  }

  /** Texto para compartir un reto y su marca (sin datos personales). */
  retoShareText(code: string): string {
    const r = decodeReto(code)
    if (!r) return ''
    const m = markOf(this.works.reto, code)
    const info = { code, biome: BIOMES[r.biome].name, a: t(`weekly.mod.${r.mods[0]}`), b: t(`weekly.mod.${r.mods[1]}`), name: SPECIES[r.species].name }
    if (!m || m.level === 0) return t('ui.reto.shareNew', info)
    return t('ui.reto.share', { ...info, level: m.level, time: m.best > 0 ? clock(m.best) : '—' })
  }

  // (77) Seguro de Expedición y Reciclaje

  setInsurance(mode: InsuranceMode): void {
    this.works.recycle.mode = mode
    this.events.push({ type: 'progressChanged' })
  }

  /** Apunta lo recuperado y lo entrega. */
  private recovered(wood: number, stone: number, funds: number): void {
    const r = this.works.recycle
    r.wood += wood
    r.stone += stone
    r.funds += funds
    this.resources.wood += wood
    this.resources.stone += stone
    this.earn(funds)
  }

  /** Raciones que no han cabido en el Rover: el Seguro las cambia por lotes. */
  private insure(n: number): void {
    const r = this.works.recycle
    if (n <= 0 || r.mode === 'off') return
    const lots = addScrap(r, n)
    if (lots === 0) return
    if (r.mode === 'funds') this.recovered(0, 0, this.emergencyFunds * lots)
    else this.recovered(RECYCLE.wood * lots, RECYCLE.stone * lots, 0)
  }

  /** Fondos de emergencia por un lote de raciones. */
  get emergencyFunds(): number {
    return rationFunds(this.fundsPerMinute())
  }

  /** Raciones propias (sin contar las compradas): las únicas que se reciclan a mano. */
  get spareRations(): number {
    return Math.max(0, this.resources.rations - this.resources.bought)
  }

  recycleRations(into: 'materials' | 'funds'): boolean {
    if (this.spareRations < RECYCLE.batch) return false
    this.resources.rations -= RECYCLE.batch
    if (into === 'funds') this.recovered(0, 0, this.emergencyFunds)
    else this.recovered(RECYCLE.wood, RECYCLE.stone, 0)
    this.events.push({ type: 'coin' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** Desmonta una carga de un insumo de campo. */
  salvageSupply(id: FieldSupplyId): boolean {
    const m = salvage(this.supplies, id)
    if (!m) return false
    this.recovered(m.wood, m.stone, 0)
    this.events.push({ type: 'click' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** (29) «Especie — de Isla a Isla». */
  migrationText(): string {
    const m = this.migration
    return t('ui.migration.line', { name: SPECIES[m.species].name, from: BIOMES[m.from].name, to: BIOMES[m.to].name })
  }

  // (26) Encargos de la Dra. Mar Arce

  /** Hito en curso con su progreso (null si la cadena terminó o aún no se abrió). Objeto reutilizado. */
  researchNow(): ResearchView | null {
    const eg = this.endgame
    if (!eg.research.unlocked) return null
    const c = this.researchCtx
    c.alphaRain = eg.counters.alphaRain
    c.abyssKills = eg.counters.abyssKills
    c.skeletons = Math.max(this.lab.completeCount, eg.archive.skeletons)
    c.deepest = eg.archive.deepest
    c.riftRuns = this.expedition.state.completed.geothermal_rift
    c.ancestralKills = eg.archive.ancestralKills
    c.fullWeeks = eg.weekly.fullWeeks
    c.migrantKills = eg.counters.migrantKills
    c.morphs = this.stats.morphsSeen
    c.parkLevel = this.park.state.level
    c.patentsInvested = patentsSpent(eg.tree)
    let best = 0
    for (const r of eg.records) best = Math.max(best, r.level)
    c.bestSectorLevel = best
    c.weeklyClears = eg.weekly.clears
    return researchView(eg.research.step, c, this.researchBuf)
  }

  get researchDone(): boolean {
    return this.endgame.research.step >= RESEARCH_COUNT
  }

  claimResearch(): boolean {
    const v = this.researchNow()
    if (!v || !v.ready) return false
    const step = this.endgame.research.step
    const r = researchReward(step)
    this.earn(r.funds)
    this.contracts.state.medals += r.medals
    this.lab.state.pureAmber = Math.min(99999, this.lab.state.pureAmber + r.amber)
    this.endgame.research.step = step + 1
    this.toasts.push(t('toast.researchDone', { n: step + 1, max: RESEARCH_COUNT }), t('toast.researchReward', { f: formatNumber(r.funds), m: r.medals, a: r.amber }), '#f0abfc', 7)
    this.events.push({ type: 'complete' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  // (28) Árbol de Patentes Genéticas

  get patentsFree(): number {
    return Math.max(0, this.prestige.patents - patentsSpent(this.endgame.tree))
  }

  /** Coste del siguiente rango de una rama (0 si está al máximo). */
  patentCost(b: PatentBranch): number {
    const r = this.endgame.tree[b]
    return r >= ENDGAME.treeRanks ? 0 : r + 1
  }

  investPatent(b: PatentBranch): boolean {
    const cost = this.patentCost(b)
    if (cost === 0 || this.patentsFree < cost) return false
    this.endgame.tree[b]++
    this.applyWeatherFx()
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** Reasigna todo el árbol: gratis tras fundar una Nueva Reserva; si no, cuesta Medallas. */
  respecTree(): 'ok' | 'medals' | 'empty' {
    const tr = this.endgame.tree
    if (patentsSpent(tr) === 0) return 'empty'
    if (!tr.freeRespec) {
      if (this.contracts.state.medals < ENDGAME.respecMedals) return 'medals'
      this.contracts.state.medals -= ENDGAME.respecMedals
    }
    for (const b of PATENT_BRANCHES) tr[b] = 0
    tr.freeRespec = false
    this.applyWeatherFx()
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  // (30) Récords de sector

  sectorRecord(code: number): SectorRecord | null {
    return recordOf(this.endgame.records, code)
  }

  /** Resumen formateado para compartir el reto de un sector (sin datos personales). */
  sectorShareText(code: number): string {
    const sec = seededSector(code)
    const r = this.sectorRecord(code)
    if (!r) return t('ui.sector.shareNew', { code: sectorCodeText(code), biome: BIOMES[sec.biome].name, mod: t(`sector.mod.${sec.mod}`) })
    return t('ui.sector.share', {
      code: sectorCodeText(code),
      biome: BIOMES[sec.biome].name,
      mod: t(`sector.mod.${sec.mod}`),
      level: r.level,
      time: r.best > 0 ? clock(r.best) : '—',
    })
  }

  // (31) Tienda de Medallas de Campo

  shopOwned(item: ShopItem): boolean {
    return owned(this.endgame.shop, item)
  }

  buyShop(item: ShopItem): 'ok' | 'medals' | 'owned' | 'full' {
    const shop = this.endgame.shop
    if (owned(shop, item)) return 'owned'
    const price = shopPrice(item)
    if (item === 'bait' && this.supplies.lure >= FIELD_SUPPLIES.max) return 'full'
    if (item === 'catalyst' && shop.catalysts >= 99) return 'full'
    if (this.contracts.state.medals < price) return 'medals'
    this.contracts.state.medals -= price
    switch (item) {
      case 'palette0': shop.palettes |= 1; break
      case 'palette1': shop.palettes |= 2; break
      case 'palette2': shop.palettes |= 4; break
      case 'palette3': shop.palettes |= 8; break
      case 'statue': shop.decor |= 1; break
      case 'arch': shop.decor |= 2; break
      case 'lanterns': shop.decor |= 4; break
      case 'bait': this.supplies.lure = Math.min(FIELD_SUPPLIES.max, this.supplies.lure + ENDGAME.shopBaitLures); break
      case 'catalyst': shop.catalysts++; break
    }
    if (item === 'statue' || item === 'arch' || item === 'lanterns') this.park.markRosterDirty()
    this.toasts.push(t('toast.shopBought'), t(`shop.${item}.name`), '#fbbf24', 4)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** ¿Se puede usar la paleta `p` del Guardarropa? (8 por progreso, 4 de la Tienda y 5 de las subvenciones) */
  paletteAvailable(p: number): boolean {
    if (p < 0 || p >= TOTAL_PALETTES) return false
    if (p < PALETTE_COUNT) return p < this.palettesUnlocked()
    // (L4·73) Las últimas las dan las Subvenciones Científicas.
    if (p >= SHOP_PALETTES_END) return palettePrize(this.endgame.archive.grants, p - SHOP_PALETTES_END)
    return (this.endgame.shop.palettes & (1 << (p - PALETTE_COUNT))) !== 0
  }

  /** Coste de patentes de un rango concreto (para la interfaz). */
  rankCost(rank: number): number {
    return rankCost(rank)
  }

  /** Islas base del archipiélago (para la interfaz). */
  get baseBiomes(): readonly BaseBiomeId[] {
    return BASE_BIOMES
  }

  get inRift(): boolean {
    return this.expedition.biome === RIFT
  }

  // ---------------------------------------------------------------- (L3·9–16) Laboratorio Vivo

  /** (9) Tirada de pieza de esqueleto fósil; `sure`: el que se acaba de desenterrar entero (L5·53). */
  private rollSkeleton(chance: number, x: number, show: boolean, sure: SkeletonId | null = null): boolean {
    if (this.rng() >= chance * (1 + this.fx.luck + this.fossilBonus)) return false
    const d = this.lab.dropPiece(this.expedition.biome, sure)
    this.spare('bones', x, show)
    if (!d) return false
    this.gainPiece(d, x, show)
    return true
  }

  private gainPiece(d: PieceDrop, x: number, show: boolean): void {
    const name = t(`skeleton.${d.skeleton}`)
    const piece = t(`skeleton.piece.${d.piece}`)
    if (d.complete) {
      this.toasts.push(t('toast.skeletonDone', { name }), t(`skeleton.bonus.${SKELETON_BONUS_KEY[d.skeleton]}` as TranslationKey, { n: Math.round(LAB.skeletonBonus * 100) }), '#fde68a', 8)
      this.events.push({ type: 'skeletonDone' })
      this.events.push({ type: 'unlock', what: 'skeleton' })
      this.applyWeatherFx()
    } else {
      this.toasts.push(t('toast.skeletonPiece'), t('toast.skeletonPieceText', { piece, name, n: this.lab.pieces(d.skeleton) }), '#e7e5e4', 5)
    }
    if (show) {
      this.floats.spawn(t('float.fossilPiece'), x, GROUND_Y - 92, '#e7e5e4', true)
      this.particles.puff(x, GROUND_Y - 10, ['#e7e5e4', '#d6d3d1', '#a8a29e'], 10, 8)
    }
    this.events.push({ type: 'progressChanged' })
  }

  /** (16) Tirada de inclusión de ámbar. */
  private rollInclusion(chance: number, x: number, show: boolean): void {
    if (this.rng() >= chance * (1 + this.fx.luck)) return
    const id = this.lab.dropInclusion()
    if (id) this.gainInclusion(id, x, show)
    this.spare('amber', x, show)
  }

  /** (L5·52) ¿Venía además un repetido? Se guarda en el Laboratorio para tallarlo o para un suero. */
  private spare(kind: SpareKind, x: number, show: boolean): void {
    if (!this.lab.repeat(kind, this.expedition.state.seed)) return
    if (show) this.floats.spawn(t(kind === 'amber' ? 'float.spareAmber' : 'float.spareBones'), x, GROUND_Y - 106, '#fcd34d')
    this.events.push({ type: 'progressChanged' })
  }

  /** Huevo de Ámbar de las esquirlas: a la cola o, si no cabe, en ADN. */
  private keepAmberEgg(egg: SpeciesId): void {
    const kept = this.incubator.addAmberEgg(egg)
    this.toasts.push(t('toast.amberEgg'), kept ? SPECIES[egg].name : t('toast.amberEggToDna'), '#f59e0b')
  }

  /** (L5·52) Talla un repetido en Esquirlas de Ámbar; con las suficientes, sale un Huevo de Ámbar. */
  carveSpare(): boolean {
    if (!this.lab.carve()) return false
    const egg = this.expedition.addShards(SPARES.shards)
    this.events.push({ type: 'dna' })
    if (egg !== null) this.keepAmberEgg(egg)
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** (L5·52) Prepara un Suero de Adaptación con varios repetidos. */
  brewSerum(): boolean {
    if (!this.lab.brew()) return false
    this.toasts.push(t('toast.serum'), t('toast.serumText', { p: Math.round(SPARES.region * 100) }), '#93c5fd', 5)
    this.events.push({ type: 'dna' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** (L5·53) Isla donde buscar lo que le falta a un esqueleto, y sus mejores sitios. */
  pieceHome(id: SkeletonId): PlayableBiomeId | null {
    return pieceHome(id, (b) => isBiomeUnlocked(this.expedition.state, b, this.stars))
  }

  pieceLeads(id: SkeletonId, biome: PlayableBiomeId): PieceLead[] {
    const seed = this.expedition.state.seed
    const isle = this.mine.islands[biome]
    return pieceLeads(id, biome, this.lab, seed, isle && isle.seed === islandOf(biome, seed).seed ? isle : undefined)
  }

  private gainInclusion(id: InclusionId, x: number, show: boolean): void {
    this.toasts.push(t('toast.inclusion', { n: this.lab.inclusionCount, max: INCLUSION_IDS.length }), t(`inclusion.${id}`), '#f59e0b', 6)
    if (show) {
      this.floats.spawn(t(`inclusion.${id}`), x, GROUND_Y - 80, '#fbbf24', true)
      this.particles.goldenAura(x, GROUND_Y - 14, 18, 10)
    }
    this.events.push({ type: 'inclusion' })
    this.applyWeatherFx()
    this.events.push({ type: 'progressChanged' })
  }

  /** (9/12/16) Velocidad de la incubadora: esqueleto de incubación, inclusiones y Cámara Climática. `active`: con alguien trabajando. */
  private incubatorSpeed(active: boolean): number {
    let k = 1 + this.lab.skeletonBonus('hatch') + this.lab.inclusionCount * LAB.inclusionHatch + this.treeFx.breed + this.cladogram.fx.hatch + this.boons.incubation
    if (this.chamberMatches) k += LAB.chamberBonus
    if (this.phenomena.has('comets')) k += PHENOMENA.hatch
    if (this.hasGenomics) k += SUMMIT.genomicsHatch
    if (active) k += this.masteryHatch
    return k
  }

  /** (L5·65) Lo que acelera la incubadora la maestría del equipo mientras hay alguien trabajando. */
  get masteryHatch(): number {
    let ranks = 0
    for (const id of SPECIALIST_IDS) ranks += specialistRank(this.team.member(id).level)
    return ranks * MASTERY_HATCH
  }

  /** (12) ¿La Cámara Climática está sintonizada con el bioma de origen del huevo actual? */
  get chamberMatches(): boolean {
    const e = this.incubator.current
    return e !== null && this.lab.state.chamber === SPECIES[e.species].biome
  }

  /** (12) Sintonía automática: el Paleontólogo de nivel 15 o más la sabe llevar; (L4·52) se puede apagar. */
  get canChamberAuto(): boolean {
    return this.team.member('paleontologist').level >= LAB.chamberAutoLevel
  }

  get chamberAuto(): boolean {
    return this.canChamberAuto && this.lab.state.chamberAuto
  }

  /** Sintonizar a mano apaga la automática: es la forma de buscar adaptaciones regionales. */
  setChamber(b: PlayableBiomeId): void {
    this.lab.state.chamber = b
    this.lab.state.chamberAuto = false
    this.events.push({ type: 'progressChanged' })
  }

  setChamberAuto(on: boolean): void {
    this.lab.state.chamberAuto = on
    this.events.push({ type: 'progressChanged' })
  }

  // ---------------------------------------------------------------- (L4·51–58) genética de vanguardia

  /** (L4·51) Catalizador Supremo: el huevo que se está incubando nacerá como Ámbar Cristalino. */
  get canSupreme(): boolean {
    const e = this.incubator.current
    return e !== null && !e.crystal && this.lab.state.pureAmber >= LAB.supremeAmber
  }

  supremeCatalyst(): boolean {
    const e = this.incubator.current
    if (!e || !this.canSupreme || !this.lab.spendAmber(LAB.supremeAmber)) return false
    e.crystal = true
    this.toasts.push(t('toast.supreme'), t('toast.crystalSecuredText', { name: SPECIES[e.species].name }), '#fde68a', 6)
    this.events.push({ type: 'complete' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** (L4·58) Resonancia Genética. */
  startResonance(): boolean {
    if (!this.lab.resonate()) return false
    this.applyWeatherFx()
    this.toasts.push(t('toast.resonance'), t('toast.resonanceText', { d: Math.round(LAB.resonanceDna * 100), m: Math.round(LAB.resonanceMorph * 100) }), '#67e8f9', 5)
    this.events.push({ type: 'progressChanged' })
    return true
  }

  setAutoEgg(on: boolean): void {
    this.lab.state.autoEgg = on
    this.events.push({ type: 'progressChanged' })
  }

  /** (L4·57) Marca (o desmarca) la especie objetivo del relevo automático. */
  setEggTarget(id: SpeciesId): void {
    this.lab.state.target = this.lab.state.target === id ? null : id
    this.events.push({ type: 'progressChanged' })
  }

  /** (L4·57) Siguiente huevo del relevo: el objetivo si hay ADN; si no, la especie del Parque con menos genoma. */
  nextAutoEgg(): SpeciesId | null {
    const goal = this.lab.state.target
    if (goal && this.park.enclosure(goal) && this.incubator.canPrepare(goal)) return goal
    let best: SpeciesId | null = null
    let low = Infinity
    for (const id of SPECIES_IDS) {
      const e = this.park.enclosure(id)
      if (!e || e.count >= LAB.autoEggMax || !this.incubator.canPrepare(id)) continue
      const p = this.genome.purity(id)
      if (p < low) {
        low = p
        best = id
      }
    }
    return best
  }

  /** (L4·60) Prepara un huevo con Catalizador de Morfo de un solo clic. Sin con qué pagarlo no hace nada. */
  catalystEgg(id: SpeciesId): boolean {
    if (!this.park.enclosure(id) || !this.incubator.canPrepare(id) || !this.canCatalyst) return false
    this.lab.state.catalystNext = true
    return this.prepareEgg(id)
  }

  /** ¿Hay con qué pagar un Catalizador de Morfo? */
  get canCatalyst(): boolean {
    return this.endgame.shop.catalysts > 0 || this.lab.state.pureAmber >= LAB.catalystAmber || this.contracts.state.fossils >= LAB.catalystFossils
  }

  /** (L4·55) Una especie cuenta como estudiada cuando ha vivido en el Parque (el Álbum lo recuerda siempre). */
  readonly studied = (id: SpeciesId): boolean => {
    const a = this.album.state.entries[id]
    return a.rescued + a.hatched > 0 || this.park.enclosure(id) !== undefined
  }

  /** (L4·55) Recuento del cladograma; avisa cuando una rama sube de escalón. */
  private cladeSecond(tell: boolean): void {
    const up = this.cladogram.refresh(this.studied)
    if (!up || !tell) return
    const tier = this.cladogram.tier(up)
    this.toasts.push(t(tier === 2 ? 'toast.cladeFull' : 'toast.cladeHalf', { name: t(`clade.${up}`) }),
      t(`clade.fx.${CLADE_BONUS[up]}`, { n: Math.round(cladeBonusAt(up, tier) * 100) }), '#a3e635', 8)
    this.events.push({ type: 'complete' })
    this.events.push({ type: 'progressChanged' })
  }

  setCatalyst(on: boolean): void {
    this.lab.state.catalystNext = on
    this.events.push({ type: 'progressChanged' })
  }

  /** (13) Especie lista para refinar: 100 % de genoma y los 4 morfos comunes en el Álbum (el mítico no se exige). */
  canRefine(id: SpeciesId): boolean {
    return this.genome.purity(id) >= 100 && (this.album.state.entries[id].morphs & COMMON_MORPH_MASK) === COMMON_MORPH_MASK && this.incubator.state.dna[id] >= LAB.dnaPerAmber
  }

  /** (13) Refina todo el ADN de una especie en Ámbar Puro; devuelve el Ámbar obtenido. */
  refine(id: SpeciesId, quiet = false): number {
    if (!this.canRefine(id)) return 0
    const used = this.lab.refine(this.incubator.state.dna[id])
    this.incubator.state.dna[id] -= used
    const n = used / LAB.dnaPerAmber
    if (!quiet) this.toasts.push(t('toast.refined', { n }), SPECIES[id].name, '#fbbf24', 4)
    this.events.push({ type: 'progressChanged' })
    return n
  }

  setAutoRefine(on: boolean): void {
    this.lab.state.autoRefine = on
    this.events.push({ type: 'progressChanged' })
  }

  /** (13) Inyecta Ámbar Puro a la incubadora: empujón al huevo actual. */
  injectAmber(): boolean {
    if (!this.incubator.current || !this.lab.spendAmber(LAB.injectCost)) return false
    this.handleIncubator(this.incubator.boost(LAB.injectBoost))
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** (15) Recoge la micro-muestra lista. */
  collectSample(): boolean {
    const kind = this.lab.state.sample
    if (!kind || !this.lab.collect()) return false
    this.onSampleCollected(kind)
    return true
  }

  private onSampleCollected(kind: string): void {
    this.toasts.push(t('toast.sampleDone'), t('toast.sampleDoneText', { k: t(`sample.${kind}` as TranslationKey), n: Math.round(LAB.sampleBoost * 100), m: Math.round(LAB.sampleBoostSeconds / 60) }), '#a3e635', 5)
    this.applyWeatherFx()
    this.events.push({ type: 'progressChanged' })
  }

  /**
   * (L3·17–24) Santuario profundo, cada segundo: clima y Cúpula, Museo, Taller, festival de la
   * estación y comentarios de los visitantes.
   */
  private sanctuarySecond(): void {
    const ps = this.park.state
    this.park.weatherPenalty = this.weather.enabled ? weatherWelfarePenalty(this.weather.kind, ps.dome) : 0
    this.park.museum = this.lab.completeCount
    this.countMinerals()
    this.safari.speedMult = 1 + SANCTUARY.workshopSpeed * ps.workshop.speed
    const fest = this.park.speciesCount > 0 ? FESTIVAL_OF_SEASON[this.season] : null
    if (fest !== this.festival) {
      this.festival = fest
      this.applyWeatherFx()
    }
    this.park.bondMult = fest === 'bloom' ? 1 + SANCTUARY.festivalBloom : 1
    this.park.nightAppealMult = fest === 'nightSafari' ? 1 + SANCTUARY.festivalNight : 1
    if (fest && ps.festivalSeen !== fest) {
      ps.festivalSeen = fest
      this.toasts.push(t(`festival.${fest}.name`), t(`festival.${fest}.fx`), '#f9a8d4', 7)
    }
    const c = this.commentCtx
    c.museum = this.lab.completeCount
    c.festival = fest
    c.harsh = this.harshWeather
    c.dome = ps.dome
    c.stalls = ps.cafe + ps.shop
    c.inspection = this.inspection.active
    this.comments.update(1, this.park, c)
    this.safari.favorite = ps.favorite
    this.inspectionSecond()
  }

  /** (L3·24) Comentario nuevo ya (para la prueba de UI y el botón de la Tableta). */
  refreshComments(): boolean {
    const c = this.commentCtx
    c.museum = this.lab.completeCount
    c.festival = this.festival
    c.harsh = this.harshWeather
    c.dome = this.park.state.dome
    c.stalls = this.park.state.cafe + this.park.state.shop
    c.inspection = this.inspection.active
    return this.comments.generate(this.park, c)
  }

  // ---------------------------------------------------------------- (L4·61–70) santuario avanzado

  /** (L4·66) Familia de la semana; avisa cuando cambia con el juego abierto. */
  private refreshSurvey(week: number, quiet: boolean): void {
    const f = surveyFamily(week)
    if (this.park.survey === f) return
    this.park.survey = f
    if (!quiet && this.park.speciesCount > 0) {
      this.toasts.push(t('toast.survey'), t('toast.surveyText', { family: t(`family.${f}`), n: Math.round(SURVEY.funds * 100) }), '#f9a8d4', 6)
      this.events.push({ type: 'progressChanged' })
    }
  }

  /** (L5·44) Exposición de la semana en el Museo (cerrado sin un solo esqueleto completo). */
  private refreshExhibit(week: number, quiet: boolean): void {
    const c = this.lab.completeCount > 0 ? exhibitionClade(week) : null
    if (this.park.exhibit === c) return
    this.park.exhibit = c
    if (!quiet && c !== null) {
      this.toasts.push(t('toast.exhibit'), t('toast.exhibitText', { clade: t(`clade.${c}`), n: Math.round(EXHIBITION.bonus * 100) }), '#fde68a', 6)
      this.events.push({ type: 'progressChanged' })
    }
  }

  /** (L5·44) Días que le quedan a la exposición, contando el de hoy. */
  get exhibitDays(): number {
    return exhibitionDays(weekdayOf(this.endgame.maxDay))
  }

  /** (L5·46) Horas activas que cubren las raciones mientras el equipo está en acción (`Infinity` si no se gastan). */
  rationHours(): number {
    return coverHours(this.resources.rations, 60 / (RESOURCES.eatEvery * (1 + this.crewFx.thrift)), 0)
  }

  /** (L5·46) Horas activas que cubre una reserva del Parque con lo que come hoy y lo que produce la Estación. */
  supplyHours(k: SupplyId): number {
    const r = this.park.supplyRate(k)
    return coverHours(this.park.state.supplies[k], r.use, r.prod)
  }

  /** (L4·65) Empieza la visita si es miércoles, sábado o ya van tres contratos. */
  private inspectionSecond(): void {
    if (this.hidden || isCalm(this.settings) || this.pomodoro.isFocus) return
    const day = this.endgame.maxDay
    if (day <= 0 || !this.inspection.check(day, weekdayOf(day), this.contracts.state.completed, this.park)) return
    this.toasts.push(t('toast.inspectStart'), t('toast.inspectStartText', { n: Math.round(INSPECTION.seconds / 60) }), '#5eead4', 7)
    this.events.push({ type: 'tour' })
    this.events.push({ type: 'progressChanged' })
  }

  /** (L4·65) Subvención de cada rango: minutos de ingresos, con un mínimo por nivel. */
  inspectionGrant(rank: number): number {
    return Math.max((INSPECTION.minFunds[rank] ?? 0) * this.park.state.level, Math.round(this.fundsPerMinute() * (INSPECTION.minutes[rank] ?? 0)))
  }

  /** (L4·65) Días que faltan para la próxima visita y contratos por cobrar para adelantarla. */
  nextInspection(): Readonly<{ days: number; contracts: number }> {
    const day = this.endgame.maxDay
    this.visitView.days = this.inspection.daysLeft(day, weekdayOf(day))
    this.visitView.contracts = this.inspection.contractsLeft(this.contracts.state.completed)
    return this.visitView
  }

  /** (L5·48) Los inspectores ya han visto lo que querían: Medallas al momento. */
  private surpriseMet(): void {
    const s = this.inspection.surprise
    if (s === null) return
    this.contracts.state.medals += SURPRISE.medals
    this.toasts.push(t('toast.surprise'), t('toast.surpriseText', { goal: t(`ui.surprise.${s}`), m: SURPRISE.medals }), '#fbbf24', 6)
    this.events.push({ type: 'coin' })
    this.events.push({ type: 'progressChanged' })
  }

  /** (L5·48) Lleva la vista hasta lo que piden los inspectores; false si en este parque aún no hay ninguno. */
  goToSurprise(): boolean {
    const s = this.inspection.surprise
    const x = s === null ? NaN : InspectionSystem.where(s, this.park)
    if (Number.isNaN(x)) return false
    this.park.watch(x)
    return true
  }

  private endInspection(rank: number): void {
    if (rank < 0) return
    const funds = this.inspectionGrant(rank)
    const medals = INSPECTION.medals[rank] ?? 0
    this.earn(funds)
    this.contracts.state.medals += medals
    this.park.state.goodwill += INSPECTION.goodwill[rank] ?? 0
    const name = INSPECT_RANKS[rank] ?? 'C'
    this.toasts.push(t('toast.inspectEnd', { rank: name }), t(medals > 0 ? 'toast.inspectEndMedals' : 'toast.inspectEndText', { n: formatNumber(funds), m: medals }), rank >= 2 ? '#fbbf24' : '#5eead4', 8)
    this.events.push({ type: rank >= 2 ? 'complete' : 'coin' })
    this.events.push({ type: 'progressChanged' })
  }

  /** (L4·62–63, L5·43) Construye una instalación del santuario de una sola vez. */
  private buildFacility(id: 'nursery' | 'clinic' | 'viewpoint'): BuyResult {
    const ps = this.park.state
    const def = id === 'nursery' ? NURSERY : id === 'clinic' ? CLINIC : VIEWPOINT
    if (ps[id]) return 'max'
    if (ps.level < def.level) return 'locked'
    const c = def.cost
    if (this.resources.wood < c.wood || this.resources.stone < c.stone) return 'materials'
    if (!this.spend(c.funds)) return 'funds'
    this.resources.wood -= c.wood
    this.resources.stone -= c.stone
    ps[id] = true
    this.park.markRosterDirty()
    this.toasts.push(t(`facility.${id}`), t(`toast.${id}Built`), '#86efac', 5)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  buyNursery(): BuyResult {
    return this.buildFacility('nursery')
  }

  buyClinic(): BuyResult {
    return this.buildFacility('clinic')
  }

  /** (L5·43) Mirador Fotográfico en la plaza. */
  buyViewpoint(): BuyResult {
    return this.buildFacility('viewpoint')
  }

  /** (L4·63) Coste de vacunar un recinto. */
  vaccineCost(): number {
    return CLINIC.vaccineCost * this.park.state.level
  }

  /** (L4·63) Vacuna un recinto: 4 horas sin incidentes. */
  vaccinate(id: SpeciesId): BuyResult {
    const e = this.park.enclosure(id)
    if (!e || !this.park.state.clinic) return 'locked'
    if (e.vaccine > CLINIC.vaccineSeconds * 0.9) return 'max'
    if (!this.spend(this.vaccineCost())) return 'funds'
    this.park.vaccinate(id)
    if (this.mode === 'park' && this.settings.parkView === 'classic') this.particles.bond(this.parkX(this.park.zoneCenter(id)), GROUND_Y - 34)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** (L4·63) Recintos sin vacuna. */
  get unvaccinated(): number {
    let n = 0
    for (const id of SPECIES_IDS) {
      const e = this.park.enclosure(id)
      if (e && e.vaccine <= 0) n++
    }
    return n
  }

  /** (L4·63) Vacuna de una vez los recintos sin vacuna, hasta donde alcancen los fondos. */
  vaccinateAll(): BuyResult {
    if (!this.park.state.clinic) return 'locked'
    if (this.unvaccinated === 0) return 'max'
    let n = 0
    for (const id of SPECIES_IDS) {
      const e = this.park.enclosure(id)
      if (!e || e.vaccine > 0) continue
      if (!this.spend(this.vaccineCost())) break
      this.park.vaccinate(id)
      n++
    }
    if (n === 0) return 'funds'
    this.toasts.push(t('toast.vaccinated'), t('toast.vaccinatedText', { n }), '#86efac', 4)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** (L4·69) Lo que haría la Ronda General: suministros bajos y mejoras de cerca pendientes. */
  roundPending(): Readonly<{ supplies: number; fences: number }> {
    const r = this.roundView
    r.supplies = 0
    r.fences = 0
    for (const k of SUPPLY_IDS) if (this.park.state.supplies[k] < this.park.supplyCap * ROUND.low) r.supplies++
    for (const id of SPECIES_IDS) {
      const e = this.park.enclosure(id)
      if (e) r.fences += Math.max(0, SPECIES[id].fenceReq - e.fence)
    }
    return r
  }

  /**
   * (L4·69) Ronda General: repone los suministros bajos y sube las cercas que piden más nivel, empezando por las
   * baratas, mientras alcancen los fondos y los materiales.
   */
  generalRound(): BuyResult {
    const todo = this.roundPending()
    if (todo.supplies === 0 && todo.fences === 0) return 'max'
    let supplies = 0
    for (const k of SUPPLY_IDS) {
      if (this.park.state.supplies[k] >= this.park.supplyCap * ROUND.low) continue
      const before = supplies
      while (this.park.state.supplies[k] < this.park.supplyCap * ROUND.fill && this.restock(k) === 'ok') supplies = before + 1
    }
    let fences = 0
    let last: BuyResult = 'ok'
    for (let level = 1; level < 5 && last === 'ok'; level++) {
      for (const id of SPECIES_IDS) {
        const e = this.park.enclosure(id)
        if (!e || e.fence !== level || e.fence >= SPECIES[id].fenceReq) continue
        last = this.upgradeFence(id)
        if (last !== 'ok') break
        fences++
      }
    }
    if (supplies === 0 && fences === 0) return last === 'ok' ? 'funds' : last
    this.toasts.push(t('toast.round'), t('toast.roundText', { s: supplies, f: fences }), '#86efac', 4)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** (L4·68) Mueve un recinto fijado un puesto. */
  movePin(id: SpeciesId, dir: -1 | 1): boolean {
    const ok = this.park.movePin(id, dir)
    if (ok) {
      this.park.lookAt(id)
      this.events.push({ type: 'progressChanged' })
    }
    return ok
  }

  /** (L5·37) Abre una Pradera Mixta con dos especies tranquilas del mismo hábitat. */
  joinMeadow(id: SpeciesId, mate: SpeciesId): boolean {
    if (!this.park.joinMeadow(id, mate)) return false
    this.park.lookAt(id)
    this.toasts.push(t('toast.meadow'), t('toast.meadowText', { a: SPECIES[id].name, b: SPECIES[mate].name, n: Math.round(MEADOW.appeal * 100) }), '#86efac', 4)
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** (L5·37) Cada especie vuelve a su propio recinto. */
  splitMeadow(id: SpeciesId): boolean {
    if (!this.park.splitMeadow(id)) return false
    this.park.lookAt(id)
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** (L3·17) Parada del Museo en el Safari: encendida o apagada. */
  setMuseumStop(on: boolean): void {
    this.park.state.museumStop = on
    this.safari.setRoster(this.park.species(this.rosterBuf), on && this.museumOpen)
  }

  /** (L3·18) Cúpula de Refugio Climático. */
  buyDome(): BuyResult {
    const ps = this.park.state
    if (ps.dome) return 'max'
    if (ps.level < SANCTUARY.domeLevel) return 'locked'
    const c = SANCTUARY.domeCost
    if (this.resources.wood < c.wood || this.resources.stone < c.stone) return 'materials'
    if (!this.spend(c.funds)) return 'funds'
    this.resources.wood -= c.wood
    this.resources.stone -= c.stone
    ps.dome = true
    this.sanctuarySecond()
    this.toasts.push(t('toast.domeBuilt'), t('toast.domeBuiltText'), '#fdba74', 5)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** (L3·20) Cafetería de Campo y Tienda de Fósiles. */
  upgradeStall(id: StallId): BuyResult {
    const ps = this.park.state
    const cost = stallCost(ps[id])
    if (!cost) return 'max'
    if (this.resources.wood < cost.wood || this.resources.stone < cost.stone) return 'materials'
    if (!this.spend(cost.funds)) return 'funds'
    this.resources.wood -= cost.wood
    this.resources.stone -= cost.stone
    ps[id]++
    this.toasts.push(t(`stall.${id}`), t('toast.stallUp', { n: ps[id] }), '#fde68a', 4)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** (L3·22) Taller del Safari. */
  upgradeWorkshop(id: WorkshopId): BuyResult {
    const ws = this.park.state.workshop
    const cost = workshopCost(ws[id])
    if (!cost) return 'max'
    if (this.resources.wood < cost.wood || this.resources.stone < cost.stone) return 'materials'
    if (!this.spend(cost.funds)) return 'funds'
    this.resources.wood -= cost.wood
    this.resources.stone -= cost.stone
    ws[id]++
    this.safari.speedMult = 1 + SANCTUARY.workshopSpeed * ws.speed
    this.toasts.push(t(`workshop.${id}`), t('toast.workshopUp', { n: ws[id] }), '#93c5fd', 4)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** (L3·19) Propina del Tour VIP: minutos de ingresos del parque (con un mínimo). */
  tourTip(): number {
    return Math.max(SANCTUARY.tourMinTip, Math.round(this.fundsPerMinute() * SANCTUARY.tourMinutes * (1 + this.boons.tips)))
  }

  /** (L3·19) Cobra el Tour VIP abierto (clic en el monorraíl). */
  claimTour(): boolean {
    if (!this.monorail.claim()) return false
    const tip = this.tourTip()
    this.earn(tip)
    this.park.state.tips += tip
    this.park.state.tours++
    const x = Math.round(this.monorail.x + Monorail.TRAIN_W / 2)
    this.floats.spawn(t('float.tour', { n: formatNumber(tip) }), Math.max(40, Math.min(this.width - 40, x)), Monorail.TRAIN_Y - 6, '#fde68a', true)
    this.particles.goldenAura(x, Monorail.TRAIN_Y + 4, 16, 10)
    this.events.push({ type: 'coin' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  private labSecond(): void {
    const lab = this.lab
    const kind = lab.state.sample
    const boosting = lab.state.boostLeft > 0
    const r = lab.second(this.focused)
    if (r === 'ready') {
      this.toasts.push(t('toast.sampleReady'), t(`sample.${lab.state.sample ?? 'resin'}`), '#a3e635', 5)
      this.events.push({ type: 'progressChanged' })
    } else if (r === 'auto' && kind) this.onSampleCollected(kind)
    if (boosting && lab.state.boostLeft === 0) this.events.push({ type: 'progressChanged' })
    // (12) Sintonía automática.
    const egg = this.incubator.current
    if (egg && this.chamberAuto && lab.state.chamber !== SPECIES[egg.species].biome) lab.state.chamber = SPECIES[egg.species].biome
    // (L4·57) Relevo automático: con la incubadora vacía, prepara el siguiente huevo.
    if (!egg && lab.state.autoEgg) {
      const next = this.nextAutoEgg()
      if (next && this.prepareEgg(next)) this.toasts.push(t('toast.autoEgg'), SPECIES[next].name, '#fbbf24', 3)
    }
    // (13) Refinado automático.
    if (lab.state.autoRefine) {
      let n = 0
      for (const id of SPECIES_IDS) n += this.refine(id, true)
      if (n > 0) this.toasts.push(t('toast.refined', { n }), t('toast.refinedAuto'), '#fbbf24', 3)
    }
  }

  /** Tirada de hallazgo único (muy rara). */
  private rollUnique(source: UniqueSource, x: number, show: boolean): void {
    const d = this.uniques.roll(source, Date.now(), 1 + this.fx.luck, source === 'safari' ? null : this.expedition.biome)
    if (!d) return
    const name = t(`unique.${d.id}.name` as TranslationKey)
    this.toasts.push(t('toast.unique', { tier: t(`unique.tier.${d.tier}`) }), name, UNIQUE_TIER_COLOR[d.tier], 8)
    if (show) {
      this.floats.spawn(name, x, GROUND_Y - 96, UNIQUE_TIER_COLOR[d.tier], true)
      this.particles.goldenAura(x, GROUND_Y - 30, 40, 18)
      this.shake.shake('light')
    }
    this.events.push({ type: 'complete' })
    this.events.push({ type: 'progressChanged' })
    this.refreshSquad()
  }

  private teamXp(amount: number): void {
    if (this.touring) this.endgame.traverse.xp += amount
    const rested = this.streak.state.restedLeft > 0 ? 1 + WEEKEND.restedXp : 1
    amount = Math.round(amount * this.sundayMult * rested * (1 + this.uniques.bonus('xp')) * (1 + this.fx.xp))
    for (const id of this.team.addTeamXp(amount, this.levelUps)) {
      this.toasts.push(t('toast.levelUp'), t('toast.levelUpText', { name: specialistName(id), level: this.team.member(id).level }), SPECIALIST_COLOR[id])
      this.events.push({ type: 'levelUp' })
    }
  }

  private onPomodoroDone(): void {
    // (L5·72) En una serie, cada foco empuja más al huevo, y el último deja una Medalla.
    const p = this.pomodoro
    const boost = chainBoost(p.link)
    this.handleIncubator(this.incubator.pomodoroCompleted(boost))
    this.focusLeft = PARK_COMBAT.focusSeconds
    this.refreshSquad()
    if (p.chained && p.link === p.links) {
      this.contracts.state.medals += POMODORO.chain.medals
      this.toasts.push(t('toast.chainDone', { n: p.links }), t('toast.chainDoneText', { p: Math.round(boost * 100), m: POMODORO.chain.medals }), '#fde047', 7)
      this.events.push({ type: 'progressChanged' })
    } else if (p.chained) this.toasts.push(t('toast.chainLink', { a: p.link, b: p.links }), t('toast.chainLinkText', { p: Math.round(boost * 100) }), '#f59e0b', 6)
    else this.toasts.push(t('toast.pomodoroDone'), t('toast.pomodoroText'), '#f59e0b', 6)
    // Un buen descanso lo cura todo.
    let rested = false
    for (const id of SPECIALIST_IDS) if (this.risk.cure(id)) rested = true
    if (rested) this.refreshSquad()
    this.toasts.push(t('toast.focus'), t(rested ? 'toast.focusHealed' : 'toast.focusText'), '#38bdf8', 6)
    this.particles.goldenAura(this.mode === 'park' ? 70 : this.specialistX(0), GROUND_Y - 20, 40, 18)
    this.events.push({ type: 'pomodoroDone' })
    this.daily('pomodoro', 1)
    this.dayLog.add(this.today, 'pomodoros')
    this.focusLog.finish(this.today, this.settings.focusTag)
    // (L3·34) Se ofrece descansar la vista (nunca en una reunión ni con la ventana oculta).
    if (this.settings.eyeBreak && !this.settings.meeting && !this.hidden) this.eyeBreak.start()
    // (F6·48) Descanso: el equipo vuelve al Parque y regresa a la expedición al terminar.
    if (this.settings.autoParkBreak && this.mode === 'expedition') {
      this.setMode('park')
      this.breakParked = true
      // (L4·87) El equipo descansa en la plaza: la vista empieza ahí y luego sigue de paseo.
      this.park.watch(BreakTeam.plaza, BREAK_CARE.hold)
    }
  }

  /** `next` = la serie sigue y el foco siguiente ya corre. */
  private onBreakOver(next: boolean): void {
    this.leaveBreak()
    const p = this.pomodoro
    if (next) this.toasts.push(t('toast.nextFocus', { a: p.link, b: p.links }), t('toast.breakOverText'), '#38bdf8', 5)
    else this.toasts.push(t('toast.breakOver'), t('toast.breakOverText'), '#38bdf8', 5)
    this.events.push({ type: 'breakOver' })
  }

  /** De vuelta a la expedición si el descanso había llevado al Parque. */
  private leaveBreak(): void {
    if (this.breakParked && this.mode === 'park') this.setMode('expedition')
    this.breakParked = false
  }

  /** Día local del último paso, o el de hoy si aún no ha habido ninguno. */
  private get today(): string {
    return dateKey(new Date(this.clockNow || Date.now()))
  }

  /** (L5·76) Quien pasea por la cinta mínima: el favorito o, si no hay, con quien más vínculo se tiene. */
  get miniSpecies(): SpeciesId | null {
    const s = this.park.state
    if (s.favorite !== null && s.enclosures[s.favorite]) return s.favorite
    let best: SpeciesId | null = null
    let top = -1
    for (const id in s.enclosures) {
      const e = s.enclosures[id as SpeciesId]
      if (!e || e.count <= 0 || e.trust <= top) continue
      top = e.trust
      best = id as SpeciesId
    }
    return best
  }

  private strollMini(dt: number): void {
    const id = this.miniSpecies
    if (id === null) return
    this.mini.step(dt, SPECIES[id].walkSpeed, miniGait(id), this.emergency.active, this.still)
  }

  /** Una vez por segundo real, también en la base y con la ventana oculta: hora local, luz suave y franjas tranquilas. */
  private localClock(now: number): void {
    const sec = Math.floor(now / 1000)
    if (sec === this.clockSecond) return
    this.clockSecond = sec
    const d = new Date(now)
    this.localMinute = minuteOf(d)
    this.softLight = this.settings.softNight && inSpan(this.localMinute, SOFT_NIGHT.from, SOFT_NIGHT.to)
    this.quietStep(d.getDay())
  }

  /** (L5·74) Enciende y apaga el Modo Reunión o el Diorama Pacífico al entrar y salir de cada franja. */
  private quietStep(weekday: number): void {
    const s = this.settings
    // Apagado a mano a mitad de la franja: el horario ya no lo toca hasta la siguiente.
    if (s.quietAuto !== 'none' && !s[s.quietAuto]) this.settings = { ...s, quietAuto: 'none' }
    this.quietSlot = quietSlotAt(s.quiet, this.localMinute, weekday)
    const at = this.quietSlot?.mode ?? null
    if (at === this.quietWas || this.quietHold) return
    const patch = quietChange(this.settings, this.quietWas, at)
    this.quietWas = at
    if (!patch) return
    this.settings = { ...this.settings, ...patch }
    this.toasts.muted = isCalm(this.settings)
    this.toasts.push(t('toast.quietEnd'), t('toast.quietEndText'), '#38bdf8', 5)
    this.events.push({ type: 'quietHours' })
  }

  // ---------------------------------------------------------------- (F6) rutina

  /** Luz dorada (amanecer/atardecer) o Ráfaga activa: +1 estrella en las fotos. */
  private get goldenLight(): boolean {
    const p = this.fieldPhase
    return p === 'dawn' || p === 'dusk' || this.team.effects.burst > 0
  }

  /** (F6·48) Flujo: 5 min de actividad sin pausas de más de 60 s. */
  private updateFlow(dt: number): void {
    if (this.sinceActivity <= PRODUCTIVITY.flowGap) this.flowSeconds += dt
    else {
      if (this.flowActive) this.routine.state.flowBest = Math.max(this.routine.state.flowBest, Math.floor(this.flowSeconds))
      this.flowSeconds = 0
    }
    const active = this.flowSeconds >= PRODUCTIVITY.flowSeconds
    if (active === this.flowActive) return
    this.flowActive = active
    if (active) {
      this.routine.state.flows++
      this.toasts.push(t('toast.flow'), t('toast.flowText', { n: Math.round(PRODUCTIVITY.flowBonus * 100) }), '#a78bfa', 5)
      this.events.push({ type: 'flow' })
    }
    this.applyWeatherFx()
  }

  /** (Extra·5) Metas cercanas: paga las cumplidas y renueva la lista. */
  private nextSecond(): void {
    if (this.routine.onboarding) return
    const changed = this.next.tick(this, this.goalsDone)
    for (const g of this.goalsDone) {
      const funds = this.goalReward()
      this.earn(funds)
      const extra = this.next.state.done % NEXT.fossilEvery === 0
      if (extra) this.contracts.state.fossils += NEXT.fossils
      this.toasts.push(goalText(g), t(extra ? 'toast.goalFossils' : 'toast.goal', { n: formatNumber(funds), f: NEXT.fossils }), '#fde68a', 4)
      this.events.push({ type: 'coin' })
    }
    if (changed) this.events.push({ type: 'progressChanged' })
  }

  /** Premio en fondos de una meta cercana. */
  goalReward(): number {
    return Math.max(NEXT.minFunds, Math.round(this.fundsPerMinute() * NEXT.minutes))
  }

  /** (Extra·5) Hay un cartel por delante y todavía se puede cambiar de rumbo. */
  get forkOpen(): boolean {
    return this.expedition.state.destAlt !== null && this.expedition.raid === null
  }

  /** Toma el otro camino de la encrucijada. */
  swapDestination(): void {
    const x = this.expedition
    if (!x.swapDestination()) return
    if (this.mode === 'expedition') this.floats.spawn(t(DEST_NAME[x.state.destination]), Math.round(x.sign.x), GROUND_Y - 100, '#fde68a', true)
    this.events.push({ type: 'progressChanged' })
  }

  /** Destino que se elige solo cuando sale en una encrucijada (null = ninguno). */
  setDestPref(kind: DestinationKind | null): void {
    this.expedition.state.destPref = kind
    if (kind !== null && this.expedition.state.destAlt === kind) this.swapDestination()
  }

  swapGoal(i: number): void {
    if (this.next.swap(this, i)) this.events.push({ type: 'progressChanged' })
  }

  private daily(kind: DailyKind, n: number): void {
    if (this.routine.add(kind, n) > 0) {
      this.toasts.push(t('toast.dailyReady'), t(`daily.${kind}`, { n: PRODUCTIVITY.dailyTargets[kind] }), '#86efac', 4)
      this.events.push({ type: 'progressChanged' })
    }
  }

  /** Recompensa de una tarea diaria (escala con el nivel del santuario). */
  dailyReward(): number {
    return Math.round(PRODUCTIVITY.dailyFunds * (1 + 0.5 * (this.park.state.level - 1)))
  }

  claimDaily(i: number): boolean {
    if (!this.routine.claim(i)) return false
    const funds = this.dailyReward()
    this.earn(funds)
    this.teamXp(PRODUCTIVITY.dailyXp)
    this.toasts.push(t('toast.dailyClaimed'), t('float.funds', { n: formatNumber(funds) }), '#86efac', 4)
    this.events.push({ type: 'coin' })
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** (F6·44) Señal del tutorial. La UI avisa de 'tablet'; el resto sale de la propia simulación. */
  onboard(step: OnboardStep): void {
    if (!this.routine.onboarding) return
    const done = this.routine.signal(step)
    this.events.push({ type: 'progressChanged' })
    if (!done) return
    this.earn(ONBOARDING.rewardFunds)
    this.toasts.push(t('toast.onboardDone'), t('toast.onboardDoneText', { n: ONBOARDING.rewardFunds }), '#f59e0b', 6)
    this.events.push({ type: 'complete' })
  }

  skipOnboarding(): void {
    this.routine.skipOnboarding()
    this.events.push({ type: 'progressChanged' })
  }

  private totalCamps(): number {
    let n = 0
    for (const v of Object.values(this.atlas.state.camps)) n += v
    return n
  }

  private anySpecFull(): boolean {
    for (const id of SPECIALIST_IDS) if (this.team.member(id).spec.every((b) => b !== 0)) return true
    return false
  }

  private anySynergyMax(): boolean {
    for (const s of SYNERGIES) if (synergyLevel(this.team.state, s.a, s.b) >= 3) return true
    return false
  }

  /** (L3·33) ¿Guardia Dominical en curso? */
  get sundayGuard(): boolean {
    return this.sundayMult > 1
  }

  /** (L3·35) Pasa al diario el foco transcurrido. */
  private logFocus(now: number): void {
    const s = this.pomodoro.takeFocus(now)
    if (s > 0) this.focusLog.add(dateKey(new Date(now)), this.settings.focusTag, s)
  }

  /** (L3·34) Pausa visual: los dinosaurios beben mientras dura y completarla sube el bienestar de todos. */
  private updateEyeBreak(dt: number): void {
    const eb = this.eyeBreak
    if (eb.active && (!this.settings.eyeBreak || this.settings.meeting)) eb.cancel()
    const r = eb.update(dt, this.sinceActivity)
    this.park.setWatering(eb.active)
    if (r !== 'done') return
    this.park.addWelfareAll(EYE_BREAK.welfare)
    this.toasts.push(t('toast.eyeDone'), t('toast.eyeDoneText', { n: EYE_BREAK.welfare }), '#7dd3fc', 5)
    if (this.mode === 'park') this.particles.goldenAura(70, GROUND_Y - 20, 30, 14)
    this.events.push({ type: 'eyeDone' })
    this.events.push({ type: 'progressChanged' })
  }

  /** (L4·87) Descanso del Pomodoro: el aviso de agua o de estirarse y el equipo en la plaza del Parque, a la vez. */
  private stepBreak(dt: number): void {
    const on = this.pomodoro.state === 'break' && !this.settings.meeting
    this.breakCare.update(dt, on && !this.hidden, this.eyeBreak.active, this.settings.breakTip)
    const entrance = this.park.plots()[0]
    this.breakTeam.step(dt, on, this.parkShown, !this.response.on && !this.emergency.active, entrance?.right ?? 0, this.formation(), this.breakCare.tip)
  }

  /** Un rescate o un nacimiento cuentan para la racha y (L4·85) para el resumen del día. */
  private noteRescue(): void {
    const day = this.today
    this.dayLog.add(day, 'rescued')
    if (this.streak.rescue(day)) this.onStreakDay()
  }

  /** (L4·85) Hoy frente al promedio de los 7 días anteriores (objeto reutilizado). */
  dayReport(now: number): DayReport {
    return this.dayLog.report(this.focusLog.days, new Date(now), this.dayBuf)
  }

  // ---------------------------------------------------------------- (L4·89) novedades

  private noveltyNow(): NoveltyNow {
    const n = this.noveltyBuf
    n.hatched = this.incubator.state.hatched
    n.skeletons = Math.max(this.lab.completeCount, this.endgame.archive.skeletons)
    n.notes = this.atlas.noteCount()
    n.research = this.endgame.research.unlocked ? this.endgame.research.step + 1 : 0
    n.eggReady = this.incubator.current === null && this.nextAutoEgg() !== null
    n.claims = 0
    for (let i = 0; i < this.contracts.state.list.length; i++) if (this.contracts.canClaim(i)) n.claims++
    for (const k of this.routine.state.tasks) if (!k.claimed && k.progress >= k.target) n.claims++
    n.researchReady = this.researchNow()?.ready === true
    n.question = this.quiz.open
    n.letters = letterCount(this.squad)
    n.pages = unreadPages(this.squad)
    return n
  }

  /** Recalcula los puntos de las pestañas. */
  refreshNovelty(): NoveltyFlags {
    return noveltyOf(this.seen, this.noveltyNow(), this.novelty)
  }

  // ---------------------------------------------------------------- (L5·1) módulos de la Tableta

  private panelFacts(): PanelFacts {
    const f = this.panelBuf
    const ex = this.expedition
    const ps = this.park.state
    f.gear = 0
    for (const id of SPECIALIST_IDS) {
      const g = this.team.member(id).gear
      f.gear = Math.max(f.gear, g.gear, g.outfit, g.gadget)
    }
    f.relics = this.crew.relics.length
    f.pets = 0
    for (const id of PET_IDS) if (this.petAvailable(id)) f.pets++
    // Basta con que el equipo se acerque a la primera: la tarjeta llega cuando la tiene delante.
    f.pairs = this.breedable().length
    f.pieces = this.honour.earned.length
    f.mine = this.mineVisit.on || (ex.trip.on && ex.trip.kind === 'mine')
    f.sky = this.skyVisit.on || (ex.trip.on && ex.trip.kind === 'sky')
    for (const b of PLAYABLE_BIOMES) {
      if (this.mine.islands[b]) f.mine = true
      if (this.sky.islands[b]) f.sky = true
    }
    // En la demo no se juegan, pero la pestaña dice qué hay en el juego completo.
    f.challenges = (totalCompleted(ex.state) >= PANELS.challengeRuns || ex.state.riftOpen ? 1 : 0) + (this.openIsles >= TRAVERSE.legs ? 1 : 0)
    f.pureAmber = this.lab.state.pureAmber + (this.lab.resonating ? PANELS.pureAmber : 0)
    f.traitSlots = 0
    for (const id of SPECIES_IDS) f.traitSlots += this.genome.slots(id)
    f.bones = 0
    for (const id of SKELETON_IDS) f.bones += this.lab.pieces(id)
    f.parkLevel = ps.level
    f.species = this.park.speciesCount
    f.runs = totalCompleted(ex.state)
    f.research = this.endgame.research.unlocked
    f.patents = this.canPrestige || this.prestige.count > 0 || this.prestige.patents > 0
    f.seen = this.album.seenCount
    f.showcase = this.uniques.count + this.lab.inclusionCount
    for (const n of this.inspection.state.wins) f.showcase += n
    return f
  }

  /** Una vez por segundo: destapa lo que haya cumplido su hito. */
  private panelSecond(): void {
    this.panels.second()
    if (this.panels.check(this.panelFacts())) this.events.push({ type: 'progressChanged' })
  }

  /** ¿Se ve ese módulo en la Tableta? */
  panelShown(id: PanelId): boolean {
    return this.settings.allPanels || this.panels.isOpen(id)
  }

  /** La Tableta enseña ese sitio: lo que contaba deja de ser nuevo. */
  seeNovelty(spot: NoveltySpot): void {
    markSeen(this.seen, this.noveltyNow(), spot)
    this.refreshNovelty()
  }

  /** (L3·33/36) Cambio de día de la racha, Bien Descansado y Guardia Dominical (1 Hz). */
  private streakSecond(today: string): void {
    const st = this.streak
    st.weekdays = this.settings.weekdays
    st.shieldCap = this.park.state.level >= STREAK.shieldParkLevel ? STREAK.shieldCapHigh : STREAK.shieldCap
    const roll = st.sync(today)
    if (roll) {
      if (roll.shieldsUsed > 0) this.toasts.push(t('toast.shieldUsed'), t('toast.shieldUsedText', { n: roll.shieldsUsed, left: st.state.shields }), '#93c5fd', 7)
      if (roll.rested) this.toasts.push(t('toast.rested'), t('toast.restedText', { n: Math.round(WEEKEND.restedXp * 100), m: WEEKEND.restedSeconds / 60 }), '#86efac', 7)
      this.events.push({ type: 'progressChanged' })
    }
    // Presente = actividad reciente, Pomodoro en foco o sin medir actividad.
    const present = this.sinceActivity <= WEEKEND.sundayIdle || this.pomodoro.isFocus
    if (st.state.restedLeft > 0 && (present || !this.settings.activityEnabled)) st.state.restedLeft--
    const guard = this.settings.weekdays && present && weekday(today) === 0
    this.sundayMult = guard ? WEEKEND.sundayMult : 1
    if (guard && this.sundayDay !== today) {
      this.sundayDay = today
      this.toasts.push(t('toast.sunday'), t('toast.sundayText'), '#fbbf24', 7)
    }
  }

  private onStreakDay(): void {
    if (this.streak.shieldGained) {
      this.streak.shieldGained = false
      this.toasts.push(t('toast.shieldGained'), t('toast.shieldGainedText', { n: this.streak.state.shields, max: this.streak.shieldCap }), '#93c5fd', 6)
    }
    this.toasts.push(t('toast.streak', { n: this.streak.state.current }), t('toast.streakText', { n: Math.round(this.streak.bonus * 100) }), '#fbbf24', 5)
    this.events.push({ type: 'progressChanged' })
  }

  // ---------------------------------------------------------------- habilidades

  /** Veterinario o Guardaparques despejan la Nube de Esporas del Hito Apex. */
  private cleanse(): void {
    const e = this.expedition.event
    if (this.expedition.cleanse()) this.handleExpedition([{ type: 'apexCut', kind: 'spore_cloud', full: true, x: Math.round(e.x) }])
  }

  /** Usa la habilidad de un especialista si su energía está llena. */
  useAbility(id: SpecialistId): boolean {
    if (!this.team.consume(id)) return false
    const ability = ABILITY_OF[id]
    switch (ability) {
      case 'flare':
        this.expedition.flare()
        break
      case 'calmProtocol':
        this.expedition.calmEncounter()
        this.cleanse()
        this.handlePark(this.park.calmProtocol())
        this.emergency.secure()
        break
      case 'burst':
        this.team.startBurst()
        break
      case 'scan':
        this.team.startScan()
        this.events.push({ type: 'sonar' })
        break
      case 'perimeter':
        // (F5·38) Perímetro Seguro: 15 s de −50 % de daño y el incidente abierto queda resuelto.
        this.expedition.squad.perimeter = COMBAT.perimeterSeconds
        this.cleanse()
        this.handlePark(this.park.secureIncident())
        this.emergency.secure()
        break
      case 'turret':
        // (L4·12) Torreta Bio-Sónica: 14 s de combate delante del equipo.
        this.expedition.squad.deployTurret(1)
        if (this.emergency.phase === 'fight') this.emergency.squad.deployTurret(1)
        break
    }
    this.toasts.push(t(`ability.${ability}.name`), t(`ability.${ability}.text`), SPECIALIST_COLOR[id], 3)
    this.events.push({ type: 'ability', id: ability })
    return true
  }

  /** Modo idle: cada habilidad se usa sola cuando tiene sentido. */
  private autoAbilities(): void {
    for (const id of SPECIALIST_IDS) {
      if (!this.team.isReady(id)) continue
      const e = this.expedition.event
      const useful =
        id === 'vet'
          ? this.park.incident !== null || this.emergency.phase === 'fight' || (this.expedition.hasEvent && e.kind === 'encounter' && e.stress > EXPEDITION.stressSlowdownFrom)
          : id === 'photographer'
            ? this.park.dinoCount > 0 || (e.kind === 'encounter' && e.active)
            // (L4·12) La torreta solo se despliega con un dinosaurio delante.
            : id === 'engineer' ? this.emergency.phase === 'fight' || (this.expedition.hasEvent && e.kind === 'encounter' && e.active) : true
      if (useful) this.useAbility(id)
    }
  }

  // ---------------------------------------------------------------- compras y acciones del panel

  private spend(cost: number): boolean {
    if (this.funds < cost) return false
    this.funds -= cost
    return true
  }

  /** (F5·41) Guardarropa: siguiente paleta del chaleco. */
  cyclePalette(id: SpecialistId): void {
    const c = this.wardrobe[id]
    // (L3·31) Recorre solo las paletas disponibles (normales desbloqueadas y exclusivas compradas).
    for (let k = 1; k <= TOTAL_PALETTES; k++) {
      const p = (c.palette + k) % TOTAL_PALETTES
      if (this.paletteAvailable(p)) {
        c.palette = p
        c.pack = ''
        break
      }
    }
    this.events.push({ type: 'progressChanged' })
  }

  /** (L2·46) Paletas desbloqueadas por estrellas y logros. */
  palettesUnlocked(): number {
    return palettesUnlocked(this.stars, this.achievements.unlocked.size)
  }

  setPalette(id: SpecialistId, p: number): void {
    if (!this.paletteAvailable(Math.floor(p))) return
    this.wardrobe[id].palette = Math.max(0, Math.min(TOTAL_PALETTES - 1, Math.floor(p)))
    this.wardrobe[id].pack = ''
    this.events.push({ type: 'progressChanged' })
  }

  /** (L5·10) Los paquetes que hay en `packs/`: se comprueban y se visten las piezas elegidas. */
  loadPacks(files: readonly PackFile[]): void {
    this.packs.load(files)
    this.wearPacks()
  }

  /** (L5·10) Uniforme de un paquete. */
  setPackUniform(id: SpecialistId, key: string): boolean {
    if (this.packs.uniform(key) < 0) return false
    this.wardrobe[id].pack = packKey(key)
    this.wearPacks()
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** (L5·10) Emblema de un paquete ('' = volver al propio). */
  setPackCrest(key: string): boolean {
    if (key !== '' && this.findCrest(key, this.endgame.archive) === null) return false
    this.livery.pack = packKey(key)
    this.wearPacks()
    this.events.push({ type: 'progressChanged' })
    return true
  }

  /** Viste lo elegido de los paquetes presentes; lo que falte se ve como de serie, sin olvidar la elección. */
  private wearPacks(): void {
    for (const id of SPECIALIST_IDS) {
      const c = this.wardrobe[id]
      const n = c.pack === '' ? -1 : this.packs.uniform(c.pack)
      if (n >= 0) c.palette = TOTAL_PALETTES + n
      else if (c.palette >= TOTAL_PALETTES) c.palette = 0
    }
    this.crest = this.crestOf(this.livery, this.endgame.archive)
  }

  /** (L5·10, 93) El emblema con esa referencia: uno del juego ya ganado o el de un paquete presente. */
  findCrest(key: string, a: ArchiveState): Crest | null {
    const p = this.packs.crest(key)
    return ownCrest(key, a) ?? (p ? packCrest(p) : null)
  }

  /** (L5·93) La Dra. Mar Arce ya ha dado la bienvenida a quien vino de la demo. */
  greetPioneer(): void {
    this.endgame.archive.pioneer = PIONEER.greeted
    this.events.push({ type: 'progressChanged' })
  }

  /** El que se ve en una Reserva, sea la abierta o la de otra ranura. */
  crestOf(l: LiveryState, a: ArchiveState): Crest {
    return this.findCrest(l.pack, a) ?? l.crest
  }

  /** (L2·46) Tier visual (−1 = el del equipo real); solo los ya alcanzados. */
  setLook(id: SpecialistId, tier: number): void {
    const c = this.wardrobe[id]
    c.look = tier < 0 ? -1 : Math.min(c.best, Math.floor(tier))
    this.events.push({ type: 'progressChanged' })
  }

  setHideHat(id: SpecialistId, v: boolean): void {
    this.wardrobe[id].hideHat = v
    this.events.push({ type: 'progressChanged' })
  }

  /** (L4·46) Pintura de los vehículos, si ya se ha ganado. */
  setPaint(id: PaintId): void {
    if (!paintUnlocked(id, this.endgame.archive)) return
    this.livery.paint = id
    this.events.push({ type: 'progressChanged' })
  }

  /** (L5·49) Estilo de las barandas, las farolas y el empedrado, si ya se ha ganado. */
  setStyle(id: StyleId): void {
    if (!styleUnlocked(id, this.endgame.archive)) return
    this.livery.style = id
    this.events.push({ type: 'progressChanged' })
  }

  /** (L4·48) Cambia la forma, la figura o los colores del emblema. */
  setCrest(patch: Partial<Crest>): void {
    editCrest(this.livery.crest, patch)
    this.livery.pack = ''
    this.wearPacks()
    this.events.push({ type: 'progressChanged' })
  }

  /** (F5·39) Elección del árbol de especialización. */
  chooseSpec(id: SpecialistId, tier: number, branch: SpecBranch): boolean {
    if (!this.team.chooseSpec(id, tier, branch)) return false
    this.refreshSquad()
    this.events.push({ type: 'progressChanged' })
    return true
  }

  upgradeGear(id: SpecialistId, slot: GearSlot): BuyResult {
    const c = nextCost(this.team.member(id), slot, this.nextPiece)
    if (c === null) return 'max'
    if (this.resources.stone < c.stone) return 'materials'
    if (!this.spend(c.funds)) return 'funds'
    this.resources.stone -= c.stone
    if (this.improve(id, slot)) this.showSeal(id, slot)
    this.refreshSquad()
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** Sube la pieza y dice si con ello estrena detalles (L5·30). */
  private improve(id: SpecialistId, slot: GearSlot): boolean {
    const m = this.team.member(id)
    const before = calSeal(m.cal[slot])
    this.team.upgradeGear(id, slot)
    return calSeal(m.cal[slot]) > before
  }

  private showSeal(id: SpecialistId, slot: GearSlot): void {
    const m = this.team.member(id)
    const seal = calSeal(m.cal[slot])
    if (seal !== 1 && seal !== 2 && seal !== 3) return
    this.toasts.push(t(`seal.${seal}`), `${specialistName(id)} \u00b7 ${pieceName(id, m, slot)}`, '#fbbf24', 6)
    this.events.push({ type: 'seal' })
  }

  /** (Extra·4) Compra las mejoras más baratas del equipo sin bajar de `reserve` fondos. Devuelve cuántas. */
  upgradeAllGear(reserve = 0): number {
    let n = 0
    // De una compra grande solo se anuncia el mejor detalle estrenado.
    let best = 0
    let who: SpecialistId = 'tracker'
    let what: GearSlot = 'gear'
    for (let c = cheapestUpgrade(this.team.state, this.resources.stone, this.nextPiece); c !== null; c = cheapestUpgrade(this.team.state, this.resources.stone, this.nextPiece)) {
      if (this.funds - c.funds < reserve || !this.spend(c.funds)) break
      this.resources.stone -= c.stone
      if (this.improve(c.id, c.slot)) {
        const seal = calSeal(this.team.member(c.id).cal[c.slot])
        if (seal > best) {
          best = seal
          who = c.id
          what = c.slot
        }
      }
      n++
    }
    if (best > 0) this.showSeal(who, what)
    if (n > 0) this.refreshSquad()
    return n
  }

  /** «Mejorar todo» de la Tableta. */
  upgradeAllNow(): number {
    const n = this.upgradeAllGear()
    if (n > 0) this.events.push({ type: 'progressChanged' })
    return n
  }

  setAutoGear(v: boolean): void {
    this.team.state.autoGear = v
  }

  /** (Extra·4) Módulo de una pieza: se cambia cuando se quiera, sin coste. */
  setModule(id: SpecialistId, slot: GearSlot, choice: ModuleChoice): void {
    this.team.member(id).mod[slot] = choice
    this.refreshSquad()
  }

  upgradeFence(id: SpeciesId): BuyResult {
    const e = this.park.enclosure(id)
    if (!e) return 'locked'
    if (e.fence >= 5) return 'max'
    const mat = this.fenceMats(e.fence)
    if (this.resources.wood < mat.wood || this.resources.stone < mat.stone) return 'materials'
    if (!this.spend(this.fenceCost(e.fence))) return 'funds'
    this.resources.wood -= mat.wood
    this.resources.stone -= mat.stone
    this.park.upgradeFence(id)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** (F4·35) Enfoca un recinto desde la vista de plano: lo lleva a la vista y cambia al Parque. */
  focusEnclosure(id: SpeciesId): void {
    this.park.setFocus(this.park.focus === id ? null : id)
    if (this.park.focus) this.leaveVisit()
    if (this.park.focus && this.mode !== 'park') this.setMode('park')
    this.events.push({ type: 'progressChanged' })
  }

  /** (L2·38) Marca o desmarca una Misión del Escritorio; la primera vez del día da +15 % al huevo y fondos. */
  toggleDesk(i: number): boolean {
    const pay = this.routine.toggleDesk(i)
    if (pay) {
      const funds = Math.round(DESK.funds * (1 + 0.5 * (this.park.state.level - 1)))
      this.earn(funds)
      this.handleIncubator(this.incubator.boost(DESK.eggBoost))
      this.toasts.push(t('toast.deskDone'), t('toast.deskDoneText', { n: funds, p: Math.round(DESK.eggBoost * 100) }), '#86efac', 4)
      this.events.push({ type: 'coin' })
    }
    this.events.push({ type: 'progressChanged' })
    return pay
  }

  setDeskText(i: number, text: string): void {
    this.routine.setDeskText(i, text)
    this.events.push({ type: 'progressChanged' })
  }

  /** (L2·29) Fija o suelta un recinto en la franja. */
  togglePin(id: SpeciesId): boolean {
    const ok = this.park.togglePin(id)
    this.events.push({ type: 'progressChanged' })
    return ok
  }

  /** (L2·36) Coste del enriquecimiento de un recinto. */
  enrichCost(): number {
    return ENRICH.costBase * this.park.state.level
  }

  /** (L2·36) Instala el enriquecimiento de un recinto. */
  buyEnrichment(id: SpeciesId): BuyResult {
    const e = this.park.enclosure(id)
    if (!e) return 'locked'
    if (e.enrich) return 'max'
    if (!this.spend(this.enrichCost())) return 'funds'
    this.park.enrich(id)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** (L5·2) Minerales que ya se han sacado de alguna mina: los que expone el Museo. */
  private countMinerals(): void {
    let mask = 0
    let n = 0
    for (let i = 0; i < MINERAL_IDS.length; i++) {
      const id = MINERAL_IDS[i]
      if (id === undefined || this.mine.found[id] <= 0) continue
      mask |= 1 << i
      n++
    }
    this.park.minerals = mask
    this.park.mineralCount = n
  }

  /** (L5·2) ¿Hay orquídeas y fibra para plantar un recinto? */
  get canPlantAerial(): boolean {
    return this.sky.goods.orchid >= AERIAL.orchid && this.sky.goods.fiber >= AERIAL.fiber
  }

  /** (L5·2) Jardinería Aérea: planta en un recinto lo traído del Cielo. */
  plantAerial(id: SpeciesId): BuyResult {
    const e = this.park.enclosure(id)
    if (!e) return 'locked'
    if (e.aerial) return 'max'
    if (!this.canPlantAerial) return 'funds'
    this.sky.goods.orchid -= AERIAL.orchid
    this.sky.goods.fiber -= AERIAL.fiber
    this.park.plantAerial(id)
    this.toasts.push(t('toast.aerial'), t('toast.aerialText', { name: this.park.nickname(id) ?? SPECIES[id].name, w: AERIAL.welfare, a: Math.round(AERIAL.appeal * 100) }), '#f0abfc', 5)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** (L5·17) ¿Hay semillas para una arboleda fósil? */
  get canPlantGrove(): boolean {
    return this.mine.seeds >= GROVE.seeds
  }

  /** (L5·17) Arboleda fósil: plantas de otra era en un recinto, con las semillas de las raíces de la mina. */
  plantGrove(id: SpeciesId, plant: PlantId = 'ginkgo'): BuyResult {
    const e = this.park.enclosure(id)
    if (!e || !knowsPlant(this.album.state.flora, plant)) return 'locked'
    const flora = floraOf(plant)
    if (e.flora === flora) return 'max'
    if (!this.canPlantGrove) return 'materials'
    this.mine.seeds -= GROVE.seeds
    this.park.plantGrove(id, flora)
    this.toasts.push(t('toast.grove', { plant: t(`plant.${plant}`) }), t('toast.aerialText', { name: this.park.nickname(id) ?? SPECIES[id].name, w: GROVE.welfare, a: Math.round((groveAppeal(id, flora) - 1) * 100) }), SEED_COLOR, 5)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** (L5·59) Nota de campo de una especie. */
  setNote(id: SpeciesId, text: string): void {
    this.album.setNote(id, text)
    this.events.push({ type: 'progressChanged' })
  }

  /** (L2·16) Apodo de un recinto. */
  setNickname(id: SpeciesId, name: string): void {
    this.park.setNickname(id, name)
    this.events.push({ type: 'progressChanged' })
  }

  /** (L2·16) Marca o desmarca el Favorito. */
  toggleFavorite(id: SpeciesId): void {
    this.park.setFavorite(id)
    this.events.push({ type: 'progressChanged' })
  }

  /** (F3·29) Coste de reacondicionar un recinto a otro hábitat. */
  habitatCost(): number {
    return HABITAT.costBase + HABITAT.costPerParkLevel * (this.park.state.level - 1)
  }

  /** (F3·29) Pasa el recinto al siguiente hábitat de la lista. */
  cycleHabitat(id: SpeciesId): BuyResult {
    const e = this.park.enclosure(id)
    if (!e) return 'locked'
    const i = HABITAT_IDS.indexOf(e.habitat)
    const next = HABITAT_IDS[(i + 1) % HABITAT_IDS.length] ?? 'plains'
    if (!this.spend(this.habitatCost())) return 'funds'
    this.park.setHabitat(id, next)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  upgradePark(): BuyResult {
    const cost = parkLevelCost(this.park.state.level)
    if (cost === null) return 'max'
    const mat = parkMaterials(this.park.state.level)
    if (this.resources.wood < mat.wood || this.resources.stone < mat.stone) return 'materials'
    if (!this.spend(cost)) return 'funds'
    this.resources.wood -= mat.wood
    this.resources.stone -= mat.stone
    this.park.upgradeLevel()
    this.toasts.push(t('toast.parkLevel', { level: this.park.state.level }), t(`parkLevel.${this.park.state.level}` as TranslationKey), '#f59e0b', 5)
    this.openDoors()
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  /** (L5·4) Especies con pareja: dos adultos o más en su recinto. */
  breedable(): readonly SpeciesId[] {
    return SPECIES_IDS.filter((id) => {
      const e = this.park.enclosure(id)
      return e !== undefined && e.count - e.babies >= 2
    })
  }

  /** (L5·4) Lo que impide criar a esa pareja ahora mismo, o null si se puede. */
  breedBlock(id: SpeciesId, a: Look, b: Look): BreedBlock | null {
    const e = this.park.enclosure(id)
    const list = this.park.adultProfiles(id)
    const has = (l: Look): number => list.find((p) => sameLook(p, l))?.n ?? 0
    if (!e || has(a) < 1 || has(b) < (sameLook(a, b) ? 2 : 1)) return 'pair'
    if (e.welfare < LINEAGE.minWelfare) return 'welfare'
    if (this.incubator.bredQueued(id)) return 'queued'
    if (this.incubator.queueFull) return 'full'
    return this.incubator.state.dna[id] < IncubatorSystem.breedDna(id) ? 'dna' : null
  }

  /** (L5·4) Prepara el huevo de dos adultos elegidos en el Laboratorio. */
  breedPair(id: SpeciesId, a: Look, b: Look): boolean {
    const e = this.park.enclosure(id)
    if (!e || this.breedBlock(id, a, b) !== null || !this.incubator.prepareBred(id, pairFrom(e.kin, a, b, e.babies))) return false
    this.toasts.push(t('toast.bred'), SPECIES[id].name, '#f9a8d4', 5)
    this.events.push({ type: 'progressChanged' })
    return true
  }

  prepareEgg(id: SpeciesId): boolean {
    // Solo especies ya desbloqueadas: los huevos suman individuos, no especies nuevas.
    if (!this.park.enclosure(id) || !this.incubator.canPrepare(id)) return false
    // (L3·11) Catalizador de Morfo: Ámbar Puro primero; si no alcanza, Fósiles. Sin pago, huevo normal.
    let catalyst = false
    if (this.lab.state.catalystNext) {
      // (L3·31) Los catalizadores de la Tienda de Medallas se gastan primero.
      const shop = this.endgame.shop
      if (shop.catalysts > 0) {
        shop.catalysts--
        catalyst = true
      } else if (this.lab.spendAmber(LAB.catalystAmber)) catalyst = true
      else if (this.contracts.spendFossils(LAB.catalystFossils)) catalyst = true
      else this.toasts.push(t('toast.catalystShort'), t('toast.catalystShortText', { a: LAB.catalystAmber, f: LAB.catalystFossils }), '#fb923c', 4)
    }
    const ok = this.incubator.prepare(id, catalyst)
    if (ok && catalyst) {
      // Solo para el próximo huevo: se apaga tras usarse para no gastar recursos sin querer.
      this.lab.state.catalystNext = false
      this.toasts.push(t('toast.catalyst'), SPECIES[id].name, '#f0abfc', 4)
    }
    if (ok) {
      this.events.push({ type: 'progressChanged' })
      this.onboard('egg')
    }
    return ok
  }

  setBiome(biome: PlayableBiomeId): boolean {
    if (!isBiomeUnlocked(this.expedition.state, biome, this.stars)) return false
    // (L4·74) Elegir isla a mano abandona la incursión: si es la que esperaba, basta con volver.
    if (this.leaveRaid() && this.expedition.biome === biome) return true
    // (L4·30) Elegir otra isla a mano abandona la Travesía.
    if (this.endgame.traverse.active && currentLeg(this.endgame.traverse) !== biome) this.stopTraverse()
    const from = this.expedition.biome
    const ok = this.expedition.setBiome(biome, this.stars)
    if (ok) {
      // De una isla a otra se pasa por la base: lo recogido queda a salvo.
      this.unload()
      this.spill.clear()
      this.ambient.setKind(ambientFor(this.mode, biome))
      this.weather.sanitize(this.weatherOptions())
      this.applyWeatherFx()
      this.view.reset()
      this.levelTime = 0
      this.setSail(from, biome)
      this.events.push({ type: 'progressChanged' })
    }
    return ok
  }

  /** (L5·3) Zarpa hacia `to`, si se quiere ver y hay alguien delante. */
  private setSail(from: PlayableBiomeId, to: PlayableBiomeId): void {
    this.voyage.skip()
    if (!this.sails || !this.settings.seaVoyage || this.mode !== 'expedition' || this.hidden || this.resting) return
    const tr = this.endgame.traverse
    this.voyage.start(from, to, tr.active ? tr.leg + 1 : 0, tr.active ? TRAVERSE.legs : 0)
    if (this.voyage.on) this.events.push({ type: 'setSail' })
  }

  /** Una semilla cualquiera para un mundo nuevo. */
  randomSeed(): number {
    return newSeed(this.rng)
  }

  /** ¿Pasea sola la cámara del Parque? */
  get tours(): boolean {
    return this.settings.parkTour && (!this.still || this.tourAsked)
  }

  /** Cambia de mundo: todas las islas se generan de otra semilla y el equipo desembarca de nuevo. Lo ganado se conserva. */
  setSeed(seed: number): boolean {
    this.leaveRaid()
    if (!this.expedition.setSeed(seed)) return false
    this.view.reset()
    // Funde con lo que se veía, como al cambiar de isla.
    this.view.jumps++
    this.levelTime = 0
    this.toasts.push(t('toast.seed.title'), t('toast.seed.text', { n: this.expedition.state.seed, biome: BIOMES[this.expedition.biome].name }), '#93c5fd', 5)
    this.events.push({ type: 'progressChanged' })
    return true
  }

  setLeader(id: SpecialistId): void {
    this.team.setLeader(id)
    this.events.push({ type: 'progressChanged' })
  }

  rotateLeader(): SpecialistId {
    const id = this.team.rotateLeader()
    this.events.push({ type: 'progressChanged' })
    return id
  }

  /** (L3·35) Empieza un Pomodoro con la etiqueta elegida (`settings.focusTag`). */
  startPomodoro(now: number, testMode = false): void {
    this.logFocus(now)
    this.eyeBreak.cancel()
    const [focus, rest] = pomodoroPlan(this.settings)
    this.pomodoro.start(testMode ? POMODORO.testSeconds : focus, now, rest, testMode ? 1 : this.settings.pomoChain)
  }

  /**
   * (L5·77) Un solo gesto para el Pomodoro (el atajo global): en reposo lo inicia, con foco lo pausa o lo reanuda, y en el
   * descanso pasa ya al foco siguiente.
   */
  pomodoroToggle(now: number): 'start' | 'pause' | 'resume' {
    const p = this.pomodoro
    if (p.state === 'focus') {
      this.logFocus(now)
      p.togglePause(now)
      return p.paused ? 'pause' : 'resume'
    }
    if (p.state === 'break' && p.link < p.links) {
      p.endBreak(now)
      return 'start'
    }
    this.leaveBreak()
    this.startPomodoro(now)
    return 'start'
  }

  cancelPomodoro(): void {
    this.logFocus(Date.now())
    this.pomodoro.cancel()
  }

  // ---------------------------------------------------------------- clics en la franja

  /** ¿Hay algo clicable en (x, y) de la franja de 140 px? Usa posiciones BASE (sin sacudida). */
  isInteractiveAt(x: number, y: number): boolean {
    if (this.voyage.on) return y >= VOYAGE.clickTop
    return !this.campShown && !this.visit.on && this.targetAt(x, y) !== null
  }

  private targetAt(x: number, y: number): 'mine' | 'sky' | 'sign' | 'leader' | 'event' | 'calf' | 'cub' | 'wish' | 'wait1' | 'wait2' | 'wait3' | 'incident' | 'fugitive' | 'drone' | 'tour' | 'place' | ClueSpot | TerrainSpot | LandmarkSpot | ParkWalker | null {
    const h = this.hit
    if (this.mode === 'expedition') {
      if (this.mineVisit.below) return this.mineTarget(x, y)
      if (this.skyVisit.above) return this.skyTarget(x, y)
      x += this.view.px
      // La vista está en otro tramo: lo que cae lejos del equipo no se alcanza con la mano, se manda al equipo.
      if (this.view.away && (x < 0 || x > this.width)) return this.placeAt(x, y) ? 'place' : null
      // «El Acecho»: solo se puede tocar algo desde el puesto (la orden de quedarse quietos, o una foto a escondidas).
      const stalk = this.expedition.stalk
      if (this.expedition.fled > 0) return null
      if (stalk.staged) {
        const e = this.expedition.event
        if (stalk.facing) {
          // Encarado, basta con tocarlo a él (o casi): para decidir que se quedan, para el dardo o para la bengala.
          if (!stalk.awaits) return null
          const wide = halfOf(e.species)
          h.width = wide * 2
          h.height = DINO_BOX[SPECIES[e.species].size].h
          h.x = e.x - wide
          h.y = this.eventCenterY(e.species) - h.height / 2
          return pointInRect(x, y, h, ATTACK.hitPad) ? 'event' : null
        }
        if (stalk.phase !== 'watch') return null
        const box = DINO_BOX[SPECIES[e.species].size]
        h.width = box.w
        h.height = box.h
        h.x = e.x - box.w / 2
        h.y = this.eventCenterY(e.species) - box.h / 2 - STALK.eyeHit
        h.height += STALK.eyeHit
        if (pointInRect(x, y, h, 4)) return 'event'
        h.x = this.specialistX(SPECIALIST_IDS.length - 1) - TEAM_LAYOUT.hitWidth / 2
        h.width = this.specialistX(0) + TEAM_LAYOUT.hitWidth - h.x
        h.height = TEAM_LAYOUT.hitHeight
        h.y = GROUND_Y - h.height + 4
        return pointInRect(x, y, h, 2) ? 'leader' : null
      }
      // (L5·22) En el instante bueno de una escena de manada, cualquiera de los animales vale para la foto.
      const scene = this.expedition.scene
      if (scene.prime) {
        const a = this.expedition.event.x
        const b = this.expedition.waitingX(1)
        const pad = halfOf(scene.lead)
        h.x = (scene.kind === 'flyby' ? this.specialistX(SPECIALIST_IDS.length - 1) : a) - pad
        h.width = b + halfOf(scene.mate) - h.x
        h.y = HERD_SCENE.top
        h.height = GROUND_Y + 4 - h.y
        if (pointInRect(x, y, h, 0)) return 'event'
      }
      const we = this.worldEvents.event
      if (we.active && we.kind === 'drone') {
        h.width = 30
        h.height = 24
        h.x = we.x - 15
        h.y = GROUND_Y - DRONE_ALTITUDE - 12
        if (pointInRect(x, y, h, 4)) return 'drone'
      }
      for (const sp of this.terrain.spots) {
        if (!this.terrain.clickable(sp)) continue
        h.width = TERRAIN.hitW
        h.height = sp.kind === 'hangnest' ? TERRAIN.nestHitH : TERRAIN.hitH
        h.x = sp.x - TERRAIN.hitW / 2
        h.y = GROUND_Y - h.height + 4
        if (pointInRect(x, y, h, 2)) return sp
      }
      for (const c of this.expedition.clues) {
        if (!c.active) continue
        h.width = CLUES.hitW
        h.height = CLUES.hitH
        h.x = c.x - CLUES.hitW / 2
        h.y = GROUND_Y - CLUES.hitH + 4
        if (pointInRect(x, y, h, 2)) return c
      }
      const e = this.expedition.event
      // (L4·5) La cría, delante de los demás: es pequeña y tiene prisa.
      const c = this.expedition.calf
      if (c.state === 'waiting' && this.expedition.hasEvent) {
        const box = DINO_BOX[SPECIES[c.species].size]
        h.width = Math.max(24, box.w * GROWTH.hatchlingScale)
        h.height = Math.max(24, box.h * GROWTH.hatchlingScale)
        h.x = c.x - h.width / 2
        h.y = this.calfCenterY(c.species) - h.height / 2
        if (pointInRect(x, y, h, CALF.hitPad)) return 'calf'
      }
      const pair = this.expedition.pair
      if (pair.on && !pair.freed && !pair.soothed && this.expedition.hasEvent && e.active && e.subdue < 0) {
        const box = DINO_BOX[SPECIES[e.species].size]
        h.width = Math.max(26, box.w * GROWTH.hatchlingScale)
        h.height = Math.max(26, box.h * GROWTH.hatchlingScale)
        h.x = this.expedition.cubX - h.width / 2
        h.y = this.calfCenterY(e.species) - h.height / 2
        if (pointInRect(x, y, h, RESCUE_PAIR.hitPad)) return 'cub'
      }
      if (this.expedition.hasEvent && e.active) {
        const met = e.kind === 'encounter'
        const box = !met ? DINO_BOX.small : e.site ? (e.boss ? FIELD_STATIONS.colossalBox : FIELD_STATIONS.digBox) : DINO_BOX[SPECIES[e.species].size]
        // El aviso «¡!» flota a la izquierda del objetivo: mientras dura, también se puede tocar.
        const warn = met && e.charge >= 0 && telegraphs(e) ? FIELD_STATIONS.warnPad : 0
        h.width = box.w + warn
        h.height = box.h + warn
        h.x = e.x - box.w / 2 - warn
        h.y = (met && !e.site ? this.eventCenterY(e.species) : GROUND_Y - box.h / 2) - box.h / 2 - warn
        if (pointInRect(x, y, h, 2)) return 'event'
      }
      // El líder anda por la escena: si está delante del objetivo, manda el objetivo.
      const lead = this.cast.of(this.formation()[0] ?? 'tracker')
      h.width = TEAM_LAYOUT.hitWidth
      h.height = TEAM_LAYOUT.hitHeight
      h.x = lead.x - h.width / 2
      h.y = GROUND_Y + laneY(lead.z) - lead.rise - h.height
      if (pointInRect(x, y, h, 2)) return 'leader'
      // (L4·9) Dinosaurios en espera: se pueden marcar como objetivo prioritario.
      for (let k = this.expedition.waitingCount; k >= 1; k--) {
        const id = this.expedition.queue[this.expedition.state.eventsDone + k]
        if (id === undefined) continue
        const dig = this.expedition.digging
        const box = dig ? FIELD_STATIONS.digBox : DINO_BOX[SPECIES[id].size]
        h.width = box.w
        h.height = box.h
        h.x = this.expedition.waitingX(k) - box.w / 2
        h.y = (dig ? GROUND_Y - box.h / 2 : this.eventCenterY(id)) - box.h / 2
        if (pointInRect(x, y, h, 2)) return k === 1 ? 'wait1' : k === 2 ? 'wait2' : 'wait3'
      }
      // (Extra·5) Cartel de la encrucijada: está detrás de todos.
      if (this.forkOpen) {
        h.width = CROSSROADS.tip * 2
        h.height = CROSSROADS.mainY + CROSSROADS.boardH - CROSSROADS.otherY
        h.x = this.expedition.sign.x - CROSSROADS.tip
        h.y = GROUND_Y - CROSSROADS.mainY - CROSSROADS.boardH
        if (pointInRect(x, y, h, 3)) return 'sign'
      }
      // Distintivo de un paraje sin estudiar: al fondo del todo, y solo él (el resto de la franja deja pasar el ratón).
      if (this.landmarksShown) for (const s of this.trail.spots) {
        if (!LandmarkTrail.open(s, this.width)) continue
        h.width = h.height = LANDMARK.pin
        h.x = this.pinX(s) - LANDMARK.pin / 2
        h.y = GROUND_Y - LANDMARK.pinY - LANDMARK.pin / 2
        if (pointInRect(x, y, h, 3)) return s
      }
      return this.view.away && this.placeAt(x, y) ? 'place' : null
    }
    // El fugado, delante de todo: es lo que corre prisa.
    if (this.emergencyShown && this.emergency.clickable) {
      const foe = this.emergency.foe
      const box = DINO_BOX[SPECIES[foe.species].size]
      const warn = foe.charge >= 0 ? CONTAINMENT_EMERGENCY.stage.warnPad : 0
      h.width = box.w + warn * 2
      h.height = box.h + warn
      h.x = this.parkX(foe.x) - h.width / 2
      h.y = this.fugitiveY - box.h / 2 - warn
      if (pointInRect(x, y, h, 4)) return 'fugitive'
    }
    if (this.monorail.hit(x, y)) return 'tour'
    const inc = this.park.incident
    if (inc) {
      h.width = 44
      h.height = 44
      h.x = this.parkX(inc.x) - 22
      h.y = GROUND_Y - 96
      if (pointInRect(x, y, h, 4)) return 'incident'
    }
    for (const s of this.wishes) {
      if (!s.walker) continue
      h.width = CARE.hitW
      h.height = CARE.hitH
      h.x = s.x - CARE.hitW / 2
      h.y = s.y
      if (pointInRect(x, y, h, 2)) {
        this.wishAt = s.walker
        this.wishSide = s.side
        return 'wish'
      }
    }
    for (const w of this.park.walkers) {
      if (w.out || w.tucked > 0.5) continue
      const box = DINO_BOX[SPECIES[w.species].size]
      h.width = box.w
      h.height = box.h
      h.x = this.parkX(w.x) - box.w / 2
      h.y = this.walkerCenterY(w) - box.h / 2
      if (pointInRect(x, y, h)) return w
    }
    return null
  }

  /** Qué sitio de la isla hay en (x, y), con x contada desde el equipo. Lo deja en `place`. */
  private placeAt(x: number, y: number): boolean {
    const p = this.place
    const at = this.expedition.distance + x
    const up = GROUND_Y - y
    if (this.expedition.raid !== null || up > ISLAND_VIEW.hitTop) return false
    this.spotAt(at)
    return p.kind !== 'ground' || up <= ISLAND_VIEW.hitH
  }

  /** El sitio que ocupa la posición `at` de la isla (px, contados sin parar): guarida, paraje, embarcadero o suelo. */
  spotAt(at: number, p: IslandPlace = this.place): IslandPlace {
    const i = this.expedition.island
    const n = Math.floor(at / ISLAND.region)
    p.x = at
    p.ref = -1
    p.kind = 'ground'
    for (let r = n - 1; r <= n; r++) {
      const left = i.lairAt(r)
      if (at < left || at > left + DESTINATION.span[i.lairKind(r)]) continue
      p.kind = 'lair'
      p.ref = ringOf(r)
      p.x = left
      return p
    }
    const ring = mod(at, ISLAND_LENGTH)
    if (ring >= i.harborX && ring <= i.harborX + ISLAND.harbor.w) {
      p.kind = 'harbor'
      p.x = at - ring + ISLAND.harbor.stand
      return p
    }
    if (Math.abs(ring - i.mineX) <= ISLAND.mine.w / 2) {
      p.kind = 'mine'
      p.x = at - ring + i.mineX - ISLAND.mine.stand
      return p
    }
    if (Math.abs(ring - i.padX) <= ISLAND.pad.w / 2) {
      p.kind = 'sky'
      p.x = at - ring + i.padX - ISLAND.pad.stand
      return p
    }
    // (L5·28) La veta y el mirador, por delante de los parajes.
    for (const f of i.forks) for (const pick of FORK_PICKS) {
      if (Math.abs(ring - f[pick]) > ISLAND.fork[pick] / 2) continue
      p.kind = pick
      p.x = at - ring + f[pick] - ISLAND.fork.stand
      p.ref = Math.floor((at - ring + f[pick]) / ISLAND.region)
      return p
    }
    for (let k = 0; k <= i.marks.length; k++) {
      const m = i.sight(k)
      if (!m || ring < m.x || ring > m.x + m.w) continue
      p.kind = 'mark'
      p.ref = k
      p.x = at - ring + m.x + m.w * LANDMARK.stand
      return p
    }
    return p
  }

  /** Nombre de un sitio de la isla (vacío si es solo camino). */
  placeName(p: IslandPlace): string {
    const i = this.expedition.island
    if (p.kind === 'lair') return t(DEST_NAME[i.lairKind(p.ref)])
    if (p.kind === 'harbor') return t(harborKey(i.biome))
    if (p.kind === 'mine') return t(mineKey(i.biome))
    if (p.kind === 'sky') return t(padKey(i.biome))
    if (p.kind === 'vein' || p.kind === 'lookout') return t(forkKey(p.kind))
    if (p.kind === 'mark') return t(p.ref === i.marks.length ? this.wonderKey : sightKey(i.sight(p.ref)?.kind ?? 'log'))
    return ''
  }

  /** ¿Se puede arrastrar el paisaje desde (x, y)? Solo mientras se mira lejos del equipo y sobre algo que no sea suyo. */
  canPan(x: number, y: number): boolean {
    if (this.mode !== 'expedition' || this.resting) return false
    if (this.mineVisit.below || this.skyVisit.above) return true
    return this.view.away && this.targetAt(x, y) === 'place'
  }

  /** Arrastra `dx` px lo que se está viendo: la isla o la galería. */
  pan(dx: number): void {
    if (this.mineShown) this.mineVisit.view.drag(dx)
    else if (this.skyShown) this.skyVisit.view.drag(dx)
    else this.view.drag(dx, this.expedition.distance)
  }

  /** «Ir aquí»: manda al equipo al último sitio señalado (`place`) y la vista vuelve con él para verlo salir. */
  private orderPlace(): void {
    const p = this.place
    const ex = this.expedition
    const x = Math.round(p.x - ex.distance)
    if (!ex.canOrder) {
      this.floats.spawn(t('float.orderBusy'), x, GROUND_Y - 60, '#fca5a5')
      return
    }
    const name = this.placeName(p)
    if ((p.kind === 'vein' || p.kind === 'lookout') && this.fork.spent(p.kind, p.ref)) {
      this.floats.spawn(t('float.forkSpent', { name }), x, GROUND_Y - 60, '#fca5a5')
      return
    }
    const ok = p.kind === 'lair' ? ex.goToLair(p.ref) : ex.visit(p.kind, p.x, p.ref)
    if (!ok) return
    this.floats.spawn(name ? t('float.orderGo', { name }) : t('float.orderHere'), x, GROUND_Y - 60, '#fde68a', true)
    this.view.home(this.width)
    this.events.push({ type: 'progressChanged' })
  }

  /** Manda al equipo a lo que haya en el centro de lo que se está mirando. */
  orderHere(): void {
    if (this.mode !== 'expedition' || this.resting || !this.view.away) return
    this.spotAt(this.expedition.distance + this.view.px + this.width / 2)
    this.orderPlace()
  }

  /** El encargo en curso se deja: el equipo sigue explorando desde donde esté. */
  cancelOrder(): void {
    if (this.mineVisit.on) {
      this.mineVisit.leave()
      return
    }
    if (this.skyVisit.on) {
      this.skyVisit.leave()
      return
    }
    if (this.expedition.cancelVisit()) this.events.push({ type: 'progressChanged' })
  }

  // ---------------------------------------------------------------- tomar el mando

  /** A quién lleva el jugador con el teclado, si lleva a alguien. De serie va todo en automático y esto no se guarda. */
  readonly command = new Command()
  /** s sin poder usarse, px de la isla en los que se hizo la última foto a mano y s que lleva sin moverse. */
  private commandOff = 0
  private lastAngle = -1e9
  private stillFor = 0

  /** Dónde se puede tomar el mando ahora mismo (null: en ningún sitio). */
  get commandPlace(): CommandPlace | null {
    if (!this.commandSeen || this.campShown || this.visit.on || this.voyage.on || this.expedition.raid !== null || this.skyVisit.on) return null
    const pit = this.mineVisit
    if (pit.on) return pit.below && !pit.leaving ? 'mine' : null
    const { stalk, hasEvent, event, trip } = this.expedition
    if (stalk.staged) return stalk.chased || stalk.phase === 'rest' ? null : 'safari'
    return hasEvent && event.active && event.station === 'safari' && !event.fever && !trip.there && this.crewScene.kind === 'field' ? 'safari' : null
  }

  /** La expedición está a la vista y no se ha pedido calma. */
  private get commandSeen(): boolean {
    return this.mode === 'expedition' && !this.hidden && !this.resting && !isCalm(this.settings) && this.settings.strip !== 'mini'
  }

  /** La persona a la que lleva, si está de pie y a mano. */
  private get led(): CrewMember | null {
    const { who, place } = this.command
    if (who === null) return null
    if (place === 'mine') return this.mineVisit.crew.members.find((m) => m.id === who && !m.aboard) ?? null
    const m = this.cast.of(who)
    return m.aboard || m.down > 0 ? null : m
  }

  /** La siguiente persona de la formación que esté a mano (la primera, si no se dice detrás de quién). */
  private nextHand(after: SpecialistId | null): SpecialistId | null {
    const order = this.formation()
    const mine = this.commandPlace === 'mine'
    const from = after === null ? -1 : order.indexOf(after)
    for (let n = 1; n <= order.length; n++) {
      const id = order[(from + n) % order.length]
      if (id === undefined) continue
      const m = this.cast.of(id)
      if (mine || (!m.aboard && m.down <= 0)) return id
    }
    return null
  }

  /** Toma el mando de quien abre la marcha. false si aquí no se puede. */
  takeCommand(): boolean {
    const place = this.commandPlace
    const who = place === null ? null : this.nextHand(null)
    if (place === null || who === null) return false
    this.command.take(place, who)
    // Si se estaba mirando otro sitio, la vista vuelve con ellos.
    if (place === 'mine') this.mineVisit.view.home()
    else this.view.home(this.width)
    this.mineVisit.command = place === 'mine' ? this.command : null
    this.crewScene.command = place === 'safari' ? this.command : null
    if (place === 'mine') this.mineVisit.touch()
    this.commandOff = this.stillFor = 0
    this.lastAngle = -1e9
    this.tellCommand('float.command.on')
    return true
  }

  /** Vuelve al automático: cada cual sigue con lo suyo desde donde está. */
  releaseCommand(why: CommandEnd = 'asked'): void {
    if (!this.command.on) return
    if (this.commandSeen && why !== 'over') this.tellCommand('float.command.off')
    this.command.release()
    this.mineVisit.command = this.crewScene.command = null
    this.expedition.leadStops = false
    this.expedition.stalk.noise = null
    this.mineHoverLeft = 0
    this.events.push({ type: 'command', on: false })
  }

  /** Pasa el mando a la siguiente persona de la fila. */
  passCommand(): void {
    const c = this.command
    const who = c.on ? this.nextHand(c.who) : null
    if (who === null || who === c.who) return
    c.pass(who)
    this.lastAngle = -1e9
    this.tellCommand('float.command.on')
  }

  /** Lo que se pulsa (o se suelta) con el mando tomado. */
  commandKey(k: CommandKey, down: boolean): void {
    this.command.key(k, down)
  }

  /** Quién va al mando, sobre su cabeza. */
  private tellCommand(key: 'float.command.on' | 'float.command.off'): void {
    const m = this.led
    if (m && this.command.who) this.floats.spawn(t(key, { name: specialistName(this.command.who) }), Math.round(m.x - (this.command.place === 'mine' ? this.mineVisit.view.x : 0)), GROUND_Y - 100, '#99f6e4', true)
    if (key === 'float.command.on') this.events.push({ type: 'command', on: true })
  }

  /** Antes de que se mueva la expedición: si quien va al mando no avanza, no avanza nadie; y si se mueve, se le oye. */
  private readyCommand(): void {
    const ex = this.expedition
    const m = this.command.place === 'safari' ? this.led : null
    ex.leadStops = m !== null && this.command.dir !== 1
    ex.stalk.noise = m === null ? null : this.cast.noise
  }

  /** Después de moverse todos: qué tiene a mano, si lo usa y si toca soltar el mando. */
  private stepCommand(dt: number): void {
    const c = this.command
    if (!c.on) return
    const { stalk } = this.expedition
    if (!this.commandSeen) return this.releaseCommand('over')
    // En plena huida (o recobrando el aliento) no hay nada que llevar, pero al terminar puede seguir.
    if (this.commandPlace === c.place || (c.place === 'safari' && stalk.staged)) this.commandOff = 0
    else if ((this.commandOff += dt) > COMMAND.grace) return this.releaseCommand('done')
    c.use = c.hint = null
    const m = this.led
    if (m) {
      if (c.place === 'mine') this.guideMiner()
      else this.guideTracker(m, dt)
    }
    // Quedarse quieto también es jugar.
    const waits = c.hint === 'still' || (c.use === null && c.hint === null && (c.place === 'mine' ? this.mineVisit.phase !== 'work' : stalk.staged && stalk.phase !== 'watch'))
    if (c.update(dt, waits)) this.releaseCommand('idle')
  }

  /** Bajo tierra pica por su cuenta (`MineCrew`): aquí solo se señala lo que tiene delante. */
  private guideMiner(): void {
    const { use, tile, lift } = this.mineVisit.crew.reach
    const c = this.command
    c.use = use === null ? null : MINE_USE[use]
    if (c.use === null && lift) c.hint = 'lift'
    if (use === null) return
    this.mineAt.tile = tile
    this.mineAt.use = use
    this.mineHoverLeft = 0.2
  }

  /** Tras un animal: la misma orden que un clic, pero hay que estar donde toca. */
  private guideTracker(m: CrewMember, dt: number): void {
    const c = this.command
    const ex = this.expedition
    const k = ex.stalk
    const at = ex.distance + m.x
    this.stillFor = this.cast.noise ? 0 : this.stillFor + dt
    if (this.cast.thud) this.particles.puff(m.x, GROUND_Y - 1, ['#8a5a34', '#d8b888', '#c2ab86'], 4, 5)
    if (k.staged) {
      if (k.phase === 'face' && k.awaits) {
        c.use = 'stand'
        c.hint = 'flee'
        // Quien venía andando no decide sin querer: hay que pulsarlo ya con el animal delante.
        if (k.t > COMMAND.think && c.tap('left')) return void this.chooseAttack('flee')
      } else if (k.phase === 'stand') c.use = k.fight.prime ? 'flare' : k.fight.open ? 'dart' : null
      else if (k.phase === 'trail' || k.phase === 'creep') c.hint = 'follow'
      else if (k.phase === 'watch') {
        if (k.open) {
          if (k.handy) {
            if (m.x > this.crewScene.clear - COMMAND.offer) c.use = 'treat'
            else c.hint = 'near'
          }
        } else if (k.mood !== 'feed') c.hint = 'still'
        else if (k.handy) {
          if (Math.abs(at - this.lastAngle) >= COMMAND.angle) c.use = 'photo'
          else c.hint = 'angle'
        }
      }
    } else if (ex.staring) {
      c.hint = 'still'
      if (this.stillFor >= COMMAND.hold) this.engage()
      return
    } else if (this.commandPlace === 'safari' && ex.event.subdue < 0 && (ex.scene.prime || ex.event.curious > 0 || ex.squad.boostCd <= 0)) c.use = 'photo'
    if (c.use === null || (c.use === 'stand' && k.t <= COMMAND.think) || !c.tap('use')) return
    const { use } = c
    if (use === 'photo') this.lastAngle = at
    this.cast.sign(use === 'photo' ? 'snap' : use === 'treat' ? 'feed' : use === 'flare' ? 'wave' : 'point')
    this.engage()
  }

  /** Lo que hace el equipo a la orden de quien juega: una foto, un bocado, quedarse quietos, un dardo… o echar una mano. */
  private engage(): ReturnType<ExpeditionSystem['impulse']> {
    const hushed = this.expedition.stalk.on || this.expedition.staring
    if (!hushed) {
      if (!this.team.tryImpulse()) return null
      this.team.chargeAll(ENERGY.perPulse)
    }
    const r = this.expedition.impulse()
    const e = this.expedition.event
    this.handleExpedition(this.expedition.clicked)
    if (r === 'parry') this.handleExpedition([{ type: 'parried', x: Math.round(e.x) }])
    else if (r === 'counter') {
      // (L3·6) Contragolpe al bloqueo perfecto: Adrenalina para el escuadrón.
      this.handleExpedition([{ type: 'parried', x: Math.round(e.x) }])
      this.floats.spawn(t('float.adrenaline'), this.specialistX(0), GROUND_Y - 104, '#fb7185', true)
      this.particles.puff(this.specialistX(0), GROUND_Y - 24, ['#fb7185', '#fef3c7'], 8, 6)
      this.shake.shake('light')
    }
    else if (r === 'perfect') {
      // (L2·21) Calma Perfecta: destello suave, texto flotante y pequeño bono de equipo.
      this.particles.goldenAura(e.x, GROUND_Y - 30, 14, 10)
      this.floats.spawn(t('float.perfectCalm'), Math.round(e.x), GROUND_Y - 90, '#a7f3d0', true)
      this.contracts.add('photo', 1)
    }
    else if (r === 'vein') {
      // Veta dorada: un buen trozo de estrato de golpe.
      this.particles.puff(e.x, GROUND_Y - 30, ['#f59e0b', '#fde68a', '#fffbeb'], 14, 10)
      this.floats.spawn(t('float.vein', { n: Math.round(FIELD_STATIONS.vein.extract * 100) }), Math.round(e.x), GROUND_Y - 90, '#fde047', true)
      this.shake.shake('light')
    }
    else if (r === 'pose') {
      this.particles.goldenAura(e.x, GROUND_Y - 30, 14, 10)
      this.floats.spawn(t('float.pose'), Math.round(e.x), GROUND_Y - 100, '#fde047', true)
    }
    else if (r === 'scene') this.floats.spawn(t('float.herd.prime'), Math.round(e.x), GROUND_Y - 100, '#fde047', true)
    else if (r === 'boost') this.particles.puff(e.x, GROUND_Y - 8, ['#a3e635', '#fef3c7'], 5, 4)
    else if (r === 'still') {
      this.floats.spawn(t('float.stalk.still'), this.specialistX(1), GROUND_Y - 84, '#a7f3d0', true)
      this.events.push({ type: 'stalk', what: 'still' })
    }
    else if (r === 'dart') {
      this.floats.spawn(t('float.attack.dart'), Math.round(e.x), GROUND_Y - 96, '#a7f3d0', true)
      this.events.push({ type: 'stalk', what: 'dart' })
    } else if (r === 'flare') {
      this.floats.spawn(t('float.attack.flare'), this.specialistX(1), GROUND_Y - 88, '#fde047', true)
      this.events.push({ type: 'stalk', what: 'flare' })
    }
    else if (r === 'treat') this.floats.spawn(t('float.meet.treat'), this.specialistX(1), GROUND_Y - 84, '#bbf7d0', true)
    // En el puesto no se oye ni un clic.
    if (!hushed) this.events.push({ type: 'click' })
    return r
  }

  /** Clic del jugador en la franja. Devuelve true si hizo algo. */
  click(x: number, y: number): boolean {
    // (L5·3) Un clic en el mar salta la travesía.
    if (this.voyage.on) return y >= VOYAGE.clickTop && this.voyage.skip()
    const target = this.campShown || this.visit.on ? null : this.targetAt(x, y)
    if (target === null) return false
    if (target === 'leader' || target === 'event') {
      this.engage()
      return true
    }
    if (target === 'calf') {
      this.handleExpedition(this.expedition.saveCalf())
      this.events.push({ type: 'click' })
      return true
    }
    if (target === 'cub') {
      if (this.expedition.soothePair()) {
        const x = Math.round(this.expedition.cubX)
        this.floats.spawn(t('float.pair.soothed'), x, GROUND_Y - 72, '#bbf7d0', true)
        this.particles.bond(x, GROUND_Y - 24)
      }
      this.events.push({ type: 'click' })
      return true
    }
    if (target === 'wait1' || target === 'wait2' || target === 'wait3') {
      const k = target === 'wait1' ? 1 : target === 'wait2' ? 2 : 3
      if (this.expedition.toggleLock(k)) this.floats.spawn(t('float.locked'), Math.round(this.expedition.waitingX(k)), GROUND_Y - 80, '#fbbf24', true)
      this.events.push({ type: 'click' })
      return true
    }
    if (target === 'mine') {
      this.clickMine(x, y)
      return true
    }
    if (target === 'sky') {
      this.clickSky(x, y)
      return true
    }
    if (target === 'place') {
      this.orderPlace()
      this.events.push({ type: 'click' })
      return true
    }
    if (target === 'sign') {
      this.swapDestination()
      this.events.push({ type: 'click' })
      return true
    }
    if (target === 'drone') {
      this.handleWorld(this.worldEvents.collectDrone())
      this.events.push({ type: 'click' })
      return true
    }
    if (typeof target === 'object' && 'studied' in target) {
      this.studyLandmark(target)
      this.events.push({ type: 'click' })
      return true
    }
    if (typeof target === 'object' && 'used' in target) {
      this.handleTerrain(this.terrain.click(target))
      this.events.push({ type: 'click' })
      return true
    }
    if (typeof target === 'object' && 'kind' in target) {
      const c = target
      this.particles.puff(c.x, GROUND_Y - 4, ['#fde68a', '#a3e635'], 5, 4)
      this.handleExpedition(this.expedition.clickClue(c))
      return true
    }
    if (target === 'tour') {
      this.claimTour()
      this.events.push({ type: 'click' })
      return true
    }
    if (target === 'fugitive') {
      this.assistEmergency()
      this.events.push({ type: 'click' })
      return true
    }
    if (target === 'incident') {
      this.handlePark(this.park.clickIncident())
      this.shake.shake('light')
      this.events.push({ type: 'click' })
      return true
    }
    if (target === 'wish') {
      // Fuera de la vista, el clic lleva la cámara hasta quien lo pide.
      const w = this.wishAt
      if (w && this.wishSide !== 0) this.park.lookAt(w.species)
      else if (w) this.handlePark(this.park.attend(w))
      this.events.push({ type: 'click' })
      return true
    }
    if (target.wish !== 'none') this.handlePark(this.park.attend(target))
    else this.park.pokeWalker(target)
    this.events.push({ type: 'click' })
    return true
  }

  // ---------------------------------------------------------------- guardado

  toSaveData(now: number): SaveData {
    return {
      game: 'amber-frontier',
      version: SAVE.version,
      savedAt: now,
      lastSavedTimestamp: now,
      settings: { ...this.settings },
      mode: this.mode,
      funds: Math.floor(this.funds),
      totalFunds: Math.floor(this.totalFunds),
      pomodoros: this.pomodoro.completed,
      team: this.team.state,
      expedition: this.expedition.saved,
      park: this.park.state,
      incubator: this.incubator.state,
      album: this.album.state,
      streak: this.streak.state,
      achievements: this.achievements.list(),
      contracts: this.contracts.state,
      prestige: this.prestige,
      genome: this.genome.state,
      uniques: this.uniques.state,
      resources: this.resources,
      atlas: this.atlas.state,
      wardrobe: plainWardrobe(this.wardrobe),
      livery: this.livery,
      next: this.next.state,
      routine: this.routine.state,
      demo: DEMO_MODE,
      supplies: this.supplies,
      lab: this.lab.state,
      endgame: this.endgame,
      focusLog: this.focusLog.days,
      dayLog: this.dayLog.days,
      focusReport: this.bulletin.state,
      novelty: { ...this.seen },
      panels: this.panels.state,
      phenomena: this.phenomena.state,
      reserveLog: this.reserveLog.list,
      honour: this.honour,
      quiz: this.quiz.state,
      squad: this.squad,
      crew: this.crew,
      inspection: this.inspection.state,
      works: this.works,
      containment: this.emergency.state,
      fieldRisk: this.risk.state,
      mine: saveMine(this.mine),
      sky: saveSky(this.sky),
      session: { ...this.session, funds: Math.floor(this.session.funds) },
    }
  }

  /** Carga una partida ya validada. Con el juego cerrado solo pasa el tiempo para los huevos: lo demás sigue donde se dejó. */
  load(g: LoadedGame, now: number): void {
    this.releaseCommand('over')
    this.settings = g.settings
    this.funds = g.funds
    this.totalFunds = Math.max(g.totalFunds, g.funds)
    this.pomodoro.completed = g.pomodoros
    this.team.state = g.team
    this.expedition.state = g.expedition
    this.expedition.reload()
    this.emergency.cancel(this.park)
    this.emergency.state = g.containment
    this.risk.load(g.fieldRisk)
    this.spill.clear()
    this.rammed = 99
    this.emergencyParked = this.emergencySafari = false
    this.park.state = g.park
    this.park.incident = null
    this.park.markRosterDirty()
    this.incubator.state = g.incubator
    this.album.state = g.album
    this.streak.state = g.streak
    this.achievements.load(g.achievements)
    this.contracts.state = g.contracts
    this.prestige = g.prestige
    this.genome.state = g.genome
    this.uniques.state = g.uniques
    this.uniques.reload()
    this.resources = g.resources
    this.atlas.state = g.atlas
    this.wardrobe = g.wardrobe
    this.livery = g.livery
    this.next.state = g.next
    this.cosmetics = -1
    if (!paintUnlocked(g.livery.paint, g.endgame.archive)) this.livery.paint = 'classic'
    if (!styleUnlocked(g.livery.style, g.endgame.archive)) this.livery.style = 'timber'
    this.routine.state = g.routine
    this.supplies = g.supplies
    this.lab.state = g.lab
    this.cladeSecond(false)
    this.endgame = g.endgame
    // (F6·50 y L5·93) Una partida de la demo sigue tal cual en el juego completo, con el obsequio de Pionero (una sola vez).
    if (g.demo && !DEMO_MODE) this.routine.state.fromDemo = true
    if (this.routine.state.fromDemo && !DEMO_MODE && !isPioneer(this.endgame.archive)) this.endgame.archive.pioneer = PIONEER.given
    this.wearPacks()
    this.focusLog.days = g.focusLog
    this.dayLog.days = g.dayLog
    this.bulletin.state = g.focusReport
    this.bulletin.ready = null
    this.quietWas = g.settings.quietAuto === 'none' ? null : g.settings.quietAuto
    this.clockSecond = -1
    this.crew = g.crew
    this.inspection.state = g.inspection
    this.inspection.left = 0
    this.stationRest.fill(0)
    // (L4·71–77) Economía científica.
    this.works = g.works
    this.mine = g.mine
    this.mineVisit.load(g.mine)
    this.sky = g.sky
    this.skyVisit.load(g.sky)
    this.endgame.archive.grants = grantMask(g.works.grants)
    this.reto = g.works.reto.active === null ? null : decodeReto(g.works.reto.active)
    this.budgetSeen = -1
    this.offerKey = ''
    // (L4·66) La encuesta de esta semana.
    this.refreshSurvey(weekOfDay(effectiveDay(g.endgame, now)), true)
    this.refreshExhibit(weekOfDay(effectiveDay(g.endgame, now)), true)
    // (L4·30) Un viaje guardado solo sigue si la expedición está en su isla.
    if (g.endgame.traverse.active && currentLeg(g.endgame.traverse) !== g.expedition.biome) endTraverse(g.endgame.traverse)
    this.legDone = false
    this.sundayMult = 1
    this.eyeBreak.cancel()
    this.squad = g.squad ?? newSquadLife()
    callSquad(this.squad.names)
    if (g.squad === null) {
      this.squadSecond('', false)
      for (const id of SPECIALIST_IDS) readDiary(this.squad, id)
    }
    // (L4·89) Una partida de antes de los avisos empieza con todo visto.
    const now0 = this.noveltyNow()
    this.seen = g.novelty ?? { hatched: now0.hatched, skeletons: now0.skeletons, notes: now0.notes, research: now0.research, letters: now0.letters }
    this.refreshNovelty()
    this.chronicleComplete = this.atlas.complete
    // (L5·1) En una partida de antes, lo que ya cumple su hito está a la vista sin que nadie lo presente.
    this.phenomena.load(g.phenomena)
    this.visit.end()
    this.reserveLog.list = g.reserveLog ?? []
    if (g.reserveLog === null) this.logSecond('')
    this.honour = g.honour ?? newHonour()
    if (g.honour === null) this.honourSecond(false)
    this.quiz.state = g.quiz
    this.continentsSeen = -1
    this.showHonour()
    this.panels.state = g.panels ?? newPanelState()
    this.panels.check(this.panelFacts(), g.panels === null)
    this.weather.enabled = g.settings.weatherEnabled
    this.mode = g.mode
    this.ambient.setKind(ambientFor(this.mode, this.expedition.biome))
    this.weather.sanitize(this.weatherOptions())
    this.applyWeatherFx()
    // (L3·33/36) El cambio de día se resuelve aquí, con el modo L–V y los Escudos ya puestos.
    this.streakSecond(dateKey(new Date(now)))
    computeReputation(this.park, this.album.state, this.reputation, this.boons.reputation)
    // Migración v5: lo que ya estaba en el Parque sigue desbloqueado (bajas ≥ su umbral).
    for (const id of SPECIES_IDS) {
      const e = this.album.state.entries[id]
      if (this.park.enclosure(id)) e.defeats = Math.max(e.defeats, unlockDefeats(id, 0))
    }
    this.refreshSquad()
    this.expedition.squad.hp = this.expedition.squad.stats.maxHp
    this.syncMastery()
    // Los huevos se ponen al día; (L4·80) más de una hora sin nadie cierra la jornada y al abrir se ve su resumen.
    this.session = g.session
    this.incubator.takeGained()
    this.returnReport = null
    this.resting = false
    this.camp.reset()
    this.homecoming.left = 0
    this.endAbsence(comeBack(this.session, now))
  }
}

const NO_SPECIES: readonly SpeciesId[] = []

/** `ref` de una visita a la mina decidida por el equipo al pasar por delante. */
const MINE_AUTO = -2
/** Cómo se llama en pantalla lo que se tiene a mano bajo tierra. */
const MINE_USE: Readonly<Record<MineUse, CommandUse>> = { rock: 'pick', wall: 'torch', vault: 'vault', lake: 'fossil', root: 'seeds' }
/** Esquirlas al picar: tierra, piedra y roca dura; ámbar y hueso; serrín y chispas. */
const ROCK_CHIPS: readonly (readonly string[])[] = [['#b98a5a', '#8f6440', '#d8b082'], ['#a9a3ad', '#837b8b', '#cfc8d2'], ['#7f8aa6', '#5f6884', '#b4bed6']]
/** Lo que salta al trabajar en cada hallazgo del cielo, y el color con el que se anuncia. */
const SKY_DUST: Readonly<Record<SkyFind, readonly string[]>> = {
  nest: ['#e7d8b1', '#c2a878'], fossil: ['#e7e0cf', '#c9bfa6'], grove: ['#a3e635', '#f0abfc'], ruin: ['#d6d3d1', '#a8a29e'], spring: ['#bae6fd', '#f0f9ff'],
  geode: ['#c4b5fd', '#67e8f9'], beacon: ['#fdba74', '#fef3c7'], summit: ['#fde68a', '#fffbeb'], camp: ['#d8a86a', '#fde68a'],
}
export const SKY_COLOR: Readonly<Record<SkyFind, string>> = {
  nest: '#fde68a', fossil: '#e7e0cf', grove: '#bef264', ruin: '#d6d3d1', spring: '#7dd3fc', geode: '#c4b5fd', beacon: '#fdba74', summit: '#fbbf24', camp: '#fcd34d',
}
export const SKY_GOOD_COLOR: Readonly<Record<SkyGood, string>> = { fiber: '#bef264', orchid: '#f0abfc', stone: '#a5b4fc' }
/** (L5·12, 17) Bóveda y semillas fósiles; (L5·20) s que se insiste en llegar a un nivel. */
const VAULT_COLOR = '#c4b5fd'
const SEED_COLOR = '#a3e635'
/** (L5·54) Especies por las que puede preguntar la enciclopedia en esta edición. */
const QUIZ_POOL: readonly SpeciesId[] = SPECIES_IDS.filter(demoSpeciesAllowed)
const SEED_DUST: readonly string[] = ['#a3e635', '#d9a441', '#f7e7b0']
const LEVEL_PATIENCE = 240
/** (L5·16) Climas que sabe traer el Observatorio, y ms de margen con el reloj. */
export type CalledWeather = 'clear' | 'rain'
const CLOCK_SLACK = 5 * 60_000
const AMBER_CHIPS: readonly string[] = ['#f59e0b', '#fde68a', '#fffbeb']
const BONE_CHIPS: readonly string[] = ['#e7e0cf', '#c9bfa6', '#b98a5a']
/** (L5·87) Una especie nueva: pétalos de magnolia y alguna chispa dorada. Un esqueleto entero: gotas de ámbar. */
const PETALS: readonly string[] = ['#f9a8d4', '#fbe3ef', '#f472b6', '#fbcfe8']
const AMBER_DROPS: readonly string[] = ['#f59e0b', '#fbbf24', '#d97706', '#f8b13c']
const WOOD_DUST: readonly string[] = ['#d8a86a', '#a8713e']
const EMBERS: readonly string[] = ['#fde047', '#fb923c', '#fff7cc']
const CAVE_COLOR = { crystal: '#c4b5fd', fungi: '#86efac', spring: '#7dd3fc', ember: '#fdba74', lake: '#5eead4', amber: '#fbbf24' } as const

/** (L3·9) Clave del texto del bono de cada esqueleto. */
const SKELETON_BONUS_KEY: Readonly<Record<SkeletonId, string>> = SKELETON_BONUS

/** Fósiles por Huevo de Ámbar en el canje. */
export const FOSSILS_PER_EGG = 5

export type { ContractKind }
