import { t, type TranslationKey } from '../i18n'
import { CROSSROADS, DESTINATION, FIELD_STATIONS, GROUND_Y, ISLAND, JOURNEY, LANDMARK, STALK } from '../game/config'
import type { DestinationKind } from '../game/ExpeditionSystem'
import { DEST_NAME, FLYER_ALTITUDE, SWIM_ALTITUDE, type GameWorld } from '../game/GameWorld'
import { SPECIES, type SpeciesId } from '../game/speciesCatalog'
import type { DayPhase } from '../game/world/DayNightSystem'
import { Crossroads } from '../game/world/Crossroads'
import { MOST_GUESTS } from '../game/world/Expansion'
import { forkKey, harborKey, mineKey, nearest, padKey } from '../game/world/Island'
import { isWonder, LANDMARKS, LandmarkTrail, WONDERS } from '../game/world/Landmarks'
import { PLAYABLE_BIOMES, type PlayableBiomeId } from '../game/world/biomes'
import { DestinationArt } from './destinations'
import { drawRaidGauge } from './destinations/raid'
import { FieldArt } from './FieldArt'
import { onKeys } from './groundRow'
import { LandmarkArt, type ScenicKind, type ScenicSpot } from './landmarks'
import type { ForkArt } from './landmarks/forks'
import { pinArt } from './PinArt'
import type { SceneLight } from './SceneLight'
import { SignArt } from './SignArt'
import { rocking } from './softLight'
import { drawYoung, youngAt } from './StalkRenderer'
import { dinoSheets } from './sprites/HdDinosaurs'
import { Scatter } from '../game/world/Scatter'
import { OUTLINE } from './sprites/sheet'

const LABEL_FONT = 'bold 9px "Courier New", monospace'
/** Media anchura del renglón de lo que se está haciendo: nombre de la barra y afinidades a los lados (px). */
const FOOT_HALF = 66
/** Px antes de asomar a los que se empieza a hornear una guarida. */
const BAKE = 900
/** Vaivén de un animal que pasta: dura esto (s). */
const GRAZE = 27
/** Px fuera de la vista a los que aún puede haber un animal apartado de su pradera. */
const SHY_REACH = 520 + ISLAND.shy.far
const DINO_H = 98
/** Animales por manada, como mucho. */
const PER_HERD = 5
/** (L5·28) La veta según lo que quede de ella, y los dos planos del mirador. */
const VEINS: readonly ForkArt[] = ['vein', 'vein1', 'vein2', 'vein3']
/** Todo lo que hay que pintar de cada isla: su maravilla, sus parajes y sus desvíos. */
const SIGHTS: ReadonlyMap<PlayableBiomeId, readonly ScenicKind[]> = new Map(PLAYABLE_BIOMES.map((b) => [b, [WONDERS[b], ...LANDMARKS[b], 'lookout0', 'rail', ...VEINS]]))
/** Cada cuántos fotogramas se adelanta un paso de lo que queda lejos. */
const REST = 4

/**
 * Todo lo que es de la isla y está siempre en su sitio: parajes, embarcadero, guaridas, carteles y manadas. Se dibuja en
 * las coordenadas del equipo; `left` y `right` son los bordes de lo que se está mirando, que puede ser otro tramo.
 */
