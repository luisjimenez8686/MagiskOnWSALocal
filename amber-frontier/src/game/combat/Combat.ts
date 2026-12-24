import { ADVANCE, ANCESTRAL, APEX_BOSSES, CALIBRATION, COMBAT, DIFFICULTY_CURVE, PARK_COMBAT, UNLOCK, RESOURCES, TACTICS, TURRET } from '../config'
import { PerfMonitor } from './PerfMonitor'
import { ALL_SPECIES, RARITIES, SPECIES, type SpeciesId } from '../speciesCatalog'
import { appearsIn } from '../demo'
import { SPECIALIST_IDS, rankBonus, specBonus, type SpecialistId, type TeamState } from '../SpecialistSystem'
import { moduleSum } from '../progression/Calibration'
import { RIFT, type PlayableBiomeId } from '../world/biomes'

/**
 * Combate automático no sangriento: el escuadrón de 6 especialistas somete dinosaurios salvajes con
 * dardos, bastón de choque, pulsos sónicos y drones. Lógica pura (sin DOM). Todo el estado vive en
 * objetos reutilizados: nada se asigna en el bucle de 30 FPS.
 */

/** (Fase 3) Bonos de combate del Parque (fracciones: 0.1 = +10 %). */
export interface ParkCombatBonuses {
  atk: number
  hp: number
  def: number
  crit: number
  critDmg: number
  aps: number
  energy: number
  regen: number
  shieldPen: number
  bossRes: number
  airDmg: number
}

export function newParkCombatBonuses(): ParkCombatBonuses {
  return { atk: 0, hp: 0, def: 0, crit: 0, critDmg: 0, aps: 0, energy: 0, regen: 0, shieldPen: 0, bossRes: 0, airDmg: 0 }
}

export interface SquadStats {
  maxHp: number
  /** ATK de cada especialista (ya con nivel, equipo, líder y bonos). */
  atk: Record<SpecialistId, number>
  def: number
  crit: number
  critMult: number
  /** Multiplicador de velocidad de ataque (1 = base de cada rol). */
  aps: number
  energyGain: number
  regen: number
  shieldPen: number
  bossRes: number
  airDmg: number
  /** (L3·3) Multiplicador de curación (Formación de Contención). */
  healMult: number
  /** (Extra·4) Módulos: daño a Élites y Jefes, y ADN extra por baja. */
  bigDmg: number
  dna: number
}

export function newSquadStats(): SquadStats {
  return {
    maxHp: COMBAT.baseHp, atk: { tracker: COMBAT.baseAtk, vet: COMBAT.baseAtk, photographer: COMBAT.baseAtk, paleontologist: COMBAT.baseAtk, ranger: COMBAT.baseAtk, engineer: COMBAT.baseAtk },
    def: COMBAT.baseDef, crit: COMBAT.baseCrit, critMult: COMBAT.critMult, aps: 1, energyGain: 1, regen: 0, shieldPen: 0, bossRes: 0, airDmg: 0, healMult: 1, bigDmg: 0, dna: 0,
  }
}

/** Buffs temporales que afectan a las estadísticas. */
export interface SquadBuffs {
  /** Foco del Escuadrón (Pomodoro): +ATK. */
  focus: boolean
  /** Sin raciones: −25 % de daño. */
  hungry: boolean
  /** (F3·26) Modificador de daño del clima (fracción). */
  weatherAtk: number
  /** (L3·3) Formación del escuadrón. */
  formation: Formation
  /** (L3·7) Cargas de Ímpetu (0–10). */
  momentum: number
  /** (L4·13–15) Defensa relativa y curación extra (Malla Inteligente, reliquias y mascota). */
  defMult: number
  healMult: number
}

/** (L3·3) Formaciones de Escuadrón: equilibrada (sin efecto) y los 3 presets. */
export type Formation = 'balanced' | 'vanguard' | 'containment' | 'harvest'
export const FORMATIONS: readonly Formation[] = ['balanced', 'vanguard', 'containment', 'harvest']
export function isFormation(v: unknown): v is Formation {
  return typeof v === 'string' && (FORMATIONS as readonly string[]).includes(v)
}

