import { PARK } from './config'
import { asRec, posInt } from './ExpeditionSystem'
import { isSpeciesId, SPECIES, SPECIES_IDS, type SpeciesId } from './speciesCatalog'
import { randRange, type Rng } from './types'

/**
 * Santuario: un recinto por especie con Bienestar (0–100 %), Nivel de Cerca (1–5) y Atractivo.
 * Los visitantes generan Fondos/min. Los incidentes de contención son opcionales: un carnívoro con
 * bienestar bajo prueba la cerca, se avisa en la franja y se calma con un clic (o lo hace solo el
 * Veterinario en modo idle). Nunca se destruye progreso ni muere ningún dinosaurio.
 */
export interface EnclosureState {
  welfare: number
  fence: number
  /** Individuos y cuántos de ellos son variante de color rara. */
  count: number
  rare: number
}

export interface ParkState {
  level: number
  enclosures: Partial<Record<SpeciesId, EnclosureState>>
  fundsEarned: number
  incidentsResolved: number
}

export type WalkerPose = 'walk' | 'idle' | 'eat' | 'roar'

/** Dinosaurio paseando por el parque (estado de presentación, reciclado sin asignar por frame). */
export interface ParkWalker {
  species: SpeciesId
  rare: boolean
  x: number
  dir: 1 | -1
  pose: WalkerPose
  timer: number
  /** Zona del recinto (px) donde pasea. */
  minX: number
  maxX: number
  /** Fase propia para el vuelo sinusoidal y el ciclo de pasos. */
  phase: number
}

export interface Incident {
  species: SpeciesId
  /** Segundos activos (el Veterinario lo calma solo a los `incidentAutoSeconds`). */
  time: number
  x: number
}

export type ParkOutcome =
  | { type: 'incident'; species: SpeciesId }
  | { type: 'incidentResolved'; species: SpeciesId; manual: boolean; funds: number }

export function newParkState(): ParkState {
  return { level: 1, enclosures: {}, fundsEarned: 0, incidentsResolved: 0 }
}

export function fenceUpgradeCost(fence: number): number {
  return Math.round(PARK.fenceCostBase * Math.pow(PARK.fenceCostGrowth, fence - 1))
}

export function parkLevelCost(level: number): number | null {
  if (level >= PARK.maxParkLevel) return null
  return PARK.parkLevelCost[level] ?? null
}

/** Ancho reservado a la izquierda para el Laboratorio de Incubación. */
export const LAB_WIDTH = 150
/** Como mucho se dibujan estos paseantes por recinto (el resto cuenta igual para los fondos). */
const MAX_WALKERS_PER_ENCLOSURE = 3

/** Borde izquierdo (px) de la zona `index` de `count` recintos en una franja de `width` px. */
export function zoneLeft(index: number, count: number, width: number): number {
  const usable = Math.max(200, width - LAB_WIDTH - 20)
  return LAB_WIDTH + (index * usable) / Math.max(1, count)
}

/** Ancho mínimo de un recinto en exhibición; decide cuántos caben a la vista (2–10). */
const EXHIBIT_MIN_WIDTH = 120

/** Recintos que caben a la vista en una franja de `width` px. */
export function exhibitSlots(width: number): number {
  const usable = Math.max(200, width - LAB_WIDTH - 20)
  return Math.max(2, Math.min(10, Math.floor(usable / EXHIBIT_MIN_WIDTH)))
}

export class ParkSystem {
  readonly walkers: ParkWalker[] = []
  /** Recintos a la vista (los más atractivos); el resto vive en la reserva y cuenta igual. */
  private readonly shown: SpeciesId[] = []
  private shownDirty = true
  incident: Incident | null = null
  width = 1280
  private readonly out: ParkOutcome[] = []
  /** La plantilla cambió (llegada, carga, ancho): reconstruir paseantes en el próximo paso. */
  private rosterDirty = true

  constructor(public state: ParkState, private readonly rng: Rng) {}

  /** Tras cargar una partida: la plantilla de paseantes se rehace. */
  markRosterDirty(): void {
    this.rosterDirty = true
    this.shownDirty = true
  }

  enclosure(id: SpeciesId): EnclosureState | undefined {
    return this.state.enclosures[id]
  }

  /** Especies con recinto, en orden fijo del catálogo. */
  species(out: SpeciesId[]): SpeciesId[] {
    out.length = 0
    for (const id of SPECIES_IDS) if (this.state.enclosures[id]) out.push(id)
    return out
  }

  get speciesCount(): number {
    let n = 0
    for (const id of SPECIES_IDS) if (this.state.enclosures[id]) n++
    return n
  }

  get dinoCount(): number {
    let n = 0
    for (const id of SPECIES_IDS) n += this.state.enclosures[id]?.count ?? 0
    return n
  }

