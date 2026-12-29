import { t } from '../i18n'
import { FLYER_ALTITUDE, SWIM_ALTITUDE, type GameWorld } from '../game/GameWorld'
import { ATTACK, GAME_HEIGHT, GROUND_Y, GROWTH, STALK } from '../game/config'
import { besideKeys, KEYS_ROOM } from './groundRow'
import { iconCanvas } from './IconArt'
import { SPECIES, type BodySize, type SpeciesId } from '../game/speciesCatalog'
import type { Stalk, StalkCamp } from '../game/StalkSystem'
import { isHunter } from '../game/StudyActs'
import { isSea, type PlayableBiomeId } from '../game/world/biomes'
import { FieldArt } from './FieldArt'
import { bakePool, type Pool } from './HerdArt'
import type { SceneLight } from './SceneLight'
import { viewWidth } from './screen'
import { rocking } from './softLight'
import { browsed, cageBack, cageDent, cageFront, catchFish, clawed, dragonfly, EYE, eye, eyeRing, footprint, furrow, gloom, HIDE, hideBack, hideFront, minnow, mist, MIST_W, remains, roost, scrape, snapped, SPLASH, splash, TRACK, windArrow, type PrintKind } from './StalkArt'
import { dinoSheets } from './sprites/HdDinosaurs'
import { fill, oval } from './sprites/hdDraw'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'
import type { BakedSheet } from './sprites/sheet'
import { dinoTurns, pastFront, Turns, turnSeconds, turnStep } from './turning'

const LABEL_FONT = 'bold 9px "Courier New", monospace'
const MAX_H = 98
const MINNOWS = 9
/** Hasta dónde llega el rastro por delante de la cámara para que merezca la pena pintarlo (px). */
const REACH = 120

/** Punta del morro en cada celda de una fila de la hoja: columna y altura, por parejas. Se mide una vez por fila. */
const snouts = new WeakMap<HTMLCanvasElement, Map<string, Int16Array>>()
function snoutsOf(s: BakedSheet, row: string): Int16Array {
  let rows = snouts.get(s.canvas)
  if (!rows) snouts.set(s.canvas, (rows = new Map()))
  let at = rows.get(row)
  if (!at) {
    const { frameWidth: w, frameHeight: h } = s
    const n = s.frames[row] ?? 1
    const d = ctx2d(s.canvas).getImageData(0, (s.rows[row] ?? 0) * h, w * n, h).data
    at = new Int16Array(n * 2)
    for (let f = 0; f < n; f++) {
      // El dibujo mira a la izquierda: las primeras columnas con algo más que una punta suelta.
      let c = 0
      let sum = 0
      let seen = 0
      for (; c < w && seen < 5; c++) for (let y = 0; y < h; y++) if ((d[(y * w * n + f * w + c) * 4 + 3] ?? 0) > 0) {
        sum += y
        seen++
      }
      at[f * 2] = c
      at[f * 2 + 1] = seen > 0 ? Math.round(sum / seen) : h / 2
    }
    rows.set(row, at)
  }
  return at
}

/** Lo que se hornea de un puesto. Cada pieza, la primera vez que hace falta. */
interface Kit {
  readonly biome: PlayableBiomeId
  readonly span: number
  back: HTMLCanvasElement | null
  front: HTMLCanvasElement | null
  readonly props: (HTMLCanvasElement | null)[]
}
/** Dos de cada: árbol partido, roca arañada, restos, arbusto comido, posadero y tierra escarbada. */
const DRAW_PROP = [snapped, clawed, remains, browsed, roost, scrape] as const
const PROPS = DRAW_PROP.length * 2
const [SNAPPED, CLAWED, REMAINS, BROWSED, ROOST, SCRAPE] = [0, 1, 2, 3, 4, 5] as const

/** Lo que deja a su paso cada tipo de animal. */
const SIGNS = {
  hunter: [SNAPPED, CLAWED, REMAINS], browser: [SNAPPED, BROWSED, BROWSED], nibbler: [BROWSED, SCRAPE], digger: [SCRAPE, CLAWED, SCRAPE], flyer: [ROOST], swimmer: [SNAPPED],
} as const
type Habit = keyof typeof SIGNS
function habitOf(id: SpeciesId): Habit {
  if (isHunter(id)) return 'hunter'
  const { diet, size } = SPECIES[id]
  return diet === 'flyer' ? 'flyer' : diet === 'swimmer' ? 'swimmer' : diet === 'carnivore' ? 'digger' : size === 'small' ? 'nibbler' : 'browser'
}
/** Lo que está comiendo cuando se le encuentra (−1: nada en el suelo; quien vuela pesca en una charca). */
const MEAL: Readonly<Record<Habit, number>> = { hunter: REMAINS, browser: BROWSED, nibbler: BROWSED, digger: SCRAPE, flyer: -1, swimmer: -1 }
const PRINT_OF: Readonly<Record<Habit, PrintKind>> = { hunter: 'claw', digger: 'claw', nibbler: 'claw', browser: 'pad', flyer: 'wing', swimmer: 'claw' }
/** Radio de la charca en la que pesca, según su tamaño (px). */
const POOL_R: Readonly<Record<BodySize, number>> = { small: 26, medium: 36, large: 44, huge: 44 }

/** Alto y ancho con los que se dibuja un animal en la escena. */
function scaleOf(s: BakedSheet): number {
  return Math.min(1, MAX_H / s.frameHeight)
}

/** Dónde retoza cada cría respecto al adulto (px, hacia la cabeza). */
export function youngAt(id: SpeciesId, i: number): number {
  const s = dinoSheets(id).normal
  return -(s.frameWidth * scaleOf(s)) * 0.36 - 20 - i * 27
}

export function youngHeight(id: SpeciesId): number {
  const s = dinoSheets(id).normal
  return Math.round(s.frameHeight * GROWTH.hatchlingScale * scaleOf(s))
}

/** Altura (px de la franja) del centro del cuerpo de la primera cría. */
export function youngCenter(id: SpeciesId, time: number): number {
  const diet = SPECIES[id].diet
  if (diet === 'swimmer') return GROUND_Y - SWIM_ALTITUDE + 16 + Math.sin(time * 2.6) * 3
  if (diet === 'flyer') return GROUND_Y - FLYER_ALTITUDE + 14 + Math.sin(time * 3.1) * 4
  return GROUND_Y + 3 - youngHeight(id) / 2
}

