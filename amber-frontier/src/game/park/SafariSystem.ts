import { AMPHIBIAN, SAFARI, SANCTUARY } from '../config'
import { AMPHIBIOUS, SPECIES, type SpeciesId } from '../speciesCatalog'
import { SPECIALIST_IDS, type SpecialistId } from '../SpecialistSystem'

/** Media anchura aproximada (px) de cada tamaño, para no pisar al animal. */
const HALF_W = { small: 26, medium: 40, large: 56, huge: 70 } as const

/** Fase del recorrido del Rover. */
export type SafariPhase = 'drive' | 'arrive' | 'out' | 'tasks' | 'back' | 'leave'
/** Tarea de cada especialista junto a un dinosaurio. */
/** (F5·38) `patrol`: el Guardabosques vigila el perímetro. (L4·11) `repair`: la Bio-Ingeniera revisa los sensores. */
export type SafariTask = 'feed' | 'checkup' | 'photo' | 'sample' | 'patrol' | 'repair'
export const TASK_OF: Readonly<Record<SpecialistId, SafariTask>> = {
  tracker: 'feed', vet: 'checkup', photographer: 'photo', paleontologist: 'sample', ranger: 'patrol', engineer: 'repair',
}
/** Grupo de la isla para su cartel. */
export type IslandKind = 'herbivore' | 'carnivore' | 'flyer' | 'swimmer' | 'mixed' | 'amphibious' | 'lab' | 'museum'
/** Ambiente de la isla: terrestre, (L4·38) ribera mixta, aviario, laguna marina, laboratorio o (L3·17) museo. */
export type IslandEnv = 'land' | 'shore' | 'aviary' | 'aquatic' | 'lab' | 'museum'
/** Islas con animales (dan cosecha de recursos). */
export type WildEnv = Exclude<IslandEnv, 'lab' | 'museum'>

interface IslandPlan {
  env: IslandEnv
  species: readonly SpeciesId[]
}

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
  /** Puesto en vez de un dinosaurio: laboratorio (0 incubadora, 1 despensa) o museo (2 y 3, esqueletos montados). */
  station: number
  /** x del mundo (centro). */
  x: number
  dir: 1 | -1
  progress: number
  happy: number
  /** (L4·38) Ribera mixta: 0 en la roca, 1 en lo hondo de la poza; y su reloj propio. */
  wade: number
  clock: number
}

