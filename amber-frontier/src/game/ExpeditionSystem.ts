import { ANCESTRAL, BAIT, CLUES, COMBAT, DIFFICULTY_CURVE, EXPEDITION, FIELD_SUPPLIES, PERFECT_CALM, REPUTATION, TACTICS, TEMPERAMENT, WAVE_VIEW, DESTINATION } from './config'
import { apexOf, ELITE_AFFIXES, enemiesInWave, enemyAtk, enemyHp, isFormation, Squad, type EnemyAffix, type Formation, type ShotKind } from './combat/Combat'
import { useSupply, type SuppliesState } from './combat/FieldSupplies'
import { SPECIALIST_IDS, type SpecialistId } from './SpecialistSystem'
import { ALL_SPECIES, isSpeciesId, perSpecies, RARITIES, SPECIES, TEMPERAMENT_OF, type BodySize, type Diet, type SpeciesDef, type SpeciesId } from './speciesCatalog'
import { appearsIn, demoBiomeAllowed } from './demo'
import { randInt, randRange, type Rng } from './types'
import { BIOMES, isPlayableBiome, PLAYABLE_BIOMES, RIFT, type PlayableBiomeId } from './world/biomes'

/**
 * Expedición de campo con combate automático por oleadas (contención no sangrienta). Cada nivel de
 * bioma tiene 6 oleadas: 1–5 de dinosaurios salvajes (con Élites desde la 3) y la 6 con el Jefe
 * Apex. El escuadrón de 4 especialistas pelea solo; someter un dinosaurio lo duerme y deja Fondos,
 * XP y ADN. Si el escuadrón cae, se reagrupa 3 s y repite la oleada (o baja un nivel tras 2 derrotas
 * contra el Jefe): nunca se atasca. Los clics solo dan impulsos opcionales.
 */
export type TrailEventKind = 'track' | 'nest' | 'fossil' | 'encounter'
export type DinoPose = 'idle' | 'walk' | 'eat' | 'roar'

export interface TrailEvent {
  kind: TrailEventKind
  /** Posición en pantalla (px desde la izquierda de la franja). */
  x: number
  /** Especie asociada (huella, nido, encuentro) o del ADN del fósil. */
  species: SpeciesId
  /** Progreso de la tarea (huella/nido/fósil) 0..1. */
  progress: number
  /** Encuentro: calma 0..calmMax y estrés 0..100. */
  calm: number
  stress: number
  /** Calma necesaria (sube con la rareza y el nivel de expedición). */
  calmNeeded: number
  photoTimer: number
  pose: DinoPose
  poseTimer: number
  /** Revelado por la Bengala de Rastreo (siempre especie rara o fósil de ámbar). */
  flared: boolean
  /** Fósil con huevo de ámbar garantizado. */
  amber: boolean
  /** Variante de color rara (Feromona de Ámbar o Bengala): llega al parque como rara. */
  rareVariant: boolean
  active: boolean
  // ---- combate
  hp: number
  maxHp: number
  shield: number
  maxShield: number
  atk: number
  elite: boolean
  boss: boolean
  affix: EnemyAffix
  stun: number
  sedate: number
  /** Ataque cargado del Jefe: segundos restantes del aviso (−1 = sin carga). */
  charge: number
  chargeCd: number
  shieldCd: number
  attackT: number
  /** Destello blanco al recibir un golpe (s). */
  hitFlash: number
  /** Animación de sometimiento (s restantes, −1 = combatiendo). */
  subdue: number
  /** (L2·21) Ventana «curiosa» de Calma Perfecta: s restantes (≤0 cerrada) y espera hasta la próxima. */
  curious: number
  curiousCd: number
  /** Calma Perfecta ya lograda en este encuentro. */
  perfect: boolean
  /** (L3·1) Jefe Apex Desatado (2.ª fase) y su variante: embestida doble o escudo de emergencia. */
  unleashed: boolean
  ram: boolean
  /** Segundo golpe de la embestida doble: s restantes (−1 = ninguno). */
  ramFollow: number
  /** (L3·4) Llamada de Manada: este dinosaurio ataca más rápido. */
  haste: boolean
  /** (L3·4) Nube de Esporas: s hasta la próxima nube. */
  sporeT: number
  /** (L3·5) Dardos de Ámbar cargados contra este Jefe. */
  darted: boolean
  /** (L3·27) Variante Ancestral (Sima Geotérmica o modificador semanal): más dura, más ADN y fondos. */
  ancestral: boolean
}

/**
 * (L3·25/27/29) Modificadores de la expedición que fija GameWorld cada segundo: Expedición Semanal
 * (dieta única, Élites, dureza y botín), variantes Ancestrales y especie migratoria del día.
 */
export interface ExpeditionMods {
  /** Solo aparece esta dieta (el Jefe Apex no cambia); null = todas. */
  diet: Diet | null
  eliteMult: number
  enemyHpMult: number
  enemyAtkMult: number
  lootMult: number
  /** Todos los enemigos son Ancestrales. */
  ancestral: boolean
  /** Especie migratoria del día y la isla a la que llegó (aparece ×3 allí). */
  migrant: SpeciesId | null
  migrantBiome: PlayableBiomeId | null
}

/** (L3·2) Maniobras Coordinadas (Definitiva Combinada). */
export type ComboId = 'seismic_net' | 'sedative_flash' | 'biosonic'
export function comboOf(a: SpecialistId, b: SpecialistId): ComboId {
  if (a === 'photographer' || b === 'photographer') return 'sedative_flash'
  if (a === 'vet' || b === 'vet') return 'biosonic'
  return 'seismic_net'
}

/** (1) Pistas del suelo: huellas en lodo, ramas rotas, nidos vacíos, escamas mudadas. */
export type ClueKind = 'mud' | 'branch' | 'nest' | 'scale'
export const CLUE_KINDS: readonly ClueKind[] = ['mud', 'branch', 'nest', 'scale']
export interface ClueSpot {
  active: boolean
  kind: ClueKind
  x: number
}

/** (3) Cebos de expedición. */
export type BaitId = 'ferns' | 'meat' | 'fish' | 'pheromone' | 'resin'
export const BAIT_IDS: readonly BaitId[] = ['ferns', 'meat', 'fish', 'pheromone', 'resin']
/** Dietas a las que atrae cada cebo (la Feromona atrae a la variante rara). */
const BAIT_DIETS: Readonly<Record<BaitId, readonly Diet[]>> = {
  ferns: ['herbivore'],
  meat: ['carnivore'],
  fish: ['swimmer', 'flyer'],
  pheromone: [],
  /** (L2·19) Resina de Ámbar: atrae a las especies del bioma aún no descubiertas. */
  resin: [],
}
/** (L2·21) Encuentros con ventana de Calma Perfecta: raros, legendarios y especies curiosas. */
export function curiousEligible(id: SpeciesId): boolean {
  const r = SPECIES[id].rarity
  return r === 'rare' || r === 'legendary' || TEMPERAMENT_OF[id] === 'curious'
}

export function isBaitId(v: unknown): v is BaitId {
  return typeof v === 'string' && (BAIT_IDS as readonly string[]).includes(v)
}

