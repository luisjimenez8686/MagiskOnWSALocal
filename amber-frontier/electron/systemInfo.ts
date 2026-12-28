import { app, ipcMain, screen, type BrowserWindow } from 'electron'
import { IpcChannel, SYSTEM_FAILURES, type SystemInfo } from '../shared/ipc'
import { errorLine } from '../shared/scrub'

/** Fallos del proceso principal en esta sesión, ya sin rutas. */
const failures: string[] = []
const note = (text: string): void => {
  if (!failures.includes(text)) failures.push(text)
  if (failures.length > SYSTEM_FAILURES) failures.shift()
}

const OS: Readonly<Record<string, string>> = { win32: 'Windows', darwin: 'macOS', linux: 'Linux' }

/** (L5·98) Con qué corre el juego, para el diagnóstico. Ni nombre de usuario, ni del equipo, ni carpetas. */
export function registerSystemInfo(getWindow: () => BrowserWindow | null): void {
  // Solo escucha: el error sigue su curso de siempre.
  process.on('uncaughtExceptionMonitor', (e) => note(errorLine(e)))
  app.on('child-process-gone', (_e, d) => note(`${d.type} ${d.reason}`))
  app.on('render-process-gone', (_e, _w, d) => note(`Renderer ${d.reason}`))
  ipcMain.handle(IpcChannel.SystemInfo, (event): SystemInfo | null => {
    if (event.sender !== getWindow()?.webContents) return null
    return {
      os: `${OS[process.platform] ?? process.platform} ${process.getSystemVersion()}`,
      arch: process.arch,
      electron: process.versions.electron ?? '',
      gpu: app.getGPUFeatureStatus().gpu_compositing.startsWith('enabled'),
      memory: Math.round(app.getAppMetrics().reduce((n, p) => n + p.memory.workingSetSize, 0) / 1024),
      displays: screen.getAllDisplays().length,
      failures: [...failures],
    }
  })
}
