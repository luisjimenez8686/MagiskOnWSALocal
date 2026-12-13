import { GAME_HEIGHT, GROUND_Y, SAFARI } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { SafariSystem, TASK_OF, type IslandKind, type SafariTask } from '../game/park/SafariSystem'
import { SPECIALIST_COLOR } from '../game/SpecialistSystem'
import { SPECIES } from '../game/speciesCatalog'
import type { DayPhase } from '../game/world/DayNightSystem'
import { t, type TranslationKey } from '../i18n'
import { bakeScene, TILE_W, type SceneTiles } from './backgrounds/ProceduralBackgrounds'
import { FieldArt } from './FieldArt'
import { iconCanvas } from './IconArt'
import { variantSheet } from './sprites/DinoVariants'
import { fill, oval } from './sprites/hdDraw'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import { OUTLINE, type BakedSheet } from './sprites/sheet'
import { SpecialistPaperDollCache } from './sprites/SpecialistPaperDollCache'
import { headlightBeam, roverSprite, ROVER_DOOR_Y, ROVER_SEATS, ROVER_W } from './sprites/VehicleArt'

const SPEC_FOOT = 61
const MAX_DINO_H = 98
/** Línea del mar (px desde arriba de la franja). */
const SEA_Y = 100
const ISLAND_H = GAME_HEIGHT - SEA_Y + 6
const BRIDGE_Y = GROUND_Y - 4
const ROVER_TOP = GROUND_Y + 2 - 100
const FONT = 'bold 10px "Courier New", monospace'

/**
 * Parque-safari en islas. Lee `w.safari` (nunca lo muta). Todo lo costoso se hornea una vez: mar por
 * fase, isla, Rover (2 fotogramas × luces) y haz de faros. Los carteles de texto se crean solo al
 * cambiar de isla o de idioma. Por frame solo hay drawImage/fillRect.
 */
export class SafariRenderer {
  private readonly sea = new Map<DayPhase, HTMLCanvasElement>()
  private readonly far = new Map<DayPhase, SceneTiles>()
  private island: HTMLCanvasElement | null = null
  private readonly rover: HTMLCanvasElement[] = []
  private beam: HTMLCanvasElement | null = null
  private labelIsland = -1
  private labelKind: IslandKind = 'mixed'
  private labelText = ''
  private labelW = 0

