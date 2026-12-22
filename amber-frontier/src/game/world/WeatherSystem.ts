import { WEATHER } from '../config'
import { pick, randRange, type Rng } from '../types'
import type { WeatherKind } from './biomes'

/** Clima dinámico: cambia cada 4–6 min según la lista del bioma (lluvia tropical, niebla, ceniza). */
export class WeatherSystem {
  kind: WeatherKind = 'clear'
  enabled = true
  private timer: number

  constructor(private readonly rng: Rng) {
    this.timer = randRange(rng, WEATHER.minSeconds, WEATHER.maxSeconds)
  }

  get raining(): boolean {
    return this.enabled && this.kind === 'rain'
  }

  /** Lista de climas del lugar actual; devuelve true si cambió. */
  update(dt: number, options: readonly WeatherKind[]): boolean {
    this.timer -= dt
    if (this.timer > 0) return false
    this.timer = randRange(this.rng, WEATHER.minSeconds, WEATHER.maxSeconds)
    const next = pick(this.rng, options)
    if (next === this.kind) return false
    this.kind = next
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
