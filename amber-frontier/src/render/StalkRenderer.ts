import { t } from '../i18n'
import { FLYER_ALTITUDE, SWIM_ALTITUDE, type GameWorld } from '../game/GameWorld'
import { GAME_HEIGHT, GROUND_Y, GROWTH, STALK } from '../game/config'
import { SPECIES, type BodySize, type SpeciesId } from '../game/speciesCatalog'
import type { Stalk, StalkCamp } from '../game/StalkSystem'
import { isSea, type PlayableBiomeId } from '../game/world/biomes'
import { FieldArt } from './FieldArt'
import type { SceneLight } from './SceneLight'
import { cageBack, cageFront, clawed, EYE, eye, eyeRing, footprint, furrow, gloom, HIDE, hideBack, hideFront, minnow, mist, MIST_W, remains, snapped, TRACK, windArrow } from './StalkArt'
import { dinoSheets } from './sprites/HdDinosaurs'
import { fill, oval } from './sprites/hdDraw'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'
import type { BakedSheet } from './sprites/sheet'

const LABEL_FONT = 'bold 9px "Courier New", monospace'
const MAX_H = 98
const MINNOWS = 9
/** Hasta dónde llega el rastro por delante de la cámara para que merezca la pena pintarlo (px). */
const REACH = 120

/** Lo que se hornea de un puesto. Cada pieza, la primera vez que hace falta. */
interface Kit {
  readonly biome: PlayableBiomeId
  readonly span: number
  back: HTMLCanvasElement | null
  front: HTMLCanvasElement | null
  readonly props: (HTMLCanvasElement | null)[]
}
/** Restos, árbol partido y roca arañada: dos de cada. */
const PROPS = 6

/** Alto y ancho con los que se dibuja un animal en la escena. */
function scaleOf(s: BakedSheet): number {
  return Math.min(1, MAX_H / s.frameHeight)
}

/** Dónde retoza cada cría respecto al adulto (px, hacia la cabeza). */
export function youngAt(id: SpeciesId, i: number): number {
  const s = dinoSheets(id).normal
  return -(s.frameWidth * scaleOf(s)) * 0.36 - 20 - i * 27
}

