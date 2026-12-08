import type { Locale } from '../src/i18n/types'
/**
 * Contrato IPC entre el proceso principal (electron/) y el renderer (src/).
 * Solo constantes y tipos: nada de lógica aquí.
 */
export const IpcChannel = {
  /** renderer → main: el cursor entró/salió de un área interactiva. Payload: boolean */
  SetInteractive: 'window:set-interactive',
  /** main → renderer: pausar o reanudar el juego. Payload: boolean (true = pausado) */
  SetPaused: 'game:set-paused',
  /** main → renderer: el usuario cambió "Silenciar audio" desde la bandeja. Payload: boolean */
  SetMuted: 'audio:set-muted',
  /** main → renderer: hubo actividad de teclado/ratón global (sin datos, máx. 1 cada 200 ms). */
  ActivityPulse: 'activity:pulse',
  /** renderer → main: preferencias que el proceso principal necesita conocer. Payload: MainSettings */
  SyncSettings: 'settings:sync',
  /** main → renderer: la tecla del jefe ocultó/mostró la ventana. Payload: boolean (true = oculta) */
  SetHidden: 'window:set-hidden',
  /** renderer → main (invoke): copiar una imagen PNG (data URL) al portapapeles. Devuelve boolean. */
  CopyImage: 'card:copy-image',
  /** renderer → main (invoke): guardar una imagen PNG con diálogo. Devuelve boolean. */
  SavePng: 'card:save-png',
  /** renderer → main: conectar al chat de Twitch (solo lectura). Payload: nombre de canal. */
  TwitchConnect: 'twitch:connect',
  /** renderer → main: desconectar del chat de Twitch. */
  TwitchDisconnect: 'twitch:disconnect',
  /** main → renderer: estado de la conexión. Payload: TwitchStatus */
  TwitchStatus: 'twitch:status',
  /** main → renderer: comando de chat reconocido. Payload: TwitchChatCommand */
  TwitchCommand: 'twitch:command',
  /** renderer → main (invoke): diálogo para elegir audios (.mp3/.ogg/.wav). Devuelve string[] de rutas. */
  MusicPickFiles: 'music:pickFiles',
  /** renderer → main (invoke): lee un audio elegido. Devuelve Uint8Array o null si no existe/no es válido. */
  MusicReadFile: 'music:readFile',
  /** main → renderer: "Pausar/Reanudar música" desde la bandeja. */
  MusicToggle: 'music:toggle',
  /** renderer → main (invoke): lee `saves/save.json` (o un backup si está corrupto). Devuelve SaveLoadResult. */
  SaveLoad: 'save:load',
  /** renderer → main (invoke): escritura atómica con backups rotativos. Payload: string JSON. Devuelve SaveWriteResult. */
  SaveWrite: 'save:write',
  /** renderer → main (sendSync): igual que SaveWrite pero bloqueante (cierre de la app, Ascensión). */
  SaveWriteSync: 'save:write-sync',
  /** renderer → main (invoke): diálogo nativo para exportar una copia `.json`. Payload: string JSON. Devuelve SaveWriteResult. */
  SaveExport: 'save:export',
  /** renderer → main (invoke): diálogo nativo para elegir un `.json` válido. Devuelve SaveImportResult. */
  SaveImport: 'save:import',
  /** renderer → main (invoke): estado de Steam. Devuelve SteamStatusInfo. */
  SteamStatus: 'steam:status',
  /** renderer → main: desbloquear un logro. Payload: API Name (`ACH_...`). */
  SteamUnlockAchievement: 'steam:unlockAchievement',
  /** renderer → main: desbloqueo retroactivo de logros ganados sin Steam. Payload: string[] de API Names. */
  SteamSyncAchievements: 'steam:syncAchievements',
  /** renderer → main: Rich Presence. Payload: SteamRichPresence. */
  SteamSetRichPresence: 'steam:setRichPresence',
} as const

/** Estado de Steam visto desde el renderer (todo false/null sin Steam: modo offline silencioso). */
export interface SteamStatusInfo {
  available: boolean
  personaName: string | null
  cloudEnabled: boolean
}

export const STEAM_OFFLINE: SteamStatusInfo = { available: false, personaName: null, cloudEnabled: false }

/**
 * Rich Presence. `statusText` es el texto legible (clave `status`); `details` son claves de Steam
 * (`steam_display` con el token de `docs/steam_rich_presence_loc.vdf` y sus variables).
 */
export interface SteamRichPresence {
  statusText: string
  details?: Record<string, string>
}

/** API Name válido en Steamworks: mayúsculas, dígitos y `_`. */
export const STEAM_API_NAME_RE = /^[A-Z0-9_]{1,64}$/
/** Clave de Rich Presence válida (Steam: máx. 64 bytes; valores máx. 256). */
export const STEAM_PRESENCE_KEY_RE = /^[a-z_][a-z0-9_]{0,63}$/
export const STEAM_PRESENCE_MAX_VALUE = 256
/** Steam admite como mucho 30 claves de Rich Presence; nosotros usamos muchas menos. */
export const STEAM_PRESENCE_MAX_KEYS = 12

