/** Arrastrar el paisaje: `can` dice si se puede empezar desde ahí; `move`, lo que se ha movido (px lógicos). */
export interface DragHandler {
  can(x: number, y: number): boolean
  move(dx: number): void
}

/** A partir de estos px ya no es un clic: se está arrastrando. */
const SLACK = 4
/** Un toque rápido con la mano en movimiento sigue siendo un clic: hasta estos px y este tiempo (ms). */
const FLICK_PX = 14
const FLICK_MS = 260

/** Traduce clics (y arrastres) del DOM a coordenadas lógicas del juego. */
export class PointerInput {
  /** Arrastre en curso: dónde empezó, por dónde va y si ya ha dejado de ser un clic. */
  private id = -1
  private startX = 0
  private startY = 0
  private lastX = 0
  private dragged = false
  private downAt = 0

  constructor(
    private readonly target: HTMLElement,
    private readonly onClick: (x: number, y: number) => void,
    private readonly drag?: DragHandler,
    /** Píxeles de la página → píxeles del juego (la franja se ve a distintos tamaños). */
    private readonly scale: () => number = () => 1,
  ) {
    target.addEventListener('pointerdown', this.down)
    if (!drag) return
    target.addEventListener('pointermove', this.move)
    target.addEventListener('pointerup', this.up)
    target.addEventListener('pointercancel', this.cancel)
  }

  dispose(): void {
    this.target.removeEventListener('pointerdown', this.down)
    this.target.removeEventListener('pointermove', this.move)
    this.target.removeEventListener('pointerup', this.up)
    this.target.removeEventListener('pointercancel', this.cancel)
  }

  private x(e: PointerEvent): number {
    return (e.clientX - this.target.getBoundingClientRect().left) * this.scale()
  }

  private y(e: PointerEvent): number {
    return (e.clientY - this.target.getBoundingClientRect().top) * this.scale()
  }

  private readonly down = (e: PointerEvent): void => {
    if (e.button !== 0) return
    const x = this.x(e)
    const y = this.y(e)
    if (!this.drag?.can(x, y)) {
      this.onClick(x, y)
      return
    }
    // Puede ser un clic o el principio de un arrastre: se sabe al mover o al soltar.
    this.id = e.pointerId
    this.startX = this.lastX = x
    this.startY = y
    this.dragged = false
    this.downAt = e.timeStamp
    this.target.setPointerCapture(e.pointerId)
  }

  private readonly move = (e: PointerEvent): void => {
    if (e.pointerId !== this.id) return
    const x = this.x(e)
    if (!this.dragged && Math.abs(x - this.startX) < SLACK) return
    this.dragged = true
    this.drag?.move(x - this.lastX)
    this.lastX = x
  }

  private readonly up = (e: PointerEvent): void => {
    if (e.pointerId !== this.id) return
    this.id = -1
    const flick = Math.abs(this.lastX - this.startX) < FLICK_PX && e.timeStamp - this.downAt < FLICK_MS
    if (!this.dragged || flick) this.onClick(this.startX, this.startY)
  }

  private readonly cancel = (): void => {
    this.id = -1
  }
}