export class IslandRenderer {
  private readonly lairs = new DestinationArt()
  /** Los escenarios de las incursiones, aparte: se funden con la guarida que hubiera a la vista. */
  private readonly arenas = new DestinationArt()
  private readonly scenic = new LandmarkArt()
  private readonly signs = new SignArt()
  /** Cartel de las demás regiones (reutilizado). */
  private readonly post = new Crossroads()
  private readonly widths = new Map<string, number>()
  private frame = 0
  private readonly harbor: ScenicSpot & { active: boolean; x: number } = { active: false, kind: 'harbor', x: 0, w: ISLAND.harbor.w, serial: 0 }
  private readonly mine: ScenicSpot & { active: boolean; x: number } = { active: false, kind: 'mine', x: 0, w: ISLAND.mine.w, serial: 1 }
  private readonly pad: ScenicSpot & { active: boolean; x: number } = { active: false, kind: 'pad', x: 0, w: ISLAND.pad.w, serial: 2 }
  /** (L5·29) Los bultos de la línea de suministro, solo si llega alguna. */
  private readonly cargo: ScenicSpot & { active: boolean; x: number } = { active: false, kind: 'cargo', x: 0, w: ISLAND.cargo.w, serial: 3 }
  /** (L5·28) Vetas, miradores y sus barandas: uno por región, y solo se usan los que haya. */
  private readonly veins = pool('vein', ISLAND.fork.vein)
  private readonly decks = pool('lookout0', ISLAND.fork.lookout)
  private readonly rails = pool('rail', ISLAND.fork.lookout)
  private readonly fixed: readonly ScenicSpot[] = [this.harbor, this.mine, this.pad, this.cargo, ...this.veins, ...this.decks, ...this.rails]
  private readonly still: readonly ScenicSpot[] = [this.harbor, this.cargo, this.mine, this.pad, ...this.decks]

  /** Lo que se apartan las manadas mansas de una persecución. */
  private readonly shy = new Scatter((ISLAND.regions + MOST_GUESTS) * PER_HERD)
  private shyT = 0
  private shyIsle: unknown = null

  /** Hora con la que se ve la isla; la pone quien la dibuja. */
  phase: DayPhase = 'day'

  constructor(private readonly light: SceneLight) {}

  /** Detrás del todo: parajes y embarcadero. */
  drawScenery(ctx: CanvasRenderingContext2D, w: GameWorld, left: number, right: number, opacity: number): void {
    const exp = w.expedition
    if (exp.islandA <= 0) return
    const biome = exp.biome
    const { phase } = this
    this.harbor.x = nearest(exp.island.harborX, exp.distance + (left + right) / 2) - exp.distance
    this.harbor.active = this.harbor.x < right + BAKE && this.harbor.x + this.harbor.w > left - BAKE / 2
    this.cargo.x = this.harbor.x - this.cargo.w - ISLAND.cargo.gap
    this.cargo.active = w.atlas.supplyBonus(biome) > 0 && this.cargo.x < right + BAKE && this.cargo.x + this.cargo.w > left - BAKE / 2
    this.mine.x = nearest(exp.island.mineX, exp.distance + (left + right) / 2) - exp.distance - ISLAND.mine.w / 2
    this.mine.active = this.mine.x < right + BAKE && this.mine.x + this.mine.w > left - BAKE / 2
    this.pad.x = nearest(exp.island.padX, exp.distance + (left + right) / 2) - exp.distance - ISLAND.pad.w / 2
    this.pad.active = this.pad.x < right + BAKE && this.pad.x + this.pad.w > left - BAKE / 2
    this.placeForks(w, left, right)
    // Un respiro entre fotograma y fotograma: lo que no corre prisa, solo de vez en cuando.
    const idle = ++this.frame % REST === 0
    this.scenic.step(this.fixed, w.trail.spots, biome, phase, left, right, idle ? SIGHTS.get(biome) ?? null : null)
    this.scenic.draw(ctx, this.still, biome, phase, left, right, exp.islandA * opacity, w.time, w.lowPower)
    if (!w.cast.raised) this.drawRails(ctx, w, left, right, opacity)
    this.scenic.draw(ctx, w.trail.spots, biome, phase, left, right, exp.islandA * opacity, w.time, w.lowPower)
    // Las vetas asoman del suelo, por delante de los parajes.
    this.scenic.draw(ctx, this.veins, biome, phase, left, right, exp.islandA * opacity, w.time, w.lowPower)
    this.drawHerds(ctx, w, left, right, exp.islandA)
  }

