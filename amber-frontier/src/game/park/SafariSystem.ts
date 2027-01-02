import { AMPHIBIAN, CREW_STAGE, SAFARI, SANCTUARY, STILL_CAMERA } from '../config'
import { AMPHIBIOUS, SPECIES, type SpeciesId } from '../speciesCatalog'
import { SPECIALIST_IDS, type SpecialistId } from '../SpecialistSystem'

/** Media anchura aproximada (px) de cada tamaño, para no pisar al animal. */
const HALF_W = { small: 26, medium: 48, large: 72, huge: 92 } as const
/** Lo que ocupa cada puesto (incubadora, despensa y los dos esqueletos) desde su centro. */
const STATION_HALF = [104, 70, 72, 72] as const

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
  /** s que le quedan para terminar de darse la vuelta hacia `dir`. */
  spin: number
  walking: boolean
  working: boolean
}

export interface SafariDino {
  species: SpeciesId
  /** Puesto en vez de un dinosaurio: laboratorio (0 incubadora, 1 despensa) o museo (2 y 3, esqueletos montados). */
  station: number
  /** x del mundo de su sitio (centro), y cuánto se ha alejado paseando, volando o nadando. */
  x: number
  off: number
  /** Recinto de la izquierda (−1) o de la derecha (1): el Rover queda siempre al otro lado. */
  side: 1 | -1
  dir: 1 | -1
  moving: boolean
  progress: number
  happy: number
  /** (L4·38) Ribera mixta: 0 en la roca, 1 en lo hondo de la poza. Los demás: 0 en su sitio, 1 a sus anchas. */
  wade: number
  clock: number
}

const NONE: readonly SpeciesId[] = []

/** (L4·70) Paradas a las que se puede saltar a mano. */
export type SafariStop = 'prev' | 'next' | 'lab' | 'museum' | 'favorite'

function stand(species: SpeciesId, station: number, x: number, k: number): SafariDino {
  return { species, station, x, off: 0, side: k === 0 ? -1 : 1, dir: k === 0 ? 1 : -1, moving: false, progress: 0, happy: 0, wade: 0, clock: k * AMPHIBIAN.safariStay * 0.6 }
}

const halfOf = (d: SafariDino): number => (d.station >= 0 ? (STATION_HALF[d.station] ?? 60) : HALF_W[SPECIES[d.species].size])

