import { DEFAULT_STRIP, DUCK_KEYS, POMO_KEYS, SHOT_KEYS, stripSizeFrom, type DuckKeyId, type PomoKeyId, type ShotKeyId, WINDOW_ANCHORS, type StripSize, type WindowAnchor } from '../../shared/ipc'
import { isLocale, type Locale } from '../i18n/types'
import { isFocusTag, type FocusTag } from './wellbeing/FocusLog'
import { DEFAULT_QUIET, parseQuietAuto, parseQuietSlots, type QuietAuto, type QuietSlots } from './wellbeing/QuietHours'
import { isPhotoFrame, parseStickers, type PhotoFrameId, type PhotoSticker } from './PhotoFrames'
import { isAudioFileName, MUSIC, type BreakBehavior, type MusicPiece, type MusicSource } from './audio/MusicSystem'
import { MUSIC_SCENES, type MusicScene } from './audio/Themes'
import { parseStudyPresets, STUDY_PRESETS, STUDY_WHEN, type StudyLevels, type StudyWhen } from './audio/StudyMix'
import { parseHudQuick, type HudAction } from './HudQuick'
import { packKey } from './packs/packKey'
import { isAttackPlan, type AttackPlan } from './Standoff'
import { POMODORO, PRESENCE, PRODUCTIVITY, type RestMinutes } from './config'

/** Escenario completo con parallax o solo la franja de suelo (cero obstrucción). */
export type SceneryMode = 'full' | 'ground'

