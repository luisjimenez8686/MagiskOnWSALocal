import { Menu, Tray } from 'electron'
import { STRIP_HEIGHTS, STRIP_SIZES, WINDOW_ANCHORS, WINDOW_EDGES, type StripSize, type WindowAnchor, type WindowEdge } from '../shared/ipc'
import { t } from '../src/i18n'
import { createTrayIcon } from './trayIcon'

export interface DisplayOption {
  id: number
  label: string
  selected: boolean
}

export interface TrayActions {
  isPaused(): boolean
  isMuted(): boolean
  togglePause(): void
  toggleMute(): void
  /** Pausar/Reanudar la música (lo decide el renderer). */
  toggleMusic(): void
  resetPosition(): void
  isHidden(): boolean
  toggleHidden(): void
  /** (F6·45/46) Vista Foco, tamaño de la franja, anclaje y ocultar con pantalla completa. */
  isFocusView(): boolean
  toggleFocusView(): void
  strip(): StripSize
  setStrip(s: StripSize): void
  anchor(): WindowAnchor
  setAnchor(a: WindowAnchor): void
  isAutoHide(): boolean
  /** (L2·40/42) Diorama Pacífico y borde superior/inferior. */
  isPeaceful(): boolean
  togglePeaceful(): void
  /** (L3·37) Modo Reunión y texto de su atajo. */
  isMeeting(): boolean
  toggleMeeting(): void
  meetingKey(): string
  /** (L5·9) Sonido al 20 % y texto de su atajo. */
  isDucked(): boolean
  toggleDucked(): void
  duckKey(): string
  edge(): WindowEdge
  setEdge(e: WindowEdge): void
  toggleAutoHide(): void
  displays(): DisplayOption[]
  selectDisplay(id: number): void
  /** Solo en desarrollo: abrir DevTools para inspeccionar (p. ej. localStorage). */
  openDevTools: (() => void) | null
  quit(): void
}

export class AppTray {
  private readonly tray: Tray

  constructor(private readonly actions: TrayActions) {
    this.tray = new Tray(createTrayIcon())
    // Un clic normal: si el juego no está a la vista, lo devuelve; si lo está, el menú.
    this.tray.on('click', () => {
      if (this.actions.isHidden()) this.actions.toggleHidden()
      else this.tray.popUpContextMenu()
    })
    this.refreshMenu()
  }

  refreshMenu(): void {
    const a = this.actions
    const paused = a.isPaused()
    const menu = Menu.buildFromTemplate([
      { label: paused ? t('tray.resume') : t('tray.pause'), click: () => a.togglePause() },
      { label: a.meetingKey() ? `${t('tray.meeting')} (${a.meetingKey()})` : t('tray.meeting'), type: 'checkbox', checked: a.isMeeting(), click: () => a.toggleMeeting() },
      { label: t('tray.mute'), type: 'checkbox', checked: a.isMuted(), click: () => a.toggleMute() },
      { label: a.duckKey() ? `${t('tray.duck')} (${a.duckKey()})` : t('tray.duck'), type: 'checkbox', checked: a.isDucked(), click: () => a.toggleDucked() },
      { label: t('tray.music'), click: () => a.toggleMusic() },
      { label: a.isHidden() ? t('tray.show') : t('tray.hide'), click: () => a.toggleHidden() },
      { type: 'separator' },
      { label: t('tray.focusView'), type: 'checkbox', checked: a.isFocusView(), click: () => a.toggleFocusView() },
      {
        label: t('tray.strip'),
        submenu: STRIP_SIZES.map((id) => ({
          label: `${t(`strip.${id}`)} (${STRIP_HEIGHTS[id]} px)`,
          type: 'radio' as const,
          checked: a.strip() === id,
          click: () => a.setStrip(id),
        })),
      },
      { label: t('tray.autoHide'), type: 'checkbox', checked: a.isAutoHide(), click: () => a.toggleAutoHide() },
      { label: t('tray.peaceful'), type: 'checkbox', checked: a.isPeaceful(), click: () => a.togglePeaceful() },
      {
        label: t('tray.edge'),
        submenu: WINDOW_EDGES.map((id) => ({
          label: t(`tray.edge.${id}`),
          type: 'radio' as const,
          checked: a.edge() === id,
          click: () => a.setEdge(id),
        })),
      },
      {
        label: t('tray.anchor'),
        submenu: WINDOW_ANCHORS.map((id) => ({
          label: t(`tray.anchor.${id}`),
          type: 'radio' as const,
          checked: a.anchor() === id,
          click: () => a.setAnchor(id),
        })),
      },
      { label: t('tray.resetPosition'), click: () => a.resetPosition() },
      {
        label: t('tray.monitor'),
        submenu: a.displays().map((d) => ({
          label: d.label,
          type: 'radio' as const,
          checked: d.selected,
          click: () => a.selectDisplay(d.id),
        })),
      },
      ...(a.openDevTools ? [{ label: t('tray.devTools'), click: a.openDevTools }] : []),
      { type: 'separator' },
      { label: t('tray.quit'), click: () => a.quit() },
    ])
    this.tray.setContextMenu(menu)
    this.tray.setToolTip(paused ? t('tray.tooltipPaused') : t('tray.tooltip'))
  }

  destroy(): void {
    this.tray.destroy()
  }
}
