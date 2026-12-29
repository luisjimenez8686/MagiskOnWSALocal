import type { Command } from '../Command'
import { COMMAND, CREW_STAGE as CS, MINE, RELAY, ROOTS, SUNKEN, VAULT } from '../config'
import { SPECIALIST_IDS, type SpecialistId } from '../SpecialistSystem'
import { mulberry } from './AtlasSystem'
import { bare, rootShown, type MineVault } from './Depths'
import { CrewMember, type CrewMove } from './CrewStage'
import { act, byDepth, stride, turn } from './Hands'
import { drop, Helm, spring, type HelmRoom } from './Helm'
import { colAt, colOf, floorRow, mineIndex, rowOf, topRow, type MineField } from './Mine'
import type { MineUse } from './MineVisit'

/**
 * El equipo bajo tierra: dos pican en el frente, alguien palea hacia la vagoneta, otro la lleva hasta el ascensor, y los
 * demás entiban, cuelgan antorchas, limpian huesos, dibujan, hacen fotos o descansan. Se relevan: nadie pica todo el
 * rato. A diferencia de la superficie, aquí el trabajo es de verdad: cada golpe de pico cuenta. A uno de ellos lo puede
 * llevar el jugador (`helm`): anda, salta, pica donde quiera y cambia de nivel; los demás siguen a lo suyo.
 */
type Task = 'none' | 'dig' | 'shovel' | 'cart' | 'torch' | 'frame' | 'brush' | 'spare' | 'board' | 'ride' | 'crack' | 'fossil' | 'root' | 'rest' | 'helm'

/** Lo que la visita (`MineVisit`) le cuenta al equipo y lo que el equipo hace en ella. */
export interface MineSite {
  readonly field: MineField | null
  readonly gallery: number
  readonly side: 1 | -1
  readonly gathering: boolean
  readonly marks: readonly number[]
  /** Px de galería que se ven por detrás del frente: nadie se pone más lejos. */
  readonly behind: number
  readonly cart: MineCart
  /** (L5·11) La vagoneta va por cable (nadie la empuja), y si ahora mismo está de camino. */
  readonly roped: boolean
  readonly hauling: boolean
  /** (L5·12, 13, 17) Bóveda que se puede abrir, lago con el fósil por sacar y raíz por recoger (−1 = nada). */
  readonly crack: MineVault | null
  readonly fossil: number
  readonly root: number
  /** (L5·19) s de descanso que quedan en el puesto de relevo. */
  readonly resting: number
  /** Paladas de escombro que esperan. */
  rubble: number
  /** Un golpe de pico en una casilla. */
  strike(tile: number, power: number): void
  /** Se cuelga una antorcha o se arma un cuadro de madera. */
  build(what: 'torch' | 'frame', tile: number): void
  /** Sitio donde hace falta una antorcha o un cuadro (−1 si ninguno). */
  due(what: 'torch' | 'frame'): number
  /** Una palada dentro de la vagoneta; la vagoneta, vaciada en el montacargas. */
  unload(): void
  /** Un mazazo a la losa, un rato con el fósil de un lago y una raíz recogida. */
  ram(power: number): void
  tend(dt: number): void
  pluck(root: number): void
  /** El jugador lleva a alguien aquí abajo (null si no), y lo que ha hecho con la herramienta: vale lo que un clic. */
  readonly command: Command | null
  handle(use: MineUse, tile: number, x: number, y: number): void
  /** Sube o baja un nivel (o a la superficie). */
  shift(by: 1 | -1): void
  /** ¿Hace falta una antorcha en esa columna? */
  dark(c: number): boolean
}

/** Lo que tiene a mano quien va al mando. */
export interface MineReach {
  use: MineUse | null
  tile: number
  /** Dónde está, en px de la mina. */
  x: number
  y: number
  /** Está junto al ascensor: arriba y abajo cambian de nivel. */
  lift: boolean
}

export interface MineCart {
  x: number
  load: number
  /** px que ha rodado, para girar las ruedas. */
  rolled: number
  /** Por qué vía del apartadero pasa. */
  readonly lane: 1 | -1
}

class Hand {
  readonly m: CrewMember
  task: Task = 'none'
  /** Casilla que pica o en la que trabaja. */
  tile = -1
  move: CrewMove = 'idle'
  /** Dónde se pone, hacia dónde mira y s que le quedan. */
  toX = 0
  toZ = 0
  look: 1 | -1 = 1
  left = 0
  arrived = false
  lag = 0
  /** s de descanso antes de volver a coger el pico. */
  rest = 0
  glad = 0
  /** Turno en su lista de tareas sueltas, y fase de la vagoneta. */
  step = 0
  stage: 'in' | 'out' | 'dump' = 'in'

