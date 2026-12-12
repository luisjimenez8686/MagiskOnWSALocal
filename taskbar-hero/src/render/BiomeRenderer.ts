import { GROUND_HEIGHT } from '../game/config'
import type { DayPhase } from '../game/world/DayNightSystem'
import { decorPositions, decorWorldIndex, type BiomeId, type BiomeSystem } from '../game/world/BiomeSystem'
import { createCanvas, ctx2d, drawMap, type Palette } from './sprites/pixelArt'
import { outlined, toonPass } from './backgrounds/toonPass'

/** Escala del pixel art del suelo (igual que los personajes). */
const PX = 3

interface GroundArt {
  rows: string[]
  palette: Palette
}

/** Baldosas de suelo 16x4 (x3 = 48x12 px). Solo se dibuja esta franja: nunca cielo ni fondo. */
const GROUND: Readonly<Record<BiomeId, GroundArt>> = {
  forest: {
    rows: ['GgGGgGGGgGGgGGGg', 'gggggggggggggggg', 'DdDDDDdDDDDDdDDD', 'DDDdDDDDDDdDDDDD'],
    palette: { G: '#4ade80', g: '#22c55e', D: '#78350f', d: '#92400e' },
  },
  catacombs: {
    rows: ['SSSSSSSmSSSSSSSm', 'sssssssmsssssssm', 'sssmsssssssmssss', 'mmmmmmmmmmmmmmmm'],
    palette: { S: '#9ca3af', s: '#6b7280', m: '#374151' },
  },
  volcano: {
    rows: ['OoOOOOoOOOOOoOOO', 'OOOLOOOOOOOOLlOO', 'OOLlLOOOOOOOOLOO', 'OOOOOOOOLOOOOOOO'],
    palette: { O: '#2a2238', o: '#3b2f4f', L: '#f97316', l: '#fbbf24' },
  },
  tundra: {
    rows: ['WWWWWWWWWWWWWWWW', 'WwWWWWwWWWWWWwWW', 'IIiIIIIIIiIIIIII', 'IIIIIiIIIIIIIiII'],
    palette: { W: '#f8fafc', w: '#e2e8f0', I: '#bfdbfe', i: '#93c5fd' },
  },
  coast: {
    rows: ['sSssSssssSsssSss', 'ssssssWssssssssW', 'dddDddddddDddddd', 'DdddddDddddddDdd'],
    palette: { S: '#fde68a', s: '#fcd34d', W: '#f8fafc', d: '#a16207', D: '#854d0e' },
  },
  astral: {
    rows: ['MMMMmMMMMMMMmMMM', 'MgMMMMMMMgMMMMMM', 'nnnNnnnnnnnNnnnn', 'nNnnnnnnNnnnnnnN'],
    palette: { M: '#c7d2fe', m: '#e0e7ff', g: '#fde68a', n: '#4338ca', N: '#6366f1' },
  },
  void: {
    rows: ['VVvVVVVgVVVvVVVV', 'VVVVvVVVVVVVVvVV', 'kkKkkkkkkKkkkkkk', 'kKkkkkkpkkkkkKkk'],
    palette: { V: '#4c1d95', v: '#7c3aed', g: '#fbbf24', k: '#1e1b4b', K: '#312e81', p: '#c084fc' },
  },
}

