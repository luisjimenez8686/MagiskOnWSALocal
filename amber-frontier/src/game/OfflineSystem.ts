import { apexOf, bossAtkMult, bossHpMult, comfortLevel, defeatValue, coreApex, enemiesInWave, enemyAtk, enemyHp, isColossal, squadDps, waveRecovery, type SquadStats } from './combat/Combat'
import { isDuoLevel } from './combat/WaveEvents'
import { biomeDifficulty, COMBAT, DUO, FIELD_STATIONS, FORECAST, JOURNEY, LANDMARK, stationFocus, WAVE_VIEW, type FieldStationType } from './config'
import { appearsIn } from './demo'
import { rarityMult } from './ExpeditionSystem'
import { ALL_SPECIES } from './speciesCatalog'
import { SPECIALIST_IDS } from './SpecialistSystem'
import type { PlayableBiomeId } from './world/biomes'
import { marchSeconds } from './world/Journey'

/**
 * Simulador del ciclo de las 6 estaciones de campo, sin dibujar ni tirar dados: avanza estación a estación con los
 * mismos multiplicadores de nivel, la misma dificultad de isla y las mismas recompensas que el juego en vivo, y reparte
 * el resultado por origen. Sirve para la previsión del Mapa y para comprobar el balance.
 *
 * **No concede nada**: la historia solo avanza con la computadora en uso (regla del juego), así que cerrar el juego o
 * dejar el equipo descansando no suma estas cantidades.
 */
export interface FieldPlan {
  stats: SquadStats
  biome: PlayableBiomeId
  level: number
  /** Subir de nivel cuando toca (el avance automático del juego). */
  autoAdvance: boolean
  hours: number
}

export interface FieldForecast {
  hours: number
  /** Estaciones cerradas y objetivos completados de cada tipo. */
  stations: number
  done: Record<FieldStationType, number>
  /** Nivel en el que acaba y Hitos Apex fallados. */
  level: number
  failed: number
  dna: Record<FieldStationType, number>
  funds: Record<FieldStationType, number>
  credits: Record<FieldStationType, number>
  photos: number
}

const perStation = (): Record<FieldStationType, number> => ({ excavation: 0, safari: 0, rescue: 0, apex_milestone: 0 })

export function total(r: Readonly<Record<FieldStationType, number>>): number {
  return r.excavation + r.safari + r.rescue + r.apex_milestone
}

/** Lo que cambia la eficacia del equipo en una estación por tener a su especialista. */
export function stationPace(s: SquadStats, station: FieldStationType): number {
  let sum = 0
  let focused = 0
  for (const id of SPECIALIST_IDS) {
    const [mult, aps] = COMBAT.role[id]
    const d = s.atk[id] * mult * aps
    sum += d
    focused += d * stationFocus(station, id)
  }
  return sum > 0 ? focused / sum : 1
}

