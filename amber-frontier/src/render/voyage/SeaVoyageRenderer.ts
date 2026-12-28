import { PETS } from '../../game/config'
import type { GameWorld } from '../../game/GameWorld'
import type { SpeciesId } from '../../game/speciesCatalog'
import { BIOME_IDS } from '../../game/world/biomes'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { Fauna, herd, type Actor } from '../backgrounds/Fauna'
import { crestRev, drawCrestFlag } from '../Crest'
import { FieldArt } from '../FieldArt'
import { SOLE } from '../people/Figure'
import { drawMotions, motion, motionAlpha, type Motion } from '../Motion'
import { moveFrame, type Move } from '../people/moves'
import { drawStrip } from '../people/sheets'
import type { SpecialistSheets } from '../people/SpecialistSheets'
import type { SceneLight } from '../SceneLight'
import { DISC, discArt, discY } from '../sky/scenes'
import { rocking } from '../softLight'
import { dinoMini, dinoSheets } from '../sprites/HdDinosaurs'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { BOW, bowWave, foamStrip, HORIZON, ISLE, isleSteps, SEA_TOP, SEA_W, seaPlane, voyageClouds, voyageSky } from './seaArt'
import { BOW_DECK_Y, DECK_Y, FLAG, LAMPS, PET_SPOT, SHIP_W, shipArt, SPOTS, WATERLINE } from './shipArt'

/** Qué hace cada cual en su sitio de cubierta: otea a proa, fotografía, consulta el mapa, anota, bebe algo caliente. */
const DECK_MOVES: readonly Move[] = ['point', 'snap', 'note', 'inspect', 'map', 'drink']
const FACING: readonly boolean[] = [false, false, false, true, true, false]
/** Quién pasa bajo la superficie: solo criaturas de mar. */
const SHADOWS: readonly SpeciesId[] = ['mosasaurus', 'elasmosaurus', 'liopleurodon', 'plesiosaurus', 'archelon', 'ichthyosaurus']
/** Ventanas del puente y farol de proa. */
const GLOWS = LAMPS.map(([x, y], i) => motion('glow', x, y, 68, 60, '#ffca70', { s: i * 2, z: 0 }))
const SHADOW_INK = '#0c2b52'
/** Velocidad de cada plano (px/s): el mar pasa despacio. */
const SPEED = { cloud: 2.2, isle: 5, sea: [5, 13, 26] } as const
/** Hasta cuánto se hornea en un fotograma (ms). */
const BUDGET = 9

interface Kit {
  readonly key: string
  readonly sky: HTMLCanvasElement
  readonly clouds: HTMLCanvasElement
  readonly disc: HTMLCanvasElement
  readonly sea: readonly [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement]
  readonly foam: HTMLCanvasElement
  readonly bow: HTMLCanvasElement
  readonly ship: { readonly back: HTMLCanvasElement; readonly front: HTMLCanvasElement }
  readonly home: HTMLCanvasElement
  readonly goal: HTMLCanvasElement
  /** Penacho de la isla de destino, si es un volcán. */
  readonly smoke: readonly Motion[]
  readonly shadow: Shade
}
interface Shade {
  readonly img: HTMLCanvasElement
  readonly w: number
  readonly h: number
  readonly n: number
}

const FLOCK: readonly Actor[] = [herd('pteranodon', 'fly', 5, 0.32, 40, 12, 0.18, 0.7, 12), herd('quetzalcoatlus', 'fly', 1, 0.44, 54, 9, 0.12, 0.9, 20)]

/**
 * (L5·3) La travesía por mar: cielo, la isla que queda atrás y la que se acerca, pterosaurios, una silueta bajo el agua y
 * el barco de la Reserva con el equipo en cubierta. Solo dibuja; se hornea por pasos y guarda lo del último viaje.
 */
export class SeaVoyageRenderer {
  private kit: Kit | null = null
  private job: Generator<void, Kit> | null = null
  private jobKey = ''
  private readonly fauna = new Fauna({ park: FLOCK })

  constructor(
    private readonly light: SceneLight,
    private readonly dolls: SpecialistSheets,
  ) {}

  /** Adelanta el horneado; `true` cuando se puede dibujar. */
  prepare(w: GameWorld, phase: DayPhase): boolean {
    const v = w.voyage
    const key = `${v.from}|${v.to}|${phase}|${v.seed}|${crestRev}`
    if (this.kit?.key === key) return true
    if (this.jobKey !== key || !this.job) {
      this.jobKey = key
      this.job = bake(key, w, phase)
    }
    const until = performance.now() + BUDGET
    do {
      const r = this.job.next()
      if (!r.done) continue
      this.kit = r.value
      this.job = null
      return true
    } while (performance.now() < until)
    return false
  }