const DECOR: Readonly<Record<BiomeId, readonly GroundArt[]>> = {
  forest: [
    { rows: ['.gg..', 'gGggg', 'ggggG'], palette: { g: '#16a34a', G: '#4ade80' } },
    { rows: ['.r.', 'rYr', '.g.', '.g.'], palette: { r: '#f472b6', Y: '#fde047', g: '#16a34a' } },
  ],
  catacombs: [{ rows: ['kbk', '.b.', '.b.', '.b.'], palette: { k: '#1a1c2c', b: '#78350f' } }],
  volcano: [
    { rows: ['..kk..', '.koLok', 'kooook'], palette: { k: '#1a1c2c', o: '#3b2f4f', L: '#f97316' } },
    { rows: ['.kk.', 'kook'], palette: { k: '#1a1c2c', o: '#4c3d63' } },
  ],
  tundra: [
    { rows: ['.c.', 'cCc', '.c.'], palette: { c: '#93c5fd', C: '#e0f2fe' } },
    { rows: ['.WW.', 'WWWW'], palette: { W: '#f1f5f9' } },
  ],
  coast: [
    // Concha, ancla varada y algas.
    { rows: ['.pp.', 'pPPp', 'pppp'], palette: { p: '#fda4af', P: '#fff1f2' } },
    { rows: ['.a.', 'aaa', '.a.', 'a.a'], palette: { a: '#475569' } },
    { rows: ['g.g', 'gg.', '.gg', '.g.'], palette: { g: '#15803d' } },
  ],
  astral: [
    // Cristales flotantes y columnas rotas.
    { rows: ['.c.', 'cCc', 'cCc', '.c.'], palette: { c: '#a78bfa', C: '#f5f3ff' } },
    { rows: ['MM', 'Mm', 'Mm', 'MM'], palette: { M: '#c7d2fe', m: '#818cf8' } },
  ],
  void: [
    // Fragmento de columna caída y esquirla de eclipse.
    { rows: ['.KK.', 'KkkK', 'Kkkk'], palette: { K: '#6366f1', k: '#312e81' } },
    { rows: ['.g.', 'pgp', '.p.'], palette: { g: '#fbbf24', p: '#a855f7' } },
  ],
}

function bake(art: GroundArt): HTMLCanvasElement {
  const w = Math.max(...art.rows.map((r) => r.length))
  const c = createCanvas(w, art.rows.length)
  drawMap(ctx2d(c), art.rows, art.palette, 0, 0)
  return c
}

export class BiomeRenderer {
  private readonly ground = new Map<BiomeId, HTMLCanvasElement>()
  private readonly decor = new Map<BiomeId, HTMLCanvasElement[]>()
  private readonly positions: number[] = []

  constructor() {
    for (const id of Object.keys(GROUND) as BiomeId[]) {
      const ground = bake(GROUND[id])
      toonPass(ground, 'mid')
      this.ground.set(id, ground)
      this.decor.set(id, DECOR[id].map((d) => outlined(bake(d), createCanvas)))
    }
  }

  private phase: DayPhase = 'day'

  draw(
    ctx: CanvasRenderingContext2D,
    biome: BiomeSystem,
    width: number,
    height: number,
    phase: DayPhase = 'day',
    groundImg?: HTMLImageElement,
  ): void {
    this.phase = phase
    const id = biome.current.id
    const top = height - GROUND_HEIGHT
    // Suelo externo opcional (layer3 del escenario) o baldosa procedural.
    const tile = groundImg ?? this.ground.get(id)
    if (tile) {
      const tw = (tile.width * GROUND_HEIGHT) / tile.height
      const offset = -Math.floor(biome.scrollX % tw)
      for (let x = offset; x < width; x += tw) ctx.drawImage(tile, x, top, tw, GROUND_HEIGHT)
    }
    this.drawDecor(ctx, biome, id, width, top)
    this.tintGround(ctx, width, top)
    this.drawAmbient(ctx, biome)
  }

  /**
   * Tinte del atardecer / noche SOLO sobre los píxeles ya dibujados (suelo y decoración):
   * 'source-atop' respeta el alfa, así que el escritorio transparente nunca se oscurece.
   */
  private tintGround(ctx: CanvasRenderingContext2D, width: number, top: number): void {
    if (this.phase === 'day') return
    ctx.save()
    ctx.globalCompositeOperation = 'source-atop'
    ctx.fillStyle = this.phase === 'dusk' ? 'rgba(251, 146, 60, 0.2)' : 'rgba(30, 41, 99, 0.32)'
    ctx.fillRect(0, top - 40, width, GROUND_HEIGHT + 60)
    ctx.restore()
  }

