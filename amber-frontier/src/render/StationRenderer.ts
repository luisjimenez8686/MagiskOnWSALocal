import { digLayer, FIELD_STATIONS, GROUND_Y, SKY_FADE, type FieldStationType } from '../game/config'
import { chargeTime, telegraphs, type ExpeditionSystem, type TrailEvent } from '../game/ExpeditionSystem'
import type { SpeciesId } from '../game/speciesCatalog'
import { t, type TranslationKey } from '../i18n'
import { besideKeys, inRow } from './groundRow'
import { HazardArt } from './HazardArt'
import { iconCanvas } from './IconArt'
import { viewWidth } from './screen'
import type { SceneLight } from './SceneLight'
import { drawYoung, youngCenter, youngHeight } from './StalkRenderer'
import { FossilSiteArt, SITE_SINK, type SiteCrack } from './sprites/FossilSiteArt'
import { fill, oval } from './sprites/hdDraw'
import { OUTLINE } from './sprites/sheet'

/**
 * Estaciones de campo de la expedición: yacimientos que se abren, encuadre de las fotos, peligro del entorno y sus
 * barras. Solo lee el estado; lo que se suaviza aquí (fuerza del peligro, destello de la foto) es de presentación.
 */
const LABEL: Readonly<Record<FieldStationType, TranslationKey>> = {
  excavation: 'field.bar.excavation',
  safari: 'field.bar.safari',
  rescue: 'field.bar.rescue',
  apex_milestone: 'field.bar.rescue',
}
const LABEL_FONT = 'bold 8px "Courier New", monospace'
/** Cuánto crece y mengua por segundo el peligro que se ve, y lo que queda de él con el rescate casi hecho. */
const HAZARD_UP = 0.7
const HAZARD_DOWN = 1.5
const HAZARD_FLOOR = 0.22
/** Px antes de llegar a los que empieza a notarse. */
const HAZARD_REACH = 330
/** Segundos en los que la veta dorada aparece y se apaga. */
const VEIN_FADE = 0.45
/** (L5·23) Segundos que sube el corazón sobre la cría al verse libre. */
const CUB_HEART = 1.6
/** Px antes de asomar en los que se hornea lo que viene. */
const AHEAD_BAKE = 320

/** Color de la barra en cada capa del yacimiento. */
const SITE_BAR = ['#e7b765', '#f59e0b', '#fb923c'] as const

export class StationRenderer {
  private readonly sites = new FossilSiteArt()
  private readonly hazards: HazardArt
  private hazard = 0
  /** Lo que sujeta al animal de un rescate: se ve ya de lejos, antes de que se note el peligro. */
  private trap = 1
  private hazardBiome = ''
  private bakeRest = 0

  constructor(private readonly light: SceneLight) {
    this.hazards = new HazardArt(light)
  }

  /** ¿El objetivo en curso es de una estación de campo (y no un dinosaurio al que contener en la Arena)? */
  static field(e: TrailEvent): boolean {
    return e.kind === 'encounter' && e.station !== 'containment' && !e.fever
  }

  /** Una vez por frame: hornea por adelantado (a ratos) y mueve la fuerza del peligro hacia la que toca. */
  step(exp: ExpeditionSystem, dt: number): void {
    const e = exp.event
    if (this.hazardBiome !== exp.biome) {
      this.hazardBiome = exp.biome
      this.hazard = 0
    }
    if (exp.digging && this.bakeRest-- <= 0) {
      this.bakeRest = this.sites.warm(exp.biome, exp.queue, exp.isBossWave ? 1 : exp.queue.length, exp.isBossWave) ? 30 : 2
    }
    const on = exp.hasEvent && StationRenderer.field(e) && (e.station === 'rescue' || e.station === 'apex_milestone')
    // De camino, el peligro crece conforme se acerca el equipo.
    const near = e.active ? 1 : Math.max(0, 1 - exp.groundAhead / HAZARD_REACH)
    const goal = !on ? 0 : e.subdue >= 0 ? 0 : (HAZARD_FLOOR + (1 - HAZARD_FLOOR) * Math.min(1, e.hp / e.maxHp)) * near
    this.hazard = goal > this.hazard ? Math.min(goal, this.hazard + HAZARD_UP * dt) : Math.max(goal, this.hazard - HAZARD_DOWN * dt)
    this.trap = !on || !e.active ? 1 : Math.max(goal, this.trap - HAZARD_DOWN * dt)
  }

