import { AMPHIBIAN, CREW_STAGE, GROUND_Y, GROWTH, NURSERY, SAFARI } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { SafariSystem, TASK_OF, type IslandEnv, type IslandKind, type SafariDino } from '../game/park/SafariSystem'
import type { Egg } from '../game/IncubatorSystem'
import { HABITAT_IDS } from '../game/ParkSystem'
import { SKELETON_IDS } from '../game/sanctuary/Lab'
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../game/speciesCatalog'
import type { DayPhase } from '../game/world/DayNightSystem'
import { t } from '../i18n'
import { drawPlane } from './backgrounds/drawPlane'
import { bakeScene, sceneSteps, type SceneTiles } from './backgrounds/ProceduralBackgrounds'
import { ARCH_H, ARCH_W, LANTERN_H, LANTERN_W, STATUE_H, STATUE_W } from './DecorArt'
import { FieldArt } from './FieldArt'
import { drawMotion, drawSway, type Depth } from './Motion'
import { hayBallArt, playpenArt } from './park/NurseryArt'
import { PlotBuilder, type PlotLayers } from './park/PlotArt'
import { clipPool, wadeRipples } from './PoolArt'
import { drawPuddle } from './PuddleArt'
import { FRINGE, GATES, rangeOf, type SectionPart, type SectionSpec } from './safari/islandKit'
import { EGG_H, EGG_W, eggArt, GAUGE_W, GAUGE_Y, podBack, podFront, PODS_W, POD_FLOOR, POD_GAP, POD_H, POD_W, screenArt, SCREEN_H, SCREEN_W } from './safari/PodArt'
import {
  AXLES, AXLE_Y, nautilusBack, nautilusFront, NAUTILUS_RIM, NAUTILUS_W, PROP_X, PROP_Y, roverBack, roverFront, ROVER_DOOR, ROVER_H, ROVER_W, SEATS, WHEEL, wheelArt,
} from './safari/RoverArt'
import { sectionSteps } from './safari/sections'
import { beamArt } from './vehicles/kit'
import { type Livery, liveryOf } from './vehicles/livery'
import { crestRev, lendCrest } from './Crest'
import type { ParkVisit } from '../game/ParkVisit'
import type { PaintId } from '../game/progression/Livery'
import { BADGE_H, BADGE_W, badgeArt, type BadgeKind } from './safari/TaskBadge'
import { viewfinder } from './SanctuaryArt'
import { GARLAND_W, type SanctuaryRenderer } from './SanctuaryRenderer'
import { variantSheet } from './sprites/DinoVariants'
import { viewWidth } from './screen'
import { fill, oval } from './sprites/hdDraw'
import { dinoEggColor } from './sprites/HdDinosaurs'
import { OUTLINE, type BakedSheet } from './sprites/sheet'
import { SOLE } from './people/Figure'
import { moveFrame } from './people/moves'
import { drawStrip, turnFlip, turnFrame, type MoveStrip } from './people/sheets'
import { DINO_STEPS } from './sprites/dinoTurn'
import { dinoTurns, pastFront, Turns, turnSeconds, turnStep } from './turning'
import type { SpecialistSheets } from './people/SpecialistSheets'
import { SceneLight } from './SceneLight'
import { rocking, soft } from './softLight'

const MAX_DINO_H = 98
/** Planos de pisada: los animales al fondo, después el Rover y, delante de él, las personas. */
const PAWS = GROUND_Y + 2
const FEET = GROUND_Y + 5
const ROVER_TOP = GROUND_Y + 9 - ROVER_H
const PERCH = GROUND_Y - 33
const SPAN = SAFARI.islandW + SAFARI.bridgeW
const FONT = 'bold 10px "Courier New", monospace'
/** Cúpula y decoraciones de la Tienda: sitios dentro de la isla. */
const SHIELD_W = 1340
const SHIELD_H = 118
const DOME_LAMPS = [20, SAFARI.islandW - 44] as const
/** Los faroles comprados van en el puente, uno a cada lado (el del agua no se pone). */
const LANTERNS = [SAFARI.islandW + 44, SPAN - 44 - LANTERN_W] as const
/** (L4·62) Corralito de crías junto al huerto del laboratorio: sitio, ancho y cuántas caben. */
const PEN = { x: 1240, w: 156, babies: 3 } as const
const playpen = (): HTMLCanvasElement => playpenArt(PEN.w)
const hayBall = (): HTMLCanvasElement => hayBallArt(NURSERY.ballR, 8)
/** Horneado: piezas en caché, margen que se adelanta al Rover y tiempo por fotograma (ms) si falta algo a la vista. */
const CELLS = 14
const AHEAD = 620
const BEHIND = 60
const BUDGET = 20
const APPEAR = 0.35
/** Láminas que llevan la pintura y el emblema. */
const COATED = ['roverBack', 'roverFront', 'roverLit', 'subFront'] as const
const PHASES: readonly DayPhase[] = ['dawn', 'day', 'dusk', 'night']
const ENVS: readonly IslandEnv[] = ['land', 'shore', 'aviary', 'aquatic', 'lab', 'museum']
/** Cuánto llega la luz del cielo a cada isla: nada bajo techo y la mitad bajo el agua. */
const ENV_LIGHT: Readonly<Record<IslandEnv, number>> = { land: 1, shore: 1, aviary: 1, aquatic: 0.5, lab: 0, museum: 0 }
const DEPTHS: readonly Depth[] = [0, 1, 2, 3]
/** El puente va debajo; la estación, encima de los recintos: tapa sus juntas. */
const ORDER: readonly SectionPart[] = [3, 0, 2, 1]
const DRY = ORDER.map((_, i) => rangeOf('land', i as SectionPart))
const WET = ORDER.map((_, i) => rangeOf('aquatic', i as SectionPart))
const rangeIn = (env: IslandEnv, part: SectionPart): readonly [number, number] => (env === 'aquatic' ? WET : DRY)[part] ?? [0, 0]