/** Una cría de la especie, a su tamaño: corretea, o nada a la altura del vientre del adulto. */
export function drawYoung(ctx: CanvasRenderingContext2D, light: SceneLight, id: SpeciesId, x: number, i: number, anim: 'idle' | 'walk' | 'eat' | 'roar', time: number, east: boolean): void {
  const s = dinoSheets(id).normal
  const k = GROWTH.hatchlingScale * scaleOf(s)
  const h = Math.round(s.frameHeight * k)
  const hop = anim === 'walk' ? Math.round(Math.abs(Math.sin(time * 9 + i * 1.7)) * 3) : 0
  const diet = SPECIES[id].diet
  const bottom = diet === 'swimmer' ? Math.round(GROUND_Y - SWIM_ALTITUDE + 16 + i * 9 + Math.sin(time * 2.6 + i * 2) * 3 + h / 2)
    : diet === 'flyer' ? Math.round(GROUND_Y - FLYER_ALTITUDE + 14 - i * 17 + Math.sin(time * 3.1 + i * 2.2) * 4 + h / 2) : GROUND_Y + 3 + i - hop
  FieldArt.drawScaled(ctx, light.of(s.canvas), (Math.floor(time * (anim === 'walk' ? 11 : 5) + i * 2) % (s.frames[anim] ?? 1)) * s.frameWidth, (s.rows[anim] ?? 0) * s.frameHeight, s.frameWidth, s.frameHeight, x, bottom, k, east)
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)
const ease = (v: number): number => {
  const k = clamp01(v)
  return k * k * (3 - 2 * k)
}

/**
 * «El Acecho»: el rastro del depredador, el puesto camuflado (o la jaula, bajo el agua), lo que se presencia desde él y los
 * avisos de lo que hace el animal. Se dibuja en las coordenadas del equipo, como el resto de la expedición.
 */
export class StalkRenderer {
  private readonly kits: Kit[] = []
  private readonly prints = new Map<string, HTMLCanvasElement>()
  private readonly eyes = [eye(0), eye(1), eye(2)] as const
  private readonly ring = eyeRing()
  private readonly winds = [windArrow(false), windArrow(true)] as const
  private readonly fish = [minnow(0), minnow(1)] as const
  private readonly dark = gloom(false)
  private readonly red = gloom(true)
  private readonly mists: (HTMLCanvasElement | null)[] = [null, null]
  /** Sombra que ronda a lo lejos: la especie y su tira de nado, en silueta. */
  private shade: { id: SpeciesId; img: HTMLCanvasElement; n: number } | null = null
  /** Penumbra y bruma de la escena (0–1), que crecen y se van poco a poco. */
  private veil = 0
  /** La presa que entra en escena: dónde está, a qué velocidad y qué hace. */
  private preyId: SpeciesId | null = null
  private preyX = 0
  private preyV = 0
  private preySeed = -1
  private preyEast = false
  private lastD = 0
  private width = 0
  private readonly label: [string, string] = ['', '']
  private readonly labelW: [number, number] = [0, 0]
  /** Los giros del animal y del otro, si son dos. */
  private readonly turns = new Turns()
  private readonly keys: readonly [object, object] = [{}, {}]
  /** Dónde tiene el morro cada uno, según se acaba de dibujar. */
  private readonly snout: readonly [{ x: number; y: number }, { x: number; y: number }] = [{ x: 0, y: 0 }, { x: 0, y: 0 }]
  /** Charca de pesca, y lo que se saca de ella. */
  private pool: { key: string; art: Pool } | null = null
  private readonly bugs = [dragonfly(0), dragonfly(1)] as const
  private readonly fishing = catchFish()
  private drops: HTMLCanvasElement | null = null

  constructor(private readonly light: SceneLight) {}

  /** El rojo del peligro (0–1): sube de golpe y se apaga despacio cuando dejan de perseguirlos. */
  private heat = 0

  /** Mueve lo que solo se ve (la presa, la penumbra) y va horneando el puesto por el camino. `right`: borde derecho de lo que se mira. */
  step(w: GameWorld, dt: number, right: number): void {
    const exp = w.expedition
    const k = exp.stalk
    // De cerca no hay penumbra, ni puesto, ni peligro.
    const goal = !k.on || k.open || exp.raid ? 0 : k.phase === 'trail' ? 0.4 : k.phase === 'creep' ? 0.8 : k.phase === 'watch' ? 1 : k.phase === 'study' ? (exp.event.subdue >= 0 ? 0.25 : 0.7) : k.phase === 'bluff' ? 0.8 : k.facing ? (k.phase === 'calm' ? 0.12 : 0.55) : k.chased || k.phase === 'bolt' ? 0.45 : 0
    this.veil += Math.max(-dt * 0.5, Math.min(dt * 0.4, goal - this.veil))
    // Solo es peligro de verdad con quien puede venir hacia ellos.
    const heat = k.open ? 0 : k.facing ? (k.phase === 'calm' ? 0 : k.fight.phase === 'rush' || k.fight.phase === 'slip' ? 0.95 : 0.6) : k.chased || k.phase === 'bluff' ? (k.lost ? 0 : k.chased ? 0.75 : 0.55) : k.phase === 'watch' && k.nerve !== 'bolt' ? (k.alarm * 0.7 + (k.mood === 'look' ? 0.18 : 0)) * STALK.danger[k.nerve] : 0
    this.heat += (heat - this.heat) * Math.min(1, dt * (heat > this.heat ? 9 : 1.6))
    if (k.phase === 'way' && !k.open) this.warm(exp.biome, this.span(w), k.species)
    const moved = exp.distance - this.lastD
    this.lastD = exp.distance
    if (this.preyId !== null) this.preyX -= Math.abs(moved) < 400 ? moved : 0
    this.stepPrey(w, k, dt, right)
  }

