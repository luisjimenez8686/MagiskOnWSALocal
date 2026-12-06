import { COMBAT } from './config'
import type { EnemyTypeId } from './entities/Enemy'
import type { Rng } from './types'

/** ¿El siguiente enemigo de esta oleada es el Jefe? (último enemigo de cada 5ª oleada). */
export function isBossSlot(wave: number, waveKills: number): boolean {
  return wave % COMBAT.bossEvery === 0 && waveKills === COMBAT.enemiesPerWave - 1
}

export function nextEnemyType(rng: Rng, wave: number, waveKills: number): EnemyTypeId {
  if (isBossSlot(wave, waveKills)) return 'boss'
  const goblinChance = Math.min(0.6, 0.3 + wave * 0.02)
  return rng() < goblinChance ? 'goblin' : 'slime'
}

/** Registra una baja. Devuelve true si la oleada se completó (y avanza). */
export function registerKill(state: { wave: number; waveKills: number }): boolean {
  state.waveKills++
  if (state.waveKills >= COMBAT.enemiesPerWave) {
    state.wave++
    state.waveKills = 0
    return true
  }
  return false
}