/** Preferencias del usuario. Se guardan junto con la partida. */
export interface Settings {
  /** Volumen de efectos 0..1. */
  volume: number
  muted: boolean
  /** Interacción pasiva con teclado/ratón (energía y enfoque de la incubadora). Nunca qué tecla. */
  activityEnabled: boolean
  /** Minutos sin usar la computadora hasta que el equipo se va a descansar a la base (y todo se detiene). */
  restMinutes: RestMinutes
  openAtLogin: boolean
  /** null = nunca elegido: se usa el idioma del sistema. */
  locale: Locale | null
  sceneryMode: SceneryMode
  /** Opacidad del escenario 0.35..1. */
  sceneryOpacity: number
  /** Con el cursor encima (sin nada clicable y con el panel cerrado): nada, toda la franja al 30 % o (L5·78) solo un claro alrededor. */
  hoverDim: HoverDim
  /** (L5·71) Reloj discreto dentro de la escena, con la cuenta atrás del Pomodoro. */
  sceneClock: boolean
  /** (L5·75) Noche de oficina: de 21:00 a 06:00 baja el brillo y casi todos los destellos. */
  softNight: boolean
  /** (21) Modo oficina: vocalizaciones de dinosaurios suaves y espaciadas. */
  officeMode: boolean
  /** Vista del parque: safari en islas con el Rover o recintos clásicos. */
  parkView: 'safari' | 'classic'
  weatherEnabled: boolean
  /** (F5·43) Burbujas de diálogo del equipo. */
  banter: boolean
  ambientOn: boolean
  ambientVolume: number
  musicVolume: number
  musicMuted: boolean
  musicSource: MusicSource
  musicSync: boolean
  /** La música sigue la acción. */
  musicDynamic: boolean
  musicBreak: BreakBehavior
  musicShuffle: boolean
  musicTracks: string[]
  /** (L4·81) Gramola: la pieza elegida a mano, o `auto` = la de cada lugar. */
  musicPiece: MusicPiece
  /** (L5·85) Piezas favoritas de la gramola, en el orden de la lista. */
  musicFavs: readonly MusicScene[]
  /** (L5·81) Solo Naturaleza: sin instrumentos; el lugar y sus animales a lo lejos. */
  natureOnly: boolean
  /** (L5·89) Rótulo «Sonando ahora» al cambiar de pieza. */
  musicLabel: boolean
  /** (L5·88) Con qué suena la Tableta. */
  uiSound: UiSound
  /** (L4·81, L5·9) Mesa de ambiente: cinco capas (0..1) aparte de lo que suene en el lugar. */
  mixRain: number
  mixFire: number
  mixSea: number
  mixCave: number
  mixBreeze: number
  /** (L5·9) Cuándo suena la mesa y sus dos mezclas guardadas. */
  mixWhen: StudyWhen
  mixPresets: readonly [StudyLevels, StudyLevels]
  /** (L5·9) Todo el sonido al 20 %, sin silenciarlo, y su atajo global. */
  ducked: boolean
  duckKey: DuckKeyId
  /** (L4·82) Bajo y percusión suaves en el Hito Apex. */
  musicApex: boolean
  /** Debug: dibuja hitboxes y línea de suelo. */
  debugHitboxes: boolean
  /** (F6·45) Diorama (todo el paisaje) o Foco (solo suelo y personajes, HUD mínimo). */
  viewMode: ViewMode
  /** (F6·46, L5·76) Tamaño de la franja en pantalla: 48 (cinta mínima), 96, 140, 175 o 210 px. */
  strip: StripSize
  /** (L5·76) Tamaño al que se vuelve desde la cinta mínima (nunca ella misma). */
  stripBack: StripSize
  /** (F6·46) Anclaje horizontal de la ventana en el monitor. */
  anchor: Anchor
  /** (F6·46) Ocultar la ventana cuando otra app está a pantalla completa (Windows). */
  autoHideFullscreen: boolean
  /** (F6·50) Escala de la UI: 1, 1.25 o 1.5. */
  uiScale: UiScale
  /** (F6·50) Símbolos de rareza para daltonismo. */
  colorblind: boolean
  /** (F6·48) Pomodoro 15/3, 25/5, 50/10 o a medida. */
  pomoPreset: PomoPreset
  /** (L4·86) Minutos de foco y de descanso del perfil a medida, y campana del final. */
  pomoFocus: number
  pomoBreak: number
  pomoBell: PomoBell
  /** (L5·72) Focos seguidos de una serie (1 = uno suelto). */
  pomoChain: PomoChain
  /** (L5·77) Atajos globales del Pomodoro y de la postal. */
  pomoKey: PomoKeyId
  shotKey: ShotKeyId
  /** (L5·74) Franjas horarias tranquilas y el modo que hayan puesto ellas. */
  quiet: QuietSlots
  quietAuto: QuietAuto
  /** (L4·87) Aviso de agua o de estiramiento durante el descanso. */
  breakTip: BreakTip
  /** (L4·84) Los dos accesos rápidos de la barra. */
  hudQuick: readonly [HudAction, HudAction]
  /** (F6·48) Ir al Parque en los descansos del Pomodoro y volver al terminar. */
  autoParkBreak: boolean
  /** Ir solo al Parque cuando hay una emergencia de contención (y volver al acabar). */
  autoFocusEmergency: boolean
  /** (F6·49) Sacudidas de cámara (pisadas, impactos). */
  screenShake: boolean
  /** (L2·7) Estaciones sutiles en el parque según el mes real. */
  seasonalPark: boolean
  /** Paseo automático: la cámara recorre el Parque despacio hacia la derecha. */
  parkTour: boolean
  /** (L2·40) Diorama Pacífico: sin incidentes ni avisos en pantalla (reuniones, estudio). */
  peaceful: boolean
  /** (L2·42) Borde del monitor donde se ancla la franja. */
  edge: Edge
  /** (L3·33) Modo Días Laborales: el fin de semana no rompe la racha. */
  weekdays: boolean
  /** (L3·34) Pausa visual 20-20-20 al terminar un Pomodoro. */
  eyeBreak: boolean
  /** (L3·35) Última etiqueta de enfoque elegida. */
  focusTag: FocusTag
  /** (L3·37) Modo Reunión: silencio total, diorama pacífico, sin avisos y franja al 40 %. */
  meeting: boolean
  meetingKey: MeetingKey
  /** (L3·39) 15 FPS y sin partículas ambientales con batería. */
  batterySaver: boolean
  /** (L3·40) Notificación nativa al terminar un Pomodoro con la ventana oculta. */
  pomoNotify: boolean
  /** (L3·43) Tema visual de la Tableta y el HUD. */
  theme: UiTheme
  /** (L5·10) Tema de un paquete puesto encima (`paquete/pieza`), o ''. */
  packTheme: string
  /** (L3·42) Último marco elegido en el Modo Fotografía. */
  photoFrame: PhotoFrameId
  /** (L4·47) Pegatinas de la fotografía. */
  photoStickers: readonly PhotoSticker[]
  /** (L5·1) Enseñar todos los módulos de la Tableta, también los que aún no se han alcanzado. */
  allPanels: boolean
  /** (L5·3) Enseñar el barco en el mar al cambiar de isla. */
  seaVoyage: boolean
  /** Qué hace el equipo si un animal carga y nadie elige: lo que vea más prudente, irse o plantarle cara. */
  onAttack: AttackPlan
  /** (L5·95) Modo Streamer / Co-Working: nada personal a la vista, sin avisos del sistema y con captura limpia. */
  streamer: boolean
  /** (L5·96) Reducir movimiento: null = lo que diga el sistema. */
  reduceMotion: boolean | null
  /** Cámara quieta: el equipo cruza la pantalla y el paisaje no se desliza; null = lo mismo que `reduceMotion`. */
  stillCamera: boolean | null
  /** (L5·96) Tableta con una letra de palo seco, más fácil de leer. */
  cleanFont: boolean
}

