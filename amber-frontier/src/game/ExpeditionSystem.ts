import { EXPEDITION } from './config'
import { ALL_SPECIES, SPECIES, type SpeciesId } from './speciesCatalog'
import { randInt, randRange, type Rng } from './types'
import { BIOMES, isPlayableBiome, PLAYABLE_BIOMES, type PlayableBiomeId } from './world/biomes'

/**
 * Expedición de campo. El equipo avanza por tramos y encuentra huellas, nidos, fósiles y dinosaurios.
 * No hay combate ni vida: los encuentros tienen una barra de Calma/Vínculo (sube con el cebo del
 * Explorador y las fotos) y una de Estrés (la baja el Veterinario). Al llenarse la calma, el
 * dinosaurio queda rescatado y se traslada al Parque; si el estrés llega a 100 se aleja sin daño
 * y deja una muestra de ADN. Funciona 100 % sola; los clics solo dan impulsos opcionales.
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
  active: boolean
}

export interface ExpeditionState {
  biome: PlayableBiomeId
  /** Nivel de expedición por bioma (sube al completar una entera). */
  level: Record<PlayableBiomeId, number>
  stage: number
  eventsDone: number
  completed: Record<PlayableBiomeId, number>
  rescues: number
}

/** Fuerza del equipo que la expedición necesita (la rellena GameWorld cada frame, sin asignar). */
export interface TeamPowers {
  tracker: number
  vet: number
  photographer: number
  paleontologist: number
  /** Multiplicador de hallazgos (Escáner Geológico). */
  findMult: number
  /** Multiplicador de fondos de fotos (Ráfaga Documental). */
  photoMult: number
}

export type ExpeditionOutcome =
  | { type: 'dna'; species: SpeciesId; amount: number; source: TrailEventKind; x: number }
  | { type: 'egg'; species: SpeciesId; x: number }
  | { type: 'funds'; amount: number; x: number }
  | { type: 'photo'; species: SpeciesId; value: number; pose: DinoPose; x: number }
  | { type: 'rescued'; species: SpeciesId; x: number }
  | { type: 'fled'; species: SpeciesId; x: number }
  | { type: 'stage'; stage: number }
  | { type: 'complete'; biome: PlayableBiomeId; level: number; funds: number; xp: number }

export function newExpeditionState(): ExpeditionState {
  return {
    biome: 'fern_valley',
    level: { fern_valley: 1, amber_canyon: 1, coral_lagoon: 1 },
    stage: 1,
    eventsDone: 0,
    completed: { fern_valley: 0, amber_canyon: 0, coral_lagoon: 0 },
    rescues: 0,
  }
}

export function totalCompleted(s: ExpeditionState): number {
  let n = 0
  for (const b of PLAYABLE_BIOMES) n += s.completed[b]
  return n
}

export function isBiomeUnlocked(s: ExpeditionState, biome: PlayableBiomeId): boolean {
  return totalCompleted(s) >= BIOMES[biome].unlockExpeditions
}

export class ExpeditionSystem {
  /** Evento en curso (o el próximo acercándose). Un solo objeto reciclado: sin asignaciones por frame. */
  readonly event: TrailEvent = {
    kind: 'track', x: 0, species: 'triceratops', progress: 0, calm: 0, stress: 0, calmNeeded: 100,
    photoTimer: 0, pose: 'idle', poseTimer: 0, flared: false, amber: false, active: false,
  }
  hasEvent = false
  /** El equipo camina (el mundo hace scroll) o está parado trabajando en un evento. */
  walking = true
  /** Distancia recorrida (px) para el parallax. */
  distance = 0
  /** Coordenada x del frente del equipo (la fija la vista con resize). */
  teamFrontX = 200
  width = 1280
  private gap = 160
  private flareQueued = false
  private readonly out: ExpeditionOutcome[] = []

  constructor(public state: ExpeditionState, private readonly rng: Rng) {}

  get biome(): PlayableBiomeId {
    return this.state.biome
  }

  get level(): number {
    return this.state.level[this.state.biome]
  }

  resize(width: number): void {
    this.width = width
    this.teamFrontX = Math.round(Math.min(360, Math.max(170, width * 0.24)))
  }

  /** Cambia de bioma (reinicia la expedición en curso, sin perder nada guardado). */
  setBiome(biome: PlayableBiomeId): boolean {
    if (!isPlayableBiome(biome) || !isBiomeUnlocked(this.state, biome) || biome === this.state.biome) return false
    this.state.biome = biome
    this.state.stage = 1
    this.state.eventsDone = 0
    this.hasEvent = false
    this.walking = true
    return true
  }

  /** Bengala de Rastreo: el próximo evento (o el actual si aún no empezó) es una especie rara o un fósil de ámbar. */
  flare(): void {
    if (this.hasEvent && !this.event.active) this.prepare(this.event, true)
    else this.flareQueued = true
  }

