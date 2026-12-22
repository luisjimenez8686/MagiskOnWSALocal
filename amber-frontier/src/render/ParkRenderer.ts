import { GAME_HEIGHT, GROUND_Y } from '../game/config'
import type { IncubatorSystem } from '../game/IncubatorSystem'
import { eggSeconds } from '../game/IncubatorSystem'
import { HABITAT_IDS, LAB_WIDTH, poolLeft, zoneLeft, type HabitatId, type ParkSystem } from '../game/ParkSystem'
import { PARK } from '../game/config'
import { AMPHIBIOUS, SPECIES, SPECIES_IDS } from '../game/speciesCatalog'
import type { DayPhase } from '../game/world/DayNightSystem'
import { toonPass } from './backgrounds/toonPass'
import { fill, ooval, orect, ostroke, otri, oval } from './sprites/hdDraw'
import { POOL_Y, poolArt, poolGlints } from './PoolArt'
import { createCanvas, ctx2d, px, type Ctx2D } from './sprites/pixelArt'
import { dinoEggColor } from './sprites/HdDinosaurs'
import { OUTLINE } from './sprites/sheet'
import { FESTIVAL_IDS, type FestivalId } from '../game/park/Sanctuary'
import { bunting, MUSEUM_SMALL_W, MUSEUM_SMALL_H, STALL_W, STALL_H } from './SanctuaryArt'
import type { SanctuaryRenderer } from './SanctuaryRenderer'

/** (L3·17–23) Estado del Santuario profundo que pinta el Parque clásico (lo rellena Renderer por frame). */
export interface ParkExtras {
  museumMask: number
  festival: FestivalId | null
  dome: boolean
  harsh: boolean
  /** (L3·31) Decoraciones compradas (bit 0 estatua, 1 arco, 2 faroles). */
  decor: number
}

/** Centros (fracción de la franja del parque) del Museo y de los puestos. */
const MUSEUM_AT = 0.2
const CAFE_AT = 0.33
const SHOP_AT = 0.6
const STATUE_AT = 0.532
/** Altura del escudo de la Cúpula sobre los recintos. */
const SHIELD_H = 86

/** Línea donde pisan los visitantes (detrás de la baranda). */
const VISITOR_FEET = GROUND_Y - 22
const RAIL_TOP = GROUND_Y - 30
const EGG_X = 76
const EGG_Y = GROUND_Y - 30

const NIGHT_TINT: Readonly<Record<DayPhase, { c: string; a: number } | null>> = {
  dawn: { c: '#f9a8d4', a: 0.12 },
  day: null,
  dusk: { c: '#c2410c', a: 0.2 },
  night: { c: '#0f1d4a', a: 0.45 },
}

/**
 * Parque vivo en modo Parque. Capas estáticas horneadas solo al cambiar el nivel del parque, la fase
 * del día, el ancho o las cercas: horizonte (cercas de madera → eléctricas → centro de visitantes →
 * torre → helipuerto), laboratorio, baranda y separadores de recinto. Por frame: visitantes
 * (posición calculada con el tiempo, sin estado), el huevo latiendo y la barra de incubación.
 */
export class ParkRenderer {
  private back: HTMLCanvasElement | null = null
  private front: HTMLCanvasElement | null = null
  private sig = -1
  private readonly visitors: HTMLCanvasElement[] = []
  /** Señal de incidente horneada en dos tamaños (late alternando). */
  private readonly signs: readonly [HTMLCanvasElement, HTMLCanvasElement] = [warningSign(12), warningSign(13)]

  /** (L3·45) Reflejo horneado y bordes x0,x1 de cada tanque (solo de noche). */
  private glass: HTMLCanvasElement | null = null
  private readonly tanks: number[] = []
  /** (L4·38) Pozas de los semiacuáticos: capa delantera y su x. */
  private readonly pools: { x: number; w: number; front: HTMLCanvasElement }[] = []
  constructor(private readonly sanct: SanctuaryRenderer) {
    const palettes: readonly (readonly [string, string, string])[] = [
      ['#ef4444', '#1e3a8a', '#fcd5b5'], ['#22c55e', '#57534e', '#8d5524'], ['#f59e0b', '#334155', '#f1c27d'],
      ['#a855f7', '#78716c', '#c68642'], ['#0ea5e9', '#44403c', '#ffdbac'], ['#f472b6', '#1f2937', '#e0ac69'],
    ]
    for (const [shirt, pants, skin] of palettes) for (let f = 0; f < 2; f++) this.visitors.push(visitorSprite(shirt, pants, skin, f))
  }

  private signature(park: ParkSystem, phase: DayPhase, width: number, ext: ParkExtras): number {
    // Huella de 32 bits (nivel, cercas en exhibición, fase y ancho): sin asignar memoria.
    let s = park.state.level
    for (const id of SPECIES_IDS) s = (Math.imul(s, 31) + (park.state.enclosures[id]?.fence ?? 7)) | 0
    for (const id of park.exhibited()) s = (Math.imul(s, 37) + SPECIES_IDS.indexOf(id) * 16 + HABITAT_IDS.indexOf(park.state.enclosures[id]?.habitat ?? 'plains') + (park.state.enclosures[id]?.enrich ? 8 : 0) + 1) | 0
    s = (Math.imul(s, 31) + (phase === 'day' ? 0 : phase === 'dusk' ? 1 : phase === 'dawn' ? 3 : 2)) | 0
    // (L3·17–23) Museo, puestos, Cúpula y festival.
    s = (Math.imul(s, 31) + ext.museumMask * 4096 + park.state.cafe * 512 + park.state.shop * 64 + ext.decor * 1048576 + (ext.dome ? 8 : 0) + (ext.festival ? FESTIVAL_IDS.indexOf(ext.festival) + 1 : 0)) | 0
    return (Math.imul(s, 31) + width) | 0
  }

