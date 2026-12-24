import { CREW_STAGE } from '../config'
import { SPECIALIST_IDS, type SpecialistId } from '../SpecialistSystem'
import { mulberry } from './AtlasSystem'

/**
 * El equipo repartido por la escena. Nadie forma en fila: cada especialista tiene sus tareas en cada estación (picar
 * por un lado, desempolvar por delante, buscar otro ángulo para la foto, adelantarse al siguiente yacimiento, llevar
 * cajas al vehículo…), va andando hasta su sitio y, cuando termina, se busca otra. Es solo puesta en escena: lee dónde
 * está el objetivo y no toca el ritmo de la expedición. Usa su propio azar y no asigna nada por tick.
 */
export type CrewMove =
  | 'idle' | 'walk' | 'run' | 'carry' | 'work' | 'dig' | 'shovel' | 'brush' | 'note' | 'point' | 'snap' | 'inspect' | 'drink'
  | 'brace' | 'lift' | 'stow' | 'aim' | 'cheer'
/** Qué pasa en la escena: una estación, de camino, reponiéndose, en guardia (la Arena y las emergencias) o bajo el domo. */
export type CrewScenery = 'excavation' | 'safari' | 'rescue' | 'trail' | 'rest' | 'guard' | 'shelter'
/** ¿Van todos juntos, cada uno en su puesto? */
type Formed = 'guard' | 'shelter'
const formed = (k: CrewScenery): k is Formed => k === 'guard' || k === 'shelter'

/** Dónde: a un lado u otro del objetivo, delante, junto al siguiente, más allá del último, junto al vehículo o en su puesto del grupo. */
type Anchor = 'left' | 'right' | 'front' | 'next' | 'far' | 'truck' | 'group'
interface Task {
  readonly at: Anchor
  /** Px desde ese punto (hacia fuera del objetivo). */
  readonly d: number
  /** Fondo: negativo, por detrás del objetivo. */
  readonly z: number
  readonly move: CrewMove
  /** s que dura, de menos a más. */
  readonly secs: readonly [number, number]
  /** Sin decirlo, mira al objetivo. */
  readonly look?: 'away' | 'right' | 'left'
  /** Va cargado con una caja hasta el sitio. */
  readonly load?: true
}

const task = (at: Anchor, d: number, z: number, move: CrewMove, a: number, b: number, more: Partial<Pick<Task, 'look' | 'load'>> = {}): Task => ({ at, d, z, move, secs: [a, b], ...more })
/** Recoger una muestra en el sitio, llevarla al vehículo y subirla. */
const haul = (at: Anchor, d: number, z: number): readonly Task[] => [task(at, d, z, 'lift', 1, 1), task('truck', 0, 2, 'stow', 1.3, 1.3, { load: true, look: 'left' })]
/** Traer una caja del vehículo hasta el sitio. */
const bring = (at: Anchor, d: number, z: number): readonly Task[] => [task('truck', 0, 2, 'lift', 1, 1, { look: 'left' }), task(at, d, z, 'inspect', 1.6, 2.6, { load: true })]