export interface ExpeditionState {
  biome: PlayableBiomeId
  /** Nivel de expedición por bioma (sube al vencer al Jefe Apex si `autoAdvance`). */
  level: Record<PlayableBiomeId, number>
  /** Oleada actual 1..COMBAT.waves (la última es el Jefe Apex). */
  stage: number
  /** Dinosaurios sometidos en la oleada actual. */
  eventsDone: number
  completed: Record<PlayableBiomeId, number>
  /** Dinosaurios sometidos en total. */
  rescues: number
  /** Cebo de la expedición en curso (se gasta al completarla). */
  bait: BaitId | null
  /** Radar de especies raras 0–100 (lo llenan las pistas). */
  radar: number
  /** Especie revelada por el radar: el próximo encuentro (se ve su silueta). */
  revealed: SpeciesId | null
  /** Derrotas del escuadrón (reagrupamientos). */
  escapes: number
  cluesFound: number
  /** v4: avanzar solo al siguiente nivel y derrotas seguidas contra el Jefe Apex. */
  autoAdvance: boolean
  /** Definitiva automática del líder al llenar la energía (activa por defecto). */
  autoUltimate: boolean
  bossFails: number
  /** Victorias contra el Jefe del nivel actual (Dominio: hacen falta COMBAT.clearsToAdvance). */
  clears: number
  /** (L3·3) Formación del escuadrón. */
  formation: Formation
  /** (L3·7) Ímpetu: oleadas seguidas superadas sin caer (0–10). */
  momentum: number
  /** (L3·ajuste) Destino de la expedición en curso (se explora al vencer al Jefe Apex). */
  destination: DestinationKind
  /** (L3·27) Sima Geotérmica abierta (Crónica completa o 1 Nueva Reserva); no se pierde nunca. */
  riftOpen: boolean
}

/** (L3·ajuste) Destinos: Guarida del Apex, Hábitat del Apex y Base de investigación abandonada. */
export type DestinationKind = 'cave' | 'nest' | 'outpost'
export const DESTINATION_KINDS: readonly DestinationKind[] = ['cave', 'nest', 'outpost']
export function isDestinationKind(v: unknown): v is DestinationKind {
  return typeof v === 'string' && (DESTINATION_KINDS as readonly string[]).includes(v)
}

/** Poderes de equipo para las tareas que no son de combate (fotos, ADN extra, fósiles). */
export interface TeamPowers {
  tracker: number
  vet: number
  photographer: number
  paleontologist: number
  /** Escáner Geológico activo: más hallazgos. */
  findMult: number
  /** Ráfaga Documental: multiplica fondos de fotos. */
  photoMult: number
  /** (10) Excavación del evento del mundo: fósiles ×2. */
  fossilMult: number
  /** (9) Patentes Genéticas: calma extra. */
  calmMult: number
}

export type ExpeditionOutcome =
  | { type: 'dna'; species: SpeciesId; amount: number; source: TrailEventKind; x: number }
  | { type: 'egg'; species: SpeciesId; x: number }
  | { type: 'funds'; amount: number; x: number }
  | { type: 'photo'; species: SpeciesId; value: number; pose: DinoPose; x: number; rare: boolean }
  | { type: 'rescued'; species: SpeciesId; rare: boolean; x: number }
  | { type: 'fled'; species: SpeciesId; x: number; xp: number }
  | { type: 'radar'; full: boolean; species: SpeciesId | null }
  | { type: 'stage'; stage: number }
  | { type: 'complete'; biome: PlayableBiomeId; level: number; funds: number; xp: number }
  // ---- combate
  | { type: 'hit'; amount: number; crit: boolean; x: number; onSquad: boolean }
  | { type: 'defeated'; species: SpeciesId; elite: boolean; boss: boolean; rare: boolean; ancestral: boolean; funds: number; dna: number; xp: number; x: number; by: SpecialistId }
  | { type: 'ultimate'; id: SpecialistId; x: number }
  | { type: 'squadDown'; levelDown: boolean }
  | { type: 'parried'; x: number }
  | { type: 'charge'; x: number }
  | { type: 'heal'; amount: number }
  | { type: 'unleashed'; ram: boolean; x: number }
  | { type: 'combo'; combo: ComboId; a: SpecialistId; b: SpecialistId; x: number }
  | { type: 'momentum'; n: number }
  | { type: 'destination'; kind: DestinationKind; rations: number; wood: number; stone: number; funds: number; supply: boolean; egg: SpeciesId | null }

export function newExpeditionState(): ExpeditionState {
  return {
    biome: 'fern_valley',
    level: { fern_valley: 1, amber_canyon: 1, tar_marsh: 1, frost_plateau: 1, coral_lagoon: 1, ash_peaks: 1, geothermal_rift: 1 },
    stage: 1,
    eventsDone: 0,
    completed: { fern_valley: 0, amber_canyon: 0, tar_marsh: 0, frost_plateau: 0, coral_lagoon: 0, ash_peaks: 0, geothermal_rift: 0 },
    rescues: 0,
    bait: null,
    radar: 0,
    revealed: null,
    escapes: 0,
    cluesFound: 0,
    autoAdvance: true,
    autoUltimate: true,
    bossFails: 0,
    clears: 0,
    formation: 'balanced',
    momentum: 0,
    destination: 'cave',
    riftOpen: false,
  }
}

export function totalCompleted(s: ExpeditionState): number {
  let n = 0
  for (const b of PLAYABLE_BIOMES) n += s.completed[b]
  return n
}

/** Desbloqueo por expediciones o, para la Laguna, por la reputación del santuario. */
export function isBiomeUnlocked(s: ExpeditionState, biome: PlayableBiomeId, stars = 0): boolean {
  if (!demoBiomeAllowed(biome)) return false
  if (biome === RIFT) return s.riftOpen
  if (totalCompleted(s) >= BIOMES[biome].unlockExpeditions) return true
  return biome === 'coral_lagoon' && stars >= REPUTATION.lagoonStars
}

/** Distancia (px) entre el dinosaurio en combate y los siguientes de la cola. */
export const QUEUE_GAP = 70
/** Distancia (centro a centro) a la que se detiene un dinosaurio frente al líder, por tamaño. */
const STOP_GAP: Readonly<Record<BodySize, number>> = { small: 58, medium: 76, large: 98, huge: 114 }
const MAX_QUEUE = 4

