import { GAME_HEIGHT, GROUND_Y, PX_PER_METRE, SKY } from '../../game/config'
import { SKY_GOOD_COLOR, type GameWorld } from '../../game/GameWorld'
import { SPECIES } from '../../game/speciesCatalog'
import type { PlayableBiomeId } from '../../game/world/biomes'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { skyY, skyZoneOf, type SkyZone } from '../../game/world/Levels'
import { pickGood, SKY_GOODS, type SkyField, type SkyGood, type SkyPeak } from '../../game/world/Sky'
import { dipAt, type SkyVisit } from '../../game/world/SkyVisit'
import { type CrewRenderer, crewLook } from '../CrewRenderer'
import { drawDestinationArt } from '../destinations'
import type { LiveDestination } from '../destinations/Stage'
import { FieldArt } from '../FieldArt'
import { corners, fadeTop, LevelSign } from '../LevelSign'
import { lightArt } from '../mine/props'
import { moveFrame } from '../people/moves'
import { drawStrip } from '../people/sheets'
import type { SpecialistSheets } from '../people/SpecialistSheets'
import type { SceneLight } from '../SceneLight'
import { hash } from '../sprites/dino/Raster'
import { dinoSheets } from '../sprites/HdDinosaurs'
import { OUTLINE } from '../sprites/sheet'
import type { HeliRenderer } from '../vehicles/HeliRenderer'
import { wingFrame } from '../wings'
import { FIND_FOOT, findSpan, findSteps } from './finds'
import { lineOf, PEAK_DEEP, PEAK_TOP, peakSteps } from './peaks'
import { BAG_W, bagArt, BALLOON_CY, BALLOON_W, balloonArt, bridgePost, DOME_H, DOME_W, domeArt, GOOD, goodArt, PLANK_W, plankArt, POST_H, POST_W, ROPES, WING_BAR, wingArt } from './props'
import { cloudSteps, DECK, DECK_H, DISC, discY, FAR_K, MID_K, RIMS, sceneSteps, sceneTop, SEA_FAR, SEA_MID, type SkyClouds, type SkyScene, SWAP, veilSteps } from './scenes'
import { SkyBaker, type Slot } from './SkyBaker'

/** Hasta cuándo (px que ha bajado) se sigue viendo algo de la isla. */
export const ISLE_GONE = GAME_HEIGHT + 2
/** Px de aire entre la línea del suelo y los patines: en el helipuerto de la isla y en las plataformas de las cimas. */
const PAD_ISLE = 1
const PAD_PEAK = 3
/** Láminas del horneado. */
const SCENE = 0
const CLOUDS = 1
const VEIL = 2
const PEAK = 3
const FIND = 4
const keyOf = (kind: number, tier = 0, i = 0, done = false): number => kind * 1000 + (tier + 1) * 100 + i * 2 + (done ? 1 : 0)
/** Color de cada paisaje en los rótulos y en lo que flota en el aire. */
const ZONE_INK: Readonly<Record<SkyZone, string>> = { jungle: '#d3f29a', spires: '#ffe0b0', clouds: '#dff0ff', nests: '#ffd0a0', floating: '#e2ccff' }
const AIR: Readonly<Partial<Record<PlayableBiomeId, readonly [string, string]>>> = {
  frost_plateau: ['#ffffff', '#dfeeff'], ash_peaks: ['#ffb070', '#b8a8a0'], magnolia_vale: ['#ffd0e4', '#ffffff'], ochre_dunes: ['#ffe2a8', '#f4c888'], mirror_salt: ['#ffffff', '#cfe8ff'],
}
const LEAVES: readonly [string, string] = ['#e6f7a8', '#fff3c0']
/** Nubecillas sueltas de cada tramo y cuántas pasan por delante de todo. */
const WISPS = 9
/** Pasamanos de los puentes, px sobre las tablas. */
const RAIL = 27
/** A qué escala y a qué distancia vuelan los adultos sobre un nido. */
const FAR_WING = 0.6
/** Las dos hojas de la cúpula. */
const HALVES = [0, 1] as const
/** Opacidad de lo nuevo mientras se funde sobre lo de antes. */
const faded = (s: Slot, a: number): number => (s.old || s.fade < 1 ? a * s.fade : a)

/**
 * Lo que se ve por encima de la isla: el cielo con sus torres y mares de nubes, las cimas con sus hallazgos, los puentes,
 * el helicóptero y la gente. Solo lee el mundo. Las alturas (`alt`) son px sobre el suelo de la isla, y x = 0 es el
 * helipuerto; `SkyVisit.screenY` dice en qué fila de la ventana cae cada una.
 */
export class SkyRenderer {
  private readonly baker = new SkyBaker((key, phase) => this.start(key, phase))
  private readonly sign = new LevelSign()
  private readonly look = crewLook()
  private readonly wing = wingArt()
  private readonly bag = bagArt()
  private readonly balloon = balloonArt()
  private readonly post = bridgePost()
  private readonly planks = [plankArt(0), plankArt(1), plankArt(2)] as const
  private readonly goods = {} as Record<SkyGood, HTMLCanvasElement>
  private readonly halos = {} as Record<SkyGood, HTMLCanvasElement>
  private dome: { glass: HTMLCanvasElement; ring: HTMLCanvasElement } | null = null
  private field: SkyField | null = null
  private seed = -1
  private biome: PlayableBiomeId = 'fern_valley'
  /** Colores de las cuerdas a la hora que es. */
  private ropePhase: DayPhase | null = null
  private rope: readonly [string, string] = ['', '']
  /** Hasta dónde llega el agua o la roca antes del aire libre (0 = no hay). */
  private rim = 0
  private last = 0
  private quiet = 0

