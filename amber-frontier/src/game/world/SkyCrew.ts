import { RELAY, SKY, ZIPLINE } from '../config'
import { SPECIALIST_IDS, type SpecialistId } from '../SpecialistSystem'
import { mulberry } from './AtlasSystem'
import { CrewMember, type CrewMove } from './CrewStage'
import { act, byDepth, stride, type Stride } from './Hands'
import { cableAt, type Cable } from './Heights'
import type { SkyFind } from './Sky'

/**
 * El equipo en los pilares: quien va delante cruza el vacío en ala delta con la primera cuerda; otros arman el puente
 * tabla a tabla, avanzando sobre lo que ya está puesto, o levantan las torres de un canopy y tensan el cable; al otro lado unos estudian lo que hay y otros miran el paisaje,
 * hacen fotos, dibujan o descansan al borde. Pasean, no corren.
 */
type Task = 'none' | 'glide' | 'fly' | 'far' | 'build' | 'survey' | 'spare' | 'board' | 'ride' | 'rest'
/** De camino, ante un canopy: ir hasta la torre, engancharse o cruzar colgado. */
type Via = 'none' | 'walk' | 'clip' | 'slide'

/** Qué toca ahora: cruzar, tender el puente o estudiar lo que hay en la cima. */
export type SkyJob = 'glide' | 'build' | 'survey' | 'rest'

/** Lo que la visita (`SkyVisit`) le cuenta al equipo y lo que el equipo hace en ella. */
export interface SkySite {
  readonly job: SkyJob
  /** Borde de este lado y del otro, y hacia dónde se avanza. */
  readonly edge: number
  readonly across: number
  readonly dir: 1 | -1
  /** Hasta dónde se puede pisar ya del puente que se está armando. */
  readonly tip: number
  /** Cima en la que están: centro, medio ancho, qué hay y dónde. */
  readonly peakX: number
  readonly half: number
  readonly find: SkyFind
  readonly spot: number
  /** Puerta del helicóptero, y si ya están recogiendo. */
  readonly door: number
  readonly gathering: boolean
  /** Px a cada lado de lo que pasa en los que se ve a quien descansa. */
  readonly span: number
  /** (L5·18) El primer canopy que hay que pasar para ir de un punto a otro; alguien se cuelga de él y alguien se suelta. */
  cableBetween(from: number, to: number): Cable | null
  hook(x: number): void
  unhook(x: number): void
  /** (L5·19) s de descanso que quedan en el refugio, y dónde está. */
  readonly resting: number
  readonly shelterX: number
  /** ¿Ha quedado al otro lado de un puente a medias? */
  cutOff(x: number): boolean
  /** Alguien ha saltado con la cuerda; alguien trabaja `n` s en lo que toca. */
  takeoff(m: CrewMember): void
  labour(job: 'build' | 'survey', seconds: number, x: number): void
}

class Hand implements Stride {
  readonly m: CrewMember
  task: Task = 'none'
  move: CrewMove = 'idle'
  toX = 0
  toZ = 0
  look: 1 | -1 = 1
  arrived = false
  left = 0
  lag = 0
  glad = 0
  step = 0
  /** Puesto que ocupa en la obra o alrededor del hallazgo. */
  post = 0
  /** s hasta poder descansar otra vez. */
  fresh = 0
  /** ¿Ha bajado ya del helicóptero? */
  out = false
  /** Cruce en curso: por qué cable, hacia dónde, el camino hasta la torre, s que faltan para estar enganchado y lo que ya cuelga (0–1). */
  via: Via = 'none'
  cable: Cable | null = null
  dir: 1 | -1 = 1
  readonly path: Stride
  clip = 0
  lift = 0

  constructor(id: SpecialistId, slot: number) {
    this.m = new CrewMember(id, slot)
    this.m.aboard = true
    this.path = { m: this.m, toX: 0, toZ: -2, look: 1, arrived: false }
  }
}

