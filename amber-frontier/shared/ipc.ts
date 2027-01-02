import type { Locale } from '../src/i18n/types'
/**
 * Contrato IPC entre el proceso principal (electron/) y el renderer (src/).
 * Solo constantes y tipos: nada de lógica aquí.
 */
export const IpcChannel = {
  /** renderer → main: el cursor entró/salió de un área interactiva. Payload: boolean */
  SetInteractive: 'window:set-interactive',
  /**
   * (L4·88) renderer → main: la Tableta necesita el teclado (se ha hecho clic dentro) o ya no. Payload: boolean.
   * Solo decide si la ventana puede tener el foco: ninguna tecla viaja por aquí.
   */
  SetKeyboard: 'window:set-keyboard',
  /**
   * main → renderer: dónde está el ratón sobre la ventana, por si Windows deja de reenviar sus movimientos.
   * Payload: CursorSpot, o null si está fuera.
   */
  Cursor: 'window:cursor',
  /** renderer → main: botones de ventana, como los de Windows. Payload: WindowAction. */
  WindowAction: 'window:action',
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
  /** renderer → main (invoke): diálogo para elegir audios (.mp3/.ogg/.wav). Devuelve string[] de rutas. */
  MusicPickFiles: 'music:pickFiles',
  /** renderer → main (invoke): lee un audio elegido. Devuelve Uint8Array o null si no existe/no es válido. */
  MusicReadFile: 'music:readFile',
  /** (L5·10) renderer → main (invoke): los paquetes cosméticos de `packs/`, ya comprobados. Devuelve PackFileInfo[]. */
  PacksList: 'packs:list',
  /** renderer → main (invoke): abre la carpeta `packs/` en el explorador (la crea si falta). Devuelve boolean. */
  PacksOpen: 'packs:open',
  /** main → renderer: "Pausar/Reanudar música" desde la bandeja. */
  MusicToggle: 'music:toggle',
  /** renderer → main (invoke): lee la partida abierta (o una copia si está dañada). Devuelve SaveLoadResult. */
  SaveLoad: 'save:load',
  /** renderer → main (invoke): escritura atómica con copias rotativas. Payload: SaveSlot, string JSON. Devuelve SaveWriteResult. */
  SaveWrite: 'save:write',
  /** renderer → main (sendSync): igual que SaveWrite pero bloqueante (cierre de la app, Ascensión). */
  SaveWriteSync: 'save:write-sync',
  /** (L5·92) renderer → main (invoke): lo que hay en las tres ranuras. Devuelve SaveLoadResult[]. */
  SaveSlots: 'save:slots',
  /** (L5·92) renderer → main (invoke): qué partida se abre a partir de ahora. Payload: SaveSlot. Devuelve boolean. */
  SaveSelect: 'save:select',
  /** (L5·92) renderer → main (invoke): guarda aparte una partida y deja libre su ranura (de la abierta, solo una copia). Payload: SaveSlot. Devuelve boolean. */
  SaveArchive: 'save:archive',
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
  /** (L3·48) renderer → main: estadísticas numéricas. Payload: Record<STAT_..., entero>. */
  SteamSetStats: 'steam:setStats',
  /** main → renderer: un ajuste cambiado desde la bandeja (el renderer lo guarda y lo devuelve por SyncSettings). Payload: TrayPref */
  TrayPref: 'tray:pref',
  /** (L3·37) main → renderer: ¿se pudo registrar el atajo del Modo Reunión? Payload: boolean */
  MeetingKeyStatus: 'meeting:key-status',
  /** (L5·9) main → renderer: ¿se pudo registrar el atajo de «Atenuar al 20 %»? Payload: boolean */
  DuckKeyStatus: 'duck:key-status',
  /** (L5·77) main → renderer: se pulsó el atajo del Pomodoro (iniciar, pausar o seguir). Sin datos. */
  PomodoroKey: 'pomodoro:key',
  /** (L5·77) main → renderer: se pulsó el atajo de la postal. Sin datos. */
  ShotKey: 'shot:key',
  /** (L5·77) main → renderer: ¿se pudieron registrar? Payload: { pomo: boolean; shot: boolean } */
  ExtraKeyStatus: 'extra:key-status',
  /** (L5·77) renderer → main (invoke): guarda una postal PNG (data URL) en Imágenes, sin diálogo. Devuelve boolean. */
  SaveShot: 'shot:save',
  /** (L5·79) renderer → main (invoke): guarda una tabla como `.csv` con diálogo. Payload: string[][]. Devuelve boolean. */
  ExportCsv: 'focus:export-csv',
  /** (L3·39) renderer → main (invoke): ¿el equipo funciona con batería? Devuelve boolean. */
  PowerGet: 'power:get',
  /** (L3·39) main → renderer: cambió la alimentación. Payload: boolean (true = batería) */
  PowerChanged: 'power:changed',
  /** (L3·40) renderer → main: terminó un Pomodoro (sin datos). Solo avisa si la ventana está oculta por el jugador. */
  PomodoroNotify: 'pomodoro:notify',
  /** main → renderer: uso de la computadora. Payload: PresenceReport (segundos sin uso y sesión bloqueada; nunca teclas). */
  PresenceChanged: 'presence:changed',
  /** renderer → main (invoke): lo mismo, al arrancar. null si el sistema no lo dice. */
  PresenceGet: 'presence:get',
  /** (L5·98) renderer → main (invoke): con qué corre el juego, para el diagnóstico (sin nombres ni carpetas). Devuelve SystemInfo. */
  SystemInfo: 'app:system-info',
} as const