export class ExpeditionSystem {
  /** Enemigo en curso. Un solo objeto reciclado: sin asignaciones por frame. */
  readonly event: TrailEvent = {
    kind: 'encounter', x: 0, species: 'triceratops', progress: 0, calm: 0, stress: 0, calmNeeded: 100,
    photoTimer: 0, pose: 'idle', poseTimer: 0, flared: false, amber: false, rareVariant: false, active: false,
    hp: 1, maxHp: 1, shield: 0, maxShield: 0, atk: 1, elite: false, boss: false, affix: 'none', stun: 0, sedate: 0,
    charge: -1, chargeCd: 0, shieldCd: 0, attackT: 0, hitFlash: 0, subdue: -1, curious: 0, curiousCd: 0, perfect: false,
    unleashed: false, ram: false, ramFollow: -1, haste: false, sporeT: 0, darted: false, ancestral: false,
  }
  /** (L3·25/27/29) Modificadores activos (los rellena GameWorld; objeto reutilizado). */
  readonly mods: ExpeditionMods = { diet: null, eliteMult: 1, enemyHpMult: 1, enemyAtkMult: 1, lootMult: 1, ancestral: false, migrant: null, migrantBiome: null }
  /** Cola de la oleada (especies); `event` es `queue[eventsDone]`. Array fijo reutilizado. */
  readonly queue: SpeciesId[] = ['triceratops', 'triceratops', 'triceratops', 'triceratops']
  queueLen = 1
  /** (L3·ajuste) Élite y afijo de cada puesto de la cola, decididos al formarse la oleada (se ven antes de llegar). */
  readonly queueElite: boolean[] = [false, false, false, false]
  readonly queueAffix: EnemyAffix[] = ['none', 'none', 'none', 'none']
  /** Escala de las distancias de la cola según el ancho de la ventana. */
  gapScale = 1
  /** Separación entre los dinosaurios en espera (se reparten hasta el borde derecho). */
  waitGap = 140
  /** La transición en curso es la entrada de una oleada nueva desde el borde (todos caminan juntos). */
  private entering = false
  /** (L3·ajuste) Borde izquierdo del destino; destino anterior desvaneciéndose y fundido de entrada del nuevo. */
  destX = 2000
  destFadeIn = 1
  destOutT = 0
  destPrevKind: DestinationKind = 'cave'
  destPrevX = 0
  /** Distancia inicial y duración de la transición en curso (tiempo constante aunque la distancia cambie). */
  private approach = 1
  private approachTime = 1
  /** Daño salpicado por el Paleontólogo al siguiente de la cola. */
  private splashNext = 0
  /** Escuadrón en combate (HP, energía, buffs y proyectiles). */
  readonly squad = new Squad()
  /** Líder actual (lo fija GameWorld): su Definitiva es la que se dispara. */
  leader: SpecialistId = 'tracker'
  /** (Fase 2) Bono de daño de Maestría de Campo por especie (lo rellena GameWorld). */
  readonly mastery: Record<SpeciesId, number> = perSpecies(() => 0)
  /** Pistas del suelo (pool fijo, reciclado). */
  readonly clues: readonly ClueSpot[] = Array.from({ length: CLUES.max }, () => ({ active: false, kind: 'mud' as ClueKind, x: 0 }))
  private nextClue: number = CLUES.gapMin
  hasEvent = false
  /** El equipo camina (el mundo hace scroll) o está parado combatiendo. */
  walking = true
  /** Distancia recorrida (px) para el parallax. */
  distance = 0
  /** Coordenada x del frente del equipo (la fija la vista con resize). */
  teamFrontX = 200
  width = 1280
  private flareQueued = false
  /** (L2·21) Ventanas de Calma Perfecta activas (GameWorld las apaga en el tick oculto). */
  windows = true
  /** (L2·19) ¿Especie aún no descubierta? (lo enlaza GameWorld con el Álbum para la Resina de Ámbar). */
  undiscovered: ((id: SpeciesId) => boolean) | null = null
  /** (F3·26) Efecto del clima en el daño enemigo y en las variantes raras (lo fija GameWorld). */
  weatherEnemyAtk = 0
  /** (F5·42) Velocidad extra entre encuentros (todoterreno). */
  speedBonus = 0
  weatherRare = 0
  /** (L3·2) Pareja del líder para la Maniobra Coordinada y si la sinergia la habilita en cada Definitiva. */
  comboPartner: SpecialistId | null = null
  comboAlways = false
  /** (L3·5) Insumos de Campo (los enlaza GameWorld). */
  supplies: SuppliesState | null = null
  /** (L3·4) La última Élite con Llamada de Manada acelera al siguiente de la cola. */
  private packNext = false
  /** (L3·8) Último especialista en golpear (a quien se atribuye el ADN de la baja). */
  private lastHit: SpecialistId = 'tracker'
  private readonly out: ExpeditionOutcome[] = []

  constructor(public state: ExpeditionState, private readonly rng: Rng) {}

  get biome(): PlayableBiomeId {
    return this.state.biome
  }

  get level(): number {
    return this.state.level[this.state.biome]
  }

  get isBossWave(): boolean {
    return this.state.stage >= COMBAT.waves
  }

  resize(width: number): void {
    this.width = width
    // (L3·ajuste) Escuadra a la izquierda; la oleada en espera se reparte por todo el lado derecho.
    const front = Math.min(WAVE_VIEW.frontMax, Math.max(WAVE_VIEW.frontMin, width * WAVE_VIEW.frontRatio))
    this.teamFrontX = Math.round(Math.min(front, Math.max(170, width * 0.4)))
    this.gapScale = Math.min(WAVE_VIEW.gapScaleMax, Math.max(1, width / 1280))
    const firstSlot = this.teamFrontX + WAVE_VIEW.fightOffset + WAVE_VIEW.firstGap * this.gapScale
    this.waitGap = Math.max(WAVE_VIEW.gapMin, (width - WAVE_VIEW.rightMargin - firstSlot) / Math.max(1, WAVE_VIEW.maxWaiting - 1))
    this.destX = this.destTarget()
  }

  /** (L3·ajuste) Posición objetivo del destino: asoma en el tramo 1 y se ve entero en el del Jefe. */
  destTarget(): number {
    const s = this.state
    const p = Math.min(1, Math.max(0, (s.stage - 1 + s.eventsDone / Math.max(1, this.queueLen)) / Math.max(1, COMBAT.waves - 1)))
    const visible = DESTINATION.peekStart + (1 - DESTINATION.peekStart) * p
    return this.width - (DESTINATION.width + DESTINATION.margin) * visible
  }

  /** Se acerca mientras el escuadrón camina; retrocede despacio si se repite una oleada. */
  private tickDestination(dt: number): void {
    const target = this.destTarget()
    if (this.destX > target && this.walking) this.destX = Math.max(target, this.destX - DESTINATION.approachSpeed * dt)
    else if (this.destX < target) this.destX = Math.min(target, this.destX + DESTINATION.approachSpeed * dt)
    if (this.destOutT > 0) this.destOutT = Math.max(0, this.destOutT - dt)
    else if (this.destFadeIn < 1) this.destFadeIn = Math.min(1, this.destFadeIn + dt / DESTINATION.fadeSeconds)
  }

  private rollDestination(): DestinationKind {
    const w = DESTINATION.weights
    const nest = this.state.biome === 'coral_lagoon' ? 0 : w.nest
    let r = this.rng() * (w.cave + nest + w.outpost)
    if ((r -= w.cave) < 0) return 'cave'
    if ((r -= nest) < 0) return 'nest'
    return 'outpost'
  }

  /** Cambia de bioma (reinicia la expedición en curso, sin perder nada guardado). */
  setBiome(biome: PlayableBiomeId, stars = 0): boolean {
    if (!isPlayableBiome(biome) || !isBiomeUnlocked(this.state, biome, stars) || biome === this.state.biome) return false
    this.state.biome = biome
    this.state.clears = 0
    this.state.revealed = null
    for (const c of this.clues) c.active = false
    this.restartWave(true)
    return true
  }

  /** Bengala de Rastreo: el próximo dinosaurio es una especie rara (variante de color rara). */
  flare(): void {
    this.flareQueued = true
  }

  /** Elige el cebo de esta expedición (uno por expedición: no se cambia hasta completarla). */
  setBait(b: BaitId): boolean {
    if (this.state.bait !== null) return false
    this.state.bait = b
    return true
  }