type Roles = Readonly<Record<SpecialistId, readonly Task[]>>
const ROLES: Readonly<Record<Exclude<CrewScenery, Formed>, Roles>> = {
  excavation: {
    paleontologist: [task('left', 18, 1, 'dig', 7, 11), task('front', -20, 4, 'brush', 4, 6), task('left', 18, 1, 'dig', 6, 9), task('right', 26, 2, 'note', 3, 4)],
    ranger: [task('right', 20, 0, 'dig', 6, 10), task('right', 48, 3, 'shovel', 5, 7), ...haul('right', 28, 3), task('left', 52, -5, 'shovel', 5, 8), task('left', 168, -4, 'work', 3, 5, { look: 'right' })],
    engineer: [task('left', 54, -6, 'work', 4, 6), task('left', 50, 3, 'shovel', 5, 8), ...haul('left', 40, 3), task('right', 58, -5, 'work', 4, 6)],
    vet: [task('front', 24, 4, 'brush', 5, 8), task('left', 88, -4, 'note', 4, 6), task('front', -26, 4, 'brush', 5, 8), task('right', 34, -6, 'inspect', 4, 6)],
    photographer: [task('left', 118, 3, 'snap', 3.4, 5), task('right', 70, -5, 'snap', 3.4, 5), task('left', 84, -7, 'work', 3, 4.4), task('far', 0, 4, 'snap', 3, 4.4), task('right', 40, 4, 'snap', 3.4, 5), task('left', 150, 1, 'note', 3, 4)],
    tracker: [task('next', 34, 1, 'inspect', 4, 6), task('next', 52, -4, 'point', 2.6, 3.6, { look: 'right' }), task('far', 34, 2, 'work', 3, 5, { look: 'right' }), task('left', 122, -5, 'work', 4, 6, { look: 'right' }), task('left', 24, -4, 'dig', 6, 9), task('right', 74, -6, 'note', 3, 5)],
  },
  safari: {
    photographer: [task('left', 38, 4, 'snap', 4, 6), task('right', 40, -7, 'snap', 4, 6), task('left', 84, -5, 'work', 3.4, 5), task('far', 10, 4, 'snap', 3, 5), task('left', 20, -7, 'snap', 3.4, 5)],
    tracker: [task('left', 146, -6, 'work', 4, 6), task('left', 72, 3, 'inspect', 4, 5.6), task('far', 40, 2, 'inspect', 3, 5), task('right', 66, 2, 'inspect', 4, 6), task('left', 118, -3, 'point', 2.6, 3.6)],
    vet: [task('left', 66, -4, 'note', 4, 6), task('left', 54, 1, 'work', 5, 7), task('right', 56, 3, 'note', 4, 6)],
    paleontologist: [task('left', 112, 4, 'brush', 5, 7), task('left', 130, -2, 'note', 4, 6), task('left', 88, 0, 'inspect', 4, 6)],
    ranger: [...bring('left', 34, 3), task('left', 180, -3, 'work', 4, 6), task('left', 100, -6, 'point', 2.8, 4)],
    engineer: [task('left', 164, 3, 'work', 5, 7), task('right', 78, -5, 'work', 5, 7), task('left', 142, -6, 'note', 3, 5)],
  },
  rescue: {
    vet: [task('left', 14, 2, 'work', 6, 9), task('front', 22, 4, 'work', 5, 8), task('left', 30, -5, 'note', 3, 4)],
    ranger: [task('right', 16, 1, 'shovel', 5, 8), ...bring('left', 40, 3), task('left', 70, -5, 'work', 4, 6)],
    engineer: [task('front', -30, 4, 'work', 5, 8), task('right', 44, -5, 'work', 5, 7), task('left', 80, 3, 'work', 4, 6)],
    tracker: [task('right', 38, 3, 'dig', 5, 8), task('left', 132, -6, 'point', 2.6, 3.6), task('left', 48, -5, 'shovel', 5, 7)],
    paleontologist: [...bring('left', 58, 3), task('left', 62, 1, 'shovel', 5, 8), task('left', 116, -2, 'note', 3, 5)],
    photographer: [task('left', 104, 3, 'snap', 3, 5), task('left', 92, -6, 'point', 2.4, 3.4), task('right', 66, -6, 'snap', 3, 5)],
  },
  trail: {
    tracker: [task('group', -34, -3, 'point', 2.6, 4, { look: 'right' }), task('group', -20, 1, 'work', 3, 5, { look: 'right' })],
    vet: [task('group', 4, 3, 'note', 4, 6, { look: 'right' }), task('group', 0, 2, 'idle', 4, 6, { look: 'right' })],
    photographer: [task('group', 10, -5, 'work', 3, 5, { look: 'right' }), task('group', -6, 3, 'snap', 3, 4.4, { look: 'right' })],
    paleontologist: [task('group', -4, 1, 'inspect', 3, 5), task('group', 4, 2, 'idle', 4, 6, { look: 'right' })],
    ranger: [task('group', 6, -4, 'work', 4, 6, { look: 'right' }), task('group', 0, -2, 'idle', 4, 6, { look: 'right' })],
    engineer: [task('group', -8, 3, 'work', 4, 6, { look: 'right' }), task('group', 4, 0, 'idle', 4, 6, { look: 'right' })],
  },
  rest: {
    tracker: [task('group', 0, 2, 'drink', 2, 2.6), task('group', 0, 2, 'idle', 3, 5, { look: 'right' })],
    vet: [task('group', -16, 1, 'work', 6, 9, { look: 'left' })],
    photographer: [task('group', 0, -4, 'idle', 3, 5), task('group', 0, -4, 'drink', 2, 2.6)],
    paleontologist: [task('group', 2, 3, 'inspect', 5, 8)],
    ranger: [task('group', 0, -3, 'work', 5, 8, { look: 'left' }), task('group', 0, -3, 'drink', 2, 2.6)],
    engineer: [task('group', 4, 2, 'work', 6, 9)],
  },
}
/** Bajo el agua no se bebe ni se corre. */
const DRY: ReadonlySet<CrewMove> = new Set<CrewMove>(['drink'])
/** En guardia: de dos en dos y al tresbolillo, no en hilera. px por detrás del primero (en separaciones) y fondo. */
const GUARD: readonly (readonly [number, number])[] = [[0, 3], [0.55, -6], [1.5, 4], [2.05, -5], [3, 2], [3.5, -6]]

