import { GROUND_Y, TERRAIN } from '../game/config'
import type { DayPhase } from '../game/world/DayNightSystem'
import { TerrainSystem, type TerrainSpot } from '../game/world/TerrainSystem'
import { fill, ooval, oval } from './sprites/hdDraw'
import { OUTLINE } from './sprites/sheet'

/**
 * (F3·27) Terreno interactivo: veta de ámbar (brilla hasta que se recoge), matorral que se agita al
 * clicarlo, géiser con columna de vapor periódica y charco que refleja el cielo con ondas de lluvia.
 * Solo fillRect: sin asignaciones por frame.
 */
export class TerrainRenderer {
  draw(ctx: CanvasRenderingContext2D, spots: readonly TerrainSpot[], time: number, phase: DayPhase): void {
    for (const s of spots) {
      if (!s.active) continue
      const x = Math.round(s.x)
      if (s.kind === 'amber') this.amber(ctx, x, s.used, time)
      else if (s.kind === 'bush') this.bush(ctx, x, s.used, s.t, time)
      else if (s.kind === 'geyser') this.geyser(ctx, x, s, time)
      else if (s.kind === 'tarpit') this.tarpit(ctx, x, s.used, time)
      else if (s.kind === 'coral') this.coral(ctx, x, s.used, time)
      else if (s.kind === 'fissure') this.fissure(ctx, x, s.used, time)
      else this.puddle(ctx, x, time, phase)
    }
  }

  private amber(ctx: CanvasRenderingContext2D, x: number, used: boolean, time: number): void {
    ooval(ctx, x, GROUND_Y - 6, 15, 8, '#78716c', GROUND_Y + 2)
    oval(ctx, x - 5, GROUND_Y - 9, 6, 3, '#a8a29e')
    if (used) {
      fill(ctx, x - 2, GROUND_Y - 6, 4, 2, '#57534e')
      return
    }
    for (const [dx, dy, r] of [[-6, -5, 3], [3, -8, 2], [7, -3, 2]] as const) {
      ooval(ctx, x + dx, GROUND_Y + dy, r, r, '#f59e0b')
      fill(ctx, x + dx - 1, GROUND_Y + dy - 1, 1, 1, '#fef3c7')
    }
    // Destello intermitente para invitar al clic.
    if (Math.floor(time * 2) % 3 === 0) {
      const sx = x + 3 + (Math.floor(time * 2) % 2) * 4
      fill(ctx, sx, GROUND_Y - 16, 1, 5, '#fffbeb')
      fill(ctx, sx - 2, GROUND_Y - 14, 5, 1, '#fffbeb')
    }
  }

  private bush(ctx: CanvasRenderingContext2D, x: number, used: boolean, t: number, time: number): void {
    // Se agita solo un instante después del clic; antes tiembla de vez en cuando (algo hay dentro).
    const shake = used ? (t < 0.8 ? Math.round(Math.sin(t * 40) * 2) : 0) : (Math.floor(time * 1.5) % 4 === 0 ? (Math.floor(time * 20) % 2 ? 1 : -1) : 0)
    ooval(ctx, x + shake, GROUND_Y - 9, 15, 10, '#2f6a1a', GROUND_Y + 1)
    oval(ctx, x - 5 + shake, GROUND_Y - 12, 7, 5, '#4d9a3a')
    oval(ctx, x + 6 + shake, GROUND_Y - 10, 6, 4, '#4d9a3a')
    fill(ctx, x - 3 + shake, GROUND_Y - 17, 3, 2, '#86c25a')
    if (!used) {
      // Ojitos curiosos que asoman de vez en cuando.
      if (Math.floor(time * 0.7) % 3 === 1) {
        fill(ctx, x - 3 + shake, GROUND_Y - 9, 2, 2, OUTLINE)
        fill(ctx, x + 2 + shake, GROUND_Y - 9, 2, 2, OUTLINE)
        fill(ctx, x - 3 + shake, GROUND_Y - 9, 1, 1, '#fef3c7')
        fill(ctx, x + 2 + shake, GROUND_Y - 9, 1, 1, '#fef3c7')
      }
    }
  }

  private geyser(ctx: CanvasRenderingContext2D, x: number, s: TerrainSpot, time: number): void {
    ooval(ctx, x, GROUND_Y - 3, 16, 5, '#8b7355', GROUND_Y + 2)
    ooval(ctx, x, GROUND_Y - 5, 6, 2, '#1e293b')
    fill(ctx, x - 14, GROUND_Y - 3, 4, 1, '#d6c7a1')
    if (TerrainSystem.erupting(s)) {
      // Columna de vapor y agua: sube rápido y se abre arriba.
      const k = (s.t - (TERRAIN.geyserEvery - TERRAIN.geyserErupt)) / TERRAIN.geyserErupt
      const h = Math.round(70 * Math.sin(Math.min(1, k) * Math.PI))
      for (let y = 0; y < h; y += 3) {
        const w = 3 + Math.round(y / 10) + (Math.floor(time * 20 + y) % 2)
        fill(ctx, x - w, GROUND_Y - 6 - y, w * 2, 3, y % 6 === 0 ? '#e0f2fe' : '#f8fafc')
      }
      if (h > 20) {
        oval(ctx, x - 6, GROUND_Y - 6 - h, 8, 5, '#f1f5f9')
        oval(ctx, x + 7, GROUND_Y - 4 - h, 7, 4, '#e2e8f0')
      }
    } else {
      // Vapor tranquilo.
      for (let i = 0; i < 3; i++) {
        const tt = (time * 0.6 + i * 0.33) % 1
        oval(ctx, x + Math.round(Math.sin(time + i) * 3), Math.round(GROUND_Y - 8 - tt * 22), 2 + Math.round(tt * 3), 1 + Math.round(tt * 2), 'rgba(241,245,249,0.7)')
      }
    }
  }

