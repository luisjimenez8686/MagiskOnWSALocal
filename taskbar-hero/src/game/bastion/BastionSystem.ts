import { t } from '../../i18n'
import { BASTION, STREAK } from '../config'
import type { GameEventBus } from '../events/GameEventBus'

/**
 * Bastión Medieval Reconstruible. Lógica pura.
 * - Piedra de Reino (`stone`): recurso permanente, nunca se reinicia al Ascender.
 * - 4 estructuras con niveles 0 (Ruinas) … 3 (Maestro), coste en oro + piedra y hitos para Nv.3.
 * - Bien Descansado: buff que se acumula en el Bastión y se gasta combatiendo.
 */
export type BuildingId = 'courtyard' | 'smithy' | 'arcane_tower' | 'tavern'
export const BUILDING_IDS: readonly BuildingId[] = ['smithy', 'courtyard', 'tavern', 'arcane_tower']
export const MAX_BUILDING_LEVEL = 3

export interface BastionState {
  stone: number
  /** Piedra ganada en total (estadística). */
  stoneLifetime: number
  levels: Record<BuildingId, number>
  /** Segundos de Bien Descansado disponibles. */
  restedSeconds: number
  pomodorosCompleted: number
}

export function newBastionState(): BastionState {
  return {
    stone: 0,
    stoneLifetime: 0,
    levels: { courtyard: 0, smithy: 0, arcane_tower: 0, tavern: 0 },
    restedSeconds: 0,
    pomodorosCompleted: 0,
  }
}

/** Datos externos que deciden los hitos de Nivel 3. */
export interface BastionMilestones {
  seals: number
  longestStreak: number
  contractsCompleted: number
}

export interface BuildingDef {
  id: BuildingId
  name: string
  icon: string
  /** Bono de un nivel 0..3 (texto). */
  bonusText(level: number): string
  /** Coste para subir a Nv.1, Nv.2 y Nv.3. */
  costs: readonly [Cost, Cost, Cost]
  /** Requisito extra para el Nivel 3 (null = ninguno). */
  masterRequirement: { label: string; met(m: BastionMilestones, s: BastionState): boolean } | null
}

export interface Cost {
  gold: number
  stone: number
}

const pct = (v: number): string => `${Math.round(v * 100)}%`

/** Tablas de bonos por nivel (índice = nivel 0..3). */
export const BASTION_TABLE = {
  offlineEfficiency: [0, 0.1, 0.2, 0.35],
  forgeDiscount: [0, 0.1, 0.2, 0.3],
  equipmentStat: [0, 0.05, 0.1, 0.15],
  energyCharge: [0, 0.1, 0.2, 0.3],
  pomodoroReward: [0, 0.1, 0.2, 0.3],
  gold: [0, 0.05, 0.1, 0.15],
  /** Tope de Bien Descansado (min). Nv.0 = 10 min. */
  restedCapMinutes: [10, 15, 25, 40],
  /** Racha más larga que sube la Plaza automáticamente. */
  courtyardStreak: [0, 3, 7, 14],
} as const

const at = (table: readonly number[], lv: number): number => table[Math.max(0, Math.min(MAX_BUILDING_LEVEL, lv))] ?? 0

export const BUILDINGS: Readonly<Record<BuildingId, BuildingDef>> = {
  courtyard: {
    id: 'courtyard',
    get name() {
      return t('bld.courtyard.name')
    },
    icon: '🔥',
    bonusText: (l) => (l <= 0 ? t('bld.noBonus') : t('bld.courtyard.bonus', { pct: pct(at(BASTION_TABLE.offlineEfficiency, l)) })),
    costs: [
      { gold: 250, stone: 4 },
      { gold: 1200, stone: 12 },
      { gold: 5000, stone: 30 },
    ],
    masterRequirement: null,
  },
  smithy: {
    id: 'smithy',
    get name() {
      return t('bld.smithy.name')
    },
    icon: '⚒️',
    bonusText: (l) =>
      l <= 0
        ? t('bld.noBonus')
        : t('bld.smithy.bonus', { discount: pct(at(BASTION_TABLE.forgeDiscount, l)), stats: pct(at(BASTION_TABLE.equipmentStat, l)) }),
    costs: [
      { gold: 400, stone: 5 },
      { gold: 1800, stone: 15 },
      { gold: 7000, stone: 35 },
    ],
    masterRequirement: { get label() { return t('bld.smithy.masterRequirement.label') }, met: (m) => m.seals >= 1 },
  },
  arcane_tower: {
    id: 'arcane_tower',
    get name() {
      return t('bld.arcane_tower.name')
    },
    icon: '🔮',
    bonusText: (l) =>
      l <= 0
        ? t('bld.noBonus')
        : t('bld.arcane_tower.bonus', { energy: pct(at(BASTION_TABLE.energyCharge, l)), pomodoro: pct(at(BASTION_TABLE.pomodoroReward, l)) }),
    costs: [
      { gold: 500, stone: 6 },
      { gold: 2200, stone: 16 },
      { gold: 8000, stone: 40 },
    ],
    masterRequirement: {
      get label() {
        return t('bld.arcane_tower.masterRequirement.label')
      },
      met: (m, s) => m.seals >= 2 || s.pomodorosCompleted >= 3,
    },
  },
  tavern: {
    id: 'tavern',
    get name() {
      return t('bld.tavern.name')
    },
    icon: '🍺',
    bonusText: (l) =>
      l === 0
        ? t('bld.tavern.bonus0', { min: at(BASTION_TABLE.restedCapMinutes, 0) })
        : t('bld.tavern.bonus', { gold: pct(at(BASTION_TABLE.gold, l)), min: at(BASTION_TABLE.restedCapMinutes, l) }),
    costs: [
      { gold: 350, stone: 5 },
      { gold: 1500, stone: 14 },
      { gold: 6000, stone: 32 },
    ],
    masterRequirement: {
      get label() {
        return t('bld.tavern.masterRequirement.label')
      },
      met: (m) => m.longestStreak >= 7 || m.contractsCompleted >= 10,
    },
  },
}

