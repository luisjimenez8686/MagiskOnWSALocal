/**
 * Contrato IPC entre el proceso principal (electron/) y el renderer (src/).
 * Solo constantes y tipos: nada de lógica aquí.
 */
export const IpcChannel = {
  /** renderer → main: el cursor entró/salió de un área interactiva. Payload: boolean */
  SetInteractive: 'window:set-interactive',
  /** main → renderer: pausar o reanudar el juego. Payload: boolean (true = pausado) */
  SetPaused: 'game:set-paused',
} as const

export type IpcChannelName = (typeof IpcChannel)[keyof typeof IpcChannel]

/** API que el preload expone en `window.taskbarHero`. */
export interface TaskbarHeroApi {
  setInteractive(interactive: boolean): void
  /** Registra un listener de pausa. Devuelve una función para desuscribirse. */
  onSetPaused(listener: (paused: boolean) => void): () => void
}
