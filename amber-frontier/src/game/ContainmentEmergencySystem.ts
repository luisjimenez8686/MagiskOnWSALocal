import { affinityOf, type AffinityEffect, type StanceState } from './combat/Affinity'
import { afflict, castUltimate, containmentShot, effectOf, fadeFlash, flashHit, overcharge, Squad, squadDps, squadEhp, strike, turretPulse, type SquadStats, type Target } from './combat/Combat'
import { StatusSet } from './combat/Status'
import { COMBAT, CONTAINMENT_EMERGENCY as CE, CONTAINMENT_RIG as CR, DISTRICTS, levelMultipliers, PROTOCOL, STANCE, STATUS, TACTICS, TEMPERAMENT } from './config'
import { ContainmentRig, isProtocol, type ProtocolId, type RigKind } from './ContainmentRig'
import type { DinoPose } from './ExpeditionSystem'
import type { EnclosureState, ParkLook, ParkSystem } from './ParkSystem'
import { SPECIALIST_IDS, type SpecialistId } from './SpecialistSystem'
import { RARITIES, SPECIES, SPECIES_IDS, TEMPERAMENT_OF, vocalFamily, type SpeciesId } from './speciesCatalog'
import { randRange, type Rng } from './types'
import type { PlayableBiomeId } from './world/biomes'

/**
 * Emergencias de contención: un animal del Parque se salta la cerca y el escuadrón lo seda con el motor de combate de
 * verdad (`Combat.ts`). Es la única pelea del juego fuera de la Arena, y se resuelve sola:
 *
 *   aviso → contención → (si el equipo cae: drones de respaldo, 3 s) → sedación → vuelta al recinto
 *
 * Nadie muere, no se pierde ningún animal, recinto ni progreso: con drones solo se cobra la recompensa base. Mientras
 * tanto la expedición sigue su curso. No salta nunca en Modo Pacífico, con la ventana oculta ni durante otra emergencia.
 * Lógica pura: ni DOM ni asignaciones en el paso de 30 FPS (salvo los sucesos).
 */
export type EmergencyPhase = 'idle' | 'alert' | 'fight' | 'drones' | 'sedated' | 'return'
/** Golpe telegrafiado: embate contra el equipo, o rugido que además lo frena. */
export type FugitiveMove = 'ram' | 'roar'

/** Lo que se guarda: la espera y el historial (una emergencia a medias no se guarda: al volver, el animal está en casa). */
export interface ContainmentState {
  /** Segundos de juego activo hasta que pueda haber otra, y hasta el próximo Simulacro. */
  cooldown: number
  drill: number
  /** Resueltas por el escuadrón, con drones de respaldo, y con ayuda del jugador; y la más rápida (s, 0 = ninguna). */
  contained: number
  backup: number
  assisted: number
  best: number
  /** (L5·25) Con qué criterio trabaja el equipo. */
  protocol: ProtocolId
}

export function newContainment(): ContainmentState {
  return { cooldown: CE.cooldown.min, drill: 0, contained: 0, backup: 0, assisted: 0, best: 0, protocol: 'swift' }
}

/** Lee el estado guardado (o lo estrena si la partida es anterior). */
export function parseContainment(v: unknown): ContainmentState {
  const o = typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {}
  const num = (k: Exclude<keyof ContainmentState, 'protocol'>, max: number, or: number): number => {
    const n = o[k]
    return typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : or
  }
  return {
    cooldown: num('cooldown', CE.cooldown.max, CE.cooldown.min),
    drill: num('drill', CE.drill.cooldown, 0),
    contained: Math.floor(num('contained', 1e9, 0)),
    backup: Math.floor(num('backup', 1e9, 0)),
    assisted: Math.floor(num('assisted', 1e9, 0)),
    best: num('best', 1e4, 0),
    protocol: isProtocol(o['protocol']) ? o['protocol'] : 'swift',
  }
}