/** Lo que el equipo necesita saber de la escena. `GameWorld` lo rellena en cada tick: no se crea ninguno. */
export interface CrewScene {
  kind: CrewScenery
  /** Px que ha pasado el suelo en este tick. */
  scroll: number
  /** Puesto del primero de la formación y separación. */
  front: number
  spacing: number
  /** Objetivo: centro donde se queda (o se quedará) y su medio ancho. */
  cx: number
  half: number
  /** ¿Todavía no ha llegado un animal? Hasta entonces nadie pasa al otro lado. */
  coming: boolean
  /** x del siguiente yacimiento (−1: ninguno). */
  next: number
  /** x hasta la que se adelanta quien explora: pasado el último que espera. */
  far: number
  /** x donde se cargan las cajas. */
  truck: number
  width: number
  /** Ráfaga a punto de llegar. */
  warn: boolean
  /** Celebran: objetivo cumplido. */
  won: boolean
  wet: boolean
}

export const crewScene = (): CrewScene => ({ kind: 'trail', scroll: 0, front: 200, spacing: 42, cx: 300, half: 40, coming: false, next: -1, far: 700, truck: 40, width: 1280, warn: false, won: false, wet: false })

export class CrewMember {
  x = 0
  /** Px que baja (o sube) respecto de la línea del suelo: los de delante tapan a los de detrás. */
  z = 0
  face: 1 | -1 = 1
  move: CrewMove = 'idle'
  /** s en la animación actual y duración de la tarea (las que se hacen una sola vez se reparten en ella). */
  clock = 0
  span = 1
  /** Px andados sobre el suelo: de aquí sale el fotograma del paso. */
  walked = 0
  /** Velocidad sobre el suelo (px/s, con signo). */
  speed = 0
  /** Tarea en curso, s que le quedan y s que tarda en ponerse en marcha. */
  step = 0
  left = 0
  lag = 0
  toX = 0
  toZ = 0
  sway = 0
  arrived = false
  running = false

  constructor(readonly id: SpecialistId, readonly slot: number) {}
}

export class CrewStage {
  readonly members: readonly CrewMember[] = SPECIALIST_IDS.map((id, i) => new CrewMember(id, i))
  /** De atrás hacia delante: orden de dibujo. */
  readonly depth: CrewMember[] = [...this.members]
  private readonly byId: Record<SpecialistId, CrewMember>
  private readonly rng = mulberry(0x51ed)
  private kind: CrewScenery | null = null
  private coming = false

  constructor() {
    const map = {} as Record<SpecialistId, CrewMember>
    for (const m of this.members) map[m.id] = m
    this.byId = map
  }

  of(id: SpecialistId): CrewMember {
    return this.byId[id]
  }

  /** Coloca a todos en su puesto sin que se les vea llegar (al empezar, al cambiar de isla o al volver a la vista). */
  place(s: CrewScene, order: readonly SpecialistId[], shift = 0): void {
    this.kind = s.kind
    this.coming = s.coming
    for (let i = 0; i < order.length; i++) {
      const id = order[i]
      if (id === undefined) continue
      const m = this.byId[id]
      m.step = Math.floor(this.rng() * 8)
      m.lag = 0
      m.speed = 0
      m.sway = 0
      m.arrived = false
      this.assign(m, i, s)
      m.x = this.spotX(m, i, s) + shift
      m.z = m.toZ
      m.move = 'idle'
      m.face = 1
    }
    this.sort()
  }