/** (L3·43) Temas: solo cambian variables CSS (`src/ui/ui.css`). */
export type UiTheme = 'slate' | 'parchment' | 'sub' | 'contrast' | 'botanic' | 'arctic'
export const UI_THEMES: readonly UiTheme[] = ['slate', 'parchment', 'sub', 'contrast', 'botanic', 'arctic']

/** (L4·86) Tonos de finalización. */
export type PomoBell = 'field' | 'harp' | 'sonar'
export const POMO_BELLS: readonly PomoBell[] = ['field', 'harp', 'sonar']
/** (L5·88) Sonido de la Tableta: el de siempre, láminas de madera, o ninguno. */
export type UiSound = 'classic' | 'wood' | 'silent'
export const UI_SOUNDS: readonly UiSound[] = ['classic', 'wood', 'silent']
/** (L5·72) Focos por serie. */
export type PomoChain = 1 | 2 | 3 | 4
export const POMO_CHAINS: readonly PomoChain[] = [1, 2, 3, 4]
/** (L5·78) Qué pasa con la franja bajo el cursor. */
export type HoverDim = 'off' | 'strip' | 'spot'
export const HOVER_DIMS: readonly HoverDim[] = ['off', 'strip', 'spot']
/** (L4·87) Qué se recuerda en los descansos. */
export type BreakTip = 'off' | 'water' | 'stretch' | 'both'
export const BREAK_TIPS: readonly BreakTip[] = ['off', 'water', 'stretch', 'both']

/** (L3·37) Atajos disponibles para el Modo Reunión (lista cerrada: nunca se captura una tecla). */
export type MeetingKey = 'none' | 'ctrl_shift_f8' | 'ctrl_alt_m' | 'ctrl_shift_j'
/** (L5·9) Niveles de la mesa de ambiente, en el orden de STUDY_LAYERS, y al revés. */
export function studyLevels(s: Settings): StudyLevels {
  return [s.mixRain, s.mixFire, s.mixSea, s.mixCave, s.mixBreeze]
}
export function studyPatch(l: StudyLevels): Pick<Settings, 'mixRain' | 'mixFire' | 'mixSea' | 'mixCave' | 'mixBreeze'> {
  return { mixRain: l[0], mixFire: l[1], mixSea: l[2], mixCave: l[3], mixBreeze: l[4] }
}

export const MEETING_KEYS: readonly MeetingKey[] = ['ctrl_shift_f8', 'ctrl_alt_m', 'ctrl_shift_j', 'none']

/** (L3·37) Silencio y calma efectivos: el Modo Reunión se superpone sin tocar las preferencias. */
export function isQuiet(s: Settings): boolean {
  return s.muted || s.meeting
}
export function isCalm(s: Settings): boolean {
  return s.peaceful || s.meeting
}

/** (L3·38) Perfiles rápidos de ventana: ajustan en bloque altura, opacidad, vista y volumen. */
export type WindowProfile = 'work' | 'study' | 'show'
type ProfileKeys = 'strip' | 'sceneryOpacity' | 'viewMode' | 'peaceful' | 'volume' | 'ambientVolume' | 'musicVolume' | 'meeting'
export const WINDOW_PROFILES: Readonly<Record<WindowProfile, Pick<Settings, ProfileKeys>>> = {
  work: { strip: 'compact', sceneryOpacity: 0.6, viewMode: 'diorama', peaceful: true, volume: 0.15, ambientVolume: 0.15, musicVolume: 0.15, meeting: false },
  study: { strip: 'compact', sceneryOpacity: 0.5, viewMode: 'focus', peaceful: true, volume: 0.1, ambientVolume: 0.3, musicVolume: 0.25, meeting: false },
  show: { strip: 'huge', sceneryOpacity: 1, viewMode: 'diorama', peaceful: false, volume: 0.5, ambientVolume: 0.35, musicVolume: 0.4, meeting: false },
}
export const PROFILE_IDS: readonly WindowProfile[] = ['work', 'study', 'show']

