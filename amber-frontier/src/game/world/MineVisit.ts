import type { Command } from '../Command'
import { COMMAND, MINE, RELAY, ROOTS, SUNKEN, VAULT } from '../config'
import type { SkeletonId } from '../sanctuary/Lab'
import type { SpecialistId } from '../SpecialistSystem'
import type { SpeciesId } from '../speciesCatalog'
import type { PlayableBiomeId } from './biomes'
import type { CrewMember, CrewStage } from './CrewStage'
import { bare, canCrack, linked, rootShown, type MineVault, type VaultPrize } from './Depths'
import { mineLevel } from './Levels'
import { MineCrew, type MineCart, type MineSite } from './MineCrew'
import { LANDING, RailLine } from './RailLine'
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
  // (L5·11–19) El cable de la vagoneta, la bóveda, los lagos, las raíces y el puesto de relevo.
  | { type: 'rails'; gallery: number }
  | { type: 'vault'; stage: 'found' | 'hit' | 'open'; x: number; y: number; prize: VaultPrize; gallery: number }
  | { type: 'lake'; x: number; y: number; gallery: number }
  | { type: 'fossil'; x: number; y: number; species: SpeciesId }
  | { type: 'root'; x: number; y: number; seeds: number }
  | { type: 'relay'; stage: 'rest' | 'back' }
  | { type: 'lift'; stage: 'start' | 'stop' }
  // Con el jugador al mando: pide una antorcha (cuesta madera), da con una losa que aún no pueden abrir o quiere bajar a donde no llega el pozo.
  | { type: 'helm'; what: 'torch' | 'hard' | 'deep'; tile: number; x: number; y: number }

