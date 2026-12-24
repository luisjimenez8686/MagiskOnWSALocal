import { ipcMain, powerMonitor, type BrowserWindow } from 'electron'
import { IpcChannel, type PresenceReport } from '../shared/ipc'

/** Cada cuánto se mira: con calma mientras hay movimiento y cada segundo cuando deja de haberlo, para volver enseguida. */
const BUSY_MS = 5000
const QUIET_MS = 1000
/** Segundos sin uso a partir de los que se mira cada segundo. */
const QUIET_AFTER = 20

let locked = false
let asleep = false

/** Lo que cuenta Windows: segundos desde el último uso y si la sesión está bloqueada. null = el sistema no lo dice. */
function look(): PresenceReport | null {
  try {
    const idle = powerMonitor.getSystemIdleTime()
    return Number.isFinite(idle) && idle >= 0 ? { idle, locked: locked || asleep } : null
  } catch {
    return null
  }
}

/**
 * La historia solo avanza con la computadora en uso. Aquí solo se pregunta al sistema cuántos segundos llevan quietos
 * el teclado y el ratón: ni teclas, ni posición, ni programas. Funciona aunque la actividad pasiva esté apagada.
 */
export function registerPresence(getWindow: () => BrowserWindow | null): () => void {
  let timer: NodeJS.Timeout | null = null
  const send = (): PresenceReport | null => {
    const r = look()
    const win = getWindow()
    if (r && win && !win.isDestroyed()) win.webContents.send(IpcChannel.PresenceChanged, r)
    return r
  }
  const poll = (): void => {
    const r = send()
    timer = setTimeout(poll, r && r.idle < QUIET_AFTER ? BUSY_MS : QUIET_MS)
  }
  const now = (): void => {
    if (timer) clearTimeout(timer)
    poll()
  }
  powerMonitor.on('lock-screen', () => {
    locked = true
    now()
  })
  powerMonitor.on('unlock-screen', () => {
    locked = false
    now()
  })
  powerMonitor.on('suspend', () => {
    asleep = true
    now()
  })
  powerMonitor.on('resume', () => {
    asleep = false
    now()
  })
  ipcMain.handle(IpcChannel.PresenceGet, (event) => (event.sender === getWindow()?.webContents ? look() : null))
  poll()
  return () => {
    if (timer) clearTimeout(timer)
    timer = null
  }
}
