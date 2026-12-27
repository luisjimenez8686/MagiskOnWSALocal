import type { AtlasState } from '../game/world/AtlasSystem'
import { BIOME_IDS, type BiomeId } from '../game/world/biomes'
import { SEA_ROUTES, supplyOpen } from '../game/world/SeaRoutes'
import { bayer, clamp, mix, Painter, ramp, rgb, tone, type RGB } from './art/Painter'
import { paintIsle, shore, STONE, type Isle } from './map/isleKit'
import { MODELS, SHOALS, VENTS } from './map/isles'
import { drawMotion, motion, type Motion } from './Motion'
import { fill } from './sprites/hdDraw'

/**
 * (F4·31) Carta ilustrada del archipiélago para el panel de la Tableta (340×296): catorce maquetas en relieve
 * sobre el mar, con el marco graduado, las rutas y la rosa de los vientos. El mar, las islas y la niebla (por
 * sectores) se hornean una vez; por frame solo se copian lienzos y se mueven la espuma, el humo, el barco,
 * la niebla y los pulsos de avistamiento, sin crear objetos.
 */
export const MAP_W = 340
export const MAP_H = 296

/** Catorce islas en cinco filas; ninguna costa toca a otra y la rosa de los vientos queda al sureste. */
const ISLES: Readonly<Record<BiomeId, Isle>> = {
  geothermal_rift: { cx: 57, cy: 39, rx: 40, ry: 15 },
  frost_plateau: { cx: 168, cy: 41, rx: 48, ry: 17 },
  mirror_salt: { cx: 280, cy: 40, rx: 47, ry: 16 },
  amber_canyon: { cx: 57, cy: 95, rx: 45, ry: 16 },
  ash_peaks: { cx: 171, cy: 98, rx: 42, ry: 16 },
  permian_basin: { cx: 282, cy: 97, rx: 44, ry: 16 },
  fern_valley: { cx: 56, cy: 152, rx: 45, ry: 17 },
  primordial_canopy: { cx: 168, cy: 154, rx: 45, ry: 16 },
  ochre_dunes: { cx: 281, cy: 152, rx: 46, ry: 16 },
  coral_lagoon: { cx: 53, cy: 207, rx: 42, ry: 17 },
  tar_marsh: { cx: 147, cy: 208, rx: 39, ry: 16 },
  magnolia_vale: { cx: 238, cy: 207, rx: 40, ry: 16 },
  twilight_deep: { cx: 55, cy: 263, rx: 41, ry: 17 },
  golden_grove: { cx: 170, cy: 263, rx: 46, ry: 16 },
}

/** De atrás adelante: lo de abajo tapa lo de arriba. */
const ORDER: readonly BiomeId[] = [...BIOME_IDS].sort((a, b) => ISLES[a].cy - ISLES[b].cy)

/** Derrota del barco: baja por el estrecho del oeste y sube por el del este; entre medias sale de la carta. */
const LANE = [
  [108, -8], [110, 24], [111, 58], [117, 76], [115, 104], [111, 128], [109, 150], [107, 176], [99, 196], [98, 222], [105, 244], [110, 266], [111, 306],
  [250, 306], [252, 262], [280, 244], [290, 222], [288, 192], [268, 180], [226, 178], [224, 150], [225, 122], [227, 96], [224, 70], [226, 44], [223, 20], [223, -8],
] as const
const SHIP_SPEED = 7

/** (L5·29) Líneas de suministro: lo que se arquea cada ruta (las que suben por una columna, por el canal de al lado) y paso de la gabarra (px/s). */
const BOW = { side: 47, along: 9 } as const
const BARGE_SPEED = 6
/** Lo que descansa la gabarra en cada punta, en px de camino. */
const BARGE_REST = 14

const FRAME = 6
const WAVES = 3
const FOG_PAD = 10
const FOG_TOP = 34

/** (L3·29) Migración del día en la carta: isla de origen y de llegada. */
export interface MapMigration {
  from: BiomeId
  to: BiomeId
}

/** Isla bajo el punto (coordenadas del lienzo), o null: cuenta el relieve, no solo la planta. */
export function isleAt(x: number, y: number): BiomeId | null {
  for (const id of BIOME_IDS) {
    const s = ISLES[id]
    const dx = (x - s.cx) / (s.rx + 4)
    const dy = (y - s.cy + 5) / (s.ry + 10)
    if (dx * dx + dy * dy <= 1) return id
  }
  return null
}

