import { Menu, Tray } from 'electron'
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
      { label: paused ? 'Reanudar' : 'Pausar', click: () => a.togglePause() },
      { label: 'Silenciar audio', type: 'checkbox', checked: a.isMuted(), click: () => a.toggleMute() },
      { label: 'Pausar/Reanudar música', click: () => a.toggleMusic() },
      { label: a.isHidden() ? 'Mostrar (Ctrl+Shift+H)' : 'Ocultar (Ctrl+Shift+H)', click: () => a.toggleHidden() },
      { label: 'Reiniciar posición', click: () => a.resetPosition() },
      {
        label: 'Cambiar Monitor',
        submenu: a.displays().map((d) => ({
          label: d.label,
          type: 'radio' as const,
          checked: d.selected,
          click: () => a.selectDisplay(d.id),
        })),
      },
      ...(a.openDevTools ? [{ label: 'Abrir DevTools', click: a.openDevTools }] : []),
      { type: 'separator' },
      { label: 'Salir', click: () => a.quit() },
    ])
    this.tray.setContextMenu(menu)
    this.tray.setToolTip(paused ? 'Taskbar Hero (pausado)' : 'Taskbar Hero')
  }

  destroy(): void {
    this.tray.destroy()
  }
}
