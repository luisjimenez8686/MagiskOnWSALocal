import { app, BrowserWindow, ipcMain, screen } from 'electron'
import path from 'node:path'
import { activeShotKey, DEFAULT_WINDOW_PREFS, IpcChannel, duckKeyLabel, isWindowAction, meetingKeyLabel, sanitizeWindowPrefs, type ExtraKeyStatus, type MainSettings, type TrayPref } from '../shared/ipc'
import { isLocale, localeFromSystem, setLocale } from '../src/i18n'
import { ActivityTracker } from './activityTracker'
import { registerBossKey, unregisterBossKey } from './bossKey'
import { registerCardExport } from './cardExport'
import { registerCosmeticPacks } from './cosmeticPacks'
import { registerCsvExport } from './csvExport'
import { CursorWatch } from './cursorWatch'
import { setDuckKey, setMeetingKey, setPomoKey, setShotKey } from './meetingKey'
import { registerMusicFiles } from './musicFiles'
import { notifyPomodoroDone, registerPowerWatch } from './power'
import { registerPresence } from './presence'
import { registerSaveStorage } from './saveStorage'
import { initSteam, registerSteamIpc, steamService } from './steamService'
import { displayLabel, loadDisplayPreference, setDisplayPreference, targetDisplay } from './displayPrefs'
import { FullscreenWatch } from './fullscreenWatch'
import { registerSystemInfo } from './systemInfo'
import { AppTray } from './tray'
import { createOverlayWindow, minimizeOverlay, overlayShown, resetOverlayPosition, revealOverlay, settleOverlay, setWindowPrefs, windowPrefs, setWindowKeyboard } from './window'

let overlay: BrowserWindow | null = null
let tray: AppTray | null = null
let paused = false
let stopPresence: (() => void) | null = null
let interactive = false
const settings: MainSettings = { muted: false, activityEnabled: true, openAtLogin: false, locale: 'es', window: DEFAULT_WINDOW_PREFS }
/** (F6·46) La ventana se ocultó sola porque otra app está a pantalla completa. */
let autoHidden = false
/** (L5·77) Si los atajos del Pomodoro y de la postal están libres. */
let extraKeys: ExtraKeyStatus = { pomo: true, shot: true }
/** Lo mismo con los del Modo Reunión y «Atenuar al 20 %». */
const keys = { meeting: true, duck: true }
/** (L5·92) El renderer se ha recargado y aún no ha mandado sus ajustes. */
let fresh = false
const fullscreen = new FullscreenWatch((fs) => {
  if (!overlay || overlay.isDestroyed()) return
  if (fs && overlayShown(overlay)) {
    autoHidden = true
    setInteractive(false)
    overlay.hide()
    notifyHidden(true)
  } else if (!fs && autoHidden) {
    autoHidden = false
    overlay.showInactive()
    overlay.setAlwaysOnTop(true, 'screen-saver')
    notifyHidden(false)
  }
})

/** Cambio desde la bandeja: lo aplica y guarda el renderer, que lo devuelve por SyncSettings. */
function sendTrayPref(pref: TrayPref): void {
  overlay?.webContents.send(IpcChannel.TrayPref, pref)
}

/** Un atajo global: solo se dice que se pulsó. */
function sendKey(channel: typeof IpcChannel.PomodoroKey | typeof IpcChannel.ShotKey): void {
  if (!paused && overlay && !overlay.isDestroyed()) overlay.webContents.send(channel)
}

// Una sola instancia: el overlay no debe duplicarse.
if (!app.requestSingleInstanceLock()) {
  app.quit()
}

const activity = new ActivityTracker(() => {
  if (!paused) overlay?.webContents.send(IpcChannel.ActivityPulse)
})

/** Dónde está el ratón sobre la ventana, por si los movimientos reenviados no llegan. */
const cursor = new CursorWatch(() => overlay, () => interactive)

function setInteractive(next: boolean): void {
  if (!overlay || overlay.isDestroyed() || next === interactive) return
  interactive = next
  cursor.again()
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
    isLocale(o['locale']) &&
    typeof o['window'] === 'object' &&
    o['window'] !== null
  )
}