  private stepPrey(w: GameWorld, k: Stalk, dt: number, right: number): void {
    const e = w.expedition.event
    if (this.preyId === null) {
      if (!k.on || k.act !== 'hunt' || k.prey === null || this.preySeed === k.seed || !(k.phase === 'study' || (k.phase === 'watch' && k.study > 0.68))) return
      this.preyId = k.prey
      this.preySeed = k.seed
      this.preyX = right + this.half(k.prey) + 8
      this.preyV = 0
    }
    const hunted = k.on && this.preySeed === k.seed && !k.chased && k.phase !== 'rest' && e.subdue < 0
    const own = this.half(this.preyId)
    const near = e.homeX + this.half(k.species) + 70 + own
    const bolt = !hunted || (k.phase === 'study' && k.t / STALK.scene > 0.27)
    if (bolt) {
      this.preyEast = true
      this.preyV = Math.min(270, this.preyV + 420 * dt)
      this.preyX += this.preyV * dt
      if (hunted) this.preyX = Math.max(this.preyX, e.x + (this.half(k.species) + own) * 0.86)
      if (this.preyX > Math.max(right, w.width) + own + 60) this.preyId = null
      return
    }
    // Entra pastando, sin haberse enterado de nada.
    this.preyEast = false
    const d = this.preyX - near
    this.preyV = d > 1 ? Math.max(24, Math.min(90, d * 0.6)) : 0
    this.preyX = Math.max(near, this.preyX - this.preyV * dt)
  }

  private half(id: SpeciesId): number {
    const s = dinoSheets(id).normal
    return (s.frameWidth * scaleOf(s)) / 2
  }

  // ---------------------------------------------------------------- horneado

  /** Del último al primero del equipo, agachados. */
  private span(w: GameWorld): number {
    return Math.round(w.teamSpacing * 4)
  }

  private kit(biome: PlayableBiomeId, span: number): Kit {
    let k = this.kits.find((q) => q.biome === biome && q.span === span)
    if (!k) {
      k = { biome, span, back: null, front: null, props: Array.from({ length: PROPS }, () => null) }
      if (this.kits.length >= 2) this.kits.shift()
      this.kits.push(k)
    }
    return k
  }

  /** Una pieza por fotograma, mientras el equipo va de camino. */
  private warm(biome: PlayableBiomeId, span: number, id: SpeciesId): void {
    const k = this.kit(biome, span)
    if (!k.back) this.backOf(k)
    else if (!k.front) this.frontOf(k)
    else {
      // Solo las que deja este animal.
      const habit = habitOf(id)
      for (const p of SIGNS[habit]) for (let v = 0; v < 2; v++) if (!k.props[p * 2 + v]) {
        this.prop(k, p * 2 + v)
        return
      }
      if (isSea(biome)) this.shadeOf(id)
      else if (habit === 'flyer') this.poolOf(biome, id)
    }
  }

  private poolOf(biome: PlayableBiomeId, id: SpeciesId): Pool {
    const key = `${biome}:${SPECIES[id].size}`
    if (this.pool?.key !== key) this.pool = { key, art: bakePool(biome, POOL_R[SPECIES[id].size]) }
    return this.pool.art
  }

  private backOf(k: Kit): HTMLCanvasElement {
    return (k.back ??= isSea(k.biome) ? cageBack(k.span) : hideBack(k.biome, k.span, 5))
  }

  private frontOf(k: Kit): HTMLCanvasElement {
    return (k.front ??= isSea(k.biome) ? cageFront(k.span) : hideFront(k.biome, k.span, 5))
  }

  private prop(k: Kit, i: number): HTMLCanvasElement {
    return (k.props[i] ??= (DRAW_PROP[i >> 1] ?? snapped)(k.biome, i < 2 ? 3 + i * 4 : i))
  }

  private print(size: BodySize, sea: boolean, kind: PrintKind): HTMLCanvasElement {
    const key = sea ? `f${size}` : `${kind}${size}`
    let c = this.prints.get(key)
    if (!c) this.prints.set(key, (c = sea ? furrow(size) : footprint(size, kind)))
    return c
  }

  private shadeOf(id: SpeciesId): { readonly id: SpeciesId; readonly img: HTMLCanvasElement; readonly n: number } {
    if (this.shade?.id === id) return this.shade
    const s = dinoSheets(id).normal
    const k = scaleOf(s)
    const n = s.frames['walk'] ?? 1
    const fw = Math.round(s.frameWidth * k)
    const fh = Math.round(s.frameHeight * k)
    const img = createCanvas(fw * n, fh)
    const g = ctx2d(img)
    g.drawImage(s.canvas, 0, (s.rows['walk'] ?? 0) * s.frameHeight, s.frameWidth * n, s.frameHeight, 0, 0, fw * n, fh)
    g.globalCompositeOperation = 'source-in'
    g.fillStyle = '#0b2438'
    g.fillRect(0, 0, img.width, img.height)
    return (this.shade = { id, img, n })
  }

  // ---------------------------------------------------------------- el rastro y el puesto

  /** Por detrás del equipo: huellas, destrozos y el fondo del puesto. */
  drawBack(ctx: CanvasRenderingContext2D, w: GameWorld, right: number): void {
    const exp = w.expedition
    if (exp.raid) return
    const sea = isSea(exp.biome)
    const k = exp.stalk
    if (sea && k.phase === 'trail' && !k.open && !w.lowPower) this.prowl(ctx, w, k, right)
    for (const c of exp.camps) {
      if (!c.on || c.fade <= 0 || c.x - c.trail - REACH > right || c.x + c.gap + REACH < right - w.width) continue
      ctx.globalAlpha = c.fade
      // La que bajan de golpe no deja rastro: nadie ha ido hasta ella.
      const winch = c.haul !== 0 || k.sudden
      if (!winch) this.trail(ctx, w, c, sea, right)
      const kit = this.kit(exp.biome, this.span(w))
      const img = this.backOf(kit)
      const up = this.hoisted(c)
      ctx.drawImage(this.light.of(img), Math.round(c.x) - kit.span - HIDE.behind + this.sway(w), (sea ? 0 : GROUND_Y + 1 - HIDE.base) - up)
      if (sea && up > 0) this.wire(ctx, w, Math.round(c.x) - kit.span - HIDE.behind, kit.span + HIDE.behind + HIDE.ahead, up)
      ctx.globalAlpha = 1
    }
  }

  /** Px que le faltan a la jaula para tocar el fondo: baja con el cabrestante, frenando al final. */
  private hoisted(c: StalkCamp): number {
    const left = 1 - c.drop
    return c.drop >= 1 ? 0 : Math.round(left * left * (3 - 2 * left) * (GROUND_Y + 24))
  }