  draw(ctx: CanvasRenderingContext2D, w: GameWorld, dolls: SpecialistPaperDollCache, phase: DayPhase, bubbleHeart: HTMLCanvasElement): void {
    const s = w.safari
    const width = ctx.canvas.width
    const cam = Math.round(s.camX)
    // Cielo y montañas lejanas (parallax lento) + mar.
    const tiles = this.farTiles(phase)
    const off = -Math.floor((cam * 0.1) % TILE_W) - (cam < 0 ? TILE_W : 0)
    for (let x = off; x < width; x += TILE_W) ctx.drawImage(tiles.far, 0, 0, TILE_W, GAME_HEIGHT, x, 0, TILE_W, GAME_HEIGHT)
    const sea = this.seaTile(phase)
    const soff = -Math.floor(((cam * 0.6) % sea.width + sea.width) % sea.width)
    for (let x = soff; x < width; x += sea.width) ctx.drawImage(sea, x, SEA_Y)

    // Islas y puentes visibles.
    const span = SAFARI.islandW + SAFARI.bridgeW
    const first = Math.max(0, Math.floor(cam / span) - 1)
    const isl = this.islandArt()
    for (let i = first; i <= first + 3; i++) {
      const x0 = SafariSystem.islandStart(i) - cam
      if (x0 > width) break
      const bx0 = x0 + SAFARI.islandW - 40
      const bx1 = x0 + span + 40
      if (bx1 > 0 && bx0 < width) bridge(ctx, bx0, bx1)
      if (x0 + SAFARI.islandW > 0) ctx.drawImage(isl, x0, GAME_HEIGHT - ISLAND_H)
    }

    // Dinosaurios de la isla actual.
    const night = phase === 'night'
    for (let k = 0; k < s.dinos.length; k++) {
      const d = s.dinos[k]
      if (!d) continue
      const sheet = variantSheet(d.species, false, 'normal', k === 1)
      const diet = SPECIES[d.species].diet
      const attended = s.phase === 'tasks' && d.progress < 1
      const anim = d.happy > 0 ? 'roar' : attended ? 'eat' : 'idle'
      const k2 = Math.min(1, MAX_DINO_H / sheet.frameHeight)
      const h = Math.round(sheet.frameHeight * k2)
      const cx = Math.round(d.x - cam)
      let bottom = GROUND_Y + 2
      if (diet === 'flyer') bottom = GROUND_Y - 30 + Math.round(Math.sin(w.time * 2 + k) * 3)
      if (diet === 'swimmer') {
        oval(ctx, cx, GROUND_Y + 1, Math.round(sheet.frameWidth * k2 * 0.5), 6, '#0e7490')
        oval(ctx, cx, GROUND_Y, Math.round(sheet.frameWidth * k2 * 0.44), 4, '#38bdf8')
      } else if (diet !== 'flyer') {
        oval(ctx, cx, GROUND_Y + 2, Math.round(sheet.frameWidth * k2 * 0.36), 3, '#00000033')
      }
      this.sheet(ctx, sheet, anim, Math.floor(w.time * (anim === 'eat' ? 5 : 4) + k), cx, bottom, k2, d.dir === 1)
      const top = bottom - h
      if (s.phase === 'tasks' || d.progress > 0) {
        const bw = 60
        bar(ctx, cx - bw / 2, Math.max(30, top - 8), bw, d.progress, d.progress >= 1 ? '#4ade80' : '#fbbf24')
      }
      if (d.happy > 0) {
        ctx.globalAlpha = Math.min(1, d.happy)
        ctx.drawImage(bubbleHeart, cx - 6, Math.max(26, top - 24) - (Math.floor(w.time * 3) % 2))
        ctx.globalAlpha = 1
      }
    }

    // Rover (con los que van sentados) y el equipo a pie.
    const rx = Math.round(s.roverX - cam)
    const left = rx - ROVER_W
    const frame = s.moving ? Math.floor(w.time * 8) % 2 : 0
    if (night && left + 228 < width) ctx.drawImage(this.beamArt(), left + 228, GROUND_Y - 24)
    const door = ROVER_TOP + ROVER_DOOR_Y * 2 + (frame === 1 ? 2 : 0)
    for (let i = 0; i < s.members.length; i++) {
      const m = s.members[i]
      if (!m || !m.inRover) continue
      const sx = ROVER_SEATS[i] ?? 23
      ctx.save()
      ctx.beginPath()
      ctx.rect(left, 0, ROVER_W * 2, door)
      ctx.clip()
      this.doll(ctx, dolls.sheetFor(m.id, w.team.member(m.id)), 'idle', 0, left + sx * 2 + 2, door + 30 - SPEC_FOOT - 3, false)
      ctx.restore()
    }
    ctx.drawImage(this.roverArt(frame, night), left, ROVER_TOP)
    for (let i = 0; i < s.members.length; i++) {
      const m = s.members[i]
      if (!m || m.inRover) continue
      const x = Math.round(m.x - cam)
      const anim = m.walking ? 'walk' : m.working ? 'work' : 'idle'
      const fps = anim === 'walk' ? 8 : anim === 'work' ? 6 : 3
      this.doll(ctx, dolls.sheetFor(m.id, w.team.member(m.id)), anim, Math.floor(w.time * fps + i), x, GROUND_Y - SPEC_FOOT, m.dir === -1)
      if (m.working) taskMark(ctx, TASK_OF[m.id], x, GROUND_Y - SPEC_FOOT - 2, w.time, SPECIALIST_COLOR[m.id])
    }

    // Cartel de la isla (texto creado solo al cambiar de isla).
    this.ensureLabel(s.island, s.kind)
    const lx = Math.round(SafariSystem.islandStart(s.island) + SAFARI.islandW - 70 - cam)
    if (s.hasDinos && lx > -100 && lx < width + 100) {
      const x = lx - this.labelW / 2
      fill(ctx, x - 1, 29, this.labelW + 2, 15, '#f59e0b')
      fill(ctx, x, 30, this.labelW, 13, 'rgba(26,28,44,0.88)')
      ctx.font = FONT
      ctx.fillStyle = '#fde68a'
      ctx.fillText(this.labelText, x + 5, 40)
    }
    if (!s.hasDinos) {
      const icon = iconCanvas('charge')
      ctx.globalAlpha = 0.6
      ctx.drawImage(icon, Math.round(width / 2 - icon.width / 2), 40)
      ctx.globalAlpha = 1
    }
  }