/** Una pieza del recorrido con su dibujo: el que se ve (`now`) y el que se está horneando. */
interface Cell {
  island: number
  part: SectionPart
  now: PlotLayers | null
  sig: number
  ready: PlotLayers | null
  readySig: number
  job: Generator<void, void> | null
  jobSig: number
  out: PlotBuilder | null
  age: number
  used: number
}

/**
 * Safari en islas. Lee `w.safari` (nunca lo muta). Cada isla son dos recintos, uno por especie, y una estación
 * en medio; con su puente, cuatro piezas que se hornean por pasos antes de que lleguen a la vista. Por
 * fotograma solo se copian láminas y se mueve lo que tiene vida.
 */
export class SafariRenderer {
  /** Fotografía: sin barras de progreso y con todo horneado en el acto. */
  clean = false
  /** (L4·46 y 48) Pintura puesta y versión del emblema con la que se pintaron los vehículos. */
  private paint: PaintId = 'classic'
  private livery: Livery = liveryOf('classic')
  private rev = 0
  private readonly back = (): HTMLCanvasElement => roverBack(this.livery)
  private readonly day = (): HTMLCanvasElement => roverFront(false, this.livery)
  private readonly lit = (): HTMLCanvasElement => roverFront(true, this.livery)
  private readonly hull = (): HTMLCanvasElement => nautilusFront(this.livery)
  private readonly cells: Cell[] = Array.from({ length: CELLS }, () => ({ island: -1, part: 0, now: null, sig: 0, ready: null, readySig: 0, job: null, jobSig: 0, out: null, age: 0, used: 0 }))
  private readonly light = new SceneLight()
  private readonly turns = new Turns()
  private w: GameWorld | null = null
  /** (L5·8) Reserva visitada (null = la propia) y de qué visita son las piezas horneadas. */
  private guest: ParkVisit | null = null
  private host = 0
  private readonly names: string[] = []
  private readonly nameW: number[] = []
  private phase: DayPhase = 'day'
  private frame = 0
  private time = 0
  private view = 0
  private cam = 0
  private scene: SceneTiles | null = null
  private sceneKey = -1
  private sceneJob: Generator<void, SceneTiles> | null = null
  private sceneJobKey = -1
  private readonly art = new Map<string, HTMLCanvasElement>()
  private readonly wheels: HTMLCanvasElement[] = []
  private readonly eggs = new Map<SpeciesId | 'amber', HTMLCanvasElement>()
  private readonly screens = new Map<SpeciesId, HTMLCanvasElement>()
  private readonly crib: SpeciesId[] = []
  private cribAt = -1
  private readonly badges: Partial<Record<BadgeKind, HTMLCanvasElement>> = {}
  private labelIsland = -1
  private labelKind: IslandKind = 'mixed'
  private labelText = ''
  private labelW = 0

  draw(ctx: CanvasRenderingContext2D, w: GameWorld, dolls: SpecialistSheets, phase: DayPhase, bubbleHeart: HTMLCanvasElement, sanct: SanctuaryRenderer): void {
    const s = w.tour
    this.aim(w, phase, viewWidth(ctx))
    const cam = this.cam
    this.light.set(phase, ENV_LIGHT[s.env])
    this.bake(w.time)
    // Archipiélago al fondo y, sobre la viga del horizonte, (L3·19) el tren.
    const sea = this.backdrop(phase, this.guest?.card?.level ?? w.park.state.level)
    drawPlane(ctx, sea.far, cam * 0.1, this.view, w.time, w.lowPower, 1)
    if (!this.guest) sanct.drawTrain(ctx, w, phase)
    drawPlane(ctx, sea.mid, cam * 0.35, this.view, w.time, w.lowPower, 1)
    drawPlane(ctx, sea.ground, cam * 0.7, this.view, w.time, w.lowPower, 1)

    const first = Math.floor((cam - SAFARI.bridgeW / 2) / SPAN)
    const last = Math.floor((cam + this.view + SAFARI.bridgeW / 2) / SPAN)
    for (const z of DEPTHS) {
      this.layer(ctx, z)
      if (z === 1) {
        for (let i = first; i <= last; i++) this.props(ctx, w, i, sanct)
        for (const d of s.past) this.animal(ctx, w, d, s.pastEnv, 0, false)
        let panoTop = -1
        for (let k = 0; k < s.dinos.length; k++) {
          const d = s.dinos[k]
          if (!d) continue
          const top = d.station >= 0 ? stationTop(d.station) : this.animal(ctx, w, d, s.env, k, s.phase === 'tasks' && d.progress < 1)
          if (k === s.panoTarget) panoTop = top
          this.status(ctx, w, d, top, bubbleHeart)
          if (this.guest) this.name(ctx, d, k, top)
        }
        this.panorama(ctx, w, panoTop)
      } else if (z === 2) {
        this.vehicle(ctx, w, dolls)
        this.team(ctx, w, dolls)
      }
    }
    this.label(ctx, s)
  }

  /** De quién es el recorrido, desde dónde se mira y con qué luz. */
  private aim(w: GameWorld, phase: DayPhase, view: number): void {
    this.w = w
    this.phase = phase
    this.view = view
    this.cam = Math.round(w.tour.camX)
    this.guest = w.visit.on ? w.visit : null
    const host = this.guest ? this.guest.count : 0
    if (host === this.host) return
    // Es otro parque: nada de lo pintado sirve.
    this.host = host
    this.names.length = this.nameW.length = 0
    for (const c of this.cells) {
      c.island = -1
      c.now = c.ready = c.job = c.out = null
      c.sig = c.readySig = c.jobSig = c.age = c.used = 0
    }
  }

