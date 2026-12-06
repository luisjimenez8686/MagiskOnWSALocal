import { COMBAT } from '../config'
import { Combatant } from './Combatant'

export type EnemyTypeId = 'slime' | 'goblin' | 'boss' | 'pomodoro_boss' | 'ghost' | 'bat' | 'chat_boss'

export interface EnemyDef {
  id: EnemyTypeId
  name: string
  width: number
  height: number
  /** Color principal (placeholder y partículas de muerte). */
  color: string
  hp: number
  attack: number
  attackSpeed: number
  speed: number
  /** Rango cuerpo a cuerpo (px entre bordes). */
  range: number
  gold: number
  xp: number
  isBoss: boolean
  /** Solo aparece de noche: +30% oro y probabilidad de botín. */
  nocturnal?: boolean
}

/** Valores base (oleada 1). Se escalan con `scaleForWave`. */
export const ENEMY_DEFS: Readonly<Record<EnemyTypeId, EnemyDef>> = {
  slime: {
    id: 'slime',
    name: 'Slime',
    width: 24,
    height: 24,
    color: '#4ade80',
    hp: 30,
    attack: 4,
    attackSpeed: 0.8,
    speed: 35,
    range: 6,
    gold: 3,
    xp: 5,
    isBoss: false,
  },
  goblin: {
    id: 'goblin',
    name: 'Goblin',
    width: 28,
    height: 32,
    color: '#ef4444',
    hp: 45,
    attack: 7,
    attackSpeed: 1.2,
    speed: 75,
    range: 8,
    gold: 5,
    xp: 8,
    isBoss: false,
  },
  ghost: {
    id: 'ghost',
    name: 'Fantasma',
    width: 24,
    height: 30,
    color: '#c7d2fe',
    hp: 40,
    attack: 6,
    attackSpeed: 0.9,
    speed: 55,
    range: 8,
    gold: 5,
    xp: 8,
    isBoss: false,
    nocturnal: true,
  },
  bat: {
    id: 'bat',
    name: 'Murciélago',
    width: 24,
    height: 20,
    color: '#6d28d9',
    hp: 28,
    attack: 5,
    attackSpeed: 1.4,
    speed: 95,
    range: 6,
    gold: 4,
    xp: 7,
    isBoss: false,
    nocturnal: true,
  },
  // Jefe del Chat (Twitch): invocado por votación de los espectadores.
  chat_boss: {
    id: 'chat_boss',
    name: 'Jefe del Chat',
    width: 48,
    height: 48,
    color: '#9146ff',
    hp: 45 * 6,
    attack: 9,
    attackSpeed: 0.9,
    speed: 35,
    range: 10,
    gold: 5 * 8,
    xp: 60,
    isBoss: true,
  },
  // Jefe de Oleada: 4x vida y 5x oro respecto a un enemigo normal (goblin).
  boss: {
    id: 'boss',
    name: 'Jefe de Oleada',
    width: 48,
    height: 48,
    color: '#a855f7',
    hp: 45 * 4,
    attack: 10,
    attackSpeed: 0.9,
    speed: 30,
    range: 10,
    gold: 5 * 5,
    xp: 40,
    isBoss: true,
  },
  // Jefe Pomodoro: vida alta y 10x oro.
  pomodoro_boss: {
    id: 'pomodoro_boss',
    name: 'Jefe Pomodoro',
    width: 56,
    height: 56,
    color: '#facc15',
    hp: 45 * 8,
    attack: 9,
    attackSpeed: 0.8,
    speed: 40,
    range: 10,
    gold: 5 * 10,
    xp: 80,
    isBoss: true,
  },
}

export const WAVE_SCALING = { hp: 1.18, attack: 1.12, reward: 1.15 } as const

export function waveScale(wave: number, growth: number): number {
  return Math.pow(growth, Math.max(0, wave - 1))
}

export interface Burn {
  ticksLeft: number
  tickDamage: number
  interval: number
  timer: number
}

let nextEnemyId = 1

export class Enemy extends Combatant {
  readonly id = nextEnemyId++
  readonly attack: number
  readonly gold: number
  readonly xp: number
  burn: Burn | null = null
  /** Ralentización por Hielo (s restantes). */
  chillTime = 0
  /** Nombre mostrado (p. ej. el espectador que invocó al Jefe del Chat). */
  displayName: string
  /** Tiempo desde la muerte (para retirarlo cuando acabe la animación). */
  deathTime = 0

  constructor(
    public readonly def: EnemyDef,
    public readonly wave: number,
  ) {
    super(def.width, def.height, Math.round(def.hp * waveScale(wave, WAVE_SCALING.hp)))
    this.attack = Math.max(1, Math.round(def.attack * waveScale(wave, WAVE_SCALING.attack)))
    this.gold = Math.max(1, Math.round(def.gold * waveScale(wave, WAVE_SCALING.reward)))
    this.xp = Math.max(1, Math.round(def.xp * waveScale(wave, WAVE_SCALING.reward)))
    this.displayName = def.name
    this.anim.loop('walk')
  }

  /** Velocidad de ataque actual (el Hielo la reduce). */
  attackSpeedNow(chillMult: number): number {
    return this.def.attackSpeed * (this.chillTime > 0 ? chillMult : 1)
  }

  tickChill(dt: number): void {
    if (this.chillTime > 0) this.chillTime = Math.max(0, this.chillTime - dt)
  }

  get removable(): boolean {
    return this.dead && this.deathTime >= COMBAT.deathDuration
  }

  applyBurn(tickDamage: number, ticks: number, duration: number): void {
    const interval = duration / ticks
    this.burn = { ticksLeft: ticks, tickDamage, interval, timer: interval }
  }

  /** Avanza la quemadura. Devuelve el daño de tick aplicado este frame (0 si ninguno). */
  tickBurn(dt: number): number {
    const b = this.burn
    if (!b || this.dead) return 0
    b.timer -= dt
    if (b.timer > 0) return 0
    b.timer += b.interval
    b.ticksLeft--
    if (b.ticksLeft <= 0) this.burn = null
    return b.tickDamage
  }
}