  // ---------------------------------------------------------------- yacimientos

  /** Yacimiento en curso. Devuelve la altura (px de la franja) del centro del hueco. */
  drawSite(ctx: CanvasRenderingContext2D, exp: ExpeditionSystem, e: TrailEvent, time: number): number {
    const f = this.sites.size(e.boss)
    const done = e.subdue >= 0
    const left = e.hp / e.maxHp
    const crack: SiteCrack = done ? 3 : digLayer(left)
    const sub = done ? e.subdue / e.outro : 1
    // Cada golpe del pico hace vibrar el bloque un píxel.
    const shiver = !done && e.hitFlash > 0 ? (Math.floor(time * 30) % 2 === 0 ? 1 : -1) : 0
    const x = Math.round(e.x) + shiver
    const base = GROUND_Y + SITE_SINK
    const cy = base - Math.round(f.tall * 0.46)
    ctx.globalAlpha = exp.siteFade
    if (e.elite || e.boss) {
      const a = ctx.globalAlpha
      ctx.globalAlpha = a * (0.3 + 0.12 * Math.sin(time * 3)) * sub
      oval(ctx, x, GROUND_Y + 1, Math.round(f.half * 1.12), 5, '#fbbf24')
      ctx.globalAlpha = a
    }
    ctx.drawImage(this.light.of(this.sites.cell(exp.biome, e.species, e.boss, crack)), x - f.cx, base - f.h)
    if (e.vein > 0 && !e.golden) this.drawVein(ctx, e, x, base, time)
    if (done) this.drawReveal(ctx, x, cy, f.half, sub)
    ctx.globalAlpha = 1
    return cy
  }

  /** Lo ya excavado: el fósil al aire, hasta que se levanta el campamento. */
  drawDug(ctx: CanvasRenderingContext2D, exp: ExpeditionSystem): void {
    for (const d of exp.dug) {
      if (!d.active) continue
      const f = this.sites.size(d.boss)
      ctx.globalAlpha = Math.max(0, d.fade)
      ctx.drawImage(this.light.of(this.sites.cell(exp.biome, d.species, d.boss, 3)), Math.round(d.x) - f.cx, GROUND_Y + SITE_SINK - f.h)
    }
    ctx.globalAlpha = 1
  }

  /** Yacimiento que espera su turno, tal como se encontró. */
  drawWaitingSite(ctx: CanvasRenderingContext2D, exp: ExpeditionSystem, id: SpeciesId, x: number): number {
    const f = this.sites.size(false)
    const base = GROUND_Y + SITE_SINK
    ctx.globalAlpha = exp.siteFade
    ctx.drawImage(this.light.of(this.sites.cell(exp.biome, id, false, 0)), x - f.cx, base - f.h)
    ctx.globalAlpha = 1
    return base - f.tall
  }

  /** Yacimientos de la estación siguiente, vistos de camino: los mismos y en el mismo sitio en el que luego se excavan. */
  drawAhead(ctx: CanvasRenderingContext2D, exp: ExpeditionSystem, width: number): void {
    const a = exp.ahead
    const f = this.sites.size(a.boss)
    const gap = FIELD_STATIONS.siteGap * exp.gapScale
    if (a.x - f.half < width + AHEAD_BAKE && this.bakeRest-- <= 0) this.bakeRest = this.sites.warm(exp.biome, a.species, a.n, a.boss) ? 30 : 2
    ctx.globalAlpha = a.fade
    for (let k = a.n - 1; k >= 0; k--) {
      const id = a.species[k]
      const x = Math.round(a.x + k * gap)
      if (id === undefined || x - f.half > width + 20) continue
      if (a.boss || a.elite[k]) {
        ctx.globalAlpha = a.fade * 0.36
        oval(ctx, x, GROUND_Y + 1, Math.round(f.half * 1.12), 5, '#fbbf24')
        ctx.globalAlpha = a.fade
      }
      ctx.drawImage(this.light.of(this.sites.cell(exp.biome, id, a.boss, 0)), x - f.cx, GROUND_Y + SITE_SINK - f.h)
    }
    ctx.globalAlpha = 1
  }