  private bake(park: ParkSystem, phase: DayPhase, width: number, ext: ParkExtras): void {
    const back = createCanvas(width, GAME_HEIGHT)
    const b = ctx2d(back)
    const level = park.state.level
    const right = width
    const at = (f: number): number => Math.round(LAB_WIDTH + (right - LAB_WIDTH) * f)
    // (L3·17) Museo de Esqueletos en el horizonte del parque (ya horneado con su toonPass).
    if (ext.museumMask !== 0) b.drawImage(this.sanct.facade(ext.museumMask), at(MUSEUM_AT) - MUSEUM_SMALL_W / 2, RAIL_TOP + 4 - MUSEUM_SMALL_H)
    // (L3·20) Puestos de visitantes tras la baranda.
    if (park.state.cafe > 0) b.drawImage(this.sanct.stall('cafe', park.state.cafe), at(CAFE_AT) - STALL_W / 2, RAIL_TOP + 6 - STALL_H)
    if (park.state.shop > 0) b.drawImage(this.sanct.stall('shop', park.state.shop), at(SHOP_AT) - STALL_W / 2, RAIL_TOP + 6 - STALL_H)
    if (level >= 3) visitorCenter(b, Math.round(LAB_WIDTH + (right - LAB_WIDTH) * 0.46))
    if (level >= 4) tower(b, Math.round(LAB_WIDTH + (right - LAB_WIDTH) * 0.74))
    if (level >= 5) heliport(b, right - 70)
    backFence(b, level >= 2, LAB_WIDTH, right)
    lab(b)
    toonPass(back, 'mid')
    // (L3·31) Decoraciones de la Tienda de Medallas (ya horneadas con su toonPass), tras la baranda.
    const lit = phase === 'night' || phase === 'dusk'
    if (ext.decor & 4) {
      const ln = this.sanct.decor('lanterns', true, lit)
      for (let x = LAB_WIDTH + 14; x < right - 10; x += 92) b.drawImage(ln, x, RAIL_TOP + 8 - ln.height)
    }
    if (ext.decor & 2) {
      const ar = this.sanct.decor('arch', true, lit)
      b.drawImage(ar, LAB_WIDTH + 4, RAIL_TOP + 8 - ar.height)
    }
    if (ext.decor & 1) {
      const st = this.sanct.decor('statue', true, false)
      b.drawImage(st, at(STATUE_AT) - Math.round(st.width / 2), RAIL_TOP + 8 - st.height)
    }
    // Tanques de agua para los reptiles marinos en exhibición (detrás de ellos).
    const shownBack = park.exhibited()
    shownBack.forEach((id, i) => {
      // (L2·4) Aviario con cúpula de cristal y malla para los voladores en exhibición.
      if (SPECIES[id].diet === 'flyer') aviary(b, Math.round(zoneLeft(i, shownBack.length, width)) + 4, Math.round(zoneLeft(i + 1, shownBack.length, width)) - 4)
      if (SPECIES[id].diet !== 'swimmer') return
      tank(b, Math.round(zoneLeft(i, shownBack.length, width)) + 4, Math.round(zoneLeft(i + 1, shownBack.length, width)) - 4)
    })
    // (F3·29) Decoración del hábitat elegido en cada recinto terrestre.
    shownBack.forEach((id, i) => {
      const e = park.state.enclosures[id]
      if (!e || SPECIES[id].diet === 'swimmer') return
      habitatDecor(b, e.habitat, Math.round(zoneLeft(i, shownBack.length, width)) + 6, Math.round(zoneLeft(i + 1, shownBack.length, width)) - 6, i)
    })
    // (L4·38) Poza cristalina en los recintos mixtos (la orilla de piedra ocupa el resto).
    this.pools.length = 0
    shownBack.forEach((id, i) => {
      if (!AMPHIBIOUS.has(id)) return
      const right = Math.round(zoneLeft(i + 1, shownBack.length, width)) - 5
      const x = Math.round(poolLeft(zoneLeft(i, shownBack.length, width), zoneLeft(i + 1, shownBack.length, width)))
      const art = poolArt(Math.max(40, right - x), false, i + 3)
      b.drawImage(art.back, x, POOL_Y)
      this.pools.push({ x, w: art.front.width, front: art.front })
    })
    // (L2·36) Enriquecimiento por dieta, al fondo de cada recinto que lo tiene.
    shownBack.forEach((id, i) => {
      if (!park.state.enclosures[id]?.enrich) return
      enrichment(b, SPECIES[id].diet, Math.round(zoneLeft(i, shownBack.length, width)) + 6, Math.round(zoneLeft(i + 1, shownBack.length, width)) - 6)
    })

    // (L3·18) Faroles de la Cúpula: uno al fondo de cada recinto en exhibición.
    if (ext.dome) {
      const lamp = this.sanct.lamp()
      shownBack.forEach((_, i) => b.drawImage(lamp, Math.round(zoneLeft(i, shownBack.length, width)) + 8, GROUND_Y - 2 - lamp.height))
    }

    const front = createCanvas(width, GAME_HEIGHT)
    const f = ctx2d(front)
    railing(f, LAB_WIDTH, right)
    // (L3·23) Banderines del festival de la estación a lo largo de la baranda.
    if (ext.festival) bunting(f, LAB_WIDTH + 6, right - 4, RAIL_TOP - 9, ext.festival)
    const shown = park.exhibited()
    const n = shown.length
    let idx = 0
    let prevFence = 0
    for (const id of shown) {
      const e = park.state.enclosures[id]
      if (!e) continue
      if (idx > 0) divider(f, Math.round(zoneLeft(idx, n, width)), Math.max(prevFence, e.fence))
      prevFence = e.fence
      idx++
    }
    const t = NIGHT_TINT[phase]
    if (t) for (const c of [back, front]) {
      const ctx = ctx2d(c)
      ctx.globalCompositeOperation = 'source-atop'
      ctx.globalAlpha = t.a
      ctx.fillStyle = t.c
      ctx.fillRect(0, 0, width, GAME_HEIGHT)
    }
    // (L2·8) De noche: ventanas encendidas en el Centro de Visitantes y la torre, focos en los tanques.
    // (L3·31) Los faroles ámbar alumbran su tramo de paseo.
    if (lit && ext.decor & 4) {
      for (let x = LAB_WIDTH + 14; x < right - 10; x += 92) {
        b.globalAlpha = 0.16
        oval(b, x + 3, RAIL_TOP - 13, 15, 11, '#fbbf24')
        b.globalAlpha = 0.3
        oval(b, x + 3, RAIL_TOP - 14, 8, 6, '#fde68a')
      }
      b.globalAlpha = 1
    }
    if (phase === 'night') {
      if (level >= 3) {
        const vx = Math.round(LAB_WIDTH + (right - LAB_WIDTH) * 0.46)
        for (let i = 0; i < 5; i++) if (i !== 3) fill(b, vx - 39 + i * 17, RAIL_TOP + 4 - 29, 8, 8, '#fcd34d')
      }
      if (level >= 4) fill(b, Math.round(LAB_WIDTH + (right - LAB_WIDTH) * 0.74) - 8, RAIL_TOP + 4 - 70, 16, 4, '#fde68a')
      b.fillStyle = 'rgba(224,242,254,0.10)'
      shownBack.forEach((id, i) => {
        if (SPECIES[id].diet !== 'swimmer') return
        const cx = Math.round((zoneLeft(i, shownBack.length, width) + zoneLeft(i + 1, shownBack.length, width)) / 2)
        for (let j = 0; j < 5; j++) b.fillRect(cx - 3 - j * 3, GROUND_Y - 60 + j * 11, 6 + j * 6, 11)
      })
    }
    // (L3·45) Reflejo nocturno en el cristal: luna y vetas diagonales, horneados una vez.
    this.tanks.length = 0
    this.glass = null
    if (phase === 'night') {
      shownBack.forEach((id, i) => {
        if (SPECIES[id].diet !== 'swimmer') return
        const x0 = Math.round(zoneLeft(i, shownBack.length, width)) + 4
        const x1 = Math.round(zoneLeft(i + 1, shownBack.length, width)) - 4
        if (x1 - x0 >= 40) this.tanks.push(x0, x1)
      })
      if (this.tanks.length > 0) {
        const g = ctx2d(createCanvas(width, GAME_HEIGHT))
        for (let k = 0; k < this.tanks.length; k += 2) nightGlass(g, this.tanks[k] ?? 0, this.tanks[k + 1] ?? 0)
        this.glass = g.canvas
      }
    }
    if (t) for (const q of this.pools) {
      const ctx = ctx2d(q.front)
      ctx.globalCompositeOperation = 'source-atop'
      ctx.globalAlpha = t.a
      ctx.fillStyle = t.c
      ctx.fillRect(0, 0, q.w, q.front.height)
    }
    this.back = back
    this.front = front
  }

