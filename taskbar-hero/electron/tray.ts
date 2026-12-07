import { Menu, Tray } from 'electron'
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
    this.refreshMenu()
  }

  refreshMenu(): void {
    const a = this.actions
    const paused = a.isPaused()
    const menu = Menu.buildFromTemplate([
      { label: paused ? t('tray.resume') : t('tray.pause'), click: () => a.togglePause() },
      { label: t('tray.mute'), type: 'checkbox', checked: a.isMuted(), click: () => a.toggleMute() },
      { label: t('tray.music'), click: () => a.toggleMusic() },
      { label: a.isHidden() ? t('tray.show') : t('tray.hide'), click: () => a.toggleHidden() },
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
