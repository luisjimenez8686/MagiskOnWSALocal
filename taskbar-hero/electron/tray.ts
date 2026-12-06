import { Menu, Tray } from 'electron'
import { createTrayIcon } from './trayIcon'

export interface TrayActions {
  isPaused(): boolean
  isMuted(): boolean
  togglePause(): void
  toggleMute(): void
  resetPosition(): void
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
      { label: 'Reiniciar posición', click: () => a.resetPosition() },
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