const SEA = ramp('#2478b4', 0.9, '#0c2c62', '#c8f4ff')
const SHALLOW = ramp('#3cb4cc', 0.8, '#125c94', '#f0fff4')
const FOAM = rgb('#f2fffb')
const INK = rgb('#142038')
const PAPER = ramp('#eadbb0', 0.8, '#7a5a48', '#fffdf0')
const GOLD = ramp('#f0a838', 0.9, '#8c4420', '#fff8c8')
const MIST = ramp('#c3d6ee', 0.85, '#5a7cb8', '#ffffff')
const RIM: readonly RGB[] = [INK, rgb('#f5a623'), rgb('#ffe08a')]

/** Distancia (en fracción de isla) a la costa más próxima: positiva en tierra. */
function near(x: number, y: number): { e: number; id: BiomeId } {
  let e = -9
  let best: BiomeId = 'fern_valley'
  for (const id of BIOME_IDS) {
    const v = shore(ISLES[id], MODELS[id].seed, x, y)
    if (v > e) {
      e = v
      best = id
    }
  }
  return { e, id: best }
}

export class MapArt {
  private base: HTMLCanvasElement | null = null
  private rim: HTMLCanvasElement | null = null
  private land: Painter | null = null
  private readonly surf: HTMLCanvasElement[] = []
  private readonly life: Motion[] = []
  private readonly fog = new Map<number, HTMLCanvasElement>()
  private readonly rings = new Map<number, HTMLCanvasElement>()
  private readonly pulses: HTMLCanvasElement[] = []
  private tent: HTMLCanvasElement | null = null
  private pin: HTMLCanvasElement | null = null
  private readonly ships: HTMLCanvasElement[] = []
  private readonly medals: HTMLCanvasElement[] = []
  private readonly swimmers: HTMLCanvasElement[] = []
  private laneLen = 0
  private readonly paths = new Map<number, Int16Array>()
  private readonly barges: HTMLCanvasElement[] = []
  private lines: HTMLCanvasElement | null = null
  private linesKey = -1

  draw(ctx: CanvasRenderingContext2D, atlas: AtlasState, sectors: (b: BiomeId) => number, unlocked: (b: BiomeId) => boolean, here: BiomeId, selected: BiomeId | null, time: number, migration: MapMigration | null = null): void {
    ctx.drawImage(this.baseArt(), 0, 0)
    // Olas que rompen: tres orlas de espuma que se relevan hacia la orilla.
    for (let k = 0; k < WAVES; k++) {
      const wave = this.surf[k]
      if (!wave) continue
      ctx.globalAlpha = 0.75 * Math.max(0, Math.sin(((time * 0.22 + (WAVES - k) / WAVES) % 1) * Math.PI))
      ctx.drawImage(wave, 0, 0)
    }
    ctx.globalAlpha = 1
    this.sea(ctx, time)
    if (selected) {
      const i = BIOME_IDS.indexOf(selected)
      ctx.drawImage(this.ringArt(i, Math.floor(time * 3) % 2), 0, 0)
    }
    for (const m of this.life) drawMotion(ctx, m, 0, time)
    ctx.globalAlpha = 1
    for (let i = 0; i < ORDER.length; i++) {
      const id = ORDER[i]
      if (!id) continue
      const s = ISLES[id]
      const n = unlocked(id) ? sectors(id) : 0
      if (n < 4) ctx.drawImage(this.fogArt(i, n), s.cx - s.rx - FOG_PAD + Math.round(Math.sin(time * 0.35 + i * 1.9) * 1.6), s.cy - s.ry - FOG_TOP)
      const camp = atlas.camps[id]
      for (let c = 0; c < camp; c++) ctx.drawImage(this.tentArt(), s.cx - 17 + c * 11, s.cy + s.ry - 14)
      if (id === here) ctx.drawImage(this.pinArt(), s.cx - 6, s.cy - 24 + Math.round(Math.sin(time * 3.2) * 1.4))
    }
    this.drawSupply(ctx, atlas, time)
    if (this.rim) ctx.drawImage(this.rim, 0, 0)
    // (F4·33) Pulsos de radar de los avistamientos en vivo.
    for (const sg of atlas.sightings) {
      const s = ISLES[sg.biome]
      const x = Math.round(s.cx + (sg.sector % 2 === 0 ? -0.45 : 0.45) * s.rx)
      const y = Math.round(s.cy + (sg.sector < 2 ? -0.4 : 0.4) * s.ry)
      for (let k = 0; k < 2; k++) {
        const ph = (time * 0.7 + k * 0.5) % 1
        const r = 2 + Math.floor(ph * 12)
        ctx.globalAlpha = 1 - ph
        ctx.drawImage(this.pulseArt(r), x - r - 1, y - r - 1)
      }
      ctx.globalAlpha = 1
      fill(ctx, x - 2, y - 2, 5, 5, '#1a1c2c')
      fill(ctx, x - 1, y - 1, 3, 3, '#fde047')
    }
    if (migration) this.drawMigration(ctx, migration, time)
  }

