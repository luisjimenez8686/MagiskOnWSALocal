import { t } from '../i18n'
import { FLYER_ALTITUDE, SWIM_ALTITUDE, type GameWorld } from '../game/GameWorld'
import { COMBAT, GROUND_Y, HERD_SCENE, SKY_FADE } from '../game/config'
import type { ExpeditionSystem } from '../game/ExpeditionSystem'
import { SPECIES } from '../game/speciesCatalog'
import type { PlayableBiomeId } from '../game/world/biomes'
import { FieldArt } from './FieldArt'
import { besideKeys, KEYS_ROOM } from './groundRow'
import { bakePool, type Pool } from './HerdArt'
import { halfOf } from '../game/HerdScene'
import type { SceneLight } from './SceneLight'
import { rocking } from './softLight'
import { thicket } from './StalkArt'
import type { StationRenderer } from './StationRenderer'
import { dinoSheets } from './sprites/HdDinosaurs'
import { fill, oval } from './sprites/hdDraw'
import { OUTLINE, type BakedSheet } from './sprites/sheet'
import { dinoTurns, pastFront, Turns, turnSeconds, turnStep } from './turning'

const LABEL_FONT = 'bold 9px "Courier New", monospace'
const MAX_H = 98
const HEARTS = 3
/** Matas distintas de cada isla. */
const BUSHES = 3

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)

/** Dónde se ha dibujado un animal: su centro y su recuadro (px). */
interface Box {
  x: number
  top: number
  w: number
  h: number
}

/**
 * (L5·22) Escenas de manada: el cortejo, el vigía, el bebedero y el vuelo rasante. Los dos protagonistas se dibujan aquí
 * desde que se ven llegar hasta que cada uno vuelve a lo suyo, para que se giren de verdad y no den saltos.
 */
export class HerdRenderer {
  private readonly turns = new Turns()
  /** Fichas de giro del primero y del segundo. */
  private readonly keys: readonly [object, object] = [{}, {}]
  private readonly boxes: readonly [Box, Box] = [{ x: 0, top: 0, w: 0, h: 0 }, { x: 0, top: 0, w: 0, h: 0 }]
  private pool: Pool | null = null
  private poolKey = ''
  private bushes: { biome: PlayableBiomeId; img: HTMLCanvasElement[] } | null = null
  private label = ''
  private labelW = 0

  constructor(private readonly light: SceneLight, private readonly stations: StationRenderer) {}

  /** El bebedero, clavado en el suelo: sigue ahí aunque ya se haya acabado la escena. */
  drawPool(ctx: CanvasRenderingContext2D, w: GameWorld, right: number): void {
    const c = w.expedition.scene
    if (c.pool < -400 || c.pool > right + 90 || c.poolR <= 0) return
    const p = this.poolOf(w.expedition.biome as PlayableBiomeId, c.poolR)
    const x = Math.round(c.pool) - p.cx
    const y = GROUND_Y - p.cy + 1
    ctx.drawImage(this.light.of(p.img), x, y)
    if (!c.acting) return
    // Ondas bajo cada hocico mientras beben.
    for (let who = 0; who < 2; who++) {
      if (c.pose(who as 0 | 1) !== 'eat') continue
      const at = x + (who === 0 ? -1 : 1) * Math.round(c.poolR * 0.52)
      for (let i = 0; i < 2; i++) {
        const u = (w.time * 0.55 + i * 0.5 + who * 0.27) % 1
        const img = p.waves[Math.floor(u * p.waves.length)]
        if (!img) continue
        ctx.globalAlpha = (1 - u) * 0.7
        ctx.drawImage(img, at, y)
      }
    }
    ctx.globalAlpha = 1
  }

  /**
   * Las matas tras las que se esconde el equipo para observar a la manada. `front`: las que tapan a la gente; las que quedan
   * a la altura de los animales van por detrás de ellos.
   */
  drawCover(ctx: CanvasRenderingContext2D, w: GameWorld, right: number, front: boolean): void {
    const exp = w.expedition
    const c = exp.cover
    if (c.n === 0 || c.x < -9e3) return
    const biome = exp.biome as PlayableBiomeId
    if (this.bushes?.biome !== biome) this.bushes = { biome, img: [] }
    const own = this.bushes.img
    // Una por fotograma, mientras aún están lejos.
    if (own.length < BUSHES) own.push(thicket(biome, 5 + own.length * 11))
    const edge = exp.wild ? exp.event.x - halfOf(exp.event.species) + 8 : c.edge
    for (let i = 0; i < c.n; i++) {
      const x = exp.coverX(i)
      const img = own[(c.seed + i) % BUSHES]
      if (!img || x < -60 || x > right + 60 || x < edge !== front) continue
      ctx.drawImage(this.light.of(img), Math.round(x) - img.width / 2, GROUND_Y + (front ? 6 : 1) - img.height)
    }
  }