/** ATK extra (fracción) de la formación. */
export function formationAtk(f: Formation): number {
  return f === 'vanguard' ? TACTICS.vanguardAtk : f === 'containment' ? TACTICS.containmentAtk : f === 'harvest' ? TACTICS.harvestAtk : 0
}

/** Botín extra (fondos y ADN, fracción) de la formación. */
export function formationLoot(f: Formation): number {
  return f === 'harvest' ? TACTICS.harvestLoot : 0
}

/** Estadísticas reales del escuadrón (escribe en `out`, sin asignar). */
export function computeSquad(team: TeamState, park: ParkCombatBonuses, buffs: SquadBuffs, out: SquadStats): SquadStats {
  let levels = 0
  let outfit = 0
  let gadget = 0
  let calOutfit = 0
  let calGadget = 0
  for (const id of SPECIALIST_IDS) {
    const m = team.members[id]
    levels += m.level
    outfit += m.gear.outfit
    gadget += m.gear.gadget
    calOutfit += m.cal.outfit
    calGadget += m.cal.gadget
  }
  const focus = (buffs.focus ? 1 + PARK_COMBAT.focusAtk : 1) * (buffs.hungry ? 1 - RESOURCES.hungryAtk : 1) * (1 + buffs.weatherAtk)
    * (1 + formationAtk(buffs.formation)) * (1 + TACTICS.momentumPer * Math.max(0, Math.min(TACTICS.momentumMax, buffs.momentum)))
  for (const id of SPECIALIST_IDS) {
    const m = team.members[id]
    let a = COMBAT.baseAtk * (1 + COMBAT.atkPerLevel * (m.level - 1)) * (1 + COMBAT.atkPerGear * m.gear.gear)
    if (team.leader === id) a *= 1 + COMBAT.leaderBonus
    a *= (1 + specBonus(m, 1)) * rankBonus(m) * (1 + CALIBRATION.atk * m.cal.gear)
    out.atk[id] = a * (1 + park.atk) * focus
  }
  out.maxHp = Math.round(COMBAT.baseHp * (1 + COMBAT.hpPerLevel * (levels - SPECIALIST_IDS.length) / SPECIALIST_IDS.length) * (1 + COMBAT.hpPerOutfit * outfit) * (1 + (CALIBRATION.hp * calOutfit) / SPECIALIST_IDS.length) * (1 + park.hp))
  const fDef = buffs.formation === 'vanguard' ? 1 + TACTICS.vanguardDef : buffs.formation === 'containment' ? 1 + TACTICS.containmentDef : 1
  out.def = Math.min(COMBAT.defCap, (COMBAT.baseDef + COMBAT.defPerOutfit * outfit + park.def + moduleSum(team, 'def')) * fDef * (1 + buffs.defMult))
  out.healMult = buffs.formation === 'containment' ? 1 + TACTICS.containmentHeal : 1
  out.healMult *= 1 + buffs.healMult + moduleSum(team, 'heal')
  out.crit = Math.min(COMBAT.critCap, COMBAT.baseCrit + COMBAT.critPerGadget * gadget + park.crit)
  out.critMult = COMBAT.critMult + park.critDmg + (CALIBRATION.critDmg * calGadget) / SPECIALIST_IDS.length
  out.aps = 1 + COMBAT.apsPerGadget * gadget + park.aps + moduleSum(team, 'aps')
  out.energyGain = 1 + park.energy + moduleSum(team, 'energy')
  out.bigDmg = moduleSum(team, 'big')
  out.dna = moduleSum(team, 'dna')
  out.regen = park.regen
  out.shieldPen = Math.min(1, park.shieldPen)
  out.bossRes = Math.min(PARK_COMBAT.bossResCap, park.bossRes)
  out.airDmg = park.airDmg
  return out
}

/** Daño por segundo esperado del escuadrón (para el Poder y la simulación ausente). */
export function squadDps(s: SquadStats): number {
  let dps = 0
  for (const id of SPECIALIST_IDS) {
    const [mult, aps] = COMBAT.role[id]
    dps += s.atk[id] * mult * aps * s.aps
  }
  dps += s.atk.paleontologist * COMBAT.role.paleontologist[0] * COMBAT.role.paleontologist[1] * s.aps * COMBAT.splash * 0.5
  return dps * (1 + s.crit * (s.critMult - 1))
}