  /** Lo que navega por la carta: el barco de suministros con su estela y dos cuellos largos que asoman. */
  private sea(ctx: CanvasRenderingContext2D, time: number): void {
    if (this.laneLen === 0) for (let i = 1; i < LANE.length; i++) this.laneLen += leg(i)
    let d = (time * SHIP_SPEED) % this.laneLen
    for (let i = 1; i < LANE.length; i++) {
      const len = leg(i)
      const a = LANE[i - 1]
      const b = LANE[i]
      if (!a || !b) break
      if (d > len) {
        d -= len
        continue
      }
      const k = d / len
      const x = Math.round(a[0] + (b[0] - a[0]) * k)
      const y = Math.round(a[1] + (b[1] - a[1]) * k + Math.sin(time * 2) * 0.6)
      if (y < -7 || y > MAP_H + 7) break
      const west = b[0] < a[0]
      ctx.globalAlpha = 0.5
      const s = Math.sign(b[1] - a[1])
      for (let j = 1; j < 5; j++) {
        fill(ctx, x - j, y - s * (j * 3) + 1, 2, 1, '#e8fbff')
        fill(ctx, x + j - 1, y - s * (j * 3) + 1, 2, 1, '#e8fbff')
      }
      ctx.globalAlpha = 1
      ctx.drawImage(this.shipArt(west ? 1 : 0), x - 6, y - 11)
      break
    }
    for (let k = 0; k < 2; k++) {
      const ph = (time * 0.05 + k * 0.47) % 1
      if (ph > 0.42) continue
      const up = Math.min(1, Math.min(ph, 0.42 - ph) * 18)
      const h = Math.round(up * 9)
      if (h < 1) continue
      const x = (k ? 200 : 97) + Math.round(ph * 24)
      const y = k ? 180 : 20
      ctx.drawImage(this.swimmerArt(), 0, 0, 15, h, x, y - h, 15, h)
      ctx.globalAlpha = 0.7
      fill(ctx, x - 1, y, 17, 1, '#e8fbff')
      ctx.globalAlpha = 1
    }
  }

  /** (L5·29) Líneas de suministro: el cabo ámbar de campamento a campamento, y en cada una su gabarra que va y viene. */
  private drawSupply(ctx: CanvasRenderingContext2D, atlas: AtlasState, time: number): void {
    let key = 0
    for (let i = 0; i < SEA_ROUTES.length; i++) if (supplyOpen(atlas.camps, i)) key |= 1 << i
    if (key === 0) return
    if (key !== this.linesKey) {
      this.linesKey = key
      this.lines = this.linesArt(key)
    }
    if (this.lines) ctx.drawImage(this.lines, 0, 0)
    for (let i = 0; i < SEA_ROUTES.length; i++) {
      if (!((key >> i) & 1)) continue
      const path = this.pathOf(i)
      const n = path.length / 2
      const lap = (n + BARGE_REST) * 2
      const d = (time * BARGE_SPEED + i * 37) % lap
      const back = d >= lap / 2
      const k = Math.min(n - 1, Math.floor(back ? d - lap / 2 : d))
      const at = back ? n - 1 - k : k
      const x = path[at * 2] ?? 0
      const y = path[at * 2 + 1] ?? 0
      const west = ((path[back ? 0 : (n - 1) * 2] ?? 0) - (path[back ? (n - 1) * 2 : 0] ?? 0)) < 0
      ctx.drawImage(this.bargeArt(west ? 1 : 0), x - 6, y - 8 + Math.round(Math.sin(time * 2.2 + i) * 0.6))
    }
  }

  /** Puntos de una ruta, uno por píxel de camino, de la hoguera de un campamento a la del otro. */
  private pathOf(route: number): Int16Array {
    const hit = this.paths.get(route)
    if (hit) return hit
    const r = SEA_ROUTES[route] ?? ['fern_valley', 'amber_canyon'] as const
    const [a, b] = [ISLES[r[0]], ISLES[r[1]]]
    const [ax, ay, bx, by] = [a.cx, a.cy + a.ry - 3, b.cx, b.cy + b.ry - 3]
    const column = Math.abs(ax - bx) < 24
    // El arco pasa por la mitad de lo que se aparta su punto de control.
    const mx = (ax + bx) / 2 + (column ? BOW.side * 2 * (ax > 225 ? -1 : 1) : 0)
    const my = (ay + by) / 2 + (column ? 0 : BOW.along * 2)
    const out: number[] = []
    let [px, py] = [-99, -99]
    for (let i = 0; i <= 600; i++) {
      const k = i / 600
      const x = Math.round((1 - k) * (1 - k) * ax + 2 * (1 - k) * k * mx + k * k * bx)
      const y = Math.round((1 - k) * (1 - k) * ay + 2 * (1 - k) * k * my + k * k * by)
      if (x === px && y === py) continue
      out.push(x, y)
      px = x
      py = y
    }
    const path = Int16Array.from(out)
    this.paths.set(route, path)
    return path
  }

