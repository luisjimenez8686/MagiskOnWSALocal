import { COMBAT } from './config'
import { BIOME_ROSTERS, NIGHT_ENEMIES, pickBiomeEnemy, type EnemyTypeId } from './entities/EnemyRegistry'
import { biomeForWave } from './world/BiomeSystem'
import type { Rng } from './types'

/** ¿El siguiente enemigo de esta oleada es el Jefe? (último enemigo de cada 5ª oleada). */
export function isBossSlot(wave: number, waveKills: number): boolean {
  return wave % COMBAT.bossEvery === 0 && waveKills === COMBAT.enemiesPerWave - 1
}

/**
 * Cada bioma genera sus propios monstruos y su jefe único (cada 5 oleadas).
 * `nightChance`: probabilidad de enemigos nocturnos (Vampiro Alado / Espectro de la Torre).
 */
export function nextEnemyType(rng: Rng, wave: number, waveKills: number, nightChance = 0): EnemyTypeId {
  const biome = biomeForWave(wave).id
  if (isBossSlot(wave, waveKills)) return BIOME_ROSTERS[biome].boss
  if (nightChance > 0 && rng() < nightChance) return NIGHT_ENEMIES[rng() < 0.5 ? 0 : 1] ?? 'vampire_bat'
  return pickBiomeEnemy(rng, biome, wave)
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
