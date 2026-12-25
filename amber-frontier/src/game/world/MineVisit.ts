import { MINE } from '../config'
import type { SkeletonId } from '../sanctuary/Lab'
import type { SpecialistId } from '../SpecialistSystem'
import type { PlayableBiomeId } from './biomes'
import type { CrewStage } from './CrewStage'
import { mineLevel } from './Levels'
import { MineCrew, type MineCart, type MineSite } from './MineCrew'
import { AMBER_VEIN, BONE, colAt, colOf, floorRow, floorY, galleryOf, inMine, MineField, mineIndex, newMineIsle, ORE, rowOf, topRow, type CaveKind, type MineState } from './Mine'
import type { MineralId } from './Minerals'
import { MineView } from './MineView'

/**
 * Una bajada a la mina de la isla: suben a la jaula en la bocamina, baja el ascensor, trabajan en una galería y, cuando
 * toca (o cuando se les manda), recogen y vuelven a subir. Mientras, la expedición espera arriba. Lógica pura: lo que
 * encuentran sale por `out` y `GameWorld` lo paga y lo celebra.
 */
export type MinePhase = 'off' | 'board' | 'ride' | 'work' | 'gather' | 'out'

export type MineEvent =
  | { type: 'hit'; x: number; y: number; what: number; rock: number }
  | { type: 'dug'; x: number; y: number; what: number; rock: number; gallery: number }
  | { type: 'ore'; x: number; y: number; id: MineralId; gallery: number }
  | { type: 'skeleton'; x: number; y: number; id: SkeletonId; gallery: number }
  | { type: 'cave'; x: number; y: number; kind: CaveKind; gallery: number }
  | { type: 'torch' | 'frame' | 'cart'; x: number; y: number }
  | { type: 'deeper'; gallery: number }
  | { type: 'spent' }
  | { type: 'lift'; stage: 'start' | 'stop' }

const T = MINE.tile
/** Al llegar abajo el suelo de la jaula queda a ras del de la galería. */
const near = (a: number, b: number): boolean => Math.abs(a - b) < 0.5

export class MineVisit implements MineSite {
  readonly crew = new MineCrew()
  readonly view = new MineView()
  readonly out: MineEvent[] = []
  field: MineField | null = null
  phase: MinePhase = 'off'
  /** Galería en la que están (o a la que bajan) y a dónde va el ascensor después: −1 = arriba. */
  gallery = 0
  private to = 0
  side: 1 | -1 = 1
  /** Suelo de la jaula: px bajo tierra, y su velocidad. */
  liftY = 0
  private liftV = 0
  readonly cart: MineCart = { x: 0, load: 0, rolled: 0 }
  rubble = 0
  /** Casillas que ha señalado el jugador, por orden. */
  readonly marks: number[] = []
  /** La ha pedido el jugador: se quedan hasta que diga (o hasta que lleve un buen rato sin tocar nada). */
  manual = false
  /** s dentro, s desde que llegaron a este nivel, s en esta fase y s que faltan para subir solos. */
  time = 0
  here = 0
  private t = 0
  left = 0
  /** Pasa a la galería que se acaba de abrir dentro de estos s (0 = nada pendiente). */
  private moving = 0
  private lastTap = 0
  /** Sitio de la bocamina en la ventana al bajar: al volver, la vista tiene que estar ahí. */
  private mouthX = 0
  private width = 1280

  constructor(private state: MineState) {}

  /** Otra partida: nadie dentro. */
  load(state: MineState): void {
    this.state = state
    this.stop()
    this.field = null
  }

  /** Nivel por el que van, como en el indicador de un ascensor: 0 = la superficie, −1 = la primera galería. Va contando mientras baja la jaula. */
  get level(): number {
    if (this.phase === 'off' || this.phase === 'board' || this.phase === 'out') return 0
    if (this.phase !== 'ride') return mineLevel(this.gallery)
    if (this.liftY < floorY(0) / 2) return 0
    return mineLevel(Math.max(0, Math.min(MINE.galleries - 1, Math.round((this.liftY - floorY(0)) / (MINE.pitch * T)))))
  }