  private drawVein(ctx: CanvasRenderingContext2D, e: TrailEvent, x: number, base: number, time: number): void {
    const f = this.sites.size(e.boss)
    const v = this.sites.vein(e.boss)
    const total = FIELD_STATIONS.vein.seconds
    const i = Math.floor(time * 9) % v.n
    ctx.globalAlpha = Math.max(0, Math.min(1, e.vein / VEIN_FADE, (total - e.vein) / VEIN_FADE))
    ctx.drawImage(v.img, i * v.w, 0, v.w, v.h, x + f.veinX, base + f.veinY, v.w, v.h)
    // Cuatro puntas que se abren y se cierran: «esto se puede tocar».
    const cx = x + f.veinX + v.w / 2
    const cy = base + f.veinY + v.h / 2
    const r = Math.round(v.w * 0.5 + Math.sin(time * 6) * 2)
    for (let k = 0; k < 4; k++) {
      const sx = k & 1 ? 1 : -1
      const sy = k & 2 ? 1 : -1
      const px = Math.round(cx + sx * r)
      const py = Math.round(cy + sy * r * 0.72)
      fill(ctx, sx > 0 ? px - 4 : px, py, 5, 1, '#fff7cc')
      fill(ctx, px, sy > 0 ? py - 4 : py, 1, 5, '#fff7cc')
    }
    ctx.globalAlpha = 1
  }