/** Vida efectiva (HP / (1 − DEF)) más la curación del Veterinario en ~30 s. */
export function squadEhp(s: SquadStats): number {
  const heal = s.maxHp * COMBAT.vetHeal * (30 / COMBAT.vetHealEvery)
  return (s.maxHp + heal) / (1 - s.def)
}

/** Poder del Escuadrón: raíz de DPS × vida efectiva (comparable con el Poder Recomendado). */
export function squadPower(s: SquadStats): number {
  return Math.round(Math.sqrt(squadDps(s) * squadEhp(s)))
}

// ---------------------------------------------------------------- enemigos

/** Afijos de Élite; (L3·4) llamada de manada, piel camaleónica, carga pesada y nube de esporas. */
export type EnemyAffix = 'none' | 'armored' | 'frenzy' | 'regen' | 'current' | 'pack_call' | 'chameleon' | 'heavy' | 'spores'
export const ELITE_AFFIXES: readonly EnemyAffix[] = ['armored', 'frenzy', 'regen', 'pack_call', 'chameleon', 'heavy', 'spores']

function biomeMult(biome: PlayableBiomeId): number {
  return DIFFICULTY_CURVE.biome[biome] ?? 1
}

export function enemyHp(id: SpeciesId, biome: PlayableBiomeId, level: number): number {
  const r = RARITIES.indexOf(SPECIES[id].rarity)
  return COMBAT.enemyHp * Math.pow(DIFFICULTY_CURVE.hpGrowth, level - 1) * biomeMult(biome) * (COMBAT.rarityHp[r] ?? 1)
}

export function enemyAtk(id: SpeciesId, biome: PlayableBiomeId, level: number): number {
  const r = RARITIES.indexOf(SPECIES[id].rarity)
  return COMBAT.enemyAtk * Math.pow(DIFFICULTY_CURVE.atkGrowth, level - 1) * biomeMult(biome) * (COMBAT.rarityAtk[r] ?? 1)
}

/** (L3·27) Desfase semanal del Jefe Apex rotativo de la Sima (lo fija GameWorld con la semana ISO). */
export const APEX_ROTATION = { rift: 0 }

/** Jefe Apex de un nivel (rota entre los del bioma; en la Sima también rota cada semana). */
export function apexOf(biome: PlayableBiomeId, level: number): SpeciesId {
  const list = APEX_BOSSES[biome]
  const shift = biome === 'geothermal_rift' ? APEX_ROTATION.rift : 0
  return list[(level - 1 + shift) % list.length] ?? list[0]
}

/** Poder Recomendado: el necesario para vencer al Jefe Apex del nivel (con margen). */
export function recommendedPower(biome: PlayableBiomeId, level: number): number {
  const boss = apexOf(biome, level)
  const hp = enemyHp(boss, biome, level) * COMBAT.bossHp
  const dps = (enemyAtk(boss, biome, level) * COMBAT.bossAtk) / COMBAT.enemyAttackEvery
  return Math.round(Math.sqrt(hp * dps * DIFFICULTY_CURVE.powerMargin))
}

// ---------------------------------------------------------------- (Extra·2) avance inteligente

/** Vida media de un dinosaurio salvaje de la isla a nivel 1 (los pesos de aparición son fijos: se calcula una vez). */
const MEAN_HP = new Map<PlayableBiomeId, number>()
function meanWildHp(biome: PlayableBiomeId): number {
  let hp = MEAN_HP.get(biome)
  if (hp === undefined) {
    let total = 0
    hp = 0
    for (const s of ALL_SPECIES) {
      if (!appearsIn(s, biome)) continue
      total += s.weight
      hp += s.weight * enemyHp(s.id, biome, 1)
    }
    hp = total > 0 ? hp / total : COMBAT.enemyHp
    MEAN_HP.set(biome, hp)
  }
  return hp
}

/** Segundos previstos para someter a un salvaje medio de ese nivel (`hpMult` = Semanal o Ancestrales). */
export function wildSeconds(s: SquadStats, biome: PlayableBiomeId, level: number, hpMult = 1): number {
  return (meanWildHp(biome) * Math.pow(DIFFICULTY_CURVE.hpGrowth, level - 1) * hpMult) / Math.max(1e-6, squadDps(s))
}