  /** Todas las líneas abiertas en un solo lienzo: en el mar, cabo entero; al cruzar tierra, a trazos. */
  private linesArt(key: number): HTMLCanvasElement {
    const p = new Painter(MAP_W, MAP_H)
    for (const pass of [0, 1] as const) for (let i = 0; i < SEA_ROUTES.length; i++) {
      if (!((key >> i) & 1)) continue
      const path = this.pathOf(i)
      const n = path.length / 2
      for (let k = 0; k < n; k++) {
        const x = path[k * 2] ?? 0
        const y = path[k * 2 + 1] ?? 0
        if (this.land?.has(x, y) && k % 7 > 3) continue
        if (pass === 0) p.rect(x - 1, y - 1, 3, 3, INK, 0.7)
        else p.put(x, y, tone(GOLD, k % 8 < 4 ? 0.95 : 0.4))
      }
      // Los dos norays de las puntas.
      if (pass === 1) for (const k of [0, n - 1]) {
        const x = path[k * 2] ?? 0
        const y = path[k * 2 + 1] ?? 0
        p.rect(x - 2, y - 2, 5, 5, INK)
        p.rect(x - 1, y - 1, 3, 3, tone(GOLD, 0.8))
        p.put(x, y, tone(PAPER, 0.9))
      }
    }
    return p.canvas()
  }

  /** Gabarra de carga, con dos cajas y su chimenea; `k` = 1 mira al oeste. */
  private bargeArt(k: number): HTMLCanvasElement {
    const hit = this.barges[k]
    if (hit) return hit
    const p = new Painter(14, 11)
    const f = (x: number): number => (k ? 13 - x : x)
    p.begin()
    for (let y = 7; y < 10; y++) for (let x = y - 6; x < 13 - (y - 7); x++) p.put(f(x), y, tone(ramp('#2f7f78'), y === 7 ? 0.75 : 0.05))
    for (let y = 3; y < 7; y++) for (let x = 2; x < 5; x++) p.put(f(x), y, tone(PAPER, y === 3 ? 0.9 : 0.4))
    p.put(f(3), 4, INK)
    for (let y = 4; y < 7; y++) for (let x = 6; x < 9; x++) p.put(f(x), y, tone(GOLD, y === 4 ? 0.8 : x === 7 ? 0.5 : 0.1))
    for (let y = 5; y < 7; y++) for (let x = 9; x < 12; x++) p.put(f(x), y, tone(ramp('#a8623a'), y === 5 ? 0.7 : 0.1))
    p.end({ ink: 0.8, shadow: 0 })
    const c = p.canvas()
    this.barges[k] = c
    return c
  }

  /**
   * (L3·29) Ruta migratoria del día: arco punteado que avanza desde la isla de origen hasta la de
   * llegada, donde late el icono migratorio (sin crear objetos por frame).
   */
  private drawMigration(ctx: CanvasRenderingContext2D, m: MapMigration, time: number): void {
    const p = ISLES[m.from]
    const q = ISLES[m.to]
    const mx = (p.cx + q.cx) / 2
    const my = Math.max(12, Math.min(p.cy, q.cy) - 30)
    const steps = 30
    const head = (time * 0.5) % 1
    for (let i = 0; i <= steps; i++) {
      const k = i / steps
      const a = (1 - k) * (1 - k)
      const b = 2 * (1 - k) * k
      const c = k * k
      const x = Math.round(a * p.cx + b * mx + c * q.cx)
      const y = Math.round(a * p.cy + b * my + c * q.cy)
      const lit = Math.abs(k - head) < 0.08
      if (i % 2 !== 0 && !lit) continue
      fill(ctx, x - 1, y - 1, 4, 4, '#1a1c2c')
      fill(ctx, x, y, 2, 2, lit ? '#fde047' : '#fb923c')
    }
    // Insignia sobre la isla de llegada: medallón ámbar con un pterosaurio que aletea.
    const cy = q.cy - Math.round(q.ry * 0.2) + Math.round(Math.sin(time * 3))
    const r = 14 + Math.round(Math.sin(time * 4))
    ctx.globalAlpha = 0.55
    ctx.drawImage(this.pulseArt(r), q.cx - r - 1, cy - r - 1)
    ctx.globalAlpha = 1
    ctx.drawImage(this.medalArt(Math.floor(time * 4) % 2), q.cx - 12, cy - 12)
  }

  // ---------------------------------------------------------------- horneado

