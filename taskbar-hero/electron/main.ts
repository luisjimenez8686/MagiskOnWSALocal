import { app, BrowserWindow, ipcMain, screen } from 'electron'
import path from 'node:path'
import { IpcChannel, type MainSettings } from '../shared/ipc'
import { isLocale, localeFromSystem, setLocale } from '../src/i18n'
import { ActivityTracker } from './activityTracker'
import { registerBossKey, unregisterBossKey } from './bossKey'
import { registerCardExport } from './cardExport'
import { registerMusicFiles } from './musicFiles'
import { registerSaveStorage } from './saveStorage'
import { initSteam, registerSteamIpc, steamService } from './steamService'
import { displayLabel, loadDisplayPreference, setDisplayPreference, targetDisplay } from './displayPrefs'
import { AppTray } from './tray'
import { TwitchChat } from './twitchChat'
import { createOverlayWindow, resetOverlayPosition } from './window'

let overlay: BrowserWindow | null = null
let tray: AppTray | null = null
let paused = false
let interactive = false
const settings: MainSettings = { muted: false, activityEnabled: true, openAtLogin: false, locale: 'es' }

// Una sola instancia: el overlay no debe duplicarse.
if (!app.requestSingleInstanceLock()) {
  app.quit()
}

const twitch = new TwitchChat(
  (status) => {
    if (overlay && !overlay.isDestroyed()) overlay.webContents.send(IpcChannel.TwitchStatus, status)
  },
  (cmd) => {
    if (!paused && overlay && !overlay.isDestroyed()) overlay.webContents.send(IpcChannel.TwitchCommand, cmd)
  },
)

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
  return (
    typeof o['muted'] === 'boolean' &&
    typeof o['activityEnabled'] === 'boolean' &&
    typeof o['openAtLogin'] === 'boolean' &&
    isLocale(o['locale'])
  )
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
    setLocale(settings.locale)
    tray?.refreshMenu()
  })

  ipcMain.on(IpcChannel.TwitchConnect, (event, channel: unknown) => {
    if (!overlay || event.sender !== overlay.webContents || typeof channel !== 'string') return
    twitch.connect(channel.slice(0, 40))
  })

  ipcMain.on(IpcChannel.TwitchDisconnect, (event) => {
    if (!overlay || event.sender !== overlay.webContents) return
    twitch.disconnect()
  })

  registerCardExport(() => overlay)
  registerMusicFiles(() => overlay)
  registerSaveStorage(() => overlay)
  registerSteamIpc(() => overlay)
}

function setHidden(hidden: boolean): void {
  if (!overlay || overlay.isDestroyed()) return
  if (hidden) {
    setInteractive(false)
    overlay.hide()
  } else {
    overlay.showInactive()
    overlay.setAlwaysOnTop(true, 'screen-saver')
  }
  notifyHidden(hidden)
}

/** Avisa al renderer (con backgroundThrottling desactivado la página no detecta que está oculta). */
function notifyHidden(hidden: boolean): void {
  if (overlay && !overlay.isDestroyed()) overlay.webContents.send(IpcChannel.SetHidden, hidden)
  tray?.refreshMenu()
}

function loadRenderer(win: BrowserWindow): void {
  const devServerUrl = process.env['VITE_DEV_SERVER_URL']
  if (devServerUrl) void win.loadURL(devServerUrl)
  else void win.loadFile(path.join(__dirname, '../dist/index.html'))
}

function createApp(): void {
  // Hasta que el renderer envíe el idioma elegido, el del sistema.
  settings.locale = localeFromSystem(app.getLocale())
  setLocale(settings.locale)
  loadDisplayPreference()
  // Steam antes de la ventana: así el primer `loadSave` ya puede comparar con Steam Cloud. Sin Steam, offline silencioso.
  initSteam()
  overlay = createOverlayWindow()
  loadRenderer(overlay)

  overlay.webContents.on('did-finish-load', () => {
    // Si el renderer se recarga, el click-through vuelve al estado seguro por defecto.
    interactive = true
    setInteractive(false)
    overlay?.webContents.send(IpcChannel.SetPaused, paused)
    overlay?.webContents.send(IpcChannel.TwitchStatus, twitch.current)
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
    toggleMusic: () => {
      overlay?.webContents.send(IpcChannel.MusicToggle)
    },
    resetPosition: () => {
      if (overlay) resetOverlayPosition(overlay)
    },
    isHidden: () => overlay !== null && !overlay.isVisible(),
    toggleHidden: () => setHidden(overlay?.isVisible() === true),
    displays: () => {
      const current = targetDisplay().id
      return screen.getAllDisplays().map((d, i) => ({ id: d.id, label: displayLabel(d, i), selected: d.id === current }))
    },
    selectDisplay: (id) => {
      setDisplayPreference(id)
      if (overlay) resetOverlayPosition(overlay)
      tray?.refreshMenu()
    },
    openDevTools: app.isPackaged ? null : () => overlay?.webContents.openDevTools({ mode: 'detach' }),
    quit: () => app.quit(),
  })

  // Si cambia la resolución o la barra de tareas, recolocamos la ventana.
  const reposition = (): void => {
    if (overlay) resetOverlayPosition(overlay)
    tray?.refreshMenu()
  }

  // Tecla del jefe: Ctrl+Shift+H oculta/muestra sin pausar la simulación.
  if (!registerBossKey(() => overlay, (hidden) => {
    if (hidden) setInteractive(false)
    notifyHidden(hidden)
  })) {
    console.warn('[boss-key] Ctrl+Shift+H ya está en uso por otra aplicación')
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

app.on('will-quit', () => {
  unregisterBossKey()
})

app.on('before-quit', () => {
  steamService.clearRichPresence()
  twitch.disconnect(false)
  activity.stop()
  tray?.destroy()
  tray = null
})