  /** Al ir de visita se queda la escena de antes hasta que lo que se va a ver está pintado: nada aparece a trozos. */
  prepare(w: GameWorld, phase: DayPhase, view: number): boolean {
    this.aim(w, phase, view)
    this.bake(w.time)
    this.backdrop(phase, this.guest?.card?.level ?? w.park.state.level)
    for (const c of this.cells) if (c.now && c.used === this.frame) c.age = APPEAR
    const last = Math.floor((this.cam + this.view + SAFARI.bridgeW) / SPAN)
    for (let i = Math.max(0, Math.floor((this.cam - SAFARI.bridgeW) / SPAN)); i <= last; i++) for (const part of ORDER) {
      if (this.seen(i, part, 0, 0) && !this.cells.some((c) => c.island === i && c.part === part && c.now !== null)) return false
    }
    return true
  }

  // ---------------------------------------------------------------- caché

  private bake(time: number): void {
    this.frame++
    const dt = Math.max(0, Math.min(0.1, time - this.time))
    this.time = time
    const t0 = performance.now()
    const sync = this.clean
    const from = Math.floor((this.cam - BEHIND - SAFARI.bridgeW) / SPAN)
    const to = Math.floor((this.cam + this.view + AHEAD + SAFARI.bridgeW) / SPAN)
    // Primero lo que se ve; después, lo que viene de camino.
    for (let pass = 0; pass < 2; pass++) for (let i = Math.max(0, from); i <= to; i++) for (const part of ORDER) {
      if (this.seen(i, part, 0, 0) !== (pass === 0) || !this.seen(i, part, BEHIND, AHEAD)) continue
      const c = this.claim(i, part)
      if (!c) continue
      const want = this.want(i, part)
      if (c.sig === want && c.now) {
        c.job = c.out = c.ready = null
        continue
      }
      if (c.ready && c.readySig === want) continue
      const hurry = sync || (pass === 0 && !c.now)
      if (pass === 1 && sync) continue
      while (performance.now() - t0 < (hurry ? (sync ? Infinity : BUDGET) : 1)) if (this.step(c, want)) break
    }
    this.swap(sync)
    for (const c of this.cells) if (c.now && c.used === this.frame) c.age = sync ? 99 : c.age + dt
  }

  private seen(i: number, part: SectionPart, before: number, after: number): boolean {
    const [a, b] = rangeIn(this.w?.tour.envAt(i) ?? 'land', part)
    const x0 = SafariSystem.islandStart(i) - this.cam
    return x0 + b > -before && x0 + a < this.view + after
  }

  /** Celda de una pieza; si no la tiene, la que lleve más tiempo sin usarse. */
  private claim(i: number, part: SectionPart): Cell | null {
    let free: Cell | null = null
    for (const c of this.cells) {
      if (c.island === i && c.part === part) {
        c.used = this.frame
        return c
      }
      if (c.used !== this.frame && (!free || c.used < free.used)) free = c
    }
    if (!free) return null
    free.island = i
    free.part = part
    free.now = free.ready = free.job = free.out = null
    free.sig = free.readySig = free.jobSig = free.age = 0
    free.used = this.frame
    return free
  }

  private speciesOf(i: number, part: SectionPart): SpeciesId | null {
    const l = this.w?.tour.speciesAt(i)
    return (part === 0 ? l?.[0] : part === 2 ? l?.[1] : null) ?? null
  }

  /** Huella de lo que cambia el dibujo de una pieza (nunca 0). */
  private want(i: number, part: SectionPart): number {
    const w = this.w
    if (!w) return 1
    const env = w.tour.envAt(i)
    let n = PHASES.indexOf(this.phase) * 6 + ENVS.indexOf(env) + 1
    if (part === 3) n = n * 7 + ENVS.indexOf(w.tour.envAt(i + 1))
    if (env === 'museum' && part !== 3) n = n * 1024 + this.museum(w)
    const id = this.speciesOf(i, part)
    if (id) {
      const e = this.guest ? this.guest.pen(id) : w.park.state.enclosures[id]
      n = ((n * 128 + SPECIES_IDS.indexOf(id) + 1) * 8 + (e?.fence ?? 1)) * 8 + HABITAT_IDS.indexOf(e?.habitat ?? 'forest')
    }
    return (n * 4 + part + 1) * 64 + (crestRev & 63)
  }

  private museum(w: GameWorld): number {
    return this.guest?.card ? this.guest.card.museum : w.museumMask
  }

  private spec(i: number, part: SectionPart): SectionSpec {
    const w = this.w
    const id = this.speciesOf(i, part)
    const e = id ? (this.guest ? this.guest.pen(id) : w?.park.state.enclosures[id]) : undefined
    const mask = w ? this.museum(w) : 0
    return {
      env: w?.tour.envAt(i) ?? 'land', part, species: id, habitat: e?.habitat ?? 'forest', fence: e?.fence ?? 1, phase: this.phase,
      seed: id ? SPECIES_IDS.indexOf(id) + 3 : part + 2, museum: SKELETON_IDS.filter((_, k) => (mask & (1 << k)) !== 0), next: w?.tour.envAt(i + 1) ?? 'land',
    }
  }

  /** Un paso de horneado; `true` cuando la pieza queda lista. */
  private step(c: Cell, want: number): boolean {
    if (!c.job || !c.out || c.jobSig !== want) {
      c.out = new PlotBuilder()
      c.jobSig = want
      c.job = sectionSteps(this.spec(c.island, c.part), c.out)
    }
    const card = this.guest?.card
    const mine = card ? lendCrest(card.crest) : null
    const done = c.job.next().done
    if (mine) lendCrest(mine)
    if (!done) return false
    c.ready = c.out.done()
    c.readySig = want
    c.job = c.out = null
    return true
  }

  /** Estrena lo terminado; lo que ya se veía cambia todo a la vez. */
  private swap(sync: boolean): void {
    let waiting = false
    for (const c of this.cells) {
      if (!c.now || c.used !== this.frame || !this.seen(c.island, c.part, 0, 0)) continue
      const want = this.want(c.island, c.part)
      if (c.sig !== want && c.readySig !== want) waiting = true
    }
    for (const c of this.cells) {
      if (!c.ready || (!sync && c.now && waiting && this.seen(c.island, c.part, 0, 0))) continue
      if (!c.now) c.age = 0
      c.now = c.ready
      c.sig = c.readySig
      c.ready = null
    }
  }