  /** (L4·38) Agua de las pozas por delante de los animales, con destellos que la recorren. */
  drawPools(ctx: CanvasRenderingContext2D, time: number): void {
    for (const q of this.pools) {
      ctx.drawImage(q.front, q.x, POOL_Y)
      poolGlints(ctx, q.x, q.w, time)
    }
  }

  /** (L3·45) Cristal de los tanques de noche, por delante de quien nada: reflejo fijo y un destello que lo recorre. */
  drawGlass(ctx: CanvasRenderingContext2D, time: number): void {
    if (!this.glass) return
    ctx.drawImage(this.glass, 0, 0)
    ctx.fillStyle = '#e0f2fe'
    for (let k = 0; k < this.tanks.length; k += 2) {
      const x0 = this.tanks[k] ?? 0
      const w = (this.tanks[k + 1] ?? 0) - x0
      const p = (time / 9 + k * 0.17) % 1
      if (p > 0.45) continue
      const gx = x0 + 4 + Math.round((w - 26) * (p / 0.45))
      ctx.globalAlpha = 0.24 * Math.sin((p / 0.45) * Math.PI)
      for (let j = 0; j < 14; j++) ctx.fillRect(gx + 14 - j, GROUND_Y - 58 + j * 4, 5, 4)
    }
    ctx.globalAlpha = 1
  }