type Spare = readonly [move: CrewMove, from: number, to: number]
/** Lo que hace cada cual cuando no hace falta: mirar, medir, dibujar, retratar y descansar. */
const DECK: Readonly<Record<SpecialistId, readonly Spare[]>> = {
  tracker: [['point', 6, 9], ['map', 10, 15], ['inspect', 9, 13], ['drink', 4.6, 5.2], ['sit', 12, 17], ['wave', 4, 6]],
  vet: [['note', 9, 13], ['inspect', 9, 13], ['drink', 4.6, 5.2], ['sit', 12, 17], ['measure', 9, 12]],
  photographer: [['snap', 10, 15], ['work', 8, 12], ['snap', 9, 13], ['drink', 4.6, 5.2], ['sit', 11, 16], ['point', 6, 9]],
  paleontologist: [['inspect', 9, 14], ['note', 9, 13], ['sit', 12, 17], ['drink', 4.6, 5.2], ['map', 9, 13]],
  ranger: [['map', 10, 14], ['point', 6, 9], ['drink', 4.6, 5.2], ['measure', 9, 13], ['sit', 12, 17]],
  engineer: [['measure', 9, 13], ['work', 9, 13], ['drink', 4.6, 5.2], ['note', 8, 12], ['sit', 11, 16]],
}
/** (L5·19) En el refugio: sentarse, algo caliente, beber y charlar. */
const BREAK: readonly [Spare, ...Spare[]] = [['sit', 14, 20], ['pour', 9, 13], ['chat', 9, 13], ['sit', 13, 18], ['drink', 4.6, 5.2], ['stretch', 5, 7]]
/** Cómo se trabaja en cada hallazgo, por puestos: gesto, px desde el centro y hacia qué lado del mundo queda más cerca. */
type Post = readonly [move: CrewMove, dx: number, z: number]
const POSTS: Readonly<Record<SkyFind, readonly Post[]>> = {
  nest: [['snap', -88, 3], ['note', 78, 2], ['feed', -46, 4], ['inspect', 48, 4], ['brush', 14, 5], ['measure', -20, 5]],
  fossil: [['brush', -40, 3], ['plaster', 34, 4], ['note', -82, 2], ['measure', 78, 3], ['brush', 4, 5], ['snap', 110, 3]],
  grove: [['sift', -44, 3], ['work', 40, 2], ['stow', 86, 4], ['inspect', -84, 3], ['stake', 10, 5], ['note', 112, 3]],
  ruin: [['work', -36, 2], ['note', 44, 3], ['inspect', -80, 3], ['snap', 96, 3], ['measure', 12, 5], ['work', 72, 4]],
  spring: [['pour', -50, 4], ['sift', 46, 4], ['drink', -90, 2], ['note', 90, 2], ['inspect', 12, 5], ['snap', 118, 3]],
  geode: [['dig', -42, 2], ['brush', 38, 4], ['inspect', -86, 3], ['note', 84, 2], ['dig', 66, 4], ['snap', 118, 3]],
  beacon: [['work', -30, 2], ['stake', 34, 4], ['measure', -78, 3], ['note', 82, 2], ['shovel', 8, 5], ['point', 112, 3]],
  summit: [['inspect', -54, 3], ['note', 60, 3], ['brush', -20, 5], ['measure', 96, 2], ['snap', -108, 3], ['brush', 30, 5]],
  camp: [['stake', -58, 3], ['work', 60, 3], ['stake', 20, 5], ['stow', -92, 4], ['note', 100, 2], ['measure', -24, 5]],
}
/** Trabajo que rinde de verdad quien sabe de eso. */
const KNACK: Readonly<Partial<Record<SkyFind | 'build', SpecialistId>>> = { nest: 'photographer', fossil: 'paleontologist', grove: 'ranger', spring: 'vet', geode: 'paleontologist', ruin: 'tracker', beacon: 'engineer', build: 'engineer' }