  /** (L5·28) Dónde cae cada desvío, y cuánto le queda a cada veta. */
  private placeForks(w: GameWorld, left: number, right: number): void {
    const exp = w.expedition
    const mid = exp.distance + (left + right) / 2
    const forks = exp.island.forks
    for (let i = 0; i < ISLAND.regions; i++) {
      const vein = this.veins[i]
      const deck = this.decks[i]
      const rail = this.rails[i]
      if (!vein || !deck || !rail) continue
      const f = forks[i]
      vein.active = deck.active = rail.active = false
      if (!f) continue
      const at = nearest(f.vein, mid)
      vein.x = at - exp.distance - vein.w / 2
      vein.active = vein.x < right + BAKE && vein.x + vein.w > left - BAKE / 2
      vein.kind = VEINS[w.veinStage(Math.floor(at / ISLAND.region))] ?? 'vein'
      deck.x = rail.x = nearest(f.lookout, mid) - exp.distance - deck.w / 2
      deck.active = rail.active = deck.x < right + BAKE && deck.x + deck.w > left - BAKE / 2
    }
  }

  /** Baranda de este lado del mirador: con gente arriba, por delante de ella. */
  drawRails(ctx: CanvasRenderingContext2D, w: GameWorld, left: number, right: number, opacity: number): void {
    const exp = w.expedition
    if (exp.islandA > 0) this.scenic.draw(ctx, this.rails, exp.biome, this.phase, left, right, exp.islandA * opacity, w.time, w.lowPower)
  }

  /** Centro del pozo de la mina, si se ve (null si no). */
  pit(left: number, right: number): number | null {
    const x = this.mine.x + ISLAND.mine.w / 2
    return this.mine.active && x < right + 80 && x > left - 80 ? Math.round(x) : null
  }

  /** Centro del helipuerto, si se ve algo del helicóptero que espera en él (null si no). */
  helipad(left: number, right: number): number | null {
    const x = this.pad.x + ISLAND.pad.w / 2
    return this.pad.active && x < right + 200 && x > left - 160 ? Math.round(x) : null
  }

  /** Guaridas, escenario de una incursión y carteles. */
  drawPlaces(ctx: CanvasRenderingContext2D, w: GameWorld, left: number, right: number): void {
    const exp = w.expedition
    const { phase } = this
    const y = GROUND_Y - DESTINATION.height + 3
    if (exp.islandA > 0) {
      let near = false
      for (let n = this.first(w, left); this.edge(w, n) < right + BAKE; n++) {
        const kind = exp.island.lairKind(n)
        const x = Math.round(exp.lairX(n))
        if (x + DESTINATION.span[kind] + 80 < left) continue
        near = true
        if (x >= right + 40) this.lairs.warm(kind, exp.biome, exp.isCleared(n), phase)
        else this.lairs.draw(ctx, kind, exp.biome, exp.isCleared(n), phase, x, y, exp.islandA, w.time, w.lowPower)
      }
      // Las demás de la isla se van preparando de una en una, para poder ir a mirarlas sin esperar.
      if (!near && this.frame % REST === 1) for (let n = 0; n < ISLAND.regions; n++) if (this.lairs.warm(exp.island.lairKind(n), exp.biome, exp.isCleared(n), phase)) break
      this.drawSigns(ctx, w, left, right)
    }
    const raid = exp.raid
    if (raid) {
      const x = Math.round(exp.destX)
      const shown = exp.destFadeIn > 0 && this.arenas.draw(ctx, exp.state.destination, exp.biome, false, phase, x, y, exp.destFadeIn, w.time, w.lowPower)
      // (L4·74–75) Marcador de la Arena y medidor del Pozo.
      if (shown) drawRaidGauge(ctx, raid.kind, raid.wave, raid.cleared, w.works.raids.depth, x, y, exp.destFadeIn, w.time)
    } else if (exp.destPrevA > 0) this.arenas.draw(ctx, exp.destPrevKind, exp.biome, false, phase, Math.round(exp.destPrevX), y, exp.destPrevA, w.time, w.lowPower)
  }