  /** Las matas de la orilla cercana, por delante de las patas. */
  drawShore(ctx: CanvasRenderingContext2D, w: GameWorld, right: number): void {
    const c = w.expedition.scene
    if (c.pool < -400 || c.pool > right + 90 || c.poolR <= 0) return
    const p = this.poolOf(w.expedition.biome as PlayableBiomeId, c.poolR)
    ctx.drawImage(this.light.of(p.front), Math.round(c.pool) - p.cx, GROUND_Y - p.cy + 1)
  }

  private poolOf(biome: PlayableBiomeId, r: number): Pool {
    const key = `${biome}:${r}`
    if (this.pool === null || key !== this.poolKey) {
      this.pool = bakePool(biome, r + 14)
      this.poolKey = key
    }
    return this.pool
  }

  /** Uno de los dos animales. Devuelve la altura de su centro. */
  drawOne(ctx: CanvasRenderingContext2D, w: GameWorld, who: 0 | 1): number {
    const exp = w.expedition
    const c = exp.scene
    const e = exp.event
    const id = who === 0 ? c.lead : c.mate
    const sheets = dinoSheets(id)
    const sheet = who === 0 && (e.flared || e.rareVariant) ? sheets.rare : sheets.normal
    const elite = who === 0 ? e.elite : (exp.queueElite[exp.state.eventsDone + 1] ?? false)
    const k = Math.min(elite ? COMBAT.eliteScale : 1, MAX_H / sheet.frameHeight)
    const fw = sheet.frameWidth * k
    const h = Math.round(sheet.frameHeight * k)
    const diet = SPECIES[id].diet
    const fly = c.kind === 'flyby' && c.acting
    const bob = rocking(diet === 'flyer' ? Math.sin(w.time * 2.2 + who) * 3 : diet === 'swimmer' ? Math.sin(w.time * 1.6 + who) * 3 : 0)
    const base = diet === 'flyer' ? GROUND_Y - FLYER_ALTITUDE + h / 2 : diet === 'swimmer' ? GROUND_Y - SWIM_ALTITUDE + h / 2 : GROUND_Y + 2
    const x = Math.round((who === 0 ? e.x : exp.waitingX(1)) + (fly ? c.dx(who, w.flybySpan + (who === 0 ? 0 : exp.waitingX(1) - e.x)) : 0))
    const dy = c.acting ? c.dy(who, GROUND_Y - base, base - h - SKY_FADE - 4) : 0
    const bottom = Math.round(base + bob * (fly ? 0.4 : 1) + dy)
    const box = this.boxes[who]
    box.x = x
    box.top = bottom - h
    box.w = fw
    box.h = h
    if (elite) {
      ctx.globalAlpha = 0.3 + 0.12 * Math.sin(w.time * 5 + who)
      oval(ctx, x, GROUND_Y, Math.round(fw * 0.42), 4, '#f59e0b')
      ctx.globalAlpha = 1
    }
    if (fly) {
      // Su sombra corre por el suelo: más pequeña y tenue cuanto más alto va.
      const up = clamp01((GROUND_Y - bottom) / 60)
      ctx.globalAlpha = 0.3 - 0.18 * up
      oval(ctx, x, GROUND_Y + 1, Math.round(fw * (0.34 - 0.12 * up)), 3, '#0b1020')
      ctx.globalAlpha = 1
    }
    const arriving = !e.active
    const anim = arriving ? 'walk' : c.acting || c.phase === 'part' ? c.pose(who) : 'idle'
    const rate = anim === 'roar' || anim === 'breach' ? 5 : anim === 'eat' ? 4 : fly ? (dy < -4 ? 11 : 7) : 6
    this.beast(ctx, w, who, sheet, anim, Math.floor(w.time * rate + who * 2), x, bottom, k, c.face(who) < 0)
    return bottom - h / 2
  }