export class SkyCrew {
  private readonly hands: readonly Hand[] = SPECIALIST_IDS.map((id, i) => new Hand(id, i))
  readonly members: readonly CrewMember[] = this.hands.map((h) => h.m)
  readonly depth: CrewMember[] = [...this.members]
  private readonly rng = mulberry(0x71c3)
  /** Todos, con el cable del que cuelgan (si cuelgan de alguno). */
  get riders(): readonly { readonly m: CrewMember; readonly cable: Cable | null }[] {
    return this.hands
  }
  /** Quien vuela con la cuerda. */
  flyer: CrewMember | null = null

  private hand(id: SpecialistId): Hand | undefined {
    return this.hands.find((h) => h.m.id === id)
  }

  clear(): void {
    for (const h of this.hands) {
      h.task = 'none'
      h.m.aboard = true
      h.out = false
      this.drop(h)
    }
    this.flyer = null
  }

  /** Se suelta del cable, o deja de ir hacia él. */
  private drop(h: Hand): void {
    h.via = 'none'
    h.cable = null
    h.m.hung = false
    h.m.rise = 0
  }

  /** Sube al helicóptero: se le ve por la ventanilla. */
  seat(id: SpecialistId): void {
    const h = this.hand(id)
    if (!h) return
    h.task = 'ride'
    h.m.aboard = true
    h.out = false
    this.drop(h)
  }
  leave(id: SpecialistId): void {
    const h = this.hand(id)
    if (h) h.task = 'none'
  }
  isSeated(id: SpecialistId): boolean {
    return this.hand(id)?.task === 'ride'
  }
  get seated(): number {
    let n = 0
    for (const h of this.hands) if (h.task === 'ride') n++
    return n
  }

  /** Han aterrizado: bajan de uno en uno por la puerta. */
  alight(door: number): void {
    let i = 0
    for (const h of this.hands) {
      if (h.task !== 'ride') continue
      const m = h.m
      h.task = 'none'
      h.out = true
      h.lag = 0.8 + 0.85 * i++
      m.x = door
      m.z = 2
      m.speed = m.spin = 0
      m.face = 1
      act(m, 'idle')
    }
  }

  /** Al final se quedan: quien iba hacia el helicóptero vuelve a lo suyo. */
  recall(): void {
    for (const h of this.hands) if (h.task === 'board' || h.task === 'glide') h.task = 'none'
  }

  cheer(seconds: number): void {
    for (const h of this.hands) if (!h.m.aboard && h.arrived && h.task !== 'board' && h.task !== 'fly' && h.via === 'none') h.glad = seconds
  }

  /** Cambia lo que toca: todos dejan lo que hacían (salvo quien vuela), cada uno a su ritmo. */
  retask(): void {
    let i = 0
    for (const h of this.hands) {
      if (h.task === 'ride' || h.task === 'fly' || h.task === 'board') continue
      h.task = 'none'
      if (!h.m.aboard) h.lag = Math.max(h.lag, 0.5 * i++ * (0.6 + this.rng() * 0.8))
    }
  }

  /** ¿Se ha sentado ya alguien en el refugio? */
  get lounging(): boolean {
    for (const h of this.hands) if (!h.m.aboard && h.task === 'rest' && h.arrived) return true
    return false
  }

  /** Quien volaba ha llegado al otro lado. */
  land(): void {
    const h = this.hands.find((q) => q.m === this.flyer)
    this.flyer = null
    if (!h) return
    h.task = 'far'
    h.arrived = true
    h.toX = h.m.x
    h.left = 0
    act(h.m, 'idle')
  }