  private backdrop(phase: DayPhase, level: number): SceneTiles {
    const lv = level >= 5 ? 5 : 1
    const key = PHASES.indexOf(phase) * 8 + lv
    if (this.scene && key === this.sceneKey) return this.scene
    if (!this.scene || this.clean) {
      this.sceneJob = null
      this.sceneKey = key
      return (this.scene = bakeScene('archipelago', phase, lv))
    }
    if (!this.sceneJob || this.sceneJobKey !== key) {
      this.sceneJob = sceneSteps('archipelago', phase, lv)
      this.sceneJobKey = key
    }
    const r = this.sceneJob.next()
    if (r.done) {
      this.sceneJob = null
      this.sceneKey = key
      this.scene = r.value
    }
    return this.scene
  }

  /** Pintura y emblema de la Reserva: si cambian, los dos vehículos se vuelven a pintar. */
  dress(paint: PaintId): void {
    if (paint === this.paint && this.rev === crestRev) return
    this.paint = paint
    this.rev = crestRev
    this.livery = liveryOf(paint)
    for (const k of COATED) this.art.delete(k)
  }

  private img(key: string, make: () => HTMLCanvasElement): HTMLCanvasElement {
    let c = this.art.get(key)
    if (!c) this.art.set(key, (c = make()))
    return c
  }

  // ---------------------------------------------------------------- escenario

  private layer(ctx: CanvasRenderingContext2D, z: Depth): void {
    const still = this.w?.lowPower ?? false
    for (const part of ORDER) for (const c of this.cells) {
      if (c.part !== part || !c.now || c.used !== this.frame || !this.seen(c.island, part, FRINGE, FRINGE)) continue
      const left = SafariSystem.islandStart(c.island) - this.cam
      const a = Math.min(1, c.age / APPEAR)
      for (const l of c.now.layers) {
        if (l.z !== z) continue
        ctx.globalAlpha = a
        if (still) ctx.drawImage(l.img, left + l.x, 0)
        else drawSway(ctx, l, left, this.time)
      }
      ctx.globalAlpha = 1
      if (a < 1) continue
      // En bajo consumo solo quedan las luces, sin parpadeo.
      for (const m of c.now.life) if (m.z === z && (!still || m.k === 'glow')) drawMotion(ctx, m, left, still ? 0 : this.time)
      ctx.globalAlpha = 1
    }
  }

  /** Lo que cambia en cada isla sin volver a hornearla: cápsulas, decoraciones, Cúpula y festival. */
  private props(ctx: CanvasRenderingContext2D, w: GameWorld, i: number, sanct: SanctuaryRenderer): void {
    if (i < 0) return
    const s = w.tour
    const env = s.envAt(i)
    const x0 = SafariSystem.islandStart(i) - this.cam
    const lit = this.phase === 'night' || this.phase === 'dusk'
    // (L3·23) Banderines del festival en la baranda de los puentes.
    if (this.guest) {
      if (env === 'lab') this.pods(ctx, w, x0 + SAFARI.labStops[0])
      return
    }
    if (w.festival) {
      const a = env === 'aquatic' ? SAFARI.islandW + SAFARI.bridgeW / 2 + 150 : SAFARI.islandW + 12
      const b = SPAN - (s.envAt(i + 1) === 'aquatic' ? SAFARI.bridgeW / 2 + 150 : 12)
      const k = Math.round(1 + Math.sin(w.time * 2.6))
      for (let x = a; x < b; x += GARLAND_W) {
        const cut = Math.min(GARLAND_W, b - x)
        if (x0 + x < this.view && x0 + x + cut > 0) ctx.drawImage(sanct.garland(w.festival, k, this.phase), 0, 0, cut, 30, Math.round(x0 + x), 58, cut, 30)
      }
    }
    if (env === 'lab') {
      this.pods(ctx, w, x0 + SAFARI.labStops[0])
      if (w.park.state.nursery) this.playpen(ctx, w, x0 + PEN.x)
    }
    // (L3·31) Decoraciones: arco en el laboratorio, estatua en la primera isla terrestre y faroles en todas las de tierra.
    const decor = w.endgame.shop.decor
    if (decor !== 0 && env !== 'aquatic') {
      const wet = s.envAt(i + 1) === 'aquatic'
      if (decor & 2 && env === 'lab') ctx.drawImage(sanct.decor('arch', this.phase), Math.round(x0 + SAFARI.islandW + SAFARI.bridgeW / 2 - ARCH_W / 2), GROUND_Y + 4 - ARCH_H)
      // La estatua preside el centro del primer puente; si ahí hay una esclusa, se queda en la entrada de la isla.
      if (decor & 1 && s.isFirstLand(i)) ctx.drawImage(sanct.decor('statue', this.phase), Math.round(x0 + (wet ? SAFARI.islandW - 60 : SAFARI.islandW + SAFARI.bridgeW / 2) - STATUE_W / 2), GROUND_Y + 4 - STATUE_H)
      if (decor & 4) for (const [k, dx] of LANTERNS.entries()) {
        if (k === 1 && wet) continue
        const lx = x0 + dx
        if (lit) sanct.lampGlow(ctx, lx + LANTERN_W / 2, GROUND_Y + 24 - LANTERN_H, w.time)
        ctx.drawImage(sanct.decor('lanterns', this.phase), lx, GROUND_Y + 4 - LANTERN_H)
      }
    }
    // (L3·18) Faroles de la Cúpula y, con mal tiempo, su escudo cálido.
    if (w.park.state.dome && env !== 'aquatic') {
      const lamp = sanct.lamp(this.phase)
      const top = GROUND_Y + 4 - lamp.height
      for (const dx of DOME_LAMPS) {
        ctx.drawImage(lamp, x0 + dx, top)
        if (w.harshWeather) sanct.lampGlow(ctx, x0 + dx + lamp.width / 2, top + 8, w.time)
      }
      if (w.harshWeather) {
        ctx.globalAlpha = 0.6 + 0.15 * Math.sin(w.time * 1.4)
        ctx.drawImage(sanct.shield(SHIELD_W, SHIELD_H), x0 + (SAFARI.islandW - SHIELD_W) / 2, GROUND_Y + 2 - SHIELD_H)
        ctx.globalAlpha = 1
      }
    }
  }