  /** Llega un dinosaurio (rescatado o incubado). Crea el recinto si no existía. */
  addDino(id: SpeciesId, rare: boolean): void {
    const e = this.state.enclosures[id]
    if (e) {
      e.count++
      if (rare) e.rare++
    } else {
      this.state.enclosures[id] = { welfare: 70, fence: 1, count: 1, rare: rare ? 1 : 0 }
      this.shownDirty = true
    }
    this.rosterDirty = true
  }

  upgradeFence(id: SpeciesId): boolean {
    const e = this.state.enclosures[id]
    if (!e || e.fence >= PARK.maxFence) return false
    e.fence++
    return true
  }

  upgradeLevel(): boolean {
    if (this.state.level >= PARK.maxParkLevel) return false
    this.state.level++
    return true
  }

  /** Bienestar al que tiende un recinto. */
  targetWelfare(id: SpeciesId, vetPower: number): number {
    const e = this.state.enclosures[id]
    if (!e) return 0
    const def = SPECIES[id]
    let w = PARK.welfareBase + e.fence * PARK.welfarePerFence + vetPower * 10 + (this.state.level - 1) * 2
    w -= Math.max(0, e.count - 1) * PARK.crowdingPenalty
    if (e.fence < def.fenceReq) w -= PARK.underFencePenalty * (def.fenceReq - e.fence)
    return Math.max(5, Math.min(100, w))
  }

  /** Atractivo de un recinto (visitantes): crece con los individuos con rendimiento decreciente. */
  appeal(id: SpeciesId): number {
    const e = this.state.enclosures[id]
    if (!e) return 0
    const def = SPECIES[id]
    const crowd = Math.pow(e.count, 0.8)
    const rareBonus = 1 + 0.5 * e.rare
    return def.appeal * crowd * rareBonus * (0.4 + 0.6 * (e.welfare / 100))
  }

  /** Fondos por minuto sin multiplicadores externos (racha, Pomodoro, habilidades). */
  baseFundsPerMinute(): number {
    let appeal = 0
    let n = 0
    for (const id of SPECIES_IDS) {
      if (!this.state.enclosures[id]) continue
      appeal += this.appeal(id)
      n++
    }
    if (n === 0) return 0
    const variety = 1 + PARK.varietyBonus * (n - 1)
    const level = 1 + PARK.parkLevelBonus * (this.state.level - 1)
    return appeal * PARK.fundsPerAppealMinute * variety * level
  }

  /** Protocolo de Calma: bienestar a todos los recintos y el incidente en curso se resuelve. */
  calmProtocol(): readonly ParkOutcome[] {
    this.out.length = 0
    for (const id of SPECIES_IDS) {
      const e = this.state.enclosures[id]
      if (e) e.welfare = Math.min(100, e.welfare + PARK.calmProtocolWelfare)
    }
    if (this.incident) this.resolveIncident(false)
    return this.out
  }

  /** Clic del jugador sobre la alerta. */
  clickIncident(): readonly ParkOutcome[] {
    this.out.length = 0
    if (this.incident) this.resolveIncident(true)
    return this.out
  }

  private resolveIncident(manual: boolean): void {
    const inc = this.incident
    if (!inc) return
    const e = this.state.enclosures[inc.species]
    if (e) e.welfare = Math.min(100, e.welfare + PARK.incidentWelfareRestore)
    const funds = Math.round(PARK.incidentBonusFunds * (manual ? 2 : 1) * (1 + (this.state.level - 1) * 0.5))
    this.state.incidentsResolved++
    this.out.push({ type: 'incidentResolved', species: inc.species, manual, funds })
    this.incident = null
  }

  /** Avanza `dt` s. Devuelve los fondos ganados en el paso por `fundsOut[0]` y los sucesos. */
  update(dt: number, vetPower: number, fundsMult: number, fundsOut: number[]): readonly ParkOutcome[] {
    this.out.length = 0
    for (const id of SPECIES_IDS) {
      const e = this.state.enclosures[id]
      if (!e) continue
      const target = this.targetWelfare(id, vetPower)
      const step = PARK.welfareDrift * dt
      e.welfare = e.welfare < target ? Math.min(target, e.welfare + step) : Math.max(target, e.welfare - step)
      if (!this.incident && SPECIES[id].diet === 'carnivore' && e.welfare < PARK.incidentWelfare && this.rng() < PARK.incidentChancePerSecond * dt) {
        this.incident = { species: id, time: 0, x: this.zoneCenter(id) }
        this.out.push({ type: 'incident', species: id })
      }
    }
    if (this.incident) {
      this.incident.time += dt
      if (this.incident.time >= PARK.incidentAutoSeconds) this.resolveIncident(false)
    }
    const funds = (this.baseFundsPerMinute() / 60) * dt * fundsMult
    this.state.fundsEarned += funds
    fundsOut[0] = funds
    this.updateWalkers(dt)
    return this.out
  }

  resize(width: number): void {
    if (width === this.width) return
    this.width = width
    this.rosterDirty = true
    this.shownDirty = true
  }

  /** Centro (px) de la zona de un recinto en la franja del parque. */
  zoneCenter(id: SpeciesId): number {
    const z = this.zoneOf(id)
    return Math.round((z.min + z.max) / 2)
  }