  /** ¿Hay alguien dentro o subiendo a la jaula? */
  get on(): boolean {
    return this.phase !== 'off'
  }
  /** ¿Se ve ya (algo de) el subsuelo? */
  get below(): boolean {
    return this.phase !== 'off' && this.view.y > 0
  }
  get gathering(): boolean {
    return this.phase === 'gather'
  }
  /** Quieren subir (o ya están subiendo). */
  get leaving(): boolean {
    return this.phase === 'out' || ((this.phase === 'gather' || this.phase === 'ride') && this.to < 0)
  }

  /** El terreno de una isla: lo excavado en ella, o una mina por estrenar. */
  fieldOf(biome: PlayableBiomeId, seed: number): MineField {
    let isle = this.state.islands[biome]
    if (!isle || isle.seed !== seed) this.state.islands[biome] = isle = newMineIsle(seed)
    if (!this.field || this.field.biome !== biome || this.field.isle !== isle) this.field = new MineField(biome, isle)
    return this.field
  }

  /** Empieza a subir gente a la jaula. `mouthX`: dónde está la bocamina en la ventana; `goal`: galería que se ha pedido (−1 = la que toque). */
  enter(biome: PlayableBiomeId, seed: number, mouthX: number, width: number, manual: boolean, goal = -1): boolean {
    if (this.phase !== 'off') return false
    const f = this.fieldOf(biome, seed)
    // Una mina de cuando había menos niveles, ya lista para seguir bajando.
    if (f.ripe) this.deepen(f)
    this.width = width
    this.mouthX = mouthX
    this.manual = manual
    this.time = 0
    this.marks.length = 0
    this.moving = 0
    this.liftY = this.liftV = 0
    this.crew.clear()
    this.view.place(-mouthX, 0)
    this.left = (manual ? MINE.manualStay : MINE.auto.stay) * this.stayMult
    this.to = goal >= 0 && goal < f.isle.deep ? goal : this.bestGallery(f)
    this.gallery = this.to
    this.settle()
    this.go('board')
    return true
  }

  /** Lo que se alarga una bajada con mejor entibado. */
  get stayMult(): number {
    return 1 + MINE.tools.props * this.state.tools.props
  }

  /** La más honda con frente por picar. */
  private bestGallery(f: MineField): number {
    for (let g = f.isle.deep - 1; g >= 0; g--) if (!f.finished(g)) return g
    return f.isle.deep - 1
  }

  /** Lado por el que se sigue (el que menos avanzado va) y la vagoneta en su sitio. */
  private settle(): void {
    const f = this.field
    if (!f) return
    const g = this.gallery
    const e = f.east[g] ?? 0
    const w = -(f.west[g] ?? 0)
    this.side = w >= MINE.half ? 1 : e >= MINE.half ? -1 : e === w ? (g % 2 === 0 ? 1 : -1) : e < w ? 1 : -1
    this.cart.x = this.side * Math.max(MINE.lift.halfW + 34, Math.abs(this.faceX) - MINE.posts.cart)
    this.cart.load = 0
    this.rubble = 0
  }

  /** x de la pared del tajo. */
  get behind(): number {
    return this.width * MINE.view.front - MINE.edgeRoom
  }

  get faceX(): number {
    const f = this.field
    if (!f) return 0
    return this.side === 1 ? (f.east[this.gallery] ?? 0) * T + T / 2 : (f.west[this.gallery] ?? 0) * T - T / 2
  }

  /** Sin nadie dentro, ya. */
  stop(): void {
    this.phase = 'off'
    this.crew.clear()
    this.marks.length = 0
    this.view.place(0, 0)
    this.liftY = this.liftV = 0
  }

  /** «Volver arriba». */
  leave(): void {
    if (this.phase === 'board') {
      this.to = -1
      this.go('out')
    } else if (this.phase === 'work' || (this.phase === 'gather' && this.to >= 0)) this.gather(-1)
    else if (this.phase === 'ride' && this.to >= 0) this.to = -1
  }

  /** A otra galería (solo a las que llega el pozo). */
  travel(g: number): boolean {
    const f = this.field
    if (!f || g < 0 || g >= f.isle.deep || (this.phase !== 'work' && this.phase !== 'gather')) return false
    if (g === this.gallery) {
      if (this.phase !== 'gather') return false
      // Mejor se quedan: los que ya estaban en la jaula vuelven a salir.
      this.go('work')
      this.crew.alight()
      return true
    }
    this.touch()
    this.gather(g)
    return true
  }

