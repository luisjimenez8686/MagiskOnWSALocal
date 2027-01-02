import { GROUND_Y, laneY, RELAY, RESIN, SKY, STILL_CAMERA, THERMAL, ZIPLINE } from '../config'
import type { SpecialistId } from '../SpecialistSystem'
import type { SpeciesId } from '../speciesCatalog'
import type { PlayableBiomeId } from './biomes'
import type { CrewMember, CrewStage } from './CrewStage'
import { draft, ledgeX, wayOf, type Cable, type Way } from './Heights'
import { skyLevel, skyY } from './Levels'
import { mulberry } from './AtlasSystem'
import { MineView } from './MineView'
import { newSkyIsle, pickGood, SkyField, type SkyFind, type SkyGood, type SkyRow, type SkyState } from './Sky'
import { SkyCrew, type SkyJob, type SkySite } from './SkyCrew'

/**
 * Una subida a los pilares del cielo: suben al helicóptero en el helipuerto de la isla, despega, atraviesa las nubes y se
 * posa en la cima de aterrizaje de una altura; allí tienden puentes, exploran las cimas y, cuando toca (o cuando se les
 * manda), vuelven a embarcar. Mientras, la expedición espera abajo. Lógica pura: lo que encuentran sale por `out` y
 * `GameWorld` lo paga y lo celebra.
 */
export type SkyPhase = 'off' | 'board' | 'ride' | 'work' | 'gather' | 'out'

export type SkyEvent =
  | { type: 'heli'; stage: 'spool' | 'off' | 'land' }
  | { type: 'jump' | 'rope'; x: number; y: number }
  | { type: 'bridge'; way: Way; first: boolean; tier: number; x: number; y: number }
  | { type: 'plank' | 'work'; x: number; y: number; kind: SkyFind }
  | { type: 'find'; x: number; y: number; kind: SkyFind; tier: number; species: SpeciesId }
  | { type: 'pick'; x: number; y: number; good: SkyGood }
  | { type: 'balloon'; x: number; y: number }
  | { type: 'higher'; tier: number }
  | { type: 'spent' }
  // (L5·15–19) Un nido escondido, una gota de resina (cogida al vuelo o del suelo), quien se cuelga del canopy y quien se suelta, y el relevo.
  | { type: 'ledge'; x: number; y: number; species: SpeciesId; tier: number }
  | { type: 'resin'; x: number; y: number; hand: boolean }
  | { type: 'zipOn' | 'zipOff'; x: number; y: number }
  | { type: 'relay'; stage: 'rest' | 'back' }

/** Lo que se puede tocar. */
export type SkyTouch = 'pick' | 'gap' | 'site' | 'peak' | 'balloon' | 'thermal' | 'resin'

/** (L5·17) Una gota de resina: cae despacio y se queda un rato en el suelo. */
export interface ResinDrop {
  on: boolean
  x: number
  y: number
  /** s cayendo o, ya en el suelo, s que lleva allí; s desde que se ha cogido (−1 = nadie). */
  t: number
  down: boolean
  taken: number
}

const H = SKY.heli
/** Parte del fondo de la escena que cabe a lo ancho de un puente. */
const DECK_LANE = 0.3
const smooth = (k: number): number => {
  const q = Math.max(0, Math.min(1, k))
  return q * q * (3 - 2 * q)
}

export class SkyVisit implements SkySite {
  readonly crew = new SkyCrew()
  readonly view = new MineView()
  readonly out: SkyEvent[] = []
  field: SkyField | null = null
  phase: SkyPhase = 'off'
  /** Altura en la que están (o a la que van), y a la que va el helicóptero después: −1 = a la isla. */
  tier = 0
  private to = 0
  /** Helicóptero: centro, altura de los patines, velocidad (hacia arriba), vueltas del rotor (0–1) y lo que se inclina al avanzar (−1–1). */
  readonly heli = { x: 0, y: 0, v: 0, rotor: 0, lean: 0 }
  private from = { x: 0, y: 0 }
  /** Altura de crucero al llegar, velocidad de este trayecto y tramo: 0 se eleva, 1 viaja, 2 se posa. */
  private high = 0
  private speed = 0
  private leg: 0 | 1 | 2 = 0
  /** Desvío de la vista al despegar, que se va deshaciendo. */
  private slip = 0
  /** Cima en la que está el equipo y a la que va; la que ha pedido el jugador (−1 = ninguna). */
  at = 0
  goal = 0
  private wish = -1
  job: SkyJob = 'rest'
  /** Puente por tender (el de la cima `gapAt` a la siguiente), o −1. */
  gapAt = -1
  /** Vuelo en ala delta en curso. */
  readonly flight = { on: false, id: 'tracker' as SpecialistId, x: 0, y: 0, from: 0, to: 0, t: 0, secs: 1, push: 1 }
  /** (L5·15) Vuelo de reconocimiento pedido: el vacío con la corriente que se quiere ver (−1 = ninguno). */
  private air = -1
  /** (L5·17) Gotas de resina en el aire o en el suelo. */
  readonly drops: readonly ResinDrop[] = Array.from({ length: 3 }, () => ({ on: false, x: 0, y: 0, t: 0, down: false, taken: -1 }))
  private drip = 0
  /** (L5·19) s de descanso que quedan en el refugio, si ya se ha usado en esta subida y a qué altura se vuelve después. */
  resting = 0
  private rested = false
  private back = -1
  /** Globo sonda a la deriva: x de su centro, y si se ha recogido (o aún no ha salido). */
  readonly balloon = { on: false, x: 0, y: 0, dir: 1 as 1 | -1, t: 0, caught: false }
  /** Recogidas en esta visita: `cima × 8 + cuál`. */
  readonly picked = new Set<number>()
  manual = false
  /** s dentro, s desde que llegaron a esta altura, s en esta fase y s que faltan para volver solos. */
  time = 0
  here = 0
  private t = 0
  left = 0
  /** s hasta irse a la altura que se acaba de abrir (0 = nada pendiente). */
  private moving = 0
  private lastTap = 0
  private beat = 0
  private padX = 0
  private width = 1280
  private readonly rng = mulberry(0x1f83)