  /** Cápsulas de la nave de incubación: los cuatro primeros huevos de la cola, con su monitor. */
  private pods(ctx: CanvasRenderingContext2D, w: GameWorld, cx: number): void {
    const left = Math.round(cx - PODS_W / 2)
    if (left > this.view || left + PODS_W < 0) return
    const q = this.guest ? NO_EGGS : w.incubator.state.queue
    const top = stationTop(0) + SCREEN_H + 3
    const back = this.img('podBack', podBack)
    const front = this.img('podFront', podFront)
    for (let i = 0; i < 4; i++) {
      const x = left + i * (POD_W + POD_GAP)
      const egg = q[i]
      const first = i === 0 && egg !== undefined
      const r = first ? w.incubator.currentRatio : 0
      ctx.drawImage(back, x, top)
      if (egg) {
        // Resplandor de la lámpara térmica: late más deprisa durante el enfoque.
        if (first) {
          ctx.globalAlpha = 0.2 + 0.08 * Math.sin(w.time * (w.incubator.focusing ? 9 : 3))
          oval(ctx, x + POD_W / 2, top + 28, 15, 18, '#ffb050')
          ctx.globalAlpha = 1
        }
        const k = 1 + r * 0.25
        const ew = Math.round((EGG_W + 2) * k)
        const eh = Math.round((EGG_H + 2) * k)
        // Tambaleo al estar a punto de eclosionar.
        const wob = r > 0.85 ? (Math.floor(w.time * 8) % 2 ? 1 : -1) : 0
        const ex = x + Math.round((POD_W - ew) / 2) + wob
        const ey = top + POD_FLOOR - eh
        ctx.drawImage(this.egg(egg.species, egg.amber), ex, ey, ew, eh)
        if (egg.amber || egg.rare) {
          const tw = Math.floor(w.time * 3 + i) % 3
          fill(ctx, ex + ew - 4 + tw, ey + 4, 1, 3, '#fffbeb')
          fill(ctx, ex + ew - 5 + tw, ey + 5, 3, 1, '#fffbeb')
        }
        if (r > 0.85) for (const [dx, dy, dw, dh] of CRACKS) fill(ctx, ex + Math.round(ew * dx), ey + Math.round(eh * dy), dw, dh, OUTLINE)
        ctx.drawImage(this.screen(egg.species), x + ((POD_W - SCREEN_W) >> 1), top - SCREEN_H - 3)
      }
      ctx.drawImage(front, x, top)
      // Indicador: verde el que se incuba, ámbar los que esperan y apagado el vacío.
      const gx = x + (POD_W - GAUGE_W) / 2
      if (egg) fill(ctx, gx, top + POD_FLOOR + GAUGE_Y, first ? Math.max(1, Math.round(GAUGE_W * r)) : 3, 3, first ? '#4ade80' : '#f59e0b')
    }
  }

  /** (L4·62) Corralito junto al huerto: hasta tres crías de la guardería corretean con una bola de heno. */
  private playpen(ctx: CanvasRenderingContext2D, w: GameWorld, x0: number): void {
    const left = Math.round(x0)
    if (left > this.view || left + PEN.w < 0) return
    const img = this.img('pen', playpen)
    ctx.drawImage(this.light.of(img), left, PAWS + 9 - img.height)
    const sec = Math.floor(w.time)
    if (sec !== this.cribAt) {
      this.cribAt = sec
      w.park.cribSpecies(this.crib, PEN.babies)
    }
    // La bola va y viene; las crías la siguen cada una a su paso.
    const roll = Math.sin(w.time * 0.5) * (PEN.w / 2 - 26)
    for (let i = 0; i < this.crib.length; i++) {
      const id = this.crib[i]
      if (!id) continue
      const sheet = variantSheet(id, false, 'normal', i === 1)
      const t = w.time * (0.42 + i * 0.09) + i * 2.1
      const dir = Math.cos(t)
      const moving = Math.abs(dir) > 0.45
      const cx = Math.round(left + PEN.w / 2 + Math.sin(t) * (PEN.w / 2 - 30))
      const hop = moving ? 0 : Math.round(Math.abs(Math.sin(w.time * 5 + i * 2)) * 4)
      oval(ctx, cx, PAWS + 3, Math.round(sheet.frameWidth * GROWTH.hatchlingScale * 0.34), 2, '#00000033')
      this.sheet(ctx, sheet, moving ? 'walk' : 'idle', Math.floor(w.time * (moving ? 9 : 4) + i), cx, PAWS + 3 - hop, GROWTH.hatchlingScale, dir < 0)
    }
    const hay = this.img('hay', hayBall)
    const size = hay.height
    const f = ((Math.round(((roll / NURSERY.ballR) / (Math.PI * 2)) * 8) % 8) + 8) % 8
    ctx.drawImage(this.light.of(hay), f * size, 0, size, size, Math.round(left + PEN.w / 2 + roll - size / 2), PAWS + 6 - size, size, size)
  }

  private egg(id: SpeciesId, amber: boolean): HTMLCanvasElement {
    const key = amber ? 'amber' : id
    let c = this.eggs.get(key)
    if (!c) this.eggs.set(key, (c = eggArt(amber ? 'amber' : SPECIES[id].diet, dinoEggColor(id))))
    return c
  }

  private screen(id: SpeciesId): HTMLCanvasElement {
    let c = this.screens.get(id)
    if (!c) this.screens.set(id, (c = screenArt(id)))
    return c
  }

