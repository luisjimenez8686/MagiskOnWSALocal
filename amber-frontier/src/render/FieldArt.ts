import { GROUND_Y } from '../game/config'
import type { ClueKind, ClueSpot, ExpeditionState } from '../game/ExpeditionSystem'
import type { ParkSystem, VisitorProfile } from '../game/ParkSystem'
import type { WorldEvent } from '../game/sanctuary/WorldEventSystem'
import type { SpeciesId } from '../game/speciesCatalog'
import { PROFILE_WALKERS, STAND, WALK_H, WALK_W, WALKERS, walkerStrip } from './park/walkers'
import type { SceneLight } from './SceneLight'
import { dinoSheets } from './sprites/HdDinosaurs'
import { fill } from './sprites/hdDraw'
import { createCanvas, ctx2d, px } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'
import { clueArt, digSign, radarArt, reactionArt } from './TrailArt'
import { droneArt, rovArt } from './vehicles/SmallArt'

/** Pie de los visitantes con perfil (misma línea que el público de fondo). */
const VISITOR_FEET = GROUND_Y - 22
/** Paseantes de ambiente: uno de cada `every` px, en el `share` % de los sitios; `step` = px por fase del paso. */
const STROLL = { every: 62, share: 78, step: 2.4 } as const
/** El radar queda a la izquierda de la columna de avisos (232 px + márgenes). */
const RADAR_RIGHT = 280

/**
 * Hallazgos del camino, radar de rarezas con la silueta revelada, dron perdido, Excavación Relámpago y la gente que
 * pasea por el parque con sus reacciones. Se hornea lo que asoma; por frame solo hay drawImage/fillRect.
 */
export class FieldArt {
  private readonly clues: Partial<Record<ClueKind, HTMLCanvasElement>>[] = [{}, {}]
  private readonly drone: readonly [HTMLCanvasElement, HTMLCanvasElement] = [droneArt(0, '#fbbf24', true), droneArt(1, '#fbbf24', true)]
  private readonly rov: readonly [HTMLCanvasElement, HTMLCanvasElement] = [rovArt(0), rovArt(1)]
  private readonly pick: HTMLCanvasElement = digSign()
  private readonly dish: HTMLCanvasElement = radarArt()
  private readonly walkers: HTMLCanvasElement[] = []
  private readonly reactions: Partial<Record<VisitorProfile, HTMLCanvasElement>> = {}
  /** Siluetas negras horneadas la primera vez que el radar revela cada especie. */
  private readonly silhouettes = new Map<SpeciesId, HTMLCanvasElement>()

  constructor(private readonly light: SceneLight) {}

  // ---------------------------------------------------------------- expedición

  drawClues(ctx: CanvasRenderingContext2D, clues: readonly ClueSpot[], time: number, wet: boolean): void {
    const set = this.clues[wet ? 1 : 0]
    if (!set) return
    for (const c of clues) {
      if (!c.active) continue
      const img = this.light.of(set[c.kind] ??= clueArt(c.kind, wet))
      const x = Math.round(c.x - img.width / 2)
      ctx.drawImage(img, x, GROUND_Y - img.height + 6)
      // Destello intermitente: se puede hacer clic.
      if (Math.floor(time * 2 + c.x * 0.05) % 3 === 0) {
        px(ctx, x + img.width - 2, GROUND_Y - img.height, '#fef9c3')
        px(ctx, x + img.width - 3, GROUND_Y - img.height + 1, '#fde68a')
      }
    }
  }

  /** Radar de rarezas (en el cielo, a la izquierda de los avisos) y la silueta del próximo raro. */
  drawRadar(ctx: CanvasRenderingContext2D, s: ExpeditionState, time: number, width: number): void {
    if (s.radar <= 0 && !s.revealed) return
    const x = width - RADAR_RIGHT
    const y = 34
    ctx.globalAlpha = 0.9
    fill(ctx, x - 2, y - 2, 32, 32, OUTLINE)
    fill(ctx, x - 1, y - 1, 30, 30, '#1a2421')
    ctx.drawImage(this.dish, x, y)
    const ratio = s.revealed ? 1 : s.radar / 100
    fill(ctx, x, y + 29 - 1, 28, 1, '#3f3f46')
    fill(ctx, x, y + 29 - 1, Math.round(28 * ratio), 1, '#c084fc')
    // Barrido del radar.
    const a = time * 3
    for (let r = 3; r < 12; r += 2) px(ctx, Math.round(x + 14 + Math.cos(a) * r), Math.round(y + 14 + Math.sin(a) * r), '#86efac')
    ctx.globalAlpha = 1
    if (s.revealed) {
      const sil = this.silhouette(s.revealed)
      const k = Math.min(1, 44 / sil.width, 36 / sil.height)
      const w = Math.round(sil.width * k)
      const h = Math.round(sil.height * k)
      ctx.globalAlpha = 0.65 + 0.25 * Math.sin(time * 4)
      ctx.drawImage(sil, x - w - 6, y + 28 - h, w, h)
      ctx.globalAlpha = 1
    }
  }

  private silhouette(id: SpeciesId): HTMLCanvasElement {
    const cached = this.silhouettes.get(id)
    if (cached) return cached
    const sheet = dinoSheets(id).normal
    const c = createCanvas(sheet.frameWidth, sheet.frameHeight)
    const g = ctx2d(c)
    const row = sheet.rows['idle'] ?? 0
    g.drawImage(sheet.canvas, 0, row * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, 0, 0, sheet.frameWidth, sheet.frameHeight)
    g.globalCompositeOperation = 'source-in'
    g.fillStyle = '#0b0f19'
    g.fillRect(0, 0, c.width, c.height)
    this.silhouettes.set(id, c)
    return c
  }

