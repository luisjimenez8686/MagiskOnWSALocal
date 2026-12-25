import { t } from '../../i18n'
import { GAME_HEIGHT, GROUND_Y, MINE, PX_PER_METRE } from '../../game/config'
import type { GameWorld } from '../../game/GameWorld'
import type { PlayableBiomeId } from '../../game/world/biomes'
import { levelText, mineLevel, zoneOf, type MineZone } from '../../game/world/Levels'
import { AMBER_VEIN, BONE, colOf, floorRow, floorY, MINE_COLS, mineIndex, ORE, rowOf, topRow, type CaveKind, type MineField } from '../../game/world/Mine'
import { MINERAL_COLOR } from '../../game/world/Minerals'
import type { MineVisit } from '../../game/world/MineVisit'
import { type CrewRenderer, crewLook, LAMP_Y, lampDrop } from '../CrewRenderer'
import { drawDestinationArt } from '../destinations'
import type { LiveDestination } from '../destinations/Stage'
import type { SceneLight } from '../SceneLight'
import { hash } from '../sprites/dino/Raster'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { OUTLINE } from '../sprites/sheet'
import { torchBeam } from '../WeatherArt'
import { batArt, BAT_H, BAT_W, cageArt, CAGE_X, CAGE_Y, CART_X, CART_Y, cartArt, caveArt, DIAL_H, DIAL_W, dialArt, FLAME_H, FLAME_W, FLAMES, flameArt, frameArt, FRAME_H, FRAME_W, landingArt, lightArt, lipArt, LIP_W, POST_H, POST_W, postArt, RAIL_W, railArt, SHAFT_W, shaftArt, SIGN_W, signArt, TORCH_W, torchArt, WHEEL, wheelArt } from './props'
import { crack } from './stamps'
import { CAVE_TINT, StrataBaker, ZONE_GLOW } from './strata'

const T = MINE.tile
/** Hasta qué profundidad (px) se sigue viendo algo de la superficie. */
export const SURFACE_GONE = GAME_HEIGHT + 2
/** Px bajo la línea del suelo en los que empieza el corte del terreno: por encima manda la tierra de la superficie. */
const LIP = 15
/** Media anchura del hueco del pozo. */
const PIT = MINE.shaft * T + T / 2
/** ms por fotograma para pintar terreno: con todo a la vista listo y si todavía falta algo. */
const CALM = 4
const HURRY = 11
/** Cuadrícula de la oscuridad: un punto por cada 4 px. */
const Q = 4
const DARK_ROWS = Math.ceil(GAME_HEIGHT / Q) + 1
/** Oscuridad de cada galería (0–1). */
const GLOOM = [0.6, 0.64, 0.68, 0.71, 0.74, 0.75, 0.74, 0.76, 0.75, 0.77] as const
const LABEL_FONT = 'bold 9px "Courier New", monospace'
const DIAL_FONT = 'bold 13px "Courier New", monospace'
const TITLE_FONT = 'bold 26px "Courier New", monospace'
const ZONE_FONT = 'bold 11px "Courier New", monospace'
/** s que se queda el rótulo grande al llegar a un nivel. */
const TITLE = 3.6
/** Color de cada zona en rótulos y motas del aire. */
const ZONE_INK: Readonly<Record<MineZone, string>> = { roots: '#fde68a', stone: '#cfe3ff', crystal: '#d9c6ff', ember: '#ffb38a', amber: '#ffd36a' }
const ZONE_DUST: Readonly<Record<MineZone, string>> = { roots: '#ffe6b8', stone: '#e6ecf6', crystal: '#d6c0ff', ember: '#ff9a4a', amber: '#ffcf5a' }
/** Radio de luz (px) de antorchas, linternas, jaula y vagoneta. */
const REACH = { torch: 118, lamp: 74, cage: 96, post: 62 } as const
/** Lo que añade cada nivel de la lámpara. */
const LAMP_UP = 0.08
/** Puestos junto al pozo de cada galería: al oeste y al este (`postArt`). */
const POSTS: readonly (readonly [number, number])[] = [[0, 1], [2, 3], [0, 1], [3, 2], [0, 1], [2, 0], [3, 1], [0, 2], [1, 3], [2, 1]]
/** Resplandor de la llama y del globo de la gruta. */
const WARM = '#ff9a3c'
const COLD = '#7fe6ff'
const HEAD = '#ffe9b0'

interface Caption {
  level: number
  lang: string
  text: string
  name: string
  zone: string
}

/**
 * Lo que se ve bajo tierra: el terreno, el pozo con su jaula, lo que ha montado el equipo, las cavidades y la gente
 * trabajando, a oscuras salvo donde llega una luz. Solo lee el mundo. Las coordenadas del terreno son las de `Mine`:
 * x = 0 en el centro del pozo e y = px bajo la línea del suelo.
 */
