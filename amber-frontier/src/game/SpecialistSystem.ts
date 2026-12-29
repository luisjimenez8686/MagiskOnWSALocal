import { t } from '../i18n'
import { CALIBRATION, ENERGY, SPECIALIST } from './config'

/**
 * Equipo de campo: 6 especialistas humanos. Lógica pura (sin DOM). Caminan juntos en expedición:
 * el líder va delante y suma +25 % a su propia contribución; los demás apoyan detrás.
 * Nadie combate: rastrean, calman, fotografían y extraen ADN.
 */
/** (F5·38) `ranger`: Guardabosques, el 5.º especialista (seguridad del santuario y del grupo). (L4·11) `engineer`: Bio-Ingeniera, la 6.ª (tecnología de campo). */
export const SPECIALIST_IDS = ['tracker', 'vet', 'photographer', 'paleontologist', 'ranger', 'engineer'] as const
export type SpecialistId = (typeof SPECIALIST_IDS)[number]

export const GEAR_SLOTS = ['gear', 'outfit', 'gadget'] as const
export type GearSlot = (typeof GEAR_SLOTS)[number]

export type AbilityId = 'flare' | 'calmProtocol' | 'burst' | 'scan' | 'perimeter' | 'turret'

export const ABILITY_OF: Readonly<Record<SpecialistId, AbilityId>> = {
  tracker: 'flare',
  vet: 'calmProtocol',
  photographer: 'burst',
  paleontologist: 'scan',
  ranger: 'perimeter',
  engineer: 'turret',
}

/** Color de acento de cada especialista (UI, retrato, partículas). */
export const SPECIALIST_COLOR: Readonly<Record<SpecialistId, string>> = {
  tracker: '#a3e635',
  vet: '#5eead4',
  photographer: '#fbbf24',
  paleontologist: '#fb923c',
  ranger: '#93c5fd',
  engineer: '#34d399',
}

export interface SpecialistState {
  level: number
  xp: number
  /** Tier 0..5 de cada ranura de equipo de campo. */
  gear: Record<GearSlot, number>
  /** (Extra·4) Calibraciones de cada pieza (solo con su nivel al máximo) y módulo elegido. */
  cal: Record<GearSlot, number>
  mod: Record<GearSlot, 1 | 2>
  /** Energía de su habilidad (0–100). */
  energy: number
  /** (F5·39) Elecciones del árbol en los niveles 5/12/20: 0 sin elegir, 1 rama Campo, 2 rama Santuario. */
  spec: number[]
}

/** (F5·39) Rama del árbol: A = Campo (+ataque en combate), B = Santuario (+poder en parque, incubadora y expedición). */
export type SpecBranch = 1 | 2

/** Suma de los bonos elegidos de una rama. */
export function specBonus(m: SpecialistState, branch: SpecBranch): number {
  const table = branch === 1 ? SPECIALIST.specAtk : SPECIALIST.specPower
  let b = 0
  m.spec.forEach((v, i) => {
    if (v === branch) b += table[i] ?? 0
  })
  return b
}

/** Primera elección del árbol disponible y aún sin hacer (índice 0–2), o -1. */
export function pendingSpec(m: SpecialistState): number {
  for (let i = 0; i < SPECIALIST.specLevels.length; i++) if ((m.spec[i] ?? 0) === 0 && m.level >= (SPECIALIST.specLevels[i] ?? 99)) return i
  return -1
}

/** (L4·18) Rango de la insignia de Maestría (0 = sin insignia, 1 Novato, 2 Veterano, 3 Leyenda de Campo). */
export function specialistRank(level: number): number {
  let r = 0
  for (const need of SPECIALIST.masteryLevels) if (level >= need) r++
  return r
}

/** (L4·18) Multiplicador permanente de contribución por rango. */
export function rankBonus(m: SpecialistState): number {
  return 1 + SPECIALIST.masteryPerRank * specialistRank(m.level)
}