  /** Clic en una pista del suelo: llena el radar; al 100 % revela la silueta del próximo raro. */
  clickClue(c: ClueSpot): readonly ExpeditionOutcome[] {
    this.out.length = 0
    if (!c.active) return this.out
    c.active = false
    this.state.cluesFound++
    return this.addRadar(CLUES.radarPerClue)
  }

  /** Suma al radar de rareza (pistas del suelo y matorrales del terreno). */
  addRadar(amount: number): readonly ExpeditionOutcome[] {
    this.out.length = 0
    const s = this.state
    s.radar = Math.min(100, s.radar + amount)
    const full = s.radar >= 100
    if (full) {
      s.radar = 0
      s.revealed = this.rareSpecies()
      this.flareQueued = true
    }
    this.out.push({ type: 'radar', full, species: full ? s.revealed : null })
    return this.out
  }

  /**
   * Clic opcional sobre el enemigo o el líder: bloquea el ataque cargado del Jefe si está en el
   * aviso; si no, impulso de velocidad de ataque durante 3 s (con enfriamiento).
   */
  impulse(): 'parry' | 'counter' | 'boost' | 'perfect' | null {
    const e = this.event
    // (L3·6) El golpe cargado en curso tiene prioridad: bloquearlo.
    if (this.hasEvent && e.active && (e.boss || e.affix === 'heavy') && e.charge >= 0) {
      e.charge = -1
      e.ramFollow = -1
      e.chargeCd = this.chargeEvery(e)
      this.squad.perf.add('block', this.leader, e.atk * (e.boss ? COMBAT.bossChargeMult : TACTICS.heavyMult))
      // (L3·6) Contragolpe: interceptar el golpe del Jefe da Adrenalina al escuadrón.
      if (e.boss) this.squad.adrenaline = TACTICS.adrenalineSeconds
      return e.boss ? 'counter' : 'parry'
    }
    // (L2·21) Calma Perfecta: clic durante la ventana curiosa.
    if (this.hasEvent && e.active && e.subdue < 0 && e.curious > 0 && !e.perfect) {
      e.curious = 0
      e.perfect = true
      // (L3·1) La ventana del Jefe Desatado vale más.
      e.hp = Math.max(1, e.hp - e.maxHp * PERFECT_CALM.calm * (e.unleashed ? TACTICS.unleashCalm : 1))
      e.atk *= 1 - PERFECT_CALM.stress
      e.pose = 'idle'
      return 'perfect'
    }
    const sq = this.squad
    if (sq.boostCd > 0 || sq.regroup > 0) return null
    sq.boost = COMBAT.boostSeconds
    sq.boostCd = COMBAT.boostCooldown
    if (this.hasEvent && e.active) this.attack('tracker', COMBAT.boostDamage)
    return 'boost'
  }

  /** Antiguo Protocolo de Calma: ahora cura al escuadrón (lo usa la habilidad del Veterinario). */
  calmEncounter(): void {
    this.squad.heal(COMBAT.ultHeal * 0.5)
  }

  setAutoAdvance(v: boolean): void {
    this.state.autoAdvance = v
  }

  setAutoUltimate(v: boolean): void {
    this.state.autoUltimate = v
    this.squad.autoUltimate = v
  }

  /** (L3·3) Cambia la formación (sin interrumpir el combate). */
  setFormation(f: Formation): void {
    this.state.formation = f
  }

  /** Cadencia del golpe cargado: Jefe (más rápido en embestida doble) o Carga Pesada. */
  private chargeEvery(e: TrailEvent): number {
    return e.boss ? COMBAT.bossChargeEvery * (e.ram ? TACTICS.ramChargeEvery : 1) : TACTICS.heavyEvery
  }

  /** Avanza `dt` s. Devuelve los resultados de este paso (lista reutilizada: no guardarla). */
  update(dt: number, p: TeamPowers): readonly ExpeditionOutcome[] {
    this.out.length = 0
    const sq = this.squad
    sq.tickBuffs(dt)
    this.tickDestination(dt)
    if (sq.regroup > 0) {
      // Reagrupamiento tras caer: quietos, luego HP al 100 % y se repite la oleada.
      this.walking = false
      sq.regroup -= dt
      if (sq.regroup <= 0) {
        sq.regroup = 0
        sq.hp = sq.stats.maxHp
      }
      return this.out
    }
    if (!this.hasEvent) {
      if (this.state.eventsDone === 0) this.fillQueue()
      this.prepare(this.event)
      this.hasEvent = true
    }
    const e = this.event
    const stopX = this.stopXOf(e)
    if (!e.active) {
      // Transición: el escuadrón avanza y el dinosaurio camina hacia él (duración constante).
      this.walking = true
      const speed = (this.approach / this.approachTime) * (1 + this.speedBonus)
      const step = Math.min(speed * dt, Math.max(0, e.x - stopX))
      e.x -= step
      // El fondo avanza como antes; el resto del acercamiento lo camina el dinosaurio.
      const scroll = step * Math.min(1, WAVE_VIEW.scrollPerTransition / this.approach)
      this.distance += scroll
      this.scrollClues(scroll)
      if (e.x <= stopX + 0.01) {
        e.active = true
        this.walking = false
      }
    } else {
      this.walking = false
      this.fight(e, dt, p)
    }
    this.animatePose(e, dt)
    return this.out
  }

  /** Reinicia la oleada actual (o todo el nivel). */
  private restartWave(fromStart: boolean): void {
    if (fromStart) this.state.stage = 1
    this.state.eventsDone = 0
    this.splashNext = 0
    this.hasEvent = false
    this.walking = true
  }

  /** (L3·25) Empieza la expedición de cero en la isla actual (al activar la semanal). */
  restart(stage = 1): void {
    this.restartWave(true)
    this.state.stage = Math.min(COMBAT.waves, Math.max(1, stage))
  }

  /** Las pistas se desplazan con el mundo y aparecen cada cierta distancia. */
  private scrollClues(step: number): void {
    for (const c of this.clues) {
      if (!c.active) continue
      c.x -= step
      if (c.x < -20) c.active = false
    }
    this.nextClue -= step
    if (this.nextClue > 0) return
    this.nextClue = randRange(this.rng, CLUES.gapMin * 0.4, CLUES.gapMax * 0.4)
    for (const c of this.clues) {
      if (c.active) continue
      c.active = true
      c.kind = CLUE_KINDS[randInt(this.rng, 0, CLUE_KINDS.length - 1)] ?? 'mud'
      c.x = this.width + randRange(this.rng, 10, 60)
      return
    }
  }

  /** Especies de la oleada (sin asignar: reescribe el array fijo). */
  private fillQueue(): void {
    if (this.isBossWave) {
      this.queue[0] = apexOf(this.state.biome, this.level)
      this.queueLen = 1
      return
    }
    this.queueLen = Math.min(MAX_QUEUE, enemiesInWave(this.level))
    // (L3·5) Señuelo Acústico: +15 % de aparición de Élites.
    const lure = this.supplies !== null && this.supplies.lure > 0 ? 1 + FIELD_SUPPLIES.lure.effect : 1
    const chance = Math.min(0.9, (COMBAT.eliteChance[this.state.stage - 1] ?? 0) * lure * this.mods.eliteMult)
    for (let i = 0; i < this.queueLen; i++) {
      this.queue[i] = this.rollSpecies()
      const elite = this.rng() < chance
      let affix: EnemyAffix = elite ? (ELITE_AFFIXES[randInt(this.rng, 0, ELITE_AFFIXES.length - 1)] ?? 'armored') : 'none'
      if (elite && this.state.biome === 'coral_lagoon' && this.rng() < 0.4) affix = 'current'
      this.queueElite[i] = elite
      this.queueAffix[i] = affix
    }
  }