  constructor(id: SpecialistId, slot: number) {
    this.m = new CrewMember(id, slot)
    this.m.aboard = true
  }
}

type Spare = readonly [move: CrewMove, from: number, to: number]
/** Lo que hace cada cual cuando no pica: mirar, medir, dibujar, retratar, charlar y descansar. */
const DECK: Readonly<Record<SpecialistId, readonly Spare[]>> = {
  tracker: [['map', 10, 15], ['point', 6, 9], ['detect', 11, 16], ['drink', 4.6, 5.2], ['inspect', 8, 12], ['sift', 11, 15]],
  vet: [['inspect', 9, 13], ['note', 9, 13], ['sift', 11, 15], ['drink', 4.6, 5.2], ['pour', 9, 13], ['measure', 9, 12]],
  photographer: [['snap', 9, 14], ['note', 8, 12], ['snap', 8, 12], ['drink', 4.6, 5.2], ['map', 9, 13], ['snap', 9, 14]],
  paleontologist: [['brush', 11, 16], ['note', 9, 13], ['inspect', 9, 13], ['plaster', 10, 14], ['drink', 4.6, 5.2], ['sit', 11, 16]],
  ranger: [['point', 6, 9], ['measure', 9, 13], ['drink', 4.6, 5.2], ['note', 8, 12], ['sit', 11, 16], ['inspect', 8, 12]],
  engineer: [['work', 9, 13], ['measure', 9, 12], ['note', 8, 12], ['drink', 4.6, 5.2], ['work', 9, 13], ['sit', 10, 14]],
}
/** (L5·19) En el puesto de relevo: sentarse, beber, servirse algo caliente y charlar. */
const BREAK: readonly [Spare, ...Spare[]] = [['sit', 14, 20], ['pour', 9, 13], ['chat', 9, 13], ['sit', 13, 18], ['drink', 4.6, 5.2], ['stretch', 5, 7]]
/** Puestos en la jaula del ascensor: px desde su centro y fondo. */
const CAGE: readonly (readonly [number, number])[] = [[-38, -4], [-23, 3], [-7, -5], [9, 2], [24, -4], [38, 3]]
const T = MINE.tile
const P = MINE.posts

export class MineCrew {
  private readonly hands: readonly Hand[] = SPECIALIST_IDS.map((id, i) => new Hand(id, i))
  readonly members: readonly CrewMember[] = this.hands.map((h) => h.m)
  readonly depth: CrewMember[] = [...this.members]
  private readonly rng = mulberry(0x3d1b)
  private readonly helm = new Helm()
  private readonly room: HelmRoom = { lo: 0, hi: 0, top: COMMAND.walk, jump: COMMAND.low, gravity: COMMAND.gravity }
  /** Lo que alcanza ahora mismo quien va al mando. */
  readonly reach: MineReach = { use: null, tile: -1, x: 0, y: 0, lift: false }
  /** Está dando un golpe (o colgando una antorcha): se acaba aunque se suelte la tecla. */
  private busy = false

  private hand(id: SpecialistId): Hand | undefined {
    return this.hands.find((h) => h.m.id === id)
  }

  /** Nadie dentro. */
  clear(): void {
    for (const h of this.hands) {
      h.task = 'none'
      h.m.aboard = true
    }
  }

  /** Entra en la jaula, en su puesto. */
  seat(id: SpecialistId): void {
    const h = this.hand(id)
    if (!h || !h.m.aboard) return
    const [x, z] = CAGE[h.m.slot] ?? [0, 0]
    const m = h.m
    m.aboard = false
    m.x = x
    m.z = z
    m.speed = m.spin = 0
    m.face = h.m.slot % 2 === 0 ? 1 : -1
    act(m, 'idle')
    m.clock = this.rng() * 4
    h.task = 'ride'
    h.arrived = true
    byDepth(this.depth)
  }

  /** Sale de la jaula arriba: deja de verse aquí. */
  leave(id: SpecialistId): void {
    const h = this.hand(id)
    if (!h) return
    h.m.aboard = true
    h.task = 'none'
  }

  get seated(): number {
    let n = 0
    for (const h of this.hands) if (!h.m.aboard && h.task === 'ride') n++
    return n
  }

  /** El ascensor ha llegado abajo: van saliendo uno tras otro. */
  alight(): void {
    let i = 0
    for (const h of this.hands) {
      if (h.m.aboard) continue
      h.task = 'none'
      h.rest = i < 2 ? 0 : 12 + i * 5
      h.lag = 0.35 + 0.55 * i++
    }
  }