  constructor(private readonly crew: CrewRenderer, private readonly dolls: SpecialistSheets, private readonly heli: HeliRenderer, private readonly light: SceneLight) {
    for (const g of SKY_GOODS) {
      this.goods[g] = goodArt(g)
      this.halos[g] = lightArt(SKY_GOOD_COLOR[g])
    }
    this.look.kit = 'sky'
    this.look.bars = this.look.cheer = this.look.wet = false
  }

  // ---------------------------------------------------------------- horneado

  private start(key: number, phase: DayPhase): Generator<void, unknown> {
    const kind = Math.floor(key / 1000)
    const tier = Math.floor((key % 1000) / 100) - 1
    const i = (key % 100) >> 1
    const f = this.field
    if (kind === SCENE) return sceneSteps(this.biome, tier, this.seed, phase)
    if (kind === CLOUDS) return cloudSteps(this.biome, phase)
    if (kind === VEIL) return veilSteps(this.biome, phase)
    const p = f?.peak(tier, i)
    if (!p) return nothing()
    return kind === PEAK ? peakSteps(this.biome, tier, p, phase) : findSteps(this.biome, p.kind, p.seed, phase, key % 2 === 1)
  }

  private open(f: SkyField): void {
    if (this.field === f) return
    // Mismos pilares con hallazgos nuevos: lo pintado sirve hasta que esté lo siguiente.
    const same = this.field?.biome === f.biome && this.field.isle.seed === f.isle.seed
    this.field = f
    this.biome = f.biome
    this.seed = f.isle.seed
    this.rim = RIMS[f.biome] ?? 0
    this.baker.renew(!same)
  }

  /** Mientras suben al helicóptero se va pintando lo primero que se va a ver; sin nadie arriba, se olvida. */
  warmUp(w: GameWorld, width: number): void {
    const v = w.skyVisit
    const dt = Math.max(0, Math.min(0.1, w.time - this.last))
    if (v.above) return
    this.last = w.time
    this.heli.warm(w.livery.paint)
    const f = v.field
    if (!v.on || !f) {
      if ((this.quiet += dt) > 40) this.baker.clear()
      return
    }
    this.quiet = 0
    this.open(f)
    this.baker.begin(w.dayNight.phase, w.time)
    this.baker.ask(keyOf(SCENE, -1), false)
    if (this.rim > 0) this.baker.ask(keyOf(VEIL), false)
    this.baker.ask(keyOf(CLOUDS), false)
    this.baker.ask(keyOf(SCENE, v.tier), false)
    this.askRow(v, f, v.tier, f.row(v.tier).pad - width * SKY.view.heli, width, false)
    this.baker.run(dt, 6)
  }

  /** Pide las cimas de una altura que se ven y, después, las que están al lado. */
  private askRow(v: SkyVisit, f: SkyField, tier: number, vx: number, width: number, now: boolean): void {
    const peaks = f.row(tier).peaks
    for (const wide of [false, true] as const) for (let i = 0; i < peaks.length; i++) {
      const p = peaks[i]
      if (!p) continue
      const seen = Math.abs(p.x - vx - width / 2) < (width + p.w) / 2 + 40
      if (seen === wide || (wide && Math.abs(p.x - vx - width / 2) > (width + p.w) / 2 + 620)) continue
      this.baker.ask(keyOf(PEAK, tier, i), now && seen)
      const at = f.site(tier, i)
      if (at < 100) this.baker.ask(keyOf(FIND, tier, i), now && seen)
      // Cómo queda se va pintando cuando ya les falta poco.
      if (at >= 100 || (at > 35 && tier === v.tier)) this.baker.ask(keyOf(FIND, tier, i, true), now && seen && at >= 100)
    }
  }

  // ---------------------------------------------------------------- en el helipuerto de la isla

  /** El helicóptero posado en la isla, en las coordenadas del equipo; en la Laguna, dentro de su cúpula de aire. */
  drawParked(ctx: CanvasRenderingContext2D, w: GameWorld, x: number, a: number): void {
    const v = w.skyVisit
    if (v.above) return
    const phase = w.dayNight.phase
    const rotor = v.on ? v.heli.rotor : 0
    const up = v.on ? Math.max(0, Math.round(v.heli.y)) : 0
    this.heli.draw(ctx, w, x, GROUND_Y - PAD_ISLE - up, rotor, v.on ? v.heli.lean : 0, phase, a)
    if (w.expedition.biome === 'coral_lagoon') this.drawDome(ctx, x, GROUND_Y + 2 - up, 0, a)
    else this.heli.drawWash(ctx, w.time, x, GROUND_Y, up, rotor, dustOf(w.expedition.biome), a)
  }

