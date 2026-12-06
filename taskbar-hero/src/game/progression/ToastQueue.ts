export interface Toast {
  title: string
  text: string
  time: number
  duration: number
  /** Color de acento (rarezas); por defecto dorado. */
  accent?: string
}

/** Cola de avisos discretos (logros) que el renderer dibuja abajo a la derecha. */
export class ToastQueue {
  private readonly queue: Toast[] = []
  current: Toast | null = null

  push(title: string, text: string, duration = 3.5, accent?: string): void {
    if (this.queue.length >= 10) this.queue.shift()
    this.queue.push(accent ? { title, text, time: 0, duration, accent } : { title, text, time: 0, duration })
  }

  update(dt: number): void {
    if (!this.current) {
      this.current = this.queue.shift() ?? null
      return
    }
    this.current.time += dt
    if (this.current.time >= this.current.duration) this.current = null
  }
}
