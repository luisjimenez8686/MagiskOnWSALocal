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
}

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
  }
}