  constructor(private state: SkyState) {}

  load(state: SkyState): void {
    this.state = state
    this.stop()
    this.field = null
  }

  get on(): boolean {
    return this.phase !== 'off'
  }
  /** ¿Se ha separado ya del suelo de la isla? */
  get above(): boolean {
    return this.phase !== 'off' && (this.view.y > 0 || (this.phase === 'ride' && this.heli.y > 0))
  }
  /** Px que ha bajado en la ventana lo que estaba a la altura del suelo de la isla. */
  get sink(): number {
    return this.view.py - Math.round(SKY.raise * smooth(this.view.y / 420))
  }
  /** Dónde cae en la ventana una altura (px sobre el suelo de la isla). */
  screenY(y: number): number {
    return GROUND_Y + this.sink - y
  }
  get gathering(): boolean {
    return this.phase === 'gather'
  }
  get leaving(): boolean {
    return this.phase === 'out' || ((this.phase === 'gather' || this.phase === 'ride') && this.to < 0)
  }
  /** Nivel por el que van: 0 = la isla, +1 = la primera altura. Va contando mientras vuela. */
  get level(): number {
    if (this.phase === 'off' || this.phase === 'board' || this.phase === 'out') return 0
    if (this.phase !== 'ride') return skyLevel(this.tier)
    if (this.heli.y < SKY.base / 2) return 0
    return skyLevel(Math.max(0, Math.min(SKY.levels - 1, Math.round((this.heli.y - SKY.base) / SKY.step))))
  }
  /** Nivel al que van ahora mismo, o null si ya están en el suyo. */
  get bound(): number | null {
    if (this.phase === 'off' || this.phase === 'work' || this.phase === 'out') return null
    return this.phase === 'board' ? skyLevel(this.tier) : this.to < 0 ? 0 : skyLevel(this.to)
  }
  get row(): SkyRow | null {
    return this.field ? this.field.row(this.tier) : null
  }

  /** El cielo de una isla: lo hecho en él, o uno por estrenar. */
  fieldOf(biome: PlayableBiomeId, seed: number): SkyField {
    let isle = this.state.islands[biome]
    if (!isle || isle.seed !== seed) this.state.islands[biome] = isle = newSkyIsle(seed)
    if (!this.field || this.field.biome !== biome || this.field.isle !== isle) this.field = new SkyField(biome, isle)
    return this.field
  }

  /** Empieza a subir gente al helicóptero. `padX`: dónde está el helipuerto en la ventana; `goal`: altura pedida (−1 = la que toque). */
  enter(biome: PlayableBiomeId, seed: number, padX: number, width: number, manual: boolean, goal = -1): boolean {
    if (this.phase !== 'off') return false
    const f = this.fieldOf(biome, seed)
    this.width = width
    this.padX = padX
    this.manual = manual
    this.time = 0
    this.moving = 0
    this.slip = 0
    this.picked.clear()
    this.wish = this.air = this.back = -1
    this.resting = 0
    this.rested = false
    for (const q of this.drops) q.on = false
    this.drip = 6
    this.heli.x = this.heli.y = this.heli.v = this.heli.rotor = this.heli.lean = 0
    this.crew.clear()
    this.view.place(-padX, 0)
    this.view.bound(-1e6, 1e6)
    this.left = (manual ? SKY.manualStay : SKY.auto.stay) * this.stayMult
    this.tier = this.to = goal >= 0 && goal < f.isle.high ? goal : this.bestTier(f)
    this.flight.on = false
    this.balloon.on = false
    this.balloon.t = 14 + this.rng() * 20
    this.settle()
    this.go('board')
    return true
  }

  /** Lo que se alarga una visita con más combustible. */
  get stayMult(): number {
    return 1 + SKY.tools.tank * this.state.tools.tank
  }

  /** La más alta en la que quede algo por explorar. */
  private bestTier(f: SkyField): number {
    for (let q = f.isle.high - 1; q >= 0; q--) if (!f.finished(q)) return q
    return f.isle.high - 1
  }

  stop(): void {
    this.phase = 'off'
    this.crew.clear()
    this.flight.on = false
    this.balloon.on = false
    for (const q of this.drops) q.on = false
    this.view.place(0, 0)
    this.heli.x = this.heli.y = this.heli.v = this.heli.rotor = this.heli.lean = 0
  }