/** Segundos previstos para el Jefe Apex de ese nivel. */
export function bossSeconds(s: SquadStats, biome: PlayableBiomeId, level: number, hpMult = 1): number {
  return (enemyHp(apexOf(biome, level), biome, level) * COMBAT.bossHp * hpMult) / Math.max(1e-6, squadDps(s))
}

/** Preparación del escuadrón para un nivel: 1 = lo justo para ir a buen ritmo; más es holgura. */
export function readiness(s: SquadStats, biome: PlayableBiomeId, level: number, hpMult = 1): number {
  return Math.min(
    ADVANCE.killSeconds / wildSeconds(s, biome, level, hpMult),
    ADVANCE.bossSeconds / bossSeconds(s, biome, level, hpMult),
    squadPower(s) / (ADVANCE.minPower * recommendedPower(biome, level) * Math.sqrt(hpMult)),
  )
}

/** Nivel más alto (hasta `max`) para el que el escuadrón está preparado; nunca menos de 1. */
export function comfortLevel(s: SquadStats, biome: PlayableBiomeId, max: number, hpMult = 1): number {
  let level = Math.max(1, max)
  while (level > 1 && readiness(s, biome, level, hpMult) < 1) level--
  return level
}

export function enemiesInWave(level: number): number {
  return Math.min(COMBAT.enemiesMax, COMBAT.enemiesBase + Math.floor((level - 1) / COMBAT.enemiesPerLevels))
}

// ---------------------------------------------------------------- desbloqueo por bajas (F2)

/** Bajas necesarias para desbloquear una especie en el Parque: por rareza y según cuántas especies viven ya en él. */
export function unlockDefeats(id: SpeciesId, owned: number): number {
  const r = SPECIES[id].rarity
  return Math.ceil(UNLOCK.defeats[r] * Math.max(UNLOCK.rampFloor[r], UNLOCK.ramp[Math.max(0, owned)] ?? 1))
}

/** Lo que suma una baja al contador: 1, Élite +2, Jefe Apex +15. */
export function defeatValue(elite: boolean, boss: boolean): number {
  return boss ? UNLOCK.bossDefeats : elite ? UNLOCK.eliteDefeats : 1
}

/** Rango de Maestría de Campo (0–3) por bajas totales. */
export function masteryRank(defeats: number): number {
  let r = 0
  for (const need of UNLOCK.mastery) if (defeats >= need) r++
  return r
}

/** +daño contra la especie según su rango de maestría. */
export function masteryBonus(rank: number): number {
  return rank <= 0 ? 0 : UNLOCK.masteryDamage[rank - 1] ?? 0
}

/** Resultado de la simulación ausente (bajas por especie en un array reutilizable). */
export interface OfflineCombat {
  defeats: number
  funds: number
  dna: number
  xp: number
  levels: number
}

/**
 * (F2) Combate automático ausente: estima cuántos dinosaurios del bioma somete el escuadrón en `seconds`
 * con su DPS frente a la vida media del nivel (más la transición entre dinosaurios). Reparte las bajas
 * por especie según su peso de aparición, escribiendo en `perSpecies`. Pura y determinista.
 */
export function simulateOfflineCombat(stats: SquadStats, biome: PlayableBiomeId, level: number, seconds: number, perSpecies: Record<SpeciesId, number>): OfflineCombat {
  const res: OfflineCombat = { defeats: 0, funds: 0, dna: 0, xp: 0, levels: 0 }
  const dps = squadDps(stats)
  if (dps <= 0 || seconds <= 0) return res
  let total = 0
  let hp = 0
  for (const s of ALL_SPECIES) {
    if (!appearsIn(s, biome)) continue
    total += s.weight
    hp += s.weight * enemyHp(s.id, biome, level)
  }
  if (total <= 0) return res
  // (L3·27) En la Sima todos son Ancestrales: más vida, y también más botín.
  const anc = biome === RIFT ? ANCESTRAL : null
  hp = (hp / total) * (anc ? anc.hp : 1)
  // Se pelea a ritmo algo menor que el ideal (élites, recargas y oleadas): 85 %.
  const perKill = hp / dps + COMBAT.transition
  const kills = Math.floor((seconds / perKill) * 0.85)
  if (kills <= 0) return res
  const bm = DIFFICULTY_CURVE.biome[biome] ?? 1
  for (const s of ALL_SPECIES) {
    if (!appearsIn(s, biome)) continue
    const n = Math.floor((kills * s.weight) / total)
    if (n <= 0) continue
    perSpecies[s.id] += n
    const r = RARITIES.indexOf(s.rarity)
    const rm = r === 3 ? 3 : r === 2 ? 2 : r === 1 ? 1.4 : 1
    res.defeats += n
    res.funds += n * COMBAT.fundsBase * (1 + 0.35 * (level - 1)) * bm * rm * (anc ? anc.funds : 1)
    res.dna += n * COMBAT.dnaBase * rm * (anc ? anc.dna : 1)
    res.xp += n * COMBAT.xpBase * (1 + 0.3 * (level - 1))
  }
  // Ausente no se avanza de nivel (los Jefes Apex requieren estar presente).
  res.funds = Math.round(res.funds)
  res.dna = Math.round(res.dna)
  res.xp = Math.round(res.xp)
  return res
}