  /** Impulso manual (clic en el líder o en el evento). */
  impulse(): boolean {
    if (!this.hasEvent || !this.event.active) return false
    const e = this.event
    if (e.kind === 'encounter') {
      e.calm = Math.min(e.calmNeeded, e.calm + EXPEDITION.impulseCalm)
      e.stress = Math.max(0, e.stress - EXPEDITION.impulseCalm * 0.5)
    } else {
      e.progress = Math.min(1, e.progress + EXPEDITION.impulseProgress)
    }
    return true
  }

  /** Protocolo de Calma en expedición: el estrés del encuentro vuelve a 0. */
  calmEncounter(): void {
    if (this.hasEvent && this.event.kind === 'encounter') this.event.stress = 0
  }

  /** Avanza `dt` s. Devuelve los resultados de este paso (lista reutilizada: no guardarla). */
  update(dt: number, p: TeamPowers): readonly ExpeditionOutcome[] {
    this.out.length = 0
    if (!this.hasEvent) {
      this.prepare(this.event, this.flareQueued)
      this.flareQueued = false
      this.event.x = this.width + this.gap
      this.hasEvent = true
    }
    const e = this.event
    const stopX = this.teamFrontX + (e.kind === 'encounter' ? 64 : 26)
    if (!e.active) {
      // Acercarse: el mundo hace scroll hasta que el evento llega frente al líder.
      this.walking = true
      const step = Math.min(EXPEDITION.walkSpeed * dt, Math.max(0, e.x - stopX))
      e.x -= step
      this.distance += step
      if (e.x <= stopX + 0.01) {
        e.active = true
        this.walking = false
      }
    } else {
      this.walking = false
      this.work(e, dt, p)
    }
    this.animatePose(e, dt)
    return this.out
  }

  private prepare(e: TrailEvent, flared: boolean): void {
    const biome = BIOMES[this.state.biome]
    const lastOfStage = this.state.eventsDone === EXPEDITION.eventsPerStage - 1
    let kind: TrailEventKind
    if (flared) kind = this.rng() < 0.5 ? 'encounter' : 'fossil'
    // El último evento de cada tramo siempre es un encuentro (el momento fuerte del tramo).
    else if (lastOfStage) kind = 'encounter'
    else kind = weighted(this.rng, biome.events)
    e.kind = kind
    e.flared = flared
    e.amber = flared && kind === 'fossil'
    e.species = flared && kind === 'encounter' ? this.rarestSpecies() : this.rollSpecies()
    e.progress = 0
    e.calm = 0
    e.stress = kind === 'encounter' ? randRange(this.rng, 5, 20) : 0
    const def = SPECIES[e.species]
    e.calmNeeded = Math.round(EXPEDITION.calmMax * def.calmResist * (1 + (this.level - 1) * EXPEDITION.levelResistance))
    e.photoTimer = EXPEDITION.photoEvery * 0.5
    e.pose = 'idle'
    e.poseTimer = randRange(this.rng, 1, 3)
    e.active = false
    this.gap = randRange(this.rng, EXPEDITION.eventGapMin, EXPEDITION.eventGapMax)
  }

  private rollSpecies(): SpeciesId {
    const pool = ALL_SPECIES.filter((s) => s.biome === this.state.biome)
    let total = 0
    for (const s of pool) total += s.weight
    let r = this.rng() * total
    for (const s of pool) {
      r -= s.weight
      if (r <= 0) return s.id
    }
    return pool[0]?.id ?? 'triceratops'
  }

  private rarestSpecies(): SpeciesId {
    let best: SpeciesId = this.rollSpecies()
    let w = Infinity
    for (const s of ALL_SPECIES) if (s.biome === this.state.biome && s.weight < w) { w = s.weight; best = s.id }
    return best
  }

  private work(e: TrailEvent, dt: number, p: TeamPowers): void {
    if (e.kind === 'encounter') return this.workEncounter(e, dt, p)
    const base = e.kind === 'track' ? EXPEDITION.trackSeconds : e.kind === 'nest' ? EXPEDITION.nestSeconds : EXPEDITION.fossilSeconds
    // Huellas: Explorador. Nidos: Explorador + Veterinario. Fósiles: Paleontólogo.
    const speed = e.kind === 'track' ? p.tracker : e.kind === 'nest' ? (p.tracker + p.vet) / 2 : p.paleontologist
    e.progress += (dt / base) * speed
    if (e.progress < 1) return
    const x = Math.round(e.x)
    if (e.kind === 'track') {
      if (this.rng() < 0.6) this.out.push({ type: 'dna', species: e.species, amount: Math.max(1, Math.round(p.findMult)), source: 'track', x })
    } else if (e.kind === 'nest') {
      this.out.push({ type: 'dna', species: e.species, amount: Math.round(randInt(this.rng, 2, 3) * p.findMult), source: 'nest', x })
      if (this.rng() < EXPEDITION.nestEggChance * p.findMult) this.out.push({ type: 'egg', species: e.species, x })
    } else {
      const dna = Math.round(randInt(this.rng, 2, 4) * p.findMult * Math.max(1, p.paleontologist * 0.8))
      this.out.push({ type: 'dna', species: e.species, amount: dna, source: 'fossil', x })
      this.out.push({ type: 'funds', amount: Math.round(10 * this.level * p.findMult), x })
      if (e.amber || this.rng() < EXPEDITION.fossilEggChance * p.findMult) this.out.push({ type: 'egg', species: e.species, x })
    }
    this.finishEvent()
  }

