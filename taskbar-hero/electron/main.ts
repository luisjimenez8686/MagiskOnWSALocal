import { app, BrowserWindow, ipcMain, screen } from 'electron'
import path from 'node:path'
import { IpcChannel, type MainSettings } from '../shared/ipc'
import { ActivityTracker } from './activityTracker'
import { AppTray } from './tray'
import { createOverlayWindow, resetOverlayPosition } from './window'

let overlay: BrowserWindow | null = null
let tray: AppTray | null = null
let paused = false
let interactive = false
const settings: MainSettings = { muted: false, activityEnabled: true, openAtLogin: false }

// Una sola instancia: el overlay no debe duplicarse.
if (!app.requestSingleInstanceLock()) {
  app.quit()
}

const activity = new ActivityTracker(() => {
  if (!paused) overlay?.webContents.send(IpcChannel.ActivityPulse)
})

function setInteractive(next: boolean): void {
  if (!overlay || overlay.isDestroyed() || next === interactive) return
  interactive = next
  if (next) overlay.setIgnoreMouseEvents(false)
  else overlay.setIgnoreMouseEvents(true, { forward: true })
}

function setPaused(next: boolean): void {
  paused = next
  // Pausado = nada debe capturar clics.
  if (paused) setInteractive(false)
  overlay?.webContents.send(IpcChannel.SetPaused, paused)
  tray?.refreshMenu()
}

/** Iniciar con Windows. En el .exe portable se registra el ejecutable real, no el temporal. */
function applyOpenAtLogin(openAtLogin: boolean): void {
  if (!app.isPackaged) return // en desarrollo registraría electron.exe
  const portable = process.env['PORTABLE_EXECUTABLE_FILE']
  app.setLoginItemSettings(portable ? { openAtLogin, path: portable } : { openAtLogin })
}

function isMainSettings(v: unknown): v is MainSettings {
  if (typeof v !== 'object' || v === null) return false
  const o = v as Record<string, unknown>
  return typeof o['muted'] === 'boolean' && typeof o['activityEnabled'] === 'boolean' && typeof o['openAtLogin'] === 'boolean'
}

function registerIpc(): void {
  // Solo aceptamos mensajes de nuestra propia ventana y con payload válido.
  ipcMain.on(IpcChannel.SetInteractive, (event, value: unknown) => {
    if (!overlay || event.sender !== overlay.webContents || typeof value !== 'boolean') return
    setInteractive(value && !paused)
  })

  ipcMain.on(IpcChannel.SyncSettings, (event, value: unknown) => {
    if (!overlay || event.sender !== overlay.webContents || !isMainSettings(value)) return
    const loginChanged = value.openAtLogin !== settings.openAtLogin
    Object.assign(settings, value)
    activity.setEnabled(settings.activityEnabled)
    if (loginChanged) applyOpenAtLogin(settings.openAtLogin)
    tray?.refreshMenu()
  })
}

function loadRenderer(win: BrowserWindow): void {
  const devServerUrl = process.env['VITE_DEV_SERVER_URL']
  if (devServerUrl) void win.loadURL(devServerUrl)
  else void win.loadFile(path.join(__dirname, '../dist/index.html'))
}

function createApp(): void {
  overlay = createOverlayWindow()
  loadRenderer(overlay)

  overlay.webContents.on('did-finish-load', () => {
    // Si el renderer se recarga, el click-through vuelve al estado seguro por defecto.
    interactive = true
    setInteractive(false)
    overlay?.webContents.send(IpcChannel.SetPaused, paused)
  })

  overlay.on('closed', () => {
    overlay = null
  })

  tray = new AppTray({
    isPaused: () => paused,
    isMuted: () => settings.muted,
    togglePause: () => setPaused(!paused),
    toggleMute: () => {
      settings.muted = !settings.muted
      // El renderer es la fuente de verdad: aplica, guarda y nos devuelve el estado por SyncSettings.
      overlay?.webContents.send(IpcChannel.SetMuted, settings.muted)
      tray?.refreshMenu()
    },
    resetPosition: () => {
      if (overlay) resetOverlayPosition(overlay)
    },
    openDevTools: app.isPackaged ? null : () => overlay?.webContents.openDevTools({ mode: 'detach' }),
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

app.on('window-all-closed', () => {
  app.quit()
})

app.on('before-quit', () => {
  activity.stop()
  tray?.destroy()
  tray = null
})