  /** Los cables de los que cuelga, tensos, hasta la superficie; y las burbujas que levanta al bajar. */
  private wire(ctx: CanvasRenderingContext2D, w: GameWorld, x: number, width: number, up: number): void {
    ctx.fillStyle = '#c9d6e2'
    for (const at of [0.3, 0.7]) ctx.fillRect(Math.round(x + width * at), 0, 1, Math.max(0, GROUND_Y - 74 - up))
    ctx.fillStyle = '#d6f4ff'
    for (let i = 0; i < 9; i++) {
      const t = (w.time * 0.8 + i * 0.29) % 1
      ctx.fillRect(Math.round(x + 8 + ((i * 41) % (width - 16)) + Math.sin(w.time * 4 + i) * 2), Math.round(GROUND_Y - up - 4 - t * 60), 1 + (i % 3 === 0 ? 1 : 0), 1 + (i % 3 === 0 ? 1 : 0))
    }
  }

  /** Px que se balancea la jaula tras una embestida: hacia atrás, y va y viene hasta pararse. */
  sway(w: GameWorld): number {
    const k = w.expedition.stalk
    const s = k.sinceBlow
    if (k.phase !== 'stand' || s < 0 || !isSea(w.expedition.biome)) return 0
    return Math.round(-ATTACK.cage.sway * Math.cos(s * 9) * Math.exp((-s * 3.4) / ATTACK.cage.settle))
  }

  private trail(ctx: CanvasRenderingContext2D, w: GameWorld, c: StalkCamp, sea: boolean, right: number): void {
    const kit = this.kit(w.expedition.biome, this.span(w))
    const size = SPECIES[c.species].size
    const habit = habitOf(c.species)
    const mark = this.print(size, sea, PRINT_OF[habit])
    const step = TRACK[size].step
    const from = c.x - c.trail - 34
    const to = c.x + c.gap - this.half(c.species) * 0.7
    for (let i = 0, x = from; x < to; i++, x += step) {
      if (x > right + 40 || x < right - w.width - 40) continue
      ctx.drawImage(mark, Math.round(x + (((c.seed >>> (i % 16)) & 3) - 1.5) * 2), GROUND_Y + (i % 2 ? 6 : 1))
    }
    // Lo que fue dejando a su paso, entre donde se bajó el equipo y el puesto.
    const room = c.trail - kit.span - HIDE.behind - 24
    const n = Math.max(1, Math.floor(room / 112))
    for (let i = 0; i < n; i++) {
      const signs = SIGNS[habit]
      const img = this.prop(kit, (signs[((c.seed >>> 4) + i) % signs.length] ?? SNAPPED) * 2 + ((c.seed >>> (8 + i)) & 1))
      const x = Math.round(c.x - c.trail + 6 + ((i + 0.2 + ((c.seed >>> (i * 3)) & 7) * 0.06) * room) / n)
      ctx.drawImage(this.light.of(img), x, GROUND_Y + 3 - img.height)
    }
    // Y lo que está comiendo ahora.
    if (sea) return
    if (habit === 'flyer') {
      // Quien vuela pesca al acecho sobre una charca.
      const p = this.poolOf(w.expedition.biome, c.species)
      ctx.drawImage(this.light.of(p.img), Math.round(c.x + c.gap - this.half(c.species) * 0.6) - p.cx, GROUND_Y - p.cy + 1)
      return
    }
    const meal = this.prop(kit, MEAL[habit] * 2 + (c.seed & 1))
    ctx.drawImage(this.light.of(meal), Math.round(c.x + c.gap - this.half(c.species) * 0.86) - 36, GROUND_Y + 4 - meal.height)
  }

  /** Bajo el agua, antes de ver al animal se ve su sombra: pasa despacio, al fondo. */
  private prowl(ctx: CanvasRenderingContext2D, w: GameWorld, k: Stalk, right: number): void {
    const u = k.t / 9
    if (u >= 1) return
    const s = this.shadeOf(k.species)
    const fw = s.img.width / s.n
    const x = right + fw * 0.4 - u * (w.width * 0.9 + fw)
    ctx.globalAlpha = 0.42 * Math.sin(u * Math.PI)
    ctx.drawImage(s.img, (Math.floor(w.time * 4) % s.n) * fw, 0, fw, s.img.height, Math.round(x - fw / 2), Math.round(64 - s.img.height / 2 + Math.sin(w.time * 0.9) * 5), fw, s.img.height)
    ctx.globalAlpha = 1
  }

  /** Por delante del equipo: las matas del puesto o los barrotes de la jaula. */
  drawFront(ctx: CanvasRenderingContext2D, w: GameWorld, right: number): void {
    const exp = w.expedition
    if (exp.raid) return
    const sea = isSea(exp.biome)
    for (const c of exp.camps) {
      if (!c.on || c.fade <= 0) continue
      const kit = this.kit(exp.biome, this.span(w))
      const x = Math.round(c.x) - kit.span - HIDE.behind
      if (x > right || c.x + HIDE.ahead < right - w.width) continue
      const img = this.frontOf(kit)
      ctx.globalAlpha = c.fade
      const sway = this.sway(w)
      const up = this.hoisted(c)
      ctx.drawImage(this.light.of(img), (sea ? x : x - HIDE.bleed) + sway, (sea ? 0 : GROUND_Y + 1 - HIDE.base) - up)
      // Los barrotes de proa, doblados por el golpe.
      if (sea && exp.stalk.on && exp.stalk.battered) ctx.drawImage(this.light.of((this.dent ??= cageDent())), x + kit.span + HIDE.behind + HIDE.ahead - 20 + sway, GROUND_Y - 62)
      ctx.globalAlpha = 1
    }
  }

  // ---------------------------------------------------------------- el animal

  private dent: HTMLCanvasElement | null = null
  /** Px del morro respecto del animal en el último fotograma normal, mirando al equipo. */
  private nose = -40

  /** Px que hay entre el morro y lo que va a alcanzar. */
  reach(w: GameWorld): number {
    const e = w.expedition.event
    const bow = isSea(w.expedition.biome) && w.expedition.stalk.phase === 'stand' ? w.expedition.teamFrontX + HIDE.ahead - 6 : w.quarryX + ATTACK.blow.into
    return Math.max(4, Math.min(110, e.x + this.nose - bow))
  }