/** (F6·45/46) Ajustes de ventana que también se cambian desde la bandeja. Las esquinas son una ventana pequeña. */
export type WindowAnchor = 'full' | 'left' | 'center' | 'right' | 'cornerLeft' | 'cornerRight'
export const WINDOW_ANCHORS: readonly WindowAnchor[] = ['full', 'left', 'center', 'right', 'cornerLeft', 'cornerRight']

/** (L2·42) Borde del monitor donde se ancla la franja. */
export type WindowEdge = 'bottom' | 'top'
export const WINDOW_EDGES: readonly WindowEdge[] = ['bottom', 'top']

/** (L3·37) Atajos disponibles para el Modo Reunión (lista cerrada; null = sin atajo). */
export const MEETING_ACCELERATORS = {
  ctrl_shift_f8: 'CommandOrControl+Shift+F8',
  ctrl_alt_m: 'CommandOrControl+Alt+M',
  ctrl_shift_j: 'CommandOrControl+Shift+J',
  none: null,
} as const
export type MeetingKeyId = keyof typeof MEETING_ACCELERATORS

/**
 * (L5·9) Atajos de «Atenuar al 20 %»: solo teclas de función. Ctrl+Alt+letra es AltGr en muchos teclados y escribiría símbolos.
 */
export const DUCK_ACCELERATORS = {
  ctrl_shift_f9: 'CommandOrControl+Shift+F9',
  ctrl_shift_f10: 'CommandOrControl+Shift+F10',
  ctrl_shift_f7: 'CommandOrControl+Shift+F7',
  none: null,
} as const
export type DuckKeyId = keyof typeof DUCK_ACCELERATORS
export const DUCK_KEYS: readonly DuckKeyId[] = ['ctrl_shift_f9', 'ctrl_shift_f10', 'ctrl_shift_f7', 'none']

/** (L5·77) Atajos para iniciar, pausar y seguir el Pomodoro. Apagado de partida. */
export const POMO_ACCELERATORS = {
  ctrl_shift_f6: 'CommandOrControl+Shift+F6',
  ctrl_shift_f11: 'CommandOrControl+Shift+F11',
  ctrl_shift_f2: 'CommandOrControl+Shift+F2',
  none: null,
} as const
export type PomoKeyId = keyof typeof POMO_ACCELERATORS
export const POMO_KEYS: readonly PomoKeyId[] = ['ctrl_shift_f6', 'ctrl_shift_f11', 'ctrl_shift_f2', 'none']