  // ---------------------------------------------------------------- animales

  /** Dibuja un animal en su recinto y devuelve su altura en pantalla. */
  private animal(ctx: CanvasRenderingContext2D, w: GameWorld, d: SafariDino, env: IslandEnv, k: number, attended: boolean): number {
    const pen = this.guest?.pen(d.species)
    const sheet = pen ? variantSheet(d.species, false, pen.morph, false, 0, false, false, pen.region) : variantSheet(d.species, false, 'normal', k === 1)
    const { diet } = SPECIES[d.species]
    const k2 = Math.min(1, MAX_DINO_H / sheet.frameHeight)
    const cx = Math.round(d.x + d.off - this.cam)
    const wide = Math.round(sheet.frameWidth * k2 * 0.36)
    let anim = d.happy > 0 ? 'roar' : attended ? 'eat' : d.moving ? 'walk' : 'idle'
    let bottom = PAWS
    if (diet === 'swimmer') {
      // A media agua, subiendo y bajando; se acerca al fondo cuando lo atienden.
      bottom = GROUND_Y - 14 + Math.round(Math.sin(w.time * 1.6 + k) * 3 - d.wade * (14 + Math.sin(d.clock * 0.55 + k * 2) * 12))
      if (anim === 'idle') anim = 'walk'
    } else if (diet === 'flyer') {
      // Posado en su percha del palacio, o planeando por él.
      bottom = Math.round(PERCH + d.wade * (Math.sin(w.time * 1.3 + k * 2) * 8 - 8))
      if (d.wade > 0.02 && d.happy <= 0) anim = 'walk'
    }
    const sink = env === 'shore' ? Math.round(SafariSystem.shoreSink(d)) : 0
    bottom += sink
    if (diet !== 'swimmer' && diet !== 'flyer' && sink === 0) {
      oval(ctx, cx, PAWS, wide, 3, '#00000033')
      // (L3·34) Pausa visual: beben mientras descansas la vista.
      if (env === 'land' && w.eyeBreak.active && !attended && !d.moving && d.happy <= 0) {
        anim = 'drink'
        drawPuddle(ctx, Math.round(cx + d.dir * sheet.frameWidth * k2 * 0.34), PAWS + 1, w.time)
      }
    }
    const tick = Math.floor(w.time * (anim === 'eat' ? 5 : anim === 'walk' ? 6 : 4) + k)
    if (sink > 0) {
      const px = d.x - this.cam - (d.side < 0 ? AMPHIBIAN.safariHomes[0] - SAFARI.zones[0][0] : AMPHIBIAN.safariHomes[1] - SAFARI.zones[1][1] + AMPHIBIAN.safariPool)
      clipPool(ctx, px, px + AMPHIBIAN.safariPool)
      this.beast(ctx, w, d, sheet, anim, tick, cx, bottom, k2)
      ctx.restore()
      wadeRipples(ctx, cx, wide, w.time + k, false)
    } else this.beast(ctx, w, d, sheet, anim, tick, cx, bottom, k2)
    return bottom - Math.round(sheet.frameHeight * k2)
  }

  /** El animal de lado o, si acaba de cambiar de sentido, dándose la vuelta. */
  private beast(ctx: CanvasRenderingContext2D, w: GameWorld, d: SafariDino, sheet: BakedSheet, anim: string, tick: number, cx: number, bottom: number, k: number): void {
    const p = this.turns.progress(d, d.dir, w.time, turnSeconds(sheet.frameWidth * k))
    dinoTurns.warm(sheet, w.time)
    const step = turnStep(p)
    if (p >= 1 || step === DINO_STEPS) return this.sheet(ctx, sheet, anim, tick, cx, bottom, k, d.dir === 1)
    if (step === 0) return this.sheet(ctx, sheet, anim, tick, cx, bottom, k, d.dir === -1)
    const img = dinoTurns.frame(sheet, step)
    FieldArt.drawScaled(ctx, this.light.of(img), 0, 0, img.width, img.height, cx, bottom - (step & 1), k, pastFront(step) === (d.dir === 1))
  }

  private status(ctx: CanvasRenderingContext2D, w: GameWorld, d: SafariDino, top: number, heart: HTMLCanvasElement): void {
    const cx = Math.round(d.x + d.off - this.cam)
    if (!this.clean && (w.tour.phase === 'tasks' || d.progress > 0)) bar(ctx, cx - 30, Math.max(30, top - 8), 60, d.progress, d.progress >= 1 ? '#4ade80' : '#fbbf24')
    if (d.happy <= 0 || d.station >= 0) return
    ctx.globalAlpha = Math.min(1, d.happy)
    ctx.drawImage(heart, cx - 6, Math.max(26, top - 24) - (Math.floor(w.time * 3) % 2))
    ctx.globalAlpha = 1
  }

  /** Cartel con el apodo de cada animal de la Reserva visitada (o su especie, si no lo tiene). */
  private name(ctx: CanvasRenderingContext2D, d: SafariDino, k: number, top: number): void {
    if (this.clean || d.station >= 0 || !this.guest) return
    ctx.font = FONT
    const id = SPECIES_IDS.indexOf(d.species)
    let text = this.names[id]
    if (text === undefined) {
      text = this.names[id] = this.guest.pen(d.species)?.nickname || SPECIES[d.species].name
      this.nameW[id] = Math.ceil(ctx.measureText(text).width) + 8
    }
    const w = this.nameW[id] ?? 0
    const x = Math.round(d.x + d.off - this.cam - w / 2)
    // Por encima del animal y de su barra; los más altos lo llevan junto a la cabeza, sin subirse al cielo que se desvanece.
    const y = Math.max(46 + k * 2, top - 26)
    fill(ctx, x - 1, y - 1, w + 2, 14, '#b45309')
    fill(ctx, x, y, w, 12, 'rgba(26,28,44,0.88)')
    ctx.fillStyle = '#fef3c7'
    ctx.fillText(text, x + 4, y + 9)
  }