  /** Primera región de la que aún se puede ver algo, y su borde izquierdo en pantalla. */
  private first(w: GameWorld, left: number): number {
    return Math.floor((w.expedition.distance + left - DESTINATION.span.cave) / ISLAND.region) - 1
  }
  private edge(w: GameWorld, n: number): number {
    return n * ISLAND.region - w.expedition.distance
  }

  private drawSigns(ctx: CanvasRenderingContext2D, w: GameWorld, left: number, right: number): void {
    const exp = w.expedition
    const { phase } = this
    for (let n = this.first(w, left); this.edge(w, n) < right; n++) {
      let s = exp.sign
      const own = n === exp.site
      if (!own) {
        s = this.post
        s.x = exp.island.signAt(n, FIELD_STATIONS.siteGap * exp.gapScale) - exp.distance
        s.main = exp.island.lairKind(n)
        s.other = exp.island.lairKind(n + 1)
      }
      if (s.x < left - CROSSROADS.offscreen || s.x > right + CROSSROADS.offscreen) continue
      this.signs.draw(ctx, s, exp.biome, phase, this.light, w.time, own && w.forkOpen, w.lowPower, exp.islandA)
    }
  }

  /** Las manadas mansas de la isla: pastan, dan unos pasos y levantan la cabeza cuando pasa el vehículo. */
  private drawHerds(ctx: CanvasRenderingContext2D, w: GameWorld, left: number, right: number, alpha: number): void {
    const exp = w.expedition
    const herds = exp.island.company
    const mid = exp.distance + (left + right) / 2
    const time = w.lowPower ? 0 : w.time
    if (this.shyIsle !== exp.island) {
      this.shyIsle = exp.island
      this.shy.reset()
    }
    const dt = Math.max(0, Math.min(0.1, w.time - this.shyT))
    this.shyT = w.time
    // Por dónde anda el peligro: entre el vehículo y el que lo persigue, o alrededor de quien se les ha encarado.
    const k = exp.stalk
    const from = k.chased ? Math.min(w.vehicleX, exp.event.x) : k.facing ? exp.event.x - 60 : 1
    const to = k.chased ? Math.max(w.vehicleX, exp.event.x) : k.facing ? exp.event.x : 0
    for (let h = 0; h < herds.length; h++) {
      const herd = herds[h]
      if (!herd) continue
      const x0 = nearest(herd.x, mid) - exp.distance
      if (x0 < left - SHY_REACH || x0 > right + SHY_REACH) continue
      ctx.globalAlpha = alpha
      for (let i = 0; i < herd.at.length; i++) {
        const u = (time + i * 8.3 + h * 3.1) % GRAZE
        // Come, da unos pasos, vuelve a comer y regresa a donde estaba.
        const out = Math.min(1, Math.max(0, (u - 10) / 4.4))
        const back = Math.min(1, Math.max(0, (u - 22.6) / 4.4))
        const walking = (out > 0 && out < 1) || (back > 0 && back < 1)
        const sway = out * out * (3 - 2 * out) - back * back * (3 - 2 * back)
        const home = x0 + exp.island.grazeX(herd, i) - herd.x + ISLAND.graze * sway
        const n = h * PER_HERD + i
        const x = home + this.shy.step(n, home, dt, from, to, k.facing ? w.vehicleX : w.vehicleX - 30, left, right)
        if (x < left - 520 || x > right + 520) continue
        const v = this.shy.speed(n)
        if (Math.abs(v) > 1) {
          const runs = Math.abs(v) > ISLAND.shy.walk * 2
          this.animal(ctx, herd.species, x, 'walk', time + i * 1.7, runs ? 13 : 5, v > 0, 1, GROUND_Y - 1)
          continue
        }
        const startled = exp.leg.rolling && Math.abs(x - w.vehicleX) < 190
        // Vuelve sobre sus pasos mirando al otro lado; lo demás del tiempo, cada uno a lo suyo.
        const east = startled ? x < w.vehicleX : walking ? back <= 0 : (i + (u > 14 ? 1 : 0)) % 2 === 0
        this.animal(ctx, herd.species, x, startled ? 'idle' : walking ? 'walk' : (Math.floor(u / 5) + i) % 3 === 0 ? 'idle' : 'eat', time + i * 1.7, walking ? 5 : 3, east, 1, GROUND_Y - 1)
      }
      ctx.globalAlpha = 1
    }
  }

