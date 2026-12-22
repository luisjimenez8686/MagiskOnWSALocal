import { ipcMain, Notification, powerMonitor, type BrowserWindow } from 'electron'
import { IpcChannel } from '../shared/ipc'
import { t } from '../src/i18n'

/** (L3·39) Avisa al renderer cuando el portátil pasa a batería o vuelve a la corriente. */
export function registerPowerWatch(getWindow: () => BrowserWindow | null): void {
  const send = (onBattery: boolean): void => {
    const win = getWindow()
    if (win && !win.isDestroyed()) win.webContents.send(IpcChannel.PowerChanged, onBattery)
  }
  powerMonitor.on('on-battery', () => send(true))
  powerMonitor.on('on-ac', () => send(false))
  ipcMain.handle(IpcChannel.PowerGet, (event) => event.sender === getWindow()?.webContents && powerMonitor.isOnBatteryPower())
}

/** Como mucho una notificación por minuto, venga lo que venga del renderer. */
const NOTIFY_GAP_MS = 60_000
let lastNotify = 0
/** Referencia viva: sin ella el recolector puede llevarse la notificación antes del clic. */
let live: Notification | null = null

/** (L3·40) Notificación nativa silenciosa de fin de Pomodoro. `onClick` vuelve a mostrar el juego. */
export function notifyPomodoroDone(onClick: () => void): void {
  const now = Date.now()
  if (now - lastNotify < NOTIFY_GAP_MS || !Notification.isSupported()) return
  lastNotify = now
  live = new Notification({ title: t('notify.pomo.title'), body: t('notify.pomo.text'), silent: true })
  live.on('click', onClick)
  live.on('close', () => {
    live = null
  })
  live.show()
}