  private gather(to: number): void {
    this.to = to
    this.moving = 0
    this.view.home()
    this.go('gather')
  }

  private go(p: MinePhase): void {
    this.phase = p
    this.t = 0
  }

  /** El jugador está jugando aquí: se quedan más. */
  touch(): void {
    if (this.leaving) return
    this.manual = true
    this.left = Math.max(this.left, MINE.manualStay * this.stayMult)
  }

  /** Avanza la bajada. `above`: el equipo de la superficie, que sube a la jaula y baja de ella (null si no se está viendo). */
  update(dt: number, above: CrewStage | null, order: readonly SpecialistId[], width: number): void {
    if (this.phase === 'off') return
    this.width = width
    this.t += dt
    this.time += dt
    this.here += dt
    this.lastTap += dt
    switch (this.phase) {
      case 'board': {
        if (above) for (const m of above.members) if (m.aboard) this.crew.seat(m.id)
        if (!above || this.crew.seated >= order.length || this.t > MINE.lift.wait) {
          for (const id of order) this.crew.seat(id)
          if (this.t > 1) this.ride()
        }
        break
      }
      case 'ride':
        this.lift(dt)
        break
      case 'work':
        this.toil(dt)
        break
      case 'gather':
        if (this.crew.seated >= this.crewed || this.t > MINE.lift.wait) {
          if (this.t > MINE.lift.wait) for (const m of this.crew.members) if (!m.aboard) {
            m.aboard = true
            this.crew.seat(m.id)
          }
          this.ride()
        }
        break
      case 'out': {
        // Arriba bajan de uno en uno: el que ya se ve fuera deja de verse en la jaula.
        let left = 0
        if (above) for (const m of above.members) {
          if (m.aboard && this.t < MINE.lift.wait) left++
          else this.crew.leave(m.id)
        }
        if (left === 0) this.stop()
        break
      }
    }
    if (!this.on) return
    this.crew.update(dt, this)
    this.follow(dt)
  }

  private get crewed(): number {
    let n = 0
    for (const m of this.crew.members) if (!m.aboard) n++
    return n
  }

  private follow(dt: number): void {
    const F = MINE.view.front
    let x = -this.mouthX
    if (this.phase === 'work' || (this.phase === 'gather' && this.to >= 0)) x = this.faceX - this.width * (this.side === 1 ? F : 1 - F)
    else if (this.phase === 'ride' && this.to >= 0 && this.view.y > 60) x = this.stationX
    this.view.update(dt, x, this.width)
    this.view.y = this.phase === 'work' || this.phase === 'gather' ? floorY(this.gallery) : this.liftY
  }

  /** Bajando, la vista ya se va hacia el lado en el que se va a trabajar. */
  private get stationX(): number {
    const f = this.width * (this.side === 1 ? MINE.view.front : 1 - MINE.view.front)
    return this.faceX - f
  }

  private ride(): void {
    this.go('ride')
    this.liftV = 0
    this.out.push({ type: 'lift', stage: 'start' })
    if (this.to >= 0) {
      this.gallery = this.to
      this.settle()
    }
  }

  private lift(dt: number): void {
    const L = MINE.lift
    const goal = this.to < 0 ? 0 : floorY(this.to)
    const d = goal - this.liftY
    // Frena a tiempo de parar suave a ras de suelo.
    const top = Math.min(L.speed, Math.sqrt(2 * L.accel * Math.abs(d)) + 1.5)
    this.liftV = Math.min(top, Math.abs(this.liftV) + L.accel * dt)
    this.liftY += Math.sign(d) * Math.min(Math.abs(d), this.liftV * dt)
    if (!near(this.liftY, goal)) return
    this.liftY = goal
    this.liftV = 0
    this.out.push({ type: 'lift', stage: 'stop' })
    if (this.to < 0) {
      // La superficie tiene que quedar justo donde estaba.
      this.view.place(-this.mouthX, 0)
      this.go('out')
      return
    }
    this.gallery = this.to
    this.here = 0
    this.go('work')
    this.crew.alight()
  }

  /** El pozo llega a la galería siguiente. */
  private deepen(f: MineField): boolean {
    const n = f.deepen()
    if (n < 0) return false
    this.out.push({ type: 'deeper', gallery: n })
    return true
  }

