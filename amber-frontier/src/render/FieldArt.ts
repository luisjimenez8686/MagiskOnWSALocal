import { GROUND_Y } from '../game/config'
import type { ClueKind, ClueSpot, ExpeditionState } from '../game/ExpeditionSystem'
import type { ParkSystem, VisitorProfile } from '../game/ParkSystem'
import type { WorldEvent } from '../game/sanctuary/WorldEventSystem'
import type { SpeciesId } from '../game/speciesCatalog'
import { toonPass } from './backgrounds/toonPass'
import { dinoSheets } from './sprites/HdDinosaurs'
import { fill, ooval, orect, ostroke, otri, oval } from './sprites/hdDraw'
import { droneSprite, supplyTruckSprite } from './sprites/FieldVehicleArt'
import { createCanvas, ctx2d, px } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'

/** Pie de los visitantes con perfil (misma línea que el público de fondo). */
const VISITOR_FEET = GROUND_Y - 22
/** Paseantes de ambiente: uno de cada `every` px, en el `share` % de los sitios. */
const STROLL = { every: 62, share: 78 } as const
const STROLLERS = [
  ['#ef4444', '#1f3a5f', 'kid'], ['#facc15', '#374151', 'hat'], ['#22c55e', '#4b3621', 'camera'], ['#f97316', '#1e293b', 'kid'], ['#60a5fa', '#3f3f46', 'hat'],
  ['#a78bfa', '#1e3a8a', 'camera'], ['#fb7185', '#57534e', 'kid'], ['#e2e8f0', '#7c2d12', 'hat'], ['#14b8a6', '#312e81', 'camera'],
] as const
/** El radar queda a la izquierda de la columna de avisos (232 px + márgenes). */
const RADAR_RIGHT = 280

/**
 * Arte de las mejoras de la Fase 1, horneado una vez: pistas del suelo, radar de rarezas con la
 * silueta revelada, dron perdido, convoy, Excavación Relámpago, visitantes con perfil y sus iconos
 * de reacción. Por frame solo hay drawImage/fillRect con posiciones leídas del estado.
 */
export class FieldArt {
  private readonly clues: Readonly<Record<ClueKind, HTMLCanvasElement>>
  private readonly drone: readonly [HTMLCanvasElement, HTMLCanvasElement]
  private readonly truck: readonly [HTMLCanvasElement, HTMLCanvasElement]
  private readonly pick: HTMLCanvasElement
  private readonly dish: HTMLCanvasElement
  private readonly people: Readonly<Record<VisitorProfile, readonly [HTMLCanvasElement, HTMLCanvasElement]>>
  private readonly reactions: Readonly<Record<VisitorProfile, HTMLCanvasElement>>
  /** Paseantes de ambiente: solo se dibujan, no dan propinas. */
  private readonly strollers: readonly (readonly [HTMLCanvasElement, HTMLCanvasElement])[]
  /** Siluetas negras horneadas la primera vez que el radar revela cada especie. */
  private readonly silhouettes = new Map<SpeciesId, HTMLCanvasElement>()

  constructor() {
    this.clues = { mud: baked(16, 8, mudPrint), branch: baked(16, 9, brokenBranch), nest: baked(16, 8, emptyNest), scale: baked(12, 9, shedScale) }
    this.drone = [droneSprite(0, true), droneSprite(1, true)]
    this.truck = [supplyTruckSprite(0), supplyTruckSprite(1)]
    this.pick = baked(10, 10, pickArt)
    this.dish = baked(14, 14, dishArt)
    this.people = {
      family: [personArt('#f472b6', '#1e3a8a', 0, 'kid'), personArt('#f472b6', '#1e3a8a', 1, 'kid')],
      photographer: [personArt('#0ea5e9', '#44403c', 0, 'camera'), personArt('#0ea5e9', '#44403c', 1, 'camera')],
      scientist: [personArt('#f8fafc', '#475569', 0, 'coat'), personArt('#f8fafc', '#475569', 1, 'coat')],
      vip: [personArt('#7c3aed', '#1f2937', 0, 'hat'), personArt('#7c3aed', '#1f2937', 1, 'hat')],
    }
    this.strollers = STROLLERS.map(([top, legs, kind]) => [personArt(top, legs, 0, kind), personArt(top, legs, 1, kind)])
    this.reactions = { family: icon(heart), photographer: icon(flash), scientist: icon(note), vip: icon(star) }
  }

  // ---------------------------------------------------------------- expedición