  private ensureLabel(island: number, kind: IslandKind): void {
    if (island === this.labelIsland && kind === this.labelKind && this.labelText !== '') return
    this.labelIsland = island
    this.labelKind = kind
    this.labelText = t('safari.island', { n: island + 1, kind: t(`safari.kind.${kind}` as TranslationKey) })
    const c = ctx2d(createCanvas(1, 1))
    c.font = FONT
    this.labelW = Math.ceil(c.measureText(this.labelText).width) + 10
  }

  private sheet(ctx: CanvasRenderingContext2D, sheet: BakedSheet, anim: string, tick: number, cx: number, bottom: number, k: number, flip: boolean): void {
    const row = sheet.rows[anim] ?? 0
    const count = sheet.frames[anim] ?? 1
    FieldArt.drawScaled(ctx, sheet.canvas, (tick % count) * sheet.frameWidth, row * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, cx, bottom, k, flip)
  }

  private doll(ctx: CanvasRenderingContext2D, sheet: BakedSheet, anim: string, tick: number, cx: number, top: number, flip: boolean): void {
    const row = sheet.rows[anim] ?? 0
    const count = sheet.frames[anim] ?? 1
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const sx = (tick % count) * fw
    const x = Math.round(cx - fw / 2)
    if (!flip) {
      ctx.drawImage(sheet.canvas, sx, row * fh, fw, fh, x, top, fw, fh)
      return
    }
    ctx.save()
    ctx.translate(x + fw, top)
    ctx.scale(-1, 1)
    ctx.drawImage(sheet.canvas, sx, row * fh, fw, fh, 0, 0, fw, fh)
    ctx.restore()
  }

  private farTiles(phase: DayPhase): SceneTiles {
    let tl = this.far.get(phase)
    if (!tl) {
      tl = bakeScene('park', phase)
      this.far.set(phase, tl)
    }
    return tl
  }

  private seaTile(phase: DayPhase): HTMLCanvasElement {
    let c = this.sea.get(phase)
    if (c) return c
    c = createCanvas(240, GAME_HEIGHT - SEA_Y)
    const g = ctx2d(c)
    const top = phase === 'night' ? '#1e3a5f' : phase === 'dusk' ? '#4f6fa8' : '#38bdf8'
    const deep = phase === 'night' ? '#0b1a33' : phase === 'dusk' ? '#1e3a5f' : '#0e7490'
    const grad = g.createLinearGradient(0, 0, 0, c.height)
    grad.addColorStop(0, top)
    grad.addColorStop(1, deep)
    g.fillStyle = grad
    g.fillRect(0, 0, c.width, c.height)
    g.fillStyle = phase === 'night' ? 'rgba(147,197,253,0.35)' : 'rgba(224,242,254,0.8)'
    for (let x = 6; x < c.width; x += 37) g.fillRect(x, 4 + (x % 3) * 9, 10, 1)
    g.fillStyle = 'rgba(255,255,255,0.25)'
    g.fillRect(0, 0, c.width, 1)
    this.sea.set(phase, c)
    return c
  }