/** El animal fugado: el objetivo del motor de combate más su aspecto (morfo, etapa…) y sus golpes. Un solo objeto, reciclado. */
export interface Fugitive extends Target, ParkLook {
  // ---- contención
  maxHp: number
  maxShield: number
  atk: number
  /** Ya ha vuelto a levantar su Escudo de Adrenalina. */
  rallied: boolean
  /** Golpe telegrafiado: s de aviso que quedan (−1 = ninguno), cuál es y s hasta el próximo. */
  charge: number
  move: FugitiveMove
  chargeCd: number
  attackT: number
  /** Presentación: s desde su último golpe y si fue el fuerte; pose y s que le quedan. */
  struckT: number
  struckBig: boolean
  pose: DinoPose
  poseTimer: number
  /** Dónde planta cara (px del parque). `x` es dónde está y `homeX`, dónde andaba en su recinto. */
  standX: number
  /** El boquete de la cerca: por ahí vuelve a casa. */
  breachX: number
}

export type EmergencyOutcome =
  | { type: 'alert'; species: SpeciesId; drill: boolean }
  | { type: 'engage' }
  | { type: 'hit'; amount: number; crit: boolean; onSquad: boolean; effect: AffinityEffect }
  | { type: 'miss' }
  | { type: 'charge'; move: FugitiveMove }
  | { type: 'landed'; move: FugitiveMove }
  | { type: 'adrenaline' }
  | { type: 'deepSedation' }
  | { type: 'overload'; amount: number }
  | { type: 'heal'; amount: number }
  | { type: 'ultimate'; id: SpecialistId }
  /** (L5·24) Se despliega la herramienta para esa clase de animal; y rebota contra la barrera. */
  | { type: 'rig'; kind: RigKind }
  | { type: 'bounce' }
  /** El equipo se queda sin Aguante (o se agota el tiempo): llegan los drones. */
  | { type: 'backup' }
  | { type: 'sedated'; won: boolean }
  /** De vuelta en casa: hora de cobrar. */
  | { type: 'resolved'; species: SpeciesId; won: boolean; manual: boolean; drill: boolean; seconds: number }

/** Contexto de un paso (lo rellena GameWorld sin asignar). */
export interface EmergencyStep {
  /** Estadísticas del escuadrón, con todos los bonos y ya dentro de sus topes. */
  stats: SquadStats
  level: number
  biome: PlayableBiomeId
  stances: StanceState
  leader: SpecialistId
  autoUltimate: boolean
  storm: boolean
  /** Modo Pacífico, ventana oculta, reunión o Arena: no puede empezar ninguna (ni corre la espera). */
  blocked: boolean
}

/** Por qué no se puede hacer un Simulacro ahora mismo. */
export type DrillBlock = 'level' | 'empty' | 'busy' | 'calm' | 'cooldown'

/** Nivel del animal fugado: el del Parque o el de la expedición, el que sea mayor. */
export function emergencyLevel(parkLevel: number, expeditionLevel: number): number {
  return Math.max(1, Math.round(parkLevel * CE.levelPerParkLevel), Math.floor(expeditionLevel))
}

/** Probabilidad de fuga de un recinto respecto a la normal: tormenta, descontento y cerca corta. */
export function escapeRisk(e: EnclosureState, id: SpeciesId, storm: boolean): number {
  return (storm ? CE.mult.storm : 1) * (e.welfare < CE.lowWelfare ? CE.mult.lowWelfare : 1) * (e.fence < SPECIES[id].fenceReq ? CE.mult.weakFence : 1)
}

/** Peso de una especie al elegir quién se escapa. */
export function escapeWeight(e: EnclosureState, id: SpeciesId): number {
  const d = SPECIES[id]
  let w = 1
  if (d.diet === 'carnivore') w *= CE.weight.carnivore
  if (vocalFamily(id) === 'theropod' && (d.size === 'large' || d.size === 'huge')) w *= CE.weight.bigTheropod
  if (e.welfare < CE.unhappyBelow) w *= CE.weight.unhappy
  if (e.fence < d.fenceReq) w *= CE.weight.weakFence
  return w
}

export interface FugitivePower {
  hp: number
  shield: number
  atk: number
}

/**
 * Barra de Contención, Escudo de Adrenalina y ataque de un fugado de ese nivel. Salen de `levelMultipliers` y se
 * ajustan al escuadrón que acude: que la contención dure lo previsto y que sus golpes se noten sin ser una ejecución.
 */