/** (L5·77) Atajos para guardar una postal del Santuario. Apagado de partida. */
export const SHOT_ACCELERATORS = {
  ctrl_shift_f12: 'CommandOrControl+Shift+F12',
  ctrl_shift_f3: 'CommandOrControl+Shift+F3',
  ctrl_shift_f4: 'CommandOrControl+Shift+F4',
  none: null,
} as const
export type ShotKeyId = keyof typeof SHOT_ACCELERATORS
export const SHOT_KEYS: readonly ShotKeyId[] = ['ctrl_shift_f12', 'ctrl_shift_f3', 'ctrl_shift_f4', 'none']

/** Texto legible de un atajo ("Ctrl+Shift+F8"), o cadena vacía sin atajo. */
const label = (accelerator: string | null): string => (accelerator ?? '').replace('CommandOrControl', 'Ctrl')
export const duckKeyLabel = (id: DuckKeyId): string => label(DUCK_ACCELERATORS[id])
export const meetingKeyLabel = (id: MeetingKeyId): string => label(MEETING_ACCELERATORS[id])
export const pomoKeyLabel = (id: PomoKeyId): string => label(POMO_ACCELERATORS[id])
export const shotKeyLabel = (id: ShotKeyId): string => label(SHOT_ACCELERATORS[id])

/** (L5·77) ¿Quedó libre cada atajo? (true también si no se ha elegido ninguno). */
export interface ExtraKeyStatus {
  readonly pomo: boolean
  readonly shot: boolean
}

/**
 * Alto de la franja en pantalla (px). La escena lógica mide siempre 140: lo demás es tamaño de dibujo. La cinta mínima
 * (L5·76) es otra cosa: tiene su propia escena de 48 px, dibujada a su tamaño.
 */
export const STRIP_HEIGHTS = { mini: 48, compact: 96, normal: 140, large: 175, huge: 210 } as const
export type StripSize = keyof typeof STRIP_HEIGHTS
export const STRIP_SIZES: readonly StripSize[] = ['mini', 'compact', 'normal', 'large', 'huge']
export const DEFAULT_STRIP: StripSize = 'large'

/** Tamaño guardado. Antes solo había «compacta sí o no»: quien la tenía la conserva; el resto estrena el tamaño grande. */
export function stripSizeFrom(size: unknown, compact: unknown): StripSize {
  return STRIP_SIZES.find((id) => id === size) ?? (compact === true ? 'compact' : DEFAULT_STRIP)
}

export interface WindowPrefs {
  /** Tamaño de la franja de juego. */
  strip: StripSize
  anchor: WindowAnchor
  /** Escala de la UI (1, 1.25, 1.5): agranda la zona del panel. */
  uiScale: number
  /** Ocultar mientras otra app está a pantalla completa (Windows). */
  autoHideFullscreen: boolean
  /** Vista Foco (true) o Diorama (false). */
  focusView: boolean
  edge: WindowEdge
  /** (L2·40) Diorama Pacífico (solo para marcar la casilla de la bandeja). */
  peaceful: boolean
  /** (L3·37) Modo Reunión activo y su atajo global. */
  meeting: boolean
  meetingKey: MeetingKeyId
  /** (L5·9) Sonido al 20 % y su atajo global. */
  ducked: boolean
  duckKey: DuckKeyId
  /** (L5·77) Atajos globales del Pomodoro y de la postal. */
  pomoKey: PomoKeyId
  shotKey: ShotKeyId
  /** (L5·95) Modo Streamer: sin notificaciones del sistema, imágenes directas a la carpeta y atajo de captura limpia. */
  streamer: boolean
}

export const DEFAULT_WINDOW_PREFS: WindowPrefs = { strip: DEFAULT_STRIP, anchor: 'full', uiScale: 1, autoHideFullscreen: true, focusView: false, edge: 'bottom', peaceful: false, meeting: false, meetingKey: 'ctrl_shift_f8', ducked: false, duckKey: 'ctrl_shift_f9', pomoKey: 'none', shotKey: 'none', streamer: false }