  /** Evento del mundo activo: dron perdido (robot submarino si `wet`) o excavación (el convoy lo pintan los vehículos). */
  drawWorldEvent(ctx: CanvasRenderingContext2D, e: WorldEvent, time: number, digX: number, wet: boolean): void {
    if (!e.active || e.kind === 'convoy') return
    if (e.kind === 'drone') {
      const frames = wet ? this.rov : this.drone
      const img = frames[Math.floor(time * 10) % 2] ?? frames[0]
      const y = Math.round(GROUND_Y - 70 + Math.sin(time * 2.4) * 4 - img.height / 2)
      ctx.drawImage(img, Math.round(e.x - img.width / 2), y)
      if (Math.floor(time * 3) % 2 === 0) px(ctx, Math.round(e.x), y + img.height + 1, '#ef4444')
    } else {
      const img = this.pick
      const y = GROUND_Y - 60 + (Math.floor(time * 4) % 2)
      ctx.drawImage(img, Math.round(digX - img.width / 2), y)
      fill(ctx, Math.round(digX) - 12, y - 5, 24, 3, OUTLINE)
      fill(ctx, Math.round(digX) - 11, y - 4, Math.round(22 * Math.max(0, e.time) / 30), 1, '#f59e0b')
    }
  }

  // ---------------------------------------------------------------- parque

  /** Gente paseando por todo el parque: van y vienen, se paran a mirar y nunca faltan en la vista. */
  drawStrollers(ctx: CanvasRenderingContext2D, park: ParkSystem, time: number): void {
    const cam = park.camera.px
    const from = Math.max(3, Math.floor((cam - 60) / STROLL.every))
    const to = Math.min(Math.floor((park.worldWidth - 90) / STROLL.every), Math.ceil((cam + park.width + 60) / STROLL.every))
    for (let k = from; k <= to; k++) {
      // Cada cual con su paso, su tramo y sus pausas (dos por vuelta).
      const r = ((k * 73856093) ^ 0x5bd1e995) >>> 0
      if (r % 100 >= STROLL.share) continue
      const reach = 34 + (r >>> 7) % 40
      const lap = (reach * 4) / (9 + (r >>> 13) % 7)
      const t = (((time / lap + (r % 97) / 97) % 1) + 1) % 1
      const half = t < 0.5 ? t * 2 : t * 2 - 1
      const go = Math.min(1, half / 0.72)
      const dir = t < 0.5 ? 1 : -1
      const x = Math.round(k * STROLL.every + (r >>> 3) % 50 + dir * (go * 2 - 1) * reach)
      // El paso sale de lo andado; quieto mientras mira.
      const f = go < 1 ? Math.floor((go * 2 * reach) / STROLL.step) & 3 : STAND
      this.walker(ctx, (r >>> 5) % WALKERS, f, x, dir)
    }
  }

  /** Un paseante: `x` es su eje; las tiras miran a la derecha. */
  private walker(ctx: CanvasRenderingContext2D, i: number, f: number, x: number, dir: 1 | -1): void {
    const img = this.light.of(this.walkers[i] ??= walkerStrip(i))
    const top = VISITOR_FEET - WALK_H + 2
    const left = Math.round(x) - WALK_W / 2
    if (dir === 1) {
      ctx.drawImage(img, f * WALK_W, 0, WALK_W, WALK_H, left, top, WALK_W, WALK_H)
      return
    }
    ctx.save()
    ctx.translate(left + WALK_W, top)
    ctx.scale(-1, 1)
    ctx.drawImage(img, f * WALK_W, 0, WALK_W, WALK_H, 0, 0, WALK_W, WALK_H)
    ctx.restore()
  }

  drawVisitors(ctx: CanvasRenderingContext2D, park: ParkSystem): void {
    for (let i = 0; i < park.visitors.length; i++) {
      const v = park.visitors[i]
      if (!v?.active) continue
      const set = PROFILE_WALKERS[v.profile]
      this.walker(ctx, set[i % set.length] ?? set[0], v.react > 0 ? STAND : Math.floor((v.x * v.dir) / STROLL.step) & 3, v.x, v.dir)
      if (v.react > 0) {
        const r = (this.reactions[v.profile] ??= reactionArt(v.profile))
        ctx.drawImage(r, Math.round(v.x - r.width / 2), VISITOR_FEET - 20 - r.height - Math.round((2.2 - v.react) * 3))
      }
    }
  }

  /** Lámina a escala con su propia altura (dormir acurrucado). */
  static drawScaledXY(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, sx: number, sy: number, sw: number, sh: number, cx: number, bottom: number, kx: number, ky: number, flip: boolean): void {
    const w = Math.round(sw * kx)
    const h = Math.round(sh * ky)
    const x = Math.round(cx - w / 2)
    const y = bottom - h
    if (!flip) {
      ctx.drawImage(src, sx, sy, sw, sh, x, y, w, h)
      return
    }
    ctx.save()
    ctx.translate(x + w, y)
    ctx.scale(-1, 1)
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, w, h)
    ctx.restore()
  }

  static drawScaled(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, sx: number, sy: number, sw: number, sh: number, cx: number, bottom: number, k: number, flip: boolean): void {
    const w = Math.round(sw * k)
    const h = Math.round(sh * k)
    const x = Math.round(cx - w / 2)
    const y = bottom - h
    if (!flip) {
      ctx.drawImage(src, sx, sy, sw, sh, x, y, w, h)
      return
    }
    ctx.save()
    ctx.translate(x + w, y)
    ctx.scale(-1, 1)
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, w, h)
    ctx.restore()
  }
}