  /** Detrás de los dinosaurios: horizonte, laboratorio, visitantes y baranda. */
  drawBack(ctx: CanvasRenderingContext2D, park: ParkSystem, inc: IncubatorSystem, phase: DayPhase, time: number, width: number, ext: ParkExtras): void {
    const sig = this.signature(park, phase, width, ext)
    if (sig !== this.sig || !this.back) {
      this.sig = sig
      this.bake(park, phase, width, ext)
    }
    if (this.back) ctx.drawImage(this.back, 0, 0)
    // (L3·18) Con mal tiempo, la Cúpula se enciende: escudo cálido y halos de los faroles.
    if (ext.dome && ext.harsh) {
      const shown = park.exhibited()
      const lampH = this.sanct.lamp().height
      for (let i = 0; i < shown.length; i++) this.sanct.lampGlow(ctx, Math.round(zoneLeft(i, shown.length, width)) + 8, GROUND_Y - 2 - lampH, time)
      ctx.globalAlpha = 0.6 + 0.15 * Math.sin(time * 1.4)
      ctx.drawImage(this.sanct.shield(width - LAB_WIDTH, SHIELD_H), LAB_WIDTH, GROUND_Y + 2 - SHIELD_H)
      ctx.globalAlpha = 1
    }
    this.drawVisitors(ctx, park.state.level, time, width)
    if (this.front) ctx.drawImage(this.front, 0, 0)
    // (L2·8) Destellos eléctricos en la cerca del fondo (Nv. 2+) de noche.
    if (phase === 'night' && park.state.level >= 2) {
      const top = GROUND_Y - 44
      for (let x = LAB_WIDTH, n = 0; x < width; x += 28, n++) {
        if (Math.floor(time * 6 + n * 7) % 23 !== 0) continue
        fill(ctx, x - 2, top + 4, 7, 1, '#fef08a')
        fill(ctx, x + 1, top + 2, 1, 5, '#fef08a')
        fill(ctx, x, top + 3, 3, 3, '#ffffff')
      }
    }
    this.drawIncubator(ctx, inc, time)
  }

  private drawVisitors(ctx: CanvasRenderingContext2D, level: number, time: number, width: number): void {
    const count = Math.min(14, 2 + level * 2 + (level >= 3 ? 2 : 0))
    const span = width - LAB_WIDTH - 10
    for (let i = 0; i < count; i++) {
      const speed = 6 + ((i * 37) % 9)
      const dir = i % 2 === 0 ? 1 : -1
      // Cada visitante se para a mirar un rato: el tiempo efectivo avanza a tramos.
      const t = time + i * 13.7
      const cycle = t % 14
      const moving = cycle < 9
      const travelled = Math.floor(t / 14) * 9 + Math.min(cycle, 9)
      let x = (i * 211 + dir * travelled * speed) % span
      if (x < 0) x += span
      x += LAB_WIDTH + 5
      const variant = (i % 6) * 2 + (moving && Math.floor(time * 4 + i) % 2 === 0 ? 1 : 0)
      const img = this.visitors[variant]
      if (!img) continue
      if (dir === 1) ctx.drawImage(img, x | 0, VISITOR_FEET - img.height)
      else {
        ctx.save()
        ctx.translate((x | 0) + img.width, VISITOR_FEET - img.height)
        ctx.scale(-1, 1)
        ctx.drawImage(img, 0, 0)
        ctx.restore()
      }
    }
  }

  private drawIncubator(ctx: CanvasRenderingContext2D, inc: IncubatorSystem, time: number): void {
    const egg = inc.current
    // Cristal de la incubadora (siempre) y huevo latiendo dentro.
    if (egg) {
      const rate = inc.focusing ? 6 : 1.5
      const pulse = Math.sin(time * rate) * (inc.focusing ? 1 : 0.5)
      const rx = 6 + (pulse > 0.5 ? 1 : 0)
      const ry = 8 + (pulse > 0 ? 1 : 0)
      if (inc.focusing) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.28)'
        ctx.fillRect(EGG_X - 12, EGG_Y - 14, 24, 24)
      }
      ooval(ctx, EGG_X, EGG_Y, rx, ry, egg.rare ? '#c084fc' : dinoEggColor(egg.species))
      px(ctx, EGG_X - 2, EGG_Y - 4, '#ffffff')
      if (egg.amber) px(ctx, EGG_X + 2, EGG_Y + 2, '#f59e0b')
      const ratio = Math.min(1, egg.progress / eggSeconds(egg.species))
      orect(ctx, EGG_X - 20, GROUND_Y - 12, 40, 3, '#1a2421')
      fill(ctx, EGG_X - 20, GROUND_Y - 12, Math.round(40 * ratio), 3, inc.focusing ? '#f59e0b' : '#b45309')
      // Huevos en espera en la balda.
      const waiting = Math.min(5, inc.state.queue.length - 1)
      for (let i = 0; i < waiting; i++) ooval(ctx, 22 + i * 7, GROUND_Y - 46, 2, 3, '#e7e5e4')
    }
    // Cúpula de cristal encima.
    ctx.fillStyle = 'rgba(186, 230, 253, 0.25)'
    ctx.fillRect(EGG_X - 11, EGG_Y - 13, 22, 22)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'
    ctx.fillRect(EGG_X - 9, EGG_Y - 11, 1, 10)
  }

  /** Alerta de incidente (encima de todo): triángulo que late y anillo del Veterinario. */
  drawIncident(ctx: CanvasRenderingContext2D, x: number, time: number, elapsed: number): void {
    const cy = GROUND_Y - 74
    const sign = this.signs[Math.sin(time * 8) > 0 ? 1 : 0]
    ctx.drawImage(sign, x - (sign.width >> 1), cy - 14)
    const ratio = Math.min(1, elapsed / PARK.incidentAutoSeconds)
    orect(ctx, x - 16, cy + 14, 32, 3, '#1a2421')
    fill(ctx, x - 16, cy + 14, Math.round(32 * ratio), 3, '#5eead4')
  }
}