/** Paseo de ida y vuelta entre −1 y 1, con descanso en cada extremo; empieza en el centro. */
function stroll(clock: number): number {
  const { roamMove, roamRest } = SAFARI
  const half = roamMove + roamRest
  const t = (clock + roamMove / 2) % (half * 2)
  const u = Math.min(1, (t % half) / roamMove)
  const k = u * u * (3 - 2 * u) * 2 - 1
  return t < half ? k : -k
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
 * Recorrido del parque en islas (lógica pura, sin DOM). Cada isla tiene dos recintos, uno por especie, y una
 * estación en medio. El Rover cruza un puente, aparca en la estación, el equipo baja y se reparte entre los
 * dos recintos, vuelve a subir y sigue a la siguiente. Mientras tanto los animales pasean, vuelan o nadan por
 * lo suyo y se acercan cuando llega el equipo. Las islas se generan en bucle a partir de las especies del
 * santuario. Nada se asigna por frame.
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
    id, x: 0, inRover: true, target: 0, goalX: 0, dir: 1 as const, spin: 0, walking: false, working: false,
  }))
  readonly dinos: SafariDino[] = []
  /** Los de la isla que se acaba de dejar: siguen a lo suyo mientras se pierden de vista. */
  readonly past: SafariDino[] = []
  pastEnv: IslandEnv = 'lab'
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
  /** (L4·70) Saltos hechos a mano: el dibujante funde la escena cada vez que cambia. */
  jumps = 0
  /** Cámara quieta: el Rover cruza la pantalla y el encuadre cambia con un fundido. */
  still = false
  /** Ha llegado a esta isla de un salto, no rodando. */
  jumped = false
  /** Especies con recinto en el recorrido (para saltar a la favorita). */
  favorite: SpeciesId | null = null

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
    return SafariSystem.islandStart(i) + SAFARI.bay
  }

  private fillIsland(): void {
    this.dinos.length = 0
    const n = this.plan.length
    const plan = this.plan[this.island % n] ?? { env: 'lab' as const, species: [] }
    this.env = plan.env
    const s = SafariSystem.islandStart(this.island)
    if (plan.env === 'lab' || plan.env === 'museum') {
      const lab = plan.env === 'lab'
      const stops = lab ? SAFARI.labStops : SAFARI.museumStops
      stops.forEach((x, k) => this.dinos.push(stand('triceratops', k + (lab ? 0 : 2), s + x, k)))
      this.kind = plan.env
      return
    }
    plan.species.forEach((species, k) => {
      const zone = SAFARI.zones[k] ?? SAFARI.zones[0]
      const home = plan.env === 'shore' ? (AMPHIBIAN.safariHomes[k] ?? AMPHIBIAN.safariHomes[0]) : (zone[0] + zone[1]) / 2
      this.dinos.push(stand(species, -1, s + home, k))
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
    return this.speciesAt(this.island)
  }

  /** Especie de cada recinto de la isla `i` (el segundo puede estar libre). */
  speciesAt(i: number): readonly SpeciesId[] {
    const n = this.plan.length
    return this.plan[((i % n) + n) % n]?.species ?? NONE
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

  /** (L4·70) Isla (con índice que crece sin fin) de esa parada: la más cercana hacia delante; −1 si no existe. */
  stopIsland(stop: SafariStop): number {
    const n = this.plan.length
    if (stop === 'next') return this.island + 1
    // Hacia atrás siempre hay sitio: el recorrido es circular.
    if (stop === 'prev') return this.island > 0 ? this.island - 1 : this.island + n - 1
    for (let i = this.island + 1; i <= this.island + n; i++) {
      const p = this.plan[i % n]
      if (!p) continue
      if (stop === 'favorite' ? this.favorite !== null && p.species.includes(this.favorite) : p.env === stop) return i
    }
    return -1
  }

  /** ¿Está ya el Rover en esa parada? */
  atStop(stop: SafariStop): boolean {
    if (stop === 'prev' || stop === 'next') return false
    return stop === 'favorite' ? this.favorite !== null && this.islandSpecies.includes(this.favorite) : this.env === stop
  }

  /** (L4·70) Salta a una parada sin esperar la vuelta: el Rover aparece aparcado con el equipo a bordo. */
  jump(stop: SafariStop): boolean {
    const to = this.stopIsland(stop)
    if (to < 0 || to === this.island || this.atStop(stop)) return false
    this.island = to
    this.past.length = 0
    this.panoLeft = 0
    this.panoTarget = -1
    this.panoShot = false
    this.fillIsland()
    this.phase = 'arrive'
    this.timer = SAFARI.parkPause * 1.6
    this.moving = false
    this.roverX = this.parkX(to)
    for (const m of this.members) {
      m.inRover = true
      m.walking = false
      m.working = false
      m.x = this.roverX
      m.goalX = this.roverX
    }
    this.camX = this.cameraTarget()
    this.jumps++
    this.jumped = true
    return true
  }

  /** Al volante, la cámara va por delante; en la isla se centra y, si la ventana es estrecha, recorre los recintos. */
  private cameraTarget(): number {
    if (this.phase === 'drive' || this.phase === 'leave') return this.roverX - this.width * 0.3
    const s = SafariSystem.islandStart(this.island)
    const free = SAFARI.islandW - this.width
    if (free <= 0) return s + free / 2
    const bay = Math.max(0, Math.min(free, SAFARI.bay - this.width / 2))
    if (this.phase !== 'tasks' && this.phase !== 'out') return s + bay
    if (this.phase === 'out') return s
    const k = this.islandProgress
    return s + free * (k * k * (3 - 2 * k))
  }

  /** Avanza `dt` s; `speed` acelera las tareas (actividad del jugador / poder del equipo). */
  update(dt: number, speed: number): readonly SafariOutcome[] {
    this.out.length = 0
    this.moving = false
    for (const m of this.members) if (m.spin > 0) m.spin = Math.max(0, m.spin - dt)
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
            m.spin = 0
            m.x = this.roverX - 50 + i * 18
            m.target = two && i >= 2 ? 1 : 0
            // (F5·38) El Guardabosques vigila desde fuera del grupo, del lado del Rover; (L4·11) detrás, la Bio-Ingeniera.
            const rear = m.id === 'ranger' ? SAFARI.gap * 2 : m.id === 'engineer' ? SAFARI.gap * 3 : 0
            if (rear) m.target = 0
            const d = this.dinos[m.target]
            const j = two ? i % 2 : i
            const away = !two && !rear && j >= 2 ? -1 : 1
            // Se quedan del lado del Rover: el animal los mira de frente.
            m.goalX = d ? d.x - d.side * away * (halfOf(d) + 14 + (rear || (j % 2) * SAFARI.gap)) : m.x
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
            this.face(m, d && d.x >= m.x ? 1 : -1)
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
          this.past.length = 0
          for (const d of this.dinos) if (d.station < 0) this.past.push(d)
          this.pastEnv = this.env
          this.island++
          this.jumped = false
          this.fillIsland()
          this.phase = 'drive'
        }
        break
    }
    const busy = this.phase === 'out' || this.phase === 'tasks'
    this.wander(this.dinos, this.env, dt, busy)
    if (this.phase === 'drive') this.wander(this.past, this.pastEnv, dt, false)
    else this.past.length = 0
    for (const d of this.dinos) if (d.happy > 0 && this.phase !== 'tasks') d.happy = Math.max(0, d.happy - dt)
    if (this.still) {
      this.frame()
      return this.out
    }
    const top = (SAFARI.panSpeed + (this.moving ? SAFARI.roverSpeed * this.speedMult : 0)) * dt
    this.camX += Math.max(-top, Math.min(top, (this.cameraTarget() - this.camX) * Math.min(1, dt * 1.8)))
    return this.out
  }

  /** Encuadre de la cámara quieta: solo cambia cuando el Rover llega al borde o lo que hay que ver queda a un lado. */
  private frame(): void {
    const S = STILL_CAMERA.rover
    const goal = this.cameraTarget()
    let to = this.camX
    if (this.phase === 'drive' || this.phase === 'leave') {
      // Aparece por la izquierda, con toda la pantalla por delante.
      const at = this.roverX - this.camX
      if (at > this.width * S.out || at < 0) to = this.roverX - S.inset
    } else if (Math.abs(goal - this.camX) > this.width * S.band) to = goal
    if (Math.abs(to - this.camX) < 1) return
    this.camX = Math.round(to)
    this.jumps++
  }

  private wander(list: readonly SafariDino[], env: IslandEnv, dt: number, busy: boolean): void {
    if (env === 'shore') this.updateShore(list, dt, busy)
    else if (env !== 'lab' && env !== 'museum') this.updateRoam(list, dt, busy)
  }

  /**
   * (L4·38) Ribera mixta: cada animal alterna un rato en la roca y un rato en lo hondo. Mientras el
   * equipo baja y lo atiende espera en la roca, que es donde lo buscan.
   */
  private updateShore(list: readonly SafariDino[], dt: number, busy: boolean): void {
    const { safariStay, safariMove } = AMPHIBIAN
    const lap = (safariStay + safariMove) * 2
    for (const d of list) {
      let goal = 0
      if (busy && d.progress < 1) d.clock = 0
      else {
        d.clock = (d.clock + dt) % lap
        goal = d.clock >= safariStay && d.clock < safariStay * 2 + safariMove ? 1 : 0
      }
      const step = dt / safariMove
      d.wade = goal > d.wade ? Math.min(goal, d.wade + step) : Math.max(goal, d.wade - step)
      this.place(d, SafariSystem.shoreShift(d), busy)
    }
  }

  /** Paseo, vuelo o nado por el recinto. Cuando baja el equipo, cada animal vuelve a su sitio y espera. */
  private updateRoam(list: readonly SafariDino[], dt: number, busy: boolean): void {
    for (const d of list) {
      const wait = busy && d.progress < 1
      const step = dt / SAFARI.roamHome
      d.wade = wait ? Math.max(0, d.wade - step) : Math.min(1, d.wade + step)
      if (!wait) d.clock += dt
      const k = d.wade * d.wade * (3 - 2 * d.wade)
      const { diet, size } = SPECIES[d.species]
      const reach = diet === 'flyer' ? Math.sin(d.clock * SAFARI.glideRate * Math.PI * 2 * 0.25) * SAFARI.glide
        : diet === 'swimmer' ? Math.sin(d.clock * SAFARI.swimRate * Math.PI * 2 * 0.25) * SAFARI.swim
          : stroll(d.clock) * SAFARI.roam[size]
      this.place(d, reach * k, wait)
    }
  }

  /** Coloca al animal; mira hacia donde va y, quieto ante el equipo, hacia el Rover. */
  private place(d: SafariDino, off: number, wait: boolean): void {
    const v = off - d.off
    d.moving = Math.abs(v) > 0.02
    if (d.moving) d.dir = v > 0 ? 1 : -1
    else if (wait) d.dir = d.side === 1 ? -1 : 1
    d.off = off
  }

  /** (L4·38) Desplazamiento en x de un animal de la ribera (hacia la poza, que da al mar). */
  static shoreShift(d: SafariDino): number {
    const k = d.wade * d.wade * (3 - 2 * d.wade)
    return d.side * k * AMPHIBIAN.safariReach
  }

  /** (L4·38) Píxeles que se hunde: nada en la orilla y del todo en el centro de la poza. */
  static shoreSink(d: SafariDino): number {
    const { bank, sink, dive, safariReach, safariPool } = AMPHIBIAN
    // El centro del animal entra en el agua a media poza de lo hondo.
    const k = Math.min(1, Math.max(0, (Math.abs(SafariSystem.shoreShift(d)) - (safariReach - safariPool / 2)) / bank))
    return k * (sink + dive * 0.4)
  }

  private face(m: SafariMember, dir: 1 | -1): void {
    if (m.dir === dir) return
    m.dir = dir
    m.spin = CREW_STAGE.turn
  }

  /** Mueve a un miembro hacia su meta; devuelve true si ya llegó. */
  private walk(m: SafariMember, dt: number): boolean {
    const dx = m.goalX - m.x
    if (Math.abs(dx) < 1) {
      m.x = m.goalX
      m.walking = false
      return true
    }
    this.face(m, dx > 0 ? 1 : -1)
    // Primero se da la vuelta y luego echa a andar.
    if (m.spin > 0) {
      m.walking = false
      return false
    }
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