  update(dt: number, s: CrewScene, order: readonly SpecialistId[]): void {
    const changed = this.kind !== s.kind
    // Se marchan al yacimiento o al animal siguiente: cada cual tarda un poco en dejar lo que hacía.
    const leaving = s.coming && !this.coming
    this.kind = s.kind
    this.coming = s.coming
    for (let i = 0; i < order.length; i++) {
      const id = order[i]
      if (id === undefined) continue
      const m = this.byId[id]
      if (changed || leaving) {
        m.lag = this.rng() * CREW_STAGE.lag * (formed(s.kind) ? 0.3 : 1)
        if (changed) m.step = Math.floor(this.rng() * 8)
        else if (!this.loaded(m, s)) m.step++
        this.assign(m, i, s)
      }
      this.tick(m, i, dt, s)
    }
    this.sort()
  }

  // ---------------------------------------------------------------- por dentro

  private taskOf(m: CrewMember, s: CrewScene): Task | null {
    if (formed(s.kind)) return null
    const list = ROLES[s.kind][m.id]
    return list[m.step % list.length] ?? null
  }

  private loaded(m: CrewMember, s: CrewScene): boolean {
    return !m.arrived && this.taskOf(m, s)?.load === true
  }

  /** x del sitio de su tarea, con el objetivo donde vaya a quedarse. */
  private spotX(m: CrewMember, slot: number, s: CrewScene): number {
    const group = s.front - slot * s.spacing
    const k = this.taskOf(m, s)
    if (!k) return group + (slot - (GUARD[slot]?.[0] ?? slot)) * s.spacing + m.sway
    const past = k.at === 'right' || k.at === 'front' || k.at === 'next' || k.at === 'far'
    if (s.coming && s.kind !== 'excavation' && past) return group
    switch (k.at) {
      case 'left': return Math.max(s.truck + 34, s.cx - s.half - k.d)
      case 'right': return Math.min(s.width - 18, s.cx + s.half + k.d)
      case 'front': return s.cx + (s.half * k.d) / 46
      case 'next': return s.next < 0 ? s.cx + s.half + k.d : Math.min(s.width - 18, s.next - 40 - k.d)
      case 'far': return Math.min(s.width - 24, s.far + k.d)
      case 'truck': return s.truck + k.d + (this.truckBusy(m) ? 27 : 0)
      case 'group': return group - k.d
    }
  }

  /** ¿Hay ya alguien cargando en el vehículo? */
  private truckBusy(m: CrewMember): boolean {
    for (const o of this.members) if (o.slot < m.slot && (o.move === 'lift' || o.move === 'stow' || o.move === 'carry') && Math.abs(o.toX - o.x) < 60 && Math.abs(o.x - m.x) < 80 && o.toZ === 2) return true
    return false
  }

  /** Le da la tarea que toca; si el sitio está cogido, la siguiente de su lista. */
  private assign(m: CrewMember, slot: number, s: CrewScene): void {
    if (formed(s.kind)) {
      m.toZ = GUARD[slot]?.[1] ?? 0
      m.left = this.range(CREW_STAGE.guardEvery)
      m.arrived = false
      return
    }
    const list = ROLES[s.kind][m.id]
    for (let n = 0; n < list.length; n++) {
      const k = list[m.step % list.length]
      // Con una caja en brazos se va derecho a dejarla.
      if (k?.load || (k && !(s.wet && DRY.has(k.move)) && !(k.at === 'next' && s.next < 0) && this.free(m, this.spotX(m, slot, s), k.z))) break
      m.step++
    }
    const k = list[m.step % list.length]
    if (!k) return
    m.toX = this.spotX(m, slot, s)
    m.toZ = k.z
    m.span = this.range(k.secs)
    m.left = m.span
    m.arrived = false
  }

  private free(m: CrewMember, x: number, z: number): boolean {
    for (const o of this.members) {
      const d = Math.abs(o.toX - x)
      if (o !== m && (d < CREW_STAGE.apart || (d < CREW_STAGE.apartNear && Math.abs(o.toZ - z) < 6))) return false
    }
    return true
  }

  private range(r: readonly [number, number]): number {
    return r[0] + this.rng() * (r[1] - r[0])
  }