  private workEncounter(e: TrailEvent, dt: number, p: TeamPowers): void {
    const x = Math.round(e.x)
    // Estrés: sube solo y lo baja el Veterinario.
    e.stress += (EXPEDITION.stressPerSecond - EXPEDITION.vetStressRelief * p.vet * 0.6) * dt
    if (e.stress < 0) e.stress = 0
    // Calma: cebo del Explorador; con estrés alto sube más despacio.
    const slow = e.stress > EXPEDITION.stressSlowdownFrom ? 0.5 : 1
    e.calm += EXPEDITION.calmPerSecond * p.tracker * slow * dt
    // Fotos del Fotógrafo: fondos + álbum, y un poco de vínculo (el dinosaurio se acostumbra).
    e.photoTimer -= dt
    if (e.photoTimer <= 0) {
      e.photoTimer = EXPEDITION.photoEvery
      const poseMult = e.pose === 'roar' ? 1.6 : e.pose === 'eat' ? 1.3 : 1
      const value = Math.round(EXPEDITION.photoFundsBase * p.photographer * poseMult * p.photoMult * (1 + (this.level - 1) * 0.15) * rarityMult(e.species))
      this.out.push({ type: 'photo', species: e.species, value, pose: e.pose, x })
      e.calm += 2 * p.photographer
    }
    if (e.calm >= e.calmNeeded) {
      e.calm = e.calmNeeded
      this.state.rescues++
      this.out.push({ type: 'rescued', species: e.species, x })
      this.finishEvent()
    } else if (e.stress >= 100) {
      this.out.push({ type: 'fled', species: e.species, x })
      this.out.push({ type: 'dna', species: e.species, amount: 1, source: 'encounter', x })
      this.finishEvent()
    }
  }

  private finishEvent(): void {
    this.hasEvent = false
    this.walking = true
    const s = this.state
    s.eventsDone++
    if (s.eventsDone < EXPEDITION.eventsPerStage) return
    s.eventsDone = 0
    if (s.stage < EXPEDITION.stages) {
      s.stage++
      this.out.push({ type: 'stage', stage: s.stage })
      return
    }
    // Expedición completa: sube el nivel del bioma y empieza otra.
    const level = s.level[s.biome]
    s.completed[s.biome]++
    s.level[s.biome] = level + 1
    s.stage = 1
    this.out.push({
      type: 'complete',
      biome: s.biome,
      level,
      funds: Math.round(EXPEDITION.completeFunds * level),
      xp: Math.round(EXPEDITION.completeXp * (1 + (level - 1) * 0.3)),
    })
  }

  private animatePose(e: TrailEvent, dt: number): void {
    if (e.kind !== 'encounter') return
    e.poseTimer -= dt
    if (e.poseTimer > 0) return
    const r = this.rng()
    const stressed = e.stress > EXPEDITION.stressSlowdownFrom
    e.pose = stressed ? (r < 0.5 ? 'roar' : 'idle') : r < 0.4 ? 'eat' : r < 0.55 ? 'roar' : 'idle'
    e.poseTimer = e.pose === 'roar' ? 1.2 : randRange(this.rng, 1.5, 3.5)
  }
}

function rarityMult(id: SpeciesId): number {
  const r = SPECIES[id].rarity
  return r === 'legendary' ? 3 : r === 'rare' ? 2 : r === 'uncommon' ? 1.4 : 1
}

function weighted(rng: Rng, w: { readonly track: number; readonly nest: number; readonly fossil: number; readonly encounter: number }): TrailEventKind {
  const total = w.track + w.nest + w.fossil + w.encounter
  let r = rng() * total
  if ((r -= w.track) < 0) return 'track'
  if ((r -= w.nest) < 0) return 'nest'
  if ((r -= w.fossil) < 0) return 'fossil'
  return 'encounter'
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
  base.stage = posInt(o['stage'], 1, 1, EXPEDITION.stages)
  base.eventsDone = posInt(o['eventsDone'], 0, 0, EXPEDITION.eventsPerStage - 1)
  base.rescues = posInt(o['rescues'], 0, 0, 1e9)
  if (!isBiomeUnlocked(base, base.biome)) base.biome = 'fern_valley'
  return base
}

export function asRec(v: unknown): Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
}

export function posInt(v: unknown, fallback: number, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback
  return Math.floor(Math.min(max, Math.max(min, v)))
}
