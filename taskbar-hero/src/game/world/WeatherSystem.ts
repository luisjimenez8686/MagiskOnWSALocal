import { t, translatedRecord } from '../../i18n'
import type { ClassId } from '../classes/ClassRegistry'
import { randRange, type Rng } from '../types'
import type { BiomeId } from './BiomeSystem'

/**
 * Clima dinámico por bioma con bonos por clase. Lógica pura: rotación ponderada cada 4–6 min con
 * transición de 2.5 s, rayos de tormenta (8–14 s) y un pool FIJO de 45 partículas que el
 * `WeatherRenderer` solo lee. Nada de esto es interactivo.
 */

export type WeatherKind = 'clear' | 'storm' | 'fog' | 'ash' | 'blizzard'
export type WeatherMode = 'auto' | WeatherKind

export const WEATHER = {
  minSeconds: 240,
  maxSeconds: 360,
  transition: 2.5,
  lightningMin: 8,
  lightningMax: 14,
  lightningFlash: 0.18,
  lightningHitChance: 0.4,
  lightningDamageRatio: 0.5,
  maxParticles: 45,
} as const

export const WEATHER_WEIGHTS: Readonly<Record<BiomeId, Partial<Record<WeatherKind, number>>>> = {
  forest: { clear: 45, storm: 30, fog: 25 },
  catacombs: { clear: 30, fog: 45, storm: 25 },
  volcano: { clear: 35, ash: 65 },
  tundra: { clear: 30, blizzard: 55, fog: 15 },
  coast: { clear: 30, storm: 45, fog: 25 },
  astral: { clear: 55, fog: 20, storm: 25 },
}

export const WEATHER_INFO: Readonly<Record<WeatherKind, { icon: string; name: string; color: string }>> = {
  clear: { icon: '☀️', get name() { return t('ui.weather.clear') }, color: '#fde68a' },
  storm: { icon: '⛈️', get name() { return t('ui.weather.storm') }, color: '#93c5fd' },
  fog: { icon: '🌫️', get name() { return t('ui.weather.fog') }, color: '#cbd5e1' },
  ash: { icon: '🌋', get name() { return t('ui.weather.ash') }, color: '#fdba74' },
  blizzard: { icon: '❄️', get name() { return t('ui.weather.blizzard') }, color: '#bae6fd' },
}

export const WEATHER_MODE_LABEL: Readonly<Record<WeatherMode, string>> = translatedRecord(
  ['auto', 'clear', 'storm', 'fog', 'ash', 'blizzard'],
  (k) => `settings.weatherMode.${k}`,
)

export function isWeatherMode(v: unknown): v is WeatherMode {
  return v === 'auto' || v === 'clear' || v === 'storm' || v === 'fog' || v === 'ash' || v === 'blizzard'
}

/** Modificadores temporales del clima (nunca tocan los stats permanentes). */
export interface WeatherModifiers {
  goldMult: number
  attackMult: number
  attackSpeedMult: number
  critBonus: number
  lifestealBonus: number
  energyChargeMult: number
  /** Velocidad de ataque de los enemigos. */
  enemyAttackSpeedMult: number
  /** Daño extra del héroe. */
  damageMult: number
  /** Texto de 1 línea para el tooltip ('' si no hay bono). */
  label: string
}

const NEUTRAL: WeatherModifiers = {
  goldMult: 1,
  attackMult: 1,
  attackSpeedMult: 1,
  critBonus: 0,
  lifestealBonus: 0,
  energyChargeMult: 1,
  enemyAttackSpeedMult: 1,
  damageMult: 1,
  label: '',
}

