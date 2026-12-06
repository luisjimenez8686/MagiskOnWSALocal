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
} as const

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
}
