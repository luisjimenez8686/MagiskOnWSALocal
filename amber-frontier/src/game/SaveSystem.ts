import { parseCrew, type CrewState } from './crew/FieldCrew'
import { parseContainment, type ContainmentState } from './ContainmentEmergencySystem'
import { parseFieldRisk, type FieldRiskState } from './FieldRisk'
import { parseGenome, type GenomeState } from './sanctuary/Genome'
import { parseAlbum, type AlbumState } from './AlbumSystem'
import { parseQuiz, type QuizState } from './DailyQuizSystem'
import { parseUniqueState, type UniqueState } from './progression/UniqueSystem'
import { parseResources, type ResourceState } from './sanctuary/Resources'
import { INCUBATOR, SAVE } from './config'
import { parseAtlas, type AtlasState } from './world/AtlasSystem'
import { type LiveryState, parseLivery } from './progression/Livery'
import { parseNext, type NextState } from './progression/NextSteps'
import { parseWardrobe, type WardrobeState } from './progression/Wardrobe'
import { parseWorkday, type Workday } from './progression/Workday'
import { parseMine, type MineSave, type MineState } from './world/Mine'
import { parseSky, type SkySave, type SkyState } from './world/Sky'
import { parseExpedition, posInt, type ExpeditionState } from './ExpeditionSystem'
import { parseIncubator, type IncubatorState } from './IncubatorSystem'
import { parseInspection, type InspectionState } from './park/Inspection'
import { parsePark, type ParkState } from './ParkSystem'
import { parseStreak, type StreakState } from './progression/StreakSystem'
import { DEFAULT_SETTINGS, parseSettings, type Settings } from './Settings'
import { parseSquadLife, type SquadLife } from './crew/SquadLife'
import { parseTeam, type TeamState } from './SpecialistSystem'
import { parseContracts, type ContractState } from './sanctuary/ContractSystem'
import { parsePrestige, type PrestigeState } from './sanctuary/Prestige'
import { parseRoutine, type RoutineState } from './progression/Routine'
import { parseSupplies, type SuppliesState } from './combat/FieldSupplies'
import { parseLab, type LabState } from './sanctuary/Lab'
import { parseFocusLog, type FocusDay } from './wellbeing/FocusLog'
import { parseDayLog, type DayTally } from './wellbeing/DayLog'
import { parseFocusReport, type FocusReportState } from './FocusReportSystem'
import { parseNovelty, type NoveltySeen } from './progression/Novelty'
import { parsePanels, type PanelState } from './ProgressionGates'
import { parseHonour, type HonourState } from './park/Pedestals'
import { parseReserveLog, type LogEntry } from './ReserveLogSystem'
import { parseEndgame, type EndgameState } from './endgame/Endgame'
import { parseWorks, type WorksState } from './sanctuary/Works'

/**
 * Guardado de Amber Frontier (partida limpia: nada se hereda de Taskbar Hero).
 * v1 → v2 (Fase 1 de las 50 mejoras): contratos, prestigio, y campos nuevos en expedición y parque.
 * Las partidas v1 se cargan tal cual: cada campo que falta toma su valor inicial.
 * La lógica solo produce y consume `SaveData`; escribir en disco (archivo atómico + bak.1/bak.2 +
 * Steam Cloud) o en localStorage es cosa de `src/platform/SaveStore.ts` y `electron/saveStorage.ts`.
 * Cada sección se valida por separado: un campo roto vuelve a su valor inicial sin perder el resto.
 */
export type SavedMode = 'expedition' | 'park'

export interface SaveData {
  game: 'amber-frontier'
  version: number
  savedAt: number
  lastSavedTimestamp: number
  settings: Settings
  mode: SavedMode
  funds: number
  totalFunds: number
  pomodoros: number
  team: TeamState
  expedition: ExpeditionState
  park: ParkState
  incubator: IncubatorState
  album: AlbumState
  streak: StreakState
  achievements: string[]
  /** v2 */
  contracts: ContractState
  prestige: PrestigeState
  /** v3: genoma por especie. */
  genome: GenomeState
  /** v6: hallazgos únicos. */
  uniques: UniqueState
  /** v6: raciones, madera y piedra. */
  resources: ResourceState
  /** v7: atlas del archipiélago (Fase 4). */
  atlas: AtlasState
  /** v7: guardarropa cosmético (Fase 5; sobrevive a la Nueva Reserva). */
  wardrobe: WardrobeState
  /** (L4·46 y 48) Pintura de los vehículos y emblema de la Reserva (opcional). */
  livery: LiveryState
  /** (Extra·5) Próximos pasos (opcional: sin la sección se eligen solos). */
  next: NextState
  /** v8: tutorial, tareas diarias y flujo (Fase 6). */
  routine: RoutineState
  /** v8: guardado por la versión demo (se transfiere tal cual a la completa). */
  demo: boolean
  /** (L3·5) Insumos de Campo (opcional: sin la sección empiezan a 0). */
  supplies: SuppliesState
  /** (L3·9–16) Laboratorio Vivo (opcional: sin la sección empieza vacío). */
  lab: LabState
  /** (L3·25–32) Endgame del archipiélago (opcional: sin la sección empieza vacío). */
  endgame: EndgameState
  /** (L3·35) Diario de enfoque (opcional en guardados anteriores). */
  focusLog: FocusDay[]
  /** (L4·85) Pomodoros y rescates de cada día (opcional). */
  dayLog: DayTally[]
  /** (L5·73) Último boletín semanal cerrado (opcional). */
  focusReport: FocusReportState
  /** (L4·89) Lo ya visto en la Tableta (opcional: sin la sección, nada de lo que había cuenta como nuevo). */
  novelty: NoveltySeen | null
  /** (L5·1) Módulos de la Tableta destapados (opcional: sin la sección, los que ya cumplan su hito). */
  panels: PanelState | null
  /** (L5·7) Bitácora de la Reserva (opcional: sin la sección, lo ya logrado entra sin fecha). */
  reserveLog: LogEntry[] | null
  /** (L5·10) Piezas ganadas y pedestales de la plaza (opcional: sin la sección, lo ya cumplido cuenta sin avisar). */
  honour: HonourState | null
  /** (L5·54) Pregunta del día y aciertos (opcional; sobrevive a la Nueva Reserva). */
  quiz: QuizState
  /** (L5·61–70) Nombres, diarios, insignias y cartas del equipo (opcional; sobrevive a la Nueva Reserva). */
  squad: SquadLife | null
  /** (L5·5) Fenómenos: lo que falta para el siguiente y cuántos se han visto (lo sanea `PhenomenaSystem.load`). */
  phenomena: unknown
  /** (L4·14–19) Reliquias, mascota, módulo del dron, vehículo e insumos automáticos (opcional). */
  crew: CrewState
  /** (L4·65) Visitas de Inspectores (opcional; sobrevive a la Nueva Reserva). */
  inspection: InspectionState
  /** (L4·71–77) Economía científica: I+D, trueque, reciclaje, subvenciones, incursiones y retos (opcional; sobrevive a la Nueva Reserva). */
  works: WorksState
  /** v9: emergencias de contención: esperas e historial (opcional: sin la sección empieza de cero). */
  containment: ContainmentState
  /** Heridos y lo recogido en la salida en curso (opcional: sin la sección, todos bien y nada que perder). */
  fieldRisk: FieldRiskState
  /** La mina de cada isla: lo excavado, los minerales y las mejoras. */
  mine: MineSave
  /** Los pilares del cielo de cada isla: puentes, hallazgos, materiales y mejoras (opcional). */
  sky: SkySave
  /** (L4·80) Lo conseguido en la jornada en curso y el último instante con alguien delante (opcional). */
  session: Workday
}

