import { FLOATING_TEXT } from './config'

/** Texto que sube y se desvanece (p. ej. "+10 Oro"). */
export class FloatingText {
  age = 0

  constructor(
    public readonly text: string,
    public x: number,
    public y: number,
    public readonly life: number = FLOATING_TEXT.life,
  ) {}

  get alive(): boolean {
    return this.age < this.life
  }

  /** 1 → 0 a lo largo de su vida. */
  get opacity(): number {
    return Math.max(0, 1 - this.age / this.life)
  }

  update(dt: number): void {
    this.age += dt
    this.y -= FLOATING_TEXT.riseSpeed * dt
  }
}
