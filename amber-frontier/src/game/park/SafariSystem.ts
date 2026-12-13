import { SAFARI } from '../config'
import { SPECIES, type SpeciesId } from '../speciesCatalog'
import { SPECIALIST_IDS, type SpecialistId } from '../SpecialistSystem'

/** Media anchura aproximada (px) de cada tamaño, para no pisar al animal. */
const HALF_W = { small: 26, medium: 40, large: 56, huge: 70 } as const

/** Fase del recorrido del Rover. */
export type SafariPhase = 'drive' | 'arrive' | 'out' | 'tasks' | 'back' | 'leave'
/** Tarea de cada especialista junto a un dinosaurio. */
export type SafariTask = 'feed' | 'checkup' | 'photo' | 'sample'
export const TASK_OF: Readonly<Record<SpecialistId, SafariTask>> = {
  tracker: 'feed', vet: 'checkup', photographer: 'photo', paleontologist: 'sample',
}
/** Grupo de la isla para su cartel. */
export type IslandKind = 'herbivore' | 'carnivore' | 'flyer' | 'swimmer' | 'mixed'

export interface SafariMember {
  id: SpecialistId
  /** Posición x en el mundo (px) cuando va a pie. */
  x: number
  inRover: boolean
  /** Índice del dinosaurio que atiende (0/1) y destino. */
  target: number
  goalX: number
  dir: 1 | -1
  walking: boolean
  working: boolean
}

export interface SafariDino {
  species: SpeciesId
  /** x del mundo (centro). */
  x: number
  dir: 1 | -1
  progress: number
  happy: number
}

export type SafariOutcome =
  | { type: 'task'; task: SafariTask; species: SpeciesId; x: number }
  | { type: 'island'; index: number; kind: IslandKind }

/**
 * Recorrido del parque en islas (lógica pura, sin DOM). El Rover cruza un puente, aparca, el equipo
 * baja y atiende a los dinosaurios de esa isla (2 como máximo), vuelve a subir y sigue a la siguiente.
 * Las islas se generan en bucle a partir de las especies del santuario. Nada se asigna por frame.
 */
export class SafariSystem {
  phase: SafariPhase = 'arrive'
  /** Isla actual (crece sin fin; el contenido rota sobre los grupos). */
  island = 0
  roverX = 0
  /** Cámara: x del mundo del borde izquierdo de la franja. */
  camX = 0
  timer: number = SAFARI.parkPause
  moving = false
  readonly members: SafariMember[] = SPECIALIST_IDS.map((id) => ({
    id, x: 0, inRover: true, target: 0, goalX: 0, dir: 1 as const, walking: false, working: false,
  }))
  readonly dinos: SafariDino[] = []
  kind: IslandKind = 'mixed'
  private groups: SpeciesId[][] = []
  private readonly out: SafariOutcome[] = []
  private width = 1280
  private signature = ''

  constructor() {
    this.roverX = this.parkX(0)
    this.camX = this.cameraTarget()
  }

  /** x del mundo donde empieza la isla `i`. */
  static islandStart(i: number): number {
    return i * (SAFARI.islandW + SAFARI.bridgeW)
  }

  /** Grupos de especies a partir del santuario, ordenados por dieta (2 por isla). */
  setRoster(species: readonly SpeciesId[]): void {
    const sig = species.join(',')
    if (sig === this.signature) return
    this.signature = sig
    const order = ['herbivore', 'carnivore', 'flyer', 'swimmer'] as const
    const sorted = [...species].sort((a, b) => order.indexOf(SPECIES[a].diet) - order.indexOf(SPECIES[b].diet))
    this.groups = []
    for (let i = 0; i < sorted.length; i += SAFARI.dinosPerIsland) this.groups.push(sorted.slice(i, i + SAFARI.dinosPerIsland))
    this.fillIsland()
  }

  resize(width: number): void {
    this.width = width
  }

  get hasDinos(): boolean {
    return this.dinos.length > 0
  }

  /** Grupo que toca en la isla `i`. */
  private group(i: number): readonly SpeciesId[] {
    const n = this.groups.length
    return n === 0 ? [] : this.groups[i % n] ?? []
  }

  private parkX(i: number): number {
    return SafariSystem.islandStart(i) + 150
  }

  private fillIsland(): void {
    this.dinos.length = 0
    const g = this.group(this.island)
    const s = SafariSystem.islandStart(this.island)
    g.forEach((species, k) => {
      this.dinos.push({ species, x: s + 360 + k * 270, dir: k === 0 ? -1 : 1, progress: 0, happy: 0 })
    })
    const d0 = g[0]
    const diets = new Set(g.map((id) => SPECIES[id].diet))
    this.kind = !d0 ? 'mixed' : diets.size === 1 ? SPECIES[d0].diet : 'mixed'
  }

