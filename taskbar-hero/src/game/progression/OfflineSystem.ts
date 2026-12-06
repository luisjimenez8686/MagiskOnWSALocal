import { HERO_BASE } from '../config'
import { ENEMY_DEFS, enemyScale, waveScale, WAVE_SCALING } from '../entities/Enemy'
import type { StatBlock } from '../stats'

/** Progreso offline y Modo Campamento AFK. Lógica pura. */
export const OFFLINE = {
  minSeconds: 2 * 60,
  maxSeconds: 12 * 60 * 60,
  /** Tiempo medio de caminar + reaparición entre enemigos (s). */
  overheadPerKill: 4,
  /** Fracción de eficiencia respecto al juego activo. */
  efficiency: 0.75,
} as const

export interface OfflineReward {
  seconds: number
  kills: number
  gold: number
}

/** Calcula lo ganado mientras la app estaba cerrada, según el DPS actual. Null si no aplica. */
export function computeOfflineReward(
  elapsedMs: number,
  stats: StatBlock,
  wave: number,
  goldMult: number,
  /** Plaza y Fogata del Bastión (1.1 = +10%). La Guardia Dominical nunca se aplica aquí. */
  efficiencyMult = 1,
): OfflineReward | null {
  const elapsed = elapsedMs / 1000
  if (!Number.isFinite(elapsed) || elapsed < OFFLINE.minSeconds) return null
  const seconds = Math.min(OFFLINE.maxSeconds, elapsed)
  const dps = stats.attack * stats.attackSpeed * (1 + stats.critChance * (HERO_BASE.critMultiplier - 1))
  const avgHp = ((ENEMY_DEFS.goblin_raider.hp + ENEMY_DEFS.orc_warrior.hp) / 2) * enemyScale(wave, 'hp')
  const avgGold = ((ENEMY_DEFS.goblin_raider.gold + ENEMY_DEFS.orc_warrior.gold) / 2) * waveScale(wave, WAVE_SCALING.reward)
  const perKill = avgHp / Math.max(1, dps) + OFFLINE.overheadPerKill
  const kills = Math.floor((seconds / perKill) * OFFLINE.efficiency * efficiencyMult)
  if (kills <= 0) return null
  return { seconds: Math.round(seconds), kills, gold: Math.round(kills * avgGold * goldMult) }
}

export const CAMP = {
  defaultMinutes: 5,
  hpRegenPerSecond: 0.01, // 1% de HP máx por segundo
  energyPerSecond: 0.5,
  sparkInterval: 0.25,
} as const

/**
 * Detector de inactividad (AFK): si no llegan pulsos de actividad durante `thresholdSeconds`,
 * el héroe vuelve a descansar a su Bastión hasta que regrese la actividad.
 */
export class CampSystem {
  idleSeconds = 0
  active = false
  thresholdSeconds = CAMP.defaultMinutes * 60

  /** Hubo actividad: reinicia el contador. Devuelve true si esto terminó el campamento. */
  activity(): boolean {
    this.idleSeconds = 0
    if (!this.active) return false
    this.active = false
    return true
  }

  /** Fuerza el campamento (botón de prueba). */
  forceIdle(): void {
    this.idleSeconds = this.thresholdSeconds
  }

  /** Devuelve true en el instante en que debe empezar el campamento. */
  update(dt: number, canStart: boolean): boolean {
    if (this.active) return false
    this.idleSeconds += dt
    if (this.idleSeconds >= this.thresholdSeconds && canStart) {
      this.active = true
      return true
    }
    return false
  }
}