  private tick(m: CrewMember, slot: number, dt: number, s: CrewScene): void {
    m.toX = this.spotX(m, slot, s)
    const ground = dt > 0 ? s.scroll / dt : 0
    const dx = m.toX - m.x
    const load = this.loaded(m, s)
    if (m.lag > 0) m.lag -= dt
    // Velocidad que querría sobre el suelo: la de la marcha más lo que le falte para llegar.
    let goal = 0
    if (m.lag <= 0) {
      const top = load ? CREW_STAGE.carry : (Math.abs(dx) > CREW_STAGE.far || ground > CREW_STAGE.hurry || formed(s.kind)) && !s.wet ? CREW_STAGE.run : CREW_STAGE.walk
      const near = Math.sqrt(2 * CREW_STAGE.brake * Math.abs(dx)) * 0.8
      goal = Math.abs(dx) < 1 ? 0 : Math.sign(dx) * Math.min(top, near)
      goal = Math.max(-top, Math.min(Math.max(CREW_STAGE.run * 1.25, ground), goal + ground))
    }
    const push = CREW_STAGE.accel * dt
    m.speed += Math.max(-push, Math.min(push, goal - m.speed))
    let move = (m.speed - ground) * dt
    // Nunca se pasa de largo.
    if (m.lag <= 0 && Math.abs(move) > Math.abs(dx) && Math.sign(move) === Math.sign(dx)) move = dx
    m.x = Math.max(-40, Math.min(s.width + 40, m.x + move))
    m.walked += Math.abs(m.speed) * dt
    const pace = Math.abs(m.speed)
    const moving = pace > 5
    if (!moving && Math.abs(m.toX - m.x) < 2 && ground === 0) m.arrived = true
    // Para cruzar el objetivo se rodea por detrás o por delante, nunca a través.
    const cross = !formed(s.kind) && (m.x - s.cx) * (m.toX - s.cx) < 0 && Math.abs(m.x - s.cx) < s.half + 50
    const z = moving && cross ? (m.toZ < 0 ? CREW_STAGE.back : CREW_STAGE.front) : m.toZ
    const dz = CREW_STAGE.depthSpeed * dt
    if (moving || m.arrived) m.z += Math.max(-dz, Math.min(dz, z - m.z))
    if (moving) {
      m.running = !load && (m.running ? pace > CREW_STAGE.runOff : pace > CREW_STAGE.runOn)
      m.face = m.speed < 0 ? -1 : 1
      this.show(m, load ? 'carry' : m.running ? 'run' : 'walk', dt)
      return
    }
    this.act(m, slot, dt, s, load)
  }

  /** Quieto: hace su tarea y, cuando acaba, se busca otra. */
  private act(m: CrewMember, slot: number, dt: number, s: CrewScene, load: boolean): void {
    if (formed(s.kind)) {
      m.face = 1
      this.show(m, s.won ? 'cheer' : s.warn || s.kind === 'shelter' ? 'brace' : 'aim', dt)
      if ((m.left -= dt) > 0) return
      // Paso atrás o adelante: nadie se queda clavado.
      m.sway = (this.rng() * 2 - 1) * CREW_STAGE.guardStep
      m.left = this.range(CREW_STAGE.guardEvery)
      return
    }
    if (!m.arrived) {
      this.show(m, load ? 'carry' : 'idle', dt)
      return
    }
    const k = this.taskOf(m, s)
    if (!k) return
    const toward = k.at === 'group' ? (s.kind === 'rest' ? m.face : 1) : k.at === 'next' ? 1 : k.at === 'far' ? -1 : m.x < s.cx ? 1 : -1
    m.face = k.look === 'right' ? 1 : k.look === 'left' ? -1 : k.look === 'away' ? (toward === 1 ? -1 : 1) : toward
    const busy = k.move === 'lift' || k.move === 'stow'
    if (s.warn && !busy) {
      this.show(m, 'brace', dt)
      return
    }
    if (s.won && !busy) {
      this.show(m, 'cheer', dt)
      return
    }
    this.show(m, k.move, dt)
    if ((m.left -= dt) > 0) return
    m.step++
    this.assign(m, slot, s)
  }

  private show(m: CrewMember, move: CrewMove, dt: number): void {
    if (m.move !== move) {
      m.move = move
      m.clock = 0
    } else m.clock += dt
  }

  /** Inserción: son seis y casi siempre ya están en orden. */
  private sort(): void {
    const d = this.depth
    for (let i = 1; i < d.length; i++) {
      const m = d[i]
      if (!m) continue
      let j = i - 1
      for (let o = d[j]; o && o.z > m.z; o = d[--j]) d[j + 1] = o
      d[j + 1] = m
    }
  }
}
