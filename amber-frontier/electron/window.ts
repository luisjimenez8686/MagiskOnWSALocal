import { BrowserWindow, type Rectangle } from 'electron'
import path from 'node:path'
import { DEFAULT_WINDOW_PREFS, windowHeight, type WindowPrefs } from '../shared/ipc'
import { targetDisplay } from './displayPrefs'

/**
 * Alto total de la ventana: franja de juego (96, 140, 175 o 210 px) + zona del panel
 * (280 px × escala de UI). La ventana nunca se redimensiona al abrir menús (evita parpadeos); la zona
 * superior es transparente y deja pasar los clics mientras no haya nada interactivo encima.
 */
let prefs: WindowPrefs = DEFAULT_WINDOW_PREFS

export function setWindowPrefs(next: WindowPrefs): boolean {
  const changed = next.strip !== prefs.strip || next.anchor !== prefs.anchor || next.uiScale !== prefs.uiScale || next.edge !== prefs.edge
  prefs = next
  return changed
}

export function windowPrefs(): WindowPrefs {
  return prefs
}

/**
 * Bounds sobre el borde superior de la barra de tareas del monitor elegido. (F6·46) Anclaje:
 * todo el ancho, mitad izquierda, centro (60 %) o mitad derecha.
 */
export function computeOverlayBounds(): Rectangle {
  const { workArea } = targetDisplay()
  const height = windowHeight(prefs)
  let x = workArea.x
  let width = workArea.width
  if (prefs.anchor === 'left' || prefs.anchor === 'right') {
    width = Math.max(640, Math.round(workArea.width / 2))
    if (prefs.anchor === 'right') x = workArea.x + workArea.width - width
  } else if (prefs.anchor === 'center') {
    width = Math.max(640, Math.round(workArea.width * 0.6))
    x = workArea.x + Math.round((workArea.width - width) / 2)
  }
  width = Math.min(width, workArea.width)
  // (L2·42) Arriba: pegada al borde superior del área de trabajo (la franja queda arriba y el panel debajo).
  const y = prefs.edge === 'top' ? workArea.y : workArea.y + workArea.height - height
  return { x, y, width, height }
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
    // No roba el foco al hacer clic en la franja; solo la Tableta lo pide, y mientras se usa (`setWindowKeyboard`).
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

/**
 * (L4·88) Con el foco la Tableta puede recibir texto (apodos, tareas, buscador) y atajos; sin él, la ventana vuelve a ser
 * transparente para el teclado. Al soltarlo, `blur()` se lo devuelve a la ventana de debajo.
 */
export function setWindowKeyboard(win: BrowserWindow, on: boolean): void {
  if (win.isDestroyed() || win.isFocusable() === on) return
  if (!on && win.isFocused()) win.blur()
  win.setFocusable(on)
  // Cambiar esto puede devolverla a la barra de tareas o quitarla de encima: se fija otra vez.
  win.setSkipTaskbar(true)
  win.setAlwaysOnTop(true, 'screen-saver')
  if (on) win.focus()
}

export function resetOverlayPosition(win: BrowserWindow): void {
  if (win.isDestroyed()) return
  win.setBounds(computeOverlayBounds())
  win.setAlwaysOnTop(true, 'screen-saver')
}