export interface TeamState {
  leader: SpecialistId
  members: Record<SpecialistId, SpecialistState>
  /** Usar las habilidades solas al llenarse (modo idle). */
  autoAbilities: boolean
  /** (Extra·4) Comprar solas las mejoras de equipo y calibraciones, guardando la mitad de los fondos. */
  autoGear: boolean
}

export function newSpecialistState(): SpecialistState {
  return { level: 1, xp: 0, gear: { gear: 0, outfit: 0, gadget: 0 }, cal: { gear: 0, outfit: 0, gadget: 0 }, mod: { gear: 1, outfit: 1, gadget: 1 }, energy: 0, spec: [0, 0, 0] }
}

export function newTeamState(): TeamState {
  return {
    leader: 'tracker',
    autoAbilities: true,
    autoGear: false,
    members: {
      tracker: newSpecialistState(),
      vet: newSpecialistState(),
      photographer: newSpecialistState(),
      paleontologist: newSpecialistState(),
      ranger: newSpecialistState(),
      engineer: newSpecialistState(),
    },
  }
}

export function xpToNext(level: number): number {
  return Math.round(SPECIALIST.xpBase * Math.pow(level, SPECIALIST.xpCurve))
}

export function gearUpgradeCost(tier: number): number {
  return Math.round(SPECIALIST.gearCostBase * Math.pow(SPECIALIST.gearCostGrowth, tier))
}

/** (L5·68) Nombres propios del equipo en juego: los pone `GameWorld` al cargar y al cambiarlos. */
let given: Readonly<Partial<Record<SpecialistId, string>>> = {}
export function callSquad(names: Readonly<Partial<Record<SpecialistId, string>>>): void {
  given = names
}
/** El de su oficio («Explorador»), tenga o no nombre propio. */
export function specialistTrade(id: SpecialistId): string {
  return t(`spec.${id}.name`)
}
/** Cómo se llama: su nombre propio o, si no tiene, el de su oficio. */
export function specialistName(id: SpecialistId): string {
  return given[id] ?? specialistTrade(id)
}
export function specialistRole(id: SpecialistId): string {
  return t(`spec.${id}.role`)
}
export function abilityName(id: AbilityId): string {
  return t(`ability.${id}.name`)
}
export function abilityText(id: AbilityId): string {
  return t(`ability.${id}.text`)
}
export function gearName(id: SpecialistId, slot: GearSlot, tier: number): string {
  return t(`gear.${id}.${slot}`, { tier })
}
/** (Extra·4) «Prismáticos Nv.5 · C12»: `ahead` = así quedaría tras la próxima mejora. */
export function pieceName(id: SpecialistId, m: SpecialistState, slot: GearSlot, ahead = false): string {
  const tier = m.gear[slot]
  const maxed = tier >= SPECIALIST.maxGearTier
  const cal = m.cal[slot] + (ahead && maxed ? 1 : 0)
  const name = gearName(id, slot, ahead && !maxed ? tier + 1 : tier)
  return cal > 0 ? t('ui.cal.tag', { name, n: cal }) : name
}

/** Efectos temporales activos (Ráfaga Documental, Escáner Geológico). */
export interface ActiveEffects {
  burst: number
  scan: number
}

export class SpecialistSystem {
  readonly effects: ActiveEffects = { burst: 0, scan: 0 }
  private impulseTimer = 0

  constructor(public state: TeamState) {}

  member(id: SpecialistId): SpecialistState {
    return this.state.members[id]
  }

  get leader(): SpecialistId {
    return this.state.leader
  }

  /** Orden en la fila: el líder delante y el resto en el orden fijo. */
  formation(out: SpecialistId[]): SpecialistId[] {
    // Se pide varias veces por fotograma: se reescribe en su sitio, porque vaciar una lista tira también la memoria que tenía.
    let n = 0
    out[n++] = this.state.leader
    for (const id of SPECIALIST_IDS) if (id !== this.state.leader) out[n++] = id
    out.length = n
    return out
  }

