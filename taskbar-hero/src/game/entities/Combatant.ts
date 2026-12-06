import { COMBAT } from '../config'
import { AnimState } from '../graphics/SpriteAnimator'
import { pointInRect, type Rect } from '../types'

/**
 * Cuerpo de combate compartido por héroe y enemigos: posición, vida, animación y temporizadores.
 * La posición (x, feetY) es la BASE: el knockback y el screen shake son solo visuales,
 * así que las hitboxes del click-through nunca se desalinean.
 */
export class Combatant {
  /** Borde izquierdo de la hitbox. */
  x = 0
  /** Línea de los pies (borde inferior de la hitbox). */
  feetY = 0
  hp: number
  readonly anim = new AnimState()
  attackCooldown = 0
  /** Flash blanco tras recibir daño (s restantes). */
  hitTimer = 0
  /** Retroceso visual (s restantes). */
  knockbackTimer = 0
  dead = false
  private impactPending = false

  constructor(
    public readonly width: number,
    public readonly height: number,
    public maxHp: number,
  ) {
    this.hp = maxHp
  }

  get bounds(): Rect {
    return { x: this.x, y: this.feetY - this.height, width: this.width, height: this.height }
  }

  get centerX(): number {
    return this.x + this.width / 2
  }

  get centerY(): number {
    return this.feetY - this.height / 2
  }

  get right(): number {
    return this.x + this.width
  }

  get isAttacking(): boolean {
    return this.anim.name === 'attack' && !this.anim.finished
  }

  /** Desplazamiento visual del knockback (0..1, decae en el tiempo). */
  get knockbackAmount(): number {
    return this.knockbackTimer > 0 ? (this.knockbackTimer / COMBAT.hitDuration) * COMBAT.knockback : 0
  }

  hitTest(px: number, py: number, padding = 3): boolean {
    return !this.dead && pointInRect(px, py, this.bounds, padding)
  }

  /** Aplica daño. Devuelve true si este golpe lo mató. */
  takeDamage(amount: number): boolean {
    if (this.dead) return false
    this.hp = Math.max(0, this.hp - amount)
    this.hitTimer = COMBAT.hitDuration
    this.knockbackTimer = COMBAT.hitDuration
    if (this.hp <= 0) {
      this.dead = true
      this.impactPending = false
      this.anim.play('death', COMBAT.deathDuration)
      return true
    }
    // No interrumpimos un ataque: el daño debe salir en su frame de impacto.
    if (!this.isAttacking) this.anim.play('hit', COMBAT.hitDuration)
    return false
  }

  heal(amount: number): void {
    if (this.dead) return
    this.hp = Math.min(this.maxHp, this.hp + amount)
  }

  /** Empieza un ataque. El impacto llega en `impactAt` del recorrido de la animación. */
  beginAttack(attackSpeed: number): void {
    const cooldown = 1 / Math.max(0.05, attackSpeed)
    const duration = Math.min(COMBAT.attackAnimMax, cooldown * COMBAT.attackAnimCooldownRatio)
    this.attackCooldown = cooldown
    this.anim.play('attack', duration)
    this.impactPending = true
  }

  /** Avanza temporizadores. Devuelve true si en este frame llegó el impacto del ataque. */
  tick(dt: number): boolean {
    this.anim.update(dt)
    if (this.attackCooldown > 0) this.attackCooldown -= dt
    if (this.hitTimer > 0) this.hitTimer = Math.max(0, this.hitTimer - dt)
    if (this.knockbackTimer > 0) this.knockbackTimer = Math.max(0, this.knockbackTimer - dt)
    if (this.impactPending && this.anim.name === 'attack' && this.anim.progress >= COMBAT.impactAt) {
      this.impactPending = false
      return true
    }
    // Si algo cortó la animación de ataque, se cancela el impacto pendiente.
    if (this.anim.name !== 'attack') this.impactPending = false
    return false
  }

  /** Vuelve a idle/walk cuando termina una animación de un solo disparo (salvo la muerte). */
  settle(moving: boolean): void {
    if (this.dead) return
    if (!this.anim.looping && !this.anim.finished) return
    this.anim.loop(moving ? 'walk' : 'idle')
  }

  revive(): void {
    this.dead = false
    this.hp = this.maxHp
    this.hitTimer = 0
    this.knockbackTimer = 0
    this.attackCooldown = 0
    this.impactPending = false
    this.anim.loop('idle')
  }
}