  private islandArt(): HTMLCanvasElement {
    if (this.island) return this.island
    const W = SAFARI.islandW
    const c = createCanvas(W, ISLAND_H)
    const g = ctx2d(c)
    const gy = GROUND_Y - (GAME_HEIGHT - ISLAND_H)
    // Arena, hierba y borde oscuro.
    g.fillStyle = '#a8804c'
    g.beginPath()
    g.ellipse(W / 2, gy + 10, W / 2, ISLAND_H - gy - 4, 0, Math.PI, 0)
    g.lineTo(W, ISLAND_H)
    g.lineTo(0, ISLAND_H)
    g.fill()
    g.fillStyle = '#d6b27a'
    g.fillRect(14, gy - 2, W - 28, ISLAND_H - gy)
    g.fillStyle = '#5a8f29'
    g.fillRect(36, gy - 6, W - 72, 9)
    g.fillStyle = '#6ea83a'
    g.fillRect(40, gy - 6, W - 80, 2)
    for (let x = 44; x < W - 44; x += 9) g.fillRect(x, gy - 8 - (x % 3), 1, 2)
    // Palmeras y helechos al fondo.
    for (const px0 of [70, 250, 520, 690]) {
      g.fillStyle = '#7c5a3a'
      g.fillRect(px0, gy - 40, 3, 36)
      g.fillStyle = '#3f7d20'
      g.fillRect(px0 - 12, gy - 42, 28, 4)
      g.fillRect(px0 - 6, gy - 46, 16, 4)
      g.fillRect(px0 - 16, gy - 38, 6, 3)
      g.fillRect(px0 + 13, gy - 38, 6, 3)
    }
    for (const fx of [150, 420, 610]) {
      g.fillStyle = '#2f6a1a'
      g.fillRect(fx, gy - 10, 12, 5)
      g.fillRect(fx + 3, gy - 14, 6, 4)
    }
    // Espuma en la orilla.
    g.fillStyle = 'rgba(255,255,255,0.7)'
    g.fillRect(2, ISLAND_H - 8, 12, 2)
    g.fillRect(W - 14, ISLAND_H - 8, 12, 2)
    this.island = c
    return c
  }

  private roverArt(frame: number, lights: boolean): HTMLCanvasElement {
    const i = frame + (lights ? 2 : 0)
    let c = this.rover[i]
    if (!c) {
      c = roverSprite(frame, lights)
      this.rover[i] = c
    }
    return c
  }

  private beamArt(): HTMLCanvasElement {
    if (!this.beam) this.beam = headlightBeam()
    return this.beam
  }
}

function bridge(ctx: CanvasRenderingContext2D, x0: number, x1: number): void {
  const a = Math.round(x0)
  const b = Math.round(x1)
  fill(ctx, a, BRIDGE_Y, b - a, 7, '#8b6a43')
  fill(ctx, a, BRIDGE_Y, b - a, 1, '#b08a5a')
  for (let x = a; x < b; x += 10) fill(ctx, x, BRIDGE_Y + 1, 1, 6, '#6b4f2f')
  for (let x = a + 10; x < b; x += 50) fill(ctx, x, BRIDGE_Y + 7, 3, GAME_HEIGHT - BRIDGE_Y - 7, '#5b4630')
  fill(ctx, a, BRIDGE_Y - 8, b - a, 1, '#6b4f2f')
  for (let x = a + 4; x < b; x += 24) fill(ctx, x, BRIDGE_Y - 8, 2, 8, '#6b4f2f')
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, color: string): void {
  const r = Math.max(0, Math.min(1, ratio))
  fill(ctx, x - 1, y - 1, w + 2, 5, OUTLINE)
  fill(ctx, x, y, w, 3, '#1a2421')
  fill(ctx, x, y, Math.round(w * r), 3, color)
}

/** Marca pequeña de la tarea sobre la cabeza: comida, cruz, destello o probeta. */
function taskMark(ctx: CanvasRenderingContext2D, task: SafariTask, x: number, y: number, time: number, color: string): void {
  const bob = Math.floor(time * 3) % 2
  const yy = y - 6 - bob
  fill(ctx, x - 5, yy - 5, 11, 11, OUTLINE)
  fill(ctx, x - 4, yy - 4, 9, 9, '#f8fafc')
  switch (task) {
    case 'feed':
      fill(ctx, x - 2, yy - 2, 5, 4, '#16a34a')
      fill(ctx, x, yy - 3, 1, 6, '#15803d')
      break
    case 'checkup':
      fill(ctx, x - 3, yy, 7, 1, '#dc2626')
      fill(ctx, x, yy - 3, 1, 7, '#dc2626')
      break
    case 'photo':
      fill(ctx, x - 3, yy - 2, 7, 5, '#334155')
      fill(ctx, x - 1, yy - 1, 3, 3, Math.floor(time * 6) % 3 === 0 ? '#fef9c3' : '#94a3b8')
      break
    case 'sample':
      fill(ctx, x - 1, yy - 3, 3, 7, color)
      fill(ctx, x - 1, yy + 1, 3, 3, '#f59e0b')
      break
  }
}
