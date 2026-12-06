import { HERO } from './config'
import { pointInRect, type Rect } from './types'

/** Héroe provisional: estado y física. No sabe nada de cómo se dibuja. */
export class Hero {
  /** Esquina superior izquierda, en px lógicos de la ventana. */
  x = 0
  y = 0
  readonly size = HERO.size
  private vy = 0
  private grounded = true
  /** Tiempo restante del destello de color tras un clic. */
  flashTime = 0
  /** Tiempo acumulado caminando, útil para animaciones. */
  walkTime = 0

  constructor(private groundY: number) {
    this.y = groundY - this.size
  }

  get isFlashing(): boolean {
    return this.flashTime > 0
  }

  get isGrounded(): boolean {
    return this.grounded
  }

  get bounds(): Rect {
    return { x: this.x, y: this.y, width: this.size, height: this.size }
  }

  setGround(groundY: number): void {
    this.groundY = groundY
    if (this.grounded) this.y = groundY - this.size
  }

  hitTest(px: number, py: number): boolean {
    return pointInRect(px, py, this.bounds, HERO.hitPadding)
  }

  /** Reacción al clic: salta (si está en el suelo) y destella. */
  poke(): void {
    this.flashTime = HERO.flashDuration
    if (this.grounded) {
      this.grounded = false
      this.vy = -HERO.jumpVelocity
    }
  }

  update(dt: number, worldWidth: number): void {
    this.walkTime += dt
    this.x += HERO.walkSpeed * dt
    if (this.x > worldWidth) this.x = -this.size

    if (!this.grounded) {
      this.vy += HERO.gravity * dt
      this.y += this.vy * dt
      const floor = this.groundY - this.size
      if (this.y >= floor) {
        this.y = floor
        this.vy = 0
        this.grounded = true
      }
    }

    if (this.flashTime > 0) this.flashTime = Math.max(0, this.flashTime - dt)
  }
}