/** (L5·95) En el Modo Streamer siempre hay un atajo para la captura: el elegido o, si no hay ninguno, este. */
export const STREAMER_SHOT: ShotKeyId = 'ctrl_shift_f12'
export function activeShotKey(p: Pick<WindowPrefs, 'shotKey' | 'streamer'>): ShotKeyId {
  return p.streamer && p.shotKey === 'none' ? STREAMER_SHOT : p.shotKey
}
/** Qué se guarda en Imágenes con el atajo: da nombre al archivo. */
export const SHOT_KINDS = ['postal', 'captura'] as const
export type ShotKind = (typeof SHOT_KINDS)[number]
export const isShotKind = (v: unknown): v is ShotKind => SHOT_KINDS.some((k) => k === v)

/** Alto del área reservada al panel. */
export const PANEL_AREA = 280

export function stripHeight(p: WindowPrefs): number {
  return STRIP_HEIGHTS[p.strip]
}

/** Alto total de la ventana: franja + panel escalado. */
export function windowHeight(p: WindowPrefs): number {
  return stripHeight(p) + Math.round(PANEL_AREA * p.uiScale)
}

/** Lo menos que miden la mitad y el centro (px), y la parte del monitor que ocupa el centro. */
const HALF_MIN = 640
const CENTER_SHARE = 0.6
/**
 * En la esquina la ventana no depende del monitor: se ven siempre estos px de escena (la franja mide 140 de alto) al tamaño
 * de franja elegido. La Tableta tiene que caber entera (sus 360 px y los márgenes, a la escala de la interfaz).
 */
export const CORNER_SCENE = 480
export const CORNER_PANEL = 376

/** Dónde va la ventana dentro del área de trabajo: el anclaje decide el ancho y el lado; el borde, si arriba o abajo. */
export function overlayBounds(p: WindowPrefs, area: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }): { x: number; y: number; width: number; height: number } {
  const height = windowHeight(p)
  const corner = p.anchor === 'cornerLeft' || p.anchor === 'cornerRight'
  const wish = corner ? Math.max(Math.round((CORNER_SCENE * stripHeight(p)) / STRIP_HEIGHTS.normal), Math.ceil(CORNER_PANEL * p.uiScale))
    : p.anchor === 'left' || p.anchor === 'right' ? Math.max(HALF_MIN, Math.round(area.width / 2))
    : p.anchor === 'center' ? Math.max(HALF_MIN, Math.round(area.width * CENTER_SHARE))
    : area.width
  const width = Math.min(wish, area.width)
  const free = area.width - width
  const x = area.x + (p.anchor === 'right' || p.anchor === 'cornerRight' ? free : p.anchor === 'center' ? Math.round(free / 2) : 0)
  // (L2·42) Arriba: pegada al borde superior del área de trabajo (la franja queda arriba y el panel debajo).
  return { x, y: p.edge === 'top' ? area.y : area.y + area.height - height, width, height }
}

export function sanitizeWindowPrefs(v: unknown): WindowPrefs {
  const o = typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {}
  const d = DEFAULT_WINDOW_PREFS
  const scale = o['uiScale']
  return {
    strip: stripSizeFrom(o['strip'], o['compact']),
    anchor: (WINDOW_ANCHORS as readonly unknown[]).includes(o['anchor']) ? (o['anchor'] as WindowAnchor) : d.anchor,
    uiScale: scale === 1.25 || scale === 1.5 ? scale : 1,
    autoHideFullscreen: typeof o['autoHideFullscreen'] === 'boolean' ? o['autoHideFullscreen'] : d.autoHideFullscreen,
    focusView: typeof o['focusView'] === 'boolean' ? o['focusView'] : d.focusView,
    edge: o['edge'] === 'top' ? 'top' : 'bottom',
    peaceful: o['peaceful'] === true,
    meeting: o['meeting'] === true,
    meetingKey: typeof o['meetingKey'] === 'string' && Object.hasOwn(MEETING_ACCELERATORS, o['meetingKey']) ? (o['meetingKey'] as MeetingKeyId) : d.meetingKey,
    ducked: o['ducked'] === true,
    duckKey: DUCK_KEYS.find((k) => k === o['duckKey']) ?? d.duckKey,
    pomoKey: POMO_KEYS.find((k) => k === o['pomoKey']) ?? d.pomoKey,
    shotKey: SHOT_KEYS.find((k) => k === o['shotKey']) ?? d.shotKey,
    streamer: o['streamer'] === true,
  }
}