  update(dt: number, s: SkySite): void {
    for (const h of this.hands) {
      const m = h.m
      if (h.task === 'ride') continue
      // Los que aún no han salido por la puerta.
      if (m.aboard) {
        if (!h.out || (h.lag -= dt) > 0) continue
        h.lag = 0
        m.aboard = false
      }
      if (m.spin > 0) m.spin = Math.max(0, m.spin - dt)
      m.clock += dt
      if (h.fresh > 0) h.fresh -= dt
      if (h.task === 'fly') continue
      if (h.via === 'slide') {
        this.slide(h, s, dt)
        continue
      }
      if (h.glad > 0) {
        h.glad -= dt
        act(m, h.glad > 0 ? 'cheer' : 'idle')
        continue
      }
      if (s.gathering && h.task !== 'board' && !(h.task === 'glide' && s.cutOff(m.x))) {
        h.arrived = false
        h.lag = h.m.slot * 0.35
        // Quien está al otro lado de un puente a medias vuelve como fue: volando.
        const far = s.cutOff(m.x)
        h.task = far ? 'glide' : 'board'
        h.toX = far ? s.across + s.dir * 16 : s.door
        h.toZ = 1
        h.look = far ? (s.dir === 1 ? -1 : 1) : 1
        h.left = 0.8
        h.move = 'stake'
      }
      if (h.lag > 0) {
        h.lag -= dt
        if (h.arrived || h.task === 'none') act(m, 'idle')
        continue
      }
      if (h.task === 'none') this.next(h, s)
      // Quien arma el puente va avanzando con él.
      if (h.task === 'build') this.follow(h, s)
      if (!h.arrived && this.cross(h, s, dt)) continue
      if (stride(h, dt)) this.work(h, s, dt)
    }
    byDepth(this.depth)
  }

  // ---------------------------------------------------------------- qué hacer

  private busy(task: Task, not: Hand): number {
    let n = 0
    for (const h of this.hands) if (h !== not && h.task === task && !h.m.aboard) n++
    return n
  }

  private free(task: Task, not: Hand, many: number): number {
    for (let p = 0; p < many; p++) if (!this.hands.some((h) => h !== not && !h.m.aboard && h.task === task && h.post === p)) return p
    return -1
  }

  private next(h: Hand, s: SkySite): void {
    h.arrived = false
    h.m.clock = 0
    if (s.gathering) return
    if (s.resting > 0 && !s.cutOff(h.m.x)) {
      const [move, from, to] = BREAK[(h.m.slot + h.step++) % BREAK.length] ?? BREAK[0]
      h.task = 'rest'
      h.move = move
      h.left = from + this.rng() * (to - from)
      h.toX = s.shelterX + (RELAY.seats[h.m.slot] ?? 0)
      h.toZ = h.m.slot % 2 === 0 ? -5 : 4
      h.look = h.m.slot % 2 === 0 ? 1 : -1
      return
    }
    // Quien se ha quedado al otro lado del vacío trabaja allí hasta que haya puente.
    if (s.cutOff(h.m.x)) {
      h.task = 'far'
      h.toX = s.across + s.dir * (16 + h.m.slot * 5)
      h.toZ = 2
      h.look = s.dir === 1 ? -1 : 1
      h.left = 9 + this.rng() * 8
      h.move = h.step++ % 2 === 0 ? 'stake' : 'work'
      return
    }
    if (s.job === 'glide' && this.flyer === null && this.busy('glide', h) === 0 && this.nearest(h, s.edge)) {
      h.task = 'glide'
      h.toX = s.edge - s.dir * 16
      h.toZ = 2
      h.look = s.dir
      h.left = SKY.glide.ready
      h.move = 'stake'
      return
    }
    if (s.job === 'build' && h.fresh <= 0) {
      const p = this.free('build', h, SKY.builders)
      if (p >= 0) {
        h.task = 'build'
        h.post = p
        h.left = 16 + this.rng() * 14
        h.move = p === 0 ? 'stake' : p === 1 ? 'work' : 'stow'
        this.follow(h, s)
        return
      }
    }
    if (s.job === 'survey' && h.fresh <= 0) {
      const posts = POSTS[s.find]
      const p = this.free('survey', h, SKY.hands)
      const at = p < 0 ? undefined : posts[(p + (h.step % 2) * 2) % posts.length] ?? posts[0]
      if (at) {
        h.task = 'survey'
        h.post = p
        h.step++
        h.move = at[0]
        h.toX = this.within(s, s.spot + at[1])
        h.toZ = at[2]
        h.look = at[1] > 0 ? -1 : 1
        h.left = 15 + this.rng() * 13
        return
      }
    }
    this.rest(h, s)
  }