  /** Destello ámbar que descubre el fósil: un anillo que se abre y rayos cortos. */
  private drawReveal(ctx: CanvasRenderingContext2D, x: number, cy: number, half: number, sub: number): void {
    const u = 1 - sub
    if (u < 0.55) {
      const a = 1 - u / 0.55
      ctx.globalAlpha = a * 0.55
      oval(ctx, x, cy, Math.round(half * (0.5 + u * 1.3)), Math.round(half * (0.32 + u * 0.7)), '#fbbf24')
      ctx.globalAlpha = a * 0.7
      oval(ctx, x, cy, Math.round(half * (0.28 + u)), Math.round(half * (0.18 + u * 0.5)), '#fff3c4')
    }
    ctx.globalAlpha = Math.max(0, 1 - u * 1.15)
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3
      const d = half * (0.55 + u * 0.9)
      const px = Math.round(x + Math.cos(a) * d)
      const py = Math.max(SKY_FADE + 2, Math.round(cy + Math.sin(a) * d * 0.62))
      const s = i % 2 === 0 ? 3 : 2
      fill(ctx, px - (s >> 1), py, s, 1, '#fff7cc')
      fill(ctx, px, py - (s >> 1), 1, s, '#fbbf24')
    }
  }

  // ---------------------------------------------------------------- safari

  /** Encuadre de la cámara alrededor de una pose que merece la foto. */
  drawFrame(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, left: number, time: number): void {
    const pulse = Math.round(Math.sin(time * 7) * 1.5)
    const x0 = Math.round(x - w / 2) - 5 - pulse
    const x1 = Math.round(x + w / 2) + 5 + pulse
    const y0 = Math.max(SKY_FADE + 2, Math.round(y - h / 2) - 5 - pulse)
    const y1 = Math.min(GROUND_Y + 2, Math.round(y + h / 2) + 4 + pulse)
    ctx.globalAlpha = Math.min(1, left * 4)
    for (let k = 0; k < 2; k++) {
      // Contorno oscuro y, encima, la esquina clara: se lee sobre cualquier fondo.
      const c = k === 0 ? OUTLINE : '#fef9c3'
      const g = k === 0 ? 1 : 0
      for (let i = 0; i < 4; i++) {
        const right = (i & 1) === 1
        const low = (i & 2) === 2
        const px = right ? x1 : x0
        const py = low ? y1 : y0
        fill(ctx, (right ? px - 8 : px) - g, py - g, 9 + g * 2, 2 + g * 2, c)
        fill(ctx, (right ? px - 1 : px) - g, (low ? py - 6 : py) - g, 2 + g * 2, 8 + g * 2, c)
      }
    }
    // Punto rojo de «grabando».
    if (Math.floor(time * 3) % 2 === 0) fill(ctx, x1 - 6, y0 + 4, 3, 3, '#ef4444')
    ctx.globalAlpha = 1
  }

  // ---------------------------------------------------------------- rescates e hitos

  get danger(): number {
    return this.hazard
  }

  /** `here` (0–1): lo cerca que se mira de donde trabajan. */
  drawHazardBack(ctx: CanvasRenderingContext2D, exp: ExpeditionSystem, time: number, width: number, here: number): void {
    this.hazards.drawBack(ctx, exp.biome, this.hazard * here, time, width)
  }

  drawHazardFront(ctx: CanvasRenderingContext2D, exp: ExpeditionSystem, time: number, width: number, here: number): void {
    this.hazards.drawFront(ctx, exp.biome, this.hazard * here, time, width)
  }

  /** Lo que atrapa al animal por las patas (o la corriente que lo envuelve). */
  drawTrap(ctx: CanvasRenderingContext2D, exp: ExpeditionSystem, e: TrailEvent, cy: number, bodyW: number, time: number): void {
    if (e.station === 'rescue') this.drawHeld(ctx, exp, exp.siteFade < 1 ? exp.siteFade * this.trap : this.trap, e.x, cy, bodyW, time)
    else if (e.active) this.drawHeld(ctx, exp, this.hazard, e.x, cy, bodyW, time)
  }

  drawHeld(ctx: CanvasRenderingContext2D, exp: ExpeditionSystem, k: number, x: number, cy: number, bodyW: number, time: number): void {
    this.hazards.drawTrap(ctx, exp.biome, k, time, Math.round(x), cy, bodyW > 96 ? 'large' : 'small')
  }

  /**
   * (L5·23) La cría de un rescate doble. `k`: lo que la tiene presa (1–0). Atrapada tiembla y llama a su madre; consolada, se está
   * quieta; libre, corre con ella y al final se marchan juntas. `ahead`: está delante de la madre y mira hacia ella.
   */
  drawCub(ctx: CanvasRenderingContext2D, exp: ExpeditionSystem, id: SpeciesId, x: number, k: number, how: 'held' | 'calm' | 'free' | 'run' | 'leave', ahead: boolean, time: number): void {
    const call = how === 'held' && time % 3.4 < 1.1
    const shake = how === 'held' ? Math.round(Math.sin(time * 34) * 0.8) : 0
    drawYoung(ctx, this.light, id, Math.round(x) + shake, 0, how === 'run' || how === 'leave' ? 'walk' : call ? 'roar' : 'idle', time, how === 'leave' || ahead)
    if (k > 0) this.hazards.drawTrap(ctx, exp.biome, k, time, Math.round(x), youngCenter(id, time), 'tiny')
  }

  /** Aviso de que se la puede consolar, y corazón al verse libre (`since`: s desde entonces). */
  drawCubMark(ctx: CanvasRenderingContext2D, id: SpeciesId, x: number, since: number, time: number): void {
    const top = youngCenter(id, time) - youngHeight(id) / 2
    if (since > 0) {
      if (since < CUB_HEART) this.hazards.drawHeart(ctx, x, top, since / CUB_HEART, time)
      return
    }
    ctx.drawImage(iconCanvas('heart'), Math.round(x) - 8, Math.max(26, Math.round(top) - 19 - (Math.floor(time * 4) % 2)))
  }

  drawHeart(ctx: CanvasRenderingContext2D, x: number, top: number, u: number, time: number): void {
    this.hazards.drawHeart(ctx, x, top, u, time)
  }

  /** «¡!» de una ráfaga: junto al objetivo, con un aro que se cierra hasta que golpea. */
  drawGust(ctx: CanvasRenderingContext2D, e: TrailEvent, x: number, y: number, time: number): void {
    if (!telegraphs(e) || e.charge < 0) return
    const bob = Math.floor(time * 8) % 2
    ctx.drawImage(iconCanvas('charge'), x, y - bob)
    const u = Math.max(0, Math.min(1, e.charge / chargeTime(e)))
    fill(ctx, x, y + 18, 16, 3, OUTLINE)
    fill(ctx, x + 1, y + 19, Math.round(14 * u), 1, '#fde047')
  }

  // ---------------------------------------------------------------- barras

  /** Rótulo de la barra y su ancho, medido una vez. */
  private barLabel = ''
  private barLabelW = 0
  /** Dónde ha quedado el centro de la barra. */
  barX = 0
  /**
   * Integridad de la roca (baja) o Expediente y Estabilización (suben); la Corteza Dura, en azul debajo. Devuelve lo que ocupa
   * (px), para que lo de los lados no lo pise.
   */
  drawBar(ctx: CanvasRenderingContext2D, e: TrailEvent, station: FieldStationType, room: number): number {
    const text = t(LABEL[e.site ? 'excavation' : station])
    ctx.font = LABEL_FONT
    if (text !== this.barLabel) {
      this.barLabel = text
      this.barLabelW = Math.ceil(ctx.measureText(text).width)
    }
    const w = e.site ? (e.boss ? 112 : 60) : e.boss ? 72 : 52
    const shield = e.maxShield > 0 && e.shield > 0
    const span = Math.max((shield ? w : this.barLabelW) + room, e.site ? (e.boss ? 140 : 88) : 92)
    // En una ventana estrecha el rótulo no se sale por la derecha.
    const cx = (this.barX = Math.round(inRow(besideKeys(Math.round(e.x), span >> 1), (span >> 1) + 2, viewWidth(ctx))))
    const x = cx - (w >> 1)
    const y = GROUND_Y + 2
    const left = Math.max(0, Math.min(1, e.hp / e.maxHp))
    if (e.site) gauge(ctx, x, y, w, left, SITE_BAR[digLayer(left)])
    else if (station === 'safari') gauge(ctx, x, y, w, 1 - left, left < 0.25 ? '#fbbf24' : '#4ade80')
    else gauge(ctx, x, y, w, 1 - left, left < 0.25 ? '#a7f3d0' : '#2dd4bf')
    if (shield) gauge(ctx, x, y + 6, w, e.shield / e.maxShield, '#38bdf8')
    else {
      ctx.textAlign = 'center'
      ctx.lineWidth = 3
      ctx.strokeStyle = OUTLINE
      ctx.strokeText(text, cx, GROUND_Y + 14)
      ctx.fillStyle = '#f1f5f9'
      ctx.fillText(text, cx, GROUND_Y + 14)
      ctx.textAlign = 'left'
    }
    return span
  }
}

function gauge(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, color: string): void {
  const r = Math.round(w * Math.max(0, Math.min(1, ratio)))
  fill(ctx, x - 1, y - 1, w + 2, 6, OUTLINE)
  fill(ctx, x, y, w, 4, '#1a2421')
  fill(ctx, x, y, r, 4, color)
  fill(ctx, x, y, r, 1, 'rgba(255,255,255,0.4)')
  // Marcas de un cuarto.
  for (let i = 1; i < 4; i++) fill(ctx, x + Math.round((w * i) / 4), y + 3, 1, 1, OUTLINE)
}