  /** Cúpula de aire: `gap` 0 cerrada, 1 abierta del todo, con cada mitad recogida a su lado. */
  private drawDome(ctx: CanvasRenderingContext2D, x: number, base: number, gap: number, a: number): void {
    const d = (this.dome ??= domeArt())
    const half = DOME_W / 2
    const off = Math.round(gap * half * 0.94)
    const drop = Math.round(gap * 10)
    ctx.globalAlpha = a
    const ring = this.light.of(d.ring)
    if (off === 0) {
      ctx.drawImage(d.glass, x - half, base - DOME_H)
      ctx.drawImage(ring, x - half, base - 6)
    } else for (const s of HALVES) {
      // Las hojas se recogen hacia fuera, una sobre otra.
      const wide = Math.max(24, Math.round(half * (1 - gap * 0.72)))
      const at = s === 0 ? x - half - off * 0.28 : x + half - wide + off * 0.28
      ctx.drawImage(d.glass, s * half, 0, half, DOME_H, Math.round(at), base - DOME_H + drop, wide, DOME_H - drop)
      ctx.drawImage(ring, s * half, 0, half, 12, Math.round(at), base - 6, wide, 12)
    }
    ctx.globalAlpha = 1
  }

  // ---------------------------------------------------------------- por encima de la isla

  /** El fondo: se dibuja antes que lo que quede a la vista de la isla. `opacity`: la del paisaje; `bare`: sin fondo. */
  drawBack(ctx: CanvasRenderingContext2D, w: GameWorld, width: number, opacity: number, bare: boolean): void {
    const v = w.skyVisit
    const f = v.field
    if (!f) return
    const dt = Math.max(0, Math.min(0.1, w.time - this.last))
    this.last = w.time
    this.quiet = 0
    this.open(f)
    const phase = w.dayNight.phase
    const vx = v.view.px + w.view.px
    const vy = v.view.y
    const seg = segment(vy)
    const b = this.baker
    b.begin(phase, w.time)
    const scene = b.ask(keyOf(SCENE, seg), true)
    const clouds = b.ask(keyOf(CLOUDS), true)
    const veil = this.rim > 0 && vy < this.rim + GAME_HEIGHT * 2 ? b.ask(keyOf(VEIL), true) : null
    for (let t = 0; t < SKY.levels; t++) if (shown(v, t)) this.askRow(v, f, t, vx, width, true)
    if (v.phase === 'ride') {
      // Lo que viene: el paisaje del tramo siguiente y las cimas a las que van.
      const next = v.leaving ? Math.min(seg, seg - 1) : v.tier > seg ? seg + 1 : v.tier
      if (next !== seg && next >= -1) b.ask(keyOf(SCENE, next), false)
      if (!v.leaving) {
        b.ask(keyOf(SCENE, v.tier), false)
        this.askRow(v, f, v.tier, f.row(v.tier).pad - width * SKY.view.heli, width, false)
      }
    }
    b.run(dt)
    if (bare) return
    // Las primeras filas del cielo aparecen poco a poco, como las de la isla.

    const time = w.lowPower ? 0 : w.time
    const c = clouds.value as SkyClouds | null
    if (scene.old) this.drawScene(ctx, scene.old as SkyScene, c, seg, vx, vy, width, time, phase, opacity)
    if (scene.value) this.drawScene(ctx, scene.value as SkyScene, c, seg, vx, vy, width, time, phase, faded(scene, opacity))
    if (veil?.old) this.drawVeil(ctx, veil.old as HTMLCanvasElement, v, vx, width, time, opacity)
    if (veil?.value) this.drawVeil(ctx, veil.value as HTMLCanvasElement, v, vx, width, time, faded(veil, opacity))
    if (c) {
      this.drawWisps(ctx, c, seg, vx, vy, width, time, false, opacity * (veil ? Math.max(0, Math.min(1, (vy - this.rim) / 90)) : 1))
      for (let t = 0; t < SKY.levels; t++) this.drawDeck(ctx, c, v, t, vx * 0.7 + 200, 0, width, opacity)
    }
    ctx.globalAlpha = 1
    fadeTop(ctx, width, 1 - Math.max(0, Math.min(1, (vy - 20) / 90)))
  }

  /** Banco de nubes sobre la isla, donde se une su cielo con el de arriba. */
  private drawSeam(ctx: CanvasRenderingContext2D, c: SkyClouds, sink: number, vx: number, width: number, time: number, a: number): void {
    const k = Math.min(1, sink / 60) * a
    if (k <= 0 || sink > GAME_HEIGHT + 50) return
    const step = 118
    const from = vx * 0.6 - time * 2.4
    for (let i = Math.floor(from / step) - 2; i < (from + width) / step + 1; i++) {
      const s = hash(i, 3, 71)
      const img = c.wisps[Math.floor(hash(i, 4, 71) * c.wisps.length)]
      if (!img) continue
      ctx.globalAlpha = k * (0.78 + s * 0.2)
      ctx.drawImage(img, Math.round(i * step + s * 60 - from), sink - 34 + Math.round(hash(i, 5, 71) * 22))
    }
    ctx.globalAlpha = 1
  }

  private drawScene(ctx: CanvasRenderingContext2D, s: SkyScene, c: SkyClouds | null, seg: number, vx: number, vy: number, width: number, time: number, phase: DayPhase, a: number): void {
    ctx.globalAlpha = a
    tile(ctx, s.sky, vx * 0.01, 0, width)
    ctx.drawImage(s.disc, Math.round(width * 0.78 - DISC / 2), discY(phase) - DISC / 2)
    const far = sceneTop(seg, vy, FAR_K.y, s.far.height)
    const mid = sceneTop(seg, vy, MID_K.y, s.mid.height)
    tile(ctx, s.far, vx * FAR_K.x + 100, far, width)
    if (c && seg >= 0) tile(ctx, c.seaFar, vx * 0.12 + time * 1.6 + 30, far + SEA_FAR, width)
    tile(ctx, s.mid, vx * MID_K.x + 300, mid, width)
    if (!c || seg < 0) return
    const y = mid + SEA_MID
    tile(ctx, c.seaNear, vx * 0.36 + time * 3 + 400, y, width)
    if (y + c.seaNear.height < GAME_HEIGHT) {
      ctx.fillStyle = c.body
      ctx.fillRect(0, y + c.seaNear.height, width, GAME_HEIGHT - y - c.seaNear.height)
    }
  }