export function fugitivePower(id: SpeciesId, level: number, biome: PlayableBiomeId, s: SquadStats): FugitivePower {
  const r = RARITIES.indexOf(SPECIES[id].rarity)
  const m = levelMultipliers(level, biome)
  const dps = Math.max(1e-6, squadDps(s) * CE.fight.pace)
  const total = Math.min(dps * CE.fight.max, Math.max(dps * CE.fight.min, COMBAT.enemyHp * CE.hpMult * m.hp * (COMBAT.rarityHp[r] ?? 1)))
  const share = r >= 3 ? CE.adrenaline.legendary : r === 2 ? CE.adrenaline.rare : 0
  // Los dos escudos (el de salida y el del rebrote) también cuestan tiempo: salen del mismo total.
  const hp = total / (1 + share * (1 + CE.adrenaline.share))
  const perSecond = Math.max(1e-6, squadEhp(s)) / CE.threat.span
  const beat = 1 / COMBAT.enemyAttackEvery + (CE.charge.ram + CE.charge.roar) / 2 / CE.charge.every
  const raw = COMBAT.enemyAtk * CE.atkMult * m.atk * (COMBAT.rarityAtk[r] ?? 1) * TEMPERAMENT[TEMPERAMENT_OF[id]].atk
  const atk = Math.min((perSecond * CE.threat.max) / beat, Math.max((perSecond * CE.threat.min) / beat, raw))
  return { hp: Math.max(1, Math.round(hp)), shield: Math.round(hp * share), atk }
}

export class ContainmentEmergencySystem {
  state: ContainmentState = newContainment()
  /** El mismo equipo, con su propio Aguante y su propia Energía: la expedición sigue con los suyos. */
  readonly squad = new Squad()
  /** (L5·24) Red, boya, barrera o cebo. */
  readonly rig = new ContainmentRig()
  readonly foe: Fugitive = {
    species: 'triceratops', site: false, boss: true, elite: false, affix: 'none', hp: 1, shield: 0, tired: 0, sedate: 0, status: new StatusSet(), hitFlash: 0, flashRest: 0,
    rare: false, morph: 'normal', region: null, stage: 'adult', female: false, patternSeed: 0,
    maxHp: 1, maxShield: 0, atk: 1, rallied: false, charge: -1, move: 'ram', chargeCd: 0, attackT: 0, struckT: 99, struckBig: false, pose: 'idle', poseTimer: 0, x: 0, homeX: 0, standX: 0, breachX: 0,
  }
  phase: EmergencyPhase = 'idle'
  /** Segundos en la fase y de contención. */
  t = 0
  seconds = 0
  level = 1
  drill = false
  /** El jugador ha echado una mano. */
  manual = false
  won = false
  /** Lo fuera que está de su recinto: 0 = dentro, 1 = plantado en el paseo. */
  out01 = 0
  private roll = 0
  private readonly out: EmergencyOutcome[] = []

  constructor(private readonly rng: Rng) {}

  get active(): boolean {
    return this.phase !== 'idle'
  }

  /** Especie que ahora mismo no está en su recinto (null si están todas). */
  get escaped(): SpeciesId | null {
    return this.active ? this.foe.species : null
  }

  /** Se puede hacer clic en el fugado (apoyo) y, durante el aviso, parar su golpe. */
  get clickable(): boolean {
    return this.phase === 'fight'
  }

  /** ¿Hay algún motivo para no hacer un Simulacro ahora? (null = adelante) */
  drillBlock(park: ParkSystem, calm: boolean): DrillBlock | null {
    if (park.state.level < CE.minParkLevel) return 'level'
    if (park.speciesCount === 0) return 'empty'
    if (this.active) return 'busy'
    if (calm) return 'calm'
    return this.state.drill > 0 ? 'cooldown' : null
  }

  /** Simulacro de Contención a mano. */
  startDrill(park: ParkSystem, p: EmergencyStep): readonly EmergencyOutcome[] {
    this.out.length = 0
    if (this.drillBlock(park, p.blocked) !== null) return this.out
    const id = this.pick(park)
    if (id === null) return this.out
    this.state.drill = CE.drill.cooldown
    this.begin(park, id, true, p)
    return this.out
  }