// ---------------------------------------------------------------- piezas horneadas

function warningSign(s: number): HTMLCanvasElement {
  const c = createCanvas(30, 26)
  const ctx = ctx2d(c)
  const x = 15
  const cy = 14
  otri(ctx, x - s, cy + 9, x, cy - s, x + s, cy + 9, s > 12 ? '#f59e0b' : '#fbbf24')
  fill(ctx, x - 1, cy - 5, 3, 8, OUTLINE)
  fill(ctx, x - 1, cy + 5, 3, 2, OUTLINE)
  return c
}

function visitorSprite(shirt: string, pants: string, skin: string, f: number): HTMLCanvasElement {
  const c = createCanvas(9, 16)
  const ctx = ctx2d(c)
  ooval(ctx, 4, 3, 2, 2, skin)
  orect(ctx, 2, 6, 5, 5, shirt)
  orect(ctx, 2 + (f === 1 ? -1 : 0), 11, 2, 4, pants)
  orect(ctx, 5 + (f === 1 ? 1 : 0), 11, 2, 4, pants)
  px(ctx, 6, 7, skin)
  return c
}

function backFence(ctx: Ctx2D, electric: boolean, x0: number, x1: number): void {
  const top = GROUND_Y - (electric ? 44 : 36)
  for (let x = x0; x < x1; x += electric ? 28 : 18) {
    if (electric) {
      orect(ctx, x, top, 3, GROUND_Y - 24 - top, '#64748b')
      if ((x / 28) % 4 < 1) {
        orect(ctx, x - 3, top + 10, 9, 6, '#facc15')
        fill(ctx, x - 1, top + 12, 2, 2, OUTLINE)
        fill(ctx, x + 2, top + 12, 2, 2, OUTLINE)
      }
    } else {
      orect(ctx, x, top, 3, GROUND_Y - 24 - top, '#92400e')
    }
  }
  const rails = electric ? [top + 3, top + 9, top + 15] : [top + 4, top + 10]
  for (const y of rails) fill(ctx, x0, y, x1 - x0, 1, electric ? '#cbd5e1' : '#b45309')
}

/** Tanque de agua de un recinto marino: cristal, agua con degradado, burbujas, arena y algas. */
function tank(ctx: Ctx2D, x0: number, x1: number): void {
  const top = GROUND_Y - 62
  const bottom = GROUND_Y - 2
  const w = x1 - x0
  if (w < 20) return
  fill(ctx, x0 - 1, top - 1, w + 2, bottom - top + 2, OUTLINE)
  const g = ctx.createLinearGradient(0, top, 0, bottom)
  g.addColorStop(0, '#38bdf8')
  g.addColorStop(1, '#0c4a6e')
  ctx.fillStyle = g
  ctx.fillRect(x0, top, w, bottom - top)
  fill(ctx, x0, top, w, 2, '#7dd3fc')
  for (let x = x0; x < x1; x += 6) px(ctx, x + 2, top + 2, '#e0f2fe')
  fill(ctx, x0, bottom - 5, w, 5, '#d6b77a')
  for (let x = x0 + 3; x < x1; x += 7) px(ctx, x, bottom - 4, '#b8935a')
  for (let k = 0; k < Math.floor(w / 26); k++) {
    const ax = x0 + 8 + k * 26
    for (let y = bottom - 5; y > bottom - 22 - (k % 2) * 8; y -= 2) px(ctx, ax + ((y >> 2) % 2), y, k % 2 ? '#22c55e' : '#15803d')
  }
  for (let k = 0; k < 6; k++) px(ctx, x0 + 4 + ((k * 37) % Math.max(1, w - 8)), top + 10 + ((k * 23) % 40), '#bae6fd')
  fill(ctx, x0 + 3, top + 6, 1, 18, 'rgba(255,255,255,0.35)')
  orect(ctx, x0 - 2, top - 3, w + 4, 3, '#94a3b8')
}

/** (L3·45) Reflejo nocturno del cristal: luna creciente con su halo, dos vetas diagonales y canto iluminado. */
function nightGlass(ctx: Ctx2D, x0: number, x1: number): void {
  const top = GROUND_Y - 59
  const h = 50
  ctx.save()
  ctx.beginPath()
  ctx.rect(x0, top, x1 - x0, h)
  ctx.clip()
  for (const [off, w, a] of [[0.12, 9, 0.13], [0.2, 3, 0.18], [0.66, 6, 0.1]] as const) {
    ctx.globalAlpha = a
    const sx = x0 + Math.round((x1 - x0) * off)
    for (let j = 0; j < h; j += 2) fill(ctx, sx + 22 - (j >> 1), top + j, w, 2, '#dbeafe')
  }
  const mx = x1 - 20
  const my = top + 14
  ctx.globalAlpha = 0.12
  oval(ctx, mx, my, 11, 10, '#fef9c3')
  ctx.globalAlpha = 0.5
  oval(ctx, mx, my, 5, 5, '#fefce8')
  ctx.globalAlpha = 0.55
  oval(ctx, mx + 3, my - 1, 4, 4, '#2f7fb0')
  ctx.globalAlpha = 0.3
  for (let j = 0; j < 4; j++) fill(ctx, mx - 5 + ((j * 5) % 4), my + 9 + j * 4, 9 - j * 2, 1, '#fefce8')
  ctx.globalAlpha = 0.35
  fill(ctx, x0, top, 1, h, '#e0f2fe')
  ctx.restore()
}