  leave(): void {
    if (this.phase === 'board') {
      this.to = -1
      this.go('out')
    } else if (this.phase === 'work' || (this.phase === 'gather' && this.to >= 0)) this.gather(-1)
    else if (this.phase === 'ride' && this.to >= 0) this.reroute(-1)
    this.back = -1
  }

  /** A otra altura (solo a las que ya se han abierto). */
  travel(tier: number): boolean {
    const f = this.field
    if (!f || tier < 0 || tier >= f.isle.high || (this.phase !== 'work' && this.phase !== 'gather')) return false
    if (tier === this.tier) {
      if (this.phase !== 'gather') return false
      // Mejor se quedan: los que ya habían embarcado vuelven a bajar.
      this.go('work')
      this.crew.alight(this.door)
      this.crew.recall()
      this.plan()
      return true
    }
    this.back = -1
    this.touch()
    this.gather(tier)
    return true
  }

  private gather(to: number): void {
    this.to = to
    this.moving = 0
    this.resting = 0
    this.air = -1
    this.view.home()
    this.go('gather')
  }

  private go(p: SkyPhase): void {
    this.phase = p
    this.t = 0
  }

  /** El jugador está jugando aquí: se quedan más. */
  touch(): void {
    if (this.leaving) return
    this.manual = true
    this.left = Math.max(this.left, SKY.manualStay * this.stayMult)
    if (this.resting > 0) this.wake()
  }

  // ---------------------------------------------------------------- lo que ve el equipo (`SkySite`)

  private get peak(): SkyRow['peaks'][number] | undefined {
    return this.row?.peaks[this.at]
  }
  get dir(): 1 | -1 {
    return this.goal >= this.at ? 1 : -1
  }
  get edge(): number {
    const p = this.peak
    return p ? p.x + (this.dir * p.w) / 2 : 0
  }
  get across(): number {
    const p = this.row?.peaks[this.at + this.dir]
    return p ? p.x - (this.dir * p.w) / 2 : this.edge
  }
  get tip(): number {
    const f = this.field
    if (!f || this.gapAt < 0) return this.edge
    const built = f.bridge(this.tier, this.gapAt)
    // Un canopy se arma desde el borde: hasta que no está, no hay dónde pisar.
    if (this.way === 'zip') return built >= 100 ? this.across : this.edge
    return this.edge + (this.across - this.edge) * (built / 100)
  }
  /** Dónde está el tajo. */
  get faceX(): number {
    return this.phase !== 'work' ? this.heli.x : this.job === 'survey' ? this.spot : this.job === 'rest' ? this.peakX : this.tip
  }
  get peakX(): number {
    return this.peak?.x ?? 0
  }
  get half(): number {
    return (this.peak?.w ?? 0) / 2
  }
  get find(): SkyFind {
    return this.peak?.kind ?? 'camp'
  }
  get spot(): number {
    return this.peak?.site ?? 0
  }
  get door(): number {
    return this.heli.x + H.door
  }

  // ---------------------------------------------------------------- (L5·18, 19) canopys y refugio

  /** Cómo se cruza el vacío en el que se está trabajando. */
  get way(): Way {
    return this.field && this.gapAt >= 0 ? wayOf(this.field, this.tier, this.gapAt) : 'bridge'
  }
  /** El primer canopy ya tendido que hay que pasar para ir de un punto a otro (null si se llega andando). */
  cableBetween(from: number, to: number): Cable | null {
    const f = this.field
    let best: Cable | null = null
    let near = Infinity
    for (const q of f?.heights.cables[this.tier] ?? []) {
      const mid = (q.west + q.east) / 2
      if (from < mid === to < mid || Math.abs(mid - from) >= near || (f?.bridge(this.tier, q.gap) ?? 0) < 100) continue
      near = Math.abs(mid - from)
      best = q
    }
    return best
  }
  hook(x: number): void {
    this.out.push({ type: 'zipOn', x, y: skyY(this.tier) })
  }
  unhook(x: number): void {
    this.out.push({ type: 'zipOff', x, y: skyY(this.tier) })
  }

  /** Centro del refugio del nivel +3. */
  get shelterX(): number {
    const r = this.row
    return (r?.peaks[r.home]?.x ?? 0) + RELAY.camp
  }
  private get shelter(): boolean {
    return this.state.relay && !this.rested && (this.field?.isle.high ?? 0) > RELAY.tier
  }

  private relieve(): void {
    this.rested = true
    if (this.tier === RELAY.tier) {
      this.back = -1
      this.rest()
    } else {
      this.back = this.tier
      this.gather(RELAY.tier)
    }
  }
  private rest(): void {
    this.resting = RELAY.rest
    this.t = 0
    this.job = 'rest'
    this.view.home()
    this.crew.retask()
    this.out.push({ type: 'relay', stage: 'rest' })
  }
  /** Descansados: otra vez a lo suyo. */
  private wake(): void {
    this.resting = 0
    this.left = Math.max(this.left, (this.manual ? SKY.manualStay : SKY.auto.stay) * this.stayMult * RELAY.refill)
    this.out.push({ type: 'relay', stage: 'back' })
    const back = this.back
    this.back = -1
    if (back >= 0 && back !== this.tier) this.gather(back)
    else this.plan()
  }