/** Cambio pedido desde la bandeja. */
export type TrayPref =
  | { kind: 'focusView' | 'autoHideFullscreen' | 'peaceful' | 'meeting' | 'ducked'; value: boolean }
  | { kind: 'strip'; value: StripSize }
  | { kind: 'anchor'; value: WindowAnchor }
  | { kind: 'edge'; value: WindowEdge }

export function isTrayPref(v: unknown): v is TrayPref {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  if (o['kind'] === 'anchor') return (WINDOW_ANCHORS as readonly unknown[]).includes(o['value'])
  if (o['kind'] === 'edge') return (WINDOW_EDGES as readonly unknown[]).includes(o['value'])
  if (o['kind'] === 'strip') return (STRIP_SIZES as readonly unknown[]).includes(o['value'])
  return (o['kind'] === 'focusView' || o['kind'] === 'autoHideFullscreen' || o['kind'] === 'peaceful' || o['kind'] === 'meeting' || o['kind'] === 'ducked') && typeof o['value'] === 'boolean'
}

export function parseExtraKeys(v: unknown): ExtraKeyStatus {
  const o = typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {}
  return { pomo: o['pomo'] !== false, shot: o['shot'] !== false }
}

/** Estado de Steam visto desde el renderer (todo false/null sin Steam: modo offline silencioso). */
export interface SteamStatusInfo {
  available: boolean
  personaName: string | null
  cloudEnabled: boolean
  /** (L3·48) Última subida correcta (o descarga) de Steam Cloud en esta sesión, en ms; null si aún no hubo. */
  cloudSyncedAt: number | null
  /** La última subida falló y se reintentará con el siguiente guardado. */
  cloudFailed: boolean
}

/** Uso de la computadora: segundos desde la última vez que se tocó el teclado o el ratón, y sesión bloqueada o suspendida. */
export interface PresenceReport {
  readonly idle: number
  readonly locked: boolean
}
export function parsePresence(v: unknown): PresenceReport | null {
  if (typeof v !== 'object' || v === null) return null
  const o = v as Record<string, unknown>
  const idle = o['idle']
  return typeof idle === 'number' && Number.isFinite(idle) && idle >= 0 ? { idle, locked: o['locked'] === true } : null
}

export const STEAM_OFFLINE: SteamStatusInfo = { available: false, personaName: null, cloudEnabled: false, cloudSyncedAt: null, cloudFailed: false }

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
/** (L3·48) Como mucho 32 estadísticas por envío, enteros de 32 bits sin signo negativo. */
export const STEAM_MAX_STATS = 32
export const STEAM_STAT_MAX = 2_147_483_647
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
    typeof o['cloudFailed'] === 'boolean' &&
    (o['cloudSyncedAt'] === null || (typeof o['cloudSyncedAt'] === 'number' && Number.isFinite(o['cloudSyncedAt']))) &&
    (o['personaName'] === null || typeof o['personaName'] === 'string')
  )
}

/** (L5·98) Fallos del proceso principal que caben en el diagnóstico. */
export const SYSTEM_FAILURES = 5

/** (L5·98) Lo que el diagnóstico dice del equipo: versiones y números, nunca de quién es. */
export interface SystemInfo {
  os: string
  arch: string
  electron: string
  /** ¿Dibuja la tarjeta gráfica? */
  gpu: boolean
  /** Memoria de todos los procesos del juego (MB). */
  memory: number
  displays: number
  /** Fallos del proceso principal en esta sesión, ya limpios. */
  failures: string[]
}

export function parseSystemInfo(v: unknown): SystemInfo | null {
  if (typeof v !== 'object' || v === null) return null
  const o = v as Record<string, unknown>
  const word = (x: unknown): string => (typeof x === 'string' ? x.replace(/[^\w .-]/g, '').slice(0, 40) : '')
  const count = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.round(x) : 0)
  const failures = Array.isArray(o['failures']) ? o['failures'].filter((f): f is string => typeof f === 'string') : []
  return {
    os: word(o['os']), arch: word(o['arch']), electron: word(o['electron']), gpu: o['gpu'] === true, memory: count(o['memory']), displays: count(o['displays']),
    failures: failures.slice(-SYSTEM_FAILURES).map((f) => f.slice(0, 200)),
  }
}

