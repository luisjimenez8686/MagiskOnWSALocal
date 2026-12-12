import { createRequire } from 'node:module'

/**
 * Detecta actividad global de teclado/ratón con uiohook-napi para cargar la energía del equipo de campo.
 *
 * Privacidad: NUNCA se lee, guarda ni imprime qué tecla o botón se pulsó. Los listeners ignoran
 * por completo el evento recibido; solo existe la señal genérica "hubo actividad".
 * Rendimiento: como máximo 1 pulso cada THROTTLE_MS.
 * Robustez: si el módulo nativo no carga en este entorno, el juego sigue sin esta función.
 */
const THROTTLE_MS = 200

interface HookLike {
  on(event: 'keydown' | 'mousedown', listener: () => void): unknown
  removeListener(event: 'keydown' | 'mousedown', listener: () => void): unknown
  start(): void
  stop(): void
}

export class ActivityTracker {
  private hook: HookLike | null = null
  private running = false
  private lastPulse = 0
  private loadFailed = false

  constructor(private readonly onPulse: () => void) {}

  get available(): boolean {
    return !this.loadFailed
  }

  private readonly handle = (): void => {
    const now = Date.now()
    if (now - this.lastPulse < THROTTLE_MS) return
    this.lastPulse = now
    this.onPulse()
  }

  private load(): HookLike | null {
    if (this.hook || this.loadFailed) return this.hook
    try {
      // require dinámico: el módulo nativo se resuelve en tiempo de ejecución (no se empaqueta con Vite).
      const req = createRequire(__filename)
      const mod = req('uiohook-napi') as { uIOhook?: HookLike }
      if (!mod.uIOhook) throw new Error('uIOhook no encontrado')
      this.hook = mod.uIOhook
    } catch (err) {
      this.loadFailed = true
      console.warn('[activity] uiohook-napi no disponible; la interacción pasiva queda desactivada.', err)
    }
    return this.hook
  }

  setEnabled(enabled: boolean): void {
    if (enabled === this.running) return
    if (enabled) this.start()
    else this.stop()
  }

  private start(): void {
    const hook = this.load()
    if (!hook) return
    try {
      hook.on('keydown', this.handle)
      hook.on('mousedown', this.handle)
      hook.start()
      this.running = true
    } catch (err) {
      this.loadFailed = true
      console.warn('[activity] No se pudo iniciar el hook global.', err)
    }
  }

  stop(): void {
    if (!this.running || !this.hook) return
    try {
      this.hook.removeListener('keydown', this.handle)
      this.hook.removeListener('mousedown', this.handle)
      this.hook.stop()
    } catch {
      /* ya detenido */
    }
    this.running = false
  }
}