  /** De lado o, si acaba de cambiar de sentido, dándose la vuelta. `east`: mira hacia la derecha. */
  private beast(ctx: CanvasRenderingContext2D, w: GameWorld, who: 0 | 1, sheet: BakedSheet, anim: string, tick: number, x: number, bottom: number, k: number, east: boolean): void {
    const p = this.turns.progress(this.keys[who], east ? 1 : -1, w.time, turnSeconds(sheet.frameWidth * k))
    dinoTurns.warm(sheet, w.time)
    const step = turnStep(p)
    if (p < 1 && step > 0 && step < 10) {
      const img = dinoTurns.frame(sheet, step)
      FieldArt.drawScaled(ctx, this.light.of(img), 0, 0, img.width, img.height, x, bottom - (step & 1), k, pastFront(step) === east)
      return
    }
    const row = sheet.rows[anim] === undefined ? 'idle' : anim
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    FieldArt.drawScaled(ctx, this.light.of(sheet.canvas), (tick % (sheet.frames[row] ?? 1)) * fw, (sheet.rows[row] ?? 0) * fh, fw, fh, x, bottom, k, step === 0 && p < 1 ? !east : east)
  }

  /** Lo que se ve alrededor de ellos: corazones, la llamada del vigía y el encuadre de la foto. */
  drawOver(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const c = w.expedition.scene
    if (!c.acting) return
    const [a, b] = this.boxes
    const u = c.u
    if (c.kind === 'courtship' && u > 0.54 && u < 0.98) {
      const x = (a.x + b.x) / 2
      const top = Math.max(54, Math.min(a.top, b.top) + 10)
      for (let i = 0; i < HEARTS; i++) {
        const v = (w.time * 0.42 + i / HEARTS) % 1
        this.stations.drawHeart(ctx, x + (i - 1) * 13, top, v, w.time)
      }
    }
    if (c.kind === 'sentinel' && c.pose(0) !== 'idle' && c.pose(0) !== 'walk') this.call(ctx, w, a)
    if (!c.prime) return
    const r = HERD_SCENE.prime[c.kind]
    const left = (1 - (u - r[0]) / (r[1] - r[0])) * HERD_SCENE.seconds[c.kind] * (r[1] - r[0])
    const x0 = Math.max(12, Math.min(a.x - a.w / 2, b.x - b.w / 2))
    const x1 = Math.min(w.width - 12, Math.max(a.x + a.w / 2, b.x + b.w / 2))
    const y0 = Math.min(a.top, b.top)
    const y1 = Math.max(a.top + a.h, b.top + b.h)
    this.stations.drawFrame(ctx, (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) * 0.94, y1 - y0, left, w.time)
  }

  /** Avisa a los suyos: tres arcos que salen de la cabeza. */
  private call(ctx: CanvasRenderingContext2D, w: GameWorld, b: Box): void {
    const x = Math.round(b.x - b.w * 0.42)
    const y = Math.round(b.top + b.h * 0.24)
    ctx.strokeStyle = '#fef9c3'
    ctx.lineWidth = 2
    for (let i = 0; i < 3; i++) {
      const v = (w.time * 1.1 + i / 3) % 1
      ctx.globalAlpha = (1 - v) * 0.75
      ctx.beginPath()
      ctx.arc(x, y, 5 + v * 20, Math.PI * 0.78, Math.PI * 1.22)
      ctx.stroke()
    }
    ctx.lineWidth = 1
    ctx.globalAlpha = 1
  }

  /** Bajo ellos, qué está pasando y lo que queda. Devuelve el ancho del cartel. */
  drawBar(ctx: CanvasRenderingContext2D, exp: ExpeditionSystem): void {
    const c = exp.scene
    const bw = 60
    const x = besideKeys(Math.round(Math.min(exp.width - bw / 2 - 4, c.kind === 'flyby' ? exp.event.homeX : (exp.event.x + exp.waitingX(1)) / 2)), KEYS_ROOM)
    const y = GROUND_Y + 2
    const text = t(`herd.tag.${c.kind}`)
    fill(ctx, x - bw / 2 - 1, y - 1, bw + 2, 6, OUTLINE)
    fill(ctx, x - bw / 2, y, bw, 4, '#1a2421')
    const r = Math.round(bw * c.u)
    fill(ctx, x - bw / 2, y, r, 4, c.prime ? '#fde047' : '#38bdf8')
    fill(ctx, x - bw / 2, y, r, 1, 'rgba(255,255,255,0.4)')
    ctx.font = LABEL_FONT
    if (text !== this.label) {
      this.label = text
      this.labelW = Math.ceil(ctx.measureText(text).width)
    }
    const half = this.labelW / 2 + 3
    const cx = Math.max(half, Math.min(exp.width - half - 2, x))
    ctx.textAlign = 'center'
    ctx.lineWidth = 3
    ctx.strokeStyle = OUTLINE
    ctx.strokeText(text, cx, GROUND_Y + 14)
    ctx.fillStyle = '#fef3c7'
    ctx.fillText(text, cx, GROUND_Y + 14)
    ctx.textAlign = 'left'
  }
}