export class MineRenderer {
  private readonly strata = new StrataBaker()
  private readonly look = crewLook()
  private readonly cage = [cageArt(false), cageArt(true)] as const
  private readonly shaft = shaftArt()
  private readonly landing = landingArt()
  private readonly rails = railArt()
  private readonly wheel = wheelArt()
  private readonly sheave = wheelArt(9)
  private readonly frames = [frameArt(0), frameArt(1)] as const
  private readonly torch = [torchArt(false), torchArt(true)] as const
  private readonly flame = flameArt()
  private readonly bat = batArt()
  private readonly beam = torchBeam('#fff2b0')
  /** Manchas de luz: la blanca borra oscuridad; las de color tiñen. */
  private readonly white = lightArt('#ffffff')
  private readonly warm = lightArt(WARM)
  private readonly cold = lightArt(COLD)
  private readonly pale = lightArt(HEAD)
  private readonly tints = new Map<CaveKind, HTMLCanvasElement>()
  private readonly seeps = new Map<string, HTMLCanvasElement>()
  /** Lo que depende de la isla. */
  private biome: PlayableBiomeId | null = null
  private carts: HTMLCanvasElement[] = []
  private posts: (HTMLCanvasElement | null)[] = []
  private readonly signs: (HTMLCanvasElement | null)[] = []
  private lip: HTMLCanvasElement | null = null
  private field: MineField | null = null
  private caves: (LiveDestination | null)[] = []
  private dark: HTMLCanvasElement | null = null
  private fade: HTMLCanvasElement | null = null
  private readonly dial = dialArt()
  private readonly caption: Caption = { level: 1, lang: '', text: '', name: '', zone: '' }

  constructor(private readonly crew: CrewRenderer, private readonly light: SceneLight) {}

  // ---------------------------------------------------------------- en la bocamina

  /** El pozo visto desde arriba, con la jaula a ras de suelo si no está abajo. `x` = centro del pozo en las coordenadas del equipo. */
  drawMouth(ctx: CanvasRenderingContext2D, w: GameWorld, x: number, alpha: number): void {
    const v = w.mineVisit
    this.dress(w.expedition.biome)
    ctx.globalAlpha = alpha
    ctx.fillStyle = '#17111c'
    ctx.fillRect(x - PIT + 1, GROUND_Y, PIT * 2 - 2, GAME_HEIGHT - GROUND_Y)
    ctx.drawImage(this.light.of(this.shaft), 0, 0, SHAFT_W, GAME_HEIGHT - GROUND_Y, x - SHAFT_W / 2, GROUND_Y, SHAFT_W, GAME_HEIGHT - GROUND_Y)
    ctx.drawImage(this.light.of(this.landing), Math.round(x - this.landing.width / 2), GROUND_Y)
    // La polea gira con el cable.
    const f = Math.floor(v.on ? v.liftY / 7 : 0) % 4
    const s = this.sheave.width / 4
    ctx.drawImage(this.light.of(this.sheave), f * s, 0, s, s, Math.round(x - s / 2), GROUND_Y - 104 - Math.floor(s / 2), s, s)
    if (v.below) {
      ctx.globalAlpha = 1
      return
    }
    this.cable(ctx, x, GROUND_Y - 98, GROUND_Y - 92)
    ctx.drawImage(this.light.of(this.cage[0]), x - CAGE_X, GROUND_Y - CAGE_Y)
    ctx.globalAlpha = 1
    if (v.on) {
      this.people(w)
      ctx.translate(x, 0)
      this.crew.draw(ctx, w, v.crew, this.look, true)
      this.crew.draw(ctx, w, v.crew, this.look, false)
      ctx.translate(-x, 0)
    }
    ctx.globalAlpha = alpha
    ctx.drawImage(this.light.of(this.cage[1]), x - CAGE_X, GROUND_Y - CAGE_Y)
    this.drawDial(ctx, 0, x, GROUND_Y - CAGE_Y + 30)
    // La luz del techo de la jaula.
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = alpha * (w.dayNight.phase === 'night' ? 0.3 : 0.1)
    ctx.drawImage(this.pale, x - 44, GROUND_Y - 96, 88, 84)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
  }

  /** Va preparando el terreno mientras suben a la jaula: al bajar no se ve hueco alguno. */
  warmUp(w: GameWorld, width: number): void {
    const v = w.mineVisit
    const f = v.field
    if (!v.on || v.below || !f) return
    this.open(f)
    const x = v.view.px + w.view.px
    if (this.strata.bake(x, 0, x + width, GAME_HEIGHT * 1.7, 7)) this.prepare(f, v.gallery, x - width / 2, x + width * 1.5)
  }

  private people(w: GameWorld): void {
    const o = this.look
    o.wet = w.expedition.biome === 'coral_lagoon'
    o.kit = o.wet ? 'dive' : 'mine'
    o.lights = o.leadLight = o.cheer = o.bars = false
  }

  // ---------------------------------------------------------------- bajo tierra

  draw(ctx: CanvasRenderingContext2D, w: GameWorld, width: number, opacity: number, clean: boolean): void {
    const v = w.mineVisit
    const f = v.field
    if (!f) return
    this.open(f)
    const vx = v.view.px + w.view.px
    const vy = v.view.py
    const time = w.time
    // Lo de la ventana y, según lo que quede de tiempo, un margen hacia donde se va.
    const top = Math.max(0, vy - GROUND_Y)
    const ready = this.strata.bake(vx - 8, top, vx + width + 8, vy + 20, HURRY)
    if (ready && this.strata.bake(vx - 260, top, vx + width + 260, vy + (v.phase === 'ride' ? 180 : 20), CALM)) this.prepare(f, v.gallery, vx - 320, vx + width + 320)
    const wet = f.biome === 'coral_lagoon'
    const lamp = 1 + LAMP_UP * w.mine.tools.lamp

    ctx.translate(-vx, GROUND_Y - vy)
    ctx.globalAlpha = Math.max(0.35, opacity)
    ctx.fillStyle = '#1c1520'
    const from = Math.max(LIP, top)
    ctx.fillRect(vx, from, width, vy + 20 - from)
    if (vy < SURFACE_GONE) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(vx, LIP, width, GAME_HEIGHT * 2)
      ctx.rect(-PIT, 0, PIT * 2, LIP)
      ctx.clip()
      this.strata.draw(ctx, vx, top, width, vy + 20 - top)
      ctx.restore()
      if (this.lip) for (let x = Math.floor(vx / LIP_W) * LIP_W; x < vx + width; x += LIP_W) {
        // El borde se corta en el pozo.
        if (x < PIT && x + LIP_W > -PIT) {
          const a = Math.max(0, Math.min(LIP_W, -PIT - x))
          const b = Math.max(0, Math.min(LIP_W, PIT - x))
          if (a > 0) ctx.drawImage(this.lip, 0, 0, a, this.lip.height, x, LIP - 8, a, this.lip.height)
          if (b < LIP_W) ctx.drawImage(this.lip, b, 0, LIP_W - b, this.lip.height, x + b, LIP - 8, LIP_W - b, this.lip.height)
        } else ctx.drawImage(this.lip, x, LIP - 8)
      }
    } else this.strata.draw(ctx, vx, top, width, vy + 20 - top)
    ctx.globalAlpha = 1