  /** Alegría de todos por un gran hallazgo. */
  cheer(seconds: number): void {
    for (const h of this.hands) if (h.arrived && h.task !== 'ride' && h.task !== 'board' && h.task !== 'helm') h.glad = seconds
  }

  /** Cambio de planes para todos (al puesto de relevo, o de vuelta al tajo). */
  recall(): void {
    for (const h of this.hands) {
      if (h.m.aboard) continue
      h.task = 'none'
      h.glad = 0
      h.lag = Math.max(h.lag, 0.2 + this.rng() * 1.4)
    }
  }

  /** ¿Se ha sentado ya alguien en el puesto de relevo? */
  get lounging(): boolean {
    for (const h of this.hands) if (!h.m.aboard && h.task === 'rest' && h.arrived) return true
    return false
  }

  /** ¿Hay alguien ya dando a la losa de la bóveda? */
  get ramming(): boolean {
    for (const h of this.hands) if (!h.m.aboard && h.task === 'crack' && h.arrived) return true
    return false
  }

  /** Quien esté sin tarea importante acude ya a lo que acaba de señalar el jugador. */
  call(): void {
    let digging = 0
    let free: Hand | null = null
    for (const h of this.hands) {
      if (h.m.aboard) continue
      if (h.task === 'dig') digging++
      else if (h.task === 'spare' && (free === null || h.rest < free.rest)) free = h
    }
    if (free && digging < MINE.diggersBusy) {
      free.rest = 0
      free.task = 'none'
      free.lag = 0
    }
  }

  update(dt: number, s: MineSite): void {
    const f = s.field
    if (!f) return
    for (const h of this.hands) {
      const m = h.m
      if (m.aboard) continue
      if (m.spin > 0) m.spin = Math.max(0, m.spin - dt)
      m.clock += dt
      if (h.rest > 0) h.rest -= dt
      const led = s.command?.who === m.id
      if (!led || h.task === 'ride' || h.task === 'board') drop(m, dt)
      if (h.task === 'ride') continue
      if (led) h.glad = 0
      if (h.glad > 0) {
        h.glad -= dt
        act(m, h.glad > 0 ? 'cheer' : 'idle')
        continue
      }
      if (s.gathering && h.task !== 'board') this.toCage(h)
      if (led && s.command && h.task !== 'board') {
        this.steer(h, s, f, s.command, dt)
        continue
      }
      // Ya no lo lleva nadie: vuelve a lo suyo.
      if (h.task === 'helm') this.free(h)
      if (h.lag > 0) {
        h.lag -= dt
        continue
      }
      if (h.task === 'none') this.next(h, s, f)
      if (h.task === 'cart') this.cart(h, s, dt)
      else if (stride(h, dt)) this.work(h, s, f, dt)
    }
    byDepth(this.depth)
  }

  // ---------------------------------------------------------------- con el jugador al mando

  private free(h: Hand): void {
    h.task = 'none'
    h.tile = -1
    h.arrived = false
    h.lag = 0.4
    this.idle(h)
  }

  /** Nada a mano. */
  private idle(h: Hand): void {
    if (h.tile >= 0 && h.task !== 'dig') h.tile = -1
    this.busy = false
    this.reach.use = null
    this.reach.lift = false
  }