export type LoadedGame = Omit<SaveData, 'game' | 'version' | 'savedAt' | 'mine' | 'sky'> & { mine: MineState; sky: SkyState }

/** Texto JSON → partida válida, o null si no es una partida de Amber Frontier. Nunca lanza. */
export function parseSaveText(text: string | null): LoadedGame | null {
  if (!text) return null
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  if (o['game'] !== 'amber-frontier' || typeof o['version'] !== 'number' || o['version'] < 1 || o['version'] > SAVE.version) return null
  const ts = o['lastSavedTimestamp']
  const saved = typeof ts === 'number' && Number.isFinite(ts) && ts > 0 ? ts : Date.now()
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)
  const ach = Array.isArray(o['achievements']) ? o['achievements'].filter((x): x is string => typeof x === 'string') : []
  return {
    settings: o['settings'] === undefined ? { ...DEFAULT_SETTINGS } : parseSettings(o['settings']),
    lastSavedTimestamp: saved,
    mode: o['mode'] === 'park' ? 'park' : 'expedition',
    funds: num(o['funds']),
    totalFunds: num(o['totalFunds']),
    pomodoros: posInt(o['pomodoros'], 0, 0, 1e9),
    team: parseTeam(o['team']),
    expedition: parseExpedition(o['expedition']),
    park: parsePark(o['park']),
    // Sin «session», el guardado es de antes de alargar la incubación.
    incubator: parseIncubator(o['incubator'], o['session'] === undefined ? INCUBATOR.legacyScale : 1),
    album: parseAlbum(o['album']),
    streak: parseStreak(o['streak']),
    achievements: ach,
    contracts: parseContracts(o['contracts']),
    prestige: parsePrestige(o['prestige']),
    genome: parseGenome(o['genome']),
    uniques: parseUniqueState(o['uniques']),
    resources: parseResources(o['resources']),
    atlas: parseAtlas(o['atlas']),
    wardrobe: parseWardrobe(o['wardrobe']),
    livery: parseLivery(o['livery']),
    next: parseNext(o['next']),
    // Sin `routine` y con versión < 8 es una partida anterior al tutorial: no se repite.
    routine: parseRoutine(o['routine'], o['routine'] === undefined && o['version'] < 8),
    demo: o['demo'] === true,
    supplies: parseSupplies(o['supplies']),
    lab: parseLab(o['lab']),
    endgame: parseEndgame(o['endgame']),
    focusLog: parseFocusLog(o['focusLog']),
    dayLog: parseDayLog(o['dayLog']),
    focusReport: parseFocusReport(o['focusReport']),
    novelty: parseNovelty(o['novelty']),
    panels: parsePanels(o['panels']),
    phenomena: o['phenomena'] ?? null,
    reserveLog: parseReserveLog(o['reserveLog']),
    honour: parseHonour(o['honour']),
    quiz: parseQuiz(o['quiz']),
    squad: parseSquadLife(o['squad']),
    crew: parseCrew(o['crew']),
    inspection: parseInspection(o['inspection']),
    works: parseWorks(o['works']),
    containment: parseContainment(o['containment']),
    fieldRisk: parseFieldRisk(o['fieldRisk']),
    mine: parseMine(o['mine']),
    sky: parseSky(o['sky']),
    session: parseWorkday(o['session'], saved),
  }
}

/** Partida nueva (para importar o reiniciar). */
export function emptyGame(now: number): LoadedGame {
  const g = parseSaveText(JSON.stringify({ game: 'amber-frontier', version: SAVE.version, lastSavedTimestamp: now }))
  if (!g) throw new Error('emptyGame')
  return g
}