  private baseArt(): HTMLCanvasElement {
    if (this.base) return this.base
    const p = new Painter(MAP_W, MAP_H)
    const land = new Painter(MAP_W, MAP_H)
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const { e, id } = near(x, y)
      const shoal = SHOALS[id]
      if (e > 0.02 && shoal) {
        p.put(x, y, tone(shoal, clamp(0.55 - e * 0.9, -0.5, 0.6) + (p.noise(x, y * 2, 5, 3) - 0.5) * 0.5))
        continue
      }
      const deep = clamp(-e, 0, 1)
      const d = deep + (bayer(x, y) - 0.5) * 0.07
      const swell = (p.fbm(x * 0.7, y * 2, 16, 5) - 0.5) * 0.9
      p.put(x, y, d < 0.13 ? tone(SHALLOW, 0.5 + swell * 0.4) : d < 0.26 ? tone(SHALLOW, 0.05 + swell * 0.5) : d < 0.36 ? tone(SEA, 0.25 + swell * 0.6) : tone(SEA, -0.15 + swell * 0.8))
    }
    // Rizos de oleaje y rutas de puntos.
    for (let i = 0; i < 230; i++) {
      const x = Math.floor(p.noise(i * 7.3, 1, 1, 11) * MAP_W)
      const y = Math.floor(p.noise(i * 5.1, 9, 1, 12) * MAP_H)
      if (near(x, y).e > -0.2) continue
      p.rect(x, y, 3, 1, tone(SEA, 0.55), 0.7)
      p.rect(x + 1, y - 1, 1, 1, tone(SEA, 0.8), 0.7)
    }
    for (const [from, to] of SEA_ROUTES) {
      const a = ISLES[from]
      const b = ISLES[to]
      const steps = Math.max(1, Math.round(Math.hypot(b.cx - a.cx, b.cy - a.cy) / 5))
      for (let i = 0; i <= steps; i++) {
        const k = i / steps
        const x = Math.round(a.cx + (b.cx - a.cx) * k)
        const y = Math.round(a.cy + (b.cy - a.cy) * k)
        if (near(x, y).e > -0.1) continue
        p.rect(x, y + 1, 2, 1, INK, 0.4)
        p.rect(x, y, 2, 1, tone(PAPER, 0.7))
      }
    }
    reefs(p)
    for (const id of ORDER) paintIsle(land, ISLES[id], MODELS[id])
    // Las islas proyectan su sombra al sureste y llevan el pie mojado.
    p.area(0, 0, MAP_W, MAP_H, (x, y) => (!land.has(x, y) && (land.has(x - 2, y - 2) || land.has(x - 1, y - 1) || land.has(x, y - 1)) ? mix(p.get(x, y) ?? INK, INK, 0.38) : null))
    p.over(land)
    this.land = land
    this.waves(land)
    compass(p, 309, 208)
    const rim = new Painter(MAP_W, MAP_H)
    frame(rim)
    this.rim = rim.canvas()
    for (const id of BIOME_IDS) for (const [i, [dx, dy]] of (VENTS[id] ?? []).entries()) {
      const s = ISLES[id]
      const hot = id === 'ash_peaks'
      this.life.push(motion('smoke', s.cx + dx, s.cy + dy, hot ? 10 : 6, hot ? 22 : 16, hot ? '#9c8c98' : '#e8f4ff', { c2: hot ? '#d8c8c8' : '#ffffff', s: i * 2 + 1 }))
      this.life.push(motion('glow', s.cx + dx, s.cy + dy + 4, 26, 18, '#ff8c3a', { s: 12 + i }))
    }
    this.base = p.canvas()
    return this.base
  }

  /** Tres orlas de espuma a distinta distancia de la orilla. */
  private waves(land: Painter): void {
    for (let k = 0; k < WAVES; k++) {
      const q = new Painter(MAP_W, MAP_H)
      const at = -0.035 - k * 0.05
      q.area(FRAME, FRAME, MAP_W - FRAME, MAP_H - FRAME, (x, y) => {
        if (land.has(x, y)) return null
        const { e } = near(x, y)
        const on = Math.abs(e - at) < 0.014 && q.noise(x, y, 5, k) > 0.34 + k * 0.08
        return on || (k === 0 && land.has(x, y - 1)) ? FOAM : null
      })
      this.surf.push(q.canvas())
    }
  }

  /** Orla de selección a trazos, por fuera de la costa; el relieve la tapa por detrás. */
  private ringArt(i: number, phase: number): HTMLCanvasElement {
    const key = i * 2 + phase
    const hit = this.rings.get(key)
    if (hit) return hit
    const id = BIOME_IDS[i] ?? 'fern_valley'
    const s = ISLES[id]
    const p = new Painter(MAP_W, MAP_H)
    p.area(s.cx - s.rx - 9, s.cy - s.ry - 7, s.cx + s.rx + 10, s.cy + s.ry + 8, (x, y) => {
      if (this.land?.has(x, y)) return null
      const u = (x - s.cx) / (s.rx + 5)
      const v = (y - s.cy) / (s.ry + 4)
      const d = Math.abs(Math.hypot(u, v) - 1) * (s.ry + 4) * (0.45 + 0.55 * Math.abs(v) / Math.max(0.01, Math.hypot(u, v)) + 0.9 * Math.abs(u))
      const dash = (Math.floor((Math.atan2(v, u) / Math.PI + 1) * 18) + phase) % 2 === 0
      return d < 0.75 && dash ? (RIM[2] ?? INK) : d < 1.5 && dash ? (RIM[1] ?? INK) : null
    })
    const c = p.canvas()
    this.rings.set(key, c)
    return c
  }

  private pulseArt(r: number): HTMLCanvasElement {
    const hit = this.pulses[r]
    if (hit) return hit
    const p = new Painter(r * 2 + 3, r * 2 + 3)
    p.area(0, 0, r * 2 + 3, r * 2 + 3, (x, y) => (Math.abs(Math.hypot(x - r - 1, y - r - 1) - r) < 0.6 ? rgb('#fde047') : null))
    const c = p.canvas()
    this.pulses[r] = c
    return c
  }

  /** Banco de nubes sobre los sectores por explorar (orden: NO, NE, SO, SE). */
  private fogArt(index: number, n: number): HTMLCanvasElement {
    const key = index * 8 + n
    const hit = this.fog.get(key)
    if (hit) return hit
    const s = ISLES[ORDER[index] ?? 'fern_valley']
    const w = (s.rx + FOG_PAD) * 2
    const h = s.ry * 2 + FOG_TOP + 9
    const p = new Painter(w, h)
    const cx = s.rx + FOG_PAD
    const cy = s.ry + FOG_TOP
    const puffs: (readonly [number, number, number])[] = []
    for (let gy = -s.ry - 23; gy <= s.ry + 1; gy += 5) for (let gx = -s.rx; gx <= s.rx; gx += 8) {
      const j = p.noise(gx * 3, gy * 5, 1, index)
      const x = gx + (j - 0.5) * 8
      const y = gy + (p.noise(gx * 7, gy * 3, 1, index + 9) - 0.5) * 5
      const q = (x >= 0 ? 1 : 0) + (y >= -3 ? 2 : 0)
      if (q < n) continue
      const top = y < -3
      if (Math.hypot(x / (s.rx - 1), (y + (top ? 3 : 0)) / (top ? s.ry + 15 : s.ry)) > 1) continue
      puffs.push([cx + x, cy + y, 6 + j * 5.5])
    }
    puffs.sort((a, b) => a[1] - b[1])
    // Sombra sobre el mar y volutas de atrás adelante: cada una con su luz y todas más frías hacia la panza.
    for (const [x, y, r] of puffs) if (y > cy) p.area(x - r, y - r * 0.2, x + r, y + r * 0.8 + 3, (px, py) => (Math.hypot((px - x) / r, (py - y - 3) / (r * 0.7)) < 1 && bayer(px, py) > 0.45 ? tone(SEA, -0.75) : null))
    for (const [i, [x, y, r]] of puffs.entries()) {
      const belly = clamp((y - cy + s.ry + 14) / (s.ry * 2 + 14), 0, 1)
      p.area(x - r, y - r * 0.8, x + r + 1, y + r * 0.6, (px, py) => {
        const dx = (px - x) / r
        const dy = (py - y) / (r * 0.76)
        if (Math.hypot(dx, dy) > 1) return null
        return tone(MIST, 0.5 - belly * 0.75 - dx * 0.4 - dy * 0.8 + (p.noise(px, py, 3, i) - 0.5) * 0.35 + (bayer(px, py) - 0.5) * 0.2)
      })
    }
    const c = p.canvas()
    this.fog.set(key, c)
    return c
  }

  /** Tienda de campaña con su banderín. */
  private tentArt(): HTMLCanvasElement {
    if (this.tent) return this.tent
    const p = new Painter(13, 13)
    p.begin()
    p.area(1, 4, 12, 11, (x, y) => {
      const half = (y - 3) * 0.72
      return Math.abs(x - 6) > half ? null : Math.abs(x - 6) < (y - 5) * 0.28 ? tone(GOLD, -0.9) : tone(GOLD, x < 6 ? 0.55 : -0.15)
    })
    p.rect(6, 1, 1, 3, tone(STONE, -0.4))
    p.rect(7, 1, 3, 2, rgb('#e2543c'))
    p.end({ ink: 0.75, shadow: 0 })
    this.tent = p.canvas()
    return this.tent
  }

  /** Chincheta con la gota de ámbar: dónde está la expedición. */
  private pinArt(): HTMLCanvasElement {
    if (this.pin) return this.pin
    const p = new Painter(13, 19)
    p.begin()
    p.area(1, 1, 12, 17, (x, y) => {
      const r = y < 7 ? 5 : 5 * (1 - (y - 7) / 9.5)
      const dx = x - 6
      if (y < 7 ? Math.hypot(dx, y - 6) > 5.2 : Math.abs(dx) > r) return null
      return Math.hypot(dx, y - 6) < 2.4 ? tone(GOLD, 0.95 - (dx + y - 6) * 0.12) : tone(ramp('#d8452c'), 0.25 - dx * 0.12)
    })
    p.end({ ink: 0.8, shadow: 0 })
    this.pin = p.canvas()
    return this.pin
  }

  /** Medallón de la migración; `k` = alas arriba o abajo. */
  private medalArt(k: number): HTMLCanvasElement {
    const hit = this.medals[k]
    if (hit) return hit
    const p = new Painter(25, 25)
    p.begin()
    p.area(0, 0, 25, 25, (x, y) => {
      const d = Math.hypot(x - 12, y - 12)
      if (d > 11) return null
      return d > 8.8 ? tone(GOLD, 0.25 - (x + y - 24) * 0.045) : d > 8 ? INK : tone(SEA, 0.15 - (y - 12) * 0.05 + (x - 12) * 0.02)
    })
    p.end({ ink: 0.85, shadow: 0 })
    p.begin()
    // Alas con su dedo, cabeza con cresta y pico, y cola corta.
    for (const side of [-1, 1]) for (let i = 1; i < 8; i++) {
      const lift = k ? 2.2 * Math.sin((i / 8) * Math.PI) - i * 0.35 : i * 0.75 - (i > 4 ? (i - 4) * 0.5 : 0)
      const y = 12 - Math.round(lift)
      const chord = i < 5 ? 3 : 7 - i + 1
      for (let j = 0; j < chord; j++) p.put(12 + side * i, y + j, tone(PAPER, (side < 0 ? 0.75 : 0.35) - j * 0.35))
    }
    p.rect(11, 11, 3, 4, tone(PAPER, 0.5))
    p.rect(12, 15, 1, 2, tone(PAPER, 0))
    p.rect(12, 8, 2, 3, tone(PAPER, 0.7))
    p.rect(14, 8, 3, 1, tone(GOLD, 0.6))
    p.rect(10, 7, 3, 1, tone(ramp('#d8452c'), 0.3))
    p.end({ ink: 0.8, shadow: 0.3 })
    const c = p.canvas()
    this.medals[k] = c
    return c
  }

  private shipArt(k: number): HTMLCanvasElement {
    const hit = this.ships[k]
    if (hit) return hit
    const p = new Painter(13, 14)
    const f = (x: number): number => (k ? 12 - x : x)
    p.begin()
    for (let y = 9; y < 12; y++) for (let x = y - 8; x < 13 - (y - 8); x++) p.put(f(x), y, tone(ramp('#a8623a'), y === 9 ? 0.8 : 0.1 - (x > 7 ? 0.3 : 0)))
    p.rect(f(6), 1, 1, 8, tone(STONE, -0.4))
    for (let y = 2; y < 8; y++) for (let x = 7; x < 8 + (y - 1) * 0.66; x++) p.put(f(x), y, tone(PAPER, 0.75 - (x - 7) * 0.12))
    for (let y = 3; y < 8; y++) for (let x = 5; x > 5 - (y - 2) * 0.6; x--) p.put(f(x), y, tone(GOLD, 0.5 - (5 - x) * 0.1))
    p.end({ ink: 0.75, shadow: 0 })
    const c = p.canvas()
    this.ships[k] = c
    return c
  }

  /** Cuello, cabeza y lomo de un plesiosaurio que asoma. */
  private swimmerArt(): HTMLCanvasElement {
    const hit = this.swimmers[0]
    if (hit) return hit
    const p = new Painter(15, 10)
    const r = ramp('#3f8f8c', 1, '#12304c', '#e0ffd8')
    p.begin()
    p.line(10, 9, 12, 3, 2, tone(r, 0.35))
    p.rect(11, 2, 4, 2, tone(r, 0.5))
    p.put(13, 2, INK)
    p.area(1, 5, 9, 10, (x, y) => (Math.hypot((x - 4.5) / 4, (y - 10) / 4) > 1 ? null : tone(r, 0.5 - (y - 5) * 0.14 - (x - 4) * 0.08)))
    p.end({ ink: 0.7, shadow: 0 })
    const c = p.canvas()
    this.swimmers[0] = c
    return c
  }
}