  /** El agua o la roca que hay entre la isla y el aire libre. */
  private drawVeil(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, v: SkyVisit, vx: number, width: number, time: number, a: number): void {
    const y = v.screenY(this.rim)
    if (y > GAME_HEIGHT) return
    ctx.globalAlpha = a
    tile(ctx, img, vx * 0.85, y, width)
    if (this.biome !== 'coral_lagoon' || y < -8) return
    // Oleaje: crestas cortas que van y vienen por la superficie.
    ctx.fillStyle = '#ffffff'
    for (let k = Math.floor(vx / 23); k < (vx + width) / 23; k++) {
      const s = hash(k, 1, 31)
      const wave = Math.sin(time * (0.8 + s * 0.5) + k * 1.9)
      ctx.globalAlpha = a * (0.35 + 0.35 * wave)
      ctx.fillRect(Math.round(k * 23 + s * 16 + wave * 5 - vx), y - 1 + Math.round(wave * 0.6), 7 + Math.round(s * 9), 1)
      ctx.globalAlpha = a * 0.3
      ctx.fillRect(Math.round(k * 23 + 11 - wave * 3 - vx), y + 5 + Math.round(s * 7), 5 + Math.round(s * 6), 1)
    }
  }

  /** Capa de nubes por debajo de una altura. `down`: px más abajo (la que tapa por delante los pies de las torres). */
  private drawDeck(ctx: CanvasRenderingContext2D, c: SkyClouds, v: SkyVisit, tier: number, x: number, down: number, width: number, a: number): void {
    const y = v.screenY(skyY(tier) + DECK.hi) + down
    if (y > GAME_HEIGHT || y + DECK_H < 0) return
    ctx.globalAlpha = a
    tile(ctx, c.deck, x, y, width)
  }

  /** Nubes sueltas a varias distancias: unas detrás de todo y otras, por debajo del borde, por delante. */
  private drawWisps(ctx: CanvasRenderingContext2D, c: SkyClouds, seg: number, vx: number, vy: number, width: number, time: number, near: boolean, a: number): void {
    if (a <= 0) return
    const ground = seg < 0 ? 330 : skyY(seg)
    for (let i = 0; i < WISPS; i++) {
      const front = i % 3 === 0
      if (front !== near) continue
      const s = hash(i, seg + 3, 41)
      const k = front ? 1.12 + s * 0.2 : 0.3 + s * 0.45
      const img = c.wisps[(i + seg + 1) % c.wisps.length]
      if (!img) continue
      const span = width + 900
      const x = mod(hash(i, seg + 3, 42) * span - vx * k + time * (front ? 5 : 2 + s * 3), span) - 330
      const rel = front ? (seg < 0 ? -260 + s * 520 : -34 - s * 40) : seg < 0 ? -300 + hash(i, 7, 43) * 640 : 6 + hash(i, seg + 3, 43) * 86
      const y = GROUND_Y - SKY.raise - rel + (vy - ground) * k
      if (y > GAME_HEIGHT || y < -70) continue
      ctx.globalAlpha = a * (front ? 0.72 : 0.92)
      ctx.drawImage(img, Math.round(x), Math.round(y) - 40)
    }
  }