  /** Quien lleva el jugador: anda, salta, usa la herramienta con lo que tenga delante y toma el ascensor. */
  private steer(h: Hand, s: MineSite, f: MineField, k: Command, dt: number): void {
    const m = h.m
    const g = s.gallery
    if (h.task !== 'helm') {
      h.task = 'helm'
      h.lag = h.rest = 0
      this.idle(h)
      this.helm.begin(m)
    }
    const r = this.room
    r.lo = (f.west[g] ?? 0) * T - T / 2 + COMMAND.wall
    r.hi = (f.east[g] ?? 0) * T + T / 2 - COMMAND.wall
    // Donde se ha abierto el techo hay sitio para saltar de verdad.
    spring(r, f.open(colAt(m.x), topRow(g) - 1) ? 'land' : 'roof')
    const lane = this.busy ? -1 : 0
    m.z += Math.max(-CS.depthSpeed * dt, Math.min(CS.depthSpeed * dt, lane - m.z))
    const reach = this.reach
    reach.lift = Math.abs(m.x) <= MINE.lift.halfW
    if (reach.lift && !this.busy) {
      if (k.tap('up')) s.shift(-1)
      else if (k.tap('down')) s.shift(1)
      if (s.gathering) return
    }
    if (!this.busy) this.look(h, s, f, k)
    // Con el pico en alto no se anda; en cuanto se pide andar y ya ha caído el golpe, se deja.
    this.helm.move(m, dt, this.busy ? 0 : k.dir, !this.busy && k.tap('jump'), r)
    // Una antorcha gasta madera: hace falta pedirla, no basta con seguir pulsando después de picar.
    if (!this.busy && this.helm.steady && reach.use !== null && (reach.use === 'wall' ? k.tap('use') : k.has('use'))) {
      this.busy = true
      h.tile = reach.tile
      if (Math.abs(reach.x - m.x) > 6) turn(m, reach.x > m.x ? 1 : -1)
      act(m, this.grip(g))
      m.span = COMMAND.torch
      m.clock = reach.use === 'wall' ? 0 : MINE.swing.secs * COMMAND.from
    }
    if (!this.busy) {
      this.helm.pose(m, 'idle', false)
      return
    }
    m.speed = 0
    if (reach.use === 'wall') {
      if (m.clock < COMMAND.torch) return
      s.handle('wall', reach.tile, reach.x, reach.y)
      this.busy = false
      return
    }
    const { secs, hit } = MINE.swing
    // La misma animación de los demás, con más brío.
    const was = m.clock - dt
    m.clock += dt * (secs / COMMAND.swing - 1)
    const lap = (t: number): number => Math.floor(t / secs - hit)
    if (lap(m.clock) > lap(was)) {
      if (reach.use !== null) s.handle(reach.use, reach.tile, reach.x, reach.y)
      this.aside(h)
      // Si queda algo que picar desde ahí, sigue sin perder el compás.
      if (!this.look(h, s, f, k) || this.atWall) this.busy = false
      else {
        h.tile = reach.tile
        m.move = this.grip(g)
      }
      return
    }
    // Entre un golpe y el siguiente se puede parar.
    const u = (m.clock / secs) % 1
    if (u > hit + 0.12 ? k.dir !== 0 || !k.has('use') : u < COMMAND.from && k.dir !== 0) this.busy = false
  }

  /** Dos picando y quien va al mando no caben en el mismo frente: el que menos tenga por delante le deja el sitio. */
  private aside(h: Hand): void {
    let n = 0
    let out: Hand | null = null
    for (const q of this.hands) {
      if (q === h || q.m.aboard || q.task !== 'dig' || Math.abs(q.m.x - h.m.x) > 90) continue
      n++
      if (out === null || q.left < out.left) out = q
    }
    if (n > 1 && out) this.tire(out)
  }

  /** ¿Va a picar el jugador en el mismo frente? */
  private crowded(x: number): boolean {
    for (const q of this.hands) if (q.task === 'helm' && this.busy && Math.abs(q.m.x - x) < 90) return true
    return false
  }

  private spot(use: MineUse, tile: number, x: number, y: number): true {
    const R = this.reach
    R.use = use
    R.tile = tile
    R.x = x
    R.y = y
    return true
  }

  private rock(f: MineField, g: number, c: number, r: number): boolean {
    if (Math.abs(c) > MINE.half || c < (f.west[g] ?? 0) - 1 || c > (f.east[g] ?? 0) + 1 || !f.exposed(c, r)) return false
    return this.spot('rock', mineIndex(c, r), c * T, r * T + T / 2)
  }

  private root(f: MineField, g: number, x: number): boolean {
    for (let i = 0; i < f.depths.roots.length; i++) {
      const q = f.depths.roots[i]
      if (q && q.gallery === g && Math.abs(q.c * T - x) <= COMMAND.near.root && rootShown(f, i)) return this.spot('root', i, q.c * T, topRow(g) * T + 10)
    }
    return false
  }

  /** Busca lo que tiene a mano: la losa, un fósil, la roca de delante (arriba, el techo; abajo, el suelo), una raíz o un tramo a oscuras. */
  private look(h: Hand, s: MineSite, f: MineField, k: Command): boolean {
    const x = h.m.x
    const g = s.gallery
    this.reach.use = null
    this.reach.tile = -1
    const v = f.depths.vault
    if (v.gallery === g && !f.isle.vault.open && bare(f, v) && Math.abs(this.mid(v) - x) <= (v.w * T) / 2 + COMMAND.near.vault) return this.spot('vault', 0, this.mid(v), floorRow(g) * T - 38)
    const q = f.depths.lakes[s.fossil]
    if (q && Math.abs(this.mid(q) - x) <= COMMAND.near.lake) return this.spot('lake', s.fossil, this.mid(q), floorRow(g) * T - 30)
    const ahead = colAt(x + h.m.face * P.under)
    const up = topRow(g) - 1
    const low = floorRow(g)
    const lift = this.reach.lift
    if (!lift && k.has('up') && (this.root(f, g, x) || this.rock(f, g, ahead, up))) return true
    if (!lift && k.has('down') && this.rock(f, g, ahead, low)) return true
    // La pared del tajo, de arriba abajo.
    const face = h.m.face === 1 ? (f.east[g] ?? 0) + 1 : (f.west[g] ?? 0) - 1
    if (Math.abs(face * T - x) - T / 2 <= COMMAND.reach) for (let n = 0; n < MINE.tall; n++) if (this.rock(f, g, face, topRow(g) + n)) return true
    // Algo que brilla en el techo o en el suelo.
    for (let c = ahead - 1; c <= ahead + 1; c++) for (let n = 0; n < 2; n++) {
      const r = n === 0 ? up : low
      if (Math.abs(c) <= MINE.half && (f.what[mineIndex(c, r)] ?? 0) !== 0 && this.rock(f, g, c, r)) return true
    }
    if (this.root(f, g, x)) return true
    return !lift && s.dark(ahead) && this.spot('wall', mineIndex(ahead, topRow(g) + 1), ahead * T, (topRow(g) + 1.5) * T)
  }

