import { BrowserWindow, type Rectangle } from 'electron'
import path from 'node:path'
import { targetDisplay } from './displayPrefs'

/**
 * Alto total de la ventana: 140 px de juego + 280 px reservados para el panel desplegable.
 * La ventana nunca se redimensiona al abrir menús (evita parpadeos); la zona superior es
 * transparente y deja pasar los clics mientras no haya nada interactivo encima.
 */
export const WINDOW_HEIGHT = 420

/**
 * Calcula los bounds para que la ventana ocupe todo el ancho del área de trabajo
 * y quede apoyada exactamente sobre el borde superior de la barra de tareas.
 */
export function computeOverlayBounds(): Rectangle {
  // Monitor elegido en la bandeja ("Cambiar Monitor"), o el principal.
  const { workArea } = targetDisplay()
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
      // Los efectos de sonido no requieren un clic previo.
      autoplayPolicy: 'no-user-gesture-required',
      // La simulación sigue (a baja frecuencia) con la ventana oculta por la tecla del jefe.
      backgroundThrottling: false,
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
