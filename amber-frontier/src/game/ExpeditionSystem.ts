import { BAIT, CLUES, EXPEDITION, REPUTATION, TEMPERAMENT } from './config'
import { ALL_SPECIES, isSpeciesId, RARITIES, SPECIES, TEMPERAMENT_OF, type Diet, type SpeciesId } from './speciesCatalog'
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
  /** Variante de color rara (Feromona de Ámbar o Bengala): llega al parque como rara. */
  rareVariant: boolean
  active: boolean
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
export type BaitId = 'ferns' | 'meat' | 'fish' | 'pheromone'
export const BAIT_IDS: readonly BaitId[] = ['ferns', 'meat', 'fish', 'pheromone']
/** Dietas a las que atrae cada cebo (la Feromona atrae a la variante rara). */
const BAIT_DIETS: Readonly<Record<BaitId, readonly Diet[]>> = {
  ferns: ['herbivore'],
  meat: ['carnivore'],
  fish: ['swimmer', 'flyer'],
  pheromone: [],
}
export function isBaitId(v: unknown): v is BaitId {
  return typeof v === 'string' && (BAIT_IDS as readonly string[]).includes(v)
}

export interface ExpeditionState {
  biome: PlayableBiomeId
  /** Nivel de expedición por bioma (sube al completar una entera). */
  level: Record<PlayableBiomeId, number>
  stage: number
  eventsDone: number
  completed: Record<PlayableBiomeId, number>
  rescues: number
  /** Cebo de la expedición en curso (se gasta al completarla). */
  bait: BaitId | null
  /** Radar de especies raras 0–100 (lo llenan las pistas). */
  radar: number
  /** Especie revelada por el radar: el próximo encuentro (se ve su silueta). */
  revealed: SpeciesId | null
  /** Escapes sin daño (estrés 100). */
  escapes: number
  cluesFound: number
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
  /** Multiplicador de ADN de fósiles (Excavación Relámpago). */
  fossilMult: number
  /** Multiplicador de calma (Patentes Genéticas). */
  calmMult: number
}

export type ExpeditionOutcome =
  | { type: 'dna'; species: SpeciesId; amount: number; source: TrailEventKind; x: number }
  | { type: 'egg'; species: SpeciesId; x: number }
  | { type: 'funds'; amount: number; x: number }
  | { type: 'photo'; species: SpeciesId; value: number; pose: DinoPose; x: number }
  | { type: 'rescued'; species: SpeciesId; rare: boolean; x: number }
  | { type: 'fled'; species: SpeciesId; x: number; xp: number }
  | { type: 'radar'; full: boolean; species: SpeciesId | null }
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
    bait: null,
    radar: 0,
    revealed: null,
    escapes: 0,
    cluesFound: 0,
  }
}

export function totalCompleted(s: ExpeditionState): number {
  let n = 0
  for (const b of PLAYABLE_BIOMES) n += s.completed[b]
  return n
}

/** Desbloqueo por expediciones o, para la Laguna, por la reputación del santuario. */
export function isBiomeUnlocked(s: ExpeditionState, biome: PlayableBiomeId, stars = 0): boolean {
  if (totalCompleted(s) >= BIOMES[biome].unlockExpeditions) return true
  return biome === 'coral_lagoon' && stars >= REPUTATION.lagoonStars
}