    this.drawShaft(ctx, f, vx, width, top, vy + 18)
    for (let g = 0; g < f.isle.deep; g++) {
      const y = floorY(g)
      if (y - MINE.tall * T - T > vy + 18 || y + 12 < top) continue
      this.drawGallery(ctx, f, g, vx, width, wet)
    }
    this.drawCaves(ctx, f, vx, width, top, vy + 18, time, w.lowPower)
    const cy = Math.round(v.liftY)
    this.cable(ctx, 0, Math.min(-98, top), cy - 92)
    // Al salir de la luz de fuera, la jaula y los suyos pasan poco a poco a la de la mina.
    this.people(w)
    const inside = w.dayNight.phase === 'day' ? 1 : Math.max(0, Math.min(1, (vy - 10) / 70))
    if (inside < 1) this.drawLoad(ctx, w, v, vy, cy, 1)
    this.light.set('day', 1)
    if (inside > 0) this.drawLoad(ctx, w, v, vy, cy, inside)
    this.drawCracks(ctx, f, v, vx, width)
    ctx.translate(vx, vy - GROUND_Y)

    this.drawDarkness(ctx, w, f, v, vx, vy, width, wet, lamp)
    this.drawLights(ctx, w, f, v, vx, vy, width, wet, lamp)
    if (!clean) this.drawMarks(ctx, w, v, vx, vy)
    if (!w.lowPower) this.drawAir(ctx, f, v, vx, vy, width, time, wet)
    // El indicador de la jaula se lee siempre, a oscuras también.
    this.drawDial(ctx, v.level, -vx, cy - CAGE_Y + 30 + GROUND_Y - vy)
    this.drawFade(ctx, width, Math.max(0, Math.min(1, (vy - 60) / 80)))
    this.drawLabel(ctx, v, width)
  }

  /** La jaula, la vagoneta y la gente, que siempre pisa la línea del suelo de la ventana. */
  private drawLoad(ctx: CanvasRenderingContext2D, w: GameWorld, v: MineVisit, vy: number, cy: number, a: number): void {
    ctx.globalAlpha = a
    ctx.drawImage(this.light.of(this.cage[0]), -CAGE_X, cy - CAGE_Y)
    ctx.globalAlpha = 1
    this.look.alpha = a
    ctx.translate(0, vy - GROUND_Y)
    this.crew.draw(ctx, w, v.crew, this.look, true)
    ctx.translate(0, GROUND_Y - vy)
    if (v.phase === 'work' || v.phase === 'gather') this.drawCart(ctx, v)
    ctx.translate(0, vy - GROUND_Y)
    this.crew.draw(ctx, w, v.crew, this.look, false)
    ctx.translate(0, GROUND_Y - vy)
    this.look.alpha = 1
    ctx.globalAlpha = a
    ctx.drawImage(this.light.of(this.cage[1]), -CAGE_X, cy - CAGE_Y)
    ctx.globalAlpha = 1
  }

  /** Todo lo de una isla, preparado para la que toque. */
  private open(f: MineField): void {
    this.dress(f.biome)
    if (this.field !== f) {
      this.field = f
      this.caves = f.caves.map(() => null)
    }
    this.strata.use(f)
  }

  private dress(biome: PlayableBiomeId): void {
    if (this.biome === biome) return
    this.biome = biome
    this.carts = [0, 1, 2, 3].map((n) => cartArt(n, biome))
    this.posts = [null, null, null, null]
    this.lip = lipArt(biome)
  }

  /** Cavidades y puestos que faltan por pintar cerca de lo que se ve: uno por fotograma. */
  private prepare(f: MineField, g: number, x0: number, x1: number): void {
    for (const side of [0, 1] as const) {
      const k = POSTS[g]?.[side] ?? 0
      if (!this.posts[k] && this.biome) {
        this.posts[k] = postArt(k, this.biome)
        return
      }
    }
    for (let i = 0; i < f.caves.length; i++) {
      const c = f.caves[i]
      if (!c || this.caves[i] || c.gallery !== g || (c.c + c.w) * T < x0 || c.c * T > x1) continue
      this.caves[i] = caveArt(c.kind, c.w * T, c.raise * T, f.biome, (f.isle.seed + i * 31) & 1023)
      return
    }
  }

  private cable(ctx: CanvasRenderingContext2D, x: number, y0: number, y1: number): void {
    if (y1 <= y0) return
    ctx.fillStyle = OUTLINE
    ctx.fillRect(x - 1, y0, 4, y1 - y0)
    ctx.fillStyle = '#8b96a6'
    ctx.fillRect(x, y0, 1, y1 - y0)
    ctx.fillStyle = '#5a6474'
    ctx.fillRect(x + 1, y0, 1, y1 - y0)
  }

  private drawShaft(ctx: CanvasRenderingContext2D, f: MineField, vx: number, width: number, top: number, bottom: number): void {
    if (vx > SHAFT_W || vx + width < -SHAFT_W) return
    const end = floorY(f.isle.deep - 1)
    const h = this.shaft.height
    for (let y = Math.floor(top / h) * h; y < Math.min(bottom, end); y += h) {
      const tall = Math.min(h, end - y)
      ctx.drawImage(this.shaft, 0, 0, SHAFT_W, tall, -SHAFT_W / 2, y, SHAFT_W, tall)
    }
  }

  private drawGallery(ctx: CanvasRenderingContext2D, f: MineField, g: number, vx: number, width: number, wet: boolean): void {
    const y = floorY(g)
    const right = vx + width
    // Vías a los dos lados, hasta donde trabaja la vagoneta.
    for (const s of [-1, 1] as const) {
      const face = s === 1 ? (f.east[g] ?? 0) : -(f.west[g] ?? 0)
      const x0 = PIT + 6
      const x1 = face * T - 34
      if (x1 <= x0) continue
      const a = Math.max(s === 1 ? x0 : -x1, vx)
      const b = Math.min(s === 1 ? x1 : -x0, right)
      for (let x = Math.floor(a / RAIL_W) * RAIL_W; x < b; x += RAIL_W) {
        const l = Math.max(a, x)
        const r = Math.min(b, x + RAIL_W)
        if (r > l) ctx.drawImage(this.rails, l - x, 0, r - l, 9, l, y - 6, r - l, 9)
      }
    }
    // El puesto de cada lado y el número de la galería.
    for (const side of [0, 1] as const) {
      const art = this.posts[POSTS[g]?.[side] ?? 0]
      const x = side === 0 ? -PIT - 3 - POST_W : PIT + 3
      if (art && x < right && x + POST_W > vx) ctx.drawImage(art, x, y - POST_H + 1)
    }
    // Un cartel a cada lado del pozo: se ve desde cualquiera de los dos frentes.
    const sign = (this.signs[g] ??= signArt(mineLevel(g), zoneOf(g)))
    ctx.drawImage(sign, PIT + 60, y - MINE.tall * T - 1)
    ctx.drawImage(sign, -PIT - 60 - SIGN_W, y - MINE.tall * T - 1)
    for (let k = 0; k < f.isle.frames.length; k++) {
      const i = f.isle.frames[k] ?? 0
      const x = colOf(i) * T
      if (rowOf(i) !== topRow(g) || x < vx - 40 || x > right + 40) continue
      ctx.drawImage(this.frames[k % 2 === 0 ? 0 : 1], x - FRAME_W / 2, y - FRAME_H + 4)
    }
    const torch = this.torch[wet ? 1 : 0]
    for (const i of f.isle.torches) {
      const x = colOf(i) * T
      if (rowOf(i) !== topRow(g) + 1 || x < vx - 20 || x > right + 20) continue
      ctx.drawImage(torch, x - (TORCH_W >> 1), rowOf(i) * T - 2)
    }
    if (-PIT - 20 < right && PIT + 20 > vx) ctx.drawImage(this.landing, -this.landing.width / 2, y)
  }

  private drawCaves(ctx: CanvasRenderingContext2D, f: MineField, vx: number, width: number, top: number, bottom: number, time: number, still: boolean): void {
    for (let i = 0; i < f.caves.length; i++) {
      const c = f.caves[i]
      const art = this.caves[i]
      if (!c || !art) continue
      const x = c.c * T - T / 2
      const y = floorY(c.gallery)
      if (x > vx + width + 40 || x + c.w * T < vx - 40 || y - 110 > bottom || y < top || !f.open(c.c + (c.w >> 1), topRow(c.gallery))) continue
      ctx.translate(x, y - 118)
      drawDestinationArt(ctx, art, 1, still ? 0 : time)
      ctx.translate(-x, 118 - y)
    }
  }

  private drawCart(ctx: CanvasRenderingContext2D, v: MineVisit): void {
    const x = Math.round(v.cart.x) - CART_X
    const y = floorY(v.gallery) + 2 - CART_Y
    const n = Math.ceil((v.cart.load / MINE.cart.room) * 3)
    const art = this.carts[Math.min(3, n)]
    if (!art) return
    ctx.drawImage(art, x, y)
    const f = ((Math.floor(v.cart.rolled / 4) % 4) + 4) % 4
    for (const dx of [-12, 12] as const) ctx.drawImage(this.wheel, f * WHEEL, 0, WHEEL, WHEEL, x + CART_X + dx - 6, y + CART_Y - 11, WHEEL, WHEEL)
  }

  /** Grietas de lo que está a medio picar. */
  private drawCracks(ctx: CanvasRenderingContext2D, f: MineField, v: MineVisit, vx: number, width: number): void {
    if (v.phase !== 'work' && v.phase !== 'gather') return
    const g = v.gallery
    const c0 = Math.max(-MINE.half, Math.floor(vx / T))
    const c1 = Math.min(MINE.half, Math.ceil((vx + width) / T))
    for (let r = topRow(g) - 1; r <= floorRow(g); r++) for (let c = c0; c <= c1; c++) {
      const i = mineIndex(c, r)
      const wear = f.wear[i] ?? 0
      if (wear <= 0 || f.isle.dug[i] === 1) continue
      const k = Math.min(2, Math.floor((wear / f.strength(i)) * 3))
      ctx.drawImage(crack(k, i % 3), c * T - T / 2, r * T)
    }
  }

  // ---------------------------------------------------------------- luz

  /** La oscuridad: un velo a un cuarto de resolución en el que cada luz abre un claro. Solo del suelo para abajo. */
  private drawDarkness(ctx: CanvasRenderingContext2D, w: GameWorld, f: MineField, v: MineVisit, vx: number, vy: number, width: number, wet: boolean, lamp: number): void {
    const qw = Math.ceil(width / Q) + 1
    let c = this.dark
    if (!c || c.width !== qw) c = this.dark = createCanvas(qw, DARK_ROWS)
    const g = ctx2d(c)
    const deep = Math.max(0, Math.min(1, vy / floorY(0)))
    const n = Math.max(0, Math.min(MINE.galleries - 1, Math.floor((vy - 60) / (MINE.pitch * T))))
    g.globalCompositeOperation = 'copy'
    g.globalAlpha = (GLOOM[n] ?? 0.7) * (0.55 + 0.45 * deep)
    g.fillStyle = wet ? '#03101e' : '#080510'
    g.fillRect(0, 0, qw, DARK_ROWS)
    g.globalCompositeOperation = 'destination-out'
    g.imageSmoothingEnabled = true
    const time = w.time
    const oy = GROUND_Y - vy
    // Entra luz del día por el pozo.
    if (vy < 260) {
      g.globalAlpha = Math.max(0, 0.75 - vy / 330)
      this.spot(g, -vx, oy + 10, 100, 190)
    }
    for (const i of f.isle.torches) {
      const x = colOf(i) * T - vx
      const y = rowOf(i) * T + 4 + oy
      if (x < -140 || x > width + 140 || y < -120 || y > GAME_HEIGHT + 120) continue
      g.globalAlpha = 0.95
      const r = REACH.torch * lamp * (1 + 0.035 * Math.sin(time * 9.1 + i) + 0.025 * Math.sin(time * 15.7 + i * 2.3))
      this.spot(g, x, y, r, r * 0.86)
    }
    // La jaula y el farol de cada puesto.
    g.globalAlpha = 0.85
    this.spot(g, -vx, v.liftY - 48 + oy, REACH.cage, 84)
    for (let k = 0; k < f.isle.deep; k++) {
      const y = floorY(k) - 24 + oy
      if (y < -60 || y > GAME_HEIGHT + 60) continue
      g.globalAlpha = 0.75
      this.spot(g, -PIT - 34 - vx, y, REACH.post * 1.3, REACH.post)
      this.spot(g, PIT + 74 - vx, y, REACH.post * 1.3, REACH.post)
    }
    if (v.phase === 'work' || v.phase === 'gather') {
      g.globalAlpha = 0.6
      this.spot(g, v.cart.x - vx, GROUND_Y - 24, REACH.post, REACH.post * 0.8)
    }
    for (const m of v.crew.members) {
      if (m.aboard) continue
      const y = LAMP_Y + 8 + m.z + lampDrop(m.move)
      g.globalAlpha = 0.7
      this.spot(g, m.x - vx, y + 14, REACH.lamp * lamp, 66 * lamp)
      g.globalAlpha = 0.6
      this.spot(g, m.x + m.face * 46 - vx, y + 10, 62 * lamp, 44 * lamp)
    }
    for (const q of f.caves) {
      if (!f.open(q.c + (q.w >> 1), topRow(q.gallery))) continue
      const x = (q.c + q.w / 2 - 0.5) * T - vx
      const y = floorY(q.gallery) - 44 + oy
      if (x < -q.w * T || x > width + q.w * T || y < -90 || y > GAME_HEIGHT + 90) continue
      g.globalAlpha = 0.86
      this.spot(g, x, y, q.w * T * 0.62 + 40, 92)
    }
    g.globalCompositeOperation = 'source-over'
    g.globalAlpha = 1
    // Solo del corte para abajo, y sin tocar lo que sea transparente.
    const y0 = Math.max(0, oy)
    ctx.save()
    if (y0 > 0) {
      ctx.beginPath()
      ctx.rect(0, y0 + LIP, width, GAME_HEIGHT)
      ctx.rect(-PIT - vx, y0, PIT * 2, LIP)
      ctx.clip()
    }
    ctx.globalCompositeOperation = 'source-atop'
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(c, 0, 0, qw * Q, DARK_ROWS * Q)
    ctx.restore()
  }

  /** Un claro de radio (rx, ry) px con centro en (x, y) de la ventana. */
  private spot(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
    g.drawImage(this.white, (x - rx) / Q, (y - ry) / Q, (rx * 2) / Q, (ry * 2) / Q)
  }

  private glow(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number, rx: number, ry: number, a: number): void {
    ctx.globalAlpha = a
    ctx.drawImage(img, Math.round(x - rx), Math.round(y - ry), Math.round(rx * 2), Math.round(ry * 2))
  }

  /** Lo que da luz: llamas y su resplandor, linternas de los cascos, cavidades y el brillo de los minerales. */
  private drawLights(ctx: CanvasRenderingContext2D, w: GameWorld, f: MineField, v: MineVisit, vx: number, vy: number, width: number, wet: boolean, lamp: number): void {
    const time = w.time
    const oy = GROUND_Y - vy
    const halo = wet ? this.cold : this.warm
    ctx.save()
    ctx.imageSmoothingEnabled = true
    ctx.globalCompositeOperation = 'lighter'
    if (oy < -GROUND_Y + 40 || vy > 20) for (const i of f.isle.torches) {
      const x = colOf(i) * T - vx
      const y = rowOf(i) * T + 2 + oy
      if (x < -90 || x > width + 90 || y < -80 || y > GAME_HEIGHT + 80) continue
      const k = 1 + 0.1 * Math.sin(time * 9.1 + i) + 0.07 * Math.sin(time * 15.7 + i * 2.3)
      this.glow(ctx, halo, x, y, 84 * lamp, 70 * lamp, 0.3 * k)
      this.glow(ctx, halo, x, y, 20, 20, 0.5 * k)
    }
    this.glow(ctx, this.pale, -vx, v.liftY - 62 + oy, 52, 40, 0.24)
    for (let k = 0; k < f.isle.deep; k++) {
      const y = floorY(k) - 24 + oy
      if (y < -40 || y > GAME_HEIGHT + 40) continue
      this.glow(ctx, this.warm, -PIT - 34 - vx, y, 34, 28, 0.16)
      this.glow(ctx, this.warm, PIT + 74 - vx, y, 34, 28, 0.16)
    }
    for (const q of f.caves) {
      if (!f.open(q.c + (q.w >> 1), topRow(q.gallery))) continue
      const x = (q.c + q.w / 2 - 0.5) * T - vx
      const y = floorY(q.gallery) - 40 + oy
      if (x < -q.w * T || x > width + q.w * T || y < -90 || y > GAME_HEIGHT + 90) continue
      let tint = this.tints.get(q.kind)
      if (!tint) this.tints.set(q.kind, (tint = lightArt(CAVE_TINT[q.kind])))
      this.glow(ctx, tint, x, y, q.w * T * 0.6, 76, 0.26 + 0.05 * Math.sin(time * 0.8 + q.c))
    }
    if (vy > floorY(MINE.band - 2)) this.drawSeeps(ctx, f, vx, vy, width, time)
    ctx.restore()
    // Linternas de los cascos, cada una hacia donde se mira.
    ctx.globalCompositeOperation = 'lighter'
    for (const m of v.crew.members) {
      if (m.aboard || m.spin > 0) continue
      const x = Math.round(m.x) - vx
      if (x < -110 || x > width + 110) continue
      ctx.save()
      ctx.translate(x, LAMP_Y - 17 + Math.round(m.z) + lampDrop(m.move))
      ctx.scale(m.face, 1)
      ctx.globalAlpha = wet ? 0.3 : 0.4
      ctx.drawImage(this.beam, 7, 0)
      ctx.restore()
    }
    ctx.globalCompositeOperation = 'source-over'
    // Las llamas, enteras por encima de la oscuridad.
    if (!wet) for (const i of f.isle.torches) {
      const x = colOf(i) * T - vx
      const y = rowOf(i) * T - 2 + oy
      if (x < -20 || x > width + 20 || y < -20 || y > GAME_HEIGHT + 30) continue
      const k = Math.floor(time * 11 + i * 1.7) % FLAMES
      ctx.globalAlpha = 1
      ctx.drawImage(this.flame, k * FLAME_W, 0, FLAME_W, FLAME_H, x - 7, y + 12 - FLAME_H, FLAME_W, FLAME_H)
    }
    this.drawGlints(ctx, f, vx, vy, width, time)
    ctx.globalAlpha = 1
  }

  /** Lo que se filtra por las grietas de la zona alumbra un poco a su alrededor: late despacio, cada sitio a su ritmo. */
  private drawSeeps(ctx: CanvasRenderingContext2D, f: MineField, vx: number, vy: number, width: number, time: number): void {
    const c0 = Math.max(-MINE.half, Math.floor((vx - 40) / T))
    const c1 = Math.min(MINE.half, Math.ceil((vx + width + 40) / T))
    const r0 = Math.max(topRow(MINE.band - 1), Math.floor((vy - GROUND_Y) / T))
    const r1 = Math.min(MINE.rows - 1, Math.floor((vy + 24) / T))
    for (let r = r0; r <= r1; r++) {
      const hue = ZONE_GLOW[zoneOf(Math.floor((r * T - 50) / (MINE.pitch * T)))]
      if (!hue) continue
      let img = this.seeps.get(hue)
      if (!img) this.seeps.set(hue, (img = lightArt(hue)))
      for (let c = c0; c <= c1; c++) {
        const k = hash(c, r, 51)
        if (k > 0.075 || f.open(c, r)) continue
        const rad = 20 + k * 260
        this.glow(ctx, img, c * T - vx, r * T + 12 + GROUND_Y - vy, rad, rad * 0.8, 0.15 + 0.07 * Math.sin(time * (0.7 + k * 9) + c * 1.7))
      }
    }
  }

  /** Destellos de lo que queda por sacar: se adivina hasta donde no llega la luz. */
  private drawGlints(ctx: CanvasRenderingContext2D, f: MineField, vx: number, vy: number, width: number, time: number): void {
    const c0 = Math.max(-MINE.half, Math.floor(vx / T))
    const c1 = Math.min(MINE.half, Math.ceil((vx + width) / T))
    const r0 = Math.max(0, Math.floor((vy - GROUND_Y) / T))
    const r1 = Math.min(MINE.rows - 1, Math.floor((vy + 16) / T))
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const i = r * MINE_COLS + c + MINE.half
      const what = f.what[i] ?? 0
      if (what === 0 || what === BONE || f.isle.dug[i] === 1) continue
      const p = (time * 0.27 + hash(i, 3, 1)) % 1
      if (p > 0.16) continue
      const k = Math.sin((p / 0.16) * Math.PI)
      // En sitios distintos de la casilla cada vez.
      const turn = Math.floor(time * 0.27 + hash(i, 3, 1))
      const x = c * T - T / 2 + 6 + Math.floor(hash(i, turn, 5) * 12) - vx
      const y = r * T + 6 + Math.floor(hash(i, turn, 6) * 12) + GROUND_Y - vy
      const id = f.mineral(i)
      ctx.globalAlpha = k
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x, y, 1, 1)
      ctx.fillStyle = what === AMBER_VEIN ? '#ffd27a' : what >= ORE && id !== null ? MINERAL_COLOR[id] : '#ffffff'
      if (k > 0.35) {
        ctx.fillRect(x - 1, y, 1, 1)
        ctx.fillRect(x + 1, y, 1, 1)
        ctx.fillRect(x, y - 1, 1, 1)
        ctx.fillRect(x, y + 1, 1, 1)
      }
      if (k > 0.85) {
        ctx.fillRect(x - 3, y, 2, 1)
        ctx.fillRect(x + 2, y, 2, 1)
        ctx.fillRect(x, y - 3, 1, 2)
        ctx.fillRect(x, y + 2, 1, 2)
      }
    }
    ctx.globalAlpha = 1
  }

  /** Lo que ha encargado el jugador y la casilla bajo el ratón. */
  private drawMarks(ctx: CanvasRenderingContext2D, w: GameWorld, v: MineVisit, vx: number, vy: number): void {
    const pulse = 1.5 + Math.sin(w.time * 4) * 1.2
    for (let k = 0; k < v.marks.length; k++) {
      const i = v.marks[k] ?? 0
      const x = colOf(i) * T - T / 2 - vx
      const y = rowOf(i) * T + GROUND_Y - vy
      corners(ctx, x, y, Math.round(pulse), '#fbbf24', k === 0 ? 1 : 0.75)
    }
    const h = w.mineHover
    if (h < 0) return
    const a = Math.min(1, w.mineHoverLeft * 3)
    const x = colOf(h) * T - T / 2 - vx
    const y = rowOf(h) * T + GROUND_Y - vy
    if (w.mineHoverRock) corners(ctx, x, y, 0, '#fff7e0', a * 0.9)
    else {
      // Así quedaría la antorcha.
      ctx.globalAlpha = a * (0.45 + 0.12 * Math.sin(w.time * 5))
      ctx.drawImage(this.torch[v.field?.biome === 'coral_lagoon' ? 1 : 0], x + T / 2 - (TORCH_W >> 1), y - 2)
      ctx.globalAlpha = 1
    }
  }

  /** Motas de polvo en la luz, gotas del techo y algún murciélago; bajo el agua, burbujas. */
  private drawAir(ctx: CanvasRenderingContext2D, f: MineField, v: MineVisit, vx: number, vy: number, width: number, time: number, wet: boolean): void {
    if (v.phase !== 'work' && v.phase !== 'gather') return
    const g = v.gallery
    const west = (f.west[g] ?? 0) * T - T / 2
    const east = (f.east[g] ?? 0) * T + T / 2
    const roof = topRow(g) * T + GROUND_Y - vy
    const floor = GROUND_Y
    const zone = zoneOf(g)
    // En las brasas el aire sube, como sobre una hoguera; en el resto, el polvo cae flotando.
    const rise = wet || zone === 'ember'
    ctx.fillStyle = wet ? '#d8f6ff' : ZONE_DUST[zone]
    for (let k = 0; k < 26; k++) {
      const lane = hash(k, 1, 7)
      const span = 760
      const mx = Math.floor((vx + width / 2) / span) * span + ((hash(k, 2, 7) * span + time * (3 + lane * 5) * (k % 2 ? 1 : -1)) % span + span) % span + (k % 3 - 1) * span
      if (mx < west || mx > east) continue
      const x = Math.round(mx - vx)
      const u = (time * (wet ? 0.09 : rise ? 0.07 : 0.022) * (0.6 + lane) + hash(k, 3, 7)) % 1
      const y = Math.round(rise ? floor - u * (floor - roof - 6) : roof + 6 + ((lane * 3 + u) % 1) * (floor - roof - 12))
      ctx.globalAlpha = (0.22 + 0.2 * Math.sin(time * 1.1 + k * 2)) * Math.sin(u * Math.PI)
      ctx.fillRect(x, y, wet && k % 3 === 0 ? 2 : 1, wet && k % 3 === 0 ? 2 : 1)
    }
    if (!wet) {
      // Goteras: siempre en los mismos puntos del techo.
      const c0 = Math.max(f.west[g] ?? 0, Math.floor(vx / T))
      const c1 = Math.min(f.east[g] ?? 0, Math.ceil((vx + width) / T))
      ctx.fillStyle = '#a8d8f0'
      for (let c = c0; c <= c1; c++) {
        if (hash(c, g, 21) > 0.13 || Math.abs(c) <= MINE.shaft) continue
        const p = (time * 0.31 + hash(c, g, 22)) % 1
        const x = Math.round(c * T + (hash(c, g, 23) - 0.5) * 14 - vx)
        const high = f.open(c, topRow(g) - 1) ? roof - T : roof
        if (p < 0.24) {
          const q = p / 0.24
          ctx.globalAlpha = 0.85
          ctx.fillRect(x, Math.round(high + 3 + q * q * (floor - high - 4)), 1, 3)
        } else if (p < 0.32) {
          const q = (p - 0.24) / 0.08
          ctx.globalAlpha = 0.8 * (1 - q)
          ctx.fillRect(x - 1 - Math.round(q * 3), floor - 1 - Math.round(Math.sin(q * Math.PI) * 3), 1, 1)
          ctx.fillRect(x + 1 + Math.round(q * 3), floor - 1 - Math.round(Math.sin(q * Math.PI) * 3), 1, 1)
        }
      }
      // Un murciélago cruza de vez en cuando por debajo del techo.
      const every = 37
      const lap = Math.floor(time / every)
      const q = (time - lap * every) / 9
      if (q < 1) {
        const dir = hash(lap, 5, 9) < 0.5 ? 1 : -1
        const bx = dir > 0 ? -20 + q * (width + 40) : width + 20 - q * (width + 40)
        if (bx + vx > west + 12 && bx + vx < east - 12) {
          const by = roof + 13 + Math.sin(time * 5.2) * 5 + Math.sin(time * 1.9) * 4
          const k = Math.floor(time * 11) % 3
          ctx.globalAlpha = 0.95
          ctx.save()
          ctx.translate(Math.round(bx), Math.round(by))
          ctx.scale(dir, 1)
          ctx.drawImage(this.bat, k * BAT_W, 0, BAT_W, BAT_H, -BAT_W / 2, 0, BAT_W, BAT_H)
          ctx.restore()
        }
      }
    }
    ctx.globalAlpha = 1
  }

  /** Lo alto de la franja se desvanece, como el cielo arriba. */
  private drawFade(ctx: CanvasRenderingContext2D, width: number, k: number): void {
    if (k <= 0) return
    if (!this.fade) {
      const c = (this.fade = createCanvas(1, 26))
      const g = ctx2d(c)
      for (let y = 0; y < 26; y++) {
        const u = 1 - y / 26
        g.globalAlpha = Math.min(1, u * u * 1.15)
        g.fillStyle = '#000'
        g.fillRect(0, y, 1, 1)
      }
    }
    ctx.globalCompositeOperation = 'destination-out'
    ctx.globalAlpha = k
    ctx.drawImage(this.fade, 0, 0, 1, 26, 0, 0, width, 26)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  /** El número del indicador de la jaula: cuenta los niveles al pasar. */
  private drawDial(ctx: CanvasRenderingContext2D, level: number, x: number, y: number): void {
    if (y < -DIAL_H || y > GAME_HEIGHT) return
    const left = Math.round(x - DIAL_W / 2)
    ctx.drawImage(this.dial, left, y)
    ctx.font = DIAL_FONT
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffcf5a'
    ctx.fillText(levelText(level), left + DIAL_W / 2, y + 13)
    ctx.textAlign = 'left'
  }

  /** En qué nivel están: siempre al pie y, al llegar a uno, un momento en grande. */
  private drawLabel(ctx: CanvasRenderingContext2D, v: MineVisit, width: number): void {
    const level = v.level
    if (level === 0) return
    const c = this.caption
    const lang = t('level.name', { n: '' })
    const g = -level - 1
    const zone = zoneOf(g)
    if (c.level !== level || c.lang !== lang) {
      c.level = level
      c.lang = lang
      c.zone = t(`mine.zone.${zone}`)
      c.name = t('level.name', { n: levelText(level) })
      c.text = t('mine.gallery', { n: levelText(level), zone: c.zone, m: Math.round(floorY(g) / PX_PER_METRE) })
    }
    const x = Math.round(width / 2)
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    this.write(ctx, c.text, x, GROUND_Y + 13, LABEL_FONT, ZONE_INK[zone], 3)
    const late = v.phase === 'work' ? v.here : TITLE
    if (late < TITLE) {
      ctx.globalAlpha = Math.min(1, late / 0.5, (TITLE - late) / 1.1)
      this.write(ctx, c.name, x, 48, TITLE_FONT, '#fff7e0', 5)
      this.write(ctx, c.zone, x, 63, ZONE_FONT, ZONE_INK[zone], 3)
      ctx.globalAlpha = 1
    }
    ctx.textAlign = 'left'
  }

  private write(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, font: string, color: string, edge: number): void {
    ctx.font = font
    ctx.lineWidth = edge
    ctx.strokeStyle = OUTLINE
    ctx.strokeText(text, x, y)
    ctx.fillStyle = color
    ctx.fillText(text, x, y)
  }
}

/** Cuatro esquinas de una casilla, `out` px hacia fuera. */
function corners(ctx: CanvasRenderingContext2D, x: number, y: number, out: number, color: string, a: number): void {
  const x0 = x - out
  const y0 = y - out
  const x1 = x + T + out
  const y1 = y + T + out
  ctx.globalAlpha = a
  for (let k = 0; k < 2; k++) {
    // Primero el filo oscuro, después el color.
    const o = k === 0 ? 1 : 0
    ctx.fillStyle = k === 0 ? OUTLINE : color
    ctx.fillRect(x0 + o, y0 + o, 6, 1)
    ctx.fillRect(x0 + o, y0 + o, 1, 6)
    ctx.fillRect(x1 - 6 + o, y0 + o, 6, 1)
    ctx.fillRect(x1 - 1 + o, y0 + o, 1, 6)
    ctx.fillRect(x0 + o, y1 - 1 + o, 6, 1)
    ctx.fillRect(x0 + o, y1 - 6 + o, 1, 6)
    ctx.fillRect(x1 - 6 + o, y1 - 1 + o, 6, 1)
    ctx.fillRect(x1 - 1 + o, y1 - 6 + o, 1, 6)
  }
  ctx.globalAlpha = 1
}