// ---------------------------------------------------------------- estado del escuadrón en combate

export type ShotKind = 'dart' | 'shock_arc' | 'sonic_wave' | 'camera_flash' | 'harpoon_bubble' | 'heavy_net' | 'cryo_mist' | 'scan_beam' | 'thermal_flare' | 'static_bolt' | 'sonic_ring' | 'plasma_arc' | 'turret_pulse'

/** Proyectil de presentación (pool fijo de 24, reciclado). */
export interface Shot {
  active: boolean
  kind: ShotKind
  from: number
  to: number
  y: number
  t: number
  crit: boolean
}

export const SHOT_POOL = 24

export class Squad {
  readonly stats: SquadStats = newSquadStats()
  hp: number = COMBAT.baseHp
  energy = 0
  shield = 0
  shieldTime = 0
  /** Segundos de reagrupamiento tras caer (0 = combatiendo). */
  regroup = 0
  weakSpot = 0
  strobe = 0
  boost = 0
  boostCd = 0
  /** Fondos ×1,5 del Flash Estroboscópico y ADN doble del Pulso Sísmico sobre el objetivo actual. */
  doubleDna = false
  autoUltimate = true
  /** (F5·38) Segundos restantes de Perímetro Seguro del Guardabosques. */
  perimeter = 0
  /** (L4·12) Segundos restantes de la Torreta Bio-Sónica, potencia y s hasta su próximo pulso. */
  turret = 0
  turretPower = 1
  turretT = 0
  /** (L4·12) Quién dejó la Sobrecarga en curso (para el monitor de desempeño). */
  staticBy: SpecialistId = 'ranger'
  /** (L4·19) s hasta poder repetir un insumo rápido automático, y (L4·16) reloj del módulo del dron en combate. */
  quickCd = 0
  droneT = 0
  /** Segundos de «golpe recibido» (sacudida y destello del escuadrón en el render). */
  hurt = 0
  /** (L3·6) Segundos de Adrenalina tras un bloqueo perfecto. */
  adrenaline = 0
  /** (L3·4) Ralentizado por Nube de Esporas (hasta que actúe el Veterinario o el Guardabosques). */
  slowed = false
  /** (L4·8) Segundos restantes del Domo de Emergencia (0 = no desplegado). */
  dome = 0
  /** Escudo con el que empezó el escudo actual (para la barra) y quién lo puso (para el monitor). */
  shieldMax = 1
  private shieldBy: SpecialistId = 'vet'
  /** (L4·10) Daño que no llegó al escuadrón en esta expedición. */
  mitigated = 0
  /** (L3·2) Definitivas lanzadas (cada TACTICS.comboEvery hay Maniobra Coordinada). */
  ultCount = 0
  /** (L3·4) Piel Camaleónica sin marcar: el crítico se reduce. */
  camouflaged = false
  /** (L3·8) Monitor de desempeño (ring buffer de 60 s). */
  readonly perf = new PerfMonitor()
  readonly timers: Record<SpecialistId, number> = { tracker: 0.2, vet: 0.5, photographer: 0.8, paleontologist: 1.1, ranger: 1.4, engineer: 1.7 }
  healTimer = COMBAT.vetHealEvery
  /** Parte de cada cura que llega de verdad (el Simulacro la recorta: hay que administrar las fuerzas). */
  healScale = 1
  flashTimer = COMBAT.weakSpotEvery
  readonly shots: readonly Shot[] = Array.from({ length: SHOT_POOL }, () => ({ active: false, kind: 'dart' as ShotKind, from: 0, to: 0, y: 0, t: 0, crit: false }))
  private next = 0