  /** Avanza `dt` s. Devuelve los sucesos del paso (lista reutilizada: no guardarla). */
  update(dt: number, park: ParkSystem, p: EmergencyStep): readonly EmergencyOutcome[] {
    this.out.length = 0
    if (this.state.drill > 0) this.state.drill = Math.max(0, this.state.drill - dt)
    if (!this.active) {
      this.wait(dt, park, p)
      return this.out
    }
    this.t += dt
    const e = this.foe
    fadeFlash(e, dt)
    e.struckT += dt
    if (e.poseTimer > 0 && (e.poseTimer -= dt) <= 0) e.pose = 'idle'
    this.squad.tickBuffs(dt)
    switch (this.phase) {
      case 'alert':
        // Sale de su recinto y va hasta donde planta cara.
        this.out01 = this.stroll(e.homeX, e.standX, (this.t - CE.roarSeconds) / (CE.alertSeconds * 0.92 - CE.roarSeconds))
        if (this.t < CE.alertSeconds) break
        e.x = e.standX
        this.out01 = 1
        this.enter('fight')
        this.out.push({ type: 'engage' })
        break
      case 'fight':
        this.fight(dt, p)
        break
      case 'drones':
        if (this.t >= CE.droneSeconds) this.sedate(false)
        break
      case 'sedated':
        if (this.t >= CE.sedateSeconds) this.enter('return')
        break
      case 'return':
        // Se despierta tranquilo y vuelve a entrar por el boquete.
        this.out01 = 1 - this.stroll(e.standX, e.breachX, this.t / CE.returnSeconds)
        if (this.t >= CE.returnSeconds) this.finish(park)
        break
      case 'idle':
        break
    }
    return this.out
  }

  /** Clic en el fugado: para su golpe si está avisando; si no, apoya al equipo. */
  assist(p: EmergencyStep): 'parry' | 'boost' | 'support' | null {
    this.out.length = 0
    if (this.phase !== 'fight') return null
    const e = this.foe
    const sq = this.squad
    this.manual = true
    if (e.charge >= 0) {
      e.charge = -1
      e.chargeCd = CE.charge.every
      sq.perf.add('block', p.leader, e.atk * CE.charge[e.move])
      e.status.apply('stun', CE.parryStun)
      sq.adrenaline = TACTICS.adrenalineSeconds
      return 'parry'
    }
    if (sq.boostCd > 0) return 'support'
    sq.boost = COMBAT.boostSeconds
    sq.boostCd = COMBAT.boostCooldown
    this.attack(p.leader, p, COMBAT.boostDamage)
    return 'boost'
  }

  /** Sucesos del último clic. */
  get clicked(): readonly EmergencyOutcome[] {
    return this.out
  }

  /** (F5·38) Perímetro Seguro del Guardabosques, o el Protocolo de Calma: el equipo aguanta más y el animal se queda quieto. */
  secure(): void {
    if (this.phase !== 'fight') return
    this.squad.perimeter = Math.max(this.squad.perimeter, COMBAT.perimeterSeconds)
    this.foe.status.apply('stun', COMBAT.ultNetStun)
  }

  /** Se activa el Modo Pacífico (o hay reunión) en plena emergencia: los drones la cierran ya, sin ruido. */
  standDown(): readonly EmergencyOutcome[] {
    this.out.length = 0
    if (this.phase === 'alert' || this.phase === 'fight') this.callDrones()
    return this.out
  }

  /** Se acaba sin más (al cargar otra partida): el animal ya está en su recinto. */
  cancel(park: ParkSystem): void {
    if (!this.active) return
    this.phase = 'idle'
    this.t = 0
    park.comeHome(this.foe.breachX)
  }

  // ---------------------------------------------------------------- cuándo y quién

  private wait(dt: number, park: ParkSystem, p: EmergencyStep): void {
    if (p.blocked || park.incident !== null || park.state.level < CE.minParkLevel || park.speciesCount === 0) return
    if (this.state.cooldown > 0) {
      this.state.cooldown = Math.max(0, this.state.cooldown - dt)
      return
    }
    this.roll += dt
    if (this.roll < 1) return
    this.roll -= 1
    const id = this.pick(park)
    const e = id === null ? undefined : park.enclosure(id)
    if (id === null || !e || this.rng() >= CE.chancePerSecond * escapeRisk(e, id, p.storm)) return
    this.begin(park, id, false, p)
  }

  private pick(park: ParkSystem): SpeciesId | null {
    let total = 0
    for (const id of SPECIES_IDS) {
      const e = park.enclosure(id)
      if (e) total += escapeWeight(e, id)
    }
    let r = this.rng() * total
    let last: SpeciesId | null = null
    for (const id of SPECIES_IDS) {
      const e = park.enclosure(id)
      if (!e) continue
      last = id
      r -= escapeWeight(e, id)
      if (r <= 0) break
    }
    return last
  }