  /** Dónde se ve el golpe. */
  blowX(w: GameWorld): number {
    return isSea(w.expedition.biome) && w.expedition.stalk.phase === 'stand' ? w.expedition.teamFrontX + HIDE.ahead - 8 : w.quarryX + 4
  }

  /** El animal al que se observa. Se gira de verdad al cambiar de sentido. Devuelve la altura del centro de su cuerpo. */
  drawLead(ctx: CanvasRenderingContext2D, w: GameWorld): number {
    const e = w.expedition.event
    const k = w.expedition.stalk
    const s = dinoSheets(e.species).normal
    const anim = e.subdue >= 0 ? 'walk' : e.active ? e.pose : 'eat'
    const fast = k.fast || k.phase === 'flee'
    const h = Math.round(s.frameHeight * scaleOf(s))
    const bottom = this.floorOf(e.species, h, w.time, fast ? 0.4 : 1) + Math.round(e.active ? k.dy : 0)
    this.beast(ctx, w, 0, s, anim, Math.floor(w.time * (fast ? 13 : anim === 'roar' || anim === 'breach' ? 5 : anim === 'eat' ? 3 : 6)), Math.round(e.x), bottom, e.face < 0)
    if (e.face > 0) this.nose = this.snout[0].x - Math.round(e.x)
    return bottom - h / 2
  }

  /** Dónde apoya: en el suelo o, si nada o vuela, a su altura, meciéndose. */
  floorOf(id: SpeciesId, h: number, time: number, sway: number): number {
    const diet = SPECIES[id].diet
    if (diet === 'flyer') return Math.round(GROUND_Y - FLYER_ALTITUDE + rocking(Math.sin(time * 2.2) * 3 * sway) + h / 2)
    if (diet === 'swimmer') return Math.round(GROUND_Y - SWIM_ALTITUDE + rocking(Math.sin(time * 1.6) * 3 * sway) + h / 2)
    return GROUND_Y + 2
  }

  /** De lado o, si acaba de cambiar de sentido, dándose la vuelta. `east`: mira hacia la derecha. */
  private beast(ctx: CanvasRenderingContext2D, w: GameWorld, who: 0 | 1, s: BakedSheet, anim: string, tick: number, x: number, bottom: number, east: boolean): void {
    const k = scaleOf(s)
    const p = this.turns.progress(this.keys[who], east ? 1 : -1, w.time, turnSeconds(s.frameWidth * k) * (w.expedition.stalk.fast ? 0.6 : 1))
    dinoTurns.warm(s, w.time)
    const step = turnStep(p)
    if (p < 1 && step > 0 && step < 10) {
      const img = dinoTurns.frame(s, step)
      FieldArt.drawScaled(ctx, this.light.of(img), 0, 0, img.width, img.height, x, bottom - (step & 1), k, pastFront(step) === east)
      return
    }
    const row = s.rows[anim] === undefined ? 'idle' : anim
    const cell = tick % (s.frames[row] ?? 1)
    const flip = step === 0 && p < 1 ? !east : east
    const at = snoutsOf(s, row)
    this.snout[who].x = x + ((at[cell * 2] ?? 0) - s.frameWidth / 2) * k * (flip ? -1 : 1)
    this.snout[who].y = bottom - (s.frameHeight - (at[cell * 2 + 1] ?? 0)) * k
    FieldArt.drawScaled(ctx, this.light.of(s.canvas), cell * s.frameWidth, (s.rows[row] ?? 0) * s.frameHeight, s.frameWidth, s.frameHeight, x, bottom, k, flip)
  }

  /** El otro: con quien mide sus fuerzas o con quien juega. */
  private drawMate(ctx: CanvasRenderingContext2D, w: GameWorld, k: Stalk): void {
    const n = k.mate
    const s = dinoSheets(k.species).normal
    const h = Math.round(s.frameHeight * scaleOf(s))
    if (n.fast && n.pose === 'walk') this.dust(ctx, n.x + this.half(k.species) * 0.4 * n.face, w.time + 0.3, -n.face)
    this.beast(ctx, w, 1, s, n.pose, Math.floor(w.time * (n.fast ? 13 : n.pose === 'roar' ? 5 : n.pose === 'eat' ? 3 : 6)) + 1, Math.round(n.x), this.floorOf(k.species, h, w.time + 1, 1) - 1 + Math.round(n.dy), n.face < 0)
  }

  // ---------------------------------------------------------------- lo que se presencia

  /** Lo que rodea al animal, por detrás de él: la presa, las crías, el banco de peces, el otro. */
  drawCast(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const exp = w.expedition
    const k = exp.stalk
    const e = exp.event
    if (this.preyId !== null) this.drawPrey(ctx, w, this.preyId, e.x)
    if (!k.on || exp.raid) return
    if (isSea(exp.biome) && k.phase !== 'rest' && !k.lost) this.shoal(ctx, w, k)
    if (k.mate.on) this.drawMate(ctx, w, k)
    // A la carrera levanta polvo; al empujar, también.
    if (k.fast && e.pose === 'walk' && !isSea(exp.biome) && SPECIES[k.species].diet !== 'flyer' && k.act !== 'pounce') this.dust(ctx, e.x + this.half(k.species) * 0.4 * e.face, w.time, -e.face)
    if (k.act === 'young' && (k.phase === 'study' || e.subdue >= 0)) {
      const u = k.phase === 'study' && e.subdue < 0 ? k.t / STALK.scene : 1
      for (let i = 0; i < 2; i++) {
        const out = ease((u - 0.1 - i * 0.1) / 0.32)
        if (out <= 0) continue
        const still = out >= 1 && e.subdue < 0
        // Salen de entre sus patas y se ponen a jugar delante.
        const play = still ? Math.sin(w.time * 1.9 + i * 2.6) * 7 : 0
        drawYoung(ctx, this.light, k.species, Math.round(e.x + 8 + (youngAt(k.species, i) - 8) * out + play), i, still && Math.floor(w.time * 0.7 + i) % 2 === 0 ? 'eat' : 'walk', w.time, e.subdue >= 0 || (still && Math.cos(w.time * 1.9 + i * 2.6) > 0))
      }
    }
  }

