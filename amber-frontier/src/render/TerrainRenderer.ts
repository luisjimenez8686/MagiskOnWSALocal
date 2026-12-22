import { GROUND_Y, TERRAIN } from '../game/config'
import type { DayPhase } from '../game/world/DayNightSystem'
import { TerrainSystem, type TerrainSpot } from '../game/world/TerrainSystem'
import { fill, ooval, ostroke, oval, stroke } from './sprites/hdDraw'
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
      else if (s.kind === 'bone') this.bone(ctx, x, s.used, time)
      else if (s.kind === 'hangnest') this.hangnest(ctx, x, s.used, time)
      else if (s.kind === 'thermal') this.thermal(ctx, x, s.used, time)
      else if (s.kind === 'blossom') this.blossom(ctx, x, s.used, s.t, time)
      else if (s.kind === 'salt') this.salt(ctx, x, s.used, time)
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

  /** (L4·26) Hueso semienterrado: fémur de saurópodo (1 m) y vértebra que asoman de la arena. */
  private bone(ctx: CanvasRenderingContext2D, x: number, used: boolean, time: number): void {
    if (!used) {
      ostroke(ctx, x - 10, GROUND_Y - 1, x + 8, GROUND_Y - 22, 5, '#efe6d0')
      ooval(ctx, x + 7, GROUND_Y - 25, 4, 3, '#efe6d0')
      ooval(ctx, x + 13, GROUND_Y - 21, 3, 3, '#efe6d0')
      stroke(ctx, x - 8, GROUND_Y - 5, x + 6, GROUND_Y - 22, 1, '#fffaf0')
      ooval(ctx, x + 17, GROUND_Y - 4, 4, 4, '#d8cbb0', GROUND_Y)
      fill(ctx, x + 16, GROUND_Y - 12, 2, 5, '#d8cbb0')
      if (Math.floor(time * 2) % 3 === 0) {
        fill(ctx, x + 10, GROUND_Y - 32, 1, 5, '#fffbeb')
        fill(ctx, x + 8, GROUND_Y - 30, 5, 1, '#fffbeb')
      }
    } else oval(ctx, x + 2, GROUND_Y - 1, 11, 2, '#8a5a30')
    ooval(ctx, x, GROUND_Y + 1, 21, 4, '#dca45a', GROUND_Y + 3)
    oval(ctx, x - 5, GROUND_Y - 1, 11, 1, '#f8d99c')
  }

  /** (L4·26) Nido colgante de tejedor: cesta de 45 cm suspendida de una liana, que se mece. */
  private hangnest(ctx: CanvasRenderingContext2D, x: number, used: boolean, time: number): void {
    const top = 34
    const y = GROUND_Y - TERRAIN.nestHitH
    const sway = Math.sin(time * 1.1 + x * 0.01) * 3
    stroke(ctx, x, top, x + sway, y - 10, 1, '#3f7a35')
    for (let k = 0; k < 4; k++) fill(ctx, x + sway * (k / 4) + (k % 2 ? 1 : -2), top + 5 + k * 5, 2, 1, '#6fae4a')
    const nx = Math.round(x + sway)
    ooval(ctx, nx, y, 9, 11, '#a67c4a')
    oval(ctx, nx - 2, y - 3, 6, 7, '#c89a60')
    for (let k = -8; k <= 8; k += 4) fill(ctx, nx - 7, y + k, 14 - Math.abs(k) / 2, 1, '#7a5230')
    ooval(ctx, nx + 2, y + 1, 5, 4, '#2a1d12')
    if (used) return
    // Huevos moteados que asoman y un pico curioso de vez en cuando.
    oval(ctx, nx, y + 2, 2, 2, '#bfe3e0')
    oval(ctx, nx + 4, y + 3, 1, 2, '#eadfc6')
    if (Math.floor(time * 0.6) % 3 === 1) {
      fill(ctx, nx + 3, y - 2, 3, 3, '#ef9a5a')
      fill(ctx, nx + 6, y - 1, 2, 1, '#fde047')
      fill(ctx, nx + 4, y - 2, 1, 1, OUTLINE)
    }
  }

  /** (L4·26) Fuente termomineral: terrazas de travertino con agua turquesa y vapor. */
  private thermal(ctx: CanvasRenderingContext2D, x: number, used: boolean, time: number): void {
    ooval(ctx, x, GROUND_Y, 25, 5, '#d9a441', GROUND_Y + 4)
    ooval(ctx, x, GROUND_Y - 4, 19, 4, '#f1d9b8')
    ooval(ctx, x, GROUND_Y - 8, 14, 3, '#f8ead2')
    oval(ctx, x, GROUND_Y - 8, 12, 2, used ? '#7f8f90' : '#2dd4bf')
    if (used) return
    fill(ctx, x - 8, GROUND_Y - 9, 7, 1, '#ccfbf1')
    // El agua rebosa por los labios de la terraza.
    fill(ctx, x - 11, GROUND_Y - 5, 2, 4, '#5eead4')
    fill(ctx, x + 9, GROUND_Y - 5, 2, 5, '#5eead4')
    for (let i = 0; i < 3; i++) {
      const k = (time * 0.9 + i * 0.33) % 1
      fill(ctx, x - 6 + i * 6, GROUND_Y - 9 - (k > 0.6 ? 1 : 0), 2, 1, '#f0fdfa')
    }
    for (let i = 0; i < 5; i++) {
      const k = (time * 0.42 + i * 0.2) % 1
      ctx.globalAlpha = (1 - k) * 0.6
      oval(ctx, x - 6 + i * 3 + Math.round(Math.sin(time + i) * 3), Math.round(GROUND_Y - 11 - k * 26), 2 + Math.round(k * 4), 1 + Math.round(k * 3), i % 2 ? '#f0fdfa' : '#e9d5ff')
    }
    ctx.globalAlpha = 1
  }

  /** (L4·26) Magnolia gigante: capullo a la altura de la cintura que se abre y suelta polen. */
  private blossom(ctx: CanvasRenderingContext2D, x: number, used: boolean, t: number, time: number): void {
    const y = GROUND_Y - 27
    ostroke(ctx, x, GROUND_Y + 1, x + 1, y + 6, 2, '#5f9a4e')
    ooval(ctx, x - 9, GROUND_Y - 7, 8, 3, '#4a8440')
    ooval(ctx, x + 10, GROUND_Y - 10, 8, 3, '#5f9a4e')
    fill(ctx, x - 14, GROUND_Y - 8, 9, 1, '#8cc46a')
    const open = used ? 1 : 0.35 + 0.15 * Math.sin(time * 1.6)
    const w = Math.round(6 + open * 8)
    ooval(ctx, x - w + 3, y, 6, 7, '#ef94bb')
    ooval(ctx, x + w - 3, y, 6, 7, '#ef94bb')
    ooval(ctx, x, y + 1, 7, 9, '#fac4d9')
    oval(ctx, x - 2, y - 2, 3, 5, '#fff1f6')
    if (used) {
      oval(ctx, x, y - 3, 4, 3, '#f59e0b')
      fill(ctx, x - 2, y - 5, 4, 1, '#fde68a')
      // Nube de polen que se disipa.
      if (t < 1.6) for (let i = 0; i < 12; i++) {
        const a = i * 0.52
        ctx.globalAlpha = 1 - t / 1.6
        fill(ctx, x + Math.cos(a) * t * 26, y - 4 + Math.sin(a) * t * 15 - t * 7, 2, 2, i % 2 ? '#fde047' : '#fff7d6')
      }
      ctx.globalAlpha = 1
    } else if (Math.floor(time * 2) % 3 === 0) {
      fill(ctx, x + 8, y - 13, 1, 5, '#fffbeb')
      fill(ctx, x + 6, y - 11, 5, 1, '#fffbeb')
    }
  }

  /** (L4·26) Cristal de sal: racimo de prismas rosados de hasta 80 cm. */
  private salt(ctx: CanvasRenderingContext2D, x: number, used: boolean, time: number): void {
    ooval(ctx, x, GROUND_Y + 1, 17, 3, '#eef4ff')
    for (let i = 0; i < 4; i++) {
      const dx = i === 0 ? -9 : i === 1 ? 8 : i === 2 ? -3 : 3
      const h = used ? 4 + i : i === 0 ? 14 : i === 1 ? 17 : i === 2 ? 27 : 21
      fill(ctx, x + dx - 3, GROUND_Y - h - 1, 7, h + 2, OUTLINE)
      fill(ctx, x + dx - 2, GROUND_Y - h, 5, h, '#f4b9d0')
      fill(ctx, x + dx - 2, GROUND_Y - h, 2, h, '#fff0f6')
      fill(ctx, x + dx + 2, GROUND_Y - h, 1, h, '#c98bb0')
      if (!used) {
        fill(ctx, x + dx - 2, GROUND_Y - h - 2, 5, 1, OUTLINE)
        fill(ctx, x + dx - 1, GROUND_Y - h - 1, 3, 1, '#ffffff')
      }
    }
    if (!used && Math.floor(time * 2) % 3 === 0) {
      fill(ctx, x - 3, GROUND_Y - 35, 1, 5, '#ffffff')
      fill(ctx, x - 5, GROUND_Y - 33, 5, 1, '#ffffff')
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