function registerIpc(): void {
  // Solo aceptamos mensajes de nuestra propia ventana y con payload válido.
  ipcMain.on(IpcChannel.SetInteractive, (event, value: unknown) => {
    if (!overlay || event.sender !== overlay.webContents || typeof value !== 'boolean') return
    setInteractive(value && !paused)
  })

  // (L4·88) Teclado para la Tableta: solo mientras se usa, y nunca con el juego oculto o en pausa.
  ipcMain.on(IpcChannel.SetKeyboard, (event, value: unknown) => {
    if (!overlay || event.sender !== overlay.webContents || typeof value !== 'boolean') return
    setWindowKeyboard(overlay, value && !paused && overlayShown(overlay))
  })

  // Los botones de ventana. Al cerrar, el renderer guarda la partida antes de irse (beforeunload).
  ipcMain.on(IpcChannel.WindowAction, (event, value: unknown) => {
    if (!overlay || event.sender !== overlay.webContents || !isWindowAction(value)) return
    if (value === 'close') app.quit()
    else {
      setInteractive(false)
      minimizeOverlay(overlay)
    }
  })

  ipcMain.on(IpcChannel.SyncSettings, (event, value: unknown) => {
    if (!overlay || event.sender !== overlay.webContents || !isMainSettings(value)) return
    const loginChanged = value.openAtLogin !== settings.openAtLogin
    Object.assign(settings, value)
    settings.window = sanitizeWindowPrefs(value.window)
    if (setWindowPrefs(settings.window) && overlay) resetOverlayPosition(overlay)
    fullscreen.setEnabled(settings.window.autoHideFullscreen)
    activity.setEnabled(settings.activityEnabled)
    // (L3·37) El atajo solo pide el cambio: lo aplica y guarda el renderer.
    const keyOk = setMeetingKey(settings.window.meetingKey, () => sendTrayPref({ kind: 'meeting', value: !windowPrefs().meeting }))
    if (keyOk !== null) {
      keys.meeting = keyOk
      overlay.webContents.send(IpcChannel.MeetingKeyStatus, keyOk)
    }
    const duckOk = setDuckKey(settings.window.duckKey, () => sendTrayPref({ kind: 'ducked', value: !windowPrefs().ducked }))
    if (duckOk !== null) {
      keys.duck = duckOk
      overlay.webContents.send(IpcChannel.DuckKeyStatus, duckOk)
    }
    // (L5·77) En pausa no hay nada que iniciar ni que fotografiar.
    const pomoOk = setPomoKey(settings.window.pomoKey, () => sendKey(IpcChannel.PomodoroKey))
    const shotOk = setShotKey(activeShotKey(settings.window), () => sendKey(IpcChannel.ShotKey))
    if (pomoOk !== null || shotOk !== null) {
      extraKeys = { pomo: pomoOk ?? extraKeys.pomo, shot: shotOk ?? extraKeys.shot }
      overlay.webContents.send(IpcChannel.ExtraKeyStatus, extraKeys)
    }
    // (L5·92) Se abrió otra partida: el renderer es nuevo y no sabe qué atajos estaban ocupados.
    if (fresh) {
      fresh = false
      if (!keys.meeting) overlay.webContents.send(IpcChannel.MeetingKeyStatus, false)
      if (!keys.duck) overlay.webContents.send(IpcChannel.DuckKeyStatus, false)
      if (!extraKeys.pomo || !extraKeys.shot) overlay.webContents.send(IpcChannel.ExtraKeyStatus, extraKeys)
    }
    if (loginChanged) applyOpenAtLogin(settings.openAtLogin)
    setLocale(settings.locale)
    tray?.refreshMenu()
  })

  // (L3·40) Solo si la ocultó el jugador (Ctrl+Shift+H o bandeja), nunca por pantalla completa ni en una reunión ni con el Modo Streamer (L5·95).
  ipcMain.on(IpcChannel.PomodoroNotify, (event) => {
    if (!overlay || event.sender !== overlay.webContents || overlayShown(overlay) || autoHidden || settings.window.meeting || settings.window.streamer) return
    notifyPomodoroDone(() => setHidden(false))
  })

  registerCardExport(() => overlay, () => settings.window.streamer)
  registerCsvExport(() => overlay)
  registerMusicFiles(() => overlay)
  registerCosmeticPacks(() => overlay)
  registerSaveStorage(() => overlay)
  registerSteamIpc(() => overlay)
}

