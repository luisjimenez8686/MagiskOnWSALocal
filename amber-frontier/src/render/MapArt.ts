import type { AtlasState } from '../game/world/AtlasSystem'
import { BIOME_IDS, type BiomeId } from '../game/world/biomes'
import { fill, ooval, orect, otri, oval, stroke } from './sprites/hdDraw'
import { createCanvas, ctx2d, px } from './sprites/pixelArt'
import { toonPass } from './backgrounds/toonPass'

/**
 * (F4·31) Mapa del archipiélago para el panel de la Tableta (340×150). El mar y las islas se hornean
 * una vez; la niebla de cada isla se hornea por combinación de sectores (16 por isla) y se cachea.
 * Por frame solo se copian lienzos y se dibujan los pulsos de avistamiento (sin crear objetos).
 */
export const MAP_W = 340
export const MAP_H = 150

interface Isle { readonly cx: number; readonly cy: number; readonly rx: number; readonly ry: number }

export const ISLES: Readonly<Record<BiomeId, Isle>> = {
  // (L4·28) Doce islas en tres filas; ninguna costa toca a otra y la rosa de los vientos queda al sureste.
  geothermal_rift: { cx: 58, cy: 27, rx: 25, ry: 15 },
  amber_canyon: { cx: 131, cy: 28, rx: 31, ry: 18 },
  frost_plateau: { cx: 211, cy: 27, rx: 32, ry: 17 },
  mirror_salt: { cx: 296, cy: 28, rx: 33, ry: 17 },
  fern_valley: { cx: 42, cy: 76, rx: 33, ry: 20 },
  tar_marsh: { cx: 114, cy: 77, rx: 28, ry: 17 },
  primordial_canopy: { cx: 181, cy: 75, rx: 28, ry: 19 },
  ash_peaks: { cx: 244, cy: 74, rx: 24, ry: 20 },
  permian_basin: { cx: 306, cy: 77, rx: 27, ry: 19 },
  coral_lagoon: { cx: 78, cy: 125, rx: 34, ry: 18 },
  magnolia_vale: { cx: 160, cy: 125, rx: 32, ry: 18 },
  ochre_dunes: { cx: 242, cy: 124, rx: 33, ry: 18 },
}

/** (L2·50) Rutas de navegación dibujadas en la carta (orden de exploración). */
const ROUTES: ReadonlyArray<readonly [BiomeId, BiomeId]> = [
  ['fern_valley', 'geothermal_rift'], ['fern_valley', 'amber_canyon'], ['fern_valley', 'tar_marsh'], ['fern_valley', 'coral_lagoon'],
  ['amber_canyon', 'tar_marsh'], ['amber_canyon', 'frost_plateau'], ['tar_marsh', 'primordial_canopy'], ['frost_plateau', 'ash_peaks'],
  ['frost_plateau', 'mirror_salt'], ['primordial_canopy', 'ash_peaks'], ['primordial_canopy', 'magnolia_vale'], ['ash_peaks', 'ochre_dunes'],
  ['ash_peaks', 'permian_basin'], ['permian_basin', 'mirror_salt'], ['coral_lagoon', 'magnolia_vale'], ['magnolia_vale', 'ochre_dunes'],
  ['ochre_dunes', 'permian_basin'],
]

const LAND: Readonly<Record<BiomeId, readonly [string, string, string]>> = {
  fern_valley: ['#4d7c0f', '#65a30d', '#166534'],
  amber_canyon: ['#c2410c', '#ea580c', '#fbbf24'],
  tar_marsh: ['#3f6212', '#57534e', '#365314'],
  frost_plateau: ['#e2e8f0', '#f8fafc', '#14532d'],
  coral_lagoon: ['#fde68a', '#fcd34d', '#22d3ee'],
  ash_peaks: ['#44403c', '#57534e', '#f97316'],
  ochre_dunes: ['#e0a558', '#edbf78', '#a34a28'],
  primordial_canopy: ['#2f6b3a', '#3f7f3a', '#8a4b2e'],
  magnolia_vale: ['#79ad66', '#9cc68a', '#f4a3c6'],
  permian_basin: ['#a8412b', '#c45a37', '#2dd4bf'],
  mirror_salt: ['#dbe7fa', '#f8fbff', '#f4b9d0'],
  geothermal_rift: ['#2a2238', '#3b3150', '#22d3ee'],
}

/** (L3·29) Migración del día en la carta: isla de origen y de llegada. */
export interface MapMigration {
  from: BiomeId
  to: BiomeId
}

