import { globalShortcut, type BrowserWindow } from 'electron'

export const BOSS_KEY = 'CommandOrControl+Shift+H'

/**
 * "Tecla del jefe": oculta/muestra el overlay al instante. No pausa la simulación
 * (el renderer sigue avanzando con un tick de baja frecuencia mientras está oculto).
 * Devuelve false si otra aplicación ya tiene registrado el atajo.
 */
export function registerBossKey(getWindow: () => BrowserWindow | null, onToggle: (hidden: boolean) => void): boolean {
  try {
    return globalShortcut.register(BOSS_KEY, () => {
      const win = getWindow()
      if (!win || win.isDestroyed()) return
      if (win.isVisible()) {
        win.hide()
        onToggle(true)
      } else {
        // showInactive: reaparece sin robar el foco a la ventana en la que trabajas.
        win.showInactive()
        onToggle(false)
      }
    })
  } catch {
    return false
  }
}

export function unregisterBossKey(): void {
  globalShortcut.unregisterAll()
}