  draw(ctx: CanvasRenderingContext2D, w: GameWorld, width: number, phase: DayPhase, scenery: number, bare: boolean): void {
    const kit = this.kit
    if (!kit) return
    const v = w.voyage
    const t = v.t
    const k = v.k
    this.light.set(phase, 1)
    if (!bare) {
      ctx.globalAlpha = scenery
      tiles(ctx, kit.sky, 0, 0, width)
      ctx.drawImage(kit.disc, Math.round(width * 0.62 - DISC / 2), Math.round(discY(phase) - DISC / 2))
      tiles(ctx, kit.clouds, t * SPEED.cloud, 0, width)
      ctx.globalAlpha = 1
    }
    // La isla de la que se sale se pierde por la izquierda; la de destino crece por la derecha.
    const isleY = HORIZON + 5 - ISLE.h
    ctx.globalAlpha = scenery * (1 - k * 0.35)
    ctx.drawImage(kit.home, Math.round(-ISLE.w * 0.42 - t * SPEED.isle * 1.6), isleY + 5)
    ctx.globalAlpha = scenery
    ctx.drawImage(kit.goal, Math.round(width - ISLE.w * 0.6 - t * SPEED.isle), isleY)
    ctx.globalAlpha = 1
    drawMotions(ctx, kit.smoke, 0, Math.round(width - ISLE.w * 0.6 - t * SPEED.isle), w.time)
    if (!bare && !w.lowPower) this.fauna.draw(ctx, 'park', phase, 0, 0, width, w.time, 1)
    // En una ventana estrecha el barco no cabe entero: la vista lo recorre de popa a proa.
    const roll = rocking(Math.sin(t * 1.15) * 1.3)
    const room = width - SHIP_W
    const ease = k * k * (3 - 2 * k)
    const sx = Math.round(room >= 60 ? room * (0.3 + ease * 0.12) : 24 + (room - 48) * ease)
    const sy = Math.round(roll)
    tiles(ctx, kit.sea[0], t * SPEED.sea[0], SEA_TOP[0], width)
    this.drawShadow(ctx, kit.shadow, w, width, k, Math.min(sx + SHIP_W - 70, width - 260))
    tiles(ctx, kit.sea[1], t * SPEED.sea[1], SEA_TOP[1] + Math.round(rocking(Math.sin(t * 0.9 + 1) * 0.8)), width)
    // Estela larga que deja a popa.
    strip(ctx, kit.foam, t * SPEED.sea[2] * 1.3, Math.max(0, sx - 260), WATERLINE - 5, Math.max(0, sx + 12 - Math.max(0, sx - 260)), 8, 0.4)
    ctx.drawImage(kit.ship.back, sx, sy)
    drawCrestFlag(ctx, sx + FLAG.x + 2, sy + FLAG.y - 2, 20, -1, w.time, 2)
    this.drawTeam(ctx, w, sx, sy)
    ctx.drawImage(kit.ship.front, sx, sy)
    if (phase === 'night' || phase === 'dusk') {
      motionAlpha(1)
      drawMotions(ctx, GLOWS, 0, sx, w.time)
    }
    // Espuma pegada al casco y bigote de proa.
    strip(ctx, kit.foam, t * SPEED.sea[2] * 1.6, sx + 10, WATERLINE - 4, 540, 8, 0.75)
    const f = Math.floor(t * 5) % BOW.frames
    ctx.globalAlpha = 0.95
    ctx.drawImage(kit.bow, f * BOW.w, 0, BOW.w, BOW.h, sx + 508, WATERLINE - 14, BOW.w, BOW.h)
    ctx.globalAlpha = 1
    tiles(ctx, kit.sea[2], t * SPEED.sea[2], SEA_TOP[2] + Math.round(Math.sin(t * 1.15 + 0.8) * 1.4), width)
  }

