/**
 * Decide si la ventana debe capturar el ratón o dejarlo pasar a Windows.
 *
 * - Por defecto la ventana ignora el ratón (click-through) y Electron nos reenvía los mousemove.
 * - En cada movimiento (y en cada frame, porque las entidades se mueven bajo un cursor quieto)
 *   se pregunta a los "hit testers" si hay algo interactivo bajo el cursor: entidades del canvas
 *   o cualquier elemento HTML con `data-interactive` (botón de menú, panel...).
 * - El cambio tarda unos milisegundos en llegar a Windows: si la flecha va hacia un botón se pide antes de que llegue,
 *   para que también cuente el clic de quien llega y pulsa a la vez.
 * - Mientras se mantiene pulsado un botón (p. ej. arrastrando el slider) no se suelta la captura.
 * - Si aun así la pulsación se fue a Windows y aquí solo llega el final (`late`), el clic se da por bueno.
 * - Perder el foco no es perder el ratón: la flecha sigue donde estaba y lo que hay debajo sigue haciendo caso.
 * - El proceso principal cuenta de vez en cuando dónde está la flecha (`spot`): cubre los movimientos que no llegan.
 * - Solo se envía IPC cuando el estado cambia.
 */
export type HitTester = (clientX: number, clientY: number) => boolean

/** Atributo para marcar elementos HTML clicables. */
export const INTERACTIVE_ATTR = 'data-interactive'

/** Con cuánta antelación se mira adónde va la flecha (ms), hasta qué distancia y cada cuántos px. */
const AHEAD_MS = 90
const AHEAD_MAX = 260
const AHEAD_STEP = 12
/** Por debajo de este recorrido (px) la flecha está quieta a estos efectos. */
const AHEAD_MIN = 3
/** Un movimiento de hace más de esto (ms) ya no dice adónde va. */
const FRESH_MS = 120
/** Con movimientos recientes (ms) manda lo que ve la ventana, no lo que cuenta el proceso principal. */
const LIVE_MS = 40
/** Tiempo (ms) desde que se pidió la captura en el que soltar sin haber pulsado aquí es un clic que llegó a medias. */
const LATE_MS = 140
/** Si no llega el final de una pulsación, se da por soltada (ms sin moverse). */
const PRESS_MAX_MS = 10_000

export class ClickThroughController {
  private readonly testers: HitTester[] = []
  private cursor: { x: number; y: number } | null = null
  /** Velocidad de la flecha (px/ms) y cuándo se movió por última vez. */
  private vx = 0
  private vy = 0
  private movedAt = Number.NEGATIVE_INFINITY
  /** Lo último que contó el proceso principal y aún no se ha mirado. */
  private told: { x: number; y: number } | null = null
  /** Desde cuándo hay un botón pulsado (-1 = ninguno). */
  private pressedAt = -1
  private over = false
  private captured = false
  private capturedAt = Number.NEGATIVE_INFINITY
  private enabled = true

  constructor(
    private readonly send: (interactive: boolean) => void,
    /** Un clic del que solo llegó el final: hay que hacer lo que habría hecho entero. */
    private readonly late: (clientX: number, clientY: number) => void = () => undefined,
  ) {
    window.addEventListener('mousemove', this.onMove, { passive: true })
    window.addEventListener('pointerdown', this.onDown, { passive: true, capture: true })
    window.addEventListener('pointerup', this.onUp, { passive: true, capture: true })
    window.addEventListener('pointercancel', this.onCancel, { passive: true, capture: true })
    document.documentElement.addEventListener('mouseleave', this.onLeave)
    this.addHitTester((x, y) => {
      const el = document.elementFromPoint(x, y)
      return el !== null && el.closest(`[${INTERACTIVE_ATTR}]`) !== null
    })
  }

  /** Última posición conocida del cursor (null fuera de la ventana). */
  get cursorPos(): { readonly x: number; readonly y: number } | null {
    return this.cursor
  }

  /** ¿Hay algo interactivo bajo el cursor ahora mismo (o se está arrastrando)? */
  get isInteractive(): boolean {
    return this.over || (this.captured && this.pressing)
  }

  /** Hay un botón del ratón pulsado. */
  get pressing(): boolean {
    return this.pressedAt >= 0 && performance.now() - Math.max(this.pressedAt, this.movedAt) < PRESS_MAX_MS
  }

