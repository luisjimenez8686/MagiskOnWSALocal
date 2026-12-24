import { MAX_DT, TARGET_FPS } from '../game/config'

export interface LoopCallbacks {
  /** Avanza la simulación `dt` segundos (acotado a MAX_DT). */
  update(dt: number): void
  render(): void
}

/**
 * Bucle limitado a TARGET_FPS (30; 15 con el ahorro de batería). Usa requestAnimationFrame pero salta los frames que
 * llegan antes de tiempo, y se detiene por completo al pausar (cero trabajo en segundo plano).
 */
export class GameLoop {
  private rafId: number | null = null
  /** Marca de la cadencia (ms): puede ir un poco por detrás del último fotograma. */
  private lastFrameTime = 0
  /** Último instante simulado (ms). Aparte de la cadencia: si no, el resto se contaría dos veces y el juego iría más rápido. */
  private lastUpdateTime = 0
  private interval = 1000 / TARGET_FPS

  constructor(private readonly callbacks: LoopCallbacks) {}

  setFps(fps: number): void {
    this.interval = 1000 / fps
  }

  get running(): boolean {
    return this.rafId !== null
  }

  start(): void {
    if (this.running) return
    this.lastFrameTime = this.lastUpdateTime = performance.now()
    this.callbacks.render()
    this.rafId = requestAnimationFrame(this.tick)
  }

  stop(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId)
    this.rafId = null
  }

  private readonly tick = (now: number): void => {
    this.rafId = requestAnimationFrame(this.tick)

    const elapsed = now - this.lastFrameTime
    // Tolerancia de 1 ms para no perder frames por jitter en pantallas de 60 Hz.
    const interval = this.interval
    if (elapsed < interval - 1) return
    // Conserva la cadencia aunque rAF no llegue exactamente cada 33,3 ms.
    this.lastFrameTime = now - (elapsed >= interval ? elapsed % interval : 0)

    const dt = Math.min((now - this.lastUpdateTime) / 1000, MAX_DT)
    this.lastUpdateTime = now
    this.callbacks.update(dt)
    this.callbacks.render()
  }
}
