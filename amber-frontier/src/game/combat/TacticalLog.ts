import { CALIBRATION, COMBAT, SPECIALIST } from '../config'
import { GEAR_SLOTS, SPECIALIST_IDS, type GearSlot, type SpecialistId, type TeamState } from '../SpecialistSystem'
import type { SpeciesId } from '../speciesCatalog'
import { isPlayableBiome, type PlayableBiomeId } from '../world/biomes'
import { affinityMult, affinityOf, isPulseKind, PULSE_KINDS, pulseOf, type AffinityEffect, type PulseKind, type StanceState } from './Affinity'

/** (L4·10) Mejora que recomienda el registro. */
export interface UpgradeTip {
  id: SpecialistId
  slot: GearSlot
}

/** (L4·10) Registro Táctico de una expedición (se guarda el último). */
export interface TacticalReport {
  biome: PlayableBiomeId
  level: number
  /** Jefe vencido, o caída ante él. */
  won: boolean
  /** Segundos de combate. */
  seconds: number
  /** Pulso que más daño hizo y su parte del total (0–100). */
  pulse: PulseKind
  share: number
  /** Parte del daño total que golpeó una vulnerabilidad (0–100). */
  weak: number
  /** Daño que no llegó al escuadrón: defensa, escudos, perímetro, bloqueos y fallos. */
  mitigated: number
  downs: number
  tip: UpgradeTip | null
}

/** Contadores de la expedición en curso (sin asignar al registrar). */
export class TacticalLog {
  private readonly damage = new Float64Array(PULSE_KINDS.length)
  private weak = 0
  seconds = 0
  downs = 0

  reset(): void {
    this.damage.fill(0)
    this.weak = 0
    this.seconds = 0
    this.downs = 0
  }

  add(pulse: PulseKind, damage: number, effect: AffinityEffect): void {
    if (!(damage > 0) || !Number.isFinite(damage)) return
    const i = PULSE_KINDS.indexOf(pulse)
    this.damage[i] = (this.damage[i] ?? 0) + damage
    if (effect > 0) this.weak += damage
  }

  total(): number {
    let n = 0
    for (let i = 0; i < this.damage.length; i++) n += this.damage[i] ?? 0
    return n
  }

  /** Resumen al terminar (una vez por expedición: aquí sí se crea un objeto). */
  report(biome: PlayableBiomeId, level: number, won: boolean, mitigated: number): TacticalReport {
    let best = 0
    for (let i = 1; i < this.damage.length; i++) if ((this.damage[i] ?? 0) > (this.damage[best] ?? 0)) best = i
    const total = Math.max(1, this.total())
    return {
      biome,
      level,
      won,
      seconds: Math.round(this.seconds),
      pulse: PULSE_KINDS[best] ?? 'sedative',
      share: Math.round(((this.damage[best] ?? 0) / total) * 100),
      weak: Math.round((this.weak / total) * 100),
      mitigated: Math.round(mitigated),
      downs: this.downs,
      tip: null,
    }
  }
}

/**
 * Mejora recomendada. Tras caer: la vestimenta más atrasada (vida y defensa). Tras vencer: la herramienta
 * que más daño añadiría contra el próximo Jefe, con la afinidad y el modo actuales, por fondo gastado.
 */
export function recommendUpgrade(team: TeamState, stances: StanceState, boss: SpeciesId, won: boolean): UpgradeTip | null {
  // (Extra·4) El nivel de una pieza sigue con su calibración.
  const max = SPECIALIST.maxGearTier + CALIBRATION.max
  const tierOf = (id: SpecialistId, slot: GearSlot): number => team.members[id].gear[slot] + team.members[id].cal[slot]
  if (!won) {
    let worst: SpecialistId | null = null
    for (const id of SPECIALIST_IDS) {
      const tier = tierOf(id, 'outfit')
      if (tier < max && (worst === null || tier < tierOf(worst, 'outfit'))) worst = id
    }
    if (worst !== null) return { id: worst, slot: 'outfit' }
  }
  let best: UpgradeTip | null = null
  let top = 0
  for (const id of SPECIALIST_IDS) {
    const tier = tierOf(id, 'gear')
    if (tier >= max) continue
    const [mult, aps] = COMBAT.role[id]
    const score = (mult * aps * affinityMult(affinityOf(boss, pulseOf(id, stances[id]))) * (team.leader === id ? 1 + COMBAT.leaderBonus : 1)) / (tier + 1)
    if (score > top) {
      top = score
      best = { id, slot: 'gear' }
    }
  }
  if (best !== null) return best
  for (const slot of GEAR_SLOTS) for (const id of SPECIALIST_IDS) if (tierOf(id, slot) < max) return { id, slot }
  return null
}

export function parseReport(v: unknown): TacticalReport | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  if (!isPlayableBiome(o['biome']) || !isPulseKind(o['pulse'])) return null
  const int = (x: unknown, max: number, min = 0): number => (typeof x === 'number' && Number.isFinite(x) ? Math.floor(Math.min(max, Math.max(min, x))) : min)
  const raw = o['tip']
  let tip: UpgradeTip | null = null
  if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
    const r = raw as Record<string, unknown>
    const id = SPECIALIST_IDS.find((x) => x === r['id'])
    const slot = GEAR_SLOTS.find((x) => x === r['slot'])
    if (id !== undefined && slot !== undefined) tip = { id, slot }
  }
  return {
    biome: o['biome'],
    level: int(o['level'], 9999, 1),
    won: o['won'] === true,
    seconds: int(o['seconds'], 1e6),
    pulse: o['pulse'],
    share: int(o['share'], 100),
    weak: int(o['weak'], 100),
    mitigated: int(o['mitigated'], 1e12),
    downs: int(o['downs'], 1e6),
    tip,
  }
}
