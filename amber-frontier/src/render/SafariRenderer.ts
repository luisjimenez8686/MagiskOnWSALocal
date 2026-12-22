import { AMPHIBIAN, GAME_HEIGHT, GROUND_Y, SAFARI } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { SafariSystem, TASK_OF, type IslandKind, type SafariTask } from '../game/park/SafariSystem'
import { SPECIALIST_COLOR } from '../game/SpecialistSystem'
import { SPECIES, type SpeciesId } from '../game/speciesCatalog'
import type { DayPhase } from '../game/world/DayNightSystem'
import { t } from '../i18n'
import { bakeScene, TILE_W, type SceneTiles } from './backgrounds/ProceduralBackgrounds'
import { FieldArt } from './FieldArt'
import { clipPool, FOOTBRIDGE_H, footbridgeArt, poolArt, poolGlints, POOL_Y, wadeRipples, type PoolLayers } from './PoolArt'
import { drawPuddle } from './PuddleArt'
import { variantSheet } from './sprites/DinoVariants'
import { fill, oval } from './sprites/hdDraw'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import { OUTLINE, type BakedSheet } from './sprites/sheet'
import { SpecialistPaperDollCache } from './sprites/SpecialistPaperDollCache'
import { aviaryBackArt, aviaryFrontArt, AVIARY_H, EGG_H, EGG_W, eggArt, type EggLook, speciesScreenArt, LAB_H, labBuildingArt, podArt, PODS_W, POD_FLOOR, POD_GAP, POD_H, POD_W, SHED_H, shedArt } from './sprites/ParkBuildingArt'
import { FESTIVAL_COLORS, type FestivalId } from '../game/park/Sanctuary'
import { MOUNT_H, MOUNT_W, MUSEUM_H, viewfinder } from './SanctuaryArt'
import { ARCH_H, LANTERN_H, LANTERN_W, STATUE_H, STATUE_W } from './DecorArt'
import type { SanctuaryRenderer } from './SanctuaryRenderer'
import { headlightBeam, roverSprite, ROVER_DOOR_Y, ROVER_SEATS, ROVER_W, submarineSprite, SUB_HULL_Y } from './sprites/VehicleArt'

const SPEC_FOOT = 61
/** Centro de la cabeza del especialista en su celda (para el casco de buceo). */
const HELMET_HEAD_Y = 20
const MAX_DINO_H = 98
/** Línea del mar (px desde arriba de la franja). */
const SEA_Y = 100
/** (L2·8) Luces nocturnas. */
const WINDOW_LIT = '#fcd34d'
const SPOT = 'rgba(224,242,254,0.06)'
const ISLAND_H = GAME_HEIGHT - SEA_Y + 6
const BRIDGE_Y = GROUND_Y - 4
const ROVER_TOP = GROUND_Y + 2 - 100
/** Inicio de la cúpula del aviario dentro de la isla (cubre a los dos voladores). */
const AVIARY_X = 240
/** Alto del monitor de especie sobre cada cápsula. */
const HOLO_H = 32
const PHASE_INDEX: Readonly<Record<DayPhase, number>> = { dawn: 0, day: 1, dusk: 2, night: 3 }
const FONT = 'bold 10px "Courier New", monospace'
/** (L3·17) Inicio del gran salón del Museo dentro de su isla. */
const MUSEUM_X = 262
/** (L3·18) Escudo de la Cúpula sobre la isla. */
const SHIELD_W = 700
/** (L3·31) Puestos de las decoraciones dentro de la isla. */
const ARCH_X = 16
const STATUE_X = 495 - STATUE_W / 2
const LANTERN_X0 = 286
const LANTERN_X1 = 722
const SHIELD_H = 112

/**
 * Parque-safari en islas. Lee `w.safari` (nunca lo muta). Todo lo costoso se hornea una vez: mar por
 * fase, isla, Rover (2 fotogramas × luces) y haz de faros. Los carteles de texto se crean solo al
 * cambiar de isla o de idioma. Por frame solo hay drawImage/fillRect.
 */
