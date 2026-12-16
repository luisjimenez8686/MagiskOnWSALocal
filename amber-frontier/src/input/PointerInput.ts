/** Traduce clics del DOM a coordenadas lógicas del juego. */
export class PointerInput {
  constructor(
    private readonly target: HTMLElement,
    private readonly onClick: (x: number, y: number) => void,
  ) {
    target.addEventListener('pointerdown', this.handle)
  }

  dispose(): void {
    this.target.removeEventListener('pointerdown', this.handle)
  }

  private readonly handle = (e: PointerEvent): void => {
    if (e.button !== 0) return
    const rect = this.target.getBoundingClientRect()
    // Si es un canvas mostrado a otro tamaño (franja compacta), se pasa a su resolución interna.
    const t = this.target
    const kx = t instanceof HTMLCanvasElement && rect.width > 0 ? t.width / rect.width : 1
    const ky = t instanceof HTMLCanvasElement && rect.height > 0 ? t.height / rect.height : 1
    this.onClick((e.clientX - rect.left) * kx, (e.clientY - rect.top) * ky)
  }
}
