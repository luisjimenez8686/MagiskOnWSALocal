/**
 * Decide si la ventana debe capturar el ratón o dejarlo pasar a Windows.
 *
 * - Por defecto la ventana ignora el ratón (click-through) y Electron nos reenvía los mousemove.
 * - En cada movimiento (y en cada frame, porque las entidades se mueven bajo un cursor quieto)
 *   se pregunta a los "hit testers" si hay algo interactivo bajo el cursor: entidades del canvas
 *   o cualquier elemento HTML con `data-interactive` (botón de menú, panel...).
 * - Mientras se mantiene pulsado un botón (p. ej. arrastrando el slider) no se suelta la captura.
 * - Solo se envía IPC cuando el estado cambia.
 */
export type HitTester = (clientX: number, clientY: number) => boolean

/** Atributo para marcar elementos HTML clicables. */
export const INTERACTIVE_ATTR = 'data-interactive'

export class ClickThroughController {
  private readonly testers: HitTester[] = []
  private cursor: { x: number; y: number } | null = null
  private buttonsDown = false
  private interactive = false
  private enabled = true

  constructor(private readonly send: (interactive: boolean) => void) {
    window.addEventListener('mousemove', this.onMove, { passive: true })
    window.addEventListener('mouseup', this.onUp, { passive: true })
    document.documentElement.addEventListener('mouseleave', this.onLeave)
    window.addEventListener('blur', this.onLeave)
    this.addHitTester((x, y) => {
      const el = document.elementFromPoint(x, y)
      return el !== null && el.closest(`[${INTERACTIVE_ATTR}]`) !== null
    })
  }

  /** Última posición del cursor reenviada (null fuera de la ventana). */
  get cursorPos(): { readonly x: number; readonly y: number } | null {
    return this.cursor
  }

  /** ¿Hay algo interactivo bajo el cursor ahora mismo? */
  get isInteractive(): boolean {
    return this.interactive
  }

  addHitTester(tester: HitTester): void {
    this.testers.push(tester)
  }

  /** Deshabilitado (p. ej. en pausa) = la ventana siempre deja pasar los clics. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled
    this.evaluate()
  }

  /** Reevaluar con la última posición conocida. Llamar una vez por frame. */
  evaluate(): void {
    const c = this.cursor
    let next = false
    if (this.enabled && c !== null) {
      next = (this.interactive && this.buttonsDown) || this.testers.some((t) => t(c.x, c.y))
    }
    if (next === this.interactive) return
    this.interactive = next
    document.documentElement.style.cursor = next ? 'pointer' : 'default'
    this.send(next)
  }

  dispose(): void {
    window.removeEventListener('mousemove', this.onMove)
    window.removeEventListener('mouseup', this.onUp)
    document.documentElement.removeEventListener('mouseleave', this.onLeave)
    window.removeEventListener('blur', this.onLeave)
    this.cursor = null
    this.evaluate()
  }

  private readonly onMove = (e: MouseEvent): void => {
    this.cursor = { x: e.clientX, y: e.clientY }
    this.buttonsDown = e.buttons !== 0
    this.evaluate()
  }

  private readonly onUp = (): void => {
    this.buttonsDown = false
    this.evaluate()
  }

  private readonly onLeave = (): void => {
    this.cursor = null
    this.buttonsDown = false
    this.evaluate()
  }
}