  /** Puesto fijo k (k ≥ 1) de la cola de espera. */
  private slotX(k: number): number {
    return this.teamFrontX + WAVE_VIEW.fightOffset + WAVE_VIEW.firstGap * this.gapScale + (k - 1) * this.waitGap
  }

  /**
   * (L3·ajuste) Posición del k-ésimo dinosaurio en espera. Quietos en su puesto durante el combate; en una
   * transición cada uno avanza al puesto siguiente a la vez que el nuevo rival llega al frente, y al entrar
   * una oleada caminan todos juntos desde el borde derecho.
   */
  waitingX(k: number): number {
    const e = this.event
    const slot = this.slotX(k)
    if (e.active) return slot
    const rem = Math.max(0, e.x - this.stopXOf(e))
    if (this.entering) return slot + rem
    return slot + this.waitGap * Math.min(1, rem / this.approach)
  }

  /** Cuántos dinosaurios de la oleada esperan detrás del actual (se dibujan a la derecha). */
  get waitingCount(): number {
    if (!this.hasEvent || this.event.boss) return 0
    return Math.max(0, Math.min(WAVE_VIEW.maxWaiting, this.queueLen - 1 - this.state.eventsDone))
  }

  private prepare(e: TrailEvent): void {
    const s = this.state
    const flared = this.flareQueued && !this.isBossWave
    this.flareQueued = false
    if (flared) {
      this.queue[s.eventsDone] = s.revealed ?? this.rarestSpecies()
      s.revealed = null
    }
    const id = this.queue[s.eventsDone] ?? this.rollSpecies()
    const level = this.level
    e.kind = 'encounter'
    e.species = id
    e.flared = flared
    e.amber = false
    e.rareVariant = flared || (s.bait === 'pheromone' && this.rng() < BAIT.bonus) || this.rng() < this.weatherRare
    e.boss = this.isBossWave
    // Élite y afijo ya decididos al formarse la oleada (se veían en la cola).
    e.elite = !e.boss && (this.queueElite[s.eventsDone] ?? false)
    e.affix = e.elite ? (this.queueAffix[s.eventsDone] ?? 'armored') : 'none'
    e.unleashed = false
    e.ram = false
    e.ramFollow = -1
    e.haste = this.packNext
    this.packNext = false
    e.sporeT = TACTICS.sporesEvery * 0.5
    e.ancestral = this.isAncestral
    e.darted = e.boss && this.supplies !== null && useSupply(this.supplies, 'darts')
    this.squad.camouflaged = e.affix === 'chameleon'
    this.squad.slowed = false
    const anc = e.ancestral ? ANCESTRAL : null
    const hpMult = (e.boss ? COMBAT.bossHp : e.elite ? COMBAT.eliteHp : 1) * this.mods.enemyHpMult * (anc ? anc.hp : 1)
    const atkMult = (e.boss ? COMBAT.bossAtk : e.elite ? COMBAT.eliteAtk : 1) * this.mods.enemyAtkMult * (anc ? anc.atk : 1)
    e.maxHp = Math.round(enemyHp(id, s.biome, level) * hpMult)
    e.hp = Math.max(1, e.maxHp - Math.round(this.splashNext))
    this.splashNext = 0
    e.atk = enemyAtk(id, s.biome, level) * atkMult * (e.affix === 'frenzy' ? 1 + COMBAT.frenzyAtk : 1) * (1 + this.weatherEnemyAtk) * TEMPERAMENT[TEMPERAMENT_OF[id]].atk
    e.curious = 0
    e.curiousCd = randRange(this.rng, PERFECT_CALM.firstMin, PERFECT_CALM.firstMax)
    e.perfect = false
    e.maxShield = e.affix === 'current' ? Math.round(e.maxHp * COMBAT.currentShield) : e.boss && level >= COMBAT.bossShieldFrom ? Math.round(e.maxHp * COMBAT.bossShield) : 0
    e.shield = e.maxShield
    e.stun = 0
    e.sedate = 0
    e.charge = -1
    e.chargeCd = this.chargeEvery(e)
    e.shieldCd = COMBAT.bossShieldEvery
    e.attackT = COMBAT.enemyAttackEvery
    e.hitFlash = 0
    e.subdue = -1
    e.progress = 0
    e.calm = 0
    e.stress = 0
    e.photoTimer = 0
    e.pose = 'idle'
    e.poseTimer = randRange(this.rng, 1, 3)
    e.active = false
    this.squad.doubleDna = false
    // (L3·ajuste) La oleada entra desde el borde derecho; los siguientes salen de su puesto de espera.
    const prevX = e.x
    const stopX = this.stopXOf(e)
    this.entering = s.eventsDone === 0
    e.x = this.entering ? Math.max(this.width + 30, stopX + QUEUE_GAP) : Math.max(prevX, this.slotX(1), stopX + QUEUE_GAP)
    this.approach = Math.max(1, e.x - stopX)
    this.approachTime = this.entering ? WAVE_VIEW.entrySeconds : COMBAT.transition
  }

  private stopXOf(e: TrailEvent): number {
    return this.teamFrontX + STOP_GAP[SPECIES[e.species].size] * (e.boss ? 1.2 : e.elite ? 1.1 : 1)
  }

  /** (L3·27) Los enemigos de la Sima (o con el modificador semanal) son Ancestrales. */
  get isAncestral(): boolean {
    return this.state.biome === RIFT || this.mods.ancestral
  }

  /** Peso de aparición con el cebo aplicado (+30 % a las dietas que atrae). */
  private weightOf(id: SpeciesId): number {
    const d = SPECIES[id]
    // (L3·25) Modificador semanal de dieta única: el resto no aparece (salvo que no quede ninguna).
    if (this.mods.diet !== null && d.diet !== this.mods.diet && this.dietOk) return 0
    // (L3·29) Especie migratoria del día: ×3 en la isla a la que llegó.
    const mig = this.mods.migrant === id && this.mods.migrantBiome === this.state.biome ? ANCESTRAL.migrantWeight : 1
    return this.baitWeight(id, d) * mig
  }

  /** (L3·29) ¿Puede aparecer aquí? Las del bioma y la especie migratoria del día en su isla de llegada. */
  private here(s: SpeciesDef): boolean {
    return appearsIn(s, this.state.biome) || (this.mods.migrant === s.id && this.mods.migrantBiome === this.state.biome)
  }

  /** ¿Hay alguna especie de la dieta del modificador en este bioma? (si no, se ignora). */
  private get dietAvailable(): boolean {
    const diet = this.mods.diet
    if (diet === null) return false
    for (const s of ALL_SPECIES) if (s.diet === diet && this.here(s)) return true
    return false
  }

  private baitWeight(id: SpeciesId, d: (typeof SPECIES)[SpeciesId]): number {
    const bait = this.state.bait
    if (bait === 'resin') return this.undiscovered !== null && this.undiscovered(id) ? d.weight * (1 + BAIT.bonus) : d.weight
    return bait !== null && BAIT_DIETS[bait].includes(d.diet) ? d.weight * (1 + BAIT.bonus) : d.weight
  }