  private toil(dt: number): void {
    const f = this.field
    if (!f) return
    // El camino de vuelta también cuenta.
    this.left -= dt
    if (this.left <= Math.min(24, Math.abs(this.faceX) / 60)) {
      this.gather(-1)
      return
    }
    if (this.moving > 0) {
      this.moving -= dt
      if (this.moving <= 0) this.gather(this.bestGallery(f))
      return
    }
    const g = this.gallery
    const done = this.side === 1 ? (f.east[g] ?? 0) >= MINE.half : (f.west[g] ?? 0) <= -MINE.half
    if (!done) return
    if (f.finished(g)) {
      if (this.marks.length > 0) return
      const next = this.bestGallery(f)
      if (next !== g) this.gather(next)
      else this.gather(-1)
      return
    }
    this.side = this.side === 1 ? -1 : 1
  }

  // ---------------------------------------------------------------- el trabajo

  strike(i: number, power: number): void {
    this.hit(i, power * (1 + MINE.tools.pick * this.state.tools.pick))
  }

  /** Un golpe a una casilla: la agrieta o la abre. */
  private hit(i: number, power: number): void {
    const f = this.field
    if (!f || f.isle.dug[i] === 1) return
    const c = colOf(i)
    const r = rowOf(i)
    const x = c * T
    const y = r * T + T / 2
    const what = f.what[i] ?? 0
    const rock = f.rock[i] ?? 1
    f.wear[i] = (f.wear[i] ?? 0) + power
    if ((f.wear[i] ?? 0) < f.strength(i) - 0.01) {
      f.version++
      this.out.push({ type: 'hit', x, y, what, rock })
      return
    }
    const g = galleryOf(r)
    const cave = f.dig(i)
    this.unmark(i)
    this.state.tiles++
    this.rubble = Math.min(MINE.rubble, this.rubble + 1)
    this.out.push({ type: 'dug', x, y, what, rock, gallery: g })
    const id = f.mineral(i)
    if (what >= ORE && id !== null) this.out.push({ type: 'ore', x, y, id, gallery: g })
    if (what === AMBER_VEIN) this.state.amber++
    if (what === BONE) {
      const b = f.bonesAt(i)
      if (b && f.bonesLeft(b) === 0) {
        this.state.skeletons++
        this.crew.cheer(3.4)
        this.out.push({ type: 'skeleton', x: (b.c + MINE.bones.w / 2 - 0.5) * T, y: floorY(g) - 40, id: b.id, gallery: g })
      }
    }
    const v = cave >= 0 ? f.caves[cave] : undefined
    if (v) {
      this.state.caves++
      this.crew.cheer(2.6)
      this.out.push({ type: 'cave', x: (v.c + v.w / 2 - 0.5) * T, y: floorY(g) - 44, kind: v.kind, gallery: g })
    }
    if (f.isle.deep === g + 1 && f.ripe && this.deepen(f)) {
      this.crew.cheer(2.6)
      // Con tiempo por delante, bajan a estrenarla.
      if (this.left > 45 && this.marks.length === 0) this.moving = 4
    }
    if (f.spent) this.out.push({ type: 'spent' })
  }

  /** Agotada del todo: se abre otra veta (terreno nuevo) para la próxima bajada. */
  renew(): void {
    const f = this.field
    if (!f) return
    const isle = newMineIsle(f.isle.seed, f.isle.cycle + 1)
    this.state.islands[f.biome] = isle
    this.gather(-1)
  }

  build(what: 'torch' | 'frame', i: number): void {
    const f = this.field
    if (!f) return
    const list = what === 'torch' ? f.isle.torches : f.isle.frames
    if (!list.includes(i) && list.length < MINE.maxTorches) list.push(i)
    f.version++
    this.out.push({ type: what, x: colOf(i) * T, y: rowOf(i) * T + T / 2 })
  }