  /** (L2·6) Pozo de brea: burbujas que revientan; dentro asoma un hueso fósil. */
  private tarpit(ctx: CanvasRenderingContext2D, x: number, used: boolean, time: number): void {
    ooval(ctx, x, GROUND_Y + 3, 20, 5, '#1c1917', undefined, '#0c0a09')
    fill(ctx, x - 12, GROUND_Y + 1, 7, 1, '#57534e')
    if (used) return
    fill(ctx, x + 4, GROUND_Y, 8, 2, '#e7e5e4')
    fill(ctx, x + 3, GROUND_Y - 1, 2, 2, '#e7e5e4')
    fill(ctx, x + 11, GROUND_Y - 1, 2, 2, '#e7e5e4')
    for (let i = 0; i < 3; i++) {
      const tt = (time * 0.8 + i * 0.37) % 1
      const r = 1 + Math.round(tt * 2)
      const bx = x - 10 + i * 8
      if (tt < 0.85) ooval(ctx, bx, GROUND_Y + 2 - Math.round(tt * 3), r, r, '#292524')
      else fill(ctx, bx - 2, GROUND_Y - 2, 1, 1, '#a8a29e')
    }
  }

  /** (L2·6) Coral brillante: ramas rosas con puntas que laten. */
  private coral(ctx: CanvasRenderingContext2D, x: number, used: boolean, time: number): void {
    ooval(ctx, x, GROUND_Y + 1, 12, 3, '#d6b77a')
    const glow = used ? '#9d174d' : Math.floor(time * 2) % 2 ? '#fbcfe8' : '#f9a8d4'
    for (const [dx, h] of [[-6, 12], [0, 18], [6, 10]] as const) {
      fill(ctx, x + dx - 1, GROUND_Y - h, 3, h, OUTLINE)
      fill(ctx, x + dx, GROUND_Y - h + 1, 1, h - 1, used ? '#831843' : '#ec4899')
      fill(ctx, x + dx - 1, GROUND_Y - h - 1, 3, 2, glow)
    }
    fill(ctx, x - 4, GROUND_Y - 8, 4, 1, used ? '#831843' : '#ec4899')
    fill(ctx, x + 1, GROUND_Y - 12, 4, 1, used ? '#831843' : '#ec4899')
  }

  /** (L2·6) Fisura de basalto: grieta con resplandor de lava que respira. */
  private fissure(ctx: CanvasRenderingContext2D, x: number, used: boolean, time: number): void {
    ooval(ctx, x, GROUND_Y - 2, 16, 5, '#292524', GROUND_Y + 2)
    const hot = used ? '#7c2d12' : Math.sin(time * 3) > 0 ? '#fb923c' : '#f97316'
    fill(ctx, x - 10, GROUND_Y - 3, 6, 1, hot)
    fill(ctx, x - 5, GROUND_Y - 2, 5, 1, hot)
    fill(ctx, x, GROUND_Y - 3, 6, 1, hot)
    fill(ctx, x + 5, GROUND_Y - 4, 5, 1, hot)
    if (!used) for (let i = 0; i < 2; i++) {
      const tt = (time * 0.7 + i * 0.5) % 1
      fill(ctx, x - 4 + i * 8, Math.round(GROUND_Y - 6 - tt * 16), 1, 1, tt < 0.6 ? '#fdba74' : '#78716c')
    }
  }

  private puddle(ctx: CanvasRenderingContext2D, x: number, time: number, phase: DayPhase): void {
    const sky = phase === 'night' ? '#1e3a8a' : phase === 'dusk' ? '#c084fc' : phase === 'dawn' ? '#fbcfe8' : '#bae6fd'
    ooval(ctx, x, GROUND_Y + 6, 24, 3, sky, undefined, '#3f2a16')
    fill(ctx, x - 14, GROUND_Y + 5, 9, 1, '#ffffff')
    // Ondas de las gotas.
    for (let i = 0; i < 2; i++) {
      const tt = (time * 1.4 + i * 0.5) % 1
      const r = 1 + Math.round(tt * 6)
      const cx = x - 10 + i * 18
      fill(ctx, cx - r, GROUND_Y + 6, 1, 1, '#e0f2fe')
      fill(ctx, cx + r, GROUND_Y + 6, 1, 1, '#e0f2fe')
    }
  }
}