export interface BastionModifiers {
  /** Multiplicador de la eficiencia offline (1.1 = +10%). */
  offlineEfficiencyMult: number
  /** Multiplicador de coste de oro en la Forja (0.9 = −10%). */
  forgeCostMult: number
  /** Multiplicador de las stats del arma/armadura equipada. */
  equipmentStatMult: number
  /** Multiplicador de carga de energía del Ultimate. */
  energyChargeMult: number
  /** Multiplicador de recompensas del Pomodoro. */
  pomodoroRewardMult: number
  /** Multiplicador global de oro. */
  goldMult: number
  /** Tope de Bien Descansado (s). */
  restedCapSeconds: number
  /** Máximo de Escudos de Racha. */
  maxShields: number
}

/** Bonos activos según los niveles de los edificios. */
export function getBastionModifiers(levels: Readonly<Record<BuildingId, number>>): BastionModifiers {
  return {
    offlineEfficiencyMult: 1 + at(BASTION_TABLE.offlineEfficiency, levels.courtyard),
    forgeCostMult: 1 - at(BASTION_TABLE.forgeDiscount, levels.smithy),
    equipmentStatMult: 1 + at(BASTION_TABLE.equipmentStat, levels.smithy),
    energyChargeMult: 1 + at(BASTION_TABLE.energyCharge, levels.arcane_tower),
    pomodoroRewardMult: 1 + at(BASTION_TABLE.pomodoroReward, levels.arcane_tower),
    goldMult: 1 + at(BASTION_TABLE.gold, levels.tavern),
    restedCapSeconds: at(BASTION_TABLE.restedCapMinutes, levels.tavern) * 60,
    maxShields: levels.courtyard >= MAX_BUILDING_LEVEL ? STREAK.courtyardMaxShields : STREAK.baseMaxShields,
  }
}

export type UpgradeCheck =
  | { ok: true; cost: Cost }
  | { ok: false; reason: 'max' | 'gold' | 'stone' | 'requirement'; cost: Cost | null; requirement?: string }

export class BastionSystem {
  constructor(
    public state: BastionState,
    private readonly bus: GameEventBus,
    /** Multiplicador de Piedra (Guardia Dominical). */
    private readonly stoneMult: () => number = () => 1,
  ) {}

  get modifiers(): BastionModifiers {
    return getBastionModifiers(this.state.levels)
  }

  /** Concede Piedra de Reino automáticamente según los eventos del juego. */
  attach(): void {
    const s = BASTION.stone
    this.bus.on('expedition_completed', (e) => this.grant(s.expedition + Math.floor(e.tier / s.expeditionTierStep), 'expedition'))
    this.bus.on('daily_quest_completed', () => this.grant(s.dailyQuest, 'contract'))
    this.bus.on('daily_chest_claimed', () => this.grant(s.dailyChest, 'chest'))
    this.bus.on('streak_day_completed', () => this.grant(s.streakDay, 'streak'))
    this.bus.on('pomodoro_completed', () => {
      this.state.pomodorosCompleted++
      this.grant(s.pomodoro, 'pomodoro')
    })
  }

  /** Suma piedra (aplica la Guardia Dominical). Devuelve lo concedido. */
  grant(base: number, source: string): number {
    const amount = Math.max(0, Math.round(base * this.stoneMult()))
    if (amount <= 0) return 0
    this.state.stone += amount
    this.state.stoneLifetime += amount
    this.bus.emit({ type: 'bastion_stone_gained', amount, source })
    return amount
  }

  level(id: BuildingId): number {
    return this.state.levels[id]
  }