  private drawPrey(ctx: CanvasRenderingContext2D, w: GameWorld, id: SpeciesId, hunter: number): void {
    const s = dinoSheets(id).normal
    const k = scaleOf(s)
    const h = Math.round(s.frameHeight * k)
    const bolt = this.preyEast
    const anim = this.preyV > 2 ? 'walk' : w.time % 6 < 2 ? 'idle' : 'eat'
    const swims = SPECIES[id].diet === 'swimmer'
    const bottom = swims ? Math.round(GROUND_Y - SWIM_ALTITUDE + 6 + Math.sin(w.time * 2.1) * 4 + h / 2) : SPECIES[id].diet === 'flyer' ? Math.round(GROUND_Y - FLYER_ALTITUDE + h / 2) : GROUND_Y + 1
    const x = Math.round(this.preyX)
    if (bolt && !swims) this.dust(ctx, x - this.half(id) * 0.6, w.time, 1)
    if (bolt && !swims && hunter < x) this.dust(ctx, hunter + 20, w.time + 0.4, 1)
    FieldArt.drawScaled(ctx, this.light.of(s.canvas), (Math.floor(w.time * (bolt ? 15 : anim === 'eat' ? 3 : 6)) % (s.frames[anim] ?? 1)) * s.frameWidth, (s.rows[anim] ?? 0) * s.frameHeight, s.frameWidth, s.frameHeight, x, bottom, k, bolt)
  }

  /** Polvo que levantan las patas al correr. `dir` 1 = corre a la derecha. */
  dust(ctx: CanvasRenderingContext2D, x: number, time: number, dir: number): void {
    for (let i = 0; i < 5; i++) {
      const p = (time * 1.7 + i * 0.2) % 1
      ctx.globalAlpha = 0.6 * (1 - p)
      oval(ctx, Math.round(x - dir * (p * 34 + (i % 2) * 7)), Math.round(GROUND_Y + 1 - p * 11 - (i % 3)), Math.round(5 + p * 11), Math.round(3 + p * 6), i % 2 ? '#d9c7a4' : '#c2ab86')
    }
    ctx.globalAlpha = 1
  }

  /** Banco de peces que ronda al animal; al asustarse, se abre en todas direcciones. */
  private shoal(ctx: CanvasRenderingContext2D, w: GameWorld, k: Stalk): void {
    const e = w.expedition.event
    const u = k.phase === 'study' ? k.t / STALK.scene : 0
    // Al atravesarlo se abre y se vuelve a cerrar a su paso.
    const through = k.act === 'shoal' && u > 0 && e.subdue < 0 ? Math.max(0, 1 - Math.abs(e.x - e.homeX + this.half(k.species) * 0.9) / 62) * 0.42 : 0
    const away = k.chased || k.phase === 'bolt' ? 0.2 + k.t : e.subdue >= 0 ? (STALK.outro - e.subdue) * 0.5 : k.act === 'hunt' && u > 0 ? Math.max(0, k.t - STALK.scene * 0.3) : through
    if (away > 1.4) return
    const cx = e.homeX - this.half(k.species) * 0.9
    const cy = GROUND_Y - SWIM_ALTITUDE - 6
    ctx.globalAlpha = Math.min(1, (1.4 - away) * 1.4)
    for (let i = 0; i < MINNOWS; i++) {
      const a = w.time * 0.9 + (i * Math.PI * 2) / MINNOWS
      const r = 26 + (i % 3) * 8 + away * 130
      const x = cx + Math.cos(a) * r
      const y = cy + Math.sin(a * 1.0) * r * 0.42 + Math.sin(w.time * 2 + i) * 2
      const img = this.fish[(Math.floor(w.time * 7) + i) % 2 === 0 ? 0 : 1]
      this.flip(ctx, img, x, y, Math.sin(a) < 0)
    }
    ctx.globalAlpha = 1
  }

  /** Una pieza centrada, del derecho o del revés. */
  private flip(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number, east: boolean): void {
    const px = Math.round(x - img.width / 2)
    const py = Math.round(y - img.height / 2)
    if (!east) {
      ctx.drawImage(img, px, py)
      return
    }
    ctx.save()
    ctx.translate(px + img.width, py)
    ctx.scale(-1, 1)
    ctx.drawImage(img, 0, 0)
    ctx.restore()
  }

  /** Lo que pasa por delante de él mientras se le presencia: las libélulas, la salpicadura y el pez en el pico. */
  private drawProps(ctx: CanvasRenderingContext2D, w: GameWorld, k: Stalk): void {
    const e = w.expedition.event
    const u = k.t / STALK.scene
    const mx = this.snout[0].x
    const my = this.snout[0].y
    if (k.act === 'pounce' && u < 1.2) {
      for (let i = 0; i < 3; i++) {
        // La primera acaba en su boca; las otras se van.
        if (i === 0 && u > 0.585) continue
        const a = w.time * (2.3 + i * 0.4) + i * 2.1
        const gone = Math.max(0, u - 0.62) * 260
        let x = e.homeX - this.half(k.species) * 0.7 + Math.cos(a) * (17 + i * 9) + (i - 1) * 24 + gone * (i === 1 ? 1 : -0.8)
        let y = GROUND_Y - (SPECIES[k.species].diet === 'flyer' ? 58 : 47) - i * 7 + Math.sin(a * 1.7) * 6 - gone * 0.5
        if (i === 0) {
          const near = ease((u - 0.5) / 0.08)
          x += (mx - x) * near
          y += (my - y) * near
        }
        this.flip(ctx, this.bugs[Math.floor(w.time * 16 + i) % 2 === 0 ? 0 : 1], x, y, Math.sin(a) < 0)
      }
      return
    }
    if (k.act !== 'dive') return
    if (u > 0.47 && e.subdue < 0 && u < 0.92) {
      this.flip(ctx, this.fishing, mx + 2 * e.face, my + 2 + Math.sin(w.time * 17) * 1.2, e.face < 0)
    }
    const f = Math.floor((u - 0.44) * STALK.scene * 9)
    if (f < 0 || f >= SPLASH.n) return
    const img = (this.drops ??= splash())
    ctx.drawImage(img, f * SPLASH.w, 0, SPLASH.w, SPLASH.h, Math.round(mx - SPLASH.w / 2), GROUND_Y + 3 - SPLASH.h, SPLASH.w, SPLASH.h)
  }

