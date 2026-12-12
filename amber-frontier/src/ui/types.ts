import type { SteamStatusInfo } from '../../shared/ipc'
import type { GameWorld } from '../game/GameWorld'
import type { Settings } from '../game/Settings'

/** Acciones que la Tableta pide a main.ts (la UI nunca toca guardado, audio ni Electron directamente). */
export interface UiActions {
  setSettings(patch: Partial<Settings>): void
  exportSave(): void
  importSave(): void
  exportCard(): void
  copyCard(): void
  pickMusic(): void
  steamStatus(): SteamStatusInfo
  /** ¿Corre dentro de Electron? (archivos, Steam, inicio con Windows). */
  readonly desktop: boolean
}

export interface TabContext {
  world: GameWorld
  actions: UiActions
}

/** Pinta la pestaña en `root` y devuelve su actualizador (4 Hz con el panel abierto). */
export type TabRender = (root: HTMLElement, c: TabContext) => () => void