  private begin(park: ParkSystem, id: SpeciesId, drill: boolean, p: EmergencyStep): void {
    const e = this.foe
    this.state.cooldown = randRange(this.rng, CE.cooldown.min, CE.cooldown.max)
    this.roll = 0
    this.drill = drill
    this.manual = this.won = false
    this.seconds = this.out01 = 0
    this.level = emergencyLevel(park.state.level, p.level)
    e.species = id
    park.escapee(id, e)
    e.standX = park.zoneCenter(id) + CE.stage.ahead
    const plot = park.plotOf(id)
    const gate = e.standX + DISTRICTS.landHalf[SPECIES[id].size] + CE.stage.breach
    e.breachX = plot ? Math.max(plot.left + CE.stage.breachPad, Math.min(plot.right - CE.stage.breachPad, gate)) : gate
    const power = fugitivePower(id, this.level, p.biome, p.stats)
    e.hp = e.maxHp = power.hp
    e.shield = e.maxShield = power.shield
    e.atk = power.atk
    e.tired = e.sedate = e.hitFlash = e.flashRest = 0
    e.status.reset()
    e.rallied = false
    e.charge = -1
    e.move = 'ram'
    e.chargeCd = CE.charge.first
    e.attackT = COMBAT.enemyAttackEvery
    e.struckT = 99
    e.struckBig = false
    e.pose = 'roar'
    e.poseTimer = CE.roarSeconds
    this.rig.reset(id)
    this.muster(p)
    this.enter('alert')
    this.out.push({ type: 'alert', species: id, drill })
  }

  /** El equipo llega descansado. */
  private muster(p: EmergencyStep): void {
    const sq = this.squad
    this.outfit(p)
    sq.hp = sq.stats.maxHp
    sq.energy = sq.shield = sq.shieldTime = sq.weakSpot = sq.strobe = sq.boost = sq.boostCd = 0
    sq.perimeter = sq.turret = sq.hurt = sq.adrenaline = sq.dome = 0
    sq.doubleDna = sq.slowed = sq.camouflaged = false
    sq.clearApex()
    sq.healTimer = COMBAT.vetHealEvery
    sq.flashTimer = COMBAT.weakSpotEvery
    let i = 0
    for (const id of SPECIALIST_IDS) sq.timers[id] = 0.2 + 0.3 * i++
    for (const s of sq.shots) s.active = false
  }

  /** Copia las estadísticas de hoy (nivel, equipo, Parque…) sin asignar. */
  private outfit(p: EmergencyStep): void {
    const { atk, ...rest } = p.stats
    Object.assign(this.squad.stats, rest)
    Object.assign(this.squad.stats.atk, atk)
  }

  /** Camina de `a` a `b` (`k` de 0 a 1), arrancando y frenando con suavidad. */
  private stroll(a: number, b: number, k: number): number {
    const e = this.foe
    const f = Math.min(1, Math.max(0, k))
    const u = f * f * (3 - 2 * f)
    e.x = a + (b - a) * u
    if (f > 0 || e.pose !== 'roar') e.pose = f > 0 && f < 1 && Math.abs(b - a) > 4 ? 'walk' : 'idle'
    return u
  }

  /** Centro del primero de la fila (px del parque): llega corriendo con el aviso y se retira al acabar. */
  get teamX(): number {
    const e = this.foe
    const front = e.standX - DISTRICTS.landHalf[SPECIES[e.species].size] - CE.stage.gap
    if (this.phase === 'alert') return front - CE.stage.run * Math.max(0, 1 - this.t / (CE.alertSeconds * 0.9))
    if (this.phase === 'return') return front - CE.stage.run * (this.t / CE.returnSeconds) ** 2
    return front
  }

  private enter(phase: EmergencyPhase): void {
    this.phase = phase
    this.t = 0
  }

  // ---------------------------------------------------------------- contención

