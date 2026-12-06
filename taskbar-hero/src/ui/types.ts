import type { GameWorld } from '../game/GameWorld'
import type { Settings } from '../game/Settings'

/** Efectos secundarios que la UI no debe hacer por su cuenta (audio, IPC, guardado). */
export interface UiCallbacks {
  onSettingsChange(patch: Partial<Settings>): void
  onResetGame(): void
  playClick(): void
}

export interface Tab {
  readonly id: string
  readonly label: string
  readonly el: HTMLElement
  refresh(world: GameWorld): void
}