  /** Por delante del animal: lo que atrapa, las ondas de su voz y el polvo de la carga. */
  drawOver(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const exp = w.expedition
    const k = exp.stalk
    if (!k.on || k.lost) return
    const e = exp.event
    if (k.phase === 'study' && e.subdue < 0) this.drawProps(ctx, w, k)
    const loud = e.pose === 'roar' || e.pose === 'breach'
    if (k.phase === 'stand') this.drawCharge(ctx, w, k)
    if (loud && e.subdue < 0 && ((k.phase === 'study' && k.act !== 'pounce') || k.phase === 'charge' || k.phase === 'bluff' || k.phase === 'face' || k.phase === 'stand')) this.voice(ctx, w, 0, e.face, k.nerve === 'bolt' ? 0.62 : 1)
    if (k.mate.on && k.mate.pose === 'roar') this.voice(ctx, w, 1, k.mate.face, 0.8)
    if (k.phase === 'flee' && !isSea(exp.biome)) this.dust(ctx, e.x + this.half(k.species) * 0.2, w.time, -1)
  }

  /** La carga: el destello que lo frena y la tierra que levanta al clavar las patas. */
  private drawCharge(ctx: CanvasRenderingContext2D, w: GameWorld, k: Stalk): void {
    const f = k.fight
    if (f.phase !== 'halt') return
    const e = w.expedition.event
    if (!isSea(w.expedition.biome) && f.t < 0.6 && SPECIES[k.species].diet !== 'flyer') this.dust(ctx, e.x - this.half(k.species) * 0.3, w.time, 1)
    // La bengala cae entre los dos y se apaga poco a poco.
    const u = f.t / ATTACK.round.halt
    const x = Math.round(e.x - this.half(k.species) - 12)
    const y = GROUND_Y - Math.round(6 + 26 * Math.max(0, 1 - f.t * 2.4))
    const flick = 0.75 + 0.25 * Math.sin(w.time * 41)
    ctx.globalAlpha = 0.5 * (1 - u) * flick
    oval(ctx, x, y, Math.round(20 - 8 * u), Math.round(16 - 7 * u), '#fb923c')
    ctx.globalAlpha = (1 - u) * flick
    oval(ctx, x, y, Math.round(9 - 4 * u), Math.round(8 - 4 * u), '#fde68a')
    oval(ctx, x, y, 3, 3, '#ffffff')
    ctx.globalAlpha = 1
  }

  /** Lo que se lleva frenado y lo que aguanta el equipo; y, cuando sirve de algo, qué hace un clic en él. */
  private standHud(ctx: CanvasRenderingContext2D, w: GameWorld, k: Stalk): void {
    const f = k.fight
    const exp = w.expedition
    const e = exp.event
    this.gauge(ctx, Math.round(exp.teamFrontX - w.teamSpacing * 2), 1 - f.slips / f.lives, t('stalk.bar.hold'), f.slips > 0 ? '#fb923c' : '#38bdf8', f.lives, 1)
    const vw = viewWidth(ctx)
    const cx = Math.round(Math.max(38, Math.min(vw - 38, e.x)))
    const prime = f.prime
    // Con el mando puesto no hay que hacer clic: el rótulo dice lo mismo que la barra de teclas.
    const led = w.command.on
    const text = prime ? (led ? 'ui.command.use.flare' : 'stalk.bar.flare') : f.open ? (led ? 'ui.command.use.dart' : 'stalk.bar.dart') : 'stalk.bar.charges'
    this.gauge(ctx, cx, f.stopped / f.need, t(text), '#4ade80', f.need)
    if (!f.open) return
    const x = Math.round(Math.max(12, Math.min(vw - 12, e.x - this.half(k.species) * 0.5))) - 8
    const y = Math.max(28, this.topOf(k.species) - 22)
    ctx.globalAlpha = prime ? 0.6 + 0.4 * Math.sin(w.time * 20) : 0.9
    if (prime) ctx.drawImage(this.ring, x + 8 - (this.ring.width >> 1), y + 8 - (this.ring.height >> 1))
    ctx.globalAlpha = 1
    ctx.drawImage(iconCanvas(prime ? 'flare' : 'syringe'), x, y - (Math.floor(w.time * 4) % 2))
  }

  /** Ondas de un rugido o de una llamada: salen de la boca, hacia donde mira. */
  private voice(ctx: CanvasRenderingContext2D, w: GameWorld, who: 0 | 1, face: 1 | -1, size: number): void {
    const x = Math.round(this.snout[who].x + 8 * face)
    const y = Math.round(this.snout[who].y)
    const mid = face > 0 ? Math.PI : 0
    ctx.strokeStyle = '#fff7d6'
    for (let i = 0; i < 4; i++) {
      const p = (w.time * 1.5 + i * 0.25) % 1
      ctx.globalAlpha = 0.5 * (1 - p)
      ctx.lineWidth = 2 - p
      ctx.beginPath()
      ctx.arc(x, y, (10 + p * 74) * size, mid - Math.PI * 0.2, mid + Math.PI * 0.2)
      ctx.stroke()
    }
    ctx.lineWidth = 1
    ctx.globalAlpha = 1
  }

  // ---------------------------------------------------------------- el ambiente