  /** Calculado una vez por tirada (no por especie). */
  private dietOk = false

  private rollSpecies(): SpeciesId {
    this.dietOk = this.dietAvailable
    let total = 0
    let first: SpeciesId = 'triceratops'
    for (const s of ALL_SPECIES) {
      if (!this.here(s)) continue
      if (total === 0) first = s.id
      total += this.weightOf(s.id)
    }
    let r = this.rng() * total
    for (const s of ALL_SPECIES) {
      if (!this.here(s)) continue
      r -= this.weightOf(s.id)
      if (r <= 0) return s.id
    }
    return first
  }

  /** Una especie rara o legendaria del bioma al azar (lo que revela el radar). */
  private rareSpecies(): SpeciesId {
    let n = 0
    for (const s of ALL_SPECIES) if (this.here(s) && RARITIES.indexOf(s.rarity) >= 2) n++
    let k = randInt(this.rng, 0, Math.max(0, n - 1))
    for (const s of ALL_SPECIES) {
      if (!this.here(s) || RARITIES.indexOf(s.rarity) < 2) continue
      if (k-- === 0) return s.id
    }
    return this.rarestSpecies()
  }

  private rarestSpecies(): SpeciesId {
    let best: SpeciesId = this.rollSpecies()
    let w = Infinity
    for (const s of ALL_SPECIES) if (this.here(s) && s.weight < w) { w = s.weight; best = s.id }
    return best
  }

  // ---------------------------------------------------------------- combate

  /** Un ataque de un especialista contra el enemigo actual (sin asignar). */
  private attack(id: SpecialistId, mult = 1): void {
    const e = this.event
    if (e.subdue >= 0) return
    const sq = this.squad
    const st = sq.stats
    const lagoon = this.state.biome === 'coral_lagoon'
    const crit = this.rng() < sq.critNow
    let dmg = st.atk[id] * COMBAT.role[id][0] * mult * (1 + (this.mastery[e.species] ?? 0))
    // (L2·20) El especialista que mejor lee el temperamento de la especie rinde más.
    if (TEMPERAMENT[TEMPERAMENT_OF[e.species]].best === id) dmg *= 1 + TEMPERAMENT.bestBonus
    if (SPECIES[e.species].diet === 'flyer') dmg *= 1 + st.airDmg
    if (e.darted) dmg *= 1 + FIELD_SUPPLIES.darts.effect
    if (crit) dmg *= st.critMult
    // Defensa del enemigo: Piel Acorazada; el sedante del Veterinario la reduce.
    const def = (e.affix === 'armored' ? COMBAT.armoredDef : 0) * (e.sedate > 0 ? 1 - COMBAT.sedate : 1)
    dmg *= 1 - def
    if (e.shield > 0) {
      // La penetración de escudo (nadadores del Parque) atraviesa parte del daño.
      const through = dmg * st.shieldPen
      const absorbed = Math.min(e.shield, dmg - through)
      e.shield -= absorbed
      dmg -= absorbed
    }
    e.hp -= dmg
    e.hitFlash = 0.07
    sq.perf.add('dmg', id, dmg)
    this.lastHit = id
    // (L3·4) El Veterinario o el Guardabosques disipan la Nube de Esporas.
    if (sq.slowed && (id === 'vet' || id === 'ranger')) sq.slowed = false
    sq.addEnergy(COMBAT.energyPerHit)
    const x = Math.round(e.x)
    if (id === 'tracker' && crit) e.stun = Math.max(e.stun, COMBAT.stunOnCrit)
    if (id === 'vet') e.sedate = COMBAT.sedateSeconds
    if (id === 'paleontologist' && this.state.eventsDone + 1 < this.queueLen) this.splashNext += dmg * COMBAT.splash
    const kind: ShotKind = id === 'tracker' ? (lagoon ? 'harpoon_bubble' : crit ? 'shock_arc' : 'dart') : id === 'vet' ? 'dart' : id === 'photographer' ? 'camera_flash' : 'sonic_wave'
    sq.fire(kind, SPECIALIST_IDS.indexOf(id), x, 0, crit)
    this.out.push({ type: 'hit', amount: Math.max(1, Math.round(dmg)), crit, x, onSquad: false })
  }

  private fight(e: TrailEvent, dt: number, p: TeamPowers): void {
    const sq = this.squad
    const st = sq.stats
    const x = Math.round(e.x)
    if (e.hitFlash > 0) e.hitFlash -= dt
    // Sometimiento: estrellas y destello ámbar; al terminar, siguiente dinosaurio.
    if (e.subdue >= 0) {
      e.subdue -= dt
      if (e.subdue < 0) this.finishEvent()
      return
    }
    if (e.stun > 0) e.stun -= dt
    if (e.sedate > 0) e.sedate -= dt
    // (L2·21) Ventana curiosa en raros/legendarios y especies curiosas (no en el tick oculto de 1 Hz).
    if (e.curious > 0) e.curious -= dt
    else if (this.windows && !e.perfect && curiousEligible(e.species)) {
      e.curiousCd -= dt
      if (e.curiousCd <= 0) {
        e.curious = PERFECT_CALM.window
        e.curiousCd = randRange(this.rng, PERFECT_CALM.everyMin, PERFECT_CALM.everyMax)
      }
    }
    if (e.affix === 'regen') e.hp = Math.min(e.maxHp, e.hp + e.maxHp * COMBAT.regenPerSecond * dt)
    if (e.affix === 'spores') {
      e.sporeT -= dt
      if (e.sporeT <= 0) {
        e.sporeT = TACTICS.sporesEvery
        sq.slowed = true
      }
    }
    // (L3·1) Jefe Apex Desatado al 50 %.
    if (e.boss && !e.unleashed && e.hp > 0 && e.hp <= e.maxHp * TACTICS.unleashAt) this.unleash(e)
    // Escudo periódico del Jefe en niveles avanzados.
    if (e.boss && e.maxShield > 0 && e.shield <= 0) {
      e.shieldCd -= dt
      if (e.shieldCd <= 0) {
        e.shield = e.maxShield
        e.shieldCd = COMBAT.bossShieldEvery
      }
    }
    // Ataques del escuadrón (los 4 a la vez, cada uno a su ritmo).
    const aps = st.aps * sq.apsMult
    for (const id of SPECIALIST_IDS) {
      sq.timers[id] -= dt * aps
      if (sq.timers[id] > 0) continue
      sq.timers[id] += 1 / COMBAT.role[id][1]
      this.attack(id)
      if (e.hp <= 0) break
    }
    // Veterinario: cura periódica. Fotógrafo: flash de punto débil y fotos para el Álbum.
    sq.healTimer -= dt
    if (sq.healTimer <= 0) {
      sq.healTimer = COMBAT.vetHealEvery
      const healed = sq.heal(COMBAT.vetHeal + st.regen * 0.25)
      if (sq.slowed) sq.slowed = false
      if (healed > 0.5) this.out.push({ type: 'heal', amount: Math.round(healed) })
    }
    sq.flashTimer -= dt
    if (sq.flashTimer <= 0) {
      sq.flashTimer = COMBAT.weakSpotEvery
      sq.weakSpot = COMBAT.weakSpotSeconds
      // (L3·4) El flash del Fotógrafo revela la Piel Camaleónica.
      sq.camouflaged = false
      const poseMult = e.pose === 'roar' ? 1.6 : e.pose === 'eat' ? 1.3 : 1
      const value = Math.round(EXPEDITION.photoFundsBase * p.photographer * poseMult * p.photoMult * (1 + (this.level - 1) * 0.15) * rarityMult(e.species))
      this.out.push({ type: 'photo', species: e.species, value, pose: e.pose, x, rare: e.rareVariant })
    }
    // Definitiva automática del líder.
    if (sq.autoUltimate && sq.energy >= COMBAT.energyMax && e.hp > 0) this.ultimate()
    if (e.hp <= 0) return this.subdue(e)
    // Ataques del enemigo (el aturdimiento los detiene).
    if (e.stun <= 0) this.enemyTurn(e, dt)
    if (sq.hp <= 0) this.squadDown(e)
  }

