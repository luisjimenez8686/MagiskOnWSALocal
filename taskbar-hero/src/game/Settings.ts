import { isLocale, type Locale } from '../i18n/types'
import { isAudioFileName, MUSIC, type BreakBehavior, type MusicSource } from './audio/MusicSystem'
import { isWeatherMode, type WeatherMode } from './world/WeatherSystem'
import { BACKGROUND, clampOpacity, isSceneTime, type BackgroundMode, type SceneTime } from './world/BackgroundSystem'

/** Preferencias del usuario. Se guardan junto con la partida. */
export interface Settings {
  /** Volumen maestro 0..1. */
  volume: number
  muted: boolean
  /** Interacción pasiva con teclado/ratón (energía del Ultimate). */
  activityEnabled: boolean
  openAtLogin: boolean
  /** Minutos sin actividad antes de encender la Fogata del Viajero (AFK). */
  afkMinutes: number
  /** Canal de Twitch (solo lectura) para los comandos del chat. '' = sin conectar. */
  twitchChannel: string
  /** Debug: dibuja hitboxes, línea de suelo y punto de anclaje de los pies. */
  debugHitboxes: boolean
  /**
   * Refugio de Fin de Semana en el Bastión (Modo Días Laborales, Lunes–Viernes): no jugar
   * sábado ni domingo no rompe la racha ni gasta escudos.
   */
  workdayMode: boolean
  /** Lanzar la Habilidad Definitiva sola al 100% (solo con un enemigo vivo en rango). */
  autoUltimate: boolean
  /** Game Feel: hitstop y sacudida en críticos, Élites, Jefes y paradas. */
  impactFxEnabled: boolean
  /** Escenario completo con parallax o solo la franja de suelo (cero obstrucción). */
  backgroundMode: BackgroundMode
  /** Opacidad del escenario 0.35..1. */
  backgroundOpacity: number
  /** Hora visual del escenario (no cambia la jugabilidad nocturna). */
  sceneTime: SceneTime
  /** Clima dinámico (lluvia, niebla, ceniza, ventisca) con bonos por clase. */
  weatherEnabled: boolean
  /** Rotación automática por bioma o clima forzado. */
  weatherMode: WeatherMode
  /** Volumen de Música 0..1 (independiente del de efectos `volume`). */
  musicVolume: number
  musicMuted: boolean
  musicSource: MusicSource
  /** Sincronizar música con el Pomodoro. */
  musicSync: boolean
  /** Ambiente de fogata/vinilo bajo la música generativa. */
  musicCrackle: boolean
  /** Al invocar al Jefe Pomodoro: atenuar al 35% o pausar. */
  musicBreak: BreakBehavior
  musicShuffle: boolean
  /** Rutas de archivos de audio importados por el usuario (desktop). */
  musicTracks: string[]
  /**
   * Idioma elegido por el jugador. `null` = nunca elegido: se usa el del sistema. Los guardados
   * anteriores no lo traen y quedan en `null` (sin cambio de versión de guardado).
   */
  locale: Locale | null
  /** Expansión AM: elegir sola la Reliquia óptima al ofrecerse. */
  autoRelic: boolean
  /** Atenuar el canvas al 30% con el cursor encima (sin entidad clicable y con el panel cerrado). */
  dimOnHover: boolean
  /** Paisajes sonoros del bioma/clima y su volumen 0..1. */
  ambientOn: boolean
  ambientVolume: number
  /** Charlas del trío cada 4–7 min. */
  banterOn: boolean
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  volume: 0.25,
  muted: false,
  activityEnabled: true,
  openAtLogin: false,
  afkMinutes: 5,
  twitchChannel: '',
  debugHitboxes: false,
  workdayMode: false,
  autoUltimate: true,
  impactFxEnabled: true,
  backgroundMode: 'full',
  backgroundOpacity: BACKGROUND.opacityDefault,
  sceneTime: 'auto',
  weatherEnabled: true,
  weatherMode: 'auto',
  musicVolume: MUSIC.defaultVolume,
  musicMuted: false,
  musicSource: 'generative',
  musicSync: true,
  musicCrackle: false,
  musicBreak: 'duck',
  musicShuffle: false,
  musicTracks: [],
  locale: null,
  autoRelic: false,
  dimOnHover: false,
  ambientOn: true,
  ambientVolume: 0.35,
  banterOn: true,
}