  nextCost(id: BuildingId): Cost | null {
    const lv = this.state.levels[id]
    return lv >= MAX_BUILDING_LEVEL ? null : (BUILDINGS[id].costs[lv] ?? null)
  }

  check(id: BuildingId, gold: number, m: BastionMilestones): UpgradeCheck {
    const cost = this.nextCost(id)
    if (!cost) return { ok: false, reason: 'max', cost: null }
    const req = BUILDINGS[id].masterRequirement
    if (this.state.levels[id] === MAX_BUILDING_LEVEL - 1 && req && !req.met(m, this.state)) {
      return { ok: false, reason: 'requirement', cost, requirement: req.label }
    }
    if (this.state.stone < cost.stone) return { ok: false, reason: 'stone', cost }
    if (gold < cost.gold) return { ok: false, reason: 'gold', cost }
    return { ok: true, cost }
  }

  /** Mejora el edificio cobrando la piedra. Devuelve el oro a cobrar, o null si no se pudo. */
  upgrade(id: BuildingId, gold: number, m: BastionMilestones): number | null {
    const c = this.check(id, gold, m)
    if (!c.ok) return null
    this.state.stone -= c.cost.stone
    this.setLevel(id, this.state.levels[id] + 1)
    return c.cost.gold
  }

  /** La Plaza crece sola con la racha más larga (nunca baja). Devuelve true si subió. */
  syncCourtyard(longestStreak: number): boolean {
    let lv = 0
    BASTION_TABLE.courtyardStreak.forEach((days, i) => {
      if (i > 0 && longestStreak >= days) lv = i
    })
    if (lv <= this.state.levels.courtyard) return false
    this.setLevel('courtyard', lv)
    return true
  }

  private setLevel(id: BuildingId, level: number): void {
    this.state.levels[id] = Math.min(MAX_BUILDING_LEVEL, level)
    this.bus.emit({ type: 'bastion_upgraded', building: id, level: this.state.levels[id] })
    this.clampRested()
  }

  // ---------- Bien Descansado ----------

  get restedActive(): boolean {
    return this.state.restedSeconds > 0
  }

  /** En el Bastión: acumula 3 s de buff por segundo, hasta el tope de la Taberna. */
  accrueRested(dt: number): void {
    const cap = this.modifiers.restedCapSeconds
    this.state.restedSeconds = Math.min(cap, this.state.restedSeconds + dt * BASTION.restedPerSecond)
  }

  /** Buff completo (Refugio de Fin de Semana). */
  fillRested(): void {
    this.state.restedSeconds = this.modifiers.restedCapSeconds
  }

  /** En combate: consume el buff. */
  consumeRested(dt: number): void {
    if (this.state.restedSeconds > 0) this.state.restedSeconds = Math.max(0, this.state.restedSeconds - dt)
  }

  private clampRested(): void {
    this.state.restedSeconds = Math.min(this.modifiers.restedCapSeconds, this.state.restedSeconds)
  }

  /** Debug. */
  /** Gasta Piedra (ya comprobada) en obras del Reino. */
  spendStone(amount: number): void {
    this.state.stone = Math.max(0, this.state.stone - Math.max(0, amount))
  }

  /** Piedra de la Cantera del Reino (sin multiplicadores). */
  addProduced(amount: number): void {
    this.state.stone += amount
    this.state.stoneLifetime += amount
  }

  debugGrant(stone: number): void {
    this.state.stone += stone
    this.state.stoneLifetime += stone
  }
}

// ---------- Persistencia ----------

const nonNeg = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

export function parseBastion(raw: unknown): BastionState {
  const s = newBastionState()
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return s
  const o = raw as Record<string, unknown>
  s.stone = Math.floor(nonNeg(o['stone']))
  s.stoneLifetime = Math.max(s.stone, Math.floor(nonNeg(o['stoneLifetime'])))
  const lv = typeof o['levels'] === 'object' && o['levels'] !== null ? (o['levels'] as Record<string, unknown>) : {}
  for (const id of BUILDING_IDS) s.levels[id] = Math.min(MAX_BUILDING_LEVEL, Math.floor(nonNeg(lv[id])))
  s.restedSeconds = Math.min(getBastionModifiers(s.levels).restedCapSeconds, nonNeg(o['restedSeconds']))
  s.pomodorosCompleted = Math.floor(nonNeg(o['pomodorosCompleted']))
  return s
}

/** Migración v7 → v8: edificios en ruinas, Plaza según la racha y 5 piedras de bienvenida. */
export function migrateBastion(longestStreak: number, existingSave: boolean): BastionState {
  const s = newBastionState()
  BASTION_TABLE.courtyardStreak.forEach((days, i) => {
    if (i > 0 && longestStreak >= days) s.levels.courtyard = i
  })
  if (existingSave) {
    s.stone = BASTION.stone.welcome
    s.stoneLifetime = s.stone
  }
  return s
}