/** Isla bajo el punto (coordenadas del lienzo), o null. */
export function isleAt(x: number, y: number): BiomeId | null {
  for (const id of BIOME_IDS) {
    const s = ISLES[id]
    const dx = (x - s.cx) / (s.rx + 4)
    const dy = (y - s.cy) / (s.ry + 4)
    if (dx * dx + dy * dy <= 1) return id
  }
  return null
}

/** Ruido determinista 0–1 por píxel. */
function hash(x: number, y: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** ¿Está el píxel dentro de la costa (elipse con borde irregular)? */
function inside(s: Isle, x: number, y: number): boolean {
  const dx = (x - s.cx) / s.rx
  const dy = (y - s.cy) / s.ry
  const d = dx * dx + dy * dy
  const ang = Math.atan2(dy, dx)
  const wob = 0.86 + 0.1 * Math.sin(ang * 5 + s.cx) + 0.06 * Math.sin(ang * 11 + s.cy)
  return d <= wob * wob
}

export class MapArt {
  private base: HTMLCanvasElement | null = null
  private readonly fog = new Map<number, HTMLCanvasElement>()
  private tent: HTMLCanvasElement | null = null

  draw(ctx: CanvasRenderingContext2D, atlas: AtlasState, sectors: (b: BiomeId) => number, unlocked: (b: BiomeId) => boolean, here: BiomeId, selected: BiomeId | null, time: number, migration: MapMigration | null = null): void {
    ctx.drawImage(this.baseArt(), 0, 0)
    for (let i = 0; i < BIOME_IDS.length; i++) {
      const id = BIOME_IDS[i]
      if (!id) continue
      const s = ISLES[id]
      const n = unlocked(id) ? sectors(id) : 0
      if (n < 4) ctx.drawImage(this.fogArt(i, n), s.cx - s.rx - 3, s.cy - s.ry - 3)
      const camp = atlas.camps[id]
      for (let c = 0; c < camp; c++) ctx.drawImage(this.tentArt(), s.cx - 10 + c * 7, s.cy + s.ry - 12)
      if (id === here) {
        const bob = Math.round(Math.sin(time * 4) * 1.5)
        ctx.fillStyle = '#0b1210'
        ctx.fillRect(s.cx - 2, s.cy - s.ry - 9 + bob, 5, 5)
        ctx.fillStyle = '#f59e0b'
        ctx.fillRect(s.cx - 1, s.cy - s.ry - 8 + bob, 3, 3)
        ctx.fillRect(s.cx, s.cy - s.ry - 4 + bob, 1, 3)
      }
      if (id === selected) {
        ctx.strokeStyle = '#f59e0b'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.ellipse(s.cx + 0.5, s.cy + 0.5, s.rx + 4, s.ry + 4, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    // (F4·33) Pulsos de radar de los avistamientos en vivo.
    for (const sg of atlas.sightings) {
      const s = ISLES[sg.biome]
      const qx = sg.sector % 2 === 0 ? -0.45 : 0.45
      const qy = sg.sector < 2 ? -0.4 : 0.4
      const x = s.cx + qx * s.rx
      const y = s.cy + qy * s.ry
      for (let k = 0; k < 2; k++) {
        const ph = (time * 0.7 + k * 0.5) % 1
        ctx.globalAlpha = 1 - ph
        ctx.strokeStyle = '#fde047'
        ctx.beginPath()
        ctx.arc(x, y, 2 + ph * 12, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = '#fde047'
      ctx.fillRect(x - 1, y - 1, 3, 3)
    }
    if (migration) this.drawMigration(ctx, migration, time)
  }

  /**
   * (L3·29) Ruta migratoria del día: arco punteado que avanza desde la isla de origen hasta la de
   * llegada, donde late el icono migratorio (sin crear objetos por frame).
   */
  private drawMigration(ctx: CanvasRenderingContext2D, m: MapMigration, time: number): void {
    const p = ISLES[m.from]
    const q = ISLES[m.to]
    const mx = (p.cx + q.cx) / 2
    const my = Math.max(8, Math.min(p.cy, q.cy) - 26)
    const steps = 28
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
      ctx.fillStyle = '#1a2421'
      ctx.fillRect(x - 1, y - 1, 4, 4)
      ctx.fillStyle = lit ? '#fde047' : '#fb923c'
      ctx.fillRect(x, y, 2, 2)
    }
    // Insignia dentro de la isla de llegada: aro ámbar que late y ave migratoria aleteando.
    const cy = q.cy - Math.round(q.ry * 0.2) + Math.round(Math.sin(time * 3))
    ctx.globalAlpha = 0.3 + 0.2 * Math.sin(time * 4)
    oval(ctx, q.cx, cy, 13, 13, '#fde047')
    ctx.globalAlpha = 1
    oval(ctx, q.cx, cy, 11, 11, '#1a2421')
    oval(ctx, q.cx, cy, 10, 10, '#f59e0b')
    oval(ctx, q.cx, cy, 8, 8, '#1a2421')
    const up = Math.floor(time * 4) % 2 === 0 ? -4 : 2
    stroke(ctx, q.cx - 6, cy + up, q.cx, cy, 2, '#f8fafc')
    stroke(ctx, q.cx + 6, cy + up, q.cx, cy, 2, '#f8fafc')
    fill(ctx, q.cx - 1, cy, 3, 3, '#fde047')
  }

  private baseArt(): HTMLCanvasElement {
    if (this.base) return this.base
    const c = createCanvas(MAP_W, MAP_H)
    const g = ctx2d(c)
    // Mar con oleaje y bajíos.
    for (let y = 0; y < MAP_H; y++) {
      const k = y / MAP_H
      g.fillStyle = k < 0.5 ? '#0c4a6e' : '#075985'
      g.fillRect(0, y, MAP_W, 1)
    }
    for (let i = 0; i < 260; i++) {
      const x = Math.floor(hash(i, 7) * MAP_W)
      const y = Math.floor(hash(i, 13) * MAP_H)
      fill(g, x, y, 3, 1, hash(i, 3) < 0.5 ? '#0e7490' : '#38bdf8')
    }
    // (L2·50) Rutas punteadas de navegación entre islas, bajo la tierra.
    for (const [from, to] of ROUTES) {
      const p = ISLES[from]
      const q = ISLES[to]
      const steps = Math.max(1, Math.round(Math.hypot(q.cx - p.cx, q.cy - p.cy) / 2))
      for (let i = 0; i <= steps; i += 3) {
        const k = i / steps
        fill(g, Math.round(p.cx + (q.cx - p.cx) * k), Math.round(p.cy + (q.cy - p.cy) * k), 2, 1, '#fef3c7')
      }
    }
    for (const id of BIOME_IDS) this.island(g, id)
    toonPass(c, 'mid')
    // Rosa de los vientos y rejilla de carta náutica.
    g.globalAlpha = 0.18
    for (let x = 34; x < MAP_W; x += 34) fill(g, x, 0, 1, MAP_H, '#e0f2fe')
    for (let y = 30; y < MAP_H; y += 30) fill(g, 0, y, MAP_W, 1, '#e0f2fe')
    g.globalAlpha = 1
    // Rosa de los vientos en el mar libre del sureste.
    const rx = 311
    const ry = 126
    ooval(g, rx, ry, 14, 14, '#0c4a6e', undefined, '#7dd3fc')
    otri(g, rx - 3, ry, rx, ry - 12, rx + 3, ry, '#f8fafc')
    otri(g, rx - 3, ry, rx, ry + 12, rx + 3, ry, '#94a3b8')
    otri(g, rx, ry - 3, rx - 11, ry, rx, ry + 3, '#cbd5e1')
    otri(g, rx, ry - 3, rx + 11, ry, rx, ry + 3, '#94a3b8')
    fill(g, rx - 1, ry - 1, 3, 3, '#f59e0b')
    this.base = c
    return c
  }

  private island(g: CanvasRenderingContext2D, id: BiomeId): void {
    const s = ISLES[id]
    const [a, b, f] = LAND[id]
    // Bajío claro alrededor de la costa.
    const shallow: Isle = { cx: s.cx, cy: s.cy, rx: s.rx + 4, ry: s.ry + 3 }
    for (let y = s.cy - s.ry - 4; y <= s.cy + s.ry + 4; y++) {
      for (let x = s.cx - s.rx - 5; x <= s.cx + s.rx + 5; x++) {
        if (inside(shallow, x, y) && !inside(s, x, y)) px(g, x, y, '#22d3ee')
      }
    }
    for (let y = s.cy - s.ry; y <= s.cy + s.ry; y++) {
      for (let x = s.cx - s.rx; x <= s.cx + s.rx; x++) {
        if (!inside(s, x, y)) continue
        const edge = !inside(s, x + 1, y) || !inside(s, x - 1, y) || !inside(s, x, y + 1) || !inside(s, x, y - 1)
        const n = hash(x, y)
        px(g, x, y, edge ? (id === 'frost_plateau' || id === 'mirror_salt' ? '#cbd5e1' : '#fcd34d') : n < 0.55 ? a : b)
      }
    }
    // Atrezo propio de cada bioma.
    const r = (k: number): number => hash(s.cx + k, s.cy - k)
    switch (id) {
      case 'fern_valley':
        for (let i = 0; i < 9; i++) ooval(g, Math.round(s.cx - s.rx * 0.6 + r(i) * s.rx * 1.2), Math.round(s.cy - s.ry * 0.5 + r(i + 20) * s.ry), 3, 3, f)
        break
      case 'amber_canyon':
        for (let i = 0; i < 3; i++) orect(g, Math.round(s.cx - 20 + i * 14), Math.round(s.cy - 6 + (i % 2) * 6), 9, 6, '#9a3412')
        fill(g, s.cx - 3, s.cy + 6, 3, 3, f)
        break
      case 'tar_marsh':
        for (let i = 0; i < 4; i++) ooval(g, Math.round(s.cx - 18 + i * 12), Math.round(s.cy - 4 + (i % 2) * 8), 5, 2, '#1c1917')
        for (let i = 0; i < 6; i++) fill(g, Math.round(s.cx - 22 + r(i) * 44), Math.round(s.cy - 12 + r(i + 9) * 22), 1, 3, f)
        break
      case 'frost_plateau':
        for (let i = 0; i < 3; i++) otri(g, s.cx - 22 + i * 15, s.cy + 2, s.cx - 15 + i * 15, s.cy - 14, s.cx - 8 + i * 15, s.cy + 2, '#94a3b8')
        for (let i = 0; i < 6; i++) otri(g, s.cx - 20 + i * 8, s.cy + 14, s.cx - 17 + i * 8, s.cy + 5, s.cx - 14 + i * 8, s.cy + 14, f)
        break
      case 'coral_lagoon':
        ooval(g, s.cx, s.cy, Math.round(s.rx * 0.6), Math.round(s.ry * 0.55), '#06b6d4', undefined, '#0e7490')
        for (let i = 0; i < 5; i++) fill(g, Math.round(s.cx - 16 + i * 8), s.cy + 1, 2, 2, '#f472b6')
        break
      case 'ash_peaks':
        otri(g, s.cx - 18, s.cy + 12, s.cx, s.cy - 20, s.cx + 18, s.cy + 12, '#292524')
        fill(g, s.cx - 3, s.cy - 18, 7, 3, f)
        fill(g, s.cx - 1, s.cy - 15, 2, 14, '#ea580c')
        break
      case 'ochre_dunes':
        // Dunas en media luna y un arco de arenisca.
        for (let i = 0; i < 4; i++) {
          stroke(g, s.cx - 24 + i * 11, s.cy + 8 - (i % 2) * 5, s.cx - 18 + i * 11, s.cy + 4 - (i % 2) * 5, 1, '#f8d99c')
          stroke(g, s.cx - 18 + i * 11, s.cy + 4 - (i % 2) * 5, s.cx - 12 + i * 11, s.cy + 9 - (i % 2) * 5, 1, '#b97a3a')
        }
        ooval(g, s.cx + 2, s.cy - 3, 9, 8, f, s.cy + 2)
        oval(g, s.cx + 2, s.cy - 1, 5, 5, a, s.cy + 2)
        fill(g, s.cx - 6, s.cy - 6, 5, 1, '#efc083')
        break
      case 'primordial_canopy':
        // Secuoyas que sobresalen del dosel.
        for (let i = 0; i < 11; i++) ooval(g, Math.round(s.cx - s.rx * 0.65 + r(i) * s.rx * 1.3), Math.round(s.cy - s.ry * 0.3 + r(i + 20) * s.ry * 0.95), 4, 3, i % 2 ? '#4b8f45' : b)
        for (let i = 0; i < 4; i++) {
          const x = s.cx - 16 + i * 11
          fill(g, x, s.cy - 10 + (i % 2) * 4, 2, 11, f)
          otri(g, x - 4, s.cy - 6 + (i % 2) * 4, x + 1, s.cy - 16 + (i % 2) * 4, x + 6, s.cy - 6 + (i % 2) * 4, '#5d9d4a')
        }
        break
      case 'magnolia_vale':
        for (let i = 0; i < 9; i++) {
          const x = Math.round(s.cx - s.rx * 0.65 + r(i) * s.rx * 1.3)
          const y = Math.round(s.cy - s.ry * 0.45 + r(i + 20) * s.ry * 0.9)
          fill(g, x, y + 2, 1, 3, '#7b5a56')
          ooval(g, x, y, 3, 2, i % 3 ? f : '#fbd3e3')
          px(g, x - 1, y - 1, '#fff1f6')
        }
        stroke(g, s.cx - 6, s.cy - 12, s.cx + 4, s.cy + 12, 1, '#7dd3fc')
        break
      case 'permian_basin':
        for (let i = 0; i < 3; i++) {
          ooval(g, s.cx - 13 + i * 13, s.cy + 3 - (i % 2) * 9, 5, 2, '#edc75c')
          oval(g, s.cx - 13 + i * 13, s.cy + 3 - (i % 2) * 9, 3, 1, f)
        }
        for (const dx of [-8, 14] as const) {
          otri(g, s.cx + dx - 4, s.cy - 4, s.cx + dx, s.cy - 11, s.cx + dx + 4, s.cy - 4, '#8a2f24')
          oval(g, s.cx + dx, s.cy - 14, 2, 1, '#d8b4fe')
        }
        for (let i = 0; i < 5; i++) fill(g, Math.round(s.cx - 18 + r(i) * 36), Math.round(s.cy + 6 + r(i + 9) * 6), 1, 3, '#5a7a34')
        break
      case 'mirror_salt':
        // Lámina de agua con el cielo dentro y conos de sal.
        ooval(g, s.cx, s.cy + 1, Math.round(s.rx * 0.66), Math.round(s.ry * 0.5), '#8ec9f7', undefined, '#7f93c9')
        fill(g, s.cx - 12, s.cy, 9, 1, '#ffffff')
        fill(g, s.cx + 2, s.cy + 4, 11, 1, '#ffd6e7')
        for (const dx of [-20, -11, 14, 22] as const) otri(g, s.cx + dx - 4, s.cy - 3, s.cx + dx, s.cy - 11, s.cx + dx + 4, s.cy - 3, '#ffffff')
        fill(g, s.cx - 1, s.cy - 10, 3, 6, f)
        break
      case 'geothermal_rift':
        // Boca de la sima: cráter oscuro con río de magma y hongos luminosos en el borde.
        ooval(g, s.cx, s.cy, 12, 7, '#120e1a', undefined, '#4a3f5e')
        stroke(g, s.cx - 10, s.cy + 1, s.cx + 10, s.cy + 3, 1, '#f97316')
        px(g, s.cx - 2, s.cy + 2, '#fde047')
        for (let i = 0; i < 5; i++) ooval(g, Math.round(s.cx - 18 + i * 9), Math.round(s.cy - 9 + (i % 2) * 17), 1, 1, i % 2 ? '#a78bfa' : f)
        break
    }
  }

  /** Niebla de una isla con `n` sectores revelados (orden: NO, NE, SO, SE). */
  private fogArt(index: number, n: number): HTMLCanvasElement {
    const key = index * 8 + n
    const hit = this.fog.get(key)
    if (hit) return hit
    const id = BIOME_IDS[index] ?? 'fern_valley'
    const s = ISLES[id]
    const w = s.rx * 2 + 7
    const h = s.ry * 2 + 7
    const c = createCanvas(w, h)
    const g = ctx2d(c)
    const ox = s.cx - s.rx - 3
    const oy = s.cy - s.ry - 3
    const big: Isle = { cx: s.cx, cy: s.cy, rx: s.rx + 3, ry: s.ry + 3 }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const wx = x + ox
        const wy = y + oy
        if (!inside(big, wx, wy)) continue
        const q = (wx >= s.cx ? 1 : 0) + (wy >= s.cy ? 2 : 0)
        if (q < n) continue
        const v = hash(wx * 3, wy * 5)
        px(g, x, y, v < 0.33 ? '#cbd5e1' : v < 0.8 ? '#e2e8f0' : '#94a3b8')
      }
    }
    this.fog.set(key, c)
    return c
  }

  private tentArt(): HTMLCanvasElement {
    if (this.tent) return this.tent
    const c = createCanvas(7, 7)
    const g = ctx2d(c)
    otri(g, 0, 6, 3, 0, 6, 6, '#f59e0b')
    fill(g, 3, 3, 1, 3, '#78350f')
    this.tent = c
    return c
  }
}