  private get atWall(): boolean {
    return this.reach.use === 'wall'
  }

  /** Cómo coge la herramienta para lo que tiene a mano. */
  private grip(g: number): CrewMove {
    const { use, tile } = this.reach
    return use === 'wall' ? 'light' : use === 'root' || (use === 'rock' && rowOf(tile) <= topRow(g)) ? 'hew' : 'dig'
  }

  // ---------------------------------------------------------------- qué hacer

  private next(h: Hand, s: MineSite, f: MineField): void {
    let digging = 0
    let shovel = false
    let cart = false
    let builder = false
    let brush = false
    let ram = 0
    let kneel = 0
    let root = false
    for (const q of this.hands) {
      if (q.m.aboard || q === h) continue
      if (q.task === 'dig') digging++
      else if (q.task === 'shovel') shovel = true
      else if (q.task === 'cart') cart = true
      else if (q.task === 'torch' || q.task === 'frame') builder = true
      else if (q.task === 'brush') brush = true
      else if (q.task === 'crack') ram++
      else if (q.task === 'fossil') kneel++
      else if (q.task === 'root') root = true
    }
    h.arrived = false
    if (s.resting > 0) {
      const [move, from, to] = BREAK[(h.m.slot + h.step++) % BREAK.length] ?? BREAK[0]
      h.task = 'rest'
      h.move = move
      h.left = from + this.rng() * (to - from)
      h.look = h.m.slot % 2 === 0 ? 1 : -1
      this.head(h, RELAY.at + (RELAY.seats[h.m.slot] ?? 0), h.m.slot % 2 === 0 ? CS.back + 2 : CS.front - 2, s, f)
      return
    }
    if (s.crack && ram < VAULT.hands && s.marks.length === 0) {
      const at = (s.crack.c + s.crack.w / 2 - 0.5) * T
      // Cada cual a un lado de la losa que esté libre.
      const off = VAULT.stand.find((q) => !this.hands.some((o) => o !== h && o.task === 'crack' && Math.abs(o.toX - at - q) < 4)) ?? 52
      h.task = 'crack'
      h.move = off > 60 ? 'hew' : 'dig'
      h.look = off > 0 ? -1 : 1
      this.head(h, at + off, off > 60 ? -6 : 1, s, f)
      return
    }
    if (s.fossil >= 0 && kneel < SUNKEN.stand.length && s.marks.length === 0) {
      const q = f.depths.lakes[s.fossil]
      const off = SUNKEN.stand.find((x) => !this.hands.some((o) => o !== h && o.task === 'fossil' && Math.abs(o.toX - this.mid(q) - x) < 4)) ?? 0
      h.task = 'fossil'
      h.move = off < 0 ? 'brush' : 'plaster'
      h.look = off < 0 ? 1 : -1
      this.head(h, this.mid(q) + off, -4, s, f)
      return
    }
    if (!root && s.root >= 0) {
      const q = f.depths.roots[s.root]
      if (q) {
        h.task = 'root'
        h.tile = s.root
        h.move = 'hew'
        h.look = q.c * T >= h.m.x ? 1 : -1
        h.left = ROOTS.dig
        this.head(h, q.c * T - h.look * P.under, -5, s, f)
        return
      }
    }
    const need = s.marks.length > 0 ? MINE.diggersBusy : this.crowded(this.face(s, f)) ? MINE.diggers - 1 : MINE.diggers
    if (digging < need && (h.rest <= 0 || digging === 0) && this.aim(h, s, f)) {
      h.task = 'dig'
      h.left = this.range(MINE.shift)
      return
    }
    const base = this.face(s, f) - s.side * P.cart
    if (!cart && !s.roped && (s.cart.load >= MINE.cart.room || (base - s.cart.x) * s.side > 44)) {
      h.task = 'cart'
      h.stage = s.cart.load >= MINE.cart.room ? 'out' : 'in'
      return
    }
    if (!builder) {
      const torch = s.due('torch')
      const tile = torch >= 0 ? torch : s.due('frame')
      if (tile >= 0) {
        const c = colOf(tile)
        h.task = torch >= 0 ? 'torch' : 'frame'
        h.tile = tile
        h.look = c * T >= h.m.x ? 1 : -1
        h.move = torch >= 0 ? 'light' : 'stake'
        h.left = torch >= 0 ? 2.2 : 5.6
        this.head(h, c * T - h.look * (torch >= 0 ? 13 : 20), torch >= 0 ? -5 : 1, s, f)
        return
      }
    }
    if (!shovel && s.rubble >= 2 && s.cart.load < MINE.cart.room && !cart && !s.hauling && Math.abs(base - s.cart.x) < 60) {
      h.task = 'shovel'
      h.move = 'shovel'
      h.look = s.side === 1 ? -1 : 1
      h.left = this.range(MINE.shift)
      this.head(h, s.cart.x + s.side * (P.cart - P.shovel), 1, s, f)
      return
    }
    if (!brush && this.rng() < 0.6 && this.bones(h, s, f)) return
    this.spare(h, s, f)
  }