  /** ¿Queda un punto más allá de lo que lleva armado el puente en curso? */
  cutOff(x: number): boolean {
    const f = this.field
    if (!f || this.gapAt < 0 || f.bridge(this.tier, this.gapAt) >= 100) return false
    return (x - this.tip) * this.dir > 6
  }

  takeoff(m: CrewMember): void {
    const q = this.flight
    q.on = true
    q.id = m.id
    q.from = m.x
    // Al otro lado de donde está: de ida con la cuerda, o de vuelta.
    const away = this.cutOff(m.x)
    q.to = away ? this.edge - this.dir * 34 : this.across + this.dir * 34
    q.x = q.from
    q.y = 0
    q.t = 0
    q.push = 1
    q.secs = Math.abs(q.to - q.from) / (SKY.glide.speed * (1 + SKY.tools.wing * this.state.tools.wing))
    m.face = q.to > q.from ? 1 : -1
    m.spin = 0
    this.out.push({ type: 'jump', x: q.x, y: skyY(this.tier) })
  }

  labour(job: 'build' | 'survey', seconds: number, x: number): void {
    const f = this.field
    if (!f) return
    const y = skyY(this.tier)
    this.beat += seconds
    if (job === 'build') {
      const px = Math.abs(this.across - this.edge)
      this.advance((seconds * SKY.build * (1 + SKY.tools.rope * this.state.tools.rope) * 100) / Math.max(1, px))
      if (this.beat > 2.4) {
        this.beat = 0
        // Tablas y madera de las torres; cuando toca tensar el cable suena a herramienta.
        const cable = this.way === 'zip' && f.bridge(this.tier, this.gapAt) > ZIPLINE.towers * 100
        this.out.push({ type: cable ? 'work' : 'plank', x: this.way === 'zip' ? this.edge - this.dir * ZIPLINE.stand : this.tip, y, kind: this.find })
      }
      return
    }
    this.advance((seconds * 100) / ((SKY.work[this.find] ?? 150) * (SKY.tough[this.tier] ?? 1)))
    if (this.beat > 3.2) {
      this.beat = 0
      this.out.push({ type: 'work', x, y, kind: this.find })
    }
  }

  /** Avanza lo que toca (0–100) y anuncia lo que se acabe. */
  private advance(amount: number): void {
    const f = this.field
    if (!f || (this.phase !== 'work' && this.phase !== 'gather')) return
    const y = skyY(this.tier)
    if (this.job === 'build' && this.gapAt >= 0) {
      if (!f.span(this.tier, this.gapAt, amount)) return
      const way = this.way
      if (way === 'zip') this.state.zips++
      else this.state.bridges++
      this.crew.cheer(2.2)
      this.out.push({ type: 'bridge', way, first: (way === 'zip' ? this.state.zips : this.state.bridges) === 1, tier: this.tier, x: (this.edge + this.across) / 2, y })
      this.plan()
      return
    }
    if (this.job !== 'survey') return
    const p = this.peak
    if (!p || !f.study(this.tier, this.at, amount)) return
    this.state.peaks++
    if (p.kind === 'nest') this.state.nests++
    this.crew.cheer(p.kind === 'summit' || p.kind === 'beacon' ? 3.6 : 2.6)
    this.out.push({ type: 'find', x: p.site, y, kind: p.kind, tier: this.tier, species: p.species })
    if (this.wish === this.at) this.wish = -1
    if (p.kind === 'beacon' && this.tier === f.isle.high - 1) {
      const up = f.rise()
      if (up >= 0) this.out.push({ type: 'higher', tier: up })
    }
    if (f.spent) this.out.push({ type: 'spent' })
    this.plan()
  }

  // ---------------------------------------------------------------- qué toca

  /** Recién llegados: al pie del helicóptero. */
  private settle(): void {
    const r = this.row
    if (!r) return
    this.at = this.goal = r.home
    this.gapAt = -1
    this.job = 'rest'
  }

  /** Decide a dónde van y qué hacen: lo que ha pedido el jugador o lo que quede más a mano. */
  private plan(): void {
    const f = this.field
    const r = this.row
    if (!f || !r || this.resting > 0) return
    const n = r.peaks.length
    // Con alguien al otro lado de un puente a medias, primero se acaba.
    const busy = this.gapAt >= 0 && f.bridge(this.tier, this.gapAt) < 100 && (this.flight.on || this.crew.members.some((m) => !m.aboard && this.cutOff(m.x)))
    if (!busy) {
      let goal = this.wish >= 0 && !f.done(this.tier, this.wish) ? this.wish : -1
      let near = Infinity
      if (goal < 0) for (let i = 0; i < n; i++) {
        if (f.done(this.tier, i)) continue
        // Lo de casa, antes; el puente que ya está empezado, también.
        const cost = Math.abs(i - this.at) - (i === r.home ? 0.5 : 0) + (i > this.at ? 0.1 : 0)
        if (cost >= near) continue
        near = cost
        goal = i
      }
      // Un vuelo para ver de cerca una corriente: el que se haya pedido o el que descubra un nido.
      const g = this.air >= 0 ? this.air : goal < 0 ? this.unseen(f) : -1
      if (g >= 0) {
        this.at = this.at <= g ? g : g + 1
        this.goal = this.at === g ? g + 1 : g
        this.gapAt = g
        this.job = 'glide'
        this.crew.retask()
        return
      }
      if (goal < 0) {
        this.goal = this.at
        this.gapAt = -1
        this.job = 'rest'
        this.crew.retask()
        return
      }
      // Hasta la última cima a la que se llega andando.
      const dir = goal >= this.at ? 1 : -1
      let at = this.at
      while (at !== goal && f.bridge(this.tier, dir === 1 ? at : at - 1) >= 100) at += dir
      this.at = at
      this.goal = goal
    }
    if (this.at === this.goal) {
      this.gapAt = -1
      this.job = 'survey'
    } else {
      this.gapAt = this.dir === 1 ? this.at : this.at - 1
      this.job = f.bridge(this.tier, this.gapAt) > 0 ? 'build' : 'glide'
    }
    this.crew.retask()
  }