  /** Animales de los que el equipo se ha despedido: se dan la vuelta y se van. */
  drawGone(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    for (const g of w.expedition.gone) {
      if (!g.active) continue
      // La de un rescate doble va a su costado; las demás, detrás.
      const one = g.young === 1
      if (!one) for (let i = 0; i < g.young; i++) drawYoung(ctx, this.light, g.species, Math.round(g.x + youngAt(g.species, i)), i, 'walk', w.time, true)
      // Quien huye espantado va a la carrera; si vuela, además, gana altura.
      const flees = g.pace > JOURNEY.leave * 2
      const lift = flees && SPECIES[g.species].diet === 'flyer' ? Math.min(STALK.bolt.climb, Math.max(0, g.t) * STALK.bolt.rise) : 0
      this.animal(ctx, g.species, g.x, g.t < 0 ? 'idle' : 'walk', w.time + g.x * 0.01, g.t < 0 ? 5 : flees ? 14 : 8, g.t >= 0, g.elite || g.boss ? 1.16 : 1, GROUND_Y + 2, lift)
      if (one) drawYoung(ctx, this.light, g.species, Math.round(g.x + g.kid), 0, 'walk', w.time, true)
    }
  }

  private animal(ctx: CanvasRenderingContext2D, id: SpeciesId, x: number, anim: string, time: number, fps: number, east: boolean, scale: number, ground: number, lift = 0): void {
    const sheet = dinoSheets(id).normal
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const s = Math.min(scale, DINO_H / fh)
    const h = Math.round(fh * s)
    const diet = SPECIES[id].diet
    let bottom = ground
    if (diet === 'flyer') bottom = Math.round(GROUND_Y - FLYER_ALTITUDE - lift + rocking(Math.sin(time * 2.2) * 3) + h / 2)
    else if (diet === 'swimmer') bottom = Math.round(GROUND_Y - SWIM_ALTITUDE + rocking(Math.sin(time * 1.1) * 4) + h / 2)
    const row = sheet.rows[anim] ?? sheet.rows['idle'] ?? 0
    FieldArt.drawScaled(ctx, this.light.of(sheet.canvas), (Math.floor(time * fps) % (sheet.frames[anim] ?? 1)) * fw, row * fh, fw, fh, Math.round(x), bottom, s, east)
  }

  // ---------------------------------------------------------------- rótulos

  /** Distintivo de los parajes sin estudiar: una lupa que flota sobre ellos. */
  drawPins(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    if (!w.landmarksShown || w.expedition.stalk.staged) return
    for (const s of w.trail.spots) {
      if (!LandmarkTrail.open(s, w.width, w.view.px)) continue
      const x = Math.round(w.pinX(s))
      const y = Math.round(GROUND_Y - LANDMARK.pinY + rocking(Math.sin(w.time * 1.8 + s.serial) * 2))
      // (L5·26) Con lápiz mientras no esté dibujado en esta isla.
      ctx.drawImage(pinArt(!isWonder(s.kind) && !w.atlas.sketchedIn(s.kind, w.expedition.biome)), x - 10, y - 10)
    }
  }