export class ExpeditionSystem {
  /** Evento en curso (o el próximo acercándose). Un solo objeto reciclado: sin asignaciones por frame. */
  readonly event: TrailEvent = {
    kind: 'track', x: 0, species: 'triceratops', progress: 0, calm: 0, stress: 0, calmNeeded: 100,
    photoTimer: 0, pose: 'idle', poseTimer: 0, flared: false, amber: false, rareVariant: false, active: false,
  }
  /** Pistas del suelo (pool fijo, reciclado). */
  readonly clues: readonly ClueSpot[] = Array.from({ length: CLUES.max }, () => ({ active: false, kind: 'mud' as ClueKind, x: 0 }))
  private nextClue: number = CLUES.gapMin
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
  setBiome(biome: PlayableBiomeId, stars = 0): boolean {
    if (!isPlayableBiome(biome) || !isBiomeUnlocked(this.state, biome, stars) || biome === this.state.biome) return false
    this.state.biome = biome
    this.state.revealed = null
    for (const c of this.clues) c.active = false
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
    const s = this.state
    s.cluesFound++
    s.radar = Math.min(100, s.radar + CLUES.radarPerClue)
    const full = s.radar >= 100
    if (full) {
      s.radar = 0
      s.revealed = this.rareSpecies()
      this.flareQueued = true
    }
    this.out.push({ type: 'radar', full, species: full ? s.revealed : null })
    return this.out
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
      this.scrollClues(step)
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

  /** Las pistas se desplazan con el mundo y aparecen cada cierta distancia. */
  private scrollClues(step: number): void {
    for (const c of this.clues) {
      if (!c.active) continue
      c.x -= step
      if (c.x < -20) c.active = false
    }
    this.nextClue -= step
    if (this.nextClue > 0) return
    this.nextClue = randRange(this.rng, CLUES.gapMin, CLUES.gapMax)
    for (const c of this.clues) {
      if (c.active) continue
      c.active = true
      c.kind = CLUE_KINDS[randInt(this.rng, 0, CLUE_KINDS.length - 1)] ?? 'mud'
      c.x = this.width + randRange(this.rng, 10, 60)
      return
    }
  }

  private prepare(e: TrailEvent, flared: boolean): void {
    const biome = BIOMES[this.state.biome]
    const lastOfStage = this.state.eventsDone === EXPEDITION.eventsPerStage - 1
    let kind: TrailEventKind
    if (flared) kind = this.rng() < 0.5 ? 'encounter' : 'fossil'
    // El último evento de cada tramo siempre es un encuentro (el momento fuerte del tramo).
    else if (lastOfStage) kind = 'encounter'
    else kind = weighted(this.rng, biome.events, this.state.bait !== null ? 1 + BAIT.bonus : 1)
    e.kind = kind
    e.flared = flared
    e.amber = flared && kind === 'fossil'
    const revealed = this.state.revealed
    e.species = flared && kind === 'encounter' ? (revealed ?? this.rarestSpecies()) : this.rollSpecies()
    if (flared && kind === 'encounter') this.state.revealed = null
    e.rareVariant = kind === 'encounter' && (flared || (this.state.bait === 'pheromone' && this.rng() < BAIT.bonus))
    e.progress = 0
    e.calm = 0
    const temper = TEMPERAMENT[TEMPERAMENT_OF[e.species]]
    e.stress = kind === 'encounter' ? temper.startStress + randRange(this.rng, 0, 12) : 0
    const def = SPECIES[e.species]
    e.calmNeeded = Math.round(EXPEDITION.calmMax * def.calmResist * (1 + (this.level - 1) * EXPEDITION.levelResistance))
    e.photoTimer = EXPEDITION.photoEvery * 0.5
    e.pose = 'idle'
    e.poseTimer = randRange(this.rng, 1, 3)
    e.active = false
    this.gap = randRange(this.rng, EXPEDITION.eventGapMin, EXPEDITION.eventGapMax)
  }

  /** Peso de aparición con el cebo aplicado (+30 % a las dietas que atrae). */
  private weightOf(id: SpeciesId): number {
    const d = SPECIES[id]
    const bait = this.state.bait
    return bait !== null && BAIT_DIETS[bait].includes(d.diet) ? d.weight * (1 + BAIT.bonus) : d.weight
  }

  private rollSpecies(): SpeciesId {
    const biome = this.state.biome
    let total = 0
    let first: SpeciesId = 'triceratops'
    for (const s of ALL_SPECIES) {
      if (s.biome !== biome) continue
      if (total === 0) first = s.id
      total += this.weightOf(s.id)
    }
    let r = this.rng() * total
    for (const s of ALL_SPECIES) {
      if (s.biome !== biome) continue
      r -= this.weightOf(s.id)
      if (r <= 0) return s.id
    }
    return first
  }

  /** Una especie rara o legendaria del bioma al azar (lo que revela el radar). */
  private rareSpecies(): SpeciesId {
    let n = 0
    for (const s of ALL_SPECIES) if (s.biome === this.state.biome && RARITIES.indexOf(s.rarity) >= 2) n++
    let k = randInt(this.rng, 0, Math.max(0, n - 1))
    for (const s of ALL_SPECIES) {
      if (s.biome !== this.state.biome || RARITIES.indexOf(s.rarity) < 2) continue
      if (k-- === 0) return s.id
    }
    return this.rarestSpecies()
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
      const dna = Math.round(randInt(this.rng, 2, 4) * p.findMult * p.fossilMult * Math.max(1, p.paleontologist * 0.8))
      this.out.push({ type: 'dna', species: e.species, amount: dna, source: 'fossil', x })
      this.out.push({ type: 'funds', amount: Math.round(10 * this.level * p.findMult), x })
      if (e.amber || this.rng() < EXPEDITION.fossilEggChance * p.findMult) this.out.push({ type: 'egg', species: e.species, x })
    }
    this.finishEvent()
  }

  private workEncounter(e: TrailEvent, dt: number, p: TeamPowers): void {
    const x = Math.round(e.x)
    const temper = TEMPERAMENT[TEMPERAMENT_OF[e.species]]
    // Estrés: sube solo (según el temperamento) y lo baja el Veterinario.
    e.stress += (EXPEDITION.stressPerSecond * temper.stress - EXPEDITION.vetStressRelief * p.vet * 0.6) * dt
    if (e.stress < 0) e.stress = 0
    // Calma: cebo del Explorador; con estrés alto sube más despacio.
    const slow = e.stress > EXPEDITION.stressSlowdownFrom ? 0.5 : 1
    e.calm += EXPEDITION.calmPerSecond * p.tracker * slow * temper.calm * p.calmMult * dt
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
      this.out.push({ type: 'rescued', species: e.species, rare: e.rareVariant, x })
      this.finishEvent()
    } else if (e.stress >= 100) {
      // Escape no violento: se aleja tranquilo y deja ADN (según rareza) y experiencia al equipo.
      this.state.escapes++
      this.out.push({ type: 'fled', species: e.species, x, xp: TEMPERAMENT.fleeXp })
      const dna = TEMPERAMENT.fleeDna[RARITIES.indexOf(SPECIES[e.species].rarity)] ?? 1
      this.out.push({ type: 'dna', species: e.species, amount: dna, source: 'encounter', x })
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
    s.bait = null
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

function weighted(rng: Rng, w: { readonly track: number; readonly nest: number; readonly fossil: number; readonly encounter: number }, encounterMult: number): TrailEventKind {
  const enc = w.encounter * encounterMult
  const total = w.track + w.nest + w.fossil + enc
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