  private enemyTurn(e: TrailEvent, dt: number): void {
    const sq = this.squad
    const x = Math.round(e.x)
    const atk = e.atk * (e.sedate > 0 ? 1 - COMBAT.sedate : 1)
    // (L3·1) Segundo golpe de la embestida doble.
    if (e.ramFollow >= 0) {
      e.ramFollow -= dt
      if (e.ramFollow < 0) {
        const d = sq.takeHit(atk * COMBAT.bossChargeMult * TACTICS.ramSecond, true)
        this.out.push({ type: 'hit', amount: Math.round(d), crit: true, x: this.teamFrontX, onSquad: true })
      }
    }
    const heavy = e.affix === 'heavy'
    if (e.boss || heavy) {
      if (e.charge >= 0) {
        e.charge -= dt
        if (e.charge < 0) {
          // Golpe cargado: lo absorben DEF, escudo y curación (o se bloquea con un clic a tiempo).
          const d = sq.takeHit(atk * (heavy ? TACTICS.heavyMult : COMBAT.bossChargeMult), e.boss)
          e.chargeCd = this.chargeEvery(e)
          if (e.ram) e.ramFollow = 0.35
          e.pose = 'roar'
          e.poseTimer = 1
          this.out.push({ type: 'hit', amount: Math.round(d), crit: true, x: this.teamFrontX, onSquad: true })
        }
        return
      }
      e.chargeCd -= dt
      if (e.chargeCd <= 0) {
        e.charge = heavy ? TACTICS.heavyTime : COMBAT.bossChargeTime
        this.out.push({ type: 'charge', x })
        return
      }
      // (L3·4) Carga Pesada: solo golpea con el ataque telegrafiado.
      if (heavy) return
    }
    e.attackT -= dt
    if (e.attackT > 0) return
    e.attackT += COMBAT.enemyAttackEvery * (e.haste ? 1 - TACTICS.packCallAps : 1)
    const d = sq.takeHit(atk, e.boss)
    if (e.pose !== 'roar') {
      e.pose = 'roar'
      e.poseTimer = 0.6
    }
    this.out.push({ type: 'hit', amount: Math.round(d), crit: false, x: this.teamFrontX, onSquad: true })
  }

  /** Definitiva del líder (la energía debe estar llena). */
  ultimate(): boolean {
    const sq = this.squad
    const e = this.event
    if (sq.energy < COMBAT.energyMax || !this.hasEvent || !e.active || e.subdue >= 0 || sq.regroup > 0) return false
    sq.energy = 0
    sq.ultCount++
    const x = Math.round(e.x)
    // (L3·2) Maniobra Coordinada: con sinergia plena en cada Definitiva, o cada 3 Definitivas.
    const partner = this.comboPartner
    if (partner !== null && partner !== this.leader && (this.comboAlways || sq.ultCount % TACTICS.comboEvery === 0)) {
      const power = 1 + TACTICS.comboPower
      this.castUlt(this.leader, power)
      if (e.hp > 0) this.castUlt(partner, power)
      this.out.push({ type: 'combo', combo: comboOf(this.leader, partner), a: this.leader, b: partner, x })
    } else this.castUlt(this.leader, 1)
    this.out.push({ type: 'ultimate', id: this.leader, x })
    return true
  }

  /** Efecto de la Definitiva de un especialista con potencia `power` (1 = normal). */
  private castUlt(id: SpecialistId, power: number): void {
    const sq = this.squad
    const e = this.event
    const atk = sq.stats.atk[id]
    switch (id) {
      case 'tracker':
        // Red de Choque Masiva: daño masivo + aturdimiento.
        e.stun = COMBAT.ultNetStun * power
        this.attack('tracker', (COMBAT.ultNetDamage / COMBAT.role.tracker[0]) * power)
        break
      case 'vet':
        // Protocolo de Emergencia: cura 35 % + escudo temporal.
        sq.heal(COMBAT.ultHeal * power)
        sq.shield = sq.stats.maxHp * COMBAT.ultShield * power
        sq.shieldTime = COMBAT.ultShieldSeconds
        sq.slowed = false
        break
      case 'photographer':
        // Flash Estroboscópico: 5 s de críticos garantizados y fondos ×1,5.
        sq.strobe = COMBAT.ultStrobeSeconds * power
        sq.camouflaged = false
        break
      case 'paleontologist':
        // Pulso Sísmico de Escaneo: gran daño en área, escudo roto y ADN doble.
        e.shield = 0
        sq.doubleDna = true
        this.attack('paleontologist', (COMBAT.ultQuakeDamage / COMBAT.role.paleontologist[0]) * power)
        this.splashNext += atk * COMBAT.ultQuakeDamage * COMBAT.splash * power
        break
      case 'ranger':
        // (F5·38) Perímetro Seguro: el grupo recibe la mitad de daño y el objetivo queda aturdido.
        sq.perimeter = COMBAT.perimeterSeconds * power
        e.stun = COMBAT.ultNetStun * 0.5 * power
        sq.slowed = false
        this.attack('ranger', power)
        break
    }
  }

  /** (L3·1) Segunda fase del Jefe Apex: rugido, más ataque, embestida doble o escudo y ventana de calma. */
  private unleash(e: TrailEvent): void {
    e.unleashed = true
    e.atk *= TACTICS.unleashAtk
    e.ram = this.rng() < 0.5
    if (e.ram) e.chargeCd = Math.min(e.chargeCd, 1.5)
    else {
      const sh = Math.round(e.maxHp * TACTICS.emergencyShield)
      e.maxShield = Math.max(e.maxShield, sh)
      e.shield = Math.max(e.shield, sh)
    }
    e.curious = TACTICS.unleashWindow
    e.perfect = false
    e.pose = 'roar'
    e.poseTimer = 1.4
    this.out.push({ type: 'unleashed', ram: e.ram, x: Math.round(e.x) })
  }

