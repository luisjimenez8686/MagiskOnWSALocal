import { isLocale, type Locale } from '../i18n/types'
import { isAudioFileName, MUSIC, type BreakBehavior, type MusicSource } from './audio/MusicSystem'

/** Escenario completo con parallax o solo la franja de suelo (cero obstrucción). */
export type SceneryMode = 'full' | 'ground'

/** Preferencias del usuario. Se guardan junto con la partida. */
export interface Settings {
  /** Volumen de efectos 0..1. */
  volume: number
  muted: boolean
  /** Interacción pasiva con teclado/ratón (energía y enfoque de la incubadora). Nunca qué tecla. */
  activityEnabled: boolean
  openAtLogin: boolean
  /** null = nunca elegido: se usa el idioma del sistema. */
  locale: Locale | null
  sceneryMode: SceneryMode
  /** Opacidad del escenario 0.35..1. */
  sceneryOpacity: number
  /** Atenuar la franja al 30 % con el cursor encima (sin nada clicable y con el panel cerrado). */
  dimOnHover: boolean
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
  musicCrackle: boolean
  musicBreak: BreakBehavior
  musicShuffle: boolean
  musicTracks: string[]
  /** Debug: dibuja hitboxes y línea de suelo. */
  debugHitboxes: boolean
  /** (F6·45) Diorama (todo el paisaje) o Foco (solo suelo y personajes, HUD mínimo). */
  viewMode: ViewMode
  /** (F6·46) Franja compacta de 96 px. */
  compact: boolean
  /** (F6·46) Anclaje horizontal de la ventana en el monitor. */
  anchor: Anchor
  /** (F6·46) Ocultar la ventana cuando otra app está a pantalla completa (Windows). */
  autoHideFullscreen: boolean
  /** (F6·50) Escala de la UI: 1, 1.25 o 1.5. */
  uiScale: UiScale
  /** (F6·50) Símbolos de rareza para daltonismo. */
  colorblind: boolean
  /** (F6·48) Pomodoro 25/5 o 50/10. */
  pomoPreset: PomoPreset
  /** (F6·48) Ir al Parque en los descansos del Pomodoro y volver al terminar. */
  autoParkBreak: boolean
  /** (F6·49) Sacudidas de cámara (pisadas, impactos). */
  screenShake: boolean
  /** (L2·7) Estaciones sutiles en el parque según el mes real. */
  seasonalPark: boolean
  /** (L2·30) Modo Vitrina: rota los recintos no fijados cada 10–15 min. */
  showcase: boolean
  /** (L2·40) Diorama Pacífico: sin incidentes ni avisos en pantalla (reuniones, estudio). */
  peaceful: boolean
  /** (L2·42) Borde del monitor donde se ancla la franja. */
  edge: Edge
}

export type ViewMode = 'diorama' | 'focus'
export type Anchor = 'full' | 'left' | 'center' | 'right'
export const ANCHORS: readonly Anchor[] = ['full', 'left', 'center', 'right']
export type UiScale = 1 | 1.25 | 1.5
export const UI_SCALES: readonly UiScale[] = [1, 1.25, 1.5]
export type PomoPreset = 'micro' | 'short' | 'long'
export type Edge = 'bottom' | 'top'

export const DEFAULT_SETTINGS: Settings = {
  volume: 0.5,
  muted: false,
  activityEnabled: true,
  openAtLogin: false,
  locale: null,
  sceneryMode: 'full',
  sceneryOpacity: 1,
  dimOnHover: false,
  officeMode: false,
  parkView: 'safari',
  weatherEnabled: true,
  banter: true,
  ambientOn: true,
  ambientVolume: 0.35,
  musicVolume: MUSIC.defaultVolume,
  musicMuted: false,
  musicSource: 'generative',
  musicSync: true,
  musicCrackle: false,
  musicBreak: 'duck',
  musicShuffle: false,
  musicTracks: [],
  debugHitboxes: false,
  viewMode: 'diorama',
  compact: false,
  anchor: 'full',
  autoHideFullscreen: true,
  uiScale: 1,
  colorblind: false,
  pomoPreset: 'short',
  autoParkBreak: true,
  screenShake: true,
  seasonalPark: true,
  showcase: false,
  peaceful: false,
  edge: 'bottom',
}

export function clampOpacity(v: number): number {
  return Math.min(1, Math.max(0.35, v))
}

function num(v: unknown, fallback: number, min: number, max: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback
}
function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback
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
    openAtLogin: bool(r['openAtLogin'], d.openAtLogin),
    locale: isLocale(r['locale']) ? r['locale'] : null,
    sceneryMode: r['sceneryMode'] === 'ground' ? 'ground' : 'full',
    sceneryOpacity: clampOpacity(num(r['sceneryOpacity'], d.sceneryOpacity, 0, 1)),
    dimOnHover: bool(r['dimOnHover'], d.dimOnHover),
    officeMode: bool(r['officeMode'], d.officeMode),
    parkView: r['parkView'] === 'classic' ? 'classic' : 'safari',
    weatherEnabled: bool(r['weatherEnabled'], d.weatherEnabled),
    banter: bool(r['banter'], d.banter),
    ambientOn: bool(r['ambientOn'], d.ambientOn),
    ambientVolume: num(r['ambientVolume'], d.ambientVolume, 0, 1),
    musicVolume: num(r['musicVolume'], d.musicVolume, 0, 1),
    musicMuted: bool(r['musicMuted'], d.musicMuted),
    musicSource: r['musicSource'] === 'local' ? 'local' : 'generative',
    musicSync: bool(r['musicSync'], d.musicSync),
    musicCrackle: bool(r['musicCrackle'], d.musicCrackle),
    musicBreak: r['musicBreak'] === 'pause' ? 'pause' : 'duck',
    musicShuffle: bool(r['musicShuffle'], d.musicShuffle),
    musicTracks: tracks,
    debugHitboxes: bool(r['debugHitboxes'], d.debugHitboxes),
    viewMode: r['viewMode'] === 'focus' ? 'focus' : 'diorama',
    compact: bool(r['compact'], d.compact),
    anchor: (ANCHORS as readonly unknown[]).includes(r['anchor']) ? (r['anchor'] as Anchor) : d.anchor,
    autoHideFullscreen: bool(r['autoHideFullscreen'], d.autoHideFullscreen),
    uiScale: (UI_SCALES as readonly unknown[]).includes(r['uiScale']) ? (r['uiScale'] as UiScale) : d.uiScale,
    colorblind: bool(r['colorblind'], d.colorblind),
    pomoPreset: r['pomoPreset'] === 'long' || r['pomoPreset'] === 'micro' ? r['pomoPreset'] : 'short',
    autoParkBreak: bool(r['autoParkBreak'], d.autoParkBreak),
    screenShake: bool(r['screenShake'], d.screenShake),
    seasonalPark: bool(r['seasonalPark'], d.seasonalPark),
    showcase: bool(r['showcase'], d.showcase),
    peaceful: bool(r['peaceful'], d.peaceful),
    edge: r['edge'] === 'top' ? 'top' : 'bottom',
  }
}