  /** (L3·21) Visor de la parada panorámica: encuadre, piloto REC y estrellas. */
  private panorama(ctx: CanvasRenderingContext2D, w: GameWorld, top: number): void {
    const s = w.tour
    const d = s.panoLeft > 0 ? s.dinos[s.panoTarget] : undefined
    if (!d || top < 0) return
    const cx = Math.round(d.x + d.off - this.cam)
    const half = 72 - Math.round(Math.min(1, s.panoLeft) * 10)
    const y0 = Math.max(18, top - 8)
    const my = Math.round((y0 + GROUND_Y) / 2)
    viewfinder(ctx, cx - half, y0, cx + half, GROUND_Y + 8, 10)
    fill(ctx, cx - 2, my - 2, 5, 1, '#fef3c7')
    fill(ctx, cx, my - 4, 1, 5, '#fef3c7')
    if (Math.floor(w.time * 3) % 2 === 0) fill(ctx, cx - half + 5, y0 + 5, 4, 4, '#ef4444')
    for (let st = 0; st < 3; st++) fill(ctx, cx + half - 20 + st * 6, y0 + 5, 4, 4, '#fde047')
  }

  // ---------------------------------------------------------------- vehículo y equipo

  private vehicle(ctx: CanvasRenderingContext2D, w: GameWorld, dolls: SpecialistSheets): void {
    const s = w.tour
    const night = this.phase === 'night'
    const sub = this.aquaticAt(s, s.roverX)
    const left = Math.round(s.roverX - this.cam - ROVER_W / 2)
    if (left > this.view || left + ROVER_W < -40) return
    const bob = sub ? Math.round(rocking(Math.sin(w.time * 1.5) * 2)) - 12 : s.moving && Math.floor(s.roverX / 9) % 5 === 0 ? 1 : 0
    const top = ROVER_TOP + bob
    const door = top + (sub ? NAUTILUS_RIM : ROVER_DOOR)
    if (!sub) oval(ctx, left + ROVER_W / 2, GROUND_Y + 10, ROVER_W / 2 - 6, 3, '#00000040')
    ctx.drawImage(this.light.of(sub ? this.img('subBack', nautilusBack) : this.img('roverBack', this.back)), left, top)
    ctx.save()
    ctx.beginPath()
    ctx.rect(left, 0, ROVER_W, door)
    ctx.clip()
    for (let i = s.members.length - 1; i >= 0; i--) {
      const m = s.members[i]
      if (m?.inRover) this.doll(ctx, dolls.strip(m.id, w.team.member(m.id), w.wardrobe[m.id], null, 'ride'), w.time + i * 1.4, 0, left + (SEATS[SEATS.length - 1 - i] ?? 36) + 2, door + 28 - SOLE, false)
    }
    ctx.restore()
    if (sub) {
      ctx.drawImage(this.light.of(this.img('subFront', this.hull)), left, top)
      this.propeller(ctx, left + PROP_X, top + PROP_Y, w.time, s.moving)
      ctx.globalAlpha = soft.beam
      ctx.drawImage(this.img('subBeam', subBeam), left + NAUTILUS_W - 16, top + 26)
      ctx.globalAlpha = 1
      return
    }
    ctx.drawImage(this.light.of(night ? this.img('roverLit', this.lit) : this.img('roverFront', this.day)), left, top)
    if (this.wheels.length === 0) for (let k = 0; k < 4; k++) this.wheels.push(wheelArt(k))
    const wheel = this.wheels[((Math.floor(s.roverX / 3) % 4) + 4) % 4]
    if (wheel) for (const a of AXLES) ctx.drawImage(this.light.of(wheel), left + a - WHEEL / 2, ROVER_TOP + AXLE_Y - WHEEL / 2)
    if (night) {
      ctx.globalAlpha = soft.beam
      ctx.drawImage(this.img('roverBeam', roverBeam), left + 278, top + 44)
      ctx.globalAlpha = 1
    }
  }

  /** Hélice de canto y su estela de burbujas. */
  private propeller(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, moving: boolean): void {
    const a = time * (moving ? 14 : 3)
    for (let b = 0; b < 3; b++) {
      const v = Math.cos(a + (b * Math.PI * 2) / 3)
      const l = Math.round(Math.abs(v) * 17)
      const py = v < 0 ? y - l : y
      fill(ctx, x - 3, py - 1, 6, l + 2, OUTLINE)
      fill(ctx, x - 2, py, 4, l, v < 0 ? '#f5c85a' : '#c98a34')
    }
    fill(ctx, x - 4, y - 4, 11, 8, OUTLINE)
    fill(ctx, x - 3, y - 3, 9, 6, '#8fa0b4')
    fill(ctx, x - 3, y - 3, 9, 2, '#d8e2ee')
    const n = moving ? 9 : 3
    ctx.fillStyle = 'rgba(224,242,254,0.8)'
    for (let b = 0; b < n; b++) {
      const u = (time * (moving ? 1.1 : 0.5) + b / n) % 1
      const r = b % 3 === 0 ? 3 : 2
      ctx.fillRect(Math.round(x - 8 - u * (moving ? 60 : 14)), Math.round(y - 6 + (b % 4) * 5 - u * 26), r, r)
    }
  }