  /** Nombres de los sitios sobre la franja de tierra (después de la hierba cercana, para que se lean). */
  drawLabels(ctx: CanvasRenderingContext2D, w: GameWorld, left: number, right: number): void {
    const exp = w.expedition
    if (exp.raid) this.place(ctx, w, exp.state.destination, exp.destX, exp.destFadeIn, left, right)
    else if (exp.destPrevA > 0) this.place(ctx, w, exp.destPrevKind, exp.destPrevX, exp.destPrevA, left, right)
    if (exp.islandA <= 0.5) return
    for (let n = this.first(w, left); this.edge(w, n) < right; n++) this.place(ctx, w, exp.island.lairKind(n), exp.lairX(n), exp.islandA, left, right)
    if (w.landmarksShown && this.harbor.active) this.label(ctx, w, harborKey(exp.biome), this.harbor.x, this.harbor.w, exp.islandA, left, right)
    if (w.landmarksShown && this.mine.active) this.label(ctx, w, mineKey(exp.biome), this.mine.x, this.mine.w, exp.islandA, left, right)
    if (w.landmarksShown && this.pad.active) this.label(ctx, w, padKey(exp.biome), this.pad.x, this.pad.w, exp.islandA, left, right)
    if (w.landmarksShown) for (const s of w.trail.spots) if (s.active && isWonder(s.kind)) this.label(ctx, w, w.wonderKey, s.x, s.w, exp.islandA, left, right)
    if (w.landmarksShown && w.forksKnown) for (let i = 0; i < exp.island.forks.length; i++) {
      const vein = this.veins[i]
      const deck = this.decks[i]
      if (vein?.active) this.label(ctx, w, forkKey('vein'), vein.x, vein.w, exp.islandA, left, right)
      if (deck?.active) this.label(ctx, w, forkKey('lookout'), deck.x, deck.w, exp.islandA, left, right)
    }
  }

  private place(ctx: CanvasRenderingContext2D, w: GameWorld, kind: DestinationKind, x: number, a: number, left: number, right: number): void {
    this.label(ctx, w, DEST_NAME[kind], x, DESTINATION.span[kind], a, left, right)
  }

  private label(ctx: CanvasRenderingContext2D, w: GameWorld, key: TranslationKey, x: number, span: number, a: number, left: number, right: number): void {
    if (a <= 0.5 || x >= right || x + span <= left) return
    const exp = w.expedition
    const name = t(key)
    ctx.font = LABEL_FONT
    let lw = this.widths.get(name)
    if (lw === undefined) {
      lw = ctx.measureText(name).width
      this.widths.set(name, lw)
    }
    // Centrado en la parte que asoma.
    const cx = Math.max(left + lw / 2 + 6, Math.min((Math.max(left, x) + Math.min(right, x + span)) / 2, right - lw / 2 - 6))
    // (L4·6) En ventanas estrechas, la barra del segundo Jefe ocupa ese sitio: el rótulo cede el paso.
    if (exp.twinStanding && exp.twinX() + 40 >= cx - lw / 2 && exp.twinX() - 40 <= cx + lw / 2) return
    // Lo mismo con lo que se está haciendo: su barra y sus afinidades van en ese renglón.
    if (exp.hasEvent && exp.event.kind === 'encounter' && exp.event.active && Math.abs(exp.event.x - cx) < lw / 2 + FOOT_HALF) return
    if (onKeys(cx - w.view.px, lw / 2)) return
    ctx.globalAlpha = a
    ctx.textAlign = 'center'
    ctx.lineWidth = 3
    ctx.strokeStyle = OUTLINE
    ctx.strokeText(name, cx, GROUND_Y + 13)
    ctx.fillStyle = '#fde68a'
    ctx.fillText(name, cx, GROUND_Y + 13)
    ctx.textAlign = 'left'
    ctx.globalAlpha = 1
  }
}

type Loose = ScenicSpot & { active: boolean; x: number; kind: ScenicKind }
function pool(kind: ForkArt, span: number): readonly Loose[] {
  return Array.from({ length: ISLAND.regions }, (_, i) => ({ active: false, kind, x: 0, w: span, serial: i + 3 }))
}