  private cameraTarget(): number {
    if (this.phase === 'drive' || this.phase === 'leave') return this.roverX - this.width * 0.3
    const s = SafariSystem.islandStart(this.island)
    return s + SAFARI.islandW / 2 - this.width / 2
  }

  /** Avanza `dt` s; `speed` acelera las tareas (actividad del jugador / poder del equipo). */
  update(dt: number, speed: number): readonly SafariOutcome[] {
    this.out.length = 0
    this.moving = false
    switch (this.phase) {
      case 'drive': {
        const goal = this.parkX(this.island)
        this.roverX = Math.min(goal, this.roverX + SAFARI.roverSpeed * dt)
        this.moving = this.roverX < goal
        if (!this.moving) {
          this.phase = 'arrive'
          this.timer = SAFARI.parkPause
          this.out.push({ type: 'island', index: this.island, kind: this.kind })
        }
        break
      }
      case 'arrive':
        this.timer -= dt
        if (this.timer <= 0) {
          if (this.dinos.length === 0) {
            this.phase = 'leave'
            this.timer = 0
            break
          }
          this.phase = 'out'
          const two = this.dinos.length > 1
          this.members.forEach((m, i) => {
            m.inRover = false
            m.x = this.roverX - 50 + i * 18
            m.target = two && i >= 2 ? 1 : 0
            const d = this.dinos[m.target]
            const j = two ? i % 2 : i
            const side = !two && j >= 2 ? 1 : -1
            const half = d ? HALF_W[SPECIES[d.species].size] : 40
            m.goalX = (d?.x ?? m.x) + side * (half + 14 + (j % 2) * 26)
            m.walking = true
            m.working = false
          })
        }
        break
      case 'out': {
        let all = true
        for (const m of this.members) if (!this.walk(m, dt)) all = false
        if (all) {
          this.phase = 'tasks'
          for (const m of this.members) {
            const d = this.dinos[m.target]
            m.dir = d && d.x >= m.x ? 1 : -1
            m.working = true
          }
        }
        break
      }
      case 'tasks': {
        let done = true
        for (const d of this.dinos) {
          if (d.happy > 0) d.happy = Math.max(0, d.happy - dt)
          if (d.progress >= 1) continue
          done = false
          d.progress = Math.min(1, d.progress + (dt * speed) / SAFARI.taskSeconds)
          if (d.progress >= 1) {
            d.happy = 2.5
            for (const m of this.members) {
              if (this.dinos[m.target] !== d) continue
              m.working = false
              this.out.push({ type: 'task', task: TASK_OF[m.id], species: d.species, x: d.x })
            }
          }
        }
        if (done) {
          this.phase = 'back'
          this.members.forEach((m, i) => {
            m.goalX = this.roverX - 60 + i * 18
            m.walking = true
            m.working = false
          })
        }
        break
      }
      case 'back': {
        let all = true
        for (const m of this.members) {
          if (!this.walk(m, dt)) all = false
          else m.inRover = true
        }
        if (all) {
          this.phase = 'leave'
          this.timer = SAFARI.parkPause
        }
        break
      }
      case 'leave':
        this.timer -= dt
        if (this.timer <= 0) {
          this.island++
          this.fillIsland()
          this.phase = 'drive'
        }
        break
    }
    for (const d of this.dinos) if (d.happy > 0 && this.phase !== 'tasks') d.happy = Math.max(0, d.happy - dt)
    const target = this.cameraTarget()
    this.camX += (target - this.camX) * Math.min(1, dt * 2.5)
    return this.out
  }

  /** Mueve a un miembro hacia su meta; devuelve true si ya llegó. */
  private walk(m: SafariMember, dt: number): boolean {
    const dx = m.goalX - m.x
    if (Math.abs(dx) < 1) {
      m.x = m.goalX
      m.walking = false
      return true
    }
    m.dir = dx > 0 ? 1 : -1
    m.x += m.dir * Math.min(Math.abs(dx), SAFARI.walkSpeed * dt)
    m.walking = true
    return false
  }

  /** Progreso medio de las tareas de la isla (0-1). */
  get islandProgress(): number {
    if (this.dinos.length === 0) return 0
    let s = 0
    for (const d of this.dinos) s += d.progress
    return s / this.dinos.length
  }
}
