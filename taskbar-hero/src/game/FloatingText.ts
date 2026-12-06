import { FLOATING_TEXT } from './config'

export type FloatingTextKind = 'damage' | 'crit' | 'gold' | 'info' | 'loot' | 'heal' | 'levelUp'

/** Texto que sube y se desvanece (daño, "+10 Oro", "¡Espada Rara!"...). */
export class FloatingText {
  age = 0

  constructor(
    public readonly text: string,
    public x: number,
    public y: number,
    public readonly kind: FloatingTextKind,
    /** Color explícito (p. ej. color de rareza). Si es null, el renderer decide por `kind`. */
    public readonly color: string | null = null,
    public readonly life: number = FLOATING_TEXT.life,
  ) {}

  get alive(): boolean {
    return this.age < this.life
  }

  get opacity(): number {
    const t = this.age / this.life
    return t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4)
  }

  update(dt: number): void {
    this.age += dt
    this.y -= FLOATING_TEXT.riseSpeed * dt
  }
}