  /** La flecha se acaba de mover: quien la lleva puede estar a punto de pulsar. */
  get moving(): boolean {
    return performance.now() - this.movedAt < FRESH_MS * 2
  }

  addHitTester(tester: HitTester): void {
    this.testers.push(tester)
  }

  /** Deshabilitado (p. ej. en pausa) = la ventana siempre deja pasar los clics. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled
    this.evaluate()
  }

  /** El proceso principal dice dónde está la flecha (null = fuera de la ventana). */
  spot(at: { x: number; y: number } | null): void {
    if (at === null) {
      this.onLeave()
      return
    }
    this.told = at
    this.evaluate()
  }

  /** Reevaluar con la última posición conocida. Llamar una vez por frame. */
  evaluate(): void {
    const now = performance.now()
    const told = this.told
    if (told !== null && !this.pressing && now - this.movedAt >= LIVE_MS) {
      this.told = null
      if (told.x !== this.cursor?.x || told.y !== this.cursor.y) this.track(told.x, told.y, now)
    }
    const c = this.cursor
    const over = this.enabled && c !== null && this.hit(c.x, c.y)
    const captured = this.enabled && c !== null && (over || (this.captured && this.pressing) || this.coming(c.x, c.y, now))
    if (over !== this.over) {
      this.over = over
      document.documentElement.style.cursor = over ? 'pointer' : 'default'
    }
    if (captured === this.captured) return
    this.captured = captured
    if (captured) this.capturedAt = now
    this.send(captured)
  }

  dispose(): void {
    window.removeEventListener('mousemove', this.onMove)
    window.removeEventListener('pointerdown', this.onDown, { capture: true })
    window.removeEventListener('pointerup', this.onUp, { capture: true })
    window.removeEventListener('pointercancel', this.onCancel, { capture: true })
    document.documentElement.removeEventListener('mouseleave', this.onLeave)
    this.cursor = null
    this.told = null
    this.pressedAt = -1
    this.evaluate()
  }

  private hit(x: number, y: number): boolean {
    for (const t of this.testers) if (t(x, y)) return true
    return false
  }

  /** ¿Va la flecha, al paso que lleva, hacia algo interactivo? */
  private coming(x: number, y: number, now: number): boolean {
    if (now - this.movedAt > FRESH_MS) return false
    const way = Math.hypot(this.vx, this.vy) * AHEAD_MS
    if (way < AHEAD_MIN) return false
    const n = Math.ceil(Math.min(way, AHEAD_MAX) / AHEAD_STEP)
    const k = (AHEAD_MS * Math.min(1, AHEAD_MAX / way)) / n
    for (let i = 1; i <= n; i++) if (this.hit(x + this.vx * k * i, y + this.vy * k * i)) return true
    return false
  }

  private track(x: number, y: number, now: number): void {
    const dt = now - this.movedAt
    const from = this.cursor
    if (from === null || dt > FRESH_MS) this.vx = this.vy = 0
    else if (dt > 0.5) {
      this.vx = (x - from.x) / dt
      this.vy = (y - from.y) / dt
    }
    this.cursor = { x, y }
    this.movedAt = now
  }

  private readonly onMove = (e: MouseEvent): void => {
    this.track(e.clientX, e.clientY, performance.now())
    this.told = null
    // El final de la pulsación no llegó (se soltó encima de otro programa).
    if (e.buttons === 0) this.pressedAt = -1
    this.evaluate()
  }

  private readonly onDown = (e: PointerEvent): void => {
    this.pressedAt = performance.now()
    if (this.cursor === null) this.cursor = { x: e.clientX, y: e.clientY }
    this.evaluate()
  }

  private readonly onUp = (e: PointerEvent): void => {
    const half = this.pressedAt < 0 && e.button === 0 && performance.now() - this.capturedAt < LATE_MS
    this.pressedAt = -1
    this.evaluate()
    if (half && this.over) this.late(e.clientX, e.clientY)
  }

  private readonly onCancel = (): void => {
    this.pressedAt = -1
    this.evaluate()
  }

  private readonly onLeave = (): void => {
    // Arrastrando se puede salir de la ventana: sigue siendo la misma pulsación.
    if (this.pressing) return
    this.cursor = null
    this.told = null
    this.evaluate()
  }
}