  /** x de quien está más cerca de un punto, de los que ya han bajado del helicóptero (null si no hay nadie). */
  nearestTo(x: number): number | null {
    let best: number | null = null
    for (const m of this.members) if (!m.aboard && (best === null || Math.abs(m.x - x) < Math.abs(best - x))) best = m.x
    return best
  }

  /** ¿Es quien está más cerca del borde, de los que ya andan por la cima? */
  private nearest(h: Hand, x: number): boolean {
    const d = Math.abs(h.m.x - x)
    for (const q of this.hands) if (q !== h && !q.m.aboard && q.task !== 'ride' && q.task !== 'far' && Math.abs(q.m.x - x) < d - 1) return false
    return true
  }

  /** Un rato para lo suyo, por la cima: cerca de lo que pasa, pero sin amontonarse. */
  private rest(h: Hand, s: SkySite): void {
    const deck = DECK[h.m.id]
    const [move, from, to] = deck[h.step++ % deck.length] ?? ['idle', 4, 6]
    h.task = 'spare'
    h.move = move
    h.left = from + this.rng() * (to - from)
    const wide = Math.min(250, s.span)
    const focus = s.job === 'survey' ? s.spot : s.edge - s.dir * Math.min(120, s.span / 2)
    let best = focus
    let room = -1
    for (let k = 0; k < 4; k++) {
      const x = this.within(s, focus + (this.rng() * 2 - 1) * wide)
      let air = 400
      for (const q of this.hands) if (q !== h && !q.m.aboard) air = Math.min(air, Math.abs((q.arrived ? q.m.x : q.toX) - x))
      if (air <= room) continue
      room = air
      best = x
    }
    h.toX = best
    h.toZ = this.rng() < 0.5 ? -4 : 4
    // Hacia el vacío o hacia lo que hacen los demás.
    h.look = this.rng() < 0.5 ? s.dir : focus > best ? 1 : -1
  }

  private within(s: SkySite, x: number): number {
    return Math.max(s.peakX - s.half + 22, Math.min(s.peakX + s.half - 22, x))
  }

  private follow(h: Hand, s: SkySite): void {
    const x = h.post === 0 ? s.tip - s.dir * 13 : h.post === 1 ? s.tip - s.dir * 44 : s.edge - s.dir * (34 + h.post * 14)
    if (Math.abs(x - h.toX) > 7) {
      h.toX = x
      h.arrived = false
    }
    h.toZ = h.post === 1 ? 4 : 1
    h.look = s.dir
  }

  // ---------------------------------------------------------------- por el canopy