  get critNow(): number {
    if (this.strobe > 0) return 1
    const c = Math.min(COMBAT.critCapBuffed, this.stats.crit + (this.weakSpot > 0 ? COMBAT.weakSpotCrit : 0) + (this.adrenaline > 0 ? TACTICS.adrenalineCrit : 0))
    return this.camouflaged ? c * TACTICS.chameleonCrit : c
  }

  /** (L3) Multiplicador de velocidad de ataque de los buffs temporales. */
  get apsMult(): number {
    return (this.boost > 0 ? 1 + COMBAT.boostAps : 1) * (this.adrenaline > 0 ? 1 + TACTICS.adrenalineAps : 1) * (this.slowed ? 1 - TACTICS.sporesAps : 1)
  }

  fire(kind: ShotKind, from: number, to: number, y: number, crit: boolean): void {
    const s = this.shots[this.next]
    this.next = (this.next + 1) % SHOT_POOL
    if (!s) return
    s.active = true
    s.kind = kind
    s.from = from
    s.to = to
    s.y = y
    s.t = 0
    s.crit = crit
  }

  /** Avanza buffs y proyectiles. */
  tickBuffs(dt: number): void {
    if (this.weakSpot > 0) this.weakSpot -= dt
    if (this.strobe > 0) this.strobe -= dt
    if (this.boost > 0) this.boost -= dt
    if (this.boostCd > 0) this.boostCd -= dt
    if (this.hurt > 0) this.hurt = Math.max(0, this.hurt - dt)
    if (this.adrenaline > 0) this.adrenaline = Math.max(0, this.adrenaline - dt)
    if (this.perimeter > 0) this.perimeter = Math.max(0, this.perimeter - dt)
    if (this.shieldTime > 0) {
      this.shieldTime -= dt
      if (this.shieldTime <= 0) this.shield = 0
    }
    if (this.dome > 0) this.dome = this.shield > 0 ? Math.max(0, this.dome - dt) : 0
    for (const s of this.shots) {
      if (!s.active) continue
      s.t += dt * 4
      if (s.t >= 1) s.active = false
    }
  }

  /** (L4·12) Despliega la torreta (o renueva la que ya está). */
  deployTurret(power: number): void {
    this.turret = TURRET.seconds
    this.turretPower = power
    this.turretT = TURRET.deploySeconds
  }

  /** Cura una fracción de la vida máxima. `flat`: sin los bonos de curación (Kit de Reparación, dron). */
  heal(frac: number, by: SpecialistId = 'vet', flat = false): number {
    const before = this.hp
    this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * frac * this.healScale * (flat ? 1 : this.stats.healMult))
    const done = this.hp - before
    this.perf.add('heal', by, done)
    return done
  }

  /** Pone un escudo temporal (nunca reduce uno mayor que ya esté puesto). */
  raiseShield(amount: number, seconds: number, by: SpecialistId): void {
    this.shieldTime = Math.max(this.shieldTime, seconds)
    if (amount <= this.shield) return
    this.shield = amount
    this.shieldMax = Math.max(1, amount)
    this.shieldBy = by
  }

  addEnergy(n: number): void {
    this.energy = Math.min(COMBAT.energyMax, this.energy + n * this.stats.energyGain)
  }

  /** Daño recibido (escudo primero). Devuelve el daño aplicado al HP. */
  takeHit(raw: number, boss: boolean): number {
    let d = raw * (1 - this.stats.def) * (boss ? 1 - this.stats.bossRes : 1)
    if (this.perimeter > 0) {
      this.perf.add('block', 'ranger', d * COMBAT.perimeterReduce)
      d *= 1 - COMBAT.perimeterReduce
    }
    if (this.shield > 0) {
      const a = Math.min(this.shield, d)
      this.shield -= a
      d -= a
      this.perf.add('block', this.shieldBy, a)
    }
    this.mitigated += Math.max(0, raw - d)
    this.hp = Math.max(0, this.hp - d)
    if (d > 0) this.hurt = 0.28
    return d
  }
}