  /** Lo más cerca del tajo que haga falta. Las antorchas van a media altura de la pared; el entibado se apunta en la fila del techo. */
  due(what: 'torch' | 'frame'): number {
    const f = this.field
    if (!f) return -1
    const g = this.gallery
    const reach = Math.abs(this.side === 1 ? (f.east[g] ?? 0) : (f.west[g] ?? 0)) - (what === 'torch' ? 2 : 1)
    const every = what === 'torch' ? MINE.torchEvery : MINE.frameEvery
    const first = what === 'torch' ? MINE.shaft + 3 : MINE.shaft + MINE.station + 2
    const row = what === 'torch' ? topRow(g) + 1 : topRow(g)
    const list = what === 'torch' ? f.isle.torches : f.isle.frames
    if (list.length >= MINE.maxTorches) return -1
    for (let c = first + Math.floor((reach - first) / every) * every; c >= first; c -= every) {
      const i = mineIndex(this.side * c, row)
      if (list.includes(i)) continue
      if (what === 'torch' ? this.lit(this.side * c, g) : this.roomy(this.side * c, g)) continue
      return i
    }
    return -1
  }

  /** ¿Hay ya una antorcha cerca? */
  private lit(c: number, g: number): boolean {
    for (const i of this.field?.isle.torches ?? []) if (galleryOf(rowOf(i)) === g && Math.abs(colOf(i) - c) < 4) return true
    return false
  }

  /** En una cavidad o delante de un esqueleto no se entiba. */
  private roomy(c: number, g: number): boolean {
    const f = this.field
    if (!f) return true
    if (f.open(c, topRow(g) - 1)) return true
    for (const b of f.bones) if (b.gallery === g && c > b.c && c < b.c + MINE.bones.w - 1) return true
    return false
  }

  unload(): void {
    this.cart.load = 0
    this.out.push({ type: 'cart', x: this.cart.x, y: floorY(this.gallery) - 20 })
  }

  // ---------------------------------------------------------------- el jugador

  /** Qué hay en un punto de la mina: roca que se puede picar, pared en la que colgar una antorcha o nada. */
  at(x: number, y: number): { tile: number; use: 'rock' | 'wall' } | null {
    const f = this.field
    if (!f || (this.phase !== 'work' && this.phase !== 'gather')) return null
    const c = colAt(x)
    const r = Math.floor(y / T)
    const g = this.gallery
    if (!inMine(c, r) || r < topRow(g) - 1 || r > floorRow(g)) return null
    const i = mineIndex(c, r)
    // Si han bajado por su cuenta, solo se ofrece lo que tiene algo dentro y el tajo: el resto de la franja deja pasar los clics.
    const face = Math.round(this.faceX / T)
    if (!this.manual && Math.abs(c - face) > MINE.reach && (f.open(c, r) || (f.what[i] ?? 0) === 0)) return null
    if (!f.open(c, r)) return { tile: i, use: 'rock' }
    // Alejado del pozo, con pared detrás.
    if (Math.abs(c) <= MINE.shaft || r !== topRow(g) + 1) return null
    return { tile: i, use: 'wall' }
  }

  /** Pico del jugador: un golpe si la roca está al aire y, a la vez, un encargo para el equipo. */
  tap(i: number): 'hit' | 'mark' | 'clear' | 'full' | 'wait' {
    const f = this.field
    if (!f) return 'wait'
    this.touch()
    const c = colOf(i)
    const r = rowOf(i)
    if (f.exposed(c, r)) {
      if (this.lastTap < MINE.clickEvery) return 'wait'
      this.lastTap = 0
      if (!this.marks.includes(i) && this.marks.length < MINE.marks) this.mark(i)
      this.strike(i, MINE.click)
      return 'hit'
    }
    if (this.marks.includes(i)) {
      this.unmark(i)
      return 'clear'
    }
    if (this.marks.length >= MINE.marks) return 'full'
    this.mark(i)
    return 'mark'
  }

  private mark(i: number): void {
    this.marks.push(i)
    // Si está al otro lado, se pasan al otro frente.
    const c = colOf(i)
    const f = this.field
    if (f) {
      if (c > (f.east[this.gallery] ?? 0)) this.side = 1
      else if (c < (f.west[this.gallery] ?? 0)) this.side = -1
    }
    this.moving = 0
    this.crew.call()
  }

  private unmark(i: number): void {
    const k = this.marks.indexOf(i)
    if (k >= 0) this.marks.splice(k, 1)
  }

  /** ¿Cabe una antorcha ahí? */
  canLight(i: number): boolean {
    const f = this.field
    if (!f || f.isle.torches.length >= MINE.maxTorches) return false
    for (const q of f.isle.torches) if (Math.abs(colOf(q) - colOf(i)) < 2 && galleryOf(rowOf(q)) === this.gallery) return false
    return true
  }
}