function leg(i: number): number {
  const a = LANE[i - 1]
  const b = LANE[i]
  return a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0
}

/** Farallones y bajos sueltos entre las islas. */
function reefs(p: Painter): void {
  for (const [i, [x, y, r]] of ([[17, 14, 3], [222, 26, 4], [15, 66, 3], [113, 52, 2.4], [229, 124, 3.4], [326, 126, 3], [15, 180, 3], [104, 236, 3], [196, 236, 2.6], [16, 238, 2.6], [228, 276, 3], [282, 270, 4], [292, 276, 2.6], [326, 256, 3], [270, 286, 2.4], [14, 288, 2.6], [331, 182, 3.4], [274, 228, 3], [229, 74, 2.6]] as const).entries()) {
    p.area(x - r * 2.4, y - 2, x + r * 2.4, y + 4, (px, py) => (Math.hypot((px - x) / (r * 2.3), (py - y - 0.5) / 3) > 1 ? null : tone(SHALLOW, 0.35)))
    p.begin()
    p.area(x - r, y - r * 1.5, x + r + 1, y + 1, (px, py) => {
      const dx = (px - x) / r
      const top = r * 1.5 * (1 - dx * dx) * (0.7 + p.noise(px, 0, 2, i) * 0.6)
      return y - py > top ? null : tone(STONE, 0.35 - dx * 0.55 - (y - py < 1 ? 0.5 : 0))
    })
    p.end({ ink: 0.55, shadow: 0 })
    p.rect(x - r - 1, y + 1, r * 2 + 3, 1, FOAM, 0.75)
  }
}

