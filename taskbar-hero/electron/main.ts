import { app, BrowserWindow, ipcMain, screen } from 'electron'
import path from 'node:path'
import { IpcChannel } from '../shared/ipc'
import { AppTray } from './tray'
import { createOverlayWindow, resetOverlayPosition } from './window'

let overlay: BrowserWindow | null = null
let tray: AppTray | null = null
let paused = false
let interactive = false

// Una sola instancia: el overlay no debe duplicarse.
if (!app.requestSingleInstanceLock()) {
  app.quit()
}

function setInteractive(next: boolean): void {
  if (!overlay || overlay.isDestroyed() || next === interactive) return
  interactive = next
  if (next) {
    overlay.setIgnoreMouseEvents(false)
  } else {
    overlay.setIgnoreMouseEvents(true, { forward: true })
  }
}

function setPaused(next: boolean): void {
  paused = next
  // Pausado = nada debe capturar clics.
  if (paused) setInteractive(false)
  overlay?.webContents.send(IpcChannel.SetPaused, paused)
  tray?.refreshMenu()
}

function registerIpc(): void {
  ipcMain.on(IpcChannel.SetInteractive, (event, value: unknown) => {
    // Solo aceptamos mensajes de nuestra propia ventana y con payload válido.
    if (!overlay || event.sender !== overlay.webContents || typeof value !== 'boolean') return
    setInteractive(value && !paused)
  })
}

function loadRenderer(win: BrowserWindow): void {
  const devServerUrl = process.env['VITE_DEV_SERVER_URL']
  if (devServerUrl) {
    void win.loadURL(devServerUrl)
  } else {
    void win.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

function createApp(): void {
  overlay = createOverlayWindow()
  loadRenderer(overlay)

  overlay.webContents.on('did-finish-load', () => {
    // Si el renderer se recarga, el estado de click-through vuelve al seguro por defecto.
    interactive = true
    setInteractive(false)
    overlay?.webContents.send(IpcChannel.SetPaused, paused)
  })

  overlay.on('closed', () => {
    overlay = null
  })

  tray = new AppTray({
    isPaused: () => paused,
    togglePause: () => setPaused(!paused),
    resetPosition: () => {
      if (overlay) resetOverlayPosition(overlay)
    },
    quit: () => app.quit(),
  })

  // Si cambia la resolución o la barra de tareas, recolocamos la ventana.
  const reposition = (): void => {
    if (overlay) resetOverlayPosition(overlay)
  }
  screen.on('display-metrics-changed', reposition)
  screen.on('display-added', reposition)
  screen.on('display-removed', reposition)
}

registerIpc()

void app.whenReady().then(createApp)

app.on('second-instance', () => {
  if (overlay) resetOverlayPosition(overlay)
})

// Es una app de bandeja: cerrar la ventana no debe dejar un proceso huérfano sin UI.
app.on('window-all-closed', () => {
  app.quit()
})

app.on('before-quit', () => {
  tray?.destroy()
  tray = null
})
