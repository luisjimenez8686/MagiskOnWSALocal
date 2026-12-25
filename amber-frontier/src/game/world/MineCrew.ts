import { CREW_STAGE as CS, MINE } from '../config'
import { SPECIALIST_IDS, type SpecialistId } from '../SpecialistSystem'
import { mulberry } from './AtlasSystem'
import { CrewMember, type CrewMove } from './CrewStage'
import { colOf, floorRow, mineIndex, rowOf, topRow, type MineField } from './Mine'

/**
 * El equipo bajo tierra: dos pican en el frente, alguien palea hacia la vagoneta, otro la lleva hasta el ascensor, y los
 * demás entiban, cuelgan antorchas, limpian huesos, dibujan, hacen fotos o descansan. Se relevan: nadie pica todo el
 * rato. A diferencia de la superficie, aquí el trabajo es de verdad: cada golpe de pico cuenta.
 */
type Task = 'none' | 'dig' | 'shovel' | 'cart' | 'torch' | 'frame' | 'brush' | 'spare' | 'board' | 'ride'

/** Lo que la visita (`MineVisit`) le cuenta al equipo y lo que el equipo hace en ella. */
export interface MineSite {
  readonly field: MineField | null
  readonly gallery: number
  readonly side: 1 | -1
  readonly gathering: boolean
  readonly marks: readonly number[]
  readonly cart: MineCart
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
}