  private team(ctx: CanvasRenderingContext2D, w: GameWorld, dolls: SpecialistSheets): void {
    const s = w.tour
    for (let i = 0; i < s.members.length; i++) {
      const m = s.members[i]
      if (!m || m.inRover) continue
      const x = Math.round(m.x - this.cam)
      const spun = m.spin > 0 ? 1 - m.spin / CREW_STAGE.turn : -1
      const anim = spun >= 0 ? 'turn' : m.walking ? 'walk' : m.working ? 'work' : 'idle'
      const wet = this.aquaticAt(s, m.x)
      if (!wet) oval(ctx, x, FEET, 11, 2, '#00000038')
      const strip = dolls.strip(m.id, w.team.member(m.id), w.wardrobe[m.id], wet ? 'dive' : null, anim)
      if (strip.move === 'turn') drawStrip(ctx, this.light.of(strip.canvas), turnFrame(spun), x, FEET - SOLE, turnFlip(spun, m.dir))
      else this.doll(ctx, strip, w.time + i, m.x * m.dir, x, FEET - SOLE, m.dir === -1)
      if (wet) {
        // Burbujas del regulador.
        const hy = FEET - 57
        for (let b = 0; b < 3; b++) {
          const u = (w.time * 0.9 + b * 0.37 + i * 0.21) % 1
          fill(ctx, Math.round(x + 6 + Math.sin(w.time * 3 + b * 2 + i) * 2), Math.round(hy - 18 - u * 26), b === 0 ? 2 : 1, b === 0 ? 2 : 1, 'rgba(224,242,254,0.85)')
        }
      }
      if (!m.working) continue
      const st = s.dinos[m.target]?.station ?? -1
      this.badge(ctx, st >= 2 ? 'museum' : st >= 0 ? 'lab' : TASK_OF[m.id], x, FEET - 76 - Math.floor(w.time * 3) % 2)
    }
  }

  private badge(ctx: CanvasRenderingContext2D, kind: BadgeKind, cx: number, bottom: number): void {
    let c = this.badges[kind]
    if (!c) this.badges[kind] = c = badgeArt(kind)
    ctx.drawImage(c, Math.round(cx) - (BADGE_W >> 1), bottom - BADGE_H)
  }

  /** ¿Cae esta x del mundo bajo el agua (isla submarina y medio puente a cada lado)? */
  private aquaticAt(s: SafariSystem, x: number): boolean {
    return s.envAt(Math.floor((x + SAFARI.bridgeW / 2) / SPAN)) === 'aquatic'
  }

  /** Cartel de la isla: se ve al llegar y se retira cuando el equipo se pone a trabajar. */
  private label(ctx: CanvasRenderingContext2D, s: SafariSystem): void {
    if (this.clean || !s.hasDinos || s.phase === 'back' || s.phase === 'leave') return
    const a = s.phase === 'tasks' ? 1 - s.islandProgress * 8 : 1
    if (a <= 0) return
    if (s.island !== this.labelIsland || s.kind !== this.labelKind || this.labelText === '') {
      this.labelIsland = s.island
      this.labelKind = s.kind
      this.labelText = t('safari.island', { n: s.island + 1, kind: t(`safari.kind.${s.kind}`) })
      ctx.font = FONT
      this.labelW = Math.ceil(ctx.measureText(this.labelText).width) + 10
    }
    const at = SafariSystem.islandStart(s.island) + (GATES[0] + GATES[1]) / 2 - this.cam
    if (at > this.view + this.labelW / 2 || at + this.labelW / 2 < 0) return
    // Se lee entero desde que asoma: cerca del borde se queda junto a él.
    const x = Math.round(Math.max(LABEL_PAD, Math.min(this.view - this.labelW - LABEL_PAD, at - this.labelW / 2)))
    ctx.globalAlpha = a * Math.min(1, Math.max(0, (this.view + this.labelW / 2 - at) / 60))
    fill(ctx, x - 1, 29, this.labelW + 2, 15, LABEL_EDGE[s.env])
    fill(ctx, x, 30, this.labelW, 13, 'rgba(26,28,44,0.88)')
    ctx.font = FONT
    ctx.fillStyle = '#fde68a'
    ctx.fillText(this.labelText, x + 5, 40)
    ctx.globalAlpha = 1
  }

  private sheet(ctx: CanvasRenderingContext2D, sheet: BakedSheet, anim: string, tick: number, cx: number, bottom: number, k: number, flip: boolean): void {
    const row = sheet.rows[anim] ?? 0
    const count = sheet.frames[anim] ?? 1
    FieldArt.drawScaled(ctx, this.light.of(sheet.canvas), (tick % count) * sheet.frameWidth, row * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, cx, bottom, k, flip)
  }

  private doll(ctx: CanvasRenderingContext2D, s: MoveStrip, clock: number, walked: number, cx: number, top: number, flip: boolean): void {
    drawStrip(ctx, this.light.of(s.canvas), moveFrame(s.move, clock, 1, walked), Math.round(cx), top, flip)
  }
}

/** Las cápsulas de la Reserva visitada están vacías: sus huevos no van en el código. */
const NO_EGGS: readonly Egg[] = []
const roverBeam = (): HTMLCanvasElement => beamArt('#ffe9a8')
const subBeam = (): HTMLCanvasElement => beamArt('#d8fbff')
/** Grietas del huevo a punto de abrirse: posición relativa y tamaño. */
const CRACKS: readonly (readonly [number, number, number, number])[] = [[0.3, 0.3, 1, 4], [0.34, 0.42, 4, 1], [0.5, 0.36, 1, 3], [0.66, 0.3, 1, 5], [0.6, 0.46, 3, 1]]
/** Px entre el cartel de la isla y el borde de la ventana. */
const LABEL_PAD = 8
const LABEL_EDGE: Readonly<Record<IslandEnv, string>> = { land: '#f59e0b', shore: '#34d399', aviary: '#f472b6', aquatic: '#38bdf8', lab: '#a78bfa', museum: '#e9dfc7' }

/** Alto en pantalla de cada puesto: cápsulas con su monitor, despensa y esqueletos montados. */
function stationTop(station: number): number {
  return station === 0 ? GROUND_Y - 1 - POD_H - SCREEN_H - 3 : station === 1 ? 52 : 44
}

/** (L3·23) Banderines del festival a lo largo de la baranda del puente (solo fillRect). */
function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, color: string): void {
  const r = Math.max(0, Math.min(1, ratio))
  fill(ctx, x - 1, y - 1, w + 2, 5, OUTLINE)
  fill(ctx, x, y, w, 3, '#1a2421')
  fill(ctx, x, y, Math.round(w * r), 3, color)
}