  private fight(dt: number, p: EmergencyStep): void {
    const e = this.foe
    const sq = this.squad
    this.seconds += dt
    const burst = e.status.tick(dt)
    if (burst > 0) {
      e.hp -= burst
      flashHit(e)
      sq.perf.add('dmg', sq.staticBy, burst)
      this.out.push({ type: 'overload', amount: Math.max(1, Math.round(burst)) })
    }
    if (e.sedate > 0) e.sedate -= dt
    if (this.seconds > CE.tired.after) e.tired = Math.min(CE.tired.max, (this.seconds - CE.tired.after) * CE.tired.perSecond)
    // Escudo de Adrenalina: raros y legendarios lo levantan otra vez, rugiendo, a media contención.
    if (e.maxShield > 0 && !e.rallied && e.hp > 0 && e.hp <= e.maxHp * CE.adrenaline.again) {
      e.rallied = true
      e.shield = Math.max(e.shield, e.maxShield * CE.adrenaline.share)
      e.pose = 'roar'
      e.poseTimer = 1.2
      this.out.push({ type: 'adrenaline' })
    }
    this.deploy(dt)
    if (e.hp > 0) this.volley(dt, p)
    if (e.hp > 0) {
      const d = turretPulse(sq, e, dt)
      if (d >= 0) {
        overcharge(sq, e, 'engineer')
        sq.fire('turret_pulse', 0, Math.round(e.x), 0, false)
        this.out.push({ type: 'hit', amount: Math.max(1, Math.round(d)), crit: false, onSquad: false, effect: affinityOf(e.species, 'acoustic') })
      }
    }
    // Veterinario: cura periódica. Fotógrafo: el destello marca el punto débil.
    sq.healTimer -= dt
    if (sq.healTimer <= 0) {
      sq.healTimer = COMBAT.vetHealEvery
      const healed = sq.heal((COMBAT.vetHeal + sq.stats.regen * 0.25) * (p.stances.vet === 'tactical' ? 1 + STANCE.cryoHeal : 1))
      if (healed > 0.5) this.out.push({ type: 'heal', amount: Math.round(healed) })
    }
    sq.flashTimer -= dt
    if (sq.flashTimer <= 0) {
      sq.flashTimer = COMBAT.weakSpotEvery
      sq.weakSpot = COMBAT.weakSpotSeconds * (p.stances.photographer === 'tactical' ? STANCE.strobeWeakSpot : 1)
    }
    if (p.autoUltimate && sq.energy >= COMBAT.energyMax && e.hp > 0) this.ultimate(p)
    if (e.hp <= 0) return this.sedate(true)
    if (e.status.stun <= 0 && e.status.deep <= 0 && !this.rig.holds) this.foeTurn(dt)
    if (sq.hp <= 0 || this.seconds >= CE.tired.limit) this.callDrones()
  }

  /** (L5·24) La herramienta de esta clase de animal: sale sola, hace lo suyo y se recoge hasta la próxima. */
  private deploy(dt: number): void {
    const e = this.foe
    const r = this.rig
    if (e.hp <= 0) return r.fold()
    // Ni a medio golpe ni a punto de darlo: la herramienta espera a que esté en su sitio.
    const busy = e.charge >= 0 || e.struckT < CR.settle || e.attackT < CR.brace || e.status.stun > 0 || e.status.deep > 0
    if (!r.step(dt, e.charge >= 0 && e.move === 'ram', busy)) return
    if (r.kind === 'lure') {
      e.pose = 'eat'
      e.poseTimer = r.left
      const healed = this.squad.heal(CR.lureRest)
      if (healed > 0.5) this.out.push({ type: 'heal', amount: Math.round(healed) })
    }
    this.out.push({ type: 'rig', kind: r.kind })
  }

  private callDrones(): void {
    this.rig.fold()
    this.enter('drones')
    this.foe.charge = -1
    this.foe.x = this.foe.standX
    this.out.push({ type: 'backup' })
  }

  private volley(dt: number, p: EmergencyStep): void {
    const sq = this.squad
    // (L5·25) Contención Veloz: todo el equipo, más deprisa.
    const aps = sq.apsNow * (this.state.protocol === 'swift' ? PROTOCOL.swiftPace : 1)
    for (const id of SPECIALIST_IDS) {
      sq.timers[id] -= dt * aps
      if (sq.timers[id] > 0) continue
      const tactical = p.stances[id] === 'tactical'
      sq.timers[id] += 1 / (COMBAT.role[id][1] * (tactical ? STANCE.aps[id] : 1))
      this.attack(id, p, tactical ? STANCE.dmg[id] : 1)
      if (this.foe.hp <= 0) return
    }
  }