/** (L2·4) Aviario: cúpula baja de cristal con malla sutil, aro de anclaje y dos perchas. */
function aviary(ctx: Ctx2D, x0: number, x1: number): void {
  const w = x1 - x0
  if (w < 30) return
  const cx = (x0 + x1) / 2
  const rx = w / 2
  const base = GROUND_Y - 2
  const ry = 72
  // Cristal (muy transparente) y malla: meridianos y paralelos.
  ctx.globalAlpha = 0.12
  for (let y = 0; y < ry; y++) {
    const half = rx * Math.sqrt(1 - (y / ry) * (y / ry))
    ctx.fillStyle = '#bae6fd'
    ctx.fillRect(Math.round(cx - half), base - y, Math.round(half * 2), 1)
  }
  ctx.globalAlpha = 0.4
  for (let k = -3; k <= 3; k++) {
    const kx = k / 4
    for (let y = 0; y < ry; y += 2) {
      const half = rx * Math.sqrt(1 - (y / ry) * (y / ry))
      px(ctx, Math.round(cx + half * kx), base - y, '#e2e8f0')
    }
  }
  for (const f of [0.3, 0.6, 0.85]) {
    const y = Math.round(ry * f)
    const half = rx * Math.sqrt(1 - f * f)
    fill(ctx, Math.round(cx - half), base - y, Math.round(half * 2), 1, '#e2e8f0')
  }
  ctx.globalAlpha = 1
  // Contorno de la cúpula.
  for (let a = 0; a <= Math.PI; a += 0.01) px(ctx, Math.round(cx + Math.cos(a) * rx), Math.round(base - Math.sin(a) * ry), '#94a3b8')
  fill(ctx, x0, base - 1, w, 3, '#64748b')
  fill(ctx, x0, base - 1, w, 1, '#cbd5e1')
  // Perchas.
  for (const fx of [0.3, 0.7]) {
    const pxx = Math.round(x0 + w * fx)
    fill(ctx, pxx - 1, base - 36, 3, 36, OUTLINE)
    fill(ctx, pxx, base - 36, 1, 36, '#7c5a3a')
    fill(ctx, pxx - 10, base - 38, 21, 3, OUTLINE)
    fill(ctx, pxx - 9, base - 37, 19, 1, '#a07a44')
  }
}

/** (L2·36) Objeto de enriquecimiento: comedero de follaje, alimentador submarino, percha térmica o tronco rascador. */
export function enrichX(x0: number, x1: number): number {
  return Math.round(x0 + (x1 - x0) * 0.82)
}

function enrichment(ctx: Ctx2D, diet: string, x0: number, x1: number): void {
  if (x1 - x0 < 40) return
  const x = enrichX(x0, x1)
  const g = GROUND_Y
  if (diet === 'herbivore') {
    // Poste alto con cesta de ramas colgada.
    fill(ctx, x - 1, g - 64, 4, 64, OUTLINE)
    fill(ctx, x, g - 63, 2, 63, '#7c5a3a')
    fill(ctx, x - 14, g - 66, 18, 3, OUTLINE)
    fill(ctx, x - 13, g - 65, 16, 1, '#a07a44')
    orect(ctx, x - 20, g - 62, 14, 12, '#8b6a3e')
    for (let k = 0; k < 7; k++) px(ctx, x - 22 + k * 3, g - 62 - (k % 2) * 3, k % 2 ? '#4ade80' : '#16a34a')
    fill(ctx, x - 18, g - 60, 10, 2, '#22c55e')
    fill(ctx, x - 17, g - 55, 8, 2, '#15803d')
  } else if (diet === 'swimmer') {
    // Dispensador en el fondo del tanque con burbujas.
    orect(ctx, x - 7, g - 16, 14, 10, '#64748b')
    fill(ctx, x - 5, g - 14, 10, 2, '#fbbf24')
    fill(ctx, x - 2, g - 22, 4, 6, '#94a3b8')
    for (let k = 0; k < 4; k++) px(ctx, x - 1 + (k % 2) * 2, g - 28 - k * 6, '#e0f2fe')
  } else if (diet === 'flyer') {
    // Percha térmica: barra con resistencia naranja.
    fill(ctx, x - 1, g - 46, 3, 46, OUTLINE)
    fill(ctx, x, g - 46, 1, 46, '#64748b')
    fill(ctx, x - 12, g - 48, 25, 4, OUTLINE)
    fill(ctx, x - 11, g - 47, 23, 2, '#f97316')
    for (let k = 0; k < 6; k++) px(ctx, x - 10 + k * 4, g - 47, '#fde68a')
  } else {
    // Tronco rascador tumbado con marcas de garra.
    orect(ctx, x - 18, g - 12, 34, 10, '#7c4a24')
    fill(ctx, x - 16, g - 11, 30, 2, '#a0643a')
    fill(ctx, x + 14, g - 11, 3, 8, '#d6a26a')
    for (let k = 0; k < 3; k++) fill(ctx, x - 12 + k * 5, g - 10, 1, 6, '#3b2414')
  }
}