export function forecastField(p: FieldPlan): FieldForecast {
  const hours = Math.max(0, Math.min(FORECAST.maxHours, p.hours))
  const out: FieldForecast = { hours, stations: 0, done: perStation(), level: Math.max(1, Math.floor(p.level)), failed: 0, dna: perStation(), funds: perStation(), credits: perStation(), photos: 0 }
  // Promedios de la fauna de la isla, según lo a menudo que se ve cada especie.
  let weight = 0
  let hp = 0
  let atk = 0
  let loot = 0
  for (const s of ALL_SPECIES) {
    if (!appearsIn(s, p.biome)) continue
    weight += s.weight
    hp += s.weight * enemyHp(s.id, p.biome, 1)
    atk += s.weight * enemyAtk(s.id, p.biome, 1)
    loot += s.weight * rarityMult(s.id)
  }
  if (weight <= 0) return out
  hp /= weight
  atk /= weight
  loot /= weight
  // Cuánto sube cada nivel (igual para todas las especies).
  const baseHp = enemyHp('triceratops', p.biome, 1)
  const baseAtk = enemyAtk('triceratops', p.biome, 1)
  const dps = squadDps(p.stats) * FORECAST.ultimates
  const diff = biomeDifficulty(p.biome)
  // Marcha hasta cada estación; lo que la manada pasea ya va dentro del safari.
  const stageSeconds = JOURNEY.march.map((px, i) => Math.max(FIELD_STATIONS.cycle[i] === 'safari' ? WAVE_VIEW.herdSeconds : 0, marchSeconds(px)))
  let left = hours * 3600
  let health = 1
  let fails = 0
  let clears = 0
  let stage = 0
  // Nivel que se resistió: con el mismo equipo no se reintenta (como en el juego).
  let wall = Infinity
  while (left > 0) {
    const level = out.level
    const station = FIELD_STATIONS.cycle[stage] ?? 'excavation'
    const boss = station === 'apex_milestone'
    const rescue = station === 'rescue'
    const apex = apexOf(p.biome, level)
    const duo = boss && isDuoLevel(level) ? 2 : 1
    const kHp = enemyHp('triceratops', p.biome, level) / baseHp
    const kAtk = enemyAtk('triceratops', p.biome, level) / baseAtk
    const n = boss ? duo : rescue ? 1 : Math.min(FORECAST.maxQueue, enemiesInWave(level))
    // En la isla, cada tarea del campo pide menos trabajo (y desgasta en proporción) porque se anda más.
    const ease = boss ? 1 : JOURNEY.work
    const work = (ease * (boss ? enemyHp(apex, p.biome, level) * bossHpMult(p.biome, apex) * (duo > 1 ? DUO.hp : 1) : hp * kHp * (rescue ? COMBAT.eliteHp : 1))) / (dps * stationPace(p.stats, station) * (boss || rescue ? 1 + p.stats.bigDmg : 1))
    const hit = (boss ? enemyAtk(apex, p.biome, level) * bossAtkMult(p.biome, apex) * (duo > 1 ? DUO.atk * (1 + DUO.support) : 1) * FORECAST.gusts * (1 - p.stats.bossRes) : atk * kAtk * (rescue ? COMBAT.eliteAtk : 1) / ease) * (1 - p.stats.def)
    const wear = (n * work * Math.max(0, hit / COMBAT.enemyAttackEvery - p.stats.maxHp * FORECAST.healing * p.stats.healMult)) / p.stats.maxHp
    if (wear >= health) {
      // El Aguante se agota: 3 s para reagruparse y otra vez (o un nivel menos tras dos Hitos fallados).
      left -= (health / wear) * n * work + COMBAT.regroupSeconds
      health = 1
      if (boss) {
        out.failed++
        if (++fails >= COMBAT.bossFailsToLevelDown && out.level > 1) {
          wall = out.level--
          fails = clears = stage = 0
        }
      } else if (++fails > FORECAST.patience && out.level > 1) {
        out.level--
        fails = clears = stage = 0
      }
      continue
    }
    const t = n * (work + FIELD_STATIONS.outro[station]) + (n - 1) * FORECAST.walk + (stageSeconds[stage] ?? 0) + (boss ? JOURNEY.explore.seconds : 0)
    // La última estación puede quedar a medias: cuenta la parte hecha.
    const part = Math.min(1, left / t)
    left -= t
    health = Math.min(1, health - wear + waveRecovery(p.stats))
    const k = n * part
    const rich = boss ? rarityMult(apex) : loot
    out.stations += part
    out.done[station] += k
    out.funds[station] += k * COMBAT.fundsBase * (1 + 0.35 * (level - 1)) * diff * rich * (1 + COMBAT.photoFunds) * (boss ? 6 / duo : rescue ? COMBAT.eliteFunds : station === 'safari' ? FIELD_STATIONS.safariFunds : 1)
    out.dna[station] += k * COMBAT.dnaBase * rich * (1 + COMBAT.paleoDna + p.stats.dna) * (boss ? 4 / duo : rescue ? COMBAT.eliteDna : station === 'excavation' ? FIELD_STATIONS.digDna : 1)
    out.credits[station] += k * defeatValue(rescue, boss, boss ? coreApex(p.biome, apex) : null)
    // Parajes que quedan de paso hasta aquí.
    const met = (((JOURNEY.march[stage] ?? 0) + (JOURNEY.roams[stage] ? JOURNEY.herd.ground : 0) + (boss ? JOURNEY.explore.ground : 0)) / LANDMARK.every) * part
    out.dna[station] += met * LANDMARK.dna
    out.funds[station] += met * LANDMARK.funds * level
    out.credits[station] += met * LANDMARK.traces
    if (station === 'safari' || rescue || (boss && !isColossal(p.biome, level))) out.photos += k * (station === 'safari' ? Math.max(1, work / COMBAT.weakSpotEvery) : work / COMBAT.weakSpotEvery)
    if (part < 1) break
    fails = 0
    if (!boss) {
      stage++
      continue
    }
    stage = 0
    if (++clears >= FORECAST.clears && p.autoAdvance && out.level + 1 < wall && comfortLevel(p.stats, p.biome, out.level + 1) > out.level) {
      out.level++
      clears = 0
    }
  }
  return out
}