  /** Lo que se pisa y lo que vuela, por delante de la isla. */
  drawFront(ctx: CanvasRenderingContext2D, w: GameWorld, width: number, opacity: number, bare: boolean, clean: boolean): void {
    const v = w.skyVisit
    const f = v.field
    if (!f) return
    const phase = w.dayNight.phase
    const vx = v.view.px + w.view.px
    const vy = v.view.y
    const time = w.lowPower ? 0 : w.time
    const clouds = this.baker.ask(keyOf(CLOUDS), true).value as SkyClouds | null
    if (this.ropePhase !== phase) {
      this.ropePhase = phase
      this.rope = [lineOf(ROPES, 0.45, phase), lineOf(ROPES, -0.55, phase)]
    }

    if (clouds && !bare && this.rim === 0) this.drawSeam(ctx, clouds, v.sink, vx, width, time, opacity)
    for (let t = 0; t < SKY.levels; t++) {
      if (!shown(v, t)) continue
      const gy = v.screenY(skyY(t))
      ctx.translate(-vx, 0)
      this.drawRow(ctx, w, f, v, t, gy, vx, width, time)
      ctx.translate(vx, 0)
      if (clouds && !bare) this.drawDeck(ctx, clouds, v, t, vx * 1.02 + 531, 46, width, opacity)
    }

    // Quien trabaja en la cima, el helicóptero y lo que cruza el vacío.
    const up = v.phase === 'work' || v.phase === 'gather'
    const gy = v.screenY(skyY(v.tier))
    const x = Math.round(v.heli.x)
    const high = Math.min(PAD_PEAK, PAD_ISLE + v.heli.y / 60)
    const base = v.screenY(Math.round(v.heli.y)) - Math.round(high)
    ctx.translate(-vx, 0)
    if (up) {
      this.crewOf(w, v, gy, phase)
      this.crew.draw(ctx, w, v.crew, this.look, true)
    }
    const dive = f.biome === 'coral_lagoon' && v.heli.y < this.rim + 420
    this.heli.draw(ctx, w, x, base, v.heli.rotor, v.heli.lean, phase, 1)
    if (dive) this.drawBell(ctx, v, x)
    if (Math.abs(v.heli.y - skyY(v.tier)) < 90) this.heli.drawWash(ctx, time, x, gy - 2, v.heli.y - skyY(v.tier), v.heli.rotor, dustOf(f.biome), 1)
    else if (v.heli.y < 90 && !dive) this.heli.drawWash(ctx, time, x, v.screenY(0), v.heli.y, v.heli.rotor, dustOf(f.biome), 1)
    if (up) {
      this.crew.draw(ctx, w, v.crew, this.look, false)
      if (v.flight.on) this.drawGlider(ctx, w, v, gy)
      this.drawRails(ctx, f, v, v.tier, gy, vx, width, time)
    }
    if (v.balloon.on) this.drawBalloon(ctx, v, gy)
    ctx.translate(vx, 0)

    if (clouds && !bare) {
      // Al cruzar las nubes, el helicóptero va metido en ellas.
      for (let t = 0; t < SKY.levels; t++) this.drawDeck(ctx, clouds, v, t, vx * 1.2 + 77 + time * 6, 20, width, 0.5 * opacity)
      const clear = this.rim > 0 ? Math.max(0, Math.min(1, (vy - this.rim - 60) / 90)) : 1
      this.drawWisps(ctx, clouds, segment(vy), vx, vy, width, time, true, opacity * clear)
    }
    if (!w.lowPower && !bare) this.drawAir(ctx, f.biome, segment(vy), vx, vy, width, time)
    if (!clean && up) this.drawMarks(ctx, w, f, v, vx, gy)
    fadeTop(ctx, width, Math.max(0, Math.min(1, (vy - 20) / 90)))
    const level = v.level
    if (level < 1) return
    const zone = skyZoneOf(level - 1)
    this.sign.draw(ctx, level, `sky.zone.${zone}`, Math.round(skyY(level - 1) / PX_PER_METRE), ZONE_INK[zone], v.phase === 'work' ? v.here : -1, width)
  }

  private crewOf(w: GameWorld, v: SkyVisit, gy: number, phase: DayPhase): void {
    const o = this.look
    o.drop = gy - GROUND_Y
    o.lights = o.leadLight = phase === 'night'
    this.visit = v
    this.clock = w.time
    o.give = this.give
  }
  private visit: SkyVisit | null = null
  private clock = 0
  private readonly give = (x: number): number => this.visit?.dip(x, this.clock) ?? 0

  // ---------------------------------------------------------------- las cimas

  private drawRow(ctx: CanvasRenderingContext2D, w: GameWorld, f: SkyField, v: SkyVisit, tier: number, gy: number, vx: number, width: number, time: number): void {
    const peaks = f.row(tier).peaks
    for (let i = 0; i < peaks.length; i++) {
      const p = peaks[i]
      if (!p || Math.abs(p.x - vx - width / 2) > (width + p.w) / 2 + 40) continue
      this.drawFlyers(ctx, f, p, tier, i, gy, time, false)
      this.drawArt(ctx, this.baker.ask(keyOf(PEAK, tier, i), true), Math.round(p.x - p.w / 2), gy - PEAK_TOP, time)
    }
    for (let i = 0; i < peaks.length; i++) {
      const p = peaks[i]
      if (!p) continue
      const span = findSpan(p.kind)
      if (Math.abs(p.site - vx - width / 2) < width / 2 + span) this.drawFind(ctx, f, tier, i, Math.round(p.site - span / 2), gy + 2 - FIND_FOOT, time)
      this.drawFlyers(ctx, f, p, tier, i, gy, time, true)
      for (let k = 0; tier === v.tier && k < p.picks.length; k++) if (!v.picked.has(i * 8 + k)) this.drawPick(ctx, p, k, gy, time)
      if (i < peaks.length - 1) this.drawBridge(ctx, f, tier, i, gy, vx, width, w.time)
    }
  }

  /** Un dibujo del horneado: aparece poco a poco, y el de otra hora se funde con el de antes. */
  private drawArt(ctx: CanvasRenderingContext2D, s: Slot, x: number, y: number, time: number, a = 1): void {
    if (!s.value && !s.old) return
    ctx.translate(x, y)
    if (s.old) drawDestinationArt(ctx, s.old as LiveDestination, a, time)
    if (s.value) drawDestinationArt(ctx, s.value as LiveDestination, a * s.fade, time)
    ctx.translate(-x, -y)
  }

  /** Lo que hay en una cima: al acabar de estudiarlo pasa a verse como queda. */
  private drawFind(ctx: CanvasRenderingContext2D, f: SkyField, tier: number, i: number, x: number, y: number, time: number): void {
    if (!f.done(tier, i)) {
      this.drawArt(ctx, this.baker.ask(keyOf(FIND, tier, i), true), x, y, time)
      return
    }
    const s = this.baker.ask(keyOf(FIND, tier, i, true), true)
    // Mientras no esté listo se sigue viendo como estaba.
    if (!s.value) this.drawArt(ctx, this.baker.ask(keyOf(FIND, tier, i), true), x, y, time)
    else this.drawArt(ctx, s, x, y, time)
  }