function railing(ctx: Ctx2D, x0: number, x1: number): void {
  fill(ctx, x0, RAIL_TOP, x1 - x0, 2, '#78350f')
  fill(ctx, x0, RAIL_TOP - 1, x1 - x0, 1, OUTLINE)
  fill(ctx, x0, RAIL_TOP + 2, x1 - x0, 1, OUTLINE)
  fill(ctx, x0, RAIL_TOP + 7, x1 - x0, 1, '#92400e')
  for (let x = x0; x < x1; x += 12) orect(ctx, x, RAIL_TOP, 2, 10, '#a16207')
}

/** Separador entre recintos según el nivel de cerca: madera, eléctrica o muro reforzado. */
/** (F3·29) Suelo y atrezo del hábitat entre x0 y x1 (horneado; nunca por frame). */
function habitatDecor(ctx: Ctx2D, h: HabitatId, x0: number, x1: number, seed: number): void {
  const w = x1 - x0
  if (w < 30) return
  const g = GROUND_Y
  const at = (k: number): number => Math.round(x0 + w * k)
  switch (h) {
    case 'forest':
      for (const k of [0.18, 0.78]) {
        const x = at(k)
        fill(ctx, x - 2, g - 30, 4, 28, '#5b3a1e')
        ooval(ctx, x, g - 34, 12, 10, '#166534')
        ooval(ctx, x - 5, g - 38, 7, 6, '#15803d')
        oval(ctx, x + 3, g - 39, 3, 2, '#4ade80')
      }
      ooval(ctx, at(0.5), g - 4, 8, 4, '#15803d')
      break
    case 'plains':
      for (let k = 0; k < 6; k++) {
        const x = at(0.1 + k * 0.16 + ((seed + k) % 3) * 0.01)
        otri(ctx, x - 2, g - 1, x, g - 7, x + 2, g - 1, '#a3a345')
        otri(ctx, x + 1, g - 1, x + 3, g - 5, x + 5, g - 1, '#bef264')
      }
      oval(ctx, at(0.62), g - 3, 1, 1, '#facc15')
      break
    case 'swamp':
      ooval(ctx, at(0.5), g - 2, Math.round(w * 0.22), 3, '#365314')
      oval(ctx, at(0.5), g - 3, Math.round(w * 0.16), 1, '#84cc16')
      for (const k of [0.22, 0.27, 0.74]) {
        const x = at(k)
        fill(ctx, x, g - 16, 1, 15, '#4d7c0f')
        orect(ctx, x - 1, g - 19, 3, 5, '#78350f')
      }
      break
    case 'rocky':
      ooval(ctx, at(0.2), g - 7, 10, 7, '#78716c')
      oval(ctx, at(0.2) - 3, g - 10, 4, 2, '#a8a29e')
      ooval(ctx, at(0.8), g - 5, 7, 5, '#57534e')
      otri(ctx, at(0.5) - 8, g - 1, at(0.5), g - 16, at(0.5) + 8, g - 1, '#6b7280')
      break
    case 'snow':
      ooval(ctx, at(0.5), g - 2, Math.round(w * 0.36), 4, '#f1f5f9')
      ooval(ctx, at(0.2), g - 5, 6, 5, '#e2e8f0')
      for (const k of [0.78]) {
        const x = at(k)
        fill(ctx, x - 1, g - 6, 2, 5, '#5b3a1e')
        otri(ctx, x - 7, g - 6, x, g - 24, x + 7, g - 6, '#14532d')
        otri(ctx, x - 5, g - 14, x, g - 26, x + 5, g - 14, '#f8fafc')
      }
      break
    case 'water':
      ooval(ctx, at(0.5), g - 2, Math.round(w * 0.3), 3, '#0e7490')
      oval(ctx, at(0.45), g - 3, Math.round(w * 0.12), 1, '#67e8f9')
      break
  }
}

function divider(ctx: Ctx2D, x: number, fence: number): void {
  const top = GROUND_Y - 30
  if (fence >= 5) {
    orect(ctx, x - 4, top, 8, 30, '#a8a29e')
    fill(ctx, x - 4, top, 8, 2, '#d6d3d1')
    for (let y = top + 6; y < GROUND_Y; y += 6) fill(ctx, x - 4, y, 8, 1, '#78716c')
    px(ctx, x, top + 3, '#ef4444')
  } else if (fence >= 3) {
    orect(ctx, x - 1, top - 4, 3, 34, '#64748b')
    for (let y = top; y < GROUND_Y - 4; y += 6) fill(ctx, x - 6, y, 13, 1, '#fde047')
    px(ctx, x, top - 5, '#fef08a')
  } else {
    orect(ctx, x - 1, top + 4, 3, 26, '#92400e')
    orect(ctx, x - 6, top + 10, 13, 2, '#b45309')
    orect(ctx, x - 6, top + 18, 13, 2, '#b45309')
  }
}