  /** x del centro de un tramo. */
  private mid(q: { readonly c: number; readonly w: number } | undefined): number {
    return q ? (q.c + q.w / 2 - 0.5) * T : 0
  }

  /** Un hueso recién descubierto que limpiar, cerca del frente. */
  private bones(h: Hand, s: MineSite, f: MineField): boolean {
    for (const b of f.bones) {
      if (b.gallery !== s.gallery) continue
      const at = b.c + Math.floor(this.rng() * MINE.bones.w)
      if (!f.open(at, topRow(b.gallery) + 1) || Math.abs(at * T - this.face(s, f)) > P.zone[1] + 160) continue
      h.task = 'brush'
      h.move = this.rng() < 0.7 ? 'brush' : 'plaster'
      h.look = this.rng() < 0.5 ? 1 : -1
      h.left = 10 + this.rng() * 7
      this.head(h, at * T, this.rng() < 0.5 ? -6 : -3, s, f)
      return true
    }
    return false
  }

  /** Tarea suelta: en un sitio con hueco de los últimos metros de galería, donde haya algo que mirar. */
  private spare(h: Hand, s: MineSite, f: MineField): void {
    const deck = DECK[h.m.id]
    const job = deck[h.step % deck.length] ?? deck[0]
    if (!job) return
    h.step++
    const face = this.face(s, f)
    const far = Math.min(P.zone[1], s.behind)
    let best = face - s.side * P.zone[0]
    let score = -Infinity
    for (let k = 0; k < 7; k++) {
      const x = face - s.side * (P.zone[0] + this.rng() * (far - P.zone[0]))
      let q = -Math.abs(x - h.m.x) * 0.35 + this.rng() * 40
      for (const o of this.hands) if (o !== h && !o.m.aboard) q -= Math.max(0, CS.apartNear + 14 - Math.abs(o.toX - x)) * 5
      q -= Math.max(0, 52 - Math.abs(s.cart.x - x)) * 4
      const c = Math.round(x / T)
      for (const v of f.caves) if (v.gallery === s.gallery && c >= v.c && c < v.c + v.w) q += 70
      if (q > score) {
        score = q
        best = x
      }
    }
    h.task = 'spare'
    h.move = job[0]
    h.left = job[1] + this.rng() * (job[2] - job[1])
    h.look = h.move === 'point' || h.move === 'snap' || h.move === 'detect' ? s.side : this.rng() < 0.6 ? s.side : s.side === 1 ? -1 : 1
    this.head(h, best, this.rng() < 0.5 ? CS.back + 1 : CS.front, s, f)
  }

