/**
 * (L4·95) Hojas ya horneadas con un tope de memoria: al pasarse, se suelta la que lleva más tiempo sin usarse.
 * Buscar no reordena nada ni pide memoria (se hace en cada fotograma); solo guardar una hoja nueva repasa las demás.
 */
interface Held<T> {
  readonly value: T
  used: number
}

export class SheetCache<T> {
  private readonly held = new Map<number, Held<T>>()
  private tick = 0

  /** `budget` en bytes; `weigh` dice lo que ocupa cada una ahora mismo. */
  constructor(private readonly budget: number, private readonly weigh: (value: T) => number) {}

  get(key: number): T | undefined {
    const h = this.held.get(key)
    if (!h) return undefined
    h.used = ++this.tick
    return h.value
  }

  set(key: number, value: T): T {
    this.held.set(key, { value, used: ++this.tick })
    this.trim()
    return value
  }

  /** Suelta lo más antiguo hasta caber. La última que se usó se queda siempre. */
  trim(): void {
    let bytes = this.bytes
    while (bytes > this.budget && this.held.size > 1) {
      let key = -1
      let old = Infinity
      for (const [k, h] of this.held) if (h.used < old) {
        old = h.used
        key = k
      }
      const h = this.held.get(key)
      if (!h) return
      bytes -= this.weigh(h.value)
      this.held.delete(key)
    }
  }

  get bytes(): number {
    let n = 0
    for (const h of this.held.values()) n += this.weigh(h.value)
    return n
  }

  get size(): number {
    return this.held.size
  }
}

/** Bytes de un lienzo. */
export const canvasBytes = (c: { readonly width: number; readonly height: number }): number => c.width * c.height * 4