  /** Vacío con puente, corriente y un nido que aún no ha visto nadie (−1 si no queda). */
  private unseen(f: SkyField): number {
    const i = f.heights.thermals.findIndex((q, k) => q.tier === this.tier && (f.isle.nests & (1 << k)) === 0 && f.bridge(q.tier, q.gap) >= 100)
    return f.heights.thermals[i]?.gap ?? -1
  }

  // ---------------------------------------------------------------- un paso

  /** Avanza la visita. `below`: el equipo de la superficie, que embarca y desembarca (null si no se está viendo). */
  update(dt: number, below: CrewStage | null, order: readonly SpecialistId[], width: number): void {
    if (this.phase === 'off') return
    this.width = width
    this.t += dt
    this.time += dt
    this.here += dt
    this.lastTap += dt
    const h = this.heli
    switch (this.phase) {
      case 'board':
        if (below) for (const m of below.members) if (m.aboard) this.crew.seat(m.id)
        if (!below || this.crew.seated >= order.length || this.t > H.wait) {
          for (const id of order) this.crew.seat(id)
          this.spool(dt)
        }
        break
      case 'ride':
        this.fly(dt)
        break
      case 'work':
        this.toil(dt)
        break
      case 'gather':
        if (this.crew.seated >= order.length || this.t > H.wait * 2) {
          for (const id of order) this.crew.seat(id)
          this.spool(dt)
        }
        break
      case 'out': {
        let left = 0
        if (below) for (const m of below.members) {
          if (m.aboard && this.t < H.wait) left++
          else this.crew.leave(m.id)
        }
        if (left === 0) this.stop()
        break
      }
    }
    if (!this.on) return
    if (this.phase !== 'ride' && !(this.crew.seated >= order.length && (this.phase === 'board' || this.phase === 'gather'))) h.rotor = Math.max(0, h.rotor - dt / (H.spool * 1.6))
    this.soar(dt)
    this.drift(dt)
    this.dripping(dt)
    // En la isla y volando los lleva otro: aquí solo andan los que han bajado.
    if (this.phase === 'work' || this.phase === 'gather') this.crew.update(dt, this)
    this.follow(dt)
  }

  /** El rotor coge vueltas y, cuando llega, despega. */
  private spool(dt: number): void {
    const h = this.heli
    if (h.rotor === 0) this.out.push({ type: 'heli', stage: 'spool' })
    h.rotor = Math.min(1, h.rotor + dt / H.spool)
    if (h.rotor < 1) return
    this.go('ride')
    this.launch()
    this.out.push({ type: 'heli', stage: 'off' })
  }

  /** Prepara el vuelo hasta el destino desde donde esté. */
  private launch(): void {
    const h = this.heli
    this.high = (this.to < 0 ? 0 : skyY(this.to)) + H.hop
    // Hacia abajo, primero se aparta de la cima.
    this.leg = this.high < h.y && this.phase === 'ride' && h.v === 0 ? 0 : 1
    this.from = { x: h.x, y: h.y + (this.leg === 0 ? H.hop : 0) }
    this.speed = Math.abs(this.high - h.y) > SKY.step * 1.6 ? H.long : H.speed
    this.slip = this.view.x - this.cruise()
    if (this.to < 0) return
    this.tier = this.to
    this.settle()
  }

  /** Cambio de idea en pleno vuelo. */
  private reroute(to: number): void {
    this.to = to
    this.launch()
  }

  private get pad(): { x: number; y: number } {
    return this.to < 0 ? { x: 0, y: 0 } : { x: this.field?.row(this.to).pad ?? 0, y: skyY(this.to) }
  }

