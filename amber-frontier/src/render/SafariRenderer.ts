import { GAME_HEIGHT, GROUND_Y, SAFARI } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { SafariSystem, TASK_OF, type IslandKind, type SafariTask } from '../game/park/SafariSystem'
import { SPECIALIST_COLOR } from '../game/SpecialistSystem'
import { SPECIES } from '../game/speciesCatalog'
import type { DayPhase } from '../game/world/DayNightSystem'
import { t, type TranslationKey } from '../i18n'
import { bakeScene, TILE_W, type SceneTiles } from './backgrounds/ProceduralBackgrounds'
import { FieldArt } from './FieldArt'
import { variantSheet } from './sprites/DinoVariants'
import { fill, oval } from './sprites/hdDraw'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import { OUTLINE, type BakedSheet } from './sprites/sheet'
import { SpecialistPaperDollCache } from './sprites/SpecialistPaperDollCache'
import { headlightBeam, roverSprite, ROVER_DOOR_Y, ROVER_SEATS, ROVER_W, submarineSprite, SUB_HULL_Y } from './sprites/VehicleArt'

const SPEC_FOOT = 61
/** Centro de la cabeza del especialista en su celda (para el casco de buceo). */
const HELMET_HEAD_Y = 20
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
  private water: HTMLCanvasElement | null = null
  private lab: HTMLCanvasElement | null = null
  private aviary: HTMLCanvasElement | null = null
  private mesh: HTMLCanvasElement | null = null
  private readonly subs: HTMLCanvasElement[] = []
  private labelIsland = -1
  private labelKind: IslandKind = 'mixed'
  private labelText = ''
  private labelW = 0

  draw(ctx: CanvasRenderingContext2D, w: GameWorld, dolls: SpecialistPaperDollCache, phase: DayPhase, bubbleHeart: HTMLCanvasElement, helmet: HTMLCanvasElement): void {
    const s = w.safari
    const width = ctx.canvas.width
    const cam = Math.round(s.camX)
    const span = SAFARI.islandW + SAFARI.bridgeW
    // Cielo y montañas lejanas (parallax lento) + mar.
    const tiles = this.farTiles(phase)
    const off = -Math.floor((cam * 0.1) % TILE_W) - (cam < 0 ? TILE_W : 0)
    for (let x = off; x < width; x += TILE_W) ctx.drawImage(tiles.far, 0, 0, TILE_W, GAME_HEIGHT, x, 0, TILE_W, GAME_HEIGHT)
    const sea = this.seaTile(phase)
    const soff = -Math.floor(((cam * 0.6) % sea.width + sea.width) % sea.width)
    for (let x = soff; x < width; x += sea.width) ctx.drawImage(sea, x, SEA_Y)

    // Islas y puentes visibles (las lagunas marinas se dibujan después, bajo el agua).
    const first = Math.max(0, Math.floor(cam / span) - 1)
    const isl = this.islandArt()
    for (let i = first; i <= first + 3; i++) {
      const x0 = SafariSystem.islandStart(i) - cam
      if (x0 > width) break
      const env = s.envAt(i)
      const bx0 = x0 + SAFARI.islandW - 40
      const bx1 = x0 + span + 40
      if (bx1 > 0 && bx0 < width) bridge(ctx, bx0, bx1)
      if (env === 'aquatic' || x0 + SAFARI.islandW <= 0) continue
      ctx.drawImage(isl, x0, GAME_HEIGHT - ISLAND_H)
      if (env === 'lab') ctx.drawImage(this.labArt(), x0 + 400, GROUND_Y - 78)
      if (env === 'aviary') ctx.drawImage(this.aviaryBack(), x0 + 190, GROUND_Y - 96)
    }
    for (let i = first; i <= first + 3; i++) {
      if (s.envAt(i) !== 'aquatic') continue
      const x0 = SafariSystem.islandStart(i) - cam - SAFARI.bridgeW / 2
      const x1 = x0 + span
      if (x0 > width || x1 < 0) continue
      this.underwater(ctx, x0, x1, cam, w.time)
    }

    // Dinosaurios (o puestos del laboratorio) de la isla actual.
    const night = phase === 'night'
    const env = s.env
    for (let k = 0; k < s.dinos.length; k++) {
      const d = s.dinos[k]
      if (!d) continue
      const cx = Math.round(d.x - cam)
      const attended = s.phase === 'tasks' && d.progress < 1
      let top: number
      if (d.station >= 0) {
        top = d.station === 0 ? this.drawPods(ctx, w, cx) : this.drawPantry(ctx, cx)
      } else {
        const sheet = variantSheet(d.species, false, 'normal', k === 1)
        const diet = SPECIES[d.species].diet
        let anim = d.happy > 0 ? 'roar' : attended ? 'eat' : 'idle'
        const k2 = Math.min(1, MAX_DINO_H / sheet.frameHeight)
        const h = Math.round(sheet.frameHeight * k2)
        let bottom = GROUND_Y + 2
        if (env === 'aquatic' || diet === 'swimmer') {
          // Nadando a media agua sobre el fondo marino.
          bottom = GROUND_Y - 14 + Math.round(Math.sin(w.time * 1.6 + k) * 3)
          if (!attended && d.happy <= 0) anim = 'walk'
        } else if (diet === 'flyer') {
          if (attended || d.happy > 0) {
            // Posado en su percha del aviario.
            fill(ctx, cx - 3, GROUND_Y - 10, 6, 12, '#7c5a3a')
            fill(ctx, cx - 16, GROUND_Y - 12, 32, 3, '#8b6a43')
            bottom = GROUND_Y - 10
          } else {
            bottom = GROUND_Y - 34 + Math.round(Math.sin(w.time * 2 + k) * 6)
            anim = 'walk'
          }
        } else {
          oval(ctx, cx, GROUND_Y + 2, Math.round(sheet.frameWidth * k2 * 0.36), 3, '#00000033')
        }
        this.sheet(ctx, sheet, anim, Math.floor(w.time * (anim === 'eat' ? 5 : anim === 'walk' ? 6 : 4) + k), cx, bottom, k2, d.dir === 1)
        top = bottom - h
      }
      if (s.phase === 'tasks' || d.progress > 0) {
        const bw = 60
        bar(ctx, cx - bw / 2, Math.max(30, top - 8), bw, d.progress, d.progress >= 1 ? '#4ade80' : '#fbbf24')
      }
      if (d.happy > 0 && d.station < 0) {
        ctx.globalAlpha = Math.min(1, d.happy)
        ctx.drawImage(bubbleHeart, cx - 6, Math.max(26, top - 24) - (Math.floor(w.time * 3) % 2))
        ctx.globalAlpha = 1
      }
    }
    // Malla del aviario por delante de los voladores.
    if (env === 'aviary') {
      const x0 = SafariSystem.islandStart(s.island) - cam
      ctx.globalAlpha = 0.5
      ctx.drawImage(this.aviaryMesh(), x0 + 190, GROUND_Y - 96)
      ctx.globalAlpha = 1
    }

    // Vehículo: Rover en tierra, submarino en las lagunas marinas.
    const rx = Math.round(s.roverX - cam)
    const left = rx - ROVER_W
    const frame = s.moving ? Math.floor(w.time * 8) % 2 : 0
    const sub = this.aquaticAt(s, s.roverX)
    const vTop = sub ? ROVER_TOP - 18 + Math.round(Math.sin(w.time * 1.5) * 2) : ROVER_TOP
    if (night && !sub && left + 228 < width) ctx.drawImage(this.beamArt(), left + 228, GROUND_Y - 24)
    const door = sub ? vTop + SUB_HULL_Y * 2 : vTop + ROVER_DOOR_Y * 2 + (frame === 1 ? 2 : 0)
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
    ctx.drawImage(sub ? this.subArt(frame) : this.roverArt(frame, night), left, vTop)
    if (sub) {
      for (let b = 0; b < 3; b++) {
        const tt = (w.time * 1.2 + b * 0.33) % 1
        fill(ctx, Math.round(left - 2 - tt * 10), Math.round(vTop + 64 - tt * 30), b === 0 ? 2 : 1, b === 0 ? 2 : 1, 'rgba(224,242,254,0.8)')
      }
    }
    for (let i = 0; i < s.members.length; i++) {
      const m = s.members[i]
      if (!m || m.inRover) continue
      const x = Math.round(m.x - cam)
      const anim = m.walking ? 'walk' : m.working ? 'work' : 'idle'
      const fps = anim === 'walk' ? 8 : anim === 'work' ? 6 : 3
      this.doll(ctx, dolls.sheetFor(m.id, w.team.member(m.id)), anim, Math.floor(w.time * fps + i), x, GROUND_Y - SPEC_FOOT, m.dir === -1)
      if (this.aquaticAt(s, m.x)) {
        // Traje de buceo: casco y burbujas.
        const hy = GROUND_Y - SPEC_FOOT + HELMET_HEAD_Y
        ctx.drawImage(helmet, Math.round(x - helmet.width / 2), Math.round(hy - helmet.height / 2))
        for (let b = 0; b < 3; b++) {
          const tt = (w.time * 0.9 + b * 0.37 + i * 0.21) % 1
          fill(ctx, Math.round(x + 6 + Math.sin(w.time * 3 + b * 2 + i) * 2), Math.round(hy - 18 - tt * 26), b === 0 ? 2 : 1, b === 0 ? 2 : 1, 'rgba(224,242,254,0.85)')
        }
      }
      if (m.working) taskMark(ctx, d0Station(s, m.target) ? 'lab' : TASK_OF[m.id], x, GROUND_Y - SPEC_FOOT - 2, w.time, SPECIALIST_COLOR[m.id])
    }

    // Cartel de la isla (texto creado solo al cambiar de isla).
    this.ensureLabel(s.island, s.kind)
    const lx = Math.round(SafariSystem.islandStart(s.island) + SAFARI.islandW - 70 - cam)
    if (s.hasDinos && lx > -100 && lx < width + 100) {
      const x = lx - this.labelW / 2
      fill(ctx, x - 1, 29, this.labelW + 2, 15, env === 'aquatic' ? '#38bdf8' : env === 'lab' ? '#a78bfa' : '#f59e0b')
      fill(ctx, x, 30, this.labelW, 13, 'rgba(26,28,44,0.88)')
      ctx.font = FONT
      ctx.fillStyle = '#fde68a'
      ctx.fillText(this.labelText, x + 5, 40)
    }
  }

  /** ¿Cae esta x del mundo dentro de una laguna marina (isla y medio puente a cada lado)? */
  private aquaticAt(s: SafariSystem, x: number): boolean {
    const span = SAFARI.islandW + SAFARI.bridgeW
    return s.envAt(Math.floor((x + SAFARI.bridgeW / 2) / span)) === 'aquatic'
  }

  /** Escenario submarino recortado a [x0, x1): agua, rayos de luz, fondo de arena y algas. */
  private underwater(ctx: CanvasRenderingContext2D, x0: number, x1: number, cam: number, time: number): void {
    const tile = this.waterTile()
    ctx.save()
    ctx.beginPath()
    ctx.rect(x0, 0, x1 - x0, GAME_HEIGHT)
    ctx.clip()
    const start = x0 - (((x0 + cam) % tile.width) + tile.width) % tile.width
    for (let x = start; x < x1; x += tile.width) ctx.drawImage(tile, x, 0)
    // Superficie ondulante y rayos de luz.
    for (let x = Math.floor(x0 / 8) * 8; x < x1; x += 8) fill(ctx, x, 27 + (Math.floor(time * 2 + x / 8) % 2), 5, 1, 'rgba(224,242,254,0.7)')
    ctx.restore()
    // Muelles en los bordes (donde se sube al submarino).
    for (const ex of [x0, x1]) {
      fill(ctx, Math.round(ex) - 8, BRIDGE_Y - 2, 16, 4, '#8b6a43')
      fill(ctx, Math.round(ex) - 7, BRIDGE_Y + 2, 2, GAME_HEIGHT - BRIDGE_Y, '#5b4630')
      fill(ctx, Math.round(ex) + 5, BRIDGE_Y + 2, 2, GAME_HEIGHT - BRIDGE_Y, '#5b4630')
    }
  }

  /** Cápsulas de la incubadora con los huevos de la cola (tamaño y brillo según su progreso). */
  private drawPods(ctx: CanvasRenderingContext2D, w: GameWorld, cx: number): number {
    const q = w.incubator.state.queue
    const top = GROUND_Y - 40
    for (let i = 0; i < 4; i++) {
      const x = cx - 46 + i * 24
      fill(ctx, x - 1, top - 1, 18, 42, OUTLINE)
      fill(ctx, x, top + 30, 16, 10, '#64748b')
      fill(ctx, x, top, 16, 30, 'rgba(165,243,252,0.35)')
      fill(ctx, x + 2, top + 2, 2, 24, 'rgba(255,255,255,0.45)')
      fill(ctx, x + 4, top + 33, 8, 2, i === 0 && q.length > 0 ? (Math.floor(w.time * 3) % 2 ? '#4ade80' : '#16a34a') : '#334155')
      const egg = q[i]
      if (!egg) continue
      const r = i === 0 ? w.incubator.currentRatio : 0
      const ew = 9 + Math.round(r * 3)
      const eh = 12 + Math.round(r * 5)
      const ex = x + 8 - Math.floor(ew / 2)
      const ey = top + 29 - eh
      const pulse = i === 0 && Math.floor(w.time * (w.incubator.focusing ? 6 : 2)) % 2 === 0
      fill(ctx, ex - 1, ey - 1, ew + 2, eh + 2, OUTLINE)
      fill(ctx, ex, ey, ew, eh, egg.amber ? '#f59e0b' : '#fef3c7')
      fill(ctx, ex + 1, ey + 2, 1, Math.max(2, eh - 5), '#ffffffaa')
      fill(ctx, ex + ew - 3, ey + eh - 4, 2, 2, egg.amber ? '#b45309' : '#d6b27a')
      if (pulse) {
        ctx.globalAlpha = 0.35
        fill(ctx, ex - 3, ey - 3, ew + 6, eh + 6, egg.amber ? '#fbbf24' : '#fde68a')
        ctx.globalAlpha = 1
      }
      if (r > 0.85) {
        // Grietas: ¡está a punto de eclosionar!
        fill(ctx, ex + 2, ey + 3, 1, 2, OUTLINE)
        fill(ctx, ex + 3, ey + 5, 2, 1, OUTLINE)
        fill(ctx, ex + ew - 3, ey + 4, 1, 2, OUTLINE)
      }
    }
    return top
  }

  /** Despensa del laboratorio: cajas de raciones y estantería. */
  private drawPantry(ctx: CanvasRenderingContext2D, cx: number): number {
    const top = GROUND_Y - 34
    fill(ctx, cx - 25, top - 1, 50, 35, OUTLINE)
    fill(ctx, cx - 24, top, 48, 34, '#8b6a43')
    for (let r = 0; r < 3; r++) fill(ctx, cx - 24, top + 10 + r * 11, 48, 1, '#5b4630')
    for (let k = 0; k < 4; k++) {
      fill(ctx, cx - 21 + k * 11, top + 3, 8, 6, k % 2 ? '#16a34a' : '#dc2626')
      fill(ctx, cx - 21 + k * 11, top + 14, 8, 6, k % 2 ? '#f59e0b' : '#60a5fa')
    }
    fill(ctx, cx - 30, GROUND_Y - 10, 12, 10, '#a16207')
    fill(ctx, cx + 20, GROUND_Y - 12, 14, 12, '#a16207')
    fill(ctx, cx + 22, GROUND_Y - 9, 10, 1, '#713f12')
    return top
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

  private waterTile(): HTMLCanvasElement {
    if (this.water) return this.water
    const c = createCanvas(240, GAME_HEIGHT)
    const g = ctx2d(c)
    const grad = g.createLinearGradient(0, 0, 0, GAME_HEIGHT)
    grad.addColorStop(0, '#0e7490')
    grad.addColorStop(0.5, '#155e75')
    grad.addColorStop(1, '#0c3b4f')
    g.fillStyle = grad
    g.fillRect(0, 26, c.width, GAME_HEIGHT - 26)
    g.fillStyle = 'rgba(165,243,252,0.08)'
    for (const x of [20, 110, 180]) {
      g.beginPath()
      g.moveTo(x, 26)
      g.lineTo(x + 18, 26)
      g.lineTo(x + 50, GROUND_Y)
      g.lineTo(x + 26, GROUND_Y)
      g.fill()
    }
    g.fillStyle = '#c2a46b'
    g.fillRect(0, GROUND_Y - 2, c.width, GAME_HEIGHT - GROUND_Y + 2)
    g.fillStyle = '#a8894f'
    for (let x = 3; x < c.width; x += 13) g.fillRect(x, GROUND_Y + 3 + (x % 4), 4, 1)
    for (const [x, h, col] of [[14, 26, '#15803d'], [60, 18, '#16a34a'], [132, 32, '#166534'], [200, 22, '#15803d']] as const) {
      for (let y = 0; y < h; y += 3) g.fillRect(x + ((y / 3) % 2 === 0 ? 0 : 2), GROUND_Y - 2 - y, 2, 3)
      g.fillStyle = col
    }
    g.fillStyle = '#f472b6'
    g.fillRect(92, GROUND_Y - 8, 3, 6)
    g.fillRect(89, GROUND_Y - 6, 9, 2)
    g.fillStyle = '#64748b'
    g.fillRect(160, GROUND_Y - 6, 12, 6)
    this.water = c
    return c
  }

  private labArt(): HTMLCanvasElement {
    if (this.lab) return this.lab
    const c = createCanvas(230, 80)
    const g = ctx2d(c)
    const f = (x: number, y: number, ww: number, h: number, col: string): void => {
      g.fillStyle = col
      g.fillRect(x, y, ww, h)
    }
    // Edificio con cúpula de cristal y antena.
    f(0, 30, 160, 48, OUTLINE)
    f(1, 31, 158, 46, '#e2e8f0')
    f(1, 31, 158, 4, '#94a3b8')
    f(1, 70, 158, 7, '#cbd5e1')
    g.fillStyle = OUTLINE
    g.beginPath()
    g.ellipse(80, 31, 44, 24, 0, Math.PI, 0)
    g.fill()
    g.fillStyle = 'rgba(165,243,252,0.85)'
    g.beginPath()
    g.ellipse(80, 31, 42, 22, 0, Math.PI, 0)
    g.fill()
    for (const x of [58, 80, 102]) f(x, 10, 1, 21, '#64748b')
    f(60, 14, 4, 2, '#ffffff')
    for (const x of [12, 120]) {
      f(x, 40, 28, 18, OUTLINE)
      f(x + 1, 41, 26, 16, '#7dd3fc')
      f(x + 3, 43, 6, 2, '#ffffffaa')
    }
    f(66, 46, 28, 32, OUTLINE)
    f(67, 47, 26, 31, '#475569')
    f(79, 47, 1, 31, OUTLINE)
    // Emblema de gota de ámbar.
    f(74, 36, 12, 9, OUTLINE)
    f(75, 37, 10, 7, '#f59e0b')
    f(77, 38, 3, 2, '#fde68a')
    // Antena y tanque de ADN.
    f(150, 0, 2, 30, '#64748b')
    f(146, 0, 10, 2, '#64748b')
    f(170, 44, 40, 34, OUTLINE)
    f(171, 45, 38, 32, '#334155')
    for (let k = 0; k < 4; k++) f(174 + k * 9, 50, 5, 22, ['#38bdf8', '#a78bfa', '#4ade80', '#f472b6'][k] ?? '#38bdf8')
    this.lab = c
    return c
  }

  private aviaryBack(): HTMLCanvasElement {
    if (this.aviary) return this.aviary
    const c = createCanvas(420, 100)
    const g = ctx2d(c)
    g.fillStyle = '#5b4630'
    for (const x of [0, 140, 280, 416]) g.fillRect(x, 6, 4, 94)
    g.fillStyle = '#7c5a3a'
    g.fillRect(0, 4, 420, 4)
    g.fillStyle = '#2f6a1a'
    for (const x of [60, 200, 340]) {
      g.fillRect(x, 70, 3, 30)
      g.fillRect(x - 10, 66, 22, 5)
    }
    this.aviary = c
    return c
  }

  private aviaryMesh(): HTMLCanvasElement {
    if (this.mesh) return this.mesh
    const c = createCanvas(420, 100)
    const g = ctx2d(c)
    g.fillStyle = 'rgba(226,232,240,0.55)'
    for (let x = 4; x < 420; x += 10) g.fillRect(x, 8, 1, 92)
    for (let y = 12; y < 100; y += 10) g.fillRect(4, y, 412, 1)
    this.mesh = c
    return c
  }

  private subArt(frame: number): HTMLCanvasElement {
    let c = this.subs[frame]
    if (!c) {
      c = submarineSprite(frame)
      this.subs[frame] = c
    }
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
function d0Station(s: SafariSystem, target: number): boolean {
  const d = s.dinos[target]
  return d !== undefined && d.station >= 0
}

function taskMark(ctx: CanvasRenderingContext2D, task: SafariTask | 'lab', x: number, y: number, time: number, color: string): void {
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
    case 'lab':
      fill(ctx, x - 2, yy - 3, 4, 7, '#fef3c7')
      fill(ctx, x - 1, yy - 1, 2, 3, '#f59e0b')
      break
  }
}
