import { BrowserWindow, screen, type Rectangle } from 'electron'
import path from 'node:path'

export const WINDOW_HEIGHT = 140

/**
 * Calcula los bounds para que la ventana ocupe todo el ancho del área de trabajo
 * y quede apoyada exactamente sobre el borde superior de la barra de tareas.
 */
export function computeOverlayBounds(): Rectangle {
  const { workArea } = screen.getPrimaryDisplay()
  return {
    x: workArea.x,
    y: workArea.y + workArea.height - WINDOW_HEIGHT,
    width: workArea.width,
    height: WINDOW_HEIGHT,
  }
}

export function createOverlayWindow(): BrowserWindow {
  const win = new BrowserWindow({
    ...computeOverlayBounds(),
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    alwaysOnTop: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    // No roba el foco al usuario cuando hace clic en el héroe.
    focusable: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  })

  win.setAlwaysOnTop(true, 'screen-saver')
  win.setVisibleOnAllWorkspaces(true)
  // Click-through por defecto: los clics pasan a Windows; los movimientos se reenvían al renderer.
  win.setIgnoreMouseEvents(true, { forward: true })

  win.once('ready-to-show', () => win.showInactive())

  return win
}

export function resetOverlayPosition(win: BrowserWindow): void {
  if (win.isDestroyed()) return
  win.setBounds(computeOverlayBounds())
  win.setAlwaysOnTop(true, 'screen-saver')
}