  private fly(dt: number): void {
    const h = this.heli
    const end = this.pad
    const goal = this.leg === 0 ? this.from.y : this.leg === 1 ? this.high : end.y
    const d = goal - h.y
    // Se eleva despacio, coge velocidad y frena a tiempo; al final se posa con mucha calma.
    const top = this.leg === 2 ? Math.min(H.land, Math.sqrt(2 * 16 * Math.abs(d)) + 3) : Math.min(this.leg === 0 ? H.land * 1.6 : this.speed, Math.sqrt(2 * H.accel * 0.8 * Math.abs(d)) + 5)
    h.v += Math.max(-H.accel * dt, Math.min(H.accel * dt, Math.sign(d) * top - h.v))
    h.y += Math.abs(h.v * dt) > Math.abs(d) && Math.sign(h.v) === Math.sign(d) ? d : h.v * dt
    // De lado se mueve en la parte alta del trayecto: despega y se posa en vertical.
    const way = Math.abs(this.high - this.from.y)
    const k = way < 1 ? 1 : Math.abs(h.y - this.from.y) / way
    const u = this.leg === 0 ? 0 : this.leg === 2 ? 1 : smooth((k - 0.1) / 0.78)
    const x = this.from.x + (end.x - this.from.x) * u
    const vx = (x - h.x) / Math.max(dt, 1e-4)
    h.lean += (Math.max(-1, Math.min(1, vx / 70)) - h.lean) * Math.min(1, dt * 2.4)
    h.x = x
    if (Math.abs(goal - h.y) > 0.6) return
    if (this.leg < 2) {
      this.leg = this.leg === 0 ? 1 : 2
      return
    }
    h.y = end.y
    h.x = end.x
    h.v = 0
    this.out.push({ type: 'heli', stage: 'land' })
    if (this.to < 0) {
      // La isla tiene que quedar justo donde estaba.
      this.view.place(-this.padX, 0)
      this.go('out')
      return
    }
    this.here = 0
    const r = this.row
    if (r) this.view.bound(r.lo, r.hi)
    this.go('work')
    this.crew.alight(this.door)
    if (this.back >= 0 && this.tier === RELAY.tier) this.rest()
    else this.plan()
  }

  /** Dónde tiene que estar la vista mientras vuela: de donde estaba el helipuerto en la ventana, a llevarlo algo a la izquierda. */
  private cruise(): number {
    const h = this.heli
    return h.x - (this.padX + (this.width * SKY.view.heli - this.padX) * smooth(h.y / 620))
  }

  private follow(dt: number): void {
    const v = this.view
    if (v.still && this.phase === 'ride') {
      // Cámara quieta: el helicóptero se va por arriba y la vista pasa a donde llega.
      const h = this.heli
      const end = this.pad
      if (!v.left(h.y, end.y)) return
      h.y = v.enter(h.y, end.y)
      // Ya viene frenando.
      h.v = Math.sign(h.v) * Math.min(Math.abs(h.v), Math.sqrt(2 * H.accel * 0.8 * Math.abs(this.high - h.y)))
      v.cut(end.y > 0 ? end.x - this.width * SKY.view.heli : -this.padX, end.y)
      return
    }
    if (this.phase === 'ride' || this.phase === 'board' || this.phase === 'out') {
      this.slip *= Math.max(0, 1 - dt * 0.9)
      if (Math.abs(this.slip) < 0.5) this.slip = 0
      v.x = this.phase === 'ride' ? this.cruise() + this.slip : -this.padX
      v.y = Math.max(0, this.heli.y)
      return
    }
    const camp = this.resting > 0 && this.phase === 'work' ? this.shelterX : null
    const focus = camp !== null ? camp : this.phase === 'gather' ? this.heli.x + this.width * (0.5 - SKY.view.heli) : this.job === 'survey' ? (this.spot + this.peakX) / 2 : this.job === 'rest' ? this.peakX : (this.edge + this.across) / 2 - this.dir * this.width * 0.08
    // En una ventana pequeña no caben los dos pilares: manda el sitio en el que se trabaja y, de camino, quien va delante.
    const reach = Math.max(SKY.view.reach, this.width / 2 - SKY.view.keep)
    const q = this.flight
    const goal = q.on ? q.x : camp !== null ? camp : this.phase === 'gather' ? this.door : this.job === 'survey' ? this.spot : this.job === 'rest' ? this.peakX : this.job === 'build' ? this.tip : this.edge
    const at = !q.on && this.phase === 'work' && (this.job === 'build' || this.job === 'glide') ? goal - this.dir * SKY.view.stand : goal
    const near = Math.max(at - reach, Math.min(at + reach, focus))
    const lead = this.crew.nearestTo(goal)
    v.update(dt, (lead === null ? near : Math.max(lead - reach, Math.min(lead + reach, near))) - this.width * SKY.view.focus, this.width, Math.min(this.width * STILL_CAMERA.dock.band, Math.max(STILL_CAMERA.dock.air, this.width / 2 - STILL_CAMERA.dock.shore)))
    v.y = skyY(this.tier)
  }

  private toil(dt: number): void {
    const f = this.field
    if (!f) return
    if (this.resting > 0) {
      // Cuenta desde que alguien se sienta.
      if (this.crew.lounging || this.t > 60) this.resting -= dt
      if (this.resting <= 0) this.wake()
      return
    }
    this.left -= dt
    // El camino de vuelta también cuenta.
    if (this.left <= Math.min(40, Math.abs(this.peakX - this.heli.x) / 60)) {
      if (this.shelter) this.relieve()
      else this.gather(-1)
      return
    }
    if (this.moving > 0) {
      this.moving -= dt
      if (this.moving <= 0) this.gather(this.bestTier(f))
      return
    }
    if (this.job !== 'rest') return
    // Nada más que hacer en esta altura: a la siguiente, o a casa.
    const next = this.bestTier(f)
    if (this.t < 5) return
    this.gather(!f.finished(next) && next !== this.tier ? next : -1)
  }

  /** Px a cada lado de lo que se mira en los que cabe quien no está trabajando. */
  get span(): number {
    return this.width / 2 - SKY.view.edge
  }

