/**
 * Decide si la ventana debe capturar el ratón o dejarlo pasar a Windows.
 *
 * - Por defecto la ventana ignora el ratón (click-through) y Electron nos reenvía los mousemove.
 * - En cada movimiento (y en cada frame, porque las entidades se mueven bajo un cursor quieto)
 *   preguntamos a los "hit testers" si hay algo interactivo bajo el cursor.
 * - Solo se envía IPC cuando el estado cambia.
 */
export type HitTester = (x: number, y: number) => boolean

/** Atributo para marcar elementos HTML clicables (botones, menús futuros...). */
export const INTERACTIVE_ATTR = 'data-interactive'

export class ClickThroughController {
  private readonly testers: HitTester[] = []
  private cursor: { x: number; y: number } | null = null
  private interactive = false
  private enabled = true

  constructor(
    private readonly target: HTMLElement,
    private readonly send: (interactive: boolean) => void,
  ) {
    window.addEventListener('mousemove', this.onMove, { passive: true })
    document.documentElement.addEventListener('mouseleave', this.onLeave)
    window.addEventListener('blur', this.onLeave)
    // Hit tester para el DOM: cualquier elemento con data-interactive.
    this.addHitTester((x, y) => {
      const el = document.elementFromPoint(x, y)
      return el !== null && el !== this.target && el.closest(`[${INTERACTIVE_ATTR}]`) !== null
    })
  }

  addHitTester(tester: HitTester): void {
    this.testers.push(tester)
  }

  /** Cuando está deshabilitado (p. ej. juego en pausa) la ventana siempre deja pasar los clics. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled
    this.evaluate()
  }

  /** Reevaluar con la última posición conocida. Llamar una vez por frame. */
  evaluate(): void {
    const c = this.cursor
    const next = this.enabled && c !== null && this.testers.some((t) => t(c.x, c.y))
    if (next === this.interactive) return
    this.interactive = next
    this.target.style.cursor = next ? 'pointer' : 'default'
    this.send(next)
  }

  dispose(): void {
    window.removeEventListener('mousemove', this.onMove)
    document.documentElement.removeEventListener('mouseleave', this.onLeave)
    window.removeEventListener('blur', this.onLeave)
    this.cursor = null
    this.evaluate()
  }

  private readonly onMove = (e: MouseEvent): void => {
    this.cursor = { x: e.clientX, y: e.clientY }
    this.evaluate()
  }

  private readonly onLeave = (): void => {
    this.cursor = null
    this.evaluate()
  }
}