/** Tamaño máximo de un guardado (JSON) aceptado por IPC o al importar. */
export const MAX_SAVE_BYTES = 8 * 1024 * 1024

/** (L5·92) Tres partidas independientes en la misma computadora. */
export const SAVE_SLOTS = [1, 2, 3] as const
export type SaveSlot = (typeof SAVE_SLOTS)[number]
export const isSaveSlot = (v: unknown): v is SaveSlot => (SAVE_SLOTS as readonly unknown[]).includes(v)

export interface SaveLoadResult {
  ok: boolean
  slot: SaveSlot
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
 * Estructura mínima de un guardado de Amber Frontier (cualquier versión): un objeto con `version`
 * numérica y la marca `game: 'amber-frontier'`. Lo usan el proceso principal (importar) y el renderer.
 */
export function looksLikeSave(v: unknown): boolean {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false
  const o = v as Record<string, unknown>
  const version = o['version']
  return o['game'] === 'amber-frontier' && typeof version === 'number' && Number.isFinite(version) && version >= 1
}

/** (L5·10) Un archivo de `packs/`: el paquete vuelto a escribir por el proceso principal, o qué tiene mal y dónde. */
export interface PackFileInfo {
  readonly file: string
  readonly text: string | null
  readonly error: string | null
  readonly at: string
}

/** Lo que llega por IPC, saneado: solo textos cortos y como mucho `max` archivos. */
export function parsePackFiles(v: unknown, max = 64): PackFileInfo[] {
  if (!Array.isArray(v)) return []
  const out: PackFileInfo[] = []
  for (const x of v.slice(0, max) as unknown[]) {
    if (typeof x !== 'object' || x === null) continue
    const o = x as Record<string, unknown>
    if (typeof o['file'] !== 'string') continue
    out.push({
      file: o['file'].slice(0, 80), text: typeof o['text'] === 'string' ? o['text'] : null,
      error: typeof o['error'] === 'string' ? o['error'].slice(0, 20) : null, at: typeof o['at'] === 'string' ? o['at'].slice(0, 80) : '',
    })
  }
  return out
}

/** Extensiones de audio aceptadas por el reproductor. */
export const MUSIC_EXTENSIONS = ['mp3', 'ogg', 'wav'] as const
/** Tamaño máximo de un archivo de música leído por IPC (bytes). */
export const MAX_MUSIC_FILE_BYTES = 80 * 1024 * 1024

/** Tamaño máximo de una imagen enviada por IPC (data URL). */
export const MAX_IMAGE_DATA_URL = 4 * 1024 * 1024

export type IpcChannelName = (typeof IpcChannel)[keyof typeof IpcChannel]

/** Subconjunto de ajustes que aplica el proceso principal. */
export interface MainSettings {
  muted: boolean
  activityEnabled: boolean
  openAtLogin: boolean
  /** Idioma de la bandeja y los diálogos nativos (el renderer ya lo resolvió). */
  locale: Locale
  window: WindowPrefs
}

/** Un punto de la ventana (px de la página). */
export interface CursorSpot {
  x: number
  y: number
}

export function parseCursorSpot(v: unknown): CursorSpot | null {
  if (typeof v !== 'object' || v === null) return null
  const { x, y } = v as Record<string, unknown>
  return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null
}

/** Lo que hacen los botones de ventana (el tamaño es un ajuste más y va por SyncSettings). */
export const WINDOW_ACTIONS = ['minimize', 'close'] as const
export type WindowAction = (typeof WINDOW_ACTIONS)[number]

export function isWindowAction(v: unknown): v is WindowAction {
  return (WINDOW_ACTIONS as readonly unknown[]).includes(v)
}

/** API que el preload expone en `window.amberFrontier`. */
export interface AmberFrontierApi {
  setInteractive(interactive: boolean): void
  /** El proceso principal mira de vez en cuando dónde está el ratón: null = fuera de la ventana. */
  onCursor(listener: (spot: CursorSpot | null) => void): () => void
  /** Minimizar a la barra de tareas o cerrar el juego. */
  windowAction(action: WindowAction): void
  /** (L4·88) true = la Tableta quiere el teclado; false = se lo devuelve a la aplicación de debajo. */
  setKeyboard(on: boolean): void
  syncSettings(settings: MainSettings): void
  /** Los `on*` devuelven una función para desuscribirse. */
  onSetPaused(listener: (paused: boolean) => void): () => void
  onSetMuted(listener: (muted: boolean) => void): () => void
  onActivityPulse(listener: () => void): () => void
  onSetHidden(listener: (hidden: boolean) => void): () => void
  copyImage(pngDataUrl: string): Promise<boolean>
  savePng(pngDataUrl: string, suggestedName: string): Promise<boolean>
  /** Música local: elegir archivos y leerlos (se reproducen como Blob URL). */
  pickMusicFiles(): Promise<string[]>
  readMusicFile(path: string): Promise<Uint8Array | null>
  onMusicToggle(listener: () => void): () => void
  /** (L5·77) Los atajos globales del Pomodoro y de la postal, y si alguno lo tiene otra aplicación. */
  onPomodoroKey(listener: () => void): () => void
  onShotKey(listener: () => void): () => void
  onExtraKeyStatus(listener: (status: ExtraKeyStatus) => void): () => void
  /** (L5·77) Guarda la postal, o (L5·95) la captura limpia, en Imágenes sin preguntar. */
  saveShot(pngDataUrl: string, kind: ShotKind): Promise<boolean>
  /** (L5·79) Guarda el diario de enfoque como `.csv`; las celdas se protegen en el proceso principal. */
  exportCsv(rows: string[][]): Promise<boolean>
  /** (L5·10) Paquetes cosméticos de `packs/`, y abrir esa carpeta. */
  listPacks(): Promise<PackFileInfo[]>
  openPacksFolder(): Promise<boolean>
  /** (F6·45/46) Ajuste cambiado desde la bandeja. */
  onTrayPref(listener: (pref: TrayPref) => void): () => void
  /** (L3·37) Si el atajo del Modo Reunión lo tiene otra aplicación, llega false. */
  onMeetingKeyStatus(listener: (ok: boolean) => void): () => void
  /** (L5·9) Lo mismo con el atajo de «Atenuar al 20 %». */
  onDuckKeyStatus(listener: (ok: boolean) => void): () => void
  /** (L3·39) Alimentación del equipo (true = batería). */
  isOnBattery(): Promise<boolean>
  onPowerChange(listener: (onBattery: boolean) => void): () => void
  /** ¿Se está usando la computadora? La historia solo avanza mientras sí. */
  presence(): Promise<PresenceReport | null>
  onPresence(listener: (r: PresenceReport) => void): () => void
  /** (L3·40) Fin de Pomodoro: notificación nativa discreta si la ventana está oculta. */
  notifyPomodoro(): void
  /** Guardado en archivo (`userData/saves/`), listo para mapear a Steam Cloud. */
  loadSave(): Promise<SaveLoadResult>
  writeSave(slot: SaveSlot, json: string): Promise<SaveWriteResult>
  /** Bloqueante: solo para el cierre de la app y momentos críticos (cambiar de partida, importar). */
  writeSaveSync(slot: SaveSlot, json: string): SaveWriteResult
  /** (L5·92) Las tres partidas, cuál se abre y dejar libre una ranura (lo que había se guarda aparte). */
  saveSlots(): Promise<SaveLoadResult[]>
  selectSlot(slot: SaveSlot): Promise<boolean>
  archiveSlot(slot: SaveSlot): Promise<boolean>
  exportSave(json: string): Promise<SaveWriteResult>
  importSave(): Promise<SaveImportResult>
  /** Steamworks (sin Steam: STEAM_OFFLINE y los envíos no hacen nada). */
  steamStatus(): Promise<SteamStatusInfo>
  /** (L5·98) Con qué corre el juego. */
  systemInfo(): Promise<SystemInfo | null>
  steamUnlockAchievement(apiName: string): void
  steamSyncAchievements(apiNames: string[]): void
  steamSetRichPresence(presence: SteamRichPresence): void
  steamSetStats(stats: Record<string, number>): void
}
