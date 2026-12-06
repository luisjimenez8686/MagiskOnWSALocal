import { FLOATING_TEXT, GROUND_OFFSET, REWARD } from './config'
import { FloatingText } from './FloatingText'
import { Hero } from './Hero'
import type { Size } from './types'

/**
 * Estado completo del juego y sus reglas. Lógica pura: sin DOM, sin Canvas, sin Electron.
 */
export class GameWorld {
  readonly hero: Hero
  readonly floatingTexts: FloatingText[] = []
  gold = 0
  private size: Size

  constructor(size: Size) {
    this.size = { ...size }
    this.hero = new Hero(this.groundY)
    this.hero.x = 0
  }

  get width(): number {
    return this.size.width
  }

  get height(): number {
    return this.size.height
  }

  get groundY(): number {
    return this.size.height - GROUND_OFFSET
  }

  resize(size: Size): void {
    this.size = { ...size }
    this.hero.setGround(this.groundY)
  }

  /** ¿Hay algo interactivo bajo este punto? Lo usa el sistema de click-through. */
  isInteractiveAt(x: number, y: number): boolean {
    return this.hero.hitTest(x, y)
  }

  /** Procesa un clic. Devuelve true si algo lo consumió. */
  click(x: number, y: number): boolean {
    if (!this.hero.hitTest(x, y)) return false
    this.hero.poke()
    this.gold += REWARD.goldPerClick
    const label = `+${REWARD.goldPerClick} Oro`
    this.floatingTexts.push(
      new FloatingText(
        label,
        this.hero.x + this.hero.size / 2,
        this.hero.y - FLOATING_TEXT.spawnOffsetY,
      ),
    )
    return true
  }

  update(dt: number): void {
    this.hero.update(dt, this.size.width)
    for (const text of this.floatingTexts) text.update(dt)
    // Compactación in-place: sin crear arrays nuevos cada frame.
    let write = 0
    for (let read = 0; read < this.floatingTexts.length; read++) {
      const text = this.floatingTexts[read]
      if (text && text.alive) this.floatingTexts[write++] = text
    }
    this.floatingTexts.length = write
  }
}
