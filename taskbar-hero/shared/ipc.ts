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
} as const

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
}
