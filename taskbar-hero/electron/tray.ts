import { Menu, Tray } from 'electron'
import { createTrayIcon } from './trayIcon'

export interface TrayActions {
  isPaused(): boolean
  togglePause(): void
  resetPosition(): void
  quit(): void
}

export class AppTray {
  private readonly tray: Tray

  constructor(private readonly actions: TrayActions) {
    this.tray = new Tray(createTrayIcon())
    this.tray.setToolTip('Taskbar Hero')
    this.refreshMenu()
  }

  refreshMenu(): void {
    const paused = this.actions.isPaused()
    const menu = Menu.buildFromTemplate([
      {
        label: paused ? 'Reanudar' : 'Pausar',
        click: () => {
          this.actions.togglePause()
          this.refreshMenu()
        },
      },
      { label: 'Reiniciar posición', click: () => this.actions.resetPosition() },
      { type: 'separator' },
      { label: 'Salir', click: () => this.actions.quit() },
    ])
    this.tray.setContextMenu(menu)
    this.tray.setToolTip(paused ? 'Taskbar Hero (pausado)' : 'Taskbar Hero')
  }

  destroy(): void {
    this.tray.destroy()
  }
}