function setHidden(hidden: boolean): void {
  if (!overlay || overlay.isDestroyed()) return
  if (hidden) {
    setInteractive(false)
    setWindowKeyboard(overlay, false)
    overlay.hide()
  } else revealOverlay(overlay)
  notifyHidden(hidden)
}

/** Avisa al renderer (con backgroundThrottling desactivado la página no detecta que está oculta). */
function notifyHidden(hidden: boolean): void {
  if (overlay && !overlay.isDestroyed()) overlay.webContents.send(IpcChannel.SetHidden, hidden)
  cursor.run(!hidden)
  tray?.refreshMenu()
}

function loadRenderer(win: BrowserWindow): void {
  // Instalado, nunca se abre otra dirección: solo los archivos del propio juego.
  const devServerUrl = app.isPackaged ? undefined : process.env['VITE_DEV_SERVER_URL']
  if (devServerUrl) void win.loadURL(process.env['AF_TRAILER'] === '1' ? new URL('?trailer', devServerUrl).href : devServerUrl)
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

  overlay.webContents.on('did-start-loading', () => {
    fresh = true
  })
  overlay.webContents.on('did-finish-load', () => {
    // Si el renderer se recarga, el click-through vuelve al estado seguro por defecto.
    interactive = true
    setInteractive(false)
    if (overlay) setWindowKeyboard(overlay, false)
    overlay?.webContents.send(IpcChannel.SetPaused, paused)
  })

  overlay.on('closed', () => {
    cursor.run(false)
    overlay = null
  })
  // Minimizada sigue como cuando se oculta; vuelve al pulsar su botón de la barra de tareas.
  overlay.on('minimize', () => notifyHidden(true))
  overlay.on('restore', () => {
    if (!overlay) return
    settleOverlay(overlay)
    notifyHidden(false)
  })
  cursor.run(true)

  registerPowerWatch(() => overlay)
  registerSystemInfo(() => overlay)
  stopPresence = registerPresence(() => overlay)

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
    isHidden: () => overlay !== null && !overlayShown(overlay),
    toggleHidden: () => {
      autoHidden = false
      setHidden(overlay !== null && overlayShown(overlay))
    },
    isFocusView: () => windowPrefs().focusView,
    toggleFocusView: () => sendTrayPref({ kind: 'focusView', value: !windowPrefs().focusView }),
    strip: () => windowPrefs().strip,
    setStrip: (s) => sendTrayPref({ kind: 'strip', value: s }),
    anchor: () => windowPrefs().anchor,
    setAnchor: (a) => sendTrayPref({ kind: 'anchor', value: a }),
    isAutoHide: () => windowPrefs().autoHideFullscreen,
    isPeaceful: () => windowPrefs().peaceful,
    togglePeaceful: () => sendTrayPref({ kind: 'peaceful', value: !windowPrefs().peaceful }),
    isMeeting: () => windowPrefs().meeting,
    toggleMeeting: () => sendTrayPref({ kind: 'meeting', value: !windowPrefs().meeting }),
    meetingKey: () => meetingKeyLabel(windowPrefs().meetingKey),
    isDucked: () => windowPrefs().ducked,
    toggleDucked: () => sendTrayPref({ kind: 'ducked', value: !windowPrefs().ducked }),
    duckKey: () => duckKeyLabel(windowPrefs().duckKey),
    edge: () => windowPrefs().edge,
    setEdge: (e) => sendTrayPref({ kind: 'edge', value: e }),
    toggleAutoHide: () => sendTrayPref({ kind: 'autoHideFullscreen', value: !windowPrefs().autoHideFullscreen }),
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

// (L3·40) Windows exige un AppUserModelID para mostrar notificaciones (el mismo appId del instalador).
app.setAppUserModelId('com.revelio.amberfrontier')

void app.whenReady().then(createApp)

// Abrir el juego otra vez es la forma más natural de buscarlo si no está a la vista.
app.on('second-instance', () => {
  if (!overlay) return
  if (!overlayShown(overlay)) setHidden(false)
  resetOverlayPosition(overlay)
})

app.on('window-all-closed', () => {
  app.quit()
})

app.on('will-quit', () => {
  unregisterBossKey()
})

app.on('before-quit', () => {
  steamService.clearRichPresence()
  fullscreen.stop()
  activity.stop()
  stopPresence?.()
  tray?.destroy()
  tray = null
})