  /** Vuelo con la cuerda: se deja caer, coge la corriente que sube por la pared y llega planeando. */
  private soar(dt: number): void {
    const q = this.flight
    const m = this.crew.flyer
    if (!q.on || !m) return
    // Dentro de una corriente térmica el aire empuja y levanta el ala, sin tirones.
    const f = this.field
    const wind = f ? draft(f, this.tier, q.x) : 1
    q.push += (wind - q.push) * Math.min(1, dt * 2.6)
    q.t += dt * q.push
    const k = Math.min(1, q.t / q.secs)
    q.x = q.from + (q.to - q.from) * k
    q.y = SKY.glide.rise * Math.sin(Math.PI * k) * (1 - 0.35 * Math.cos(Math.PI * k)) - 5 * Math.sin(Math.min(1, k * 5) * Math.PI) + THERMAL.lift * ((q.push - 1) / (THERMAL.boost - 1)) * Math.sin(Math.PI * k)
    if (f && wind > 1) this.spy(f, q.x)
    m.x = q.x
    if (k < 1) return
    q.on = false
    const there = !this.gathering
    this.crew.land()
    if (!there || !this.field || this.gapAt < 0 || this.job !== 'glide') return
    // Era solo por ver la corriente: el puente ya estaba.
    if (this.field.bridge(this.tier, this.gapAt) >= 100) {
      this.air = -1
      this.at = this.goal
      this.plan()
      return
    }
    this.field.span(this.tier, this.gapAt, 1)
    this.out.push({ type: 'rope', x: q.x, y: skyY(this.tier) })
    this.job = 'build'
    this.crew.retask()
  }

  /** (L5·15) Desde la corriente se ve lo que esconde la cornisa. */
  private spy(f: SkyField, x: number): void {
    f.heights.thermals.forEach((q, k) => {
      if (q.tier !== this.tier || (f.isle.nests & (1 << k)) !== 0 || Math.abs(x - q.x) >= THERMAL.half) return
      f.isle.nests |= 1 << k
      this.state.hidden++
      f.version++
      this.out.push({ type: 'ledge', x: ledgeX(f, q), y: skyY(this.tier) - THERMAL.below, species: q.species, tier: this.tier })
    })
  }

  /** (L5·17) En los Jardines del Cielo gotea resina de las ramas altas: cae sin prisa y brilla un rato en el suelo. */
  private dripping(dt: number): void {
    const f = this.field
    if (!f) return
    for (const q of this.drops) {
      if (!q.on) continue
      q.t += dt
      if (q.taken >= 0) {
        if ((q.taken += dt) > 0.5) q.on = false
      } else if (!q.down) {
        // Se estira, se suelta y cae como la miel.
        q.y = Math.max(0, RESIN.from - RESIN.fall * Math.max(0, q.t - 1.1))
        if (q.y > 0) continue
        q.down = true
        q.t = 0
      } else if (q.t > RESIN.rest) {
        q.taken = 0
        this.state.resin++
        this.out.push({ type: 'resin', x: q.x, y: skyY(this.tier), hand: false })
      }
    }
    if (this.phase !== 'work' || this.tier !== RESIN.tier) return
    if ((this.drip -= dt) > 0) return
    this.drip = RESIN.every[0] + this.rng() * (RESIN.every[1] - RESIN.every[0])
    const q = this.drops.find((d) => !d.on)
    if (!q) return
    const x = this.view.x + (0.16 + this.rng() * 0.68) * this.width
    const p = f.peak(this.tier, f.peakAt(this.tier, x))
    if (!p) return
    q.on = true
    q.x = Math.round(Math.max(p.x - p.w / 2 + 40, Math.min(p.x + p.w / 2 - 40, x)))
    q.y = RESIN.from
    q.t = 0
    q.down = false
    q.taken = -1
  }

  private drift(dt: number): void {
    const b = this.balloon
    b.t -= dt
    if (!b.on) {
      if (b.t > 0 || this.phase !== 'work') return
      b.on = true
      b.caught = false
      b.dir = this.rng() < 0.5 ? 1 : -1
      b.x = b.dir === 1 ? this.view.x - 60 : this.view.x + this.width + 60
      b.t = 0
      return
    }
    b.x += b.dir * SKY.balloon.speed * dt
    b.y = SKY.balloon.y + Math.sin(b.t * -0.8) * 5 + (b.caught ? -b.t * 22 : 0)
    if (this.phase !== 'work' || Math.abs(b.x - this.view.x - this.width / 2) > this.width / 2 + 90 || (b.caught && b.t < -4)) {
      b.on = false
      b.t = SKY.balloon.every[0] + this.rng() * (SKY.balloon.every[1] - SKY.balloon.every[0])
    }
  }

  // ---------------------------------------------------------------- el jugador