export type SafariOutcome =
  | { type: 'task'; task: SafariTask; species: SpeciesId; x: number }
  | { type: 'island'; index: number; kind: IslandKind }
  | { type: 'lab'; station: number; x: number }
  | { type: 'harvest'; env: WildEnv; x: number }
  /** (L3·17) Visita guiada a un esqueleto del Museo. */
  | { type: 'museum'; station: number; x: number }
  /** (L3·21) Foto panorámica de 3 estrellas de la especie destacada de la isla. */
  | { type: 'panorama'; species: SpeciesId; x: number }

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
  private plan: IslandPlan[] = [{ env: 'lab', species: [] }]
  env: IslandEnv = 'lab'
  private readonly out: SafariOutcome[] = []
  private width = 1280
  private signature = ''
  /** (L3·22) Taller: multiplicador de velocidad del Rover y del submarino. */
  speedMult = 1
  /** (L3·21) Parada panorámica en curso: segundos restantes, dinosaurio enfocado y si ya disparó. */
  panoLeft = 0
  panoTarget = -1
  private panoShot = false

  constructor() {
    this.roverX = this.parkX(0)
    this.camX = this.cameraTarget()
  }

  /** x del mundo donde empieza la isla `i`. */
  static islandStart(i: number): number {
    return i * (SAFARI.islandW + SAFARI.bridgeW)
  }

  /**
   * Plan de islas a partir del santuario: terrestres (herbívoros y carnívoros), aviarios (voladores)
   * y lagunas marinas (nadadores), 2 especies por isla; cada 3 islas, el Laboratorio de incubación.
   */
  setRoster(species: readonly SpeciesId[], museum = false): void {
    const sig = species.join(',') + (museum ? '|m' : '')
    if (sig === this.signature) return
    this.signature = sig
    const land = species.filter((id) => SPECIES[id].diet === 'herbivore').concat(species.filter((id) => SPECIES[id].diet === 'carnivore')).filter((id) => !AMPHIBIOUS.has(id))
    const shore = species.filter((id) => AMPHIBIOUS.has(id))
    const air = species.filter((id) => SPECIES[id].diet === 'flyer')
    const sea = species.filter((id) => SPECIES[id].diet === 'swimmer')
    const groups: IslandPlan[] = []
    const chunk = (list: readonly SpeciesId[], env: IslandEnv): void => {
      for (let i = 0; i < list.length; i += SAFARI.dinosPerIsland) groups.push({ env, species: list.slice(i, i + SAFARI.dinosPerIsland) })
    }
    chunk(land, 'land')
    chunk(shore, 'shore')
    chunk(air, 'aviary')
    chunk(sea, 'aquatic')
    this.plan = []
    groups.forEach((g, i) => {
      this.plan.push(g)
      if (i % SAFARI.labEvery === SAFARI.labEvery - 1) this.plan.push({ env: 'lab', species: [] })
    })
    if (this.plan.length === 0 || this.plan[this.plan.length - 1]?.env !== 'lab') this.plan.push({ env: 'lab', species: [] })
    // (L3·17) Parada final opcional: el Museo de Esqueletos, tras el último laboratorio de la vuelta.
    if (museum) this.plan.push({ env: 'museum', species: [] })
    if (this.phase === 'drive' || this.phase === 'arrive') this.fillIsland()
  }

  /** Ambiente de la isla `i` (para el escenario y el vehículo). */
  envAt(i: number): IslandEnv {
    const n = this.plan.length
    return this.plan[((i % n) + n) % n]?.env ?? 'land'
  }

  /** (L3·31) ¿Es la primera isla terrestre del recorrido? (allí va la estatua de ámbar) */
  isFirstLand(i: number): boolean {
    const n = this.plan.length
    const k = ((i % n) + n) % n
    for (let j = 0; j <= k; j++) if (this.plan[j]?.env === 'land') return j === k
    return false
  }

  resize(width: number): void {
    this.width = width
  }

  get hasDinos(): boolean {
    return this.dinos.length > 0
  }

  private parkX(i: number): number {
    return SafariSystem.islandStart(i) + 150
  }

  private fillIsland(): void {
    this.dinos.length = 0
    const n = this.plan.length
    const plan = this.plan[this.island % n] ?? { env: 'lab' as const, species: [] }
    this.env = plan.env
    const s = SafariSystem.islandStart(this.island)
    if (plan.env === 'lab') {
      this.dinos.push({ species: 'triceratops', station: 0, x: s + 400, dir: -1, progress: 0, happy: 0, wade: 0, clock: 0 })
      this.dinos.push({ species: 'triceratops', station: 1, x: s + 650, dir: 1, progress: 0, happy: 0, wade: 0, clock: 0 })
      this.kind = 'lab'
      return
    }
    if (plan.env === 'museum') {
      this.dinos.push({ species: 'triceratops', station: 2, x: s + 452, dir: -1, progress: 0, happy: 0, wade: 0, clock: 0 })
      this.dinos.push({ species: 'triceratops', station: 3, x: s + 690, dir: 1, progress: 0, happy: 0, wade: 0, clock: 0 })
      this.kind = 'museum'
      return
    }
    plan.species.forEach((species, k) => {
      const home = plan.env === 'shore' ? (AMPHIBIAN.safariHomes[k] ?? 360) : 360 + k * 270
      this.dinos.push({ species, station: -1, x: s + home, dir: k === 0 ? -1 : 1, progress: 0, happy: 0, wade: 0, clock: k * AMPHIBIAN.safariStay * 0.6 })
    })
    const d0 = plan.species[0]
    const diets = new Set(plan.species.map((id) => SPECIES[id].diet))
    this.kind = plan.env === 'shore' ? 'amphibious' : !d0 ? 'mixed' : diets.size === 1 ? SPECIES[d0].diet : 'mixed'
  }

  get isLab(): boolean {
    return this.env === 'lab'
  }

  /** Especies de la isla actual (vacío en laboratorio y museo). */
  get islandSpecies(): readonly SpeciesId[] {
    const n = this.plan.length
    return this.plan[this.island % n]?.species ?? []
  }

  /**
   * (L3·21) Parada panorámica: el Rover se queda unos segundos más al llegar para que el Fotógrafo
   * encuadre al dinosaurio `index`; al final de la pausa sale la foto. Solo recién aparcado.
   */
  panorama(index: number): boolean {
    if (this.phase !== 'arrive' || this.panoLeft > 0 || !this.dinos[index]) return false
    this.panoTarget = index
    this.panoLeft = SANCTUARY.panoramaPause
    this.panoShot = false
    this.timer += SANCTUARY.panoramaPause
    return true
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
        this.roverX = Math.min(goal, this.roverX + SAFARI.roverSpeed * this.speedMult * dt)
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
        if (this.panoLeft > 0) {
          this.panoLeft = Math.max(0, this.panoLeft - dt)
          const d = this.dinos[this.panoTarget]
          if (!this.panoShot && this.panoLeft <= 0.6 && d) {
            this.panoShot = true
            this.out.push({ type: 'panorama', species: d.species, x: d.x })
          }
        }
        if (this.timer <= 0) {
          this.panoLeft = 0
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
            const half = !d ? 40 : d.station === 0 ? 84 : d.station >= 2 ? 62 : d.station > 0 ? 42 : HALF_W[SPECIES[d.species].size]
            m.goalX = (d?.x ?? m.x) + side * (half + 14 + (j % 2) * 26)
            // (F5·38) El Guardabosques vigila desde fuera del grupo, del lado del Rover; (L4·11) detrás, la Bio-Ingeniera.
            if (m.id === 'ranger' || m.id === 'engineer') {
              m.target = 0
              const d0 = this.dinos[0]
              const h0 = !d0 ? 40 : d0.station === 0 ? 84 : d0.station >= 2 ? 62 : d0.station > 0 ? 42 : HALF_W[SPECIES[d0.species].size]
              m.goalX = (d0?.x ?? m.x) - (h0 + 14 + (m.id === 'ranger' ? 58 : 90))
            }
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
            if (d.station >= 2) this.out.push({ type: 'museum', station: d.station, x: d.x })
            else if (d.station >= 0) this.out.push({ type: 'lab', station: d.station, x: d.x })
            for (const m of this.members) {
              if (this.dinos[m.target] !== d) continue
              m.working = false
              if (d.station < 0) this.out.push({ type: 'task', task: TASK_OF[m.id], species: d.species, x: d.x })
            }
          }
        }
        if (done) {
          this.phase = 'back'
          if (this.env !== 'lab' && this.env !== 'museum') this.out.push({ type: 'harvest', env: this.env, x: this.roverX })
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
    if (this.env === 'shore') this.updateShore(dt)
    for (const d of this.dinos) if (d.happy > 0 && this.phase !== 'tasks') d.happy = Math.max(0, d.happy - dt)
    const target = this.cameraTarget()
    this.camX += (target - this.camX) * Math.min(1, dt * 2.5)
    return this.out
  }

  /**
   * (L4·38) Ribera mixta: cada animal alterna un rato en la roca y un rato en lo hondo. Mientras el
   * equipo baja y lo atiende espera en la roca, que es donde lo buscan.
   */
  private updateShore(dt: number): void {
    const { safariStay, safariMove } = AMPHIBIAN
    const lap = (safariStay + safariMove) * 2
    const busy = this.phase === 'out' || this.phase === 'tasks'
    for (const d of this.dinos) {
      let goal = 0
      if (busy && d.progress < 1) d.clock = 0
      else {
        d.clock = (d.clock + dt) % lap
        goal = d.clock >= safariStay && d.clock < safariStay * 2 + safariMove ? 1 : 0
      }
      const step = dt / safariMove
      d.wade = goal > d.wade ? Math.min(goal, d.wade + step) : Math.max(goal, d.wade - step)
    }
  }

  /** (L4·38) Desplazamiento en x de un animal de la ribera (hacia la poza del centro). */
  static shoreShift(d: SafariDino): number {
    return -d.dir * d.wade * AMPHIBIAN.safariReach
  }

  /** (L4·38) Píxeles que se hunde: nada en la orilla y del todo en el centro de la poza. */
  static shoreSink(d: SafariDino): number {
    const { safariReach, bank, sink, dive, safariHomes, safariPool } = AMPHIBIAN
    const k = Math.min(1, Math.max(0, (d.wade * safariReach - (safariPool[0] - safariHomes[0])) / bank))
    return k * (sink + dive * 0.4)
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
