/**
 * (L5·98) Fotogramas por segundo de los últimos segundos dibujados. Una lista fija que se va pisando: no reserva memoria
 * en cada fotograma. Los huecos largos (pausa, ventana oculta) no son fotogramas lentos y no cuentan.
 */
export class FpsMeter {
  private readonly gaps: Float32Array
  private at = 0
  private filled = 0
  private last = -1

  /** `frames` = cuántos recuerda; `skip` = hueco (s) a partir del cual no cuenta. */
  constructor(frames: number, private readonly skip: number) {
    this.gaps = new Float32Array(frames)
  }

  frame(now: number): void {
    const gap = (now - this.last) / 1000
    const first = this.last < 0
    this.last = now
    if (first || gap <= 0 || gap > this.skip) return
    this.gaps[this.at] = gap
    this.at = (this.at + 1) % this.gaps.length
    this.filled = Math.min(this.filled + 1, this.gaps.length)
  }

  /** Media (0 = todavía sin datos). */
  get mean(): number {
    let sum = 0
    for (let i = 0; i < this.filled; i++) sum += this.gaps[i] ?? 0
    return sum > 0 ? this.filled / sum : 0
  }

  /** El fotograma más lento de cada veinte (ms). */
  get slow(): number {
    if (this.filled === 0) return 0
    const sorted = [...this.gaps.subarray(0, this.filled)].sort((a, b) => a - b)
    return (sorted[Math.min(this.filled - 1, Math.floor(this.filled * 0.95))] ?? 0) * 1000
  }
}