  drawClues(ctx: CanvasRenderingContext2D, clues: readonly ClueSpot[], time: number): void {
    for (const c of clues) {
      if (!c.active) continue
      const img = this.clues[c.kind]
      const x = Math.round(c.x - img.width / 2)
      ctx.drawImage(img, x, GROUND_Y - img.height + 4)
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

  /** Evento del mundo activo (dron, excavación o convoy). `convoyX`: centro del grupo, que el camión escolta por detrás. */
  drawWorldEvent(ctx: CanvasRenderingContext2D, e: WorldEvent, time: number, convoyX: number, digX: number, walking: boolean): void {
    if (!e.active) return
    if (e.kind === 'drone') {
      const img = this.drone[Math.floor(time * 10) % 2] ?? this.drone[0]
      const y = Math.round(GROUND_Y - 70 + Math.sin(time * 2.4) * 4 - img.height / 2)
      ctx.drawImage(img, Math.round(e.x - img.width / 2), y)
      if (Math.floor(time * 3) % 2 === 0) px(ctx, Math.round(e.x), y + img.height + 1, '#ef4444')
    } else if (e.kind === 'convoy') {
      const bob = walking ? Math.floor(time * 6) % 2 : 0
      const img = this.truck[walking ? Math.floor(time * 10) % 2 : 0] ?? this.truck[0]
      ctx.drawImage(img, Math.round(convoyX - img.width / 2), GROUND_Y - img.height - 3 - bob)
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
      const frames = this.strollers[(r >>> 5) % this.strollers.length] ?? this.people.family
      const img = frames[go < 1 && Math.floor(time * 4 + k) % 2 === 0 ? 1 : 0]
      const top = VISITOR_FEET - img.height
      if (dir === 1) ctx.drawImage(img, x, top)
      else {
        ctx.save()
        ctx.translate(x + img.width, top)
        ctx.scale(-1, 1)
        ctx.drawImage(img, 0, 0)
        ctx.restore()
      }
    }
  }

  drawVisitors(ctx: CanvasRenderingContext2D, park: ParkSystem): void {
    for (const v of park.visitors) {
      if (!v.active) continue
      const frames = this.people[v.profile]
      const moving = v.react <= 0
      const img = frames[moving && Math.floor(v.phase * 4) % 2 === 0 ? 1 : 0]
      const x = Math.round(v.x - img.width / 2)
      const top = VISITOR_FEET - img.height
      if (v.dir === 1) ctx.drawImage(img, x, top)
      else {
        ctx.save()
        ctx.translate(x + img.width, top)
        ctx.scale(-1, 1)
        ctx.drawImage(img, 0, 0)
        ctx.restore()
      }
      if (v.react > 0) {
        const r = this.reactions[v.profile]
        ctx.drawImage(r, Math.round(v.x - r.width / 2), top - r.height - 1 - Math.round((2.2 - v.react) * 3))
      }
    }
  }

  /** Cría: el mismo sprite a escala reducida (drawImage con destino escalado, sin asignar). */
  /** Como drawScaled pero con escala vertical propia (dormir acurrucado). */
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

// ---------------------------------------------------------------- horneado

function baked(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = createCanvas(w, h)
  draw(ctx2d(c))
  toonPass(c, 'mid')
  const out = createCanvas(w * 2, h * 2)
  ctx2d(out).drawImage(c, 0, 0, w * 2, h * 2)
  return out
}

function icon(draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = createCanvas(9, 9)
  draw(ctx2d(c))
  return c
}

function mudPrint(ctx: CanvasRenderingContext2D): void {
  oval(ctx, 8, 5, 7, 2, '#4a3220')
  ooval(ctx, 8, 5, 2, 1, '#2d1d12')
  fill(ctx, 4, 2, 1, 3, '#2d1d12')
  fill(ctx, 8, 1, 1, 3, '#2d1d12')
  fill(ctx, 12, 2, 1, 3, '#2d1d12')
  px(ctx, 6, 6, '#7dd3fc')
}

function brokenBranch(ctx: CanvasRenderingContext2D): void {
  ostroke(ctx, 1, 7, 8, 5, 1, '#8b5a2b')
  ostroke(ctx, 9, 4, 15, 2, 1, '#8b5a2b')
  otri(ctx, 7, 4, 10, 3, 9, 6, '#d6a86a')
  oval(ctx, 13, 6, 2, 1, '#4d7c0f')
  px(ctx, 3, 5, '#65a30d')
}

function emptyNest(ctx: CanvasRenderingContext2D): void {
  ooval(ctx, 8, 5, 7, 2, '#a16207')
  oval(ctx, 8, 4, 4, 1, '#3f2a16')
  for (let x = 2; x < 15; x += 3) px(ctx, x, 6, '#713f12')
  px(ctx, 12, 3, '#f5efe0')
  px(ctx, 13, 4, '#e7e5e4')
}

function shedScale(ctx: CanvasRenderingContext2D): void {
  ooval(ctx, 6, 5, 4, 3, '#4ade80', Infinity, '#14532d')
  oval(ctx, 5, 4, 2, 1, '#bbf7d0')
  px(ctx, 8, 6, '#166534')
}

function pickArt(ctx: CanvasRenderingContext2D): void {
  ostroke(ctx, 2, 8, 7, 3, 1, '#8b5a2b')
  otri(ctx, 4, 2, 9, 2, 7, 5, '#cbd5e1')
  px(ctx, 8, 7, '#fbbf24')
  px(ctx, 1, 3, '#fbbf24')
}

function dishArt(ctx: CanvasRenderingContext2D): void {
  ooval(ctx, 7, 7, 6, 6, '#14532d', Infinity, '#052e16')
  oval(ctx, 7, 7, 4, 4, '#166534')
  oval(ctx, 7, 7, 1, 1, '#86efac')
}

function personArt(shirt: string, pants: string, f: number, extra: 'kid' | 'camera' | 'coat' | 'hat'): HTMLCanvasElement {
  const w = extra === 'kid' ? 15 : 10
  const c = createCanvas(w, 17)
  const ctx = ctx2d(c)
  const skin = extra === 'hat' ? '#f1c27d' : extra === 'coat' ? '#c68642' : '#ffdbac'
  ooval(ctx, 4, 4, 2, 2, skin)
  orect(ctx, 2, 7, 5, 5, shirt)
  orect(ctx, 2 + (f === 1 ? -1 : 0), 12, 2, 4, pants)
  orect(ctx, 5 + (f === 1 ? 1 : 0), 12, 2, 4, pants)
  if (extra === 'camera') {
    orect(ctx, 6, 8, 3, 2, '#27272a')
    px(ctx, 8, 8, '#93c5fd')
  } else if (extra === 'coat') {
    fill(ctx, 4, 8, 1, 4, '#cbd5e1')
    px(ctx, 3, 3, '#0f172a')
    px(ctx, 5, 3, '#0f172a')
  } else if (extra === 'hat') {
    fill(ctx, 1, 1, 7, 1, '#1f2937')
    fill(ctx, 2, 0, 5, 1, '#1f2937')
    px(ctx, 4, 9, '#fbbf24')
  } else {
    // Niño de la mano.
    ooval(ctx, 11, 8, 2, 2, '#ffdbac')
    orect(ctx, 9, 10, 4, 4, '#facc15')
    orect(ctx, 9 + (f === 1 ? 1 : 0), 14, 1, 2, '#1e3a8a')
    orect(ctx, 12 - (f === 1 ? 1 : 0), 14, 1, 2, '#1e3a8a')
    px(ctx, 8, 11, '#ffdbac')
  }
  return c
}

function heart(ctx: CanvasRenderingContext2D): void {
  ooval(ctx, 3, 3, 2, 2, '#f43f5e')
  ooval(ctx, 6, 3, 2, 2, '#f43f5e')
  otri(ctx, 1, 4, 8, 4, 4, 8, '#f43f5e')
  px(ctx, 2, 2, '#fecdd3')
}

function flash(ctx: CanvasRenderingContext2D): void {
  orect(ctx, 1, 3, 7, 5, '#27272a')
  ooval(ctx, 4, 5, 1, 1, '#93c5fd')
  fill(ctx, 2, 1, 3, 2, '#fef08a')
}

function note(ctx: CanvasRenderingContext2D): void {
  orect(ctx, 1, 1, 7, 7, '#fef3c7')
  fill(ctx, 2, 3, 5, 1, '#78716c')
  fill(ctx, 2, 5, 4, 1, '#78716c')
}

function star(ctx: CanvasRenderingContext2D): void {
  otri(ctx, 4, 0, 1, 7, 7, 7, '#facc15')
  otri(ctx, 1, 3, 8, 3, 4, 8, '#facc15')
  px(ctx, 4, 3, '#fef9c3')
}
