import { t } from '../../i18n'
import { EXPEDITION, HERO_BASE } from '../config'
import { ELITE_AFFIXES, eliteMods } from '../entities/EliteAffixes'
import { enemyScale, NO_MODS, type EnemyMods } from '../entities/Enemy'
import { BIOME_ROSTERS, ENEMY_DEFS, type EnemyDef } from '../entities/EnemyRegistry'
import { MECHANICS, REGIONS, type PlayableRegionId } from '../world/RegionRegistry'

/**
 * Índice de Poder: compara al héroe con lo que exige cada nivel de expedición. Lógica pura.
 *
 * En un duelo el héroe gana si dps_héroe × vida_héroe > Σ (vida_enemigo × dps_enemigo):
 * el daño que recibe es la suma, enemigo a enemigo, del tiempo que tarda en derrotarlo por el
 * dps de ese enemigo. Por eso Poder = √(dps × vida efectiva) y el Poder recomendado es la raíz
 * de la "amenaza" de la oleada más dura (la 4.ª, con su Élite) o del Jefe, la que sea mayor.
 */

export interface PowerInput {
  attack: number
  attackSpeed: number
  critChance: number
  /** Multiplicador de crítico (2 = x2). */
  critMultiplier: number
  maxHp: number
  /** Reducción de daño del equipo y talentos (0..1). */
  defensePercent: number
  /** Daño por segundo extra (ejército). */
  extraDps?: number
}

export function heroPower(s: PowerInput): number {
  const dps = s.attack * s.attackSpeed * (1 + s.critChance * (s.critMultiplier - 1)) + (s.extraDps ?? 0)
  const ehp = s.maxHp / Math.max(0.05, 1 - s.defensePercent)
  return Math.sqrt(Math.max(0, dps * ehp))
}

/** Mods de la región tal y como los aplica el combate. */
export function regionEnemyMods(region: PlayableRegionId): EnemyMods {
  const m = MECHANICS[REGIONS[region].worldMechanic]
  if (REGIONS[region].worldMechanic === 'none') return { ...NO_MODS }
  return {
    hpMult: m.enemyHpMult,
    attackSpeedMult: m.enemyAttackSpeedMult,
    regenRatio: m.enemyRegenRatio,
    shieldRatio: m.enemyShieldRatio,
    damageMult: m.damageMult,
    critChance: m.critBonus,
  }
}

/** Vida (con escudo y regeneración aproximada) × daño por segundo de un enemigo. */
function threat(def: EnemyDef, wave: number, mods: EnemyMods): number {
  const hp = def.hp * enemyScale(wave, 'hp') * mods.hpMult * (1 + mods.shieldRatio) * (1 + mods.regenRatio * 4)
  const dps = def.attack * enemyScale(wave, 'attack') * mods.damageMult * def.attackSpeed * mods.attackSpeedMult * (1 + mods.critChance)
  return hp * dps
}

function waveSizeFor(tier: number): number {
  return Math.min(EXPEDITION.maxWaveSize, EXPEDITION.enemiesPerStage + Math.floor((tier - 1) / EXPEDITION.waveGrowthEvery))
}

/** Poder recomendado para superar un nivel de expedición completo (oleadas + Jefe). */
export function recommendedPower(region: PlayableRegionId, tier: number): number {
  const def = REGIONS[region]
  const roster = BIOME_ROSTERS[def.biomeId]
  const mods = regionEnemyMods(region)
  const wave = (s: number): number => (Math.max(1, tier) - 1) * EXPEDITION.powerPerTier + s + def.powerOffset
  // Oleada 4: enemigos normales promedio + la Élite del bioma.
  const w4 = wave(EXPEDITION.stages - 1)
  const normals = roster.normals.map((id) => threat(ENEMY_DEFS[id], w4, mods))
  const avg = normals.reduce((a, b) => a + b, 0) / Math.max(1, normals.length)
  const size = waveSizeFor(tier)
  const eliteAvg =
    roster.normals.map((id) => threat(ENEMY_DEFS[id], w4, eliteMods(mods, ELITE_AFFIXES[def.biomeId]))).reduce((a, b) => a + b, 0) /
    Math.max(1, roster.normals.length)
  const waveThreat = avg * (size - 1) + eliteAvg
  const bossThreat = threat(ENEMY_DEFS[roster.boss], wave(EXPEDITION.stages), mods)
  const raw = Math.sqrt(Math.max(waveThreat, bossThreat))
  // En el Nv.1 el héroe sube varios niveles mientras lo juega: se pide menos de entrada.
  const firstTier = Math.max(1, tier) === 1 ? FIRST_TIER_DISCOUNT : 1
  return RECOMMENDED_CALIBRATION.scale * Math.pow(raw, RECOMMENDED_CALIBRATION.exponent) * firstTier
}

/**
 * Calibración con simulaciones de 6–8 h (las 3 clases): entre oleadas el héroe se cura un 35% y
 * el robo de vida, las mascotas, la Definitiva y los bonos del Bestiario (que crecen con las bajas)
 * ayudan cada vez más, así que la exigencia real crece algo más despacio que la teórica:
 * recomendado = 10.7 × amenaza^(0.5 × 0.535). Recalibrada con la curva polinómica de vida enemiga:
 * al superar cada nivel el héroe tenía 0.7–1.6× este valor.
 */
/** Exigencia del primer nivel de expedición respecto a la teórica. */
export const FIRST_TIER_DISCOUNT = 0.3

export const RECOMMENDED_CALIBRATION = { scale: 10.7, exponent: 0.535 } as const

export type PowerVerdict = 'easy' | 'fair' | 'risky' | 'deadly'

export function powerVerdict(power: number, recommended: number): PowerVerdict {
  const r = power / Math.max(1, recommended)
  if (r >= 1.5) return 'easy'
  if (r >= 1) return 'fair'
  if (r >= 0.75) return 'risky'
  return 'deadly'
}

export const VERDICT_INFO: Readonly<Record<PowerVerdict, { label: string; color: string }>> = {
  easy: { get label() { return t('verdict.easy.label') }, color: '#86efac' },
  fair: { get label() { return t('verdict.fair.label') }, color: '#fde68a' },
  risky: { get label() { return t('verdict.risky.label') }, color: '#fb923c' },
  deadly: { get label() { return t('verdict.deadly.label') }, color: '#f87171' },
}

/** Multiplicador de crítico base, expuesto para quien calcula el Poder. */
export const BASE_CRIT_MULT = HERO_BASE.critMultiplier