export function weatherModifiers(kind: WeatherKind, classId: ClassId): WeatherModifiers {
  switch (kind) {
    case 'clear':
      return { ...NEUTRAL, goldMult: 1.1, label: 'Todas las clases: +10% Oro' }
    case 'storm':
      return classId === 'mage'
        ? { ...NEUTRAL, attackMult: 1.2, energyChargeMult: 1.25, label: 'Archimago: +20% Daño, +25% Energía' }
        : { ...NEUTRAL, label: 'Bono solo para el Archimago (+20% Daño, +25% Energía)' }
    case 'fog':
      return classId === 'archer'
        ? { ...NEUTRAL, critBonus: 0.15, attackSpeedMult: 1.15, label: 'Montaraz: +15% Crítico, +15% Vel. Ataque' }
        : { ...NEUTRAL, label: 'Bono solo para el Montaraz (+15% Crítico y Vel. Ataque)' }
    case 'ash':
      return classId === 'warrior'
        ? { ...NEUTRAL, attackMult: 1.2, lifestealBonus: 0.05, label: 'Paladín: +20% Daño, +5% Robo de Vida' }
        : { ...NEUTRAL, label: 'Bono solo para el Paladín (+20% Daño, +5% Robo de Vida)' }
    case 'blizzard': {
      const bonus = classId === 'warrior' || classId === 'archer'
      return {
        ...NEUTRAL,
        enemyAttackSpeedMult: 0.8,
        damageMult: bonus ? 1.15 : 1,
        label: bonus ? 'Enemigos -20% Vel. Ataque · Tu clase: +15% Daño' : 'Enemigos -20% Vel. Ataque',
      }
    }
  }
}

export interface WeatherParticle {
  active: boolean
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  size: number
  /** 0 = gota/copo/ceniza normal, 1 = brasa, 2 = salpicadura, 3 = ráfaga de viento. */
  variant: number
  phase: number
}

/** Rayo visible (estado de animación). */
export interface Lightning {
  x: number
  time: number
  seed: number
}