  private subdue(e: TrailEvent): void {
    const s = this.state
    const sq = this.squad
    e.hp = 0
    e.charge = -1
    e.subdue = 0.4
    s.rescues++
    const level = this.level
    const r = rarityMult(e.species)
    const mult = e.boss ? 6 : e.elite ? COMBAT.eliteFunds : 1
    const bm = DIFFICULTY_CURVE.biome[s.biome] ?? 1
    // (L3·25/27) Botín del modificador semanal y de las variantes Ancestrales.
    const loot = this.mods.lootMult * (e.ancestral ? ANCESTRAL.funds : 1)
    const funds = Math.round(COMBAT.fundsBase * (1 + 0.35 * (level - 1)) * bm * r * mult * (1 + COMBAT.photoFunds) * (sq.strobe > 0 ? COMBAT.ultStrobeFunds : 1) * loot)
    const dna = Math.max(1, Math.round(COMBAT.dnaBase * r * (e.boss ? 4 : e.elite ? COMBAT.eliteDna : 1) * (1 + COMBAT.paleoDna) * (sq.doubleDna ? 2 : 1) * (e.ancestral ? ANCESTRAL.dna : 1) * this.mods.lootMult))
    const xp = Math.round(COMBAT.xpBase * (1 + 0.3 * (level - 1)) * (e.boss ? 5 : e.elite ? 2 : 1))
    const x = Math.round(e.x)
    if (e.affix === 'pack_call') this.packNext = true
    this.out.push({ type: 'defeated', species: e.species, elite: e.elite, boss: e.boss, rare: e.rareVariant, ancestral: e.ancestral, funds, dna, xp, x, by: this.lastHit })
    if (e.boss && this.rng() < 0.25) this.out.push({ type: 'egg', species: e.species, x })
  }

  private squadDown(e: TrailEvent): void {
    const s = this.state
    const sq = this.squad
    sq.regroup = COMBAT.regroupSeconds
    sq.energy = Math.min(sq.energy, COMBAT.energyMax * 0.5)
    sq.slowed = false
    sq.adrenaline = 0
    s.escapes++
    // (L3·7) Al caer se pierde el Ímpetu.
    if (s.momentum > 0) {
      s.momentum = 0
      this.out.push({ type: 'momentum', n: 0 })
    }
    let levelDown = false
    if (e.boss) {
      s.bossFails++
      if (s.bossFails >= COMBAT.bossFailsToLevelDown && s.level[s.biome] > 1) {
        s.level[s.biome]--
        s.clears = 0
        s.bossFails = 0
        levelDown = true
      }
    }
    this.out.push({ type: 'squadDown', levelDown })
    this.restartWave(levelDown)
  }

  private finishEvent(): void {
    this.hasEvent = false
    this.walking = true
    const s = this.state
    s.eventsDone++
    if (s.eventsDone < this.queueLen) return
    s.eventsDone = 0
    // Oleada superada: recuperación parcial (más con saurópodos en el Parque).
    this.squad.heal(COMBAT.waveHeal + this.squad.stats.regen)
    // (L3·7) Ímpetu: +1 carga por oleada superada sin reagruparse.
    if (s.momentum < TACTICS.momentumMax) {
      s.momentum++
      this.out.push({ type: 'momentum', n: s.momentum })
    }
    if (s.stage < COMBAT.waves) {
      s.stage++
      this.out.push({ type: 'stage', stage: s.stage })
      return
    }
    // Jefe Apex vencido: nivel superado.
    const level = s.level[s.biome]
    s.completed[s.biome]++
    s.clears++
    if (s.autoAdvance && s.clears >= COMBAT.clearsToAdvance) {
      s.level[s.biome] = level + 1
      s.clears = 0
    }
    s.stage = 1
    s.bossFails = 0
    s.bait = null
    // (L3·ajuste) Exploración del destino: botín según el tipo y el nivel; después se elige el siguiente.
    const kind = s.destination
    const loot = DESTINATION.loot[kind]
    const lv = 1 + DESTINATION.levelScale * (level - 1)
    this.out.push({
      type: 'destination',
      kind,
      rations: Math.round(loot.rations * lv),
      wood: Math.round(loot.wood * lv),
      stone: Math.round(loot.stone * lv),
      funds: Math.round(EXPEDITION.completeFunds * level * loot.funds),
      supply: kind === 'outpost',
      egg: kind === 'nest' && this.rng() < DESTINATION.nestEggChance ? this.rollSpecies() : null,
    })
    this.destPrevKind = kind
    this.destPrevX = this.destX
    this.destOutT = DESTINATION.fadeSeconds
    this.destFadeIn = 0
    s.destination = this.rollDestination()
    this.destX = this.destTarget()
    this.out.push({
      type: 'complete',
      biome: s.biome,
      level,
      funds: Math.round(EXPEDITION.completeFunds * level),
      xp: Math.round(EXPEDITION.completeXp * (1 + (level - 1) * 0.3)),
    })
  }

  private animatePose(e: TrailEvent, dt: number): void {
    e.poseTimer -= dt
    if (e.poseTimer > 0) return
    const r = this.rng()
    e.pose = e.active ? (r < 0.55 ? 'idle' : r < 0.8 ? 'roar' : 'eat') : 'walk'
    e.poseTimer = e.pose === 'roar' ? 1.2 : randRange(this.rng, 1.2, 3)
  }
}

function rarityMult(id: SpeciesId): number {
  const r = SPECIES[id].rarity
  return r === 'legendary' ? 3 : r === 'rare' ? 2 : r === 'uncommon' ? 1.4 : 1
}

export function parseExpedition(v: unknown): ExpeditionState {
  const base = newExpeditionState()
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return base
  const o = v as Record<string, unknown>
  if (isPlayableBiome(o['biome'])) base.biome = o['biome']
  const lv = asRec(o['level'])
  const done = asRec(o['completed'])
  for (const b of PLAYABLE_BIOMES) {
    base.level[b] = posInt(lv[b], 1, 1, 9999)
    base.completed[b] = posInt(done[b], 0, 0, 1e9)
  }
  // v4: la oleada se guarda; el progreso dentro de la oleada se reinicia al cargar.
  base.stage = posInt(o['stage'], 1, 1, COMBAT.waves)
  base.eventsDone = 0
  base.autoAdvance = o['autoAdvance'] !== false
  base.autoUltimate = o['autoUltimate'] !== false
  base.bossFails = posInt(o['bossFails'], 0, 0, COMBAT.bossFailsToLevelDown)
  base.clears = posInt(o['clears'], 0, 0, COMBAT.clearsToAdvance)
  base.rescues = posInt(o['rescues'], 0, 0, 1e9)
  // (L3) Formación e Ímpetu (opcionales: las partidas anteriores empiezan en equilibrada y 0).
  base.formation = isFormation(o['formation']) ? o['formation'] : 'balanced'
  base.momentum = posInt(o['momentum'], 0, 0, TACTICS.momentumMax)
  base.destination = isDestinationKind(o['destination']) ? o['destination'] : 'cave'
  base.riftOpen = o['riftOpen'] === true
  // v2: cebo, radar y silueta revelada (las partidas v1 empiezan sin ellos).
  base.bait = isBaitId(o['bait']) ? o['bait'] : null
  base.radar = posInt(o['radar'], 0, 0, 99)
  base.revealed = isSpeciesId(o['revealed']) ? o['revealed'] : null
  base.escapes = posInt(o['escapes'], 0, 0, 1e9)
  base.cluesFound = posInt(o['cluesFound'], 0, 0, 1e9)
  if (!isBiomeUnlocked(base, base.biome, 5)) base.biome = 'fern_valley'
  return base
}

export function asRec(v: unknown): Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
}

export function posInt(v: unknown, fallback: number, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback
  return Math.floor(Math.min(max, Math.max(min, v)))
}
