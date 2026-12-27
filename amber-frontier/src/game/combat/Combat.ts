import {
  ADVANCE, APEX_MECHANICS, applyParkSoftCap, biomeDifficulty, CALIBRATION, COMBAT, CORE_APEX_BOSSES, DIFFICULTY_CURVE, effectiveUnlockDefeats, HIT_FLASH, levelAtk, levelHp, PARK_COMBAT,
  PARK_COMBAT_CAPS, RESOURCES, STANCE, STATUS, TACTICS, TEMPERAMENT, TURRET, UNLOCK, UNLOCK_BALANCE, type CoreApexBoss,
} from '../config'
import { affinityMult, affinityOf, pulseOf, type AffinityEffect, type Stance } from './Affinity'
import type { StatusSet } from './Status'
import { PerfMonitor } from './PerfMonitor'
import { isDuoLevel } from './WaveEvents'
import { ALL_SPECIES, RARITIES, SPECIES, TEMPERAMENT_OF, type SpeciesId } from '../speciesCatalog'
import { apexList, appearsIn } from '../demo'
import { SPECIALIST_IDS, rankBonus, specBonus, type SpecialistId, type TeamState } from '../SpecialistSystem'
import { moduleSum } from '../progression/Calibration'
import { PLAYABLE_BIOMES, type PlayableBiomeId } from '../world/biomes'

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

const PARK_CAP = PARK_COMBAT_CAPS.park

/** Pasa cada suma bruta del Parque por su curva hiperbólica (escribe en `out`, sin asignar). */
export function softenPark(raw: ParkCombatBonuses, out: ParkCombatBonuses): ParkCombatBonuses {
  out.atk = soft(raw.atk, PARK_CAP.atkPct)
  out.hp = soft(raw.hp, PARK_CAP.maxHpPct)
  out.def = soft(raw.def, PARK_CAP.defPct)
  out.crit = soft(raw.crit, PARK_CAP.critChance)
  out.critDmg = soft(raw.critDmg, PARK_CAP.critMult)
  out.aps = soft(raw.aps, PARK_CAP.attackSpeed)
  out.energy = soft(raw.energy, PARK_CAP.energyGain)
  out.airDmg = soft(raw.airDmg, PARK_CAP.flierBonusDmg)
  out.shieldPen = soft(raw.shieldPen, PARK_CAP.shieldPen)
  out.bossRes = soft(raw.bossRes, PARK_CAP.bossResist)
  out.regen = soft(raw.regen, PARK_CAP.hpRegenPerWave)
  return out
}

function soft(raw: number, c: { readonly cap: number; readonly knee: number }): number {
  return applyParkSoftCap(raw, c.cap, c.knee)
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
  /** Lo que rinde cada uno (1 = del todo; menos si está herido). */
  fit?: Readonly<Record<SpecialistId, number>>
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

/** Techos de la suma de todos los bonos (equipo, Calibración, Reliquias, Genoma, Parque y efectos temporales). */
const CAP = PARK_COMBAT_CAPS.global

/** Estadísticas reales del escuadrón, ya dentro de los topes globales (escribe en `out`, sin asignar). */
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
    out.atk[id] = a * (1 + park.atk) * focus * (buffs.fit?.[id] ?? 1)
  }
  out.maxHp = Math.round(COMBAT.baseHp * (1 + COMBAT.hpPerLevel * (levels - SPECIALIST_IDS.length) / SPECIALIST_IDS.length) * (1 + COMBAT.hpPerOutfit * outfit) * (1 + (CALIBRATION.hp * calOutfit) / SPECIALIST_IDS.length) * (1 + park.hp))
  const fDef = buffs.formation === 'vanguard' ? 1 + TACTICS.vanguardDef : buffs.formation === 'containment' ? 1 + TACTICS.containmentDef : 1
  out.def = Math.min(CAP.defPct, (COMBAT.baseDef + COMBAT.defPerOutfit * outfit + park.def + moduleSum(team, 'def')) * fDef * (1 + buffs.defMult))
  out.healMult = buffs.formation === 'containment' ? 1 + TACTICS.containmentHeal : 1
  out.healMult *= 1 + buffs.healMult + moduleSum(team, 'heal')
  out.crit = Math.min(CAP.critChanceBase, COMBAT.baseCrit + COMBAT.critPerGadget * gadget + park.crit)
  out.critMult = COMBAT.critMult + Math.min(CAP.critMultBonus, park.critDmg + (CALIBRATION.critDmg * calGadget) / SPECIALIST_IDS.length)
  out.aps = 1 + Math.min(CAP.attackSpeedBonus, COMBAT.apsPerGadget * gadget + park.aps + moduleSum(team, 'aps'))
  out.energyGain = 1 + Math.min(CAP.energyGainBonus, park.energy + moduleSum(team, 'energy'))
  out.bigDmg = moduleSum(team, 'big')
  out.dna = moduleSum(team, 'dna')
  out.regen = Math.min(CAP.hpRegenPerWave, park.regen)
  out.shieldPen = Math.min(CAP.shieldPen, park.shieldPen)
  out.bossRes = Math.min(CAP.bossResist, park.bossRes)
  out.airDmg = park.airDmg
  return out
}