  setLeader(id: SpecialistId): void {
    this.state.leader = id
  }

  /** Rotar líder en 1 clic: pasa al siguiente especialista. */
  rotateLeader(): SpecialistId {
    const i = SPECIALIST_IDS.indexOf(this.state.leader)
    const next = SPECIALIST_IDS[(i + 1) % SPECIALIST_IDS.length] ?? 'tracker'
    this.state.leader = next
    return next
  }

  /**
   * Contribución de un especialista (1.0 = base): nivel + equipo + bono de líder.
   * Es el único número que usan expedición, parque e incubadora.
   */
  power(id: SpecialistId): number {
    const m = this.state.members[id]
    const gearTiers = m.gear.gear + m.gear.outfit + m.gear.gadget
    let p = 1 + (m.level - 1) * SPECIALIST.perLevel + gearTiers * SPECIALIST.gearPerTier + (m.cal.gear + m.cal.outfit + m.cal.gadget) * CALIBRATION.power
    if (this.state.leader === id) p *= 1 + SPECIALIST.leaderBonus
    return p * (1 + specBonus(m, 2)) * rankBonus(m)
  }

  /** Suma XP; devuelve cuántos niveles subió. */
  addXp(id: SpecialistId, amount: number): number {
    const m = this.state.members[id]
    if (m.level >= SPECIALIST.maxLevel) return 0
    m.xp += amount
    let ups = 0
    while (m.level < SPECIALIST.maxLevel && m.xp >= xpToNext(m.level)) {
      m.xp -= xpToNext(m.level)
      m.level++
      ups++
    }
    if (m.level >= SPECIALIST.maxLevel) m.xp = 0
    return ups
  }

  /** XP repartida al equipo (el líder recibe un 50 % más). Devuelve los que subieron de nivel. */
  addTeamXp(amount: number, out: SpecialistId[]): SpecialistId[] {
    out.length = 0
    for (const id of SPECIALIST_IDS) {
      const share = id === this.state.leader ? amount * 1.5 : amount
      if (this.addXp(id, share) > 0) out.push(id)
    }
    return out
  }

  /** (F5·39) Elige la rama de la elección `tier` (debe estar desbloqueada y libre). */
  chooseSpec(id: SpecialistId, tier: number, branch: SpecBranch): boolean {
    const m = this.state.members[id]
    if (tier < 0 || tier >= SPECIALIST.specLevels.length) return false
    if (m.level < (SPECIALIST.specLevels[tier] ?? 99) || (m.spec[tier] ?? 0) !== 0) return false
    m.spec[tier] = branch
    return true
  }

  canUpgradeGear(id: SpecialistId, slot: GearSlot): boolean {
    const m = this.state.members[id]
    return m.gear[slot] < SPECIALIST.maxGearTier || m.cal[slot] < CALIBRATION.max
  }

  /** Sube un nivel de la pieza o, si ya está al máximo, la calibra (el pago lo hace quien llama). */
  upgradeGear(id: SpecialistId, slot: GearSlot): void {
    const m = this.state.members[id]
    if (m.gear[slot] < SPECIALIST.maxGearTier) m.gear[slot]++
    else m.cal[slot] = Math.min(CALIBRATION.max, m.cal[slot] + 1)
  }

  // ---------- Energía y habilidades ----------

  chargeAll(amount: number): void {
    for (const id of SPECIALIST_IDS) {
      const m = this.state.members[id]
      m.energy = Math.min(ENERGY.max, m.energy + amount)
    }
  }

  isReady(id: SpecialistId): boolean {
    return this.state.members[id].energy >= ENERGY.max
  }

  /** Gasta la energía si está llena. El efecto lo aplica GameWorld (toca expedición/parque). */
  consume(id: SpecialistId): boolean {
    const m = this.state.members[id]
    if (m.energy < ENERGY.max) return false
    m.energy = 0
    return true
  }