export class SafariRenderer {
  /** Fotografía: sin barras de progreso. */
  clean = false
  private readonly sea = new Map<DayPhase, HTMLCanvasElement>()
  private readonly far = new Map<number, SceneTiles>()
  private island: HTMLCanvasElement | null = null
  private readonly rover: HTMLCanvasElement[] = []
  private beam: HTMLCanvasElement | null = null
  private water: HTMLCanvasElement | null = null
  private lab: HTMLCanvasElement | null = null
  private aviary: HTMLCanvasElement | null = null
  private mesh: HTMLCanvasElement | null = null
  private pod: HTMLCanvasElement | null = null
  private shed: HTMLCanvasElement | null = null
  private readonly eggs = new Map<EggLook, HTMLCanvasElement>()
  /** (L4·38) Poza de la ribera mixta y su pasarela. */
  private pool: PoolLayers | null = null
  private footbridge: HTMLCanvasElement | null = null
  private readonly holos = new Map<SpeciesId, HTMLCanvasElement>()
  private readonly subs: HTMLCanvasElement[] = []
  private labelIsland = -1
  private labelKind: IslandKind = 'mixed'
  private labelText = ''
  private labelW = 0

  draw(ctx: CanvasRenderingContext2D, w: GameWorld, dolls: SpecialistPaperDollCache, phase: DayPhase, bubbleHeart: HTMLCanvasElement, helmet: HTMLCanvasElement, sanct: SanctuaryRenderer): void {
    const s = w.safari
    const width = ctx.canvas.width
    const cam = Math.round(s.camX)
    const span = SAFARI.islandW + SAFARI.bridgeW
    // Cielo y montañas lejanas (parallax lento) + mar.
    const tiles = this.farTiles(phase, w.park.state.level)
    const off = -Math.floor((cam * 0.1) % TILE_W) - (cam < 0 ? TILE_W : 0)
    for (let x = off; x < width; x += TILE_W) ctx.drawImage(tiles.far, 0, 0, TILE_W, GAME_HEIGHT, x, 0, TILE_W, GAME_HEIGHT)
    // (L3·19) Tren del monorraíl sobre la viga del horizonte.
    sanct.drawTrain(ctx, w, phase)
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
      if (bx1 > 0 && bx0 < width) {
        bridge(ctx, bx0, bx1)
        // (L3·23) Banderines del festival en la baranda de cada puente.
        if (w.festival) pennants(ctx, bx0, bx1, w.festival)
      }
      if (env === 'aquatic' || x0 + SAFARI.islandW <= 0) continue
      ctx.drawImage(isl, x0, GAME_HEIGHT - ISLAND_H)
      if (env === 'lab') {
        ctx.drawImage(this.labArt(), x0 + 330, GROUND_Y - LAB_H + 2)
        // (L2·8) De noche se encienden las ventanas de la torre del laboratorio.
        if (phase === 'night') {
          for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) {
            if ((r + k * 2 + Math.floor(w.time * 0.05)) % 5 === 4) continue
            fill(ctx, x0 + 331 + k * 30, GROUND_Y + 2 - 83 + r * 24, 20, 13, WINDOW_LIT)
            fill(ctx, x0 + 332 + k * 30, GROUND_Y + 2 - 82 + r * 24, 5, 2, '#fffbeb')
          }
        }
      }
      if (env === 'shore') ctx.drawImage(this.poolLayers().back, x0 + AMPHIBIAN.safariPool[0], POOL_Y)
      if (env === 'aviary') ctx.drawImage(this.aviaryBack(), x0 + AVIARY_X, GROUND_Y - AVIARY_H + 4)
      // (L3·17) Museo de Esqueletos: gran salón con los esqueletos restaurados tras sus ventanales.
      if (env === 'museum') ctx.drawImage(sanct.hall(w.museumMask), x0 + MUSEUM_X, GROUND_Y + 2 - MUSEUM_H)
      // (L3·31) Decoraciones de la Tienda: arco en la isla del laboratorio, estatua en la primera isla
      // terrestre y faroles ámbar a ambos lados de todas.
      const decor = w.endgame.shop.decor
      if (decor !== 0) {
        const lit = phase === 'night' || phase === 'dusk'
        if (decor & 2 && env === 'lab') ctx.drawImage(sanct.decor('arch', false, lit), x0 + ARCH_X, GROUND_Y + 2 - ARCH_H)
        if (decor & 1 && s.isFirstLand(i)) ctx.drawImage(sanct.decor('statue', false, false), x0 + STATUE_X, GROUND_Y + 2 - STATUE_H)
        if (decor & 4) {
          const ln = sanct.decor('lanterns', false, lit)
          for (let k = 0; k < 2; k++) {
            const lx = x0 + (k === 0 ? LANTERN_X0 : LANTERN_X1)
            if (lit) {
              ctx.globalAlpha = 0.14 + 0.02 * Math.sin(w.time * 2 + k)
              oval(ctx, lx + LANTERN_W / 2, GROUND_Y + 2 - LANTERN_H + 16, 30, 24, '#fbbf24')
              ctx.globalAlpha = 0.26
              oval(ctx, lx + LANTERN_W / 2, GROUND_Y + 2 - LANTERN_H + 16, 16, 13, '#fde68a')
              ctx.globalAlpha = 1
            }
            ctx.drawImage(ln, lx, GROUND_Y + 2 - LANTERN_H)
          }
        }
      }
      // (L3·18) Faroles de la Cúpula en cada isla (y su escudo cálido con mal tiempo).
      if (w.park.state.dome) {
        const lamp = sanct.lamp()
        const lt = GROUND_Y + 2 - lamp.height
        ctx.drawImage(lamp, x0 + 36, lt)
        ctx.drawImage(lamp, x0 + SAFARI.islandW - 48, lt)
        if (w.harshWeather) {
          sanct.lampGlow(ctx, x0 + 36, lt, w.time)
          sanct.lampGlow(ctx, x0 + SAFARI.islandW - 48, lt, w.time)
          ctx.globalAlpha = 0.6 + 0.15 * Math.sin(w.time * 1.4)
          ctx.drawImage(sanct.shield(SHIELD_W, SHIELD_H), x0 + (SAFARI.islandW - SHIELD_W) / 2, GROUND_Y + 2 - SHIELD_H)
          ctx.globalAlpha = 1
        }
      }
    }
    for (let i = first; i <= first + 3; i++) {
      if (s.envAt(i) !== 'aquatic') continue
      const x0 = SafariSystem.islandStart(i) - cam - SAFARI.bridgeW / 2
      const x1 = x0 + span
      if (x0 > width || x1 < 0) continue
      this.underwater(ctx, x0, x1, cam, w.time)
      // (L2·8) Focos submarinos de la laguna de noche.
      if (phase === 'night') {
        ctx.fillStyle = SPOT
        for (let k = 0; k < 3; k++) {
          const sx = Math.round(x0 + (x1 - x0) * (0.25 + k * 0.25) + Math.sin(w.time * 0.5 + k) * 10)
          for (let j = 0; j < 9; j++) ctx.fillRect(sx - 3 - j * 2, 32 + j * 10, 6 + j * 4, 10)
        }
        // (L3·45) Senda de luna sobre la superficie: rayitas que titilan, más anchas cuanto más cerca.
        if (!w.lowPower) {
          const mx = Math.round(x0 + (x1 - x0) * 0.62)
          ctx.fillStyle = '#fefce8'
          for (let j = 0; j < 9; j++) {
            const tw = Math.sin(w.time * 1.8 + j * 2.1)
            if (tw < -0.35) continue
            ctx.globalAlpha = 0.35 + tw * 0.3
            const len = 4 + j * 2
            ctx.fillRect(mx - (len >> 1) + Math.round(Math.sin(w.time * 0.9 + j) * 3), 29 + j, len, 1)
          }
          ctx.globalAlpha = 1
        }
      }
    }

    // Dinosaurios (o puestos del laboratorio) de la isla actual.
    const night = phase === 'night'
    const env = s.env
    let panoTop = -1
    for (let k = 0; k < s.dinos.length; k++) {
      const d = s.dinos[k]
      if (!d) continue
      const cx = Math.round(d.x - cam + (env === 'shore' ? SafariSystem.shoreShift(d) : 0))
      const attended = s.phase === 'tasks' && d.progress < 1
      let top: number
      if (d.station >= 2) {
        // (L3·17) Esqueleto montado al aire libre en la plaza del Museo.
        top = GROUND_Y + 2 - MOUNT_H
        ctx.drawImage(sanct.mount(w.museumMask, d.station - 2), cx - MOUNT_W / 2, top)
      } else if (d.station >= 0) {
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
            fill(ctx, cx - 2, GROUND_Y - 32, 5, 34, OUTLINE)
            fill(ctx, cx - 1, GROUND_Y - 32, 3, 34, '#7c5a3a')
            fill(ctx, cx - 20, GROUND_Y - 34, 41, 4, OUTLINE)
            fill(ctx, cx - 19, GROUND_Y - 33, 39, 2, '#a07a44')
            bottom = GROUND_Y - 33
          } else {
            bottom = GROUND_Y - 34 + Math.round(Math.sin(w.time * 2 + k) * 6)
            anim = 'walk'
          }
        } else if (env === 'shore') {
          // (L4·38) Ribera mixta: camina por la piedra y se mete en la poza.
          const sink = Math.round(SafariSystem.shoreSink(d))
          bottom += sink
          if (sink === 0) oval(ctx, cx, GROUND_Y + 2, Math.round(sheet.frameWidth * k2 * 0.36), 3, '#00000033')
          if (d.wade > 0 && d.wade < 1 && d.happy <= 0) anim = 'walk'
        } else {
          oval(ctx, cx, GROUND_Y + 2, Math.round(sheet.frameWidth * k2 * 0.36), 3, '#00000033')
          // (L3·34) Pausa visual: beben mientras descansas la vista.
          if (w.eyeBreak.active && !attended && d.happy <= 0) {
            anim = 'drink'
            drawPuddle(ctx, Math.round(cx + d.dir * sheet.frameWidth * k2 * 0.34), GROUND_Y + 3, w.time)
          }
        }
        const tick = Math.floor(w.time * (anim === 'eat' ? 5 : anim === 'walk' ? 6 : 4) + k)
        if (env === 'shore' && bottom > GROUND_Y + 2) {
          const px0 = SafariSystem.islandStart(s.island) + AMPHIBIAN.safariPool[0] - cam
          clipPool(ctx, px0, px0 + AMPHIBIAN.safariPool[1] - AMPHIBIAN.safariPool[0])
          this.sheet(ctx, sheet, anim, tick, cx, bottom, k2, d.dir === -1)
          ctx.restore()
          wadeRipples(ctx, cx, sheet.frameWidth * k2 * 0.36, w.time + k, false)
        } else this.sheet(ctx, sheet, anim, tick, cx, bottom, k2, d.dir === (env === 'shore' && !attended && d.wade > 0 ? -1 : 1))
        top = bottom - h
      }
      if (k === s.panoTarget) panoTop = top
      if (!this.clean && (s.phase === 'tasks' || d.progress > 0)) {
        const bw = 60
        bar(ctx, cx - bw / 2, Math.max(30, top - 8), bw, d.progress, d.progress >= 1 ? '#4ade80' : '#fbbf24')
      }
      if (d.happy > 0 && d.station < 0) {
        ctx.globalAlpha = Math.min(1, d.happy)
        ctx.drawImage(bubbleHeart, cx - 6, Math.max(26, top - 24) - (Math.floor(w.time * 3) % 2))
        ctx.globalAlpha = 1
      }
    }
    if (env === 'shore') {
      const x0 = SafariSystem.islandStart(s.island) - cam + AMPHIBIAN.safariPool[0]
      const span0 = AMPHIBIAN.safariPool[1] - AMPHIBIAN.safariPool[0]
      ctx.drawImage(this.poolLayers().front, x0, POOL_Y)
      poolGlints(ctx, x0, span0, w.time)
      if (!this.footbridge) this.footbridge = footbridgeArt(span0 + 44)
      ctx.drawImage(this.footbridge, x0 - 22, GAME_HEIGHT - FOOTBRIDGE_H)
    }
    // (L3·21) Visor de la parada panorámica: encuadre, piloto REC y destello al disparar.
    const pd = s.panoLeft > 0 ? s.dinos[s.panoTarget] : undefined
    if (pd && panoTop >= 0) {
      const cx = Math.round(pd.x - cam)
      const half = 50 - Math.round(Math.min(1, s.panoLeft) * 8)
      const y0 = Math.max(18, panoTop - 8)
      viewfinder(ctx, cx - half, y0, cx + half, GROUND_Y + 6, 10)
      fill(ctx, cx - 2, Math.round((y0 + GROUND_Y) / 2) - 2, 5, 1, '#fef3c7')
      fill(ctx, cx, Math.round((y0 + GROUND_Y) / 2) - 4, 1, 5, '#fef3c7')
      if (Math.floor(w.time * 3) % 2 === 0) fill(ctx, cx - half + 5, y0 + 5, 4, 4, '#ef4444')
      for (let st = 0; st < 3; st++) fill(ctx, cx + half - 20 + st * 6, y0 + 5, 4, 4, '#fde047')
    }
    // Malla del aviario por delante de los voladores.
    if (env === 'aviary') {
      const x0 = SafariSystem.islandStart(s.island) - cam
      ctx.drawImage(this.aviaryMesh(), x0 + AVIARY_X, GROUND_Y - AVIARY_H + 4)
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
      this.doll(ctx, dolls.sheetFor(m.id, w.team.member(m.id), w.wardrobe[m.id]), 'idle', 0, left + sx * 2 + 2, door + 30 - SPEC_FOOT - 3, false)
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
      this.doll(ctx, dolls.sheetFor(m.id, w.team.member(m.id), w.wardrobe[m.id]), anim, Math.floor(w.time * fps + i), x, GROUND_Y - SPEC_FOOT, m.dir === -1)
      if (this.aquaticAt(s, m.x)) {
        // Traje de buceo: casco y burbujas.
        const hy = GROUND_Y - SPEC_FOOT + HELMET_HEAD_Y
        ctx.drawImage(helmet, Math.round(x - helmet.width / 2), Math.round(hy - helmet.height / 2))
        for (let b = 0; b < 3; b++) {
          const tt = (w.time * 0.9 + b * 0.37 + i * 0.21) % 1
          fill(ctx, Math.round(x + 6 + Math.sin(w.time * 3 + b * 2 + i) * 2), Math.round(hy - 18 - tt * 26), b === 0 ? 2 : 1, b === 0 ? 2 : 1, 'rgba(224,242,254,0.85)')
        }
      }
      if (m.working) taskMark(ctx, d0Station(s, m.target) ? (env === 'museum' ? 'museum' : 'lab') : TASK_OF[m.id], x, GROUND_Y - SPEC_FOOT - 2, w.time, SPECIALIST_COLOR[m.id])
    }

    // Cartel de la isla (texto creado solo al cambiar de isla).
    this.ensureLabel(s.island, s.kind)
    const lx = Math.round(SafariSystem.islandStart(s.island) + SAFARI.islandW - 70 - cam)
    if (s.hasDinos && lx > -100 && lx < width + 100) {
      const x = lx - this.labelW / 2
      fill(ctx, x - 1, 29, this.labelW + 2, 15, env === 'aquatic' ? '#38bdf8' : env === 'shore' ? '#34d399' : env === 'lab' ? '#a78bfa' : env === 'museum' ? '#e9dfc7' : '#f59e0b')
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

  /** Bahía de incubación: 4 cápsulas con los huevos de la cola y el holograma de cada especie. */
  private drawPods(ctx: CanvasRenderingContext2D, w: GameWorld, cx: number): number {
    const q = w.incubator.state.queue
    const pod = this.podArt()
    const left = Math.round(cx - PODS_W / 2)
    const top = GROUND_Y + 2 - POD_H
    // Plataforma.
    fill(ctx, left - 6, GROUND_Y - 3, PODS_W + 12, 5, OUTLINE)
    fill(ctx, left - 5, GROUND_Y - 2, PODS_W + 10, 3, '#94a3b8')
    for (let i = 0; i < 4; i++) {
      const x = left + i * (POD_W + POD_GAP)
      const egg = q[i]
      const first = i === 0 && egg !== undefined
      // Resplandor de la lámpara térmica sobre el huevo que se incuba.
      if (first) {
        ctx.globalAlpha = 0.18 + (Math.floor(w.time * (w.incubator.focusing ? 6 : 2)) % 2) * 0.1
        fill(ctx, x + 5, top + 3, POD_W - 10, POD_FLOOR - 6, '#fb923c')
        ctx.globalAlpha = 1
      }
      if (egg) {
        const r = first ? w.incubator.currentRatio : 0
        const k = 1 + r * 0.25
        const ew = Math.round(EGG_W * k)
        const eh = Math.round(EGG_H * k)
        // Tambaleo al estar a punto de eclosionar.
        const wob = first && r > 0.85 ? (Math.floor(w.time * 8) % 2 ? 1 : -1) : 0
        const ex = x + Math.round((POD_W - ew) / 2) + wob
        const ey = top + POD_FLOOR - 2 - eh
        ctx.drawImage(this.eggArt(egg.amber ? 'amber' : SPECIES[egg.species].diet), ex, ey, ew, eh)
        if (egg.amber || egg.rare) {
          const tw = Math.floor(w.time * 3 + i) % 3
          fill(ctx, ex + ew - 2 + tw, ey + 2, 1, 3, '#fffbeb')
          fill(ctx, ex + ew - 3 + tw, ey + 3, 3, 1, '#fffbeb')
        }
        if (first && r > 0.85) {
          fill(ctx, ex + 4, ey + 5, 1, 3, OUTLINE)
          fill(ctx, ex + 5, ey + 8, 3, 1, OUTLINE)
          fill(ctx, ex + ew - 5, ey + 6, 1, 3, OUTLINE)
        }
        // Monitor con la especie sobre la cápsula.
        const holo = this.holoArt(egg.species)
        ctx.drawImage(holo, x + Math.round((POD_W - holo.width) / 2), top - holo.height + 2)
      }
      ctx.drawImage(pod, x, top)
      // Piloto: verde incubando, ámbar en espera, gris vacía.
      fill(ctx, x + POD_W / 2 - 3, top + POD_FLOOR + 5, 6, 2, first ? (Math.floor(w.time * 3) % 2 ? '#4ade80' : '#16a34a') : egg ? '#f59e0b' : '#334155')
      if (first) bar(ctx, x + 3, top + POD_H + 2 - 1, POD_W - 6, w.incubator.currentRatio, '#4ade80')
    }
    return top - HOLO_H - 4
  }

  /** Despensa: cobertizo con estantes de raciones. */
  private drawPantry(ctx: CanvasRenderingContext2D, cx: number): number {
    const shed = this.shedArt()
    const top = GROUND_Y + 2 - SHED_H
    ctx.drawImage(shed, Math.round(cx - 40), top)
    return top
  }

  private poolLayers(): PoolLayers {
    this.pool ??= poolArt(AMPHIBIAN.safariPool[1] - AMPHIBIAN.safariPool[0], true, 5)
    return this.pool
  }

  private podArt(): HTMLCanvasElement {
    if (!this.pod) this.pod = podArt()
    return this.pod
  }

  private shedArt(): HTMLCanvasElement {
    if (!this.shed) this.shed = shedArt()
    return this.shed
  }

  private eggArt(look: EggLook): HTMLCanvasElement {
    let c = this.eggs.get(look)
    if (!c) {
      c = eggArt(look)
      this.eggs.set(look, c)
    }
    return c
  }

  private holoArt(id: SpeciesId): HTMLCanvasElement {
    let c = this.holos.get(id)
    if (!c) {
      c = speciesScreenArt(variantSheet(id, false, 'normal', false), POD_W + 2, HOLO_H)
      this.holos.set(id, c)
    }
    return c
  }

  private ensureLabel(island: number, kind: IslandKind): void {
    if (island === this.labelIsland && kind === this.labelKind && this.labelText !== '') return
    this.labelIsland = island
    this.labelKind = kind
    this.labelText = t('safari.island', { n: island + 1, kind: t(`safari.kind.${kind}`) })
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

  /** Cielo y horizonte del santuario: se hornea por (fase, nivel del parque). */
  private farTiles(phase: DayPhase, level: number): SceneTiles {
    const key = level * 8 + PHASE_INDEX[phase]
    let tl = this.far.get(key)
    if (!tl) {
      tl = bakeScene('park', phase, level)
      this.far.set(key, tl)
    }
    return tl
  }

  private seaTile(phase: DayPhase): HTMLCanvasElement {
    let c = this.sea.get(phase)
    if (c) return c
    c = createCanvas(240, GAME_HEIGHT - SEA_Y)
    const g = ctx2d(c)
    const top = phase === 'night' ? '#1e3a5f' : phase === 'dusk' ? '#4f6fa8' : phase === 'dawn' ? '#7cc4f0' : '#38bdf8'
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
    if (!this.lab) this.lab = labBuildingArt()
    return this.lab
  }

  private aviaryBack(): HTMLCanvasElement {
    if (!this.aviary) this.aviary = aviaryBackArt()
    return this.aviary
  }

  private aviaryMesh(): HTMLCanvasElement {
    if (!this.mesh) this.mesh = aviaryFrontArt()
    return this.mesh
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

/** (L3·23) Banderines del festival a lo largo de la baranda del puente (solo fillRect). */
function pennants(ctx: CanvasRenderingContext2D, x0: number, x1: number, fest: FestivalId): void {
  const cols = FESTIVAL_COLORS[fest]
  const a = Math.round(x0)
  const b = Math.round(x1)
  const y = BRIDGE_Y - 8
  for (let x = a + 6, k = 0; x < b - 4; x += 9, k++) {
    const sag = Math.round(Math.sin(((x - a) % 54) / 54 * Math.PI) * 2)
    const c = cols[k % 3] ?? '#fde68a'
    fill(ctx, x - 2, y + 1 + sag, 5, 1, c)
    fill(ctx, x - 1, y + 2 + sag, 3, 1, c)
    fill(ctx, x, y + 3 + sag, 1, 1, c)
  }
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

function taskMark(ctx: CanvasRenderingContext2D, task: SafariTask | 'lab' | 'museum', x: number, y: number, time: number, color: string): void {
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
    case 'repair':
      // Llave inglesa.
      fill(ctx, x - 1, yy - 1, 2, 5, '#64748b')
      fill(ctx, x - 3, yy - 3, 2, 3, '#64748b')
      fill(ctx, x + 2, yy - 3, 2, 3, '#64748b')
      fill(ctx, x - 2, yy - 1, 5, 1, '#64748b')
      break
    case 'sample':
      fill(ctx, x - 1, yy - 3, 3, 7, color)
      fill(ctx, x - 1, yy + 1, 3, 3, '#f59e0b')
      break
    case 'museum':
      // Hueso: la visita guiada al esqueleto.
      fill(ctx, x - 3, yy, 7, 1, '#a8875a')
      fill(ctx, x - 4, yy - 1, 2, 3, '#a8875a')
      fill(ctx, x + 3, yy - 1, 2, 3, '#a8875a')
      break
    case 'lab':
      fill(ctx, x - 2, yy - 3, 4, 7, '#fef3c7')
      fill(ctx, x - 1, yy - 1, 2, 3, '#f59e0b')
      break
  }
}