/** Perfil que coincide exactamente con los ajustes actuales (null = personalizado). */
export function profileOf(s: Settings): WindowProfile | null {
  for (const id of PROFILE_IDS) {
    const p = WINDOW_PROFILES[id]
    if ((Object.keys(p) as ProfileKeys[]).every((k) => p[k] === s[k])) return id
  }
  return null
}

export type ViewMode = 'diorama' | 'focus'
export type Anchor = WindowAnchor
export const ANCHORS: readonly Anchor[] = WINDOW_ANCHORS
export type UiScale = 1 | 1.25 | 1.5
export const UI_SCALES: readonly UiScale[] = [1, 1.25, 1.5]
export type PomoPreset = 'micro' | 'short' | 'long' | 'custom'
export const POMO_PRESETS: readonly PomoPreset[] = ['micro', 'short', 'long', 'custom']

/** (L4·86) [foco, descanso] en segundos del Pomodoro elegido. */
export function pomodoroPlan(s: Pick<Settings, 'pomoPreset' | 'pomoFocus' | 'pomoBreak'>): readonly [number, number] {
  return s.pomoPreset === 'custom' ? [s.pomoFocus * 60, s.pomoBreak * 60] : PRODUCTIVITY.presets[s.pomoPreset]
}
export type Edge = 'bottom' | 'top'

export const DEFAULT_SETTINGS: Settings = {
  volume: 0.5,
  muted: false,
  activityEnabled: true,
  restMinutes: PRESENCE.minutes,
  openAtLogin: false,
  locale: null,
  sceneryMode: 'full',
  sceneryOpacity: 1,
  hoverDim: 'off',
  sceneClock: false,
  softNight: false,
  officeMode: false,
  parkView: 'classic',
  weatherEnabled: true,
  banter: true,
  ambientOn: true,
  ambientVolume: 0.35,
  musicVolume: MUSIC.defaultVolume,
  musicMuted: false,
  musicSource: 'generative',
  musicSync: true,
  musicDynamic: true,
  musicBreak: 'duck',
  musicShuffle: false,
  musicTracks: [],
  musicPiece: 'auto',
  musicFavs: [],
  natureOnly: false,
  musicLabel: true,
  uiSound: 'classic',
  mixRain: 0,
  mixFire: 0,
  mixSea: 0,
  mixCave: 0,
  mixBreeze: 0,
  mixWhen: 'focus',
  mixPresets: STUDY_PRESETS,
  ducked: false,
  duckKey: 'ctrl_shift_f9',
  musicApex: true,
  debugHitboxes: false,
  viewMode: 'diorama',
  strip: DEFAULT_STRIP,
  stripBack: DEFAULT_STRIP,
  anchor: 'full',
  autoHideFullscreen: true,
  uiScale: 1,
  colorblind: false,
  pomoPreset: 'short',
  pomoFocus: PRODUCTIVITY.custom.focus,
  pomoBreak: PRODUCTIVITY.custom.rest,
  pomoBell: 'field',
  pomoChain: 1,
  pomoKey: 'none',
  shotKey: 'none',
  quiet: DEFAULT_QUIET,
  quietAuto: 'none',
  breakTip: 'off',
  hudQuick: ['mode', 'pomodoro'],
  autoParkBreak: true,
  autoFocusEmergency: false,
  screenShake: true,
  seasonalPark: true,
  parkTour: true,
  peaceful: false,
  edge: 'bottom',
  weekdays: false,
  eyeBreak: true,
  focusTag: 'work',
  meeting: false,
  meetingKey: 'ctrl_shift_f8',
  batterySaver: true,
  pomoNotify: false,
  theme: 'slate',
  packTheme: '',
  photoFrame: 'amber',
  photoStickers: ['stamp'],
  allPanels: false,
  seaVoyage: true,
  onAttack: 'auto',
  streamer: false,
  reduceMotion: null,
  stillCamera: null,
  cleanFont: false,
}

export function clampOpacity(v: number): number {
  return Math.min(1, Math.max(0.35, v))
}