export class WeatherSystem {
  kind: WeatherKind = 'clear'
  /** Clima anterior que se desvanece durante la transición. */
  previous: WeatherKind = 'clear'
  /** 0 → 1 en 2.5 s tras cada cambio. */
  intensity = 1
  enabled = true
  mode: WeatherMode = 'auto'
  readonly particles: WeatherParticle[] = Array.from({ length: WEATHER.maxParticles }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    age: 0,
    life: 1,
    size: 2,
    variant: 0,
    phase: 0,
  }))
  lightning: Lightning | null = null
  /** Rayo recién caído este frame (el mundo decide si golpea al enemigo). */
  strikeX: number | null = null
  private timer: number
  private lightningTimer: number
  private spawnAcc = 0
  private biome: BiomeId = 'forest'

  constructor(private readonly rng: Rng) {
    this.timer = randRange(rng, WEATHER.minSeconds, WEATHER.maxSeconds)
    this.lightningTimer = randRange(rng, WEATHER.lightningMin, WEATHER.lightningMax)
  }

  /** Clima que cuenta para bonos y visuales ('clear' sin bonos si está desactivado). */
  get active(): WeatherKind {
    return this.enabled ? this.kind : 'clear'
  }

  modifiers(classId: ClassId): WeatherModifiers {
    if (!this.enabled) return NEUTRAL
    return weatherModifiers(this.kind, classId)
  }

  /** Elige un clima con los pesos del bioma. */
  pick(biome: BiomeId): WeatherKind {
    const weights = WEATHER_WEIGHTS[biome]
    const entries = Object.entries(weights) as [WeatherKind, number][]
    const total = entries.reduce((a, [, w]) => a + w, 0)
    let roll = this.rng() * total
    for (const [k, w] of entries) {
      roll -= w
      if (roll < 0) return k
    }
    return 'clear'
  }

  /** Cambia el clima con transición. Devuelve true si cambió. */
  set(kind: WeatherKind): boolean {
    if (kind === this.kind) return false
    this.previous = this.kind
    this.kind = kind
    this.intensity = 0
    this.lightning = null
    this.lightningTimer = randRange(this.rng, WEATHER.lightningMin, WEATHER.lightningMax)
    return true
  }

  /** Al cambiar de bioma: re-evalúa si el clima actual no existe allí. Devuelve true si cambió. */
  onBiome(biome: BiomeId): boolean {
    this.biome = biome
    if (this.mode !== 'auto') return false
    if ((WEATHER_WEIGHTS[biome][this.kind] ?? 0) > 0) return false
    this.timer = randRange(this.rng, WEATHER.minSeconds, WEATHER.maxSeconds)
    return this.set(this.pick(biome))
  }

  /** Aplica el selector de Ajustes. Devuelve true si cambió el clima. */
  setMode(mode: WeatherMode, enabled: boolean): boolean {
    this.enabled = enabled
    if (mode === this.mode) return false
    this.mode = mode
    if (mode !== 'auto') return this.set(mode)
    this.timer = randRange(this.rng, WEATHER.minSeconds, WEATHER.maxSeconds)
    return (WEATHER_WEIGHTS[this.biome][this.kind] ?? 0) > 0 ? false : this.set(this.pick(this.biome))
  }

  /** Avanza rotación, rayos y partículas. Devuelve true si el clima cambió por rotación. */
  update(dt: number, width: number, groundTop: number): boolean {
    this.strikeX = null
    let changed = false
    if (this.intensity < 1) this.intensity = Math.min(1, this.intensity + dt / WEATHER.transition)
    if (this.mode === 'auto') {
      this.timer -= dt
      if (this.timer <= 0) {
        this.timer = randRange(this.rng, WEATHER.minSeconds, WEATHER.maxSeconds)
        changed = this.set(this.pick(this.biome))
      }
    }
    const kind = this.active
    if (this.lightning) {
      this.lightning.time += dt
      if (this.lightning.time >= WEATHER.lightningFlash) this.lightning = null
    }
    if (kind === 'storm' && this.enabled) {
      this.lightningTimer -= dt
      if (this.lightningTimer <= 0) {
        this.lightningTimer = randRange(this.rng, WEATHER.lightningMin, WEATHER.lightningMax)
        const x = Math.round(randRange(this.rng, width * 0.1, width * 0.9))
        this.lightning = { x, time: 0, seed: Math.floor(this.rng() * 1000) }
        this.strikeX = x
      }
    }
    this.updateParticles(dt, width, groundTop, kind)
    return changed
  }

  /** El mundo redirige el rayo sobre el enemigo (40%). */
  redirectLightning(x: number): void {
    if (this.lightning) this.lightning.x = Math.round(x)
  }

  private updateParticles(dt: number, width: number, groundTop: number, kind: WeatherKind): void {
    for (const p of this.particles) {
      if (!p.active) continue
      p.age += dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.variant === 1 || (kind === 'ash' && p.variant === 0)) p.x += Math.sin(p.age * 2 + p.phase) * 8 * dt
      if (p.age >= p.life || p.x < -20 || p.x > width + 20) {
        p.active = false
        continue
      }
      // La lluvia salpica al tocar el suelo.
      if (p.y >= groundTop && p.variant === 0 && (kind === 'storm' || kind === 'blizzard')) {
        if (kind === 'storm') {
          p.variant = 2
          p.y = groundTop
          p.vx = 0
          p.vy = 0
          p.age = 0
          p.life = 0.12
        } else {
          p.active = false
        }
      }
    }
    // Ritmo de aparición según clima (escalado por la transición).
    const rate =
      kind === 'storm' ? 90 : kind === 'blizzard' ? 70 : kind === 'ash' ? 14 : kind === 'fog' ? 0 : 0
    this.spawnAcc += rate * this.intensity * dt
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1
      const p = this.particles.find((q) => !q.active)
      if (!p) {
        this.spawnAcc = 0
        break
      }
      this.spawn(p, kind, width, groundTop)
    }
  }

  private spawn(p: WeatherParticle, kind: WeatherKind, width: number, groundTop: number): void {
    const r = this.rng
    p.active = true
    p.age = 0
    p.phase = r() * 6.28
    p.variant = 0
    switch (kind) {
      case 'storm':
        p.x = randRange(r, -20, width + 40)
        p.y = randRange(r, 0, 20)
        p.vx = -110
        p.vy = 420
        p.size = 1
        p.life = 1
        break
      case 'blizzard':
        if (r() < 0.12) {
          // Ráfaga de viento horizontal muy tenue.
          p.variant = 3
          p.x = width + 10
          p.y = randRange(r, 30, groundTop - 6)
          p.vx = -520
          p.vy = 0
          p.size = 24 + Math.floor(r() * 30)
          p.life = 3
          break
        }
        p.x = randRange(r, 0, width + 160)
        p.y = randRange(r, 0, groundTop * 0.6)
        p.vx = -260 - r() * 80
        p.vy = 60 + r() * 40
        p.size = r() < 0.4 ? 3 : 2
        p.life = 4
        break
      case 'ash':
        p.variant = r() < 0.3 ? 1 : 0
        p.x = randRange(r, 0, width + 40)
        p.y = randRange(r, 0, groundTop - 10)
        p.vx = -14 - r() * 10
        p.vy = 10 + r() * 8
        p.size = 2
        p.life = 5 + r() * 3
        break
      default:
        p.active = false
    }
  }
}
