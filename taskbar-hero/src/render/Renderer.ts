import { FLOATING_TEXT, HERO } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import type { Hero } from '../game/Hero'

/**
 * Dibuja el estado del juego en el Canvas. Solo lee el estado, nunca lo modifica.
 * Trabaja en píxeles lógicos (CSS) y escala internamente por devicePixelRatio.
 */
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D
  private width = 0
  private height = 0
  private dpr = 1

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) throw new Error('Canvas 2D no disponible')
    this.ctx = ctx
  }

  resize(width: number, height: number, dpr: number): void {
    this.width = width
    this.height = height
    this.dpr = dpr
    this.canvas.width = Math.round(width * dpr)
    this.canvas.height = Math.round(height * dpr)
    // Cambiar el tamaño del canvas resetea el contexto: reaplicamos la configuración pixel-art.
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.ctx.imageSmoothingEnabled = false
  }

  render(world: GameWorld): void {
    const ctx = this.ctx
    // Limpiar a transparente total: cualquier píxel no dibujado deja ver el escritorio.
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)

    this.drawHero(world.hero)
    this.drawFloatingTexts(world)
  }

  private drawHero(hero: Hero): void {
    const ctx = this.ctx
    const flashing = hero.isFlashing
    // Pequeño "bob" de 1px al caminar para que se note el movimiento.
    const bob = hero.isGrounded && Math.floor(hero.walkTime * 6) % 2 === 0 ? 1 : 0
    const x = Math.round(hero.x)
    const y = Math.round(hero.y) + bob
    const s = hero.size

    ctx.fillStyle = flashing ? HERO.colors.flashOutline : HERO.colors.outline
    ctx.fillRect(x, y, s, s)
    ctx.fillStyle = flashing ? HERO.colors.flash : HERO.colors.body
    ctx.fillRect(x + 2, y + 2, s - 4, s - 4)

    // Ojos mirando hacia la dirección de avance (derecha).
    ctx.fillStyle = HERO.colors.eye
    ctx.fillRect(x + s - 12, y + 9, 4, 4)
    ctx.fillRect(x + s - 6, y + 9, 4, 4)
  }

  private drawFloatingTexts(world: GameWorld): void {
    if (world.floatingTexts.length === 0) return
    const ctx = this.ctx
    ctx.font = FLOATING_TEXT.font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.lineWidth = 3
    ctx.lineJoin = 'round'
    for (const text of world.floatingTexts) {
      const x = Math.round(text.x)
      const y = Math.round(text.y)
      ctx.globalAlpha = text.opacity
      ctx.strokeStyle = FLOATING_TEXT.outline
      ctx.strokeText(text.text, x, y)
      ctx.fillStyle = FLOATING_TEXT.color
      ctx.fillText(text.text, x, y)
    }
    ctx.globalAlpha = 1
  }

  get logicalSize(): { width: number; height: number } {
    return { width: this.width, height: this.height }
  }
}
