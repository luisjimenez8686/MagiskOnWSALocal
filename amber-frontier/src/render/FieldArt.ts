import { DISTRICTS, GROUND_Y, GUIDE, INSPECTION, NURSERY, OPEN_DAYS, TURNING, VIEWPOINT } from '../game/config'
import type { ClueKind, ClueSpot, ExpeditionState } from '../game/ExpeditionSystem'
import type { ParkSystem, VisitorProfile } from '../game/ParkSystem'
import type { GuidedTour } from '../game/park/GuidedTour'
import type { InspectionSystem } from '../game/park/Inspection'
import { NurserySystem } from '../game/park/Nursery'
import type { Plot } from '../game/park/ParkMap'
import type { WorldEvent } from '../game/sanctuary/WorldEventSystem'
import type { SpeciesId } from '../game/speciesCatalog'
import { hayBallArt } from './park/NurseryArt'
import { TRIPOD } from './park/ViewArt'
import { FRONT, GUIDE_WALKER, INSPECTOR_FROM, PROFILE_WALKERS, STAND, WALK_H, WALK_W, WALKERS, walkerStrip } from './park/walkers'
import type { SceneLight } from './SceneLight'
import { dinoSheets } from './sprites/HdDinosaurs'
import { fill } from './sprites/hdDraw'
import { createCanvas, ctx2d, px } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'
import { clueArt, digSign, feastArt, guideNote, inspectNote, pennantArt, radarArt, reactionArt } from './TrailArt'
import { Turns } from './turning'
import { droneArt, rovArt } from './vehicles/SmallArt'

/** Pie de los visitantes con perfil (misma línea que el público de fondo). */
const VISITOR_FEET = GROUND_Y - 22
/** Paseantes de ambiente: uno de cada `every` px, en el `share` % de los sitios; `step` = px por fase del paso. */
const STROLL = { every: 62, share: 78, step: 2.4 } as const
/** (L5·41) Los paseantes de hasta `reach` px acuden a la Hora de Comida: se juntan a `close` de su distancia y tardan `secs`. */
const CROWD = { reach: 400, close: 0.38, secs: 13 } as const
/** (L5·50) Con las Puertas Abiertas se llenan los sitios vacíos y en el `more` % se suma alguien más: la mitad más de gente. */
const MORE = 17
/** Giros horneados de la bola de heno, fases del banderín y vida de una salpicadura (s). */
const HAY_TURNS = 8
const PENNANT_FRAMES = 4
const SPLASH = 0.5