/** Rosa de los vientos: ocho puntas de doble cara sobre un disco de papel. */
function compass(p: Painter, cx: number, cy: number): void {
  p.begin()
  p.area(cx - 20, cy - 20, cx + 21, cy + 21, (x, y) => {
    const d = Math.hypot(x - cx, y - cy)
    if (d > 17.5) return null
    return d > 15.5 ? tone(GOLD, 0.2 - (x - cx + y - cy) * 0.03) : d > 14.4 ? INK : tone(PAPER, 0.4 - (x - cx + y - cy) * 0.02 + (p.noise(x, y, 4, 2) - 0.5) * 0.3)
  })
  p.end({ ink: 0.75, shadow: 0.4 })
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    p.put(cx + Math.cos(a) * 13, cy + Math.sin(a) * 13, INK, i % 3 ? 0.45 : 0.9)
  }
  const point = (a: number, len: number, wide: number, l: RGB, d: RGB): void => {
    const ux = Math.cos(a)
    const uy = Math.sin(a)
    p.area(cx - 20, cy - 20, cx + 21, cy + 21, (x, y) => {
      const t = (x - cx) * ux + (y - cy) * uy
      const s = -(x - cx) * uy + (y - cy) * ux
      return t < 0 || t > len || Math.abs(s) > wide * (1 - t / len) + 0.25 ? null : s < 0 ? l : d
    })
  }
  for (const k of [1, 3, 5, 7]) point((k * Math.PI) / 4, 10, 2.4, tone(PAPER, -0.35), tone(PAPER, -0.8))
  for (const k of [0, 1, 2]) point((k * Math.PI) / 2, 14, 3, tone(SEA, 0.35), tone(SEA, -0.5))
  point(-Math.PI / 2, 17, 3.2, rgb('#f4604a'), rgb('#a42c30'))
  p.area(cx - 2, cy - 2, cx + 3, cy + 3, (x, y) => (Math.hypot(x - cx, y - cy) < 2.3 ? tone(GOLD, 0.6 - (x - cx) * 0.2) : null))
}

/** Marco graduado de carta náutica. */
function frame(p: Painter): void {
  const M = FRAME
  p.area(0, 0, MAP_W, MAP_H, (x, y) => {
    const d = Math.min(x, y, MAP_W - 1 - x, MAP_H - 1 - y)
    if (d >= M) return null
    if (d === M - 1 || d === 0) return INK
    const along = d === Math.min(x, MAP_W - 1 - x) ? y : x
    if (d >= 2 && d <= 3) return Math.floor((along + 10) / 20) % 2 ? INK : tone(PAPER, 0.5)
    return tone(PAPER, 0.15 + (x < M || y < M ? 0.25 : -0.1))
  })
  // Meridianos y paralelos muy tenues sobre el agua.
  for (let x = 70; x < MAP_W - 20; x += 80) p.glaze(x, M, 1, MAP_H - M * 2, tone(PAPER, 0.6), () => 0.1)
  for (let y = 70; y < MAP_H - 20; y += 56) p.glaze(M, y, MAP_W - M * 2, 1, tone(PAPER, 0.6), () => 0.1)
}