  /** Bruma a ras de suelo y penumbra a los lados, solo sobre lo que ya está pintado. En las coordenadas de la pantalla. */
  drawAir(ctx: CanvasRenderingContext2D, w: GameWorld, width: number, at: number): void {
    const v = this.veil
    if (v <= 0.01) return
    const k = w.expedition.stalk
    const wet = isSea(w.expedition.biome)
    ctx.globalCompositeOperation = 'source-atop'
    ctx.globalAlpha = 0.17 * v
    fill(ctx, 0, 0, width, GAME_HEIGHT, wet ? '#041824' : '#0a0d22')
    if (!w.lowPower) {
      const m = (this.mists[wet ? 1 : 0] ??= mist(wet))
      ctx.globalAlpha = v * 0.75
      const off = Math.floor((((at + w.time * 9) % MIST_W) + MIST_W) % MIST_W)
      for (let x = -off; x < width; x += MIST_W) ctx.drawImage(m, x, GROUND_Y + 6 - m.height)
    }
    const side = Math.round(width * 0.26)
    ctx.globalAlpha = v
    this.sides(ctx, this.dark, width, side)
    if (this.heat > 0.02) {
      ctx.globalAlpha = this.heat * (0.62 + 0.38 * Math.sin(w.time * (k.chased ? 11 : 6)))
      this.sides(ctx, this.red, width, Math.round(side * 0.6))
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  private sides(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, width: number, side: number): void {
    ctx.drawImage(img, 0, 0, side, GAME_HEIGHT)
    ctx.save()
    ctx.translate(width, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(img, 0, 0, side, GAME_HEIGHT)
    ctx.restore()
  }

  // ---------------------------------------------------------------- los avisos

  /** El ojo con lo que sospecha, el viento y lo que llevan anotado; por el camino, lo que falta de rastro. */
  drawHud(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    this.width = viewWidth(ctx)
    const exp = w.expedition
    const k = exp.stalk
    const e = exp.event
    if (k.open) {
      this.friendlyHud(ctx, w, k)
      return
    }
    if (k.phase === 'trail' || k.phase === 'creep') {
      this.gauge(ctx, Math.round(exp.teamFrontX - w.teamSpacing * 2), 1 - k.left / Math.max(1, k.trail), t('stalk.bar.trail'), '#fbbf24')
      return
    }
    if (k.phase === 'stand') {
      this.standHud(ctx, w, k)
      return
    }
    if (k.phase !== 'watch') return
    this.gauge(ctx, Math.round(e.x), k.study, t('stalk.bar.watch'), '#4ade80')
    const top = this.topOf(k.species)
    const state = k.mood === 'look' ? 2 : k.mood === 'sniff' ? 1 : 0
    const x = Math.round(e.x - this.half(k.species) * 0.5 - EYE.w / 2)
    const y = Math.max(28, Math.round(top - EYE.h - 8)) - (k.moodT < 0.14 ? 2 : 0)
    // Es el momento de dar la orden: el cerco late hasta que se da.
    if (state > 0 && k.frozen <= 0 && (state === 1 || k.pending)) {
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(w.time * 14)
      ctx.drawImage(this.ring, x - 3, y - 3)
      ctx.globalAlpha = 1
    }
    ctx.drawImage(this.eyes[state], x, y)
    fill(ctx, x, y + EYE.h + 1, EYE.w, 4, OUTLINE)
    fill(ctx, x + 1, y + EYE.h + 2, Math.round((EYE.w - 2) * clamp01(k.alarm)), 2, k.alarm > 0.66 ? '#ef4444' : k.alarm > 0.33 ? '#f97316' : '#facc15')
    ctx.globalAlpha = Math.min(1, 0.25 + Math.abs(k.wind))
    ctx.drawImage(this.winds[k.wind > 0 ? 1 : 0], x + EYE.w + 3 + Math.round(Math.sin(w.time * 3) * (k.wind > 0 ? 1 : -1)), y + 3)
    ctx.globalAlpha = 1
  }

  /** De cerca: lo que llevan anotado y, cuando se arrima a curiosear, un corazón. */
  private friendlyHud(ctx: CanvasRenderingContext2D, w: GameWorld, k: Stalk): void {
    if (k.phase !== 'watch') return
    const e = w.expedition.event
    this.gauge(ctx, Math.round(e.x), k.study, t('stalk.bar.meet'), '#4ade80')
    if (k.mood !== 'look') return
    ctx.globalAlpha = Math.min(1, k.moodT * 1.6, Math.max(0, k.moodFor - k.moodT) * 1.6)
    ctx.drawImage(iconCanvas('heart'), Math.round(e.x - this.half(k.species) * 0.5 - 8), Math.max(28, this.topOf(k.species) - 20 + Math.round(Math.sin(w.time * 3) * 2)))
    ctx.globalAlpha = 1
  }

  private topOf(id: SpeciesId): number {
    const s = dinoSheets(id).normal
    const h = s.frameHeight * scaleOf(s)
    const { diet } = SPECIES[id]
    return Math.round(diet === 'swimmer' ? GROUND_Y - SWIM_ALTITUDE - h / 2 : diet === 'flyer' ? GROUND_Y - FLYER_ALTITUDE - h / 2 : GROUND_Y + 2 - h)
  }

  /** Una manada esquiva los ha visto: el ojo, con el cerco que late hasta que se da la orden. */
  drawStare(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const e = w.expedition.event
    const x = Math.round(e.x - this.half(e.species) * 0.5 - EYE.w / 2)
    const y = Math.max(28, this.topOf(e.species) - EYE.h - 8)
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(w.time * 14)
    ctx.drawImage(this.ring, x - 3, y - 3)
    ctx.globalAlpha = 1
    ctx.drawImage(this.eyes[2], x, y)
  }

  /** `parts`: en cuántos trozos va dividida. `slot`: cuál de las dos que puede haber a la vez. */
  private gauge(ctx: CanvasRenderingContext2D, at: number, ratio: number, text: string, color: string, parts = 1, slot: 0 | 1 = 0): void {
    const bw = 60
    const cx = besideKeys(at, KEYS_ROOM)
    const x = cx - bw / 2
    const y = GROUND_Y + 2
    fill(ctx, x - 1, y - 1, bw + 2, 6, OUTLINE)
    fill(ctx, x, y, bw, 4, '#1a2421')
    const r = Math.round(bw * clamp01(ratio))
    fill(ctx, x, y, r, 4, color)
    fill(ctx, x, y, r, 1, 'rgba(255,255,255,0.4)')
    for (let i = 1; i < parts; i++) fill(ctx, x + Math.round((bw * i) / parts) - 1, y, 2, 4, OUTLINE)
    ctx.font = LABEL_FONT
    if (text !== this.label[slot]) {
      this.label[slot] = text
      this.labelW[slot] = Math.ceil(ctx.measureText(text).width)
    }
    ctx.lineWidth = 3
    ctx.strokeStyle = OUTLINE
    // En una ventana pequeña el rótulo no se sale por el borde.
    const tx = Math.round(Math.max(4, Math.min(this.width - this.labelW[slot] - 4, cx - this.labelW[slot] / 2)))
    ctx.strokeText(text, tx, GROUND_Y + 14)
    ctx.fillStyle = '#f1f5f9'
    ctx.fillText(text, tx, GROUND_Y + 14)
    ctx.lineWidth = 1
  }
}