/** (L5·50) Cuánto se notan las Puertas Abiertas (0–1): entra y se va poco a poco. */
export function openLevel(park: ParkSystem): number {
  const left = park.state.openDoors
  return left <= 0 ? 0 : Math.min(1, left / OPEN_DAYS.fade, (OPEN_DAYS.seconds - left) / OPEN_DAYS.fade)
}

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
  private note: HTMLCanvasElement | null = null
  private talk: HTMLCanvasElement | null = null
  private pennant: HTMLCanvasElement | null = null
  private feast: HTMLCanvasElement | null = null
  private hay: HTMLCanvasElement | null = null
  private readonly reactions: Partial<Record<VisitorProfile, HTMLCanvasElement>> = {}
  /** Siluetas negras horneadas la primera vez que el radar revela cada especie. */
  private readonly silhouettes = new Map<SpeciesId, HTMLCanvasElement>()

  private readonly turns = new Turns()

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

  /** Radar de rarezas (en el cielo, con su esquina en `x`, `y`) y la silueta del próximo raro. */
  drawRadar(ctx: CanvasRenderingContext2D, s: ExpeditionState, time: number, x: number, y: number): void {
    if (s.radar <= 0 && !s.revealed) return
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
    const fair = openLevel(park)
    for (let k = from; k <= to; k++) {
      const r = ((k * 73856093) ^ 0x5bd1e995) >>> 0
      if (r % 100 < STROLL.share) this.stroller(ctx, park, k * STROLL.every, r, time)
      else if (fair > 0) {
        ctx.globalAlpha = fair
        this.stroller(ctx, park, k * STROLL.every, r, time)
        ctx.globalAlpha = 1
      }
      if (fair <= 0) continue
      const q = ((k * 19349663) ^ 0x2c1b3c6d) >>> 0
      if (q % 100 >= MORE) continue
      ctx.globalAlpha = fair
      this.stroller(ctx, park, (k + 0.5) * STROLL.every, q, time)
      ctx.globalAlpha = 1
    }
  }

  /** Alguien que pasea: `r` decide quién es, su paso, su tramo y sus pausas (dos por vuelta). */
  private stroller(ctx: CanvasRenderingContext2D, park: ParkSystem, at: number, r: number, time: number): void {
    const reach = 34 + (r >>> 7) % 40
    const lap = (reach * 4) / (9 + (r >>> 13) % 7)
    const t = (((time / lap + (r % 97) / 97) % 1) + 1) % 1
    const half = t < 0.5 ? t * 2 : t * 2 - 1
    const go = Math.min(1, half / 0.72)
    const dir = t < 0.5 ? 1 : -1
    const home = at + (r >>> 3) % 50
    const x = home + dir * (go * 2 - 1) * reach
    const who = (r >>> 5) % WALKERS
    const meal = park.meals
    if (meal.on && Math.abs(home - meal.x) < CROWD.reach && meal.covers(meal.x + (home - meal.x) * CROWD.close)) {
      // (L5·41) Deja el paseo y se acerca a mirar; antes de que acabe la comida, vuelve a lo suyo.
      const u = Math.max(0, Math.min(1, meal.t / CROWD.secs, meal.left / CROWD.secs))
      const e = u * u * (3 - 2 * u)
      const way = meal.x + (home - meal.x) * CROWD.close - x
      const toward = (way >= 0 ? 1 : -1) * (meal.t < meal.left ? 1 : -1)
      if (e < 1) this.walker(ctx, who, e < 0.004 ? STAND : Math.floor((Math.abs(way) * e) / STROLL.step) & 3, x + way * e, toward >= 0 ? 1 : -1)
      else this.walker(ctx, who, r % 3 === 0 ? STAND : FRONT, x + way, home < meal.x ? 1 : -1, meal.served && Math.sin(time * 2.1 + (r % 63)) > 0.86 ? 1 : 0)
      return
    }
    // El paso sale de lo andado; quieto mientras mira. Antes de volver sobre sus pasos se da la vuelta, de cara.
    const f = go < 1 ? Math.floor((go * 2 * reach) / STROLL.step) & 3 : (1 - half) * lap * 0.5 < TURNING.small ? FRONT : STAND
    this.walker(ctx, who, f, x, dir)
  }

  /** Un paseante: `x` es su eje; las tiras miran a la derecha. `lift` = brinco (px). */
  private walker(ctx: CanvasRenderingContext2D, i: number, f: number, x: number, dir: 1 | -1, lift = 0): void {
    const img = this.light.of(this.walkers[i] ??= walkerStrip(i))
    const top = VISITOR_FEET - WALK_H + 2 - lift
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
      // (L5·41, 43) Posando, o ya en su sitio ante la Hora de Comida: de cara.
      const settled = v.pose > 0 || Math.abs(v.post - v.x) < 0.5
      this.walker(ctx, set[i % set.length] ?? set[0], v.react > 0 ? STAND : settled ? FRONT : Math.floor((v.x * v.dir) / STROLL.step) & 3, v.x, v.dir)
      if (v.react > 0) this.reaction(ctx, v.profile, v.x, v.react)
    }
  }

  private reaction(ctx: CanvasRenderingContext2D, profile: VisitorProfile, x: number, left: number): void {
    const r = (this.reactions[profile] ??= reactionArt(profile))
    ctx.drawImage(r, Math.round(x - r.width / 2), VISITOR_FEET - 20 - r.height - Math.round((2.2 - left) * 3))
  }

  /** (L5·43) Los dos destellos de la cámara del Mirador mientras alguien posa; van por delante del trípode. */
  drawFlash(ctx: CanvasRenderingContext2D, park: ParkSystem): void {
    let t = -1
    for (const v of park.visitors) if (v.active && v.pose > 0) t = VIEWPOINT.pose - v.pose
    const since = t < 2.4 ? t - 1.3 : t - 2.4
    if (since < 0 || since > 0.24) return
    const k = 1 - since / 0.24
    const x = park.viewX + TRIPOD.dx
    const y = VISITOR_FEET + TRIPOD.dy - TRIPOD.lens - 3
    ctx.globalAlpha = 0.3 * k
    fill(ctx, x - 7, y - 4, 15, 9, '#fff6d8')
    fill(ctx, x - 4, y - 7, 9, 15, '#fff6d8')
    ctx.globalAlpha = k
    fill(ctx, x - 6, y, 13, 1, '#ffffff')
    fill(ctx, x, y - 6, 1, 13, '#ffffff')
    fill(ctx, x - 2, y - 1, 5, 3, '#ffffff')
    fill(ctx, x - 1, y - 2, 3, 5, '#ffffff')
    ctx.globalAlpha = 1
  }

  /** (L5·42) La visita guiada: el guía con su banderín y, alrededor, el grupo que se asombra por turnos. */
  drawTour(ctx: CanvasRenderingContext2D, tour: GuidedTour): void {
    if (!tour.on) return
    const talking = tour.talk > 0
    for (let i = tour.size - 1; i >= 0; i--) {
      const m = tour.crew[i]
      if (!m) continue
      const set = PROFILE_WALKERS[m.profile]
      const spun = this.turns.progress(m, m.dir, m.phase, TURNING.small)
      // Quien explica se vuelve a ratos hacia el recinto.
      const rest = i === 0 && Math.sin(m.phase * 1.3) > 0.55 ? FRONT : STAND
      const f = spun < 1 ? FRONT : talking || m.still ? rest : Math.floor((m.x * m.dir) / STROLL.step) & 3
      this.walker(ctx, i === 0 ? GUIDE_WALKER : set[m.look % set.length] ?? set[0], f, m.x, m.dir)
    }
    if (!talking) return
    for (let i = 1; i < tour.size; i++) {
      const m = tour.crew[i]
      if (m && m.react > 0) this.reaction(ctx, m.profile, m.x, m.react)
    }
    const guide = tour.crew[0]
    if (!guide) return
    const k = Math.max(0, Math.min(1, tour.talk * 4, (GUIDE.talk - tour.talk) * 4))
    const img = (this.talk ??= guideNote())
    ctx.globalAlpha = k
    ctx.drawImage(img, Math.round(guide.x - img.width / 2), VISITOR_FEET - 27 - img.height + Math.round((1 - k) * 4))
    ctx.globalAlpha = 1
  }

  /** (L4·65) Los tres Inspectores recorren el paseo; al pararse, anotan y se ve qué están puntuando. */
  drawInspectors(ctx: CanvasRenderingContext2D, visit: InspectionSystem): void {
    if (!visit.active) return
    const noting = visit.noting > 0
    for (let i = visit.crew.length - 1; i >= 0; i--) {
      const c = visit.crew[i]
      if (!c) continue
      const spun = this.turns.progress(c, c.dir, c.phase, TURNING.small)
      this.walker(ctx, INSPECTOR_FROM + i, spun < 1 ? FRONT : noting ? STAND : Math.floor((c.x * c.dir) / STROLL.step) & 3, c.x, c.dir)
    }
    const lead = visit.crew[0]
    if (!noting || !lead) return
    // Entra y sale con un pequeño salto.
    const k = Math.min(1, visit.noting * 4, (INSPECTION.noteSeconds - visit.noting) * 4)
    const img = (this.note ??= inspectNote())
    ctx.globalAlpha = Math.max(0, k)
    ctx.drawImage(img, Math.round(lead.x - lead.dir * INSPECTION.gap - img.width / 2), VISITOR_FEET - 22 - img.height + Math.round((1 - k) * 4))
    ctx.globalAlpha = 1
  }

  /** (L4·63) Banderín verde de «vacunado» en la baranda de cada recinto protegido. */
  drawPennants(ctx: CanvasRenderingContext2D, park: ParkSystem, time: number): void {
    const cam = park.camera.px
    const strip = (this.pennant ??= pennantArt())
    const img = this.light.of(strip)
    const w = strip.width / PENNANT_FRAMES
    for (const p of park.plots()) {
      if (p.id === null || p.right < cam || p.left > cam + park.width || ((park.enclosure(p.id)?.vaccine ?? 0) <= 0 && (p.mate === null || (park.enclosure(p.mate)?.vaccine ?? 0) <= 0))) continue
      const f = Math.floor(time * 5 + p.left * 0.01) % PENNANT_FRAMES
      const y = p.kind === 'lagoon' ? DISTRICTS.surface - 2 : VISITOR_FEET + 1
      ctx.drawImage(img, f * w, 0, w, strip.height, p.left + (p.kind === 'land' ? 26 : 74), y - strip.height, w, strip.height)
    }
  }

  /** (L5·34) Banderín dorado en el letrero del recinto que hoy celebra un aniversario. */
  drawFeasts(ctx: CanvasRenderingContext2D, park: ParkSystem, time: number): void {
    const cam = park.camera.px
    let before: Plot | null = null
    for (const p of park.plots()) {
      const trail = before?.kind === 'trail' ? before : null
      before = p
      if (p.id === null || p.right < cam || (trail ?? p).left > cam + park.width || !(park.feasting(p.id) || (p.mate !== null && park.feasting(p.mate)))) continue
      const strip = (this.feast ??= feastArt())
      const w = strip.width / PENNANT_FRAMES
      const f = Math.floor(time * 4.4 + p.left * 0.013) % PENNANT_FRAMES
      // En tierra, clavado sobre el panel del sendero (el primero, en su cerca); en el aviario, en su panel; en la laguna, en la baranda.
      const x = trail ? (trail.left + trail.right) / 2 - 6 : p.left + (p.kind === 'land' ? 48 : p.kind === 'aviary' ? 37 : 98)
      const y = p.kind === 'lagoon' ? DISTRICTS.surface - 2 : VISITOR_FEET + (trail || p.kind === 'aviary' ? -16 : 1)
      ctx.drawImage(this.light.of(strip), f * w, 0, w, strip.height, Math.round(x), y - strip.height, w, strip.height)
    }
  }

  /** (L4·62) Bolas de heno rodando por la guardería y salpicaduras de los charcos. */
  drawNursery(ctx: CanvasRenderingContext2D, park: ParkSystem): void {
    const n = park.nursery
    const cam = park.camera.px
    const strip = (this.hay ??= hayBallArt(NURSERY.ballR, HAY_TURNS))
    const img = this.light.of(strip)
    const size = strip.height
    const floor = NurserySystem.floor
    for (const b of n.balls) {
      if (b.x < cam - 20 || b.x > cam + park.width + 20) continue
      const turn = ((Math.floor((b.spin / (Math.PI * 2)) * HAY_TURNS) % HAY_TURNS) + HAY_TURNS) % HAY_TURNS
      const x = Math.round(b.x)
      ctx.globalAlpha = Math.max(0.12, 0.32 - b.up * 0.006)
      fill(ctx, x - NURSERY.ballR + 1, floor - 1, NURSERY.ballR * 2 - 2, 2, '#2a1c30')
      ctx.globalAlpha = 1
      ctx.drawImage(img, turn * size, 0, size, size, x - (size >> 1), Math.round(floor - b.up - size + 2), size, size)
    }
    for (const s of n.splashes) {
      if (s.t >= SPLASH) continue
      const k = s.t / SPLASH
      ctx.globalAlpha = 1 - k * k
      for (let i = 0; i < 11; i++) {
        const side = i / 5 - 1
        const vx = side * (22 + ((i * 37) % 11))
        const vy = 52 * (1 - Math.abs(side) * 0.4) * (0.7 + ((i * 53) % 7) * 0.07)
        const y = floor - vy * s.t + 150 * s.t * s.t
        if (y <= floor + 1) fill(ctx, Math.round(s.x + vx * s.t), Math.round(y), i % 3 ? 2 : 1, 2, i % 2 ? '#eafcff' : '#9fdcf0')
      }
      const r = Math.round(6 + k * 18)
      fill(ctx, Math.round(s.x) - r, floor, r * 2, 1, '#eafcff')
    }
    ctx.globalAlpha = 1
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