  /** Busca qué picar: lo que ha marcado el jugador, un hallazgo a la vista o el frente. */
  private aim(h: Hand, s: MineSite, f: MineField): boolean {
    const g = s.gallery
    const [w, e] = [f.west[g] ?? 0, f.east[g] ?? 0]
    let tile = -1
    for (const i of s.marks) if (this.reachable(i, f, g, w, e) && !this.taken(i, h)) {
      tile = i
      break
    }
    const face = s.side === 1 ? e + 1 : w - 1
    if (tile < 0) {
      // Los hallazgos del techo y del suelo, de los más cercanos al frente a los más viejos.
      search: for (let k = 0; k < 22; k++) {
        const c = face - s.side * k
        if (c < w - 1 || c > e + 1) break
        for (const r of [topRow(g) - 1, floorRow(g)]) {
          const i = mineIndex(c, r)
          if ((f.what[i] ?? 0) === 0 || !f.exposed(c, r) || this.taken(i, h) || !this.reachable(i, f, g, w, e)) continue
          tile = i
          break search
        }
      }
    }
    if (tile < 0 && Math.abs(face) <= MINE.half) {
      let spare = -1
      for (let k = 0; k < MINE.tall; k++) {
        // De arriba abajo: primero la bóveda, luego el banco.
        const i = mineIndex(face, topRow(g) + k)
        if (f.isle.dug[i] === 1) continue
        if (!this.taken(i, h)) {
          tile = i
          break
        }
        spare = i
      }
      if (tile < 0) tile = spare
    }
    if (tile < 0) return false
    this.stand(h, tile, s, f)
    return true
  }

  /** ¿Se llega a ella desde la galería? */
  reachable(i: number, f: MineField, g: number, w = f.west[g] ?? 0, e = f.east[g] ?? 0): boolean {
    const c = colOf(i)
    const r = rowOf(i)
    if (r < topRow(g) - 1 || r > floorRow(g) || c < w - 1 || c > e + 1) return false
    return f.exposed(c, r)
  }

  private taken(i: number, h: Hand): boolean {
    for (const q of this.hands) if (q !== h && (q.task === 'dig' || (q.task === 'helm' && this.busy)) && q.tile === i) return true
    return false
  }

  /** Se coloca para picar una casilla: de frente si es del tajo, debajo si es del techo. */
  private stand(h: Hand, i: number, s: MineSite, f: MineField): void {
    const g = s.gallery
    const c = colOf(i)
    const r = rowOf(i)
    const [w, e] = [f.west[g] ?? 0, f.east[g] ?? 0]
    let mates = 0
    for (const q of this.hands) if (q !== h && q.task === 'dig' && q.m.slot < h.m.slot) mates++
    const low = r === floorRow(g)
    const high = r < topRow(g)
    h.tile = i
    h.look = c > e ? 1 : c < w ? -1 : c * T > h.m.x ? 1 : -1
    // Cerca de una pared, de cara a ella.
    if (c >= e - 1) h.look = 1
    else if (c <= w + 1) h.look = -1
    h.move = high || r === topRow(g) ? 'hew' : 'dig'
    const back = high ? P.under : low ? P.dig[0] ?? 31 : T / 2 + (P.dig[mates % P.dig.length] ?? 31)
    this.head(h, c * T - h.look * back, mates % 2 === 0 ? 3 : -6, s, f)
  }

  private toCage(h: Hand): void {
    const [x, z] = CAGE[h.m.slot] ?? [0, 0]
    h.task = 'board'
    h.toX = x
    h.toZ = z
    h.look = h.m.slot % 2 === 0 ? 1 : -1
    h.lag = this.rng() * 1.2
    h.arrived = false
    h.glad = 0
    this.idle(h)
  }

  // ---------------------------------------------------------------- hacerlo

  private work(h: Hand, s: MineSite, f: MineField, dt: number): void {
    const m = h.m
    h.left -= dt
    switch (h.task) {
      case 'board':
        h.task = 'ride'
        m.speed = 0
        act(m, 'idle')
        return
      case 'dig': {
        if (f.isle.dug[h.tile] === 1 || h.tile < 0) {
          // La siguiente, sin perder el compás si se puede picar desde aquí.
          if (h.left <= 0 || !this.aim(h, s, f)) this.tire(h)
          return
        }
        act(m, h.move)
        const { secs, hit } = MINE.swing
        const was = Math.floor((m.clock - dt) / secs - hit)
        if (Math.floor(m.clock / secs - hit) > was) {
          s.strike(h.tile, (MINE.knack[m.id] ?? 1))
          if (h.left <= 0) this.tire(h)
        }
        return
      }
      case 'crack': {
        if (!s.crack || s.marks.length > 0) {
          this.tire(h)
          return
        }
        act(m, h.move)
        const { secs, hit } = MINE.swing
        if (Math.floor(m.clock / secs - hit) > Math.floor((m.clock - dt) / secs - hit)) s.ram(MINE.knack[m.id] ?? 1)
        return
      }
      case 'fossil':
        act(m, h.move)
        if (s.fossil < 0 || s.marks.length > 0) this.tire(h)
        else s.tend(dt)
        return
      case 'root':
        act(m, h.move)
        if (h.left > 0) return
        s.pluck(h.tile)
        this.tire(h)
        return
      case 'rest':
        act(m, h.move)
        if (h.left > 0) return
        h.task = 'none'
        return
      case 'shovel': {
        act(m, 'shovel')
        const secs = 3.6
        if (Math.floor(m.clock / secs - 0.6) > Math.floor((m.clock - dt) / secs - 0.6) && s.rubble > 0 && s.cart.load < MINE.cart.room) {
          s.rubble--
          s.cart.load++
        }
        // Si la vagoneta se ha llenado o se ha movido, a otra cosa.
        if (h.left <= 0 || s.hauling || s.cart.load >= MINE.cart.room || s.rubble <= 0 || Math.abs(m.x - s.cart.x) > P.cart) this.tire(h)
        return
      }
      case 'torch': case 'frame':
        m.span = 2.2
        act(m, h.move)
        if (h.left > 0) return
        s.build(h.task, h.tile)
        h.task = 'none'
        h.lag = 0.3
        return
      default:
        act(m, h.move)
        if (h.move === 'detect') this.roam(h, s, f, dt)
        if (h.left > 0) return
        h.task = 'none'
        h.lag = this.rng() * 0.6
    }
  }