  private drawPick(ctx: CanvasRenderingContext2D, p: SkyPeak, k: number, gy: number, time: number): void {
    const id = pickGood(p, k)
    const x = Math.round(p.picks[k] ?? 0)
    const y = gy - 15 + Math.round(Math.sin(time * 1.7 + k * 2) * 1.6)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.42 + 0.14 * Math.sin(time * 2.3 + k)
    ctx.drawImage(this.halos[id], x - 20, y - 18, 40, 36)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.drawImage(this.goods[id], x - GOOD / 2, y - GOOD / 2)
    const q = (time * 0.4 + k * 0.37 + (p.seed % 10) / 10) % 1
    if (q > 0.3) return
    ctx.globalAlpha = Math.sin((q / 0.3) * Math.PI)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x + 4, y - 7, 1, 5)
    ctx.fillRect(x + 2, y - 5, 5, 1)
    ctx.globalAlpha = 1
  }

  /** Los adultos de un nido, en círculos amplios alrededor de la cima: por detrás a la ida y por delante a la vuelta. */
  private drawFlyers(ctx: CanvasRenderingContext2D, f: SkyField, p: SkyPeak, tier: number, i: number, gy: number, time: number, near: boolean): void {
    if (p.kind !== 'nest' && !(p.kind === 'summit' && i % 2 === 0)) return
    const sheet = dinoSheets(p.species).normal
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const { size } = SPECIES[p.species]
    const row = sheet.rows['walk'] ?? 0
    const n = f.done(tier, i) ? 2 : 1
    for (let k = 0; k < n; k++) {
      const lap = (time / (34 + k * 9) + (p.seed % 97) / 97 + k * 0.5) % 1
      const u = lap * Math.PI * 2
      const depth = Math.sin(u)
      if (depth > 0 !== near) continue
      const s = FAR_WING * (0.8 + 0.2 * depth) * Math.min(1, 74 / fh)
      const x = p.site + Math.cos(u) * 250
      const y = gy - 66 - k * 14 + depth * 12 + Math.sin(time * 0.6 + k * 3) * 5
      const frame = wingFrame(time + k * 1.7 + (p.seed % 13), size) % (sheet.frames['walk'] ?? 1)
      // Se aleja del centro hacia los lados: al dar la vuelta pasa de frente, un instante estrecho.
      const way = -Math.sin(u)
      const kx = s * Math.max(0.35, Math.min(1, Math.abs(way) * 3.2))
      FieldArt.drawScaledXY(ctx, this.light.of(sheet.canvas), frame * fw, row * fh, fw, fh, Math.round(x), Math.round(y + (fh * s) / 2), kx, s, way < 0)
    }
  }

  // ---------------------------------------------------------------- puentes

  /** Puente colgante: cuerda, tablas ya puestas y el pasamanos del fondo; el de delante va por encima de la gente. */
  private drawBridge(ctx: CanvasRenderingContext2D, f: SkyField, tier: number, g: number, gy: number, vx: number, width: number, time: number): void {
    const built = f.bridge(tier, g)
    if (built <= 0) return
    const [a, b] = f.gap(tier, g)
    if (b < vx - 20 || a > vx + width + 20) return
    const len = b - a
    const v = this.dips
    v.len = len
    v.built = built
    v.time = time
    v.g = g
    const post = this.light.of(this.post)
    ctx.drawImage(post, Math.round(a) - POST_W + 3, gy - POST_H + 2)
    flipped(ctx, post, Math.round(b) - 3, gy - POST_H + 2, POST_W, POST_H)
    this.line(ctx, a, b, gy - RAIL - 3, vx, width, 1)
    // Siempre se arma desde la cima de aterrizaje hacia fuera.
    const east = g >= f.row(tier).home
    const n = Math.floor((len * built) / 100 / SKY.plank)
    for (let k = 0; k < n; k++) {
      const x = east ? a + (k + 0.5) * SKY.plank : b - (k + 0.5) * SKY.plank
      if (x < vx - 10 || x > vx + width + 10) continue
      const y = gy + 1 + Math.round(v.at((x - a) / len))
      ctx.drawImage(this.light.of(this.planks[(k * 7 + g) % 3 === 0 ? 1 : k % 5 === 0 ? 2 : 0]), Math.round(x - PLANK_W / 2), y)
      if (k % 4 === 1) {
        ctx.fillStyle = this.rope[1]
        ctx.fillRect(Math.round(x), y - RAIL - 3, 1, RAIL + 3)
      }
    }
    this.line(ctx, a, b, gy + 5, vx, width, 0)
  }

  /** El pasamanos de este lado, por delante de quien cruza. */
  private drawRails(ctx: CanvasRenderingContext2D, f: SkyField, v: SkyVisit, tier: number, gy: number, vx: number, width: number, time: number): void {
    const peaks = f.row(tier).peaks
    for (let g = 0; g < peaks.length - 1; g++) {
      const built = f.bridge(tier, g)
      if (built <= 0) continue
      const [a, b] = f.gap(tier, g)
      if (b < vx - 20 || a > vx + width + 20) continue
      const d = this.dips
      d.len = b - a
      d.built = built
      d.time = time === 0 ? 0 : this.clock
      d.g = g
      this.line(ctx, a, b, gy - RAIL + 4, vx, width, 0)
      const n = Math.floor(((b - a) * built) / 100 / SKY.plank)
      const east = g >= f.row(tier).home
      ctx.fillStyle = this.rope[0]
      for (let k = 3; k < n; k += 4) {
        const x = east ? a + (k + 0.5) * SKY.plank : b - (k + 0.5) * SKY.plank
        if (x < vx - 4 || x > vx + width + 4) continue
        const y = gy + 3 + Math.round(d.at((x - a) / d.len))
        ctx.fillRect(Math.round(x), y - RAIL + 1, 1, RAIL)
      }
    }
    // La cuerda que lleva quien vuela.
    const q = v.flight
    if (!q.on || v.gapAt < 0 || f.bridge(tier, v.gapAt) > 0) return
    const x0 = v.edge
    const x1 = q.x - v.dir * 30
    const y1 = gy - 26 - q.y
    const d = Math.abs(x1 - x0)
    ctx.fillStyle = this.rope[0]
    for (let k = 0; k < d; k += 2) {
      const u = k / d
      const y = gy - 24 + (y1 - gy + 24) * u + 4 * u * (1 - u) * Math.min(26, d * 0.12)
      ctx.fillRect(Math.round(x0 + (x1 - x0) * u), Math.round(y), 2, 1)
    }
  }

  private readonly dips = new Dips()

  /** Una cuerda de borde a borde con la curva del puente. */
  private line(ctx: CanvasRenderingContext2D, a: number, b: number, y: number, vx: number, width: number, ink: 0 | 1): void {
    ctx.fillStyle = this.rope[ink]
    const from = Math.max(Math.round(a) - 6, Math.floor(vx))
    const to = Math.min(Math.round(b) + 6, Math.ceil(vx + width))
    let run = from
    let was = NaN
    for (let x = from; x <= to; x++) {
      const now = Math.round(y + this.dips.at((x - a) / this.dips.len))
      if (now === was && x < to) continue
      if (!Number.isNaN(was)) ctx.fillRect(run, was, x - run, 1)
      run = x
      was = now
    }
  }

  // ---------------------------------------------------------------- lo que vuela

  /** Quien cruza en ala delta: colgado boca abajo del arnés, con las manos en la barra. */
  private drawGlider(ctx: CanvasRenderingContext2D, w: GameWorld, v: SkyVisit, gy: number): void {
    const q = v.flight
    const way = q.to > q.from ? 1 : -1
    const k = Math.min(1, q.t / q.secs)
    // Se lanza en picado y, al coger la corriente, levanta el morro.
    const slope = Math.max(-1, Math.min(1, (0.16 - k) * 6)) * 0.1 + Math.max(0, k - 0.8) * -0.5
    ctx.save()
    ctx.translate(Math.round(q.x), gy - 24 - Math.round(q.y))
    ctx.scale(way, 1)
    ctx.transform(1, slope, 0, 1, 0, 0)
    const s = this.dolls.strip(q.id, w.team.member(q.id), w.wardrobe[q.id], 'sky', 'glide')
    if (s.move === 'glide') {
      ctx.save()
      ctx.rotate(Math.PI / 2)
      drawStrip(ctx, this.light.of(s.canvas), moveFrame('glide', w.time, 1, 0), 0, -62, false)
      ctx.restore()
    }
    ctx.drawImage(this.light.of(this.bag), -BAG_W + 2, -8)
    ctx.drawImage(this.light.of(this.wing), 18 - WING_BAR.x, 14 - WING_BAR.y)
    ctx.restore()
  }

  private drawBalloon(ctx: CanvasRenderingContext2D, v: SkyVisit, gy: number): void {
    const b = v.balloon
    ctx.globalAlpha = b.caught ? Math.max(0, Math.min(1, 1 + b.t / 4)) : 1
    ctx.drawImage(this.light.of(this.balloon), Math.round(b.x) - BALLOON_W / 2, Math.round(gy - b.y) - BALLOON_CY)
    ctx.globalAlpha = 1
  }

  /** La cúpula de la Laguna sube con el helicóptero dentro, se abre al llegar al aire y espera flotando a que vuelvan. */
  private drawBell(ctx: CanvasRenderingContext2D, v: SkyVisit, x: number): void {
    const top = this.rim - 8
    const alt = Math.min(v.heli.y, top)
    const u = Math.max(0, Math.min(1, (v.heli.y - top) / 60))
    // Se queda donde salió, meciéndose; al bajar vuelve a cerrarse sobre ellos.
    const bob = v.heli.y > top ? Math.round(Math.sin(this.last * 0.9) * 1.5) : 0
    this.drawDome(ctx, v.heli.y > top ? Math.round(this.bell) : x, v.screenY(Math.round(alt)) + 3 + bob, u * u * (3 - 2 * u), 1)
    if (v.heli.y <= top) {
      this.bell = x
      if (v.heli.y < this.rim - DOME_H) return
    }
    // Espuma alrededor de la base mientras asoma o flota.
    const y = v.screenY(this.rim)
    const at = Math.round(this.bell)
    ctx.fillStyle = '#ffffff'
    for (let i = 0; i < 34; i++) {
      const s = hash(i, 1, 81)
      const wave = Math.sin(this.last * (1.1 + s) + i * 1.7)
      ctx.globalAlpha = 0.45 + 0.35 * wave
      ctx.fillRect(at - DOME_W / 2 - 26 + Math.round((i / 34) * (DOME_W + 52) + wave * 4), y - 1 + Math.round(s * 4), 5 + Math.round(s * 7), s > 0.6 ? 2 : 1)
    }
    ctx.globalAlpha = 1
  }
  private bell = 0

  // ---------------------------------------------------------------- aire y marcas

  /** Motas que lleva el viento: hojas, pétalos, nieve o pavesas según la isla. */
  private drawAir(ctx: CanvasRenderingContext2D, biome: PlayableBiomeId, seg: number, vx: number, vy: number, width: number, time: number): void {
    if (seg < 0) return
    const c = AIR[biome] ?? LEAVES
    const rise = biome === 'ash_peaks'
    for (let k = 0; k < 18; k++) {
      const s = hash(k, seg, 61)
      const span = width + 80
      const x = mod(hash(k, seg, 62) * span + time * (9 + s * 14) - vx * (0.7 + s * 0.5), span) - 40
      const fall = (time * (rise ? -0.035 : 0.03) * (0.6 + s) + hash(k, seg, 63)) % 1
      const y = 26 + mod(fall, 1) * 108 + (vy - skyY(seg)) * 0.8 + Math.sin(time * (0.8 + s) + k) * 6
      if (y < 20 || y > GAME_HEIGHT) continue
      ctx.globalAlpha = 0.6 * Math.sin(mod(fall, 1) * Math.PI)
      ctx.fillStyle = c[k % 2 === 0 ? 0 : 1]
      const wide = Math.sin(time * 3 + k * 2) > 0
      ctx.fillRect(Math.round(x), Math.round(y), wide ? 3 : 2, wide ? 1 : 2)
    }
    ctx.globalAlpha = 1
  }

  /** Lo que llevan estudiado y lo que hay bajo el ratón. */
  private drawMarks(ctx: CanvasRenderingContext2D, w: GameWorld, f: SkyField, v: SkyVisit, vx: number, gy: number): void {
    if (v.job === 'survey') {
      const k = f.site(v.tier, v.at) / 100
      const x = Math.round(v.spot - vx) - 24
      if (k > 0 && k < 1) {
        ctx.fillStyle = OUTLINE
        ctx.fillRect(x - 1, gy + 5, 50, 5)
        ctx.fillStyle = '#4a4438'
        ctx.fillRect(x, gy + 6, 48, 3)
        ctx.fillStyle = '#fbbf24'
        ctx.fillRect(x, gy + 6, Math.round(48 * k), 3)
      }
    }
    const h = w.skyHover
    if (!h) return
    const pulse = Math.round(1.5 + Math.sin(w.time * 4) * 1.2)
    if (h.what === 'balloon') {
      corners(ctx, Math.round(v.balloon.x - vx) - 22, Math.round(gy - v.balloon.y) - 25, 44, 52, pulse, '#fff7e0', 0.9)
      return
    }
    if (h.what === 'gap') {
      corners(ctx, Math.round(v.tip - vx) - 14, gy - 30, 28, 34, pulse, '#fff7e0', 0.9)
      return
    }
    const i = h.what === 'pick' ? Math.floor(h.i / 8) : h.i
    const p = f.peak(v.tier, i)
    if (!p) return
    if (h.what === 'pick') {
      corners(ctx, Math.round((p.picks[h.i % 8] ?? 0) - vx) - 11, gy - 27, 22, 24, pulse, SKY_GOOD_COLOR[pickGood(p, h.i % 8)], 0.95)
      return
    }
    const span = findSpan(p.kind)
    corners(ctx, Math.round(p.site - span / 2 - vx) + 12, gy - 84, span - 24, 88, pulse, h.what === 'site' ? '#fbbf24' : '#fff7e0', 0.85)
  }
}