  /** Con un canopy de por medio: va a la torre, espera su turno y se engancha. Devuelve true mientras esté en ello. */
  private cross(h: Hand, s: SkySite, dt: number): boolean {
    const m = h.m
    const q = s.cableBetween(m.x, h.toX)
    if (!q) {
      if (h.via !== 'none') this.drop(h)
      return false
    }
    const dir = h.toX > m.x ? 1 : -1
    if (h.cable !== q || h.dir !== dir || h.via === 'none') {
      h.via = 'walk'
      h.cable = q
      h.dir = dir
      h.path.arrived = false
    }
    const tower = dir === 1 ? q.west : q.east
    if (h.via === 'walk') {
      // Hacen cola en el orden en que llegan.
      let rank = 0
      const d = Math.abs(m.x - tower)
      for (const o of this.hands) {
        if (o === h || o.m.aboard || o.cable !== q || o.dir !== dir || (o.via !== 'walk' && o.via !== 'clip')) continue
        const e = Math.abs(o.m.x - tower)
        if (o.via === 'clip' || e < d - 0.5 || (e < d + 0.5 && o.m.slot < m.slot)) rank++
      }
      const to = tower - dir * rank * ZIPLINE.queue
      if (Math.abs(to - h.path.toX) > 3) {
        h.path.toX = to
        h.path.arrived = false
      }
      h.path.look = dir
      if (!stride(h.path, dt)) return true
      act(m, 'idle')
      if (rank > 0) return true
      h.via = 'clip'
      h.clip = ZIPLINE.clip
    }
    if ((h.clip -= dt) > 0) {
      act(m, 'light')
      m.span = 1.4
      return true
    }
    // Uno detrás de otro, y nunca dos de frente.
    for (const o of this.hands) if (o.via === 'slide' && o.cable === q && (o.dir !== dir || Math.abs(o.m.x - tower) < ZIPLINE.apart)) {
      act(m, 'idle')
      return true
    }
    h.via = 'slide'
    h.lift = 0
    m.face = dir
    m.spin = m.speed = 0
    m.hung = true
    act(m, 'hang')
    s.hook(m.x)
    return true
  }

  /** Colgado del cable: coge velocidad, frena al llegar y se suelta en la otra torre. */
  private slide(h: Hand, s: SkySite, dt: number): void {
    const m = h.m
    const q = h.cable
    if (!q) {
      this.drop(h)
      return
    }
    const left = Math.max(0, ((h.dir === 1 ? q.east : q.west) - m.x) * h.dir)
    const v = Math.min(ZIPLINE.speed, Math.abs(m.speed) + ZIPLINE.accel * dt, Math.sqrt(2 * ZIPLINE.accel * left) + 6)
    m.speed = h.dir * v
    m.x += h.dir * Math.min(left, v * dt)
    act(m, 'hang')
    // Los pies se despegan del suelo al colgarse y vuelven a él al llegar, sin saltos.
    h.lift = Math.min(1, h.lift + dt / 0.7)
    m.rise = (cableAt(q, m.x + h.dir * ZIPLINE.grip) - ZIPLINE.hang) * Math.min(h.lift, left / ZIPLINE.stand)
    if (left > 0.6) return
    m.speed = 0
    this.drop(h)
    h.arrived = false
    h.lag = Math.max(h.lag, 0.3)
    act(m, 'idle')
    s.unhook(m.x)
  }

  // ---------------------------------------------------------------- hacerlo

  private work(h: Hand, s: SkySite, dt: number): void {
    const m = h.m
    h.left -= dt
    switch (h.task) {
      case 'board':
        this.seat(m.id)
        return
      case 'glide':
        act(m, h.move)
        if (h.left > 0) return
        if ((s.job !== 'glide' && !s.gathering) || this.flyer !== null) {
          if (!s.gathering) h.task = 'none'
          return
        }
        h.task = 'fly'
        this.flyer = m
        act(m, 'glide')
        s.takeoff(m)
        return
      case 'build':
        if (s.job !== 'build') {
          h.task = 'none'
          return
        }
        act(m, h.move)
        m.span = 3
        s.labour('build', dt * (KNACK.build === m.id ? 1.25 : 1), m.x)
        break
      case 'far':
        act(m, h.move)
        if (s.job === 'build') s.labour('build', dt * 0.6, m.x)
        break
      case 'survey':
        if (s.job !== 'survey') {
          h.task = 'none'
          return
        }
        act(m, h.move)
        m.span = 2.6
        s.labour('survey', dt * (KNACK[s.find] === m.id ? 1.25 : 1), m.x)
        break
      default:
        act(m, h.move)
    }
    if (h.left > 0) return
    // Tras un turno de trabajo, un respiro.
    if (h.task === 'build' || h.task === 'survey') h.fresh = 9 + this.rng() * 8
    h.task = 'none'
    h.lag = this.rng() * 0.8
  }
}