/** Lo que se puede hacer con el ratón en un punto: picar, colgar una antorcha, dar a la losa, sacar un fósil o recoger semillas. */
export type MineUse = 'rock' | 'wall' | 'vault' | 'lake' | 'root'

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
  /** (L5·11) La vía de cada lado del pozo: al este y al oeste. */
  readonly lines: readonly [RailLine, RailLine] = [new RailLine(1), new RailLine(-1)]
  rubble = 0
  /** (L5·12, 13, 17) Se ha visto la bóveda en esta bajada; s que lleva el equipo con el fósil de un lago y s hasta la próxima raíz. */
  private sawVault = false
  private lakeWork = 0
  private rootWait = 0
  /** (L5·19) s de descanso que quedan en el puesto de relevo, si ya se ha usado en esta bajada y a dónde se vuelve después. */
  resting = 0
  private rested = false
  private back = -1
  /** Casillas que ha señalado el jugador, por orden. */
  readonly marks: number[] = []
  /** La ha pedido el jugador: se quedan hasta que diga (o hasta que lleve un buen rato sin tocar nada). */
  manual = false
  /** El jugador lleva a alguien aquí abajo (lo pone `GameWorld`). */
  command: Command | null = null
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

  /** Nivel al que van ahora mismo, o null si ya están en el suyo. */
  get bound(): number | null {
    if (this.phase === 'off' || this.phase === 'work' || this.phase === 'out') return null
    return this.phase === 'board' ? mineLevel(this.gallery) : this.to < 0 ? 0 : mineLevel(this.to)
  }

  /** ¿Hay alguien dentro o subiendo a la jaula? */
  get on(): boolean {
    return this.phase !== 'off'
  }
  /** ¿Se ve ya (algo de) el subsuelo? */
  get below(): boolean {
    return this.phase !== 'off' && (this.view.y > 0 || (this.phase === 'ride' && this.liftY > 0))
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
    this.sawVault = this.rested = false
    this.resting = this.lakeWork = 0
    this.rootWait = ROOTS.every
    this.to = goal >= 0 && goal < f.isle.deep ? goal : this.sealed(f) ?? this.bestGallery(f)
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

  /** Galería de la bóveda, si ya la conocen y hoy llevan con qué abrirla. */
  private sealed(f: MineField): number | null {
    const v = f.isle.vault
    const tools = this.state.tools
    if (v.open || v.seen === 0 || !bare(f, f.depths.vault)) return null
    return tools.pick >= VAULT.tool || tools.props >= VAULT.tool || v.seen + 1 >= VAULT.visits ? f.depths.vault.gallery : null
  }

  /** Lado por el que se sigue (el que menos avanzado va) y la vagoneta en su sitio. */
  private settle(): void {
    const f = this.field
    if (!f) return
    const g = this.gallery
    const e = f.east[g] ?? 0
    const w = -(f.west[g] ?? 0)
    this.side = w >= MINE.half ? 1 : e >= MINE.half ? -1 : e === w ? (g % 2 === 0 ? 1 : -1) : e < w ? 1 : -1
    this.rubble = 0
    for (const l of this.lines) l.settle(this.edge(l.side), this.wired(l.side), l.side === this.side, this.wired())
  }

  /** px del pozo a la pared del tajo de un lado. */
  private edge(side: 1 | -1): number {
    const f = this.field
    return f ? (side === 1 ? (f.east[this.gallery] ?? 0) : -(f.west[this.gallery] ?? 0)) * T + T / 2 : 0
  }
  private wired(side?: 1 | -1): boolean {
    return this.field !== null && linked(this.field, this.gallery, side)
  }

  get line(): RailLine {
    return this.lines[this.side === 1 ? 0 : 1]
  }
  get cart(): MineCart {
    return this.line.cart
  }
  /** (L5·11) ¿Llega el cable al tajo en el que trabajan? ¿Está en marcha? */
  get roped(): boolean {
    return this.wired(this.side)
  }
  get hauling(): boolean {
    return this.line.on
  }

  /** Pasan al otro frente. Sin cable, la vagoneta es la misma y hay que llevarla; con él, cada lado tiene las suyas. */
  private flank(side: 1 | -1): void {
    if (side === this.side) return
    const from = this.line
    this.side = side
    if (!this.wired()) this.line.take(from)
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
    this.back = -1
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
    this.resting = 0
    this.back = -1
    this.touch()
    this.gather(g)
    return true
  }

  private gather(to: number): void {
    this.to = to
    this.moving = 0
    this.resting = 0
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
    this.resting = 0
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
    if (this.phase === 'work' || this.phase === 'gather') {
      const any = this.wired()
      for (const l of this.lines) if (l.update(dt, this.edge(l.side), this.wired(l.side), l.side === this.side, any)) this.unload()
    }
    this.crew.update(dt, this)
    this.follow(dt)
  }

  // ---------------------------------------------------------------- (L5·12, 13, 17) lo que guarda la roca

  /** Bóveda que se puede abrir ahora mismo desde esta galería. */
  get crack(): MineVault | null {
    const f = this.field
    if (!f || f.isle.vault.open || f.depths.vault.gallery !== this.gallery || !bare(f, f.depths.vault)) return null
    return canCrack(f, this.state.tools.pick, this.state.tools.props) ? f.depths.vault : null
  }

  /** Lago de esta galería con el fósil por sacar (índice, −1 si ninguno). */
  get fossil(): number {
    const f = this.field
    if (!f) return -1
    return f.depths.lakes.findIndex((q, k) => q.gallery === this.gallery && (f.isle.lakes & (1 << k)) === 0 && bare(f, q))
  }

  /** Raíz fosilizada a la vista en esta galería, cuando toca recogerla (−1 si ninguna). */
  get root(): number {
    const f = this.field
    if (!f || this.rootWait > 0) return -1
    let best = -1
    let near = Infinity
    f.depths.roots.forEach((q, i) => {
      const d = Math.abs(q.c * T - this.faceX)
      if (q.gallery !== this.gallery || d >= near || !rootShown(f, i)) return
      near = d
      best = i
    })
    return best
  }

  /** Un golpe de maza a la losa. */
  ram(power: number): void {
    const f = this.field
    const v = this.crack
    if (!f || !v) return
    const s = f.isle.vault
    const x = (v.c + v.w / 2 - 0.5) * T
    const y = floorY(v.gallery) - 38
    s.wear = Math.min(VAULT.hits, s.wear + power)
    f.version++
    if (s.wear < VAULT.hits - 0.01) {
      this.out.push({ type: 'vault', stage: 'hit', x, y, prize: v.prize, gallery: v.gallery })
      return
    }
    s.open = true
    this.state.vaults++
    this.crew.cheer(3.4)
    this.out.push({ type: 'vault', stage: 'open', x, y, prize: v.prize, gallery: v.gallery })
  }

  /** Saca el fósil de la orilla de un lago. */
  salvage(k: number): void {
    const f = this.field
    const q = f?.depths.lakes[k]
    if (!f || !q || (f.isle.lakes & (1 << k)) !== 0) return
    f.isle.lakes |= 1 << k
    this.state.lakes++
    this.lakeWork = 0
    f.version++
    this.crew.cheer(2.6)
    this.out.push({ type: 'fossil', x: (q.c + q.w / 2 - 0.5) * T, y: floorY(q.gallery) - 30, species: q.species })
  }

  /** El equipo trabaja en el fósil; a su tiempo, sale. */
  tend(dt: number): void {
    const k = this.fossil
    if (k < 0) return
    this.lakeWork += dt
    if (this.lakeWork >= SUNKEN.wait) this.salvage(k)
  }

  /** Recoge las semillas de una raíz fosilizada. */
  pluck(i: number): void {
    const f = this.field
    const q = f?.depths.roots[i]
    if (!f || !q || !rootShown(f, i)) return
    f.isle.roots |= 1 << i
    this.state.seeds += q.seeds
    this.rootWait = ROOTS.every
    f.version++
    this.out.push({ type: 'root', x: q.c * T, y: topRow(q.gallery) * T + 10, seeds: q.seeds })
  }

  /** La primera vez que se tiene delante la bóveda en cada bajada. */
  private watch(f: MineField, dt: number): void {
    if (this.rootWait > 0) this.rootWait -= dt
    const v = f.depths.vault
    if (this.sawVault || f.isle.vault.open || v.gallery !== this.gallery || !bare(f, v)) return
    this.sawVault = true
    const s = f.isle.vault
    s.seen = Math.min(99, s.seen + 1)
    if (s.seen === 1) this.out.push({ type: 'vault', stage: 'found', x: (v.c + v.w / 2 - 0.5) * T, y: floorY(v.gallery) - 38, prize: v.prize, gallery: v.gallery })
  }

  // ---------------------------------------------------------------- (L5·19) el puesto de relevo

  /** ¿Pueden descansar allí en vez de subir? */
  private get shelter(): boolean {
    return this.state.relay && !this.rested && (this.field?.isle.deep ?? 0) > RELAY.gallery
  }

  /** Van al puesto (o se sientan, si ya están en su nivel). */
  private relieve(): void {
    this.rested = true
    this.left = RELAY.rest + 60
    if (this.gallery === RELAY.gallery) {
      this.back = -1
      this.rest()
    } else {
      this.back = this.gallery
      this.gather(RELAY.gallery)
    }
  }

  private rest(): void {
    this.resting = RELAY.rest
    this.t = 0
    this.view.home()
    this.crew.recall()
    this.out.push({ type: 'relay', stage: 'rest' })
  }

  private get crewed(): number {
    let n = 0
    for (const m of this.crew.members) if (!m.aboard) n++
    return n
  }

  private follow(dt: number): void {
    const F = MINE.view.front
    let x = -this.mouthX
    const v = this.crack
    const led = this.phase === 'work' ? this.led : null
    // Con el jugador al mando, la vista va con esa persona, y solo cuando se acerca a un lado.
    if (led) x = Math.max(led.x - this.width * COMMAND.view[1], Math.min(led.x - this.width * COMMAND.view[0], this.view.x))
    else if (this.phase === 'work' && this.resting > 0 && this.crew.lounging) x = RELAY.at - this.width / 2
    // Con la losa a medio abrir, la vista está con quienes golpean.
    else if (this.phase === 'work' && v && this.crew.ramming) x = (v.c + v.w / 2 - 0.5) * T - this.width * (v.c > 0 ? 0.55 : 0.45)
    else if (this.phase === 'work' || (this.phase === 'gather' && this.to >= 0)) x = this.faceX - this.width * (this.side === 1 ? F : 1 - F)
    else if (this.phase === 'ride' && this.to >= 0 && this.view.y > 60) x = this.stationX
    const view = this.view
    const y = this.phase === 'work' || this.phase === 'gather' ? floorY(this.gallery) : this.liftY
    if (!view.still) {
      view.update(dt, x, this.width)
      view.y = y
      return
    }
    // Cámara quieta: la jaula se va por el pozo y la vista pasa a donde llega; en la galería, cambia cuando hace falta.
    if (this.phase === 'ride') {
      const to = this.to < 0 ? 0 : floorY(this.to)
      if (!view.left(y, to)) return
      this.liftY = view.enter(y, to)
      view.cut(-this.mouthX, to)
      return
    }
    view.y = y
    if (led && x !== view.x) view.update(dt, led.x - this.width * (x > view.x ? COMMAND.view[0] : COMMAND.view[1]), this.width, 1)
    else view.update(dt, x, this.width)
  }

  /** Con la cámara quieta, la altura del encuadre que viene mientras viajan en la jaula (−1 = ninguno): se va preparando. */
  get upcoming(): number {
    if (!this.view.still || this.phase !== 'ride') return -1
    const to = this.to < 0 ? 0 : floorY(this.to)
    return to === this.view.y ? -1 : to
  }

  /** La persona que lleva el jugador. */
  private get led(): CrewMember | null {
    const who = this.command?.who
    if (who) for (const m of this.crew.members) if (m.id === who && !m.aboard) return m
    return null
  }

  /** Bajando, la vista ya se va hacia el lado en el que se va a trabajar. */
  private get stationX(): number {
    const f = this.width * (this.side === 1 ? MINE.view.front : 1 - MINE.view.front)
    return this.faceX - f
  }

  /** (L5·86) ¿La jaula baja? (Si no, sube.) */
  get sinking(): boolean {
    return (this.to < 0 ? 0 : floorY(this.to)) > this.liftY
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
    if (this.back >= 0 && this.gallery === RELAY.gallery) this.rest()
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
    this.watch(f, dt)
    if (this.resting > 0) {
      // Cuenta desde que alguien se sienta.
      if (this.crew.lounging || this.t > 60) this.resting -= dt
      if (this.resting > 0) return
      // Lámparas llenas y a lo suyo otra vez.
      this.left = (this.manual ? MINE.manualStay : MINE.auto.stay) * this.stayMult * RELAY.refill
      this.out.push({ type: 'relay', stage: 'back' })
      this.crew.recall()
      const back = this.back
      this.back = -1
      if (back >= 0 && back !== this.gallery) this.gather(back)
      return
    }
    // El camino de vuelta también cuenta. Con el jugador al mando nadie recoge ni cambia de galería por su cuenta.
    const led = this.command !== null
    if (led) this.moving = 0
    else this.left -= dt
    if (!led && this.left <= Math.min(24, Math.abs(this.faceX) / 60)) {
      if (this.shelter) this.relieve()
      else this.gather(-1)
      return
    }
    // Primero, lo que ya está a la vista: la bóveda y el fósil de la orilla.
    if (this.crack || this.fossil >= 0) return
    if (this.moving > 0) {
      this.moving -= dt
      if (this.moving <= 0) this.gather(this.bestGallery(f))
      return
    }
    const g = this.gallery
    const done = this.side === 1 ? (f.east[g] ?? 0) >= MINE.half : (f.west[g] ?? 0) <= -MINE.half
    if (!done) return
    if (f.finished(g)) {
      if (led || this.marks.length > 0) return
      const next = this.bestGallery(f)
      if (next !== g) this.gather(next)
      else this.gather(-1)
      return
    }
    this.flank(this.side === 1 ? -1 : 1)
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
    const tied = linked(f, g)
    const cave = f.dig(i)
    this.unmark(i)
    this.state.tiles++
    this.rubble = Math.min(MINE.rubble, this.rubble + 1)
    this.out.push({ type: 'dug', x, y, what, rock, gallery: g })
    const id = f.mineral(i)
    if (what >= ORE && id !== null) this.out.push({ type: 'ore', x, y, id, gallery: g })
    if (what === AMBER_VEIN) this.state.amber++
    if (f.breached >= 0) this.flood(f, f.breached)
    if (!tied && linked(f, g)) this.out.push({ type: 'rails', gallery: g })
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

  /** (L5·13) Se ha llegado a un lago: lo que la roca tenía dentro cae a la orilla. */
  private flood(f: MineField, k: number): void {
    const q = f.depths.lakes[k]
    if (!q) return
    for (const j of f.freed) {
      const id = f.mineral(j)
      const x = colOf(j) * T
      const y = rowOf(j) * T + T / 2
      this.unmark(j)
      if (id !== null) this.out.push({ type: 'ore', x, y, id, gallery: q.gallery })
      else if (f.what[j] === AMBER_VEIN) {
        this.state.amber++
        this.out.push({ type: 'dug', x, y, what: AMBER_VEIN, rock: f.rock[j] ?? 1, gallery: q.gallery })
      }
    }
    f.freed.length = 0
    this.lakeWork = 0
    this.crew.cheer(2.6)
    this.out.push({ type: 'lake', x: (q.c + q.w / 2 - 0.5) * T, y: floorY(q.gallery) - 44, gallery: q.gallery })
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
    if ((this.field?.lakeAt(c, topRow(g)) ?? -1) >= 0) return true
    for (const i of this.field?.isle.torches ?? []) if (galleryOf(rowOf(i)) === g && Math.abs(colOf(i) - c) < 4) return true
    return false
  }

  /** En una cavidad o delante de un esqueleto no se entiba. */
  private roomy(c: number, g: number): boolean {
    const f = this.field
    if (!f) return true
    if (f.open(c, topRow(g) - 1) || f.lakeAt(c, topRow(g)) >= 0) return true
    const v = f.depths.vault
    if (v.gallery === g && c >= v.c - 1 && c <= v.c + v.w) return true
    for (const b of f.bones) if (b.gallery === g && c > b.c && c < b.c + MINE.bones.w - 1) return true
    return false
  }

  unload(): void {
    if (!this.roped) this.cart.load = 0
    this.out.push({ type: 'cart', x: this.side * LANDING, y: floorY(this.gallery) - 20 })
  }

  // ---------------------------------------------------------------- el jugador

  /** Lo que hace quien va al mando con la herramienta: vale lo mismo que un clic en el mismo sitio. */
  handle(use: MineUse, tile: number, x: number, y: number): void {
    this.touch()
    if (use === 'lake') this.salvage(tile)
    else if (use === 'root') this.pluck(tile)
    else if (use === 'wall') this.out.push({ type: 'helm', what: 'torch', tile, x, y })
    else if (use === 'vault') {
      if (this.crack) this.ram(MINE.click)
      else this.out.push({ type: 'helm', what: 'hard', tile, x, y })
    } else {
      this.toward(tile)
      this.strike(tile, MINE.click)
    }
  }

  /** Quien va al mando toma el ascensor: un nivel arriba o abajo, o a la superficie. */
  shift(by: 1 | -1): void {
    const g = this.gallery + by
    if (g < 0) this.leave()
    else if (!this.travel(g)) this.out.push({ type: 'helm', what: 'deep', tile: 0, x: 0, y: floorY(this.gallery) - 40 })
  }

  /** ¿Está a oscuras ese tramo, y cabe una antorcha? */
  dark(c: number): boolean {
    const f = this.field
    const r = topRow(this.gallery) + 1
    return f !== null && Math.abs(c) > MINE.shaft && f.open(c, r) && !this.lit(c, this.gallery) && this.canLight(mineIndex(c, r))
  }

  /** Qué hay en un punto de la mina: algo que recoger o abrir, roca que se puede picar, pared en la que colgar una antorcha o nada. */
  at(x: number, y: number): { tile: number; use: MineUse } | null {
    const f = this.field
    if (!f || (this.phase !== 'work' && this.phase !== 'gather')) return null
    const c = colAt(x)
    const r = Math.floor(y / T)
    const g = this.gallery
    if (!inMine(c, r) || r < topRow(g) - 1 || r > floorRow(g)) return null
    const i = mineIndex(c, r)
    const vault = f.depths.vault
    if (vault.gallery === g && !f.isle.vault.open && c >= vault.c && c < vault.c + vault.w && r >= topRow(g) && r < floorRow(g) && bare(f, vault)) return { tile: 0, use: 'vault' }
    const lake = f.lakeAt(c, r)
    if (lake >= 0) return (f.isle.lakes & (1 << lake)) === 0 ? { tile: lake, use: 'lake' } : null
    if (r <= topRow(g)) {
      const k = f.depths.roots.findIndex((q, j) => q.gallery === g && Math.abs(q.c - c) <= (r === topRow(g) ? 0 : 1) && rootShown(f, j))
      if (k >= 0) return { tile: k, use: 'root' }
    }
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
    this.toward(i)
    this.moving = 0
    this.crew.call()
  }

  /** Si lo que hay que picar está al otro lado, se pasan al otro frente. */
  private toward(i: number): void {
    const f = this.field
    if (!f) return
    const c = colOf(i)
    if (c > (f.east[this.gallery] ?? 0)) this.flank(1)
    else if (c < (f.west[this.gallery] ?? 0)) this.flank(-1)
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
