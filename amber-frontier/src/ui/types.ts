import type { ExtraKeyStatus, SaveSlot, SteamStatusInfo } from '../../shared/ipc'
import type { SlotText } from '../platform/SaveStore'
import type { MusicScene } from '../game/audio/Themes'
import type { GameWorld } from '../game/GameWorld'
import type { PomoBell, Settings, WindowProfile } from '../game/Settings'
import type { TabId } from './tabIds'

/** Acciones que la Tableta pide a main.ts (la UI nunca toca guardado, audio ni Electron directamente). */
export interface UiActions {
  setSettings(patch: Partial<Settings>): void
  exportSave(): void
  importSave(): void
  exportCard(): void
  /** (F6·47) Postal del Santuario en PNG. */
  /** (L3·42) Abre el Modo Fotografía en el Santuario. */
  openPhoto(): void
  /** (L5·95) Guarda la escena tal cual, sin barras ni avisos. */
  cleanShot(): void
  exportPostcard(): void
  /** (L5·8) Recuerdo de la Reserva que se está visitando, en PNG. */
  exportVisitPostcard(): void
  /** (L2·43) Copiar la postal al portapapeles. */
  copyPostcard(): void
  /** (L5·57) Tira de Safari en PNG y al portapapeles. */
  exportStrip(img: HTMLCanvasElement): void
  copyStrip(img: HTMLCanvasElement): void
  /** (L5·99) Tarjeta de Resumen de Carrera, a un archivo o al portapapeles. */
  exportCareer(img: HTMLCanvasElement): void
  copyCareer(img: HTMLCanvasElement): void
  /** (F6·44) Se abrió la Tableta (paso 1 del tutorial). */
  tabletOpened(): void
  copyCard(): void
  /** (Extra·5) Salta a otra pestaña y, si se indica, a una de sus secciones (`data-anchor`). */
  showTab(id: TabId, anchor?: string): void
  /** Pieza o pista que suena ('' en silencio). */
  nowPlaying(): string
  /** (L4·81) Gramola: ¿suena la música? y pausar o seguir. */
  musicOn(): boolean
  toggleMusic(): void
  /** (L5·85) Pasa a otra de las favoritas. */
  turnFavourite(d: 1 | -1): void
  /** Pieza que toca ahora mismo (la del lugar, en «Dinámico»). */
  musicScene(): MusicScene
  /** (L4·83/86) Sonido propio de la interfaz: pasar de pestaña o probar una campana. */
  uiSound(name: 'tab' | PomoBell): void
  pickMusic(): void
  /** (L3·38) Perfil rápido de ventana (repinta la pestaña). */
  applyProfile(id: WindowProfile): void
  /** (L3·39) Alimentación y si el ahorro está actuando. */
  power(): { battery: boolean; saving: boolean }
  /** (L3·37) false = el atajo del Modo Reunión lo usa otra aplicación. */
  meetingKeyFree(): boolean
  duckKeyFree(): boolean
  /** (L5·77) Lo mismo con los del Pomodoro y la postal. */
  extraKeysFree(): ExtraKeyStatus
  /** (L5·79) Guarda el diario de enfoque en `.csv`. */
  exportFocus(): void
  /** Guarda la partida ahora (algo que no debe volver a salir). */
  save(): void
  steamStatus(): SteamStatusInfo
  /** (L5·98) Resumen técnico para soporte, sin datos personales. */
  diagnostic(): Promise<string>
  /** ¿Corre dentro de Electron? (archivos, Steam, inicio con Windows). */
  readonly desktop: boolean
  /** (L5·92) Las tres partidas: lo que hay en cada una (la abierta, tal como está ahora), cuál está abierta, abrir otra y vaciar. */
  slots(): Promise<SlotText[]>
  slot(): SaveSlot
  openSlot(slot: SaveSlot): void
  clearSlot(slot: SaveSlot): Promise<void>
  /** (L5·10) Vuelve a leer `packs/`, y abre esa carpeta. */
  reloadPacks(): Promise<void>
  openPacks(): void
}

export interface TabContext {
  world: GameWorld
  actions: UiActions
}

/** Pinta la pestaña en `root` y devuelve su actualizador (4 Hz con el panel abierto). */
export type TabRender = (root: HTMLElement, c: TabContext) => () => void
