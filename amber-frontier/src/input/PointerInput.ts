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
    this.onClick(e.clientX - rect.left, e.clientY - rect.top)
  }
}