/** Fracción de vida que se recupera entre oleadas: la de base, la del Parque y los bonos de curación, con su techo. */
export function waveRecovery(s: SquadStats): number {
  return Math.min(CAP.hpRegenPerWave, (COMBAT.waveHeal + s.regen) * s.healMult)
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

export function enemyHp(id: SpeciesId, biome: PlayableBiomeId, level: number): number {
  const r = RARITIES.indexOf(SPECIES[id].rarity)
  return COMBAT.enemyHp * levelHp(level) * biomeDifficulty(biome) * (COMBAT.rarityHp[r] ?? 1)
}

export function enemyAtk(id: SpeciesId, biome: PlayableBiomeId, level: number): number {
  const r = RARITIES.indexOf(SPECIES[id].rarity)
  return COMBAT.enemyAtk * levelAtk(level) * biomeDifficulty(biome) * (COMBAT.rarityAtk[r] ?? 1)
}

/** (L3·27) Desfase semanal del Jefe Apex rotativo de la Sima (lo fija GameWorld con la semana ISO). */
export const APEX_ROTATION = { rift: 0 }

/** Jefe Apex de un nivel (rota entre los del bioma; en la Sima también rota cada semana). */
export function apexOf(biome: PlayableBiomeId, level: number): SpeciesId {
  const list = apexList(biome)
  const shift = biome === 'geothermal_rift' ? APEX_ROTATION.rift : 0
  return list[(level - 1 + shift) % list.length] ?? 'trex'
}

/** Ficha de Jefe principal de esa especie en esa isla, o null si allí es un Jefe secundario (o de una isla exterior). */
export function coreApex(biome: PlayableBiomeId, id: SpeciesId): CoreApexBoss | null {
  const core = (CORE_APEX_BOSSES as Readonly<Partial<Record<PlayableBiomeId, CoreApexBoss>>>)[biome]
  return core !== undefined && core.speciesId === id ? core : null
}

/**
 * ¿El Hito Apex de ese nivel es un Yacimiento Colosal? Alterna por paridad de nivel e isla con el estudio de un
 * ejemplar vivo; los seis ejemplares principales y las parejas son siempre animales.
 */
export function isColossal(biome: PlayableBiomeId, level: number): boolean {
  if (isDuoLevel(level) || coreApex(biome, apexOf(biome, level)) !== null) return false
  return (level + PLAYABLE_BIOMES.indexOf(biome)) % 2 === 0
}

/** Vida y ataque de un Jefe respecto a un salvaje de su especie: los de su ficha o, si no la tiene, los generales. */
export function bossHpMult(biome: PlayableBiomeId, id: SpeciesId): number {
  return coreApex(biome, id)?.hpMult ?? COMBAT.bossHp
}

export function bossAtkMult(biome: PlayableBiomeId, id: SpeciesId): number {
  return coreApex(biome, id)?.atkMult ?? COMBAT.bossAtk
}

/** Poder que pide un Jefe concreto en una isla y nivel (con margen). */
export function bossPower(id: SpeciesId, biome: PlayableBiomeId, level: number): number {
  const hp = enemyHp(id, biome, level) * bossHpMult(biome, id)
  const dps = (enemyAtk(id, biome, level) * bossAtkMult(biome, id)) / COMBAT.enemyAttackEvery
  return Math.sqrt(hp * dps * DIFFICULTY_CURVE.powerMargin)
}

/** Poder Recomendado: el necesario para vencer al Jefe Apex del nivel (con margen). */
export function recommendedPower(biome: PlayableBiomeId, level: number): number {
  return Math.round(bossPower(apexOf(biome, level), biome, level))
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
  return (meanWildHp(biome) * levelHp(level) * hpMult) / Math.max(1e-6, squadDps(s))
}

/** Segundos previstos para el Jefe Apex de ese nivel. */
export function bossSeconds(s: SquadStats, biome: PlayableBiomeId, level: number, hpMult = 1): number {
  const id = apexOf(biome, level)
  return (enemyHp(id, biome, level) * bossHpMult(biome, id) * hpMult) / Math.max(1e-6, squadDps(s))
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
  return effectiveUnlockDefeats(SPECIES[id].rarity, owned)
}

/** Lo que suma una baja al contador: 1, Élite 3, Jefe Apex 25 (o lo que diga su ficha). */
export function defeatValue(elite: boolean, boss: boolean, core: CoreApexBoss | null = null): number {
  return boss ? core?.defeatCredit ?? UNLOCK_BALANCE.creditBoss : elite ? UNLOCK_BALANCE.creditElite : UNLOCK_BALANCE.creditNormal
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

// ---------------------------------------------------------------- estado del escuadrón en combate

/** Herramientas de contención (solo contra una fuga o en la Arena) y, al final, las del trabajo de campo. */
export type ShotKind = 'tranq_dart' | 'shock_arc' | 'sonic_pulse' | 'camera_flash' | 'harpoon_tranq' | 'net_bolas' | 'cryo_mist' | 'scanner_beam' | 'thermal_flare' | 'static_bolt' | 'sonic_ring' | 'plasma_arc' | 'turret_pulse'
  | 'pick_chip' | 'scan_wave' | 'med_pulse'

/** Disparo de cada especialista en su modo estándar (el del Explorador depende del crítico y la isla) y (L4·2) en el táctico. */
const STANDARD_SHOT: Readonly<Record<SpecialistId, ShotKind>> = { tracker: 'tranq_dart', vet: 'tranq_dart', photographer: 'camera_flash', paleontologist: 'sonic_pulse', ranger: 'thermal_flare', engineer: 'sonic_ring' }
const TACTICAL_SHOT: Readonly<Record<SpecialistId, ShotKind>> = { tracker: 'net_bolas', vet: 'cryo_mist', photographer: 'camera_flash', paleontologist: 'scanner_beam', ranger: 'static_bolt', engineer: 'plasma_arc' }
export function containmentShot(id: SpecialistId, tactical: boolean, crit: boolean, aquatic: boolean): ShotKind {
  if (tactical) return TACTICAL_SHOT[id]
  return id === 'tracker' ? (aquatic ? 'harpoon_tranq' : crit ? 'shock_arc' : 'tranq_dart') : STANDARD_SHOT[id]
}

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
  /** Mecánicas de los Jefes principales: segundos que quedan de rugido, de nube de esporas y de sangrado. */
  roared = 0
  spores = 0
  bleed = 0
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
  readonly shots: readonly Shot[] = Array.from({ length: SHOT_POOL }, () => ({ active: false, kind: 'tranq_dart' as ShotKind, from: 0, to: 0, y: 0, t: 0, crit: false }))
  private next = 0

  get critNow(): number {
    if (this.strobe > 0) return CAP.critChanceBuffed
    const c = Math.min(CAP.critChanceBuffed, this.stats.crit + (this.weakSpot > 0 ? COMBAT.weakSpotCrit : 0) + (this.adrenaline > 0 ? TACTICS.adrenalineCrit : 0))
    return this.camouflaged ? c * TACTICS.chameleonCrit : c
  }

  /** Velocidad de ataque de ahora: la suma con impulsos no pasa del techo; lo que frena se nota siempre. */
  get apsNow(): number {
    const fast = this.stats.aps * (this.boost > 0 ? 1 + COMBAT.boostAps : 1) * (this.adrenaline > 0 ? 1 + TACTICS.adrenalineAps : 1)
    return Math.min(1 + CAP.attackSpeedBonus, fast)
      * (this.slowed ? 1 - TACTICS.sporesAps : 1)
      * (this.spores > 0 ? 1 - APEX_MECHANICS.spore_cloud.aps : 1)
      * (this.roared > 0 ? 1 - APEX_MECHANICS.roar_slow.aps : 1)
  }

  /** Empieza o acaba un combate: nada de lo que hizo el Jefe anterior se arrastra. */
  clearApex(): void {
    this.roared = this.spores = this.bleed = 0
  }

  /** Limpia la nube de esporas del Jefe. Devuelve si la había. */
  purge(): boolean {
    this.slowed = false
    if (this.spores <= 0) return false
    this.spores = 0
    return true
  }

  /** Sangrado: una fracción de la vida máxima por segundo. El escudo lo absorbe antes; la defensa no cuenta. */
  bleedOut(dt: number): void {
    if (this.bleed <= 0) return
    let d = this.stats.maxHp * APEX_MECHANICS.volcanic_bleed.perSecond * Math.min(dt, this.bleed)
    this.bleed = Math.max(0, this.bleed - dt)
    if (this.shield > 0) {
      const a = Math.min(this.shield, d)
      this.shield -= a
      d -= a
    }
    this.hp = Math.max(0, this.hp - d)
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
    if (this.roared > 0) this.roared = Math.max(0, this.roared - dt)
    if (this.spores > 0) this.spores = Math.max(0, this.spores - dt)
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

  /**
   * Daño recibido (escudo primero). Devuelve el daño aplicado al HP. `poise`: rasgo Aplomo contra ese Jefe; con la
   * resistencia del escuadrón, los dos juntos respetan el techo global.
   */
  takeHit(raw: number, boss: boolean, poise = 0): number {
    let d = raw * (1 - this.stats.def) * (boss ? 1 - Math.min(CAP.bossResist, 1 - (1 - this.stats.bossRes) * (1 - poise)) : 1)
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

// ---------------------------------------------------------------- golpes: el mismo motor en la isla y en el Parque

/** Lo que recibe los golpes del escuadrón: el objetivo de la expedición o el animal que se ha escapado en el Parque. */
export interface Target {
  species: SpeciesId
  /** Un yacimiento, no un animal: ni temperamento ni vuelo. */
  site: boolean
  boss: boolean
  elite: boolean
  affix: EnemyAffix
  hp: number
  shield: number
  /** Cansancio (daño extra que recibe) y segundos de sedante. */
  tired: number
  sedate: number
  readonly status: StatusSet
  hitFlash: number
  flashRest: number
}

/** (Extra·6) Destello del impacto: uno cada `HIT_FLASH.gap` segundos como mucho, aunque los golpes lleguen seguidos. */
export function flashHit(e: Target): void {
  if (e.flashRest > 0) return
  e.hitFlash = HIT_FLASH.seconds
  e.flashRest = HIT_FLASH.gap
}
export function fadeFlash(e: Target, dt: number): void {
  if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt)
  if (e.flashRest > 0) e.flashRest -= dt
}

/** Descarga `dmg` sobre el objetivo: el escudo absorbe lo que la penetración no atraviesa. Devuelve el daño a la vida. */
function land(sq: Squad, e: Target, by: SpecialistId, dmg: number): number {
  if (e.shield > 0) {
    const absorbed = Math.min(e.shield, dmg * (1 - sq.stats.shieldPen))
    e.shield -= absorbed
    dmg -= absorbed
  }
  e.hp -= dmg
  e.status.hurt(dmg)
  flashHit(e)
  sq.perf.add('dmg', by, dmg)
  return dmg
}

/** Un golpe de un especialista: rol, afinidad del pulso, temperamento, vuelo, crítico, coraza y escudo. Devuelve el daño a la vida. */
export function strike(sq: Squad, e: Target, id: SpecialistId, stance: Stance, crit: boolean, mult: number): number {
  const st = sq.stats
  const tactical = stance === 'tactical'
  // (L4·1) Afinidad del pulso con la familia del dinosaurio.
  let dmg = st.atk[id] * COMBAT.role[id][0] * mult * (1 + e.tired) * affinityMult(affinityOf(e.species, pulseOf(id, stance)))
  // (L4·2) Escáner Focalizado: más daño a Jefes.
  if (tactical && id === 'paleontologist' && e.boss) dmg *= 1 + STANCE.scanBoss
  if (!e.site) {
    // (L2·20) El especialista que mejor lee el temperamento de la especie rinde más.
    if (TEMPERAMENT[TEMPERAMENT_OF[e.species]].best === id) dmg *= 1 + TEMPERAMENT.bestBonus
    if (SPECIES[e.species].diet === 'flyer') dmg *= 1 + st.airDmg
  }
  if (e.boss || e.elite) dmg *= 1 + st.bigDmg
  if (crit) dmg *= st.critMult
  dmg *= 1 - plating(e)
  // (L4·11) Arco de Plasma: corta los escudos.
  if (tactical && id === 'engineer' && e.shield > 0) dmg *= STANCE.plasmaShield
  return land(sq, e, id, dmg)
}

/** Piel Acorazada; el sedante del Veterinario la reduce. */
function plating(e: Target): number {
  return e.affix === 'armored' ? COMBAT.armoredDef * (e.sedate > 0 ? 1 - COMBAT.sedate : 1) : 0
}

/** (L4·3) Estados que deja cada herramienta según el modo de disparo. Devuelve true si entra en Sedación Profunda. */
export function afflict(sq: Squad, e: Target, id: SpecialistId, tactical: boolean, crit: boolean): boolean {
  const st = e.status
  switch (id) {
    case 'tracker':
      if (crit) st.apply('stun', COMBAT.stunOnCrit)
      if (tactical) st.apply('slow', STANCE.netSlow)
      return false
    case 'vet':
      // La Crioterapia cura más, pero no seda.
      if (tactical) return false
      e.sedate = COMBAT.sedateSeconds
      return st.dose()
    case 'photographer':
      if (tactical) st.apply('disorient', STANCE.strobeDisorient)
      else if (crit) st.apply('disorient', STATUS.disorientOnCrit)
      return false
    case 'paleontologist':
      return false
    case 'ranger':
      if (tactical || crit) overcharge(sq, e, 'ranger')
      return false
    case 'engineer':
      if (crit) overcharge(sq, e, 'engineer')
      return false
  }
}

/** (L4·3/12) Sobrecarga Estática, con su autor para el monitor. */
export function overcharge(sq: Squad, e: Target, by: SpecialistId): void {
  if (e.status.static > 0) return
  e.status.apply('static', STATUS.staticSeconds)
  sq.staticBy = by
}

/** (L4·12) Avanza la Torreta Bio-Sónica. Devuelve el daño de su pulso, o −1 si en este paso no dispara. */
export function turretPulse(sq: Squad, e: Target, dt: number): number {
  if (sq.turret <= 0) return -1
  sq.turret = Math.max(0, sq.turret - dt)
  sq.turretT -= dt
  if (sq.turretT > 0 || e.hp <= 0) return -1
  sq.turretT = Math.max(0, sq.turretT + TURRET.every)
  return land(sq, e, 'engineer', sq.stats.atk.engineer * TURRET.damage * sq.turretPower * affinityMult(affinityOf(e.species, 'acoustic')) * (1 + e.tired) * (1 - plating(e)))
}

/** Efecto de la afinidad del pulso de un especialista con el objetivo (para el color del número). */
export function effectOf(e: Target, id: SpecialistId, stance: Stance): AffinityEffect {
  return affinityOf(e.species, pulseOf(id, stance))
}

/**
 * Definitiva de un especialista con potencia `power` (1 = normal): aplica curas, escudos y estados y devuelve el
 * multiplicador del golpe que debe dar después quien la lanza (0 = no golpea).
 */
export function castUltimate(sq: Squad, e: Target, id: SpecialistId, power: number): number {
  switch (id) {
    case 'tracker':
      // Red de Choque Masiva: daño masivo + aturdimiento.
      e.status.apply('stun', COMBAT.ultNetStun * power)
      return (COMBAT.ultNetDamage / COMBAT.role.tracker[0]) * power
    case 'vet':
      // Protocolo de Emergencia: cura 35 % + escudo temporal.
      sq.heal(COMBAT.ultHeal * power)
      sq.raiseShield(sq.stats.maxHp * COMBAT.ultShield * power, COMBAT.ultShieldSeconds, 'vet')
      return 0
    case 'photographer':
      // Flash Estroboscópico: 5 s con el crítico en su techo y fondos ×1,5.
      sq.strobe = COMBAT.ultStrobeSeconds * power
      e.status.apply('disorient', STATUS.disorientUlt)
      sq.camouflaged = false
      return 0
    case 'paleontologist':
      // Pulso Sísmico de Escaneo: gran daño, escudo roto y ADN doble.
      e.shield = 0
      sq.doubleDna = true
      return (COMBAT.ultQuakeDamage / COMBAT.role.paleontologist[0]) * power
    case 'ranger':
      // (F5·38) Perímetro Seguro: el grupo recibe la mitad de daño y el objetivo queda aturdido.
      sq.perimeter = COMBAT.perimeterSeconds * power
      e.status.apply('stun', COMBAT.ultNetStun * 0.5 * power)
      return power
    case 'engineer':
      // (L4·12) Torreta Bio-Sónica: 14 s de pulsos rápidos que sobrecargan.
      sq.deployTurret(power)
      overcharge(sq, e, 'engineer')
      return power
  }
}