  private tire(h: Hand): void {
    h.task = 'none'
    h.tile = -1
    h.rest = 18 + this.rng() * 14
    // Suelta la herramienta y se seca la frente.
    h.task = 'spare'
    h.move = 'wipe'
    h.left = 3.8
    h.toX = h.m.x - h.m.face * 12
    h.toZ = h.m.z
    h.look = h.m.face
    h.arrived = false
  }

  /** Con el detector, pasito a paso hacia el frente. */
  private roam(h: Hand, s: MineSite, f: MineField, dt: number): void {
    const m = h.m
    const end = this.face(s, f) - s.side * P.zone[0]
    if ((end - m.x) * m.face <= 0) return
    m.x += m.face * 7 * dt
    m.walked += 7 * dt
  }

  /** La vagoneta: se empuja llena hasta el montacargas, se vacía y se devuelve al tajo. */
  private cart(h: Hand, s: MineSite, dt: number): void {
    const f = s.field
    if (!f) return
    const m = h.m
    const cart = s.cart
    // Ya hay cable: a otra cosa.
    if (s.roped) {
      h.task = 'none'
      m.speed = 0
      return
    }
    const goal = h.stage === 'in' ? this.face(s, f) - s.side * P.cart : s.side * (MINE.lift.halfW + MINE.cart.w / 2 + 8)
    const dir = goal >= cart.x ? 1 : -1
    if (h.stage === 'dump') {
      m.span = 3
      act(m, 'stow')
      if (m.clock < 1.6) return
      if (cart.load > 0) s.unload()
      if (m.clock < 3) return
      h.stage = 'in'
      h.arrived = false
      return
    }
    if (Math.abs(goal - cart.x) < 4) {
      if (h.stage === 'out') {
        h.stage = 'dump'
        m.clock = 0
        act(m, 'idle')
        return
      }
      h.task = 'none'
      m.speed = 0
      return
    }
    const hold = cart.x - dir * MINE.cart.reach - dir * 12
    if (!h.arrived) {
      h.toX = hold
      h.toZ = 1
      h.look = dir
      if (!stride(h, dt)) return
      m.speed = 0
    }
    // Arranca despacio y frena al llegar.
    const v = Math.min(MINE.cart.push, Math.sqrt(2 * 30 * Math.abs(goal - cart.x)) + 2)
    m.speed = dir * Math.min(v, Math.abs(m.speed) + 26 * dt)
    const step = m.speed * dt
    cart.x += step
    cart.rolled += step
    m.x = cart.x - dir * (MINE.cart.reach + 12)
    m.walked += Math.abs(step)
    act(m, 'push')
  }

  // ---------------------------------------------------------------- moverse

  /** Pone rumbo a (x, z), sin salirse de lo abierto. */
  private head(h: Hand, x: number, z: number, s: MineSite, f: MineField): void {
    const g = s.gallery
    h.toX = Math.max((f.west[g] ?? 0) * T - T / 2 + 14, Math.min((f.east[g] ?? 0) * T + T / 2 - 14, x))
    h.toZ = z
    h.arrived = Math.abs(h.toX - h.m.x) < 3
  }

  private face(s: MineSite, f: MineField): number {
    return s.side === 1 ? (f.east[s.gallery] ?? 0) * T + T / 2 : (f.west[s.gallery] ?? 0) * T - T / 2
  }

  private range(r: readonly [number, number]): number {
    return r[0] + this.rng() * (r[1] - r[0])
  }
}