export function sanitizeSettings(raw: unknown): Settings {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const volume = typeof r['volume'] === 'number' && Number.isFinite(r['volume']) ? r['volume'] : DEFAULT_SETTINGS.volume
  return {
    volume: Math.min(1, Math.max(0, volume)),
    muted: typeof r['muted'] === 'boolean' ? r['muted'] : DEFAULT_SETTINGS.muted,
    activityEnabled:
      typeof r['activityEnabled'] === 'boolean' ? r['activityEnabled'] : DEFAULT_SETTINGS.activityEnabled,
    openAtLogin: typeof r['openAtLogin'] === 'boolean' ? r['openAtLogin'] : DEFAULT_SETTINGS.openAtLogin,
    afkMinutes:
      typeof r['afkMinutes'] === 'number' && Number.isFinite(r['afkMinutes'])
        ? Math.min(60, Math.max(1, Math.round(r['afkMinutes'])))
        : DEFAULT_SETTINGS.afkMinutes,
    twitchChannel:
      typeof r['twitchChannel'] === 'string' && /^[a-z0-9_]{0,25}$/.test(r['twitchChannel'])
        ? r['twitchChannel']
        : DEFAULT_SETTINGS.twitchChannel,
    debugHitboxes: typeof r['debugHitboxes'] === 'boolean' ? r['debugHitboxes'] : DEFAULT_SETTINGS.debugHitboxes,
    workdayMode: typeof r['workdayMode'] === 'boolean' ? r['workdayMode'] : DEFAULT_SETTINGS.workdayMode,
    autoUltimate: typeof r['autoUltimate'] === 'boolean' ? r['autoUltimate'] : DEFAULT_SETTINGS.autoUltimate,
    impactFxEnabled: typeof r['impactFxEnabled'] === 'boolean' ? r['impactFxEnabled'] : DEFAULT_SETTINGS.impactFxEnabled,
    backgroundMode:
      r['backgroundMode'] === 'full' || r['backgroundMode'] === 'ground' ? r['backgroundMode'] : DEFAULT_SETTINGS.backgroundMode,
    backgroundOpacity:
      typeof r['backgroundOpacity'] === 'number' && Number.isFinite(r['backgroundOpacity'])
        ? clampOpacity(r['backgroundOpacity'])
        : DEFAULT_SETTINGS.backgroundOpacity,
    sceneTime: isSceneTime(r['sceneTime']) ? r['sceneTime'] : DEFAULT_SETTINGS.sceneTime,
    weatherEnabled: typeof r['weatherEnabled'] === 'boolean' ? r['weatherEnabled'] : DEFAULT_SETTINGS.weatherEnabled,
    weatherMode: isWeatherMode(r['weatherMode']) ? r['weatherMode'] : DEFAULT_SETTINGS.weatherMode,
    musicVolume:
      typeof r['musicVolume'] === 'number' && Number.isFinite(r['musicVolume'])
        ? Math.min(1, Math.max(0, r['musicVolume']))
        : DEFAULT_SETTINGS.musicVolume,
    musicMuted: typeof r['musicMuted'] === 'boolean' ? r['musicMuted'] : DEFAULT_SETTINGS.musicMuted,
    musicSource: r['musicSource'] === 'local' || r['musicSource'] === 'generative' ? r['musicSource'] : DEFAULT_SETTINGS.musicSource,
    musicSync: typeof r['musicSync'] === 'boolean' ? r['musicSync'] : DEFAULT_SETTINGS.musicSync,
    musicCrackle: typeof r['musicCrackle'] === 'boolean' ? r['musicCrackle'] : DEFAULT_SETTINGS.musicCrackle,
    musicBreak: r['musicBreak'] === 'pause' || r['musicBreak'] === 'duck' ? r['musicBreak'] : DEFAULT_SETTINGS.musicBreak,
    musicShuffle: typeof r['musicShuffle'] === 'boolean' ? r['musicShuffle'] : DEFAULT_SETTINGS.musicShuffle,
    musicTracks: Array.isArray(r['musicTracks'])
      ? [...new Set(r['musicTracks'].filter((t): t is string => typeof t === 'string' && t.length < 1024 && isAudioFileName(t)))].slice(
          0,
          MUSIC.maxCustomTracks,
        )
      : [],
    locale: isLocale(r['locale']) ? r['locale'] : null,
    autoRelic: typeof r['autoRelic'] === 'boolean' ? r['autoRelic'] : DEFAULT_SETTINGS.autoRelic,
    dimOnHover: typeof r['dimOnHover'] === 'boolean' ? r['dimOnHover'] : DEFAULT_SETTINGS.dimOnHover,
    ambientOn: typeof r['ambientOn'] === 'boolean' ? r['ambientOn'] : DEFAULT_SETTINGS.ambientOn,
    ambientVolume:
      typeof r['ambientVolume'] === 'number' && Number.isFinite(r['ambientVolume'])
        ? Math.min(1, Math.max(0, r['ambientVolume']))
        : DEFAULT_SETTINGS.ambientVolume,
    banterOn: typeof r['banterOn'] === 'boolean' ? r['banterOn'] : DEFAULT_SETTINGS.banterOn,
  }
}