  /**
   * Especies en exhibición, de izquierda a derecha: las de más atractivo de catálogo (después, orden
   * del catálogo). Estable: solo cambia al llegar una especie nueva o cambiar el ancho.
   */
  exhibited(): readonly SpeciesId[] {
    if (this.shownDirty) {
      this.shownDirty = false
      this.shown.length = 0
      for (const id of SPECIES_IDS) if (this.state.enclosures[id]) this.shown.push(id)
      this.shown.sort((a, b) => SPECIES[b].appeal - SPECIES[a].appeal || SPECIES_IDS.indexOf(a) - SPECIES_IDS.indexOf(b))
      this.shown.length = Math.min(this.shown.length, exhibitSlots(this.width))
      // A la vista se ordenan como en el catálogo (la reserva no se dibuja).
      this.shown.sort((a, b) => SPECIES_IDS.indexOf(a) - SPECIES_IDS.indexOf(b))
    }
    return this.shown
  }

  isExhibited(id: SpeciesId): boolean {
    return this.exhibited().includes(id)
  }

  private zoneOf(id: SpeciesId): { min: number; max: number } {
    const shown = this.exhibited()
    const idx = shown.indexOf(id)
    // En la reserva: el aviso de incidente aparece en el extremo derecho de la franja.
    if (idx < 0) return { min: this.width - 70, max: this.width - 30 }
    const n = shown.length
    const left = zoneLeft(idx, n, this.width)
    const min = left + 16
    return { min, max: zoneLeft(idx + 1, n, this.width) - 16 }
  }

  /** Reconstruye la lista de paseantes solo cuando cambia la plantilla (nunca por frame). */
  private rebuildWalkers(): void {
    if (!this.rosterDirty) return
    this.rosterDirty = false
    this.walkers.length = 0
    for (const id of this.exhibited()) {
      const e = this.state.enclosures[id]
      if (!e) continue
      const z = this.zoneOf(id)
      const shown = Math.min(MAX_WALKERS_PER_ENCLOSURE, e.count)
      for (let i = 0; i < shown; i++) {
        this.walkers.push({
          species: id,
          rare: i < e.rare,
          x: randRange(this.rng, z.min, Math.max(z.min + 1, z.max)),
          dir: this.rng() < 0.5 ? 1 : -1,
          pose: 'walk',
          timer: randRange(this.rng, 1, 4),
          minX: z.min,
          maxX: Math.max(z.min + 1, z.max),
          phase: this.rng() * Math.PI * 2,
        })
      }
    }
  }

  private updateWalkers(dt: number): void {
    this.rebuildWalkers()
    for (const w of this.walkers) {
      w.phase += dt
      w.timer -= dt
      if (w.timer <= 0) {
        const r = this.rng()
        const carn = SPECIES[w.species].diet === 'carnivore'
        w.pose = r < 0.5 ? 'walk' : r < 0.75 ? 'idle' : r < 0.92 ? 'eat' : carn || r > 0.97 ? 'roar' : 'idle'
        w.timer = w.pose === 'roar' ? 1.4 : randRange(this.rng, 2, 5)
        if (w.pose === 'walk' && this.rng() < 0.4) w.dir = w.dir === 1 ? -1 : 1
      }
      if (w.pose !== 'walk') continue
      w.x += w.dir * SPECIES[w.species].walkSpeed * dt
      if (w.x < w.minX) {
        w.x = w.minX
        w.dir = 1
      } else if (w.x > w.maxX) {
        w.x = w.maxX
        w.dir = -1
      }
    }
  }

  /** Clic en un paseante: ruge o come (pequeño gesto, sin efecto de juego más que la alegría). */
  pokeWalker(w: ParkWalker): void {
    w.pose = SPECIES[w.species].diet === 'carnivore' ? 'roar' : 'eat'
    w.timer = 1.4
  }
}

export function parsePark(v: unknown): ParkState {
  const base = newParkState()
  const o = asRec(v)
  base.level = posInt(o['level'], 1, 1, PARK.maxParkLevel)
  base.fundsEarned = typeof o['fundsEarned'] === 'number' && Number.isFinite(o['fundsEarned']) ? Math.max(0, o['fundsEarned']) : 0
  base.incidentsResolved = posInt(o['incidentsResolved'], 0, 0, 1e9)
  const enc = asRec(o['enclosures'])
  for (const [k, raw] of Object.entries(enc)) {
    if (!isSpeciesId(k)) continue
    const e = asRec(raw)
    const count = posInt(e['count'], 0, 0, 999)
    if (count === 0) continue
    base.enclosures[k] = {
      welfare: typeof e['welfare'] === 'number' && Number.isFinite(e['welfare']) ? Math.min(100, Math.max(0, e['welfare'])) : 70,
      fence: posInt(e['fence'], 1, 1, PARK.maxFence),
      count,
      rare: posInt(e['rare'], 0, 0, count),
    }
  }
  return base
}