  private attack(id: SpecialistId, p: EmergencyStep, mult: number): void {
    const e = this.foe
    const sq = this.squad
    const stance = p.stances[id]
    const tactical = stance === 'tactical'
    const crit = this.rng() < sq.critNow
    const dmg = strike(sq, e, id, stance, crit, mult * this.rig.yields)
    sq.addEnergy(COMBAT.energyPerHit)
    if (afflict(sq, e, id, tactical, crit)) this.out.push({ type: 'deepSedation' })
    sq.fire(containmentShot(id, tactical, crit, SPECIES[e.species].diet === 'swimmer'), SPECIALIST_IDS.indexOf(id), Math.round(e.x), 0, crit)
    this.out.push({ type: 'hit', amount: Math.max(1, Math.round(dmg)), crit, onSquad: false, effect: effectOf(e, id, stance) })
  }

  private ultimate(p: EmergencyStep): void {
    const sq = this.squad
    sq.energy = 0
    sq.ultCount++
    const hit = castUltimate(sq, this.foe, p.leader, 1)
    if (hit > 0) this.attack(p.leader, p, hit)
    this.out.push({ type: 'ultimate', id: p.leader })
  }

  private foeTurn(dt: number): void {
    const e = this.foe
    const pace = dt * (e.status.slow > 0 ? 1 - STATUS.slow : 1) * this.rig.pace
    const atk = e.atk * (e.sedate > 0 ? 1 - COMBAT.sedate : 1)
    if (e.charge >= 0) {
      e.charge -= dt
      if (e.charge >= 0) return
      const move = e.move
      e.chargeCd = CE.charge.every
      e.move = move === 'ram' ? 'roar' : 'ram'
      if (move === 'roar') {
        e.pose = 'roar'
        e.poseTimer = 1.1
      }
      const stopped = move === 'ram' && this.rig.through < 1
      if (!this.wound(atk * CE.charge[move] * (stopped ? this.rig.through : 1), true)) return
      if (stopped) {
        // Rebota en la barrera: apenas se nota y se queda aturdido.
        this.rig.bounce = 0
        e.status.apply('stun', CR.bounceStun)
        this.out.push({ type: 'bounce' })
        return
      }
      if (move === 'roar') this.squad.roared = Math.max(this.squad.roared, CE.charge.roarSlow)
      this.out.push({ type: 'landed', move })
      return
    }
    e.chargeCd -= pace
    if (e.chargeCd <= 0) {
      e.charge = CE.charge.warn
      this.out.push({ type: 'charge', move: e.move })
      return
    }
    e.attackT -= pace
    if (e.attackT > 0) return
    e.attackT += COMBAT.enemyAttackEvery
    this.wound(atk, false)
  }

  /** Un golpe al escuadrón: desorientado, puede fallar. Devuelve si acertó. */
  private wound(raw: number, big: boolean): boolean {
    const e = this.foe
    e.struckT = 0
    e.struckBig = big
    if (e.status.disorient > 0 && this.rng() < STATUS.disorientMiss) {
      this.out.push({ type: 'miss' })
      return false
    }
    const d = this.squad.takeHit(raw, true)
    this.out.push({ type: 'hit', amount: Math.round(d), crit: big, onSquad: true, effect: 0 })
    return true
  }

  private sedate(won: boolean): void {
    const e = this.foe
    this.rig.fold()
    e.hp = e.shield = 0
    e.charge = -1
    e.pose = 'idle'
    this.won = won
    this.enter('sedated')
    this.out.push({ type: 'sedated', won })
  }

  private finish(park: ParkSystem): void {
    const s = this.state
    park.comeHome(this.foe.breachX)
    if (!this.drill) {
      // (L5·40) Queda en la hoja de vida del que se había escapado.
      if (this.won) park.creditEscape(this.foe.species)
      if (this.won) s.contained++
      else s.backup++
      if (this.manual) s.assisted++
    }
    if (this.won && (s.best === 0 || this.seconds < s.best)) s.best = Math.round(this.seconds * 10) / 10
    this.phase = 'idle'
    this.t = 0
    this.out.push({ type: 'resolved', species: this.foe.species, won: this.won, manual: this.manual, drill: this.drill, seconds: this.seconds })
  }
}