/** Laboratorio de Incubación, en primer plano: puerta de 1,9 m para personas de 62 px. */
function lab(ctx: Ctx2D): void {
  const top = GROUND_Y - 84
  ooval(ctx, 60, top, 30, 9, '#bae6fd', top - 1)
  oval(ctx, 51, top - 5, 8, 2, '#e0f2fe')
  orect(ctx, 8, top, 134, 84, '#d6d3d1')
  fill(ctx, 8, top, 134, 3, '#f5f5f4')
  fill(ctx, 8, top + 9, 134, 3, '#f59e0b')
  fill(ctx, 8, GROUND_Y - 6, 134, 6, '#a8a29e')
  // Ventanal corrido con montantes.
  orect(ctx, 14, top + 17, 84, 17, '#7dc4dc')
  for (const x of [35, 56, 77]) fill(ctx, x, top + 17, 1, 17, '#475569')
  for (const x of [18, 39, 60, 81]) {
    fill(ctx, x, top + 19, 8, 2, '#e0f2fe')
    fill(ctx, x, top + 21, 4, 2, '#e0f2fe')
  }
  fill(ctx, 14, GROUND_Y - 44, 46, 2, '#78716c') // balda de huevos
  // Puerta de dos hojas con ojos de buey a la altura de la cara y luz de paso.
  orect(ctx, 105, GROUND_Y - 67, 32, 67, '#57534e')
  fill(ctx, 121, GROUND_Y - 67, 1, 67, '#292524')
  for (const x of [109, 125]) orect(ctx, x, GROUND_Y - 58, 8, 16, '#7dc4dc')
  for (const x of [118, 123]) fill(ctx, x, GROUND_Y - 34, 1, 7, '#facc15')
  orect(ctx, 117, GROUND_Y - 73, 8, 2, '#4ade80')
  orect(ctx, 60, GROUND_Y - 10, 32, 10, '#475569') // pedestal
  fill(ctx, 64, GROUND_Y - 8, 3, 2, '#22d3ee')
  fill(ctx, 70, GROUND_Y - 8, 3, 2, '#4ade80')
}

function visitorCenter(ctx: Ctx2D, x: number): void {
  const base = RAIL_TOP + 4
  orect(ctx, x - 46, base - 38, 92, 38, '#e7e5e4')
  otri(ctx, x - 52, base - 38, x, base - 54, x + 52, base - 38, '#b45309')
  fill(ctx, x - 46, base - 38, 92, 2, '#f59e0b')
  for (let i = 0; i < 5; i++) orect(ctx, x - 40 + i * 17, base - 30, 10, 10, '#7dd3fc')
  // Puerta doble de 2,2 m (visitantes de 16 px).
  orect(ctx, x - 8, base - 20, 16, 20, '#78350f')
  fill(ctx, x, base - 20, 1, 20, '#451a03')
  ostroke(ctx, x + 40, base - 38, x + 40, base - 62, 1, '#57534e')
  orect(ctx, x + 41, base - 62, 10, 6, '#f59e0b')
}

function tower(ctx: Ctx2D, x: number): void {
  const base = RAIL_TOP + 4
  ostroke(ctx, x - 10, base, x - 5, base - 60, 2, '#57534e')
  ostroke(ctx, x + 10, base, x + 5, base - 60, 2, '#57534e')
  for (let y = base - 12; y > base - 60; y -= 14) ostroke(ctx, x - 9, y, x + 9, y - 10, 1, '#78716c')
  // Cabina de 2,3 m de alto con un guarda asomado.
  orect(ctx, x - 14, base - 76, 28, 21, '#d6d3d1')
  orect(ctx, x - 11, base - 73, 22, 9, '#7dd3fc')
  ooval(ctx, x + 3, base - 68, 2, 2, '#c68642')
  fill(ctx, x, base - 71, 7, 1, '#4d5b1a')
  fill(ctx, x + 1, base - 65, 5, 2, '#4d5b1a')
  otri(ctx, x - 17, base - 76, x, base - 84, x + 17, base - 76, '#b45309')
}

/** Helipuerto en el plano del público (visitantes de 16 px): el helicóptero ligero mide 9 m, unos 82 px. */
function heliport(ctx: Ctx2D, x: number): void {
  const base = RAIL_TOP + 4
  orect(ctx, x - 46, base - 16, 92, 5, '#57534e')
  fill(ctx, x - 46, base - 16, 92, 1, '#a8a29e')
  for (const dx of [-38, 0, 38]) ostroke(ctx, x + dx, base - 11, x + dx, base, 2, '#44403c')
  fill(ctx, x - 44, base - 14, 6, 2, '#facc15')
  fill(ctx, x + 38, base - 14, 6, 2, '#facc15')
  const y = base - 30
  // Patines, botalón de cola con rotor y deriva.
  ostroke(ctx, x - 26, y + 12, x + 8, y + 12, 1, '#3f3f46')
  for (const dx of [-18, 0]) ostroke(ctx, x + dx, y + 6, x + dx, y + 11, 1, '#3f3f46')
  otri(ctx, x + 2, y - 6, x + 2, y + 2, x + 40, y - 4, '#f59e0b')
  otri(ctx, x + 34, y - 4, x + 42, y - 13, x + 43, y - 3, '#0f9488')
  fill(ctx, x + 39, y - 9, 1, 11, '#cbd5e1')
  // Cabina: puerta de altura de visitante y burbuja delantera.
  ooval(ctx, x - 12, y - 1, 17, 10, '#f59e0b')
  oval(ctx, x - 10, y - 6, 12, 3, '#fcd34d')
  ooval(ctx, x - 22, y - 2, 7, 7, '#7dd3fc')
  oval(ctx, x - 24, y - 5, 3, 2, '#e0f2fe')
  orect(ctx, x - 12, y - 6, 8, 6, '#7dd3fc')
  fill(ctx, x - 14, y + 3, 26, 2, '#0f9488')
  // Mástil y palas.
  orect(ctx, x - 9, y - 15, 3, 4, '#52525b')
  fill(ctx, x - 48, y - 17, 82, 1, OUTLINE)
  fill(ctx, x - 48, y - 16, 82, 1, '#94a3b8')
}