/** Una cría de la especie, a su tamaño: corretea, o nada a la altura del vientre del adulto. */
export function drawYoung(ctx: CanvasRenderingContext2D, light: SceneLight, id: SpeciesId, x: number, i: number, anim: 'idle' | 'walk' | 'eat', time: number, east: boolean): void {
  const s = dinoSheets(id).normal
  const k = GROWTH.hatchlingScale * scaleOf(s)
  const h = Math.round(s.frameHeight * k)
  const hop = anim === 'walk' ? Math.round(Math.abs(Math.sin(time * 9 + i * 1.7)) * 3) : 0
  const bottom = SPECIES[id].diet === 'swimmer' ? Math.round(GROUND_Y - SWIM_ALTITUDE + 16 + i * 9 + Math.sin(time * 2.6 + i * 2) * 3 + h / 2) : GROUND_Y + 3 + i - hop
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
  private label = ''
  private labelW = 0

  constructor(private readonly light: SceneLight) {}

  /** El rojo del peligro (0–1): sube de golpe y se apaga despacio cuando dejan de perseguirlos. */
  private heat = 0

  /** Mueve lo que solo se ve (la presa, la penumbra) y va horneando el puesto por el camino. `right`: borde derecho de lo que se mira. */
  step(w: GameWorld, dt: number, right: number): void {
    const exp = w.expedition
    const k = exp.stalk
    const goal = !k.on || exp.raid ? 0 : k.phase === 'trail' ? 0.4 : k.phase === 'creep' ? 0.8 : k.phase === 'watch' ? 1 : k.phase === 'study' ? (exp.event.subdue >= 0 ? 0.25 : 0.7) : k.chased ? 0.45 : 0
    this.veil += Math.max(-dt * 0.5, Math.min(dt * 0.4, goal - this.veil))
    const heat = k.chased ? (k.lost ? 0 : 0.75) : k.phase === 'watch' ? k.alarm * 0.7 + (k.mood === 'look' ? 0.18 : 0) : 0
    this.heat += (heat - this.heat) * Math.min(1, dt * (heat > this.heat ? 9 : 1.6))
    if (k.phase === 'way') this.warm(exp.biome, this.span(w), k.species)
    const moved = exp.distance - this.lastD
    this.lastD = exp.distance
    if (this.preyId !== null) this.preyX -= Math.abs(moved) < 400 ? moved : 0
    this.stepPrey(w, k, dt, right)
  }

  private stepPrey(w: GameWorld, k: Stalk, dt: number, right: number): void {
    const e = w.expedition.event
    if (this.preyId === null) {
      if (!k.on || k.kind !== 'hunt' || k.prey === null || this.preySeed === k.seed || !(k.phase === 'study' || (k.phase === 'watch' && k.study > 0.68))) return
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
      const i = k.props.indexOf(null)
      if (i >= 0) this.prop(k, i)
      else if (isSea(biome)) this.shadeOf(id)
    }
  }

  private backOf(k: Kit): HTMLCanvasElement {
    return (k.back ??= isSea(k.biome) ? cageBack(k.span) : hideBack(k.biome, k.span, 5))
  }

  private frontOf(k: Kit): HTMLCanvasElement {
    return (k.front ??= isSea(k.biome) ? cageFront(k.span) : hideFront(k.biome, k.span, 5))
  }

  private prop(k: Kit, i: number): HTMLCanvasElement {
    return (k.props[i] ??= i < 2 ? snapped(k.biome, 3 + i * 4) : i < 4 ? clawed(k.biome, i) : remains(k.biome, i))
  }

  private print(size: BodySize, sea: boolean): HTMLCanvasElement {
    const key = sea ? `f${size}` : size
    let c = this.prints.get(key)
    if (!c) this.prints.set(key, (c = sea ? furrow(size) : footprint(size)))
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
    if (sea && k.phase === 'trail' && !w.lowPower) this.prowl(ctx, w, k, right)
    for (const c of exp.camps) {
      if (!c.on || c.fade <= 0 || c.x - c.trail - REACH > right || c.x + c.gap + REACH < right - w.width) continue
      ctx.globalAlpha = c.fade
      this.trail(ctx, w, c, sea, right)
      const kit = this.kit(exp.biome, this.span(w))
      const img = this.backOf(kit)
      ctx.drawImage(this.light.of(img), Math.round(c.x) - kit.span - HIDE.behind, sea ? 0 : GROUND_Y + 1 - HIDE.base)
      ctx.globalAlpha = 1
    }
  }

  private trail(ctx: CanvasRenderingContext2D, w: GameWorld, c: StalkCamp, sea: boolean, right: number): void {
    const kit = this.kit(w.expedition.biome, this.span(w))
    const size = SPECIES[c.species].size
    const mark = this.print(size, sea)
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
      const kind = ((c.seed >>> 4) + i) % 3
      const img = this.prop(kit, kind * 2 + ((c.seed >>> (8 + i)) & 1))
      const x = Math.round(c.x - c.trail + 6 + ((i + 0.2 + ((c.seed >>> (i * 3)) & 7) * 0.06) * room) / n)
      ctx.drawImage(this.light.of(img), x, GROUND_Y + 3 - img.height)
    }
    // Y lo que está comiendo ahora.
    if (sea) return
    const meal = this.prop(kit, 4 + (c.seed & 1))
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
      ctx.drawImage(this.light.of(img), x, sea ? 0 : GROUND_Y + 1 - HIDE.base)
      ctx.globalAlpha = 1
    }
  }

  // ---------------------------------------------------------------- lo que se presencia

  /** Lo que rodea al depredador, por detrás de él: la presa, las crías, el banco de peces. */
  drawCast(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const exp = w.expedition
    const k = exp.stalk
    const e = exp.event
    if (this.preyId !== null) this.drawPrey(ctx, w, this.preyId, e.x)
    if (!k.on || exp.raid) return
    if (isSea(exp.biome) && k.phase !== 'rest' && !k.lost) this.shoal(ctx, w, k)
    if (k.kind === 'young' && (k.phase === 'study' || e.subdue >= 0)) {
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
    const away = k.chased ? 0.2 + k.t : e.subdue >= 0 ? (STALK.outro - e.subdue) * 0.5 : k.phase === 'study' && k.kind === 'hunt' ? Math.max(0, k.t - STALK.scene * 0.3) : 0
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

  /** Por delante del animal: las ondas de su rugido y el polvo de la carga. `cy`: altura del centro del cuerpo. */
  drawOver(ctx: CanvasRenderingContext2D, w: GameWorld, cy: number): void {
    const exp = w.expedition
    const k = exp.stalk
    if (!k.on || k.lost) return
    const e = exp.event
    const u = k.t / STALK.scene
    const roar = (k.phase === 'study' && k.kind === 'roar' && u > 0.36 && u < 0.78 && e.subdue < 0) || (k.phase === 'charge' && k.t < STALK.charge)
    if (roar) {
      const x = Math.round(e.x - this.half(k.species) * 0.7)
      ctx.strokeStyle = '#fff7d6'
      for (let i = 0; i < 4; i++) {
        const p = (w.time * 1.5 + i * 0.25) % 1
        ctx.globalAlpha = 0.5 * (1 - p)
        ctx.lineWidth = 2 - p
        ctx.beginPath()
        ctx.arc(x, Math.round(cy - 10), 10 + p * 74, Math.PI * 0.8, Math.PI * 1.2)
        ctx.stroke()
      }
      ctx.lineWidth = 1
      ctx.globalAlpha = 1
    }
    if (k.phase === 'flee' && !isSea(exp.biome)) this.dust(ctx, e.x + this.half(k.species) * 0.2, w.time, -1)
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
    const exp = w.expedition
    const k = exp.stalk
    const e = exp.event
    if (k.phase === 'trail' || k.phase === 'creep') {
      this.gauge(ctx, Math.round(exp.teamFrontX - w.teamSpacing * 2), 1 - k.left / Math.max(1, k.trail), t('stalk.bar.trail'), '#fbbf24')
      return
    }
    if (k.phase !== 'watch') return
    this.gauge(ctx, Math.round(e.x), k.study, t('stalk.bar.watch'), '#4ade80')
    const s = dinoSheets(k.species).normal
    const h = s.frameHeight * scaleOf(s)
    const top = SPECIES[k.species].diet === 'swimmer' ? GROUND_Y - SWIM_ALTITUDE - h / 2 : GROUND_Y + 2 - h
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

  private gauge(ctx: CanvasRenderingContext2D, cx: number, ratio: number, text: string, color: string): void {
    const bw = 60
    const x = cx - bw / 2
    const y = GROUND_Y + 2
    fill(ctx, x - 1, y - 1, bw + 2, 6, OUTLINE)
    fill(ctx, x, y, bw, 4, '#1a2421')
    const r = Math.round(bw * clamp01(ratio))
    fill(ctx, x, y, r, 4, color)
    fill(ctx, x, y, r, 1, 'rgba(255,255,255,0.4)')
    ctx.font = LABEL_FONT
    if (text !== this.label) {
      this.label = text
      this.labelW = Math.ceil(ctx.measureText(text).width)
    }
    ctx.lineWidth = 3
    ctx.strokeStyle = OUTLINE
    const tx = Math.round(cx - this.labelW / 2)
    ctx.strokeText(text, tx, GROUND_Y + 14)
    ctx.fillStyle = '#f1f5f9'
    ctx.fillText(text, tx, GROUND_Y + 14)
    ctx.lineWidth = 1
  }
}