export interface MineCart {
  x: number
  load: number
  /** px que ha rodado, para girar las ruedas. */
  rolled: number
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
/** Puestos en la jaula del ascensor: px desde su centro y fondo. */
const CAGE: readonly (readonly [number, number])[] = [[-38, -4], [-23, 3], [-7, -5], [9, 2], [24, -4], [38, 3]]
const T = MINE.tile
const P = MINE.posts

export class MineCrew {
  private readonly hands: readonly Hand[] = SPECIALIST_IDS.map((id, i) => new Hand(id, i))
  readonly members: readonly CrewMember[] = this.hands.map((h) => h.m)
  readonly depth: CrewMember[] = [...this.members]
  private readonly rng = mulberry(0x3d1b)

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
    this.act(m, 'idle')
    m.clock = this.rng() * 4
    h.task = 'ride'
    h.arrived = true
    this.sort()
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
    for (const h of this.hands) if (h.arrived && h.task !== 'ride' && h.task !== 'board') h.glad = seconds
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
      if (h.task === 'ride') continue
      if (h.glad > 0) {
        h.glad -= dt
        this.act(m, h.glad > 0 ? 'cheer' : 'idle')
        continue
      }
      if (s.gathering && h.task !== 'board') this.toCage(h)
      if (h.lag > 0) {
        h.lag -= dt
        continue
      }
      if (h.task === 'none') this.next(h, s, f)
      if (h.task === 'cart') this.cart(h, s, dt)
      else if (this.go(h, dt)) this.work(h, s, f, dt)
    }
    this.sort()
  }

  // ---------------------------------------------------------------- qué hacer

  private next(h: Hand, s: MineSite, f: MineField): void {
    let digging = 0
    let shovel = false
    let cart = false
    let builder = false
    let brush = false
    for (const q of this.hands) {
      if (q.m.aboard || q === h) continue
      if (q.task === 'dig') digging++
      else if (q.task === 'shovel') shovel = true
      else if (q.task === 'cart') cart = true
      else if (q.task === 'torch' || q.task === 'frame') builder = true
      else if (q.task === 'brush') brush = true
    }
    h.arrived = false
    const need = s.marks.length > 0 ? MINE.diggersBusy : MINE.diggers
    if (digging < need && (h.rest <= 0 || digging === 0) && this.aim(h, s, f)) {
      h.task = 'dig'
      h.left = this.range(MINE.shift)
      return
    }
    const base = this.face(s, f) - s.side * P.cart
    if (!cart && (s.cart.load >= MINE.cart.room || (base - s.cart.x) * s.side > 44)) {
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
    if (!shovel && s.rubble >= 2 && s.cart.load < MINE.cart.room && !cart) {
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
    let best = face - s.side * P.zone[0]
    let score = -Infinity
    for (let k = 0; k < 7; k++) {
      const x = face - s.side * (P.zone[0] + this.rng() * (P.zone[1] - P.zone[0]))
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
    for (const q of this.hands) if (q !== h && q.task === 'dig' && q.tile === i) return true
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
  }

  // ---------------------------------------------------------------- hacerlo

  private work(h: Hand, s: MineSite, f: MineField, dt: number): void {
    const m = h.m
    h.left -= dt
    switch (h.task) {
      case 'board':
        h.task = 'ride'
        m.speed = 0
        this.act(m, 'idle')
        return
      case 'dig': {
        if (f.isle.dug[h.tile] === 1 || h.tile < 0) {
          // La siguiente, sin perder el compás si se puede picar desde aquí.
          if (h.left <= 0 || !this.aim(h, s, f)) this.tire(h)
          return
        }
        this.act(m, h.move)
        const { secs, hit } = MINE.swing
        const was = Math.floor((m.clock - dt) / secs - hit)
        if (Math.floor(m.clock / secs - hit) > was) {
          s.strike(h.tile, (MINE.knack[m.id] ?? 1))
          if (h.left <= 0) this.tire(h)
        }
        return
      }
      case 'shovel': {
        this.act(m, 'shovel')
        const secs = 3.6
        if (Math.floor(m.clock / secs - 0.6) > Math.floor((m.clock - dt) / secs - 0.6) && s.rubble > 0 && s.cart.load < MINE.cart.room) {
          s.rubble--
          s.cart.load++
        }
        // Si la vagoneta se ha llenado o se ha movido, a otra cosa.
        if (h.left <= 0 || s.cart.load >= MINE.cart.room || s.rubble <= 0 || Math.abs(m.x - s.cart.x) > P.cart) this.tire(h)
        return
      }
      case 'torch': case 'frame':
        m.span = 2.2
        this.act(m, h.move)
        if (h.left > 0) return
        s.build(h.task, h.tile)
        h.task = 'none'
        h.lag = 0.3
        return
      default:
        this.act(m, h.move)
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
    const goal = h.stage === 'in' ? this.face(s, f) - s.side * P.cart : s.side * (MINE.lift.halfW + MINE.cart.w / 2 + 8)
    const dir = goal >= cart.x ? 1 : -1
    if (h.stage === 'dump') {
      m.span = 3
      this.act(m, 'stow')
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
        this.act(m, 'idle')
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
      if (!this.go(h, dt)) return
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
    this.act(m, 'push')
  }

  // ---------------------------------------------------------------- moverse

  /** Pone rumbo a (x, z), sin salirse de lo abierto. */
  private head(h: Hand, x: number, z: number, s: MineSite, f: MineField): void {
    const g = s.gallery
    h.toX = Math.max((f.west[g] ?? 0) * T - T / 2 + 14, Math.min((f.east[g] ?? 0) * T + T / 2 - 14, x))
    h.toZ = z
    h.arrived = Math.abs(h.toX - h.m.x) < 3
  }

  /** Un paso hacia su sitio. Devuelve true cuando está en él y mirando a donde toca. */
  private go(h: Hand, dt: number): boolean {
    const m = h.m
    const dx = h.toX - m.x
    const far = Math.abs(dx)
    // Se cruzan por carriles distintos: hacia el este por detrás, hacia el oeste por delante.
    const lane = far > 46 ? (dx > 0 ? CS.back + 1 : CS.front + 1) : h.toZ
    m.z += Math.max(-CS.depthSpeed * dt, Math.min(CS.depthSpeed * dt, lane - m.z))
    if (h.arrived || far < 1.5) {
      h.arrived = true
      m.speed = 0
      if (m.face !== h.look) this.turn(m, h.look)
      if (m.spin > 0) {
        this.act(m, 'idle')
        return false
      }
      return true
    }
    const dir = dx > 0 ? 1 : -1
    if (m.face !== dir && far > 11) this.turn(m, dir)
    if (m.spin > 0) {
      m.speed = 0
      this.act(m, 'idle')
      return false
    }
    const top = far > 520 ? CS.hike : far > 170 ? CS.stride : CS.walk
    const v = Math.min(top, Math.abs(m.speed) + CS.accel * dt, Math.sqrt(2 * CS.brake * far) + 3)
    m.speed = dir * v
    const step = Math.min(far, v * dt)
    m.x += dir * step
    m.walked += step * (dir === m.face ? 1 : -1)
    this.act(m, v > CS.hikeOn ? 'hike' : 'walk')
    return false
  }

  private turn(m: CrewMember, dir: 1 | -1): void {
    if (m.face === dir) return
    m.face = dir
    m.spin = CS.turn - m.spin
  }

  private act(m: CrewMember, move: CrewMove): void {
    if (m.move === move) return
    m.move = move
    m.clock = 0
  }

  private face(s: MineSite, f: MineField): number {
    return s.side === 1 ? (f.east[s.gallery] ?? 0) * T + T / 2 : (f.west[s.gallery] ?? 0) * T - T / 2
  }

  private range(r: readonly [number, number]): number {
    return r[0] + this.rng() * (r[1] - r[0])
  }

  private sort(): void {
    const d = this.depth
    for (let i = 1; i < d.length; i++) {
      const a = d[i]
      if (!a) continue
      let j = i - 1
      for (; j >= 0 && (d[j]?.z ?? 0) > a.z; j--) d[j + 1] = d[j] as CrewMember
      d[j + 1] = a
    }
  }
}