  private drawTeam(ctx: CanvasRenderingContext2D, w: GameWorld, sx: number, sy: number): void {
    const team = w.formation()
    const v = w.voyage
    for (let i = team.length - 1; i >= 0; i--) {
      const id = team[i]
      const at = SPOTS[i]
      if (id === undefined || at === undefined) continue
      const feet = (i < 2 ? BOW_DECK_Y : DECK_Y) + 2
      // Al llegar, quien va a proa saluda a la isla.
      const move: Move = v.k > 0.72 && i < 2 ? 'wave' : DECK_MOVES[i] ?? 'idle'
      const s = this.dolls.strip(id, w.team.member(id), w.wardrobe[id], null, move)
      drawStrip(ctx, this.light.of(s.canvas), moveFrame(s.move, w.time + i * 1.37, 0, 0), sx + at, sy + feet - SOLE, FACING[i] ?? false)
    }
    const pet = w.crew.pet
    if (pet === null) return
    const sheet = dinoSheets(pet).normal
    const f = Math.floor(w.time * 2) % (sheet.frames['idle'] ?? 1)
    FieldArt.drawScaled(ctx, this.light.of(sheet.canvas), f * sheet.frameWidth, (sheet.rows['idle'] ?? 0) * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, sx + PET_SPOT, sy + BOW_DECK_Y + 5, PETS[pet].scale, true)
  }

  /** La sombra de un reptil marino que cruza bajo el agua, entre el horizonte y el barco. */
  private drawShadow(ctx: CanvasRenderingContext2D, s: Shade, w: GameWorld, width: number, k: number, from: number): void {
    const u = (k - 0.18) / 0.72
    if (u <= 0 || u >= 1) return
    const f = Math.floor(w.time * 4) % s.n
    ctx.globalAlpha = 0.55 * Math.min(1, u * 5, (1 - u) * 5)
    // Por delante de la proa, donde se la ve.
    const x = Math.round(from + u * Math.max(60, width - from - s.w * 0.6))
    ctx.drawImage(s.img, f * s.w, 0, s.w, s.h, x, Math.round(HORIZON + 8 + Math.sin(u * 5) * 2), s.w, s.h)
    ctx.globalAlpha = 1
  }
}

function* bake(key: string, w: GameWorld, phase: DayPhase): Generator<void, Kit> {
  const v = w.voyage
  const sky = voyageSky(phase)
  yield
  const clouds = voyageClouds(phase)
  const disc = discArt(phase)
  yield
  const far = seaPlane(0, phase)
  yield
  const mid = seaPlane(1, phase)
  yield
  const near = seaPlane(2, phase)
  const foam = foamStrip(phase)
  const bow = bowWave(phase)
  yield
  const ship = shipArt(phase)
  yield
  const home = yield* isleSteps(v.from, phase, BIOME_IDS.indexOf(v.from) + 2, 0.42)
  yield
  const goal = yield* isleSteps(v.to, phase, BIOME_IDS.indexOf(v.to) + 2, 0.2)
  yield
  return { key, sky, clouds, disc, sea: [far, mid, near], foam, bow, ship, home, goal, smoke: v.to === 'ash_peaks' ? [motion('plume', ISLE.w * 0.44, HORIZON - 50, 24, 26, '#8a8090', { c2: '#4a4458', s: 2, z: 0 })] : [], shadow: shade(SHADOWS[v.seed % SHADOWS.length] ?? 'mosasaurus') }
}

/** Silueta oscura y aplastada: se la ve desde arriba y en escorzo, bajo la superficie. */
function shade(id: SpeciesId): Shade {
  const s = dinoMini(id, 0.72)
  const n = s.frames['walk'] ?? 1
  const w = s.frameWidth
  const h = Math.max(8, Math.round(s.frameHeight * 0.36))
  const c = createCanvas(w * n, h)
  const g = ctx2d(c)
  const row = (s.rows['walk'] ?? 0) * s.frameHeight
  for (let i = 0; i < n; i++) {
    g.save()
    g.translate((i + 1) * w, 0)
    g.scale(-1, 1)
    g.drawImage(s.canvas, i * w, row, w, s.frameHeight, 0, 0, w, h)
    g.restore()
  }
  g.globalCompositeOperation = 'source-in'
  g.fillStyle = SHADOW_INK
  g.fillRect(0, 0, c.width, h)
  return { img: c, w, h, n }
}

/** Repite una lámina de `SEA_W` a lo ancho, desplazada `shift` px hacia la izquierda. */
function tiles(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, shift: number, y: number, width: number): void {
  for (let x = -(Math.round(shift) % SEA_W); x < width; x += SEA_W) ctx.drawImage(img, x, y)
}

/** Lo mismo, recortado a un tramo `x`..`x + w`. */
function strip(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, shift: number, x: number, y: number, w: number, h: number, alpha: number): void {
  ctx.globalAlpha = alpha
  let sx = Math.round(shift) % SEA_W
  for (let d = 0; d < w; ) {
    const n = Math.min(w - d, SEA_W - sx)
    ctx.drawImage(img, sx, 0, n, h, x + d, y, n, h)
    d += n
    sx = 0
  }
  ctx.globalAlpha = 1
}