function num(v: unknown, fallback: number, min: number, max: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback
}
/** Una de la lista, o la de partida. */
function oneOf<T extends string>(v: unknown, list: readonly T[], fallback: T): T {
  return list.find((x) => x === v) ?? fallback
}
function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback
}

/** (L5·85) Solo piezas que existen, una vez cada una y en el orden de la lista. */
export function parseFavs(raw: unknown): MusicScene[] {
  return Array.isArray(raw) ? MUSIC_SCENES.filter((m) => raw.includes(m)) : []
}

/** Ajustes saneados desde un guardado (nunca lanza; lo desconocido usa el valor por defecto). */
export function parseSettings(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS
  const r = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const tracks = Array.isArray(r['musicTracks'])
    ? r['musicTracks'].filter((p): p is string => typeof p === 'string' && isAudioFileName(p)).slice(0, MUSIC.maxCustomTracks)
    : []
  return {
    volume: num(r['volume'], d.volume, 0, 1),
    muted: bool(r['muted'], d.muted),
    activityEnabled: bool(r['activityEnabled'], d.activityEnabled),
    restMinutes: PRESENCE.options.find((m) => m === r['restMinutes']) ?? d.restMinutes,
    openAtLogin: bool(r['openAtLogin'], d.openAtLogin),
    locale: isLocale(r['locale']) ? r['locale'] : null,
    sceneryMode: r['sceneryMode'] === 'ground' ? 'ground' : 'full',
    sceneryOpacity: clampOpacity(num(r['sceneryOpacity'], d.sceneryOpacity, 0, 1)),
    // Antes era un sí o no: quien atenuaba la franja entera lo conserva.
    hoverDim: oneOf(r['hoverDim'], HOVER_DIMS, r['dimOnHover'] === true ? 'strip' : d.hoverDim),
    sceneClock: bool(r['sceneClock'], d.sceneClock),
    softNight: bool(r['softNight'], d.softNight),
    officeMode: bool(r['officeMode'], d.officeMode),
    parkView: r['parkView'] === 'safari' ? 'safari' : 'classic',
    weatherEnabled: bool(r['weatherEnabled'], d.weatherEnabled),
    banter: bool(r['banter'], d.banter),
    ambientOn: bool(r['ambientOn'], d.ambientOn),
    ambientVolume: num(r['ambientVolume'], d.ambientVolume, 0, 1),
    musicVolume: num(r['musicVolume'], d.musicVolume, 0, 1),
    musicMuted: bool(r['musicMuted'], d.musicMuted),
    musicSource: r['musicSource'] === 'local' ? 'local' : 'generative',
    musicSync: bool(r['musicSync'], d.musicSync),
    musicDynamic: bool(r['musicDynamic'], d.musicDynamic),
    musicBreak: r['musicBreak'] === 'pause' ? 'pause' : 'duck',
    musicShuffle: bool(r['musicShuffle'], d.musicShuffle),
    musicTracks: tracks,
    musicPiece: oneOf<MusicPiece>(r['musicPiece'], ['auto', 'favorites', ...MUSIC_SCENES], d.musicPiece),
    musicFavs: parseFavs(r['musicFavs']),
    natureOnly: bool(r['natureOnly'], d.natureOnly),
    musicLabel: bool(r['musicLabel'], d.musicLabel),
    uiSound: oneOf(r['uiSound'], UI_SOUNDS, d.uiSound),
    mixRain: num(r['mixRain'], d.mixRain, 0, 1),
    // Quien tenía encendidos los chasquidos de fogata los conserva en la mezcla nueva.
    mixFire: num(r['mixFire'], r['musicCrackle'] === true ? 0.4 : d.mixFire, 0, 1),
    mixSea: num(r['mixSea'], d.mixSea, 0, 1),
    mixCave: num(r['mixCave'], d.mixCave, 0, 1),
    mixBreeze: num(r['mixBreeze'], d.mixBreeze, 0, 1),
    // Quien ya usaba la mezcla de la gramola la oía siempre: que no se le calle.
    mixWhen: oneOf(r['mixWhen'], STUDY_WHEN, [r['mixRain'], r['mixFire'], r['mixSea']].some((v) => typeof v === 'number' && v > 0) || r['musicCrackle'] === true ? 'always' : d.mixWhen),
    mixPresets: parseStudyPresets(r['mixPresets']),
    ducked: bool(r['ducked'], d.ducked),
    duckKey: oneOf(r['duckKey'], DUCK_KEYS, d.duckKey),
    musicApex: bool(r['musicApex'], d.musicApex),
    debugHitboxes: bool(r['debugHitboxes'], d.debugHitboxes),
    viewMode: r['viewMode'] === 'focus' ? 'focus' : 'diorama',
    strip: stripSizeFrom(r['strip'], r['compact']),
    stripBack: r['stripBack'] === 'mini' ? d.stripBack : stripSizeFrom(r['stripBack'], false),
    anchor: (ANCHORS as readonly unknown[]).includes(r['anchor']) ? (r['anchor'] as Anchor) : d.anchor,
    autoHideFullscreen: bool(r['autoHideFullscreen'], d.autoHideFullscreen),
    uiScale: (UI_SCALES as readonly unknown[]).includes(r['uiScale']) ? (r['uiScale'] as UiScale) : d.uiScale,
    colorblind: bool(r['colorblind'], d.colorblind),
    pomoPreset: oneOf(r['pomoPreset'], POMO_PRESETS, d.pomoPreset),
    pomoFocus: Math.round(num(r['pomoFocus'], d.pomoFocus, PRODUCTIVITY.custom.focusMin, PRODUCTIVITY.custom.focusMax)),
    pomoBreak: Math.round(num(r['pomoBreak'], d.pomoBreak, PRODUCTIVITY.custom.restMin, PRODUCTIVITY.custom.restMax)),
    pomoBell: oneOf(r['pomoBell'], POMO_BELLS, d.pomoBell),
    pomoChain: POMO_CHAINS.find((n) => n === r['pomoChain'] && n <= POMODORO.chain.max) ?? d.pomoChain,
    pomoKey: oneOf(r['pomoKey'], POMO_KEYS, d.pomoKey),
    shotKey: oneOf(r['shotKey'], SHOT_KEYS, d.shotKey),
    quiet: parseQuietSlots(r['quiet']),
    quietAuto: parseQuietAuto(r['quietAuto']),
    breakTip: oneOf(r['breakTip'], BREAK_TIPS, d.breakTip),
    hudQuick: parseHudQuick(r['hudQuick'], d.hudQuick),
    autoParkBreak: bool(r['autoParkBreak'], d.autoParkBreak),
    autoFocusEmergency: bool(r['autoFocusEmergency'], d.autoFocusEmergency),
    screenShake: bool(r['screenShake'], d.screenShake),
    seasonalPark: bool(r['seasonalPark'], d.seasonalPark),
    parkTour: bool(r['parkTour'], d.parkTour),
    peaceful: bool(r['peaceful'], d.peaceful),
    edge: r['edge'] === 'top' ? 'top' : 'bottom',
    weekdays: bool(r['weekdays'], d.weekdays),
    eyeBreak: bool(r['eyeBreak'], d.eyeBreak),
    focusTag: isFocusTag(r['focusTag']) ? r['focusTag'] : d.focusTag,
    meeting: bool(r['meeting'], d.meeting),
    meetingKey: (MEETING_KEYS as readonly unknown[]).includes(r['meetingKey']) ? (r['meetingKey'] as MeetingKey) : d.meetingKey,
    batterySaver: bool(r['batterySaver'], d.batterySaver),
    pomoNotify: bool(r['pomoNotify'], d.pomoNotify),
    theme: (UI_THEMES as readonly unknown[]).includes(r['theme']) ? (r['theme'] as UiTheme) : d.theme,
    packTheme: packKey(r['packTheme']),
    photoFrame: isPhotoFrame(r['photoFrame']) ? r['photoFrame'] : d.photoFrame,
    photoStickers: parseStickers(r['photoStickers'], d.photoStickers),
    allPanels: bool(r['allPanels'], d.allPanels),
    seaVoyage: bool(r['seaVoyage'], d.seaVoyage),
    onAttack: isAttackPlan(r['onAttack']) ? r['onAttack'] : d.onAttack,
    streamer: bool(r['streamer'], d.streamer),
    reduceMotion: typeof r['reduceMotion'] === 'boolean' ? r['reduceMotion'] : null,
    stillCamera: typeof r['stillCamera'] === 'boolean' ? r['stillCamera'] : null,
    cleanFont: bool(r['cleanFont'], d.cleanFont),
  }
}