  private drawDecor(ctx: CanvasRenderingContext2D, biome: BiomeSystem, id: BiomeId, width: number, top: number): void {
    const variants = this.decor.get(id)
    if (!variants || variants.length === 0) return
    const count = decorPositions(biome.scrollX, width, this.positions)
    for (let i = 0; i < count; i++) {
      const sx = this.positions[i] ?? 0
      const wi = decorWorldIndex(sx, biome.scrollX)
      const art = variants[Math.abs(wi) % variants.length]
      if (!art) continue
      const w = art.width * PX
      const h = art.height * PX
      const x = Math.round(sx - w / 2)
      const y = top - h + PX
      ctx.drawImage(art, x, y, w, h)
      if (id === 'catacombs') this.drawFlame(ctx, x + PX, y + PX, biome.time + wi)
    }
  }

  /** Llama de antorcha parpadeante (2 px de arte x3). */
  private drawFlame(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
    const flicker = Math.floor(t * 8) % 3
    const night = this.phase === 'night'
    ctx.fillStyle = night ? 'rgba(251, 146, 60, 0.32)' : 'rgba(251, 146, 60, 0.18)'
    if (night) ctx.fillRect(x - PX * 2, y - PX * 4, PX * 7, PX * 6)
    else ctx.fillRect(x - PX, y - PX * 3, PX * 5, PX * 4)
    ctx.fillStyle = '#f97316'
    ctx.fillRect(x, y - PX, PX * 3, PX)
    ctx.fillStyle = '#fde047'
    ctx.fillRect(x + PX * (flicker === 0 ? 0 : flicker === 1 ? 1 : 2), y - PX * 2, PX, PX)
    ctx.fillRect(x + PX, y - PX, PX, PX)
  }

  private drawAmbient(ctx: CanvasRenderingContext2D, biome: BiomeSystem): void {
    const kind = biome.current.ambient
    for (const p of biome.ambient) {
      const t = p.age / p.life
      let color: string
      let alpha: number
      switch (kind) {
        case 'fireflies':
          color = '#d9f99d'
          alpha = (0.4 + 0.6 * Math.abs(Math.sin(p.age * 3 + p.phase))) * Math.min(1, (1 - t) * 3)
          break
        case 'torchSparks':
          color = '#fdba74'
          alpha = 1 - t
          break
        case 'embers':
          color = t < 0.5 ? '#fb923c' : '#ef4444'
          alpha = 1 - t
          break
        case 'snow':
          color = '#f8fafc'
          alpha = 0.85
          break
        case 'bubbles':
          color = '#a5f3fc'
          alpha = 0.7 * (1 - t)
          break
        case 'stardust':
          color = (Math.floor(p.age * 4 + p.phase) % 2 === 0) ? '#f5f3ff' : '#c4b5fd'
          alpha = (0.35 + 0.65 * Math.abs(Math.sin(p.age * 5 + p.phase))) * Math.min(1, (1 - t) * 3)
          break
      }
      if (this.phase === 'dusk' && kind !== 'snow') color = '#fdba74'
      const x = Math.round(p.x)
      const y = Math.round(p.y)
      if (this.phase === 'night' && kind !== 'snow') {
        // De noche las luces brillan más: halo suave alrededor.
        ctx.globalAlpha = Math.max(0, alpha) * 0.3
        ctx.fillStyle = color
        ctx.fillRect(x - 2, y - 2, 6, 6)
        alpha = Math.min(1, alpha * 1.4)
      }
      ctx.globalAlpha = Math.max(0, alpha)
      ctx.fillStyle = color
      ctx.fillRect(x, y, 2, 2)
    }
    ctx.globalAlpha = 1
  }
}