  /** Qué hay en un punto (x del cielo e y sobre el suelo de esta altura). */
  touchAt(x: number, y: number): { what: SkyTouch; i: number } | null {
    const f = this.field
    const r = this.row
    if (!f || !r || (this.phase !== 'work' && this.phase !== 'gather')) return null
    const b = this.balloon
    if (b.on && !b.caught && Math.abs(x - b.x) < 20 && Math.abs(y - b.y) < 26) return { what: 'balloon', i: 0 }
    for (let k = 0; k < this.drops.length; k++) {
      const q = this.drops[k]
      if (q?.on && q.taken < 0 && Math.abs(x - q.x) < 15 && Math.abs(y - q.y - 6) < 20) return { what: 'resin', i: k }
    }
    if (y < -14 || y > 74) return null
    const i = f.peakAt(this.tier, x)
    if (i < 0) {
      const g = r.peaks.findIndex((p) => p.x > x) - 1
      if (g === this.gapAt && this.job === 'build') return { what: 'gap', i: g }
      const k = f.heights.thermals.findIndex((q) => q.tier === this.tier && q.gap === g && Math.abs(q.x - x) < THERMAL.half * 0.7)
      return k >= 0 && !this.flight.on ? { what: 'thermal', i: k } : null
    }
    const p = r.peaks[i]
    if (!p) return null
    if (y < 34) for (let k = 0; k < p.picks.length; k++) if (Math.abs((p.picks[k] ?? 0) - x) < 15 && !this.picked.has(i * 8 + k)) return { what: 'pick', i: i * 8 + k }
    if (f.done(this.tier, i) || Math.abs(x - p.site) > 92) return null
    return { what: i === this.at && this.job === 'survey' ? 'site' : 'peak', i }
  }

  /** Clic: ayuda en lo que se está haciendo, recoge algo o manda al equipo a otra cima. */
  tap(q: { what: SkyTouch; i: number }): 'help' | 'pick' | 'go' | 'balloon' | 'resin' | 'soar' | 'wait' {
    const f = this.field
    const r = this.row
    if (!f || !r) return 'wait'
    this.touch()
    const y = skyY(this.tier)
    if (q.what === 'balloon') {
      this.balloon.caught = true
      this.balloon.t = 0
      this.out.push({ type: 'balloon', x: this.balloon.x, y: y + this.balloon.y })
      return 'balloon'
    }
    if (q.what === 'resin') {
      const d = this.drops[q.i]
      if (!d?.on || d.taken >= 0) return 'wait'
      d.taken = 0
      this.state.resin++
      this.out.push({ type: 'resin', x: d.x, y: y + d.y, hand: true })
      return 'resin'
    }
    if (q.what === 'thermal') {
      const w = f.heights.thermals[q.i]
      if (!w || this.phase !== 'work') return 'wait'
      // Con puente, alguien sale a planear; sin él, van a por la cima de enfrente.
      if (f.bridge(this.tier, w.gap) >= 100) this.air = w.gap
      else this.wish = r.home <= w.gap ? w.gap + 1 : w.gap
      this.moving = 0
      this.plan()
      return 'soar'
    }
    if (q.what === 'pick') {
      const p = r.peaks[Math.floor(q.i / 8)]
      if (!p) return 'wait'
      this.picked.add(q.i)
      this.out.push({ type: 'pick', x: p.picks[q.i % 8] ?? 0, y, good: pickGood(p, q.i % 8) })
      return 'pick'
    }
    if (q.what === 'peak') {
      this.wish = q.i
      this.moving = 0
      this.plan()
      return 'go'
    }
    if (this.lastTap < SKY.clickEvery) return 'wait'
    this.lastTap = 0
    this.advance(SKY.click * 100)
    return 'help'
  }

  /** Completado todo: los pilares siguen igual, con sus puentes, pero esperan hallazgos nuevos. */
  renew(): void {
    const f = this.field
    if (!f) return
    f.isle.cycle++
    f.isle.sites = []
    this.field = new SkyField(f.biome, f.isle)
    this.gather(-1)
  }

  /**
   * Px por debajo del borde del suelo en los que pisa quien está en `x` por el carril `z`. En la cima, el de siempre; en un
   * puente, sobre las tablas, que ceden y se mecen y son mucho más estrechas.
   */
  foot(x: number, z: number, time: number): number {
    const f = this.field
    const r = this.row
    const lane = laneY(z)
    if (!f || !r || f.peakAt(this.tier, x) >= 0) return lane
    let g = -1
    for (const p of r.peaks) {
      if (p.x > x) break
      g++
    }
    const a = r.peaks[g]
    const b = r.peaks[g + 1]
    if (!a || !b || wayOf(f, this.tier, g) === 'zip') return lane
    const x0 = a.x + a.w / 2
    const x1 = b.x - b.w / 2
    const deck = 1 + lane * DECK_LANE + dipAt((x - x0) / Math.max(1, x1 - x0), x1 - x0, f.bridge(this.tier, g), time, g)
    // Del suelo a las tablas, sin escalón.
    return lane + (deck - lane) * Math.min(1, Math.min(x - x0, x1 - x) / 14)
  }
}

/** Curva de un puente colgante: `u` 0–1 de borde a borde; a medio armar cuelga menos firme. */
export function dipAt(u: number, len: number, built: number, time: number, g: number): number {
  if (u <= 0 || u >= 1) return 0
  const k = 4 * u * (1 - u)
  const loose = built >= 100 ? 1 : 1.35
  return k * SKY.sag * loose * (0.7 + len / 1200) + k * Math.sin(time * 1.1 + g * 2 + u * 5) * (built >= 100 ? 0.8 : 1.5)
}