export function isSteamStatus(v: unknown): v is SteamStatusInfo {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return (
    typeof o['available'] === 'boolean' &&
    typeof o['cloudEnabled'] === 'boolean' &&
    (o['personaName'] === null || typeof o['personaName'] === 'string')
  )
}

/** Tamaño máximo de un guardado (JSON) aceptado por IPC o al importar. */
export const MAX_SAVE_BYTES = 8 * 1024 * 1024

export interface SaveLoadResult {
  ok: boolean
  /** Null si no existe ningún guardado en archivo (partida nueva o pendiente de migrar). */
  data: string | null
  /** true si `save.json` faltaba o estaba corrupto y se usó `save.bak.1/2.json`. */
  recoveredFromBackup?: boolean
  error?: string
}

export interface SaveWriteResult {
  ok: boolean
  /** true si el jugador canceló el diálogo (exportar). */
  canceled?: boolean
  error?: string
}

export interface SaveImportResult {
  ok: boolean
  data: string | null
  canceled?: boolean
  error?: string
}

/**
 * Estructura mínima de un guardado de Taskbar Hero (cualquier versión): un objeto con `version`
 * numérica o un bloque `hero`. Lo usan el proceso principal (importar) y el renderer.
 */
export function looksLikeSave(v: unknown): boolean {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false
  const o = v as Record<string, unknown>
  const hero = o['hero']
  const hasHero = typeof hero === 'object' && hero !== null && !Array.isArray(hero)
  const version = o['version'] ?? o['saveVersion']
  return hasHero || (typeof version === 'number' && Number.isFinite(version) && version >= 1)
}

/** Extensiones de audio aceptadas por el reproductor. */
export const MUSIC_EXTENSIONS = ['mp3', 'ogg', 'wav'] as const
/** Tamaño máximo de un archivo de música leído por IPC (bytes). */
export const MAX_MUSIC_FILE_BYTES = 80 * 1024 * 1024

export type TwitchState = 'disconnected' | 'connecting' | 'connected' | 'error'

export interface TwitchStatus {
  state: TwitchState
  channel: string | null
  message: string | null
}

/** Comandos de chat aceptados (lista blanca). */
export const TWITCH_COMMANDS = ['!atacar', '!curar', '!jefe'] as const
export type TwitchCommandName = (typeof TWITCH_COMMANDS)[number]

export interface TwitchChatCommand {
  user: string
  command: TwitchCommandName
}

/** Nombre de canal de Twitch válido (minúsculas, 3-25). */
export const TWITCH_CHANNEL_RE = /^[a-z0-9_]{3,25}$/

/** Tamaño máximo de una imagen enviada por IPC (data URL). */
export const MAX_IMAGE_DATA_URL = 4 * 1024 * 1024

export function isTwitchCommand(v: unknown): v is TwitchCommandName {
  return typeof v === 'string' && (TWITCH_COMMANDS as readonly string[]).includes(v)
}

export type IpcChannelName = (typeof IpcChannel)[keyof typeof IpcChannel]

/** Subconjunto de ajustes que aplica el proceso principal. */
export interface MainSettings {
  muted: boolean
  activityEnabled: boolean
  openAtLogin: boolean
  /** Idioma de la bandeja y los diálogos nativos (el renderer ya lo resolvió). */
  locale: Locale
}

/** API que el preload expone en `window.taskbarHero`. */
export interface TaskbarHeroApi {
  setInteractive(interactive: boolean): void
  syncSettings(settings: MainSettings): void
  /** Los `on*` devuelven una función para desuscribirse. */
  onSetPaused(listener: (paused: boolean) => void): () => void
  onSetMuted(listener: (muted: boolean) => void): () => void
  onActivityPulse(listener: () => void): () => void
  onSetHidden(listener: (hidden: boolean) => void): () => void
  copyImage(pngDataUrl: string): Promise<boolean>
  savePng(pngDataUrl: string, suggestedName: string): Promise<boolean>
  twitchConnect(channel: string): void
  twitchDisconnect(): void
  onTwitchStatus(listener: (status: TwitchStatus) => void): () => void
  onTwitchCommand(listener: (cmd: TwitchChatCommand) => void): () => void
  /** Música local: elegir archivos y leerlos (se reproducen como Blob URL). */
  pickMusicFiles(): Promise<string[]>
  readMusicFile(path: string): Promise<Uint8Array | null>
  onMusicToggle(listener: () => void): () => void
  /** Guardado en archivo (`userData/saves/`), listo para mapear a Steam Cloud. */
  loadSave(): Promise<SaveLoadResult>
  writeSave(json: string): Promise<SaveWriteResult>
  /** Bloqueante: solo para el cierre de la app y momentos críticos (Ascensión, importar). */
  writeSaveSync(json: string): SaveWriteResult
  exportSave(json: string): Promise<SaveWriteResult>
  importSave(): Promise<SaveImportResult>
  /** Steamworks (sin Steam: STEAM_OFFLINE y los envíos no hacen nada). */
  steamStatus(): Promise<SteamStatusInfo>
  steamUnlockAchievement(apiName: string): void
  steamSyncAchievements(apiNames: string[]): void
  steamSetRichPresence(presence: SteamRichPresence): void
}
