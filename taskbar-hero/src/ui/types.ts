import type { GameWorld } from '../game/GameWorld'
import type { Settings } from '../game/Settings'
import type { SteamStatusInfo, TwitchStatus } from '../../shared/ipc'
import type { TranslationKey } from '../i18n'
import type { ClassId } from '../game/classes/ClassRegistry'
import type { SpriteSheet } from '../render/sprites/AssetLoader'

/** Control de la conexión de Twitch (null en el navegador, sin Electron). */
export interface TwitchControl {
  connect(channel: string): void
  disconnect(): void
  status(): TwitchStatus
}

/** Efectos secundarios que la UI no debe hacer por su cuenta (audio, IPC, guardado). */
export interface UiCallbacks {
  onSettingsChange(patch: Partial<Settings>): void
  onResetGame(): void
  playClick(): void
  openStatsCard(): void
  /** Pergamino del día (resumen exportable de hoy). */
  openDayScroll(): void
  /** Abre un acto de la Crónica del Reino en el diálogo. */
  openStory(actId: string): void
  twitch: TwitchControl | null
  /** Importar audios locales (null en el navegador, sin Electron). */
  addMusicFiles: (() => Promise<void>) | null
  /** Exportar una copia `.json` (diálogo nativo en escritorio, descarga en el navegador). */
  exportSave(): Promise<SaveTransferResult>
  /** Elegir un `.json`, validarlo, reemplazar la partida y recargar. La UI ya pidió confirmación. */
  importSave(): Promise<SaveTransferResult>
  /** Estado de Steam y Steam Cloud (offline en el navegador o sin Steam). */
  steamStatus(): SteamStatusInfo
  /** Hoja Paper-Doll del héroe con su equipo (misma caché que el Renderer) para la vista previa. */
  heroPreview(classId: ClassId): SpriteSheet
}

export type SaveTransferResult = 'exported' | 'imported' | 'canceled' | 'invalid' | 'error'

export interface Tab {
  readonly id: string
  /** Nombre de la pestaña (traducible). */
  readonly labelKey: TranslationKey
  readonly el: HTMLElement
  refresh(world: GameWorld): void
}