  startBurst(): void {
    this.effects.burst = SPECIALIST.burstSeconds
  }

  startScan(): void {
    this.effects.scan = SPECIALIST.scanSeconds
  }

  get fundsMult(): number {
    return this.effects.burst > 0 ? 2 : 1
  }

  get findMult(): number {
    return this.effects.scan > 0 ? 2 : 1
  }

  /** Impulso manual (clic en el líder): true si no está en enfriamiento. */
  tryImpulse(): boolean {
    if (this.impulseTimer > 0) return false
    this.impulseTimer = SPECIALIST.impulseCooldown
    return true
  }

  update(dt: number): void {
    this.chargeAll(ENERGY.perSecond * dt)
    if (this.effects.burst > 0) this.effects.burst = Math.max(0, this.effects.burst - dt)
    if (this.effects.scan > 0) this.effects.scan = Math.max(0, this.effects.scan - dt)
    if (this.impulseTimer > 0) this.impulseTimer -= dt
  }
}

function isSpecialistId(v: unknown): v is SpecialistId {
  return typeof v === 'string' && (SPECIALIST_IDS as readonly string[]).includes(v)
}

/** Equipo guardado → estado válido. Nunca lanza. */
export function parseTeam(v: unknown): TeamState {
  const base = newTeamState()
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return base
  const o = v as Record<string, unknown>
  if (isSpecialistId(o['leader'])) base.leader = o['leader']
  if (typeof o['autoAbilities'] === 'boolean') base.autoAbilities = o['autoAbilities']
  base.autoGear = o['autoGear'] === true
  const members = typeof o['members'] === 'object' && o['members'] !== null ? (o['members'] as Record<string, unknown>) : {}
  const num = (x: unknown, fb: number, min: number, max: number): number =>
    typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : fb
  for (const id of SPECIALIST_IDS) {
    const raw = members[id]
    if (typeof raw !== 'object' || raw === null) continue
    const m = raw as Record<string, unknown>
    const g = typeof m['gear'] === 'object' && m['gear'] !== null ? (m['gear'] as Record<string, unknown>) : {}
    const s = base.members[id]
    s.level = Math.floor(num(m['level'], 1, 1, SPECIALIST.maxLevel))
    s.xp = num(m['xp'], 0, 0, 1e12)
    s.energy = num(m['energy'], 0, 0, ENERGY.max)
    const cal = typeof m['cal'] === 'object' && m['cal'] !== null ? (m['cal'] as Record<string, unknown>) : {}
    const mod = typeof m['mod'] === 'object' && m['mod'] !== null ? (m['mod'] as Record<string, unknown>) : {}
    for (const slot of GEAR_SLOTS) {
      s.gear[slot] = Math.floor(num(g[slot], 0, 0, SPECIALIST.maxGearTier))
      s.cal[slot] = s.gear[slot] < SPECIALIST.maxGearTier ? 0 : Math.floor(num(cal[slot], 0, 0, CALIBRATION.max))
      s.mod[slot] = mod[slot] === 2 ? 2 : 1
    }
    const sp = Array.isArray(m['spec']) ? m['spec'] : []
    s.spec = [0, 1, 2].map((i) => {
      const v = sp[i]
      return v === 1 || v === 2 ? v : 0
    })
  }
  // (F5·38, L4·11) Quien falte en la partida (Guardabosques, Bio-Ingeniera) llega con el 60 % del nivel medio.
  const has = (id: SpecialistId): boolean => typeof members[id] === 'object' && members[id] !== null
  let sum = 0
  let n = 0
  for (const id of SPECIALIST_IDS) {
    if (!has(id)) continue
    sum += base.members[id].level
    n++
  }
  if (n > 0) for (const id of SPECIALIST_IDS) if (!has(id)) base.members[id].level = Math.max(1, Math.floor((sum / n) * SPECIALIST.joinLevel))
  return base
}
