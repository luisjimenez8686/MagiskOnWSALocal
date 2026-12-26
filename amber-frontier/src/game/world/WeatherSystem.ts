import { WEATHER } from '../config'
import { pick, randRange, type Rng } from '../types'
import type { WeatherKind } from './biomes'

/** Climas que solo ayudan, del mejor al más modesto. */
const FAVORABLE: readonly WeatherKind[] = ['mineral', 'aurora', 'spores', 'sandstorm', 'rain', 'clear']

/** Clima dinámico: cambia cada 4–6 min según la lista del bioma (lluvia tropical, niebla, ceniza). */
export class WeatherSystem {
  kind: WeatherKind = 'clear'
  enabled = true
  private timer: number
  /** (L5·16) Climas ya decididos: solo se sortean por adelantado cuando el Observatorio los pide. */
  private readonly queue: WeatherKind[] = []

  constructor(private readonly rng: Rng) {
    this.timer = randRange(rng, WEATHER.minSeconds, WEATHER.maxSeconds)
  }

  get raining(): boolean {
    return this.enabled && this.kind === 'rain'
  }

  /** Lista de climas del lugar actual; devuelve true si cambió. (L4·25) `eclipse`: probabilidad de Eclipse Breve. */
  update(dt: number, options: readonly WeatherKind[], eclipse = 0): boolean {
    this.timer -= dt
    if (this.timer > 0) return false
    this.timer = randRange(this.rng, WEATHER.minSeconds, WEATHER.maxSeconds)
    if (eclipse > 0 && this.kind !== 'eclipse' && this.rng() < eclipse) {
      this.timer = WEATHER.eclipseSeconds
      this.kind = 'eclipse'
      return true
    }
    const next = this.queue.length > 0 && options.includes(this.queue[0] ?? 'clear') ? (this.queue.shift() ?? 'clear') : pick(this.rng, options)
    if (next === this.kind) return false
    this.kind = next
    return true
  }

  /** (L4·27) Pronóstico de la Estación Meteorológica: trae el clima favorable del lugar. True si cambió. */
  forecast(options: readonly WeatherKind[]): boolean {
    for (const k of FAVORABLE) {
      if (!options.includes(k)) continue
      this.timer = WEATHER.maxSeconds
      if (this.kind === k) return false
      this.kind = k
      return true
    }
    return false
  }

  /** s que faltan para el próximo cambio. */
  get left(): number {
    return Math.max(0, this.timer)
  }

  /** (L5·16) Los próximos `n` climas del lugar, en orden. Lo que se anuncia es lo que llega (salvo un eclipse). */
  ahead(options: readonly WeatherKind[], n: number): readonly WeatherKind[] {
    for (let i = this.queue.length - 1; i >= 0; i--) if (!options.includes(this.queue[i] ?? 'eclipse')) this.queue.splice(i, 1)
    while (this.queue.length < n) this.queue.push(pick(this.rng, options))
    return this.queue
  }

  /** (L5·16) Trae un clima ahora mismo y lo mantiene un rato. True si cambia. */
  call(kind: WeatherKind, seconds: number): boolean {
    this.timer = seconds
    if (this.kind === kind) return false
    this.kind = kind
    return true
  }

  /** (L3·50) Mantiene el clima actual (modo Captura). */
  hold(): void {
    this.timer = Number.MAX_SAFE_INTEGER
  }

  /** Al cambiar de bioma el clima debe ser válido allí. */
  sanitize(options: readonly WeatherKind[]): void {
    if (!options.includes(this.kind)) this.kind = 'clear'
  }
}