/** Curva del puente que se está dibujando, sin crear nada en cada fotograma. */
class Dips {
  len = 1
  built = 0
  time = 0
  g = 0
  at(u: number): number {
    return dipAt(u, this.len, this.built, this.time, this.g)
  }
}

function* nothing(): Generator<void, null> {
  return null
}

const mod = (a: number, n: number): number => ((a % n) + n) % n
const dustOf = (b: PlayableBiomeId): string => (b === 'frost_plateau' || b === 'mirror_salt' ? '#f4f8ff' : b === 'ochre_dunes' || b === 'amber_canyon' || b === 'permian_basin' ? '#f0c890' : b === 'ash_peaks' || b === 'geothermal_rift' ? '#b0a4a8' : '#dcd2ae')

/** Tramo del cielo según a qué altura está la vista: −1 entre la isla y las primeras nubes. */
function segment(y: number): number {
  let s = -1
  while (s < SKY.levels - 1 && y >= skyY(s + 1) + SWAP) s++
  return s
}

/** ¿Asoma por la ventana algo de las cimas de esa altura? */
const shown = (v: SkyVisit, tier: number): boolean => {
  const y = v.screenY(skyY(tier))
  return y + PEAK_DEEP > 0 && y - PEAK_TOP < GAME_HEIGHT
}

/** Repite una lámina a lo ancho, corrida `x` px. */
function tile(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number, width: number): void {
  const w = img.width
  if (y >= GAME_HEIGHT || y + img.height <= 0) return
  for (let q = -Math.floor(mod(x, w)); q < width; q += w) ctx.drawImage(img, q, y)
}

function flipped(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number, w: number, h: number): void {
  ctx.save()
  ctx.translate(x + w, y)
  ctx.scale(-1, 1)
  ctx.drawImage(img, 0, 0, w, h)
  ctx.restore()
}
