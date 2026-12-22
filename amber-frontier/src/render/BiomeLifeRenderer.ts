import { GAME_HEIGHT, GROUND_Y } from '../game/config'
import { isOuterBiome, type BiomeId } from '../game/world/biomes'
import type { DayPhase } from '../game/world/DayNightSystem'
import { TILE_W } from './backgrounds/bakeKit'
import { PERMIAN_VENTS } from './backgrounds/OuterBackground'
import { fill, oval, stroke } from './sprites/hdDraw'

/** Parallax de los planos a los que se ancla cada elemento (los mismos de BackgroundRenderer). */
const FAR = 0.15
const MID = 0.45
const STEAM = 11
const STAR_ROWS = 34
const POLLEN = 22
/** Hongos del Dosel: [x en el tile medio, altura sobre el suelo, tamaño]. Los altos van en los troncos. */
const MUSHROOMS: ReadonlyArray<readonly [number, number, number]> = [
  [62, 34, 4], [84, 18, 5], [70, 9, 4], [270, 40, 5], [292, 24, 4], [278, 12, 6], [402, 30, 4], [414, 15, 5],
  [120, 0, 6], [150, 0, 4], [205, 0, 5], [226, 0, 7], [336, 0, 5], [362, 0, 6], [448, 0, 5], [470, 0, 4],
]
/** Flores que se abren de noche en las copas de los magnolios: [x en el tile medio, y]. */
const NIGHT_BLOOMS: ReadonlyArray<readonly [number, number]> = [
  [38, 74], [58, 54], [82, 50], [102, 72], [170, 80], [188, 69], [206, 68], [222, 78], [281, 64], [303, 46], [331, 43], [354, 63], [412, 78], [430, 66], [450, 64], [468, 78],
]

/**
 * (L4·22, 23 y 29) Vida ambiental y fenómenos nocturnos de las islas exteriores: planeadores del Dosel,
 * pterosaurios lejanos, libélulas gigantes, vapor de los géiseres del Pérmico y el espejo del Salar. De
 * noche: Cielo Estrellado, Hongos del Dosel, Floración, Vapor Fosforescente y Mar de Estrellas. Todo sale
 * de fórmulas del tiempo: sin estado ni asignaciones por frame.
 */
export class BiomeLifeRenderer {
  drawBack(ctx: CanvasRenderingContext2D, biome: BiomeId, phase: DayPhase, time: number, distance: number, width: number, calm: boolean): void {
    if (!isOuterBiome(biome)) return
    const night = phase === 'night'
    switch (biome) {
      case 'ochre_dunes':
        if (night) {
          this.starrySky(ctx, time, width, 96)
          this.shootingStar(ctx, time, width)
        } else if (!calm) this.soarers(ctx, time, distance, width, '#5b4634')
        break
      case 'primordial_canopy':
        if (night) this.mushrooms(ctx, time, distance, width)
        else if (!calm) this.gliders(ctx, time, width)
        break
      case 'magnolia_vale':
        if (night) this.nightBloom(ctx, time, distance, width)
        else if (!calm) this.soarers(ctx, time, distance, width, '#6b5b8a')
        break
      case 'permian_basin':
        this.steam(ctx, time, distance, width, night)
        if (!calm) this.dragonflies(ctx, time, width, night)
        break
      case 'mirror_salt':
        if (night) {
          this.starrySky(ctx, time, width, 92)
          this.seaOfStars(ctx, time, distance, width)
        } else if (!calm) this.soarers(ctx, time, distance, width, '#52638f')
        break
    }
  }

  /**
   * (L4) Espejo del Salar: copia invertida y achatada de lo que hay sobre el suelo, para que el equipo y los
   * dinosaurios se reflejen bajo sus pies. Una sola copia del propio lienzo por frame.
   */
  drawMirror(ctx: CanvasRenderingContext2D, width: number, opacity: number): void {
    const h = GAME_HEIGHT - GROUND_Y - 1
    ctx.save()
    ctx.setTransform(1, 0, 0, -1, 0, GAME_HEIGHT)
    ctx.globalAlpha = 0.34 * opacity
    ctx.drawImage(ctx.canvas, 0, GROUND_Y - 46, width, 46, 0, 0, width, h)
    ctx.restore()
  }

  /** Pterosaurios que planean muy lejos, en círculos lentos. */
  private soarers(ctx: CanvasRenderingContext2D, time: number, distance: number, width: number, c: string): void {
    const span = width + 160
    for (let i = 0; i < 3; i++) {
      const x = ((((i * 411 + 90 + time * (5 + i) - distance * FAR) % span) + span) % span) - 80
      const y = Math.round(42 + i * 9 + Math.sin(time * 0.5 + i * 2) * 4)
      const flap = Math.sin(time * 1.7 + i * 2.4)
      const up = flap > 0.6 ? -3 : flap < -0.6 ? 2 : -1
      ctx.fillStyle = c
      const X = x | 0
      ctx.fillRect(X - 1, y, 4, 1)
      ctx.fillRect(X + 3, y - 1, 3, 1)
      ctx.fillRect(X - 4, y + (up >> 1), 3, 1)
      ctx.fillRect(X - 7, y + up, 3, 1)
      ctx.fillRect(X + 1, y + (up >> 1), 1, 1)
      ctx.fillRect(X - 2, y + 1, 2, 1)
    }
  }

  /** Planeadores emplumados de cuatro alas que cruzan de tronco a tronco en diagonal. */
  private gliders(ctx: CanvasRenderingContext2D, time: number, width: number): void {
    for (let i = 0; i < 2; i++) {
      const t = (time * 0.075 + i * 0.47) % 1
      if (t > 0.72) continue
      const k = t / 0.72
      const dir = i % 2 === 0 ? 1 : -1
      const turn = (Math.floor(time * 0.075 + i * 0.47) * 149 + i * 330) % Math.max(1, width)
      const x = Math.round((((turn + dir * k * 330) % width) + width) % width)
      const y = Math.round(44 + k * 40 + Math.sin(k * 9) * 3)
      const body = i ? '#1e3a5f' : '#7c3a1c'
      const wing = i ? '#3f6fa8' : '#c2703a'
      stroke(ctx, x - dir * 9, y - 3, x + dir * 5, y, 2, body)
      stroke(ctx, x - dir * 18, y - 5, x - dir * 9, y - 3, 1, body)
      fill(ctx, dir > 0 ? x + 5 : x - 8, y - 1, 4, 2, body)
      fill(ctx, dir > 0 ? x + 9 : x - 10, y, 2, 1, '#fbbf24')
      // Alas delanteras y traseras extendidas, con borde claro.
      oval(ctx, x, y - 3, 6, 2, wing)
      fill(ctx, x - 6, y - 4, 12, 1, '#f1e3c4')
      oval(ctx, x - dir * 8, y - 4, 4, 1, wing)
      fill(ctx, x - dir * 21 - 1, y - 6, 4, 2, wing)
    }
  }

  /** Meganeuras: libélulas de 70 cm de envergadura (25 px) en el plano del equipo. */
  private dragonflies(ctx: CanvasRenderingContext2D, time: number, width: number, night: boolean): void {
    for (let i = 0; i < 3; i++) {
      const base = (i * 431 + 170 + time * (13 + i * 4)) % (width + 60)
      const x = Math.round(base - 30 + Math.sin(time * 0.8 + i) * 14)
      const y = Math.round(62 + i * 13 + Math.sin(time * 1.9 + i * 2) * 5)
      const wing = Math.floor(time * 24 + i) % 2 === 0
      ctx.fillStyle = night ? 'rgba(216,180,254,0.55)' : 'rgba(224,242,254,0.7)'
      ctx.fillRect(x - 3, y - (wing ? 9 : 5), 3, wing ? 9 : 5)
      ctx.fillRect(x + 1, y - (wing ? 8 : 4), 3, wing ? 8 : 4)
      ctx.fillRect(x - 5, y - (wing ? 9 : 5), 2, 2)
      ctx.fillRect(x + 4, y - (wing ? 8 : 4), 2, 2)
      ctx.fillStyle = night ? '#a78bfa' : '#0f766e'
      ctx.fillRect(x - 14, y, 14, 1)
      ctx.fillRect(x - 2, y - 1, 6, 3)
      ctx.fillStyle = '#facc15'
      ctx.fillRect(x + 4, y - 1, 2, 2)
      ctx.fillRect(x - 10, y, 1, 1)
      ctx.fillRect(x - 6, y, 1, 1)
    }
  }

  /** Vapor violeta de los conos del Pérmico; de noche fosforece y suelta chispas. */
  private steam(ctx: CanvasRenderingContext2D, time: number, distance: number, width: number, night: boolean): void {
    const off = Math.floor((distance * MID) % TILE_W)
    for (let x0 = -off - TILE_W; x0 < width + 40; x0 += TILE_W) {
      for (let v = 0; v < PERMIAN_VENTS.length; v++) {
        const vent = PERMIAN_VENTS[v]
        if (!vent) continue
        const x = x0 + vent[0]
        if (x < -60 || x > width + 60) continue
        const y = GROUND_Y - 8 - vent[1]
        // Pulso de erupción cada 7 s, desfasado entre conos.
        const cycle = (time + v * 3.4) % 7
        const push = cycle < 2 ? Math.sin((cycle / 2) * Math.PI) : 0
        for (let i = 0; i < STEAM; i++) {
          const k = (time * (0.22 + push * 0.1) + i / STEAM) % 1
          const r = 2 + Math.round(k * (6 + push * 4))
          ctx.globalAlpha = (1 - k) * (night ? 0.5 : 0.34 + push * 0.16)
          oval(ctx, Math.round(x + Math.sin(k * 5 + i + time * 0.4) * (2 + k * 7) + k * 8), Math.round(y - k * (32 + push * 20)), r, Math.max(1, r - 1), night ? (i % 2 ? '#c084fc' : '#67e8f9') : i % 2 ? '#d8b4e8' : '#f3e8ff')
        }
        ctx.globalAlpha = 1
        if (night) for (let i = 0; i < 5; i++) {
          const k = (time * 0.4 + i * 0.2) % 1
          fill(ctx, x + Math.sin(i * 2.1 + k * 4) * 14, y - k * 46, 1, 1, i % 2 ? '#f0abfc' : '#a5f3fc')
        }
      }
    }
  }

  /** Hongos que respiran luz cian y verde sobre troncos y suelo del Dosel. */
  private mushrooms(ctx: CanvasRenderingContext2D, time: number, distance: number, width: number): void {
    const off = Math.floor((distance * MID) % TILE_W)
    for (let x0 = -off; x0 < width; x0 += TILE_W) {
      for (let i = 0; i < MUSHROOMS.length; i++) {
        const m = MUSHROOMS[i]
        if (!m) continue
        const x = x0 + m[0]
        if (x < -12 || x > width + 12) continue
        const y = GROUND_Y - 5 - m[1]
        const s = m[2]
        const glow = 0.5 + 0.5 * Math.sin(time * 1.1 + i * 1.3)
        const c = i % 3 === 0 ? '#a3e635' : i % 3 === 1 ? '#22d3ee' : '#5eead4'
        ctx.globalAlpha = 0.12 + glow * 0.16
        oval(ctx, x, y - s, s * 2 + 2, s + 3, c)
        ctx.globalAlpha = 1
        if (m[1] === 0) fill(ctx, x, y - s, 2, s, '#d1fae5')
        oval(ctx, x, y - s, s, Math.max(1, s >> 1), '#0f766e', y - s)
        oval(ctx, x, y - s, s - 1, Math.max(1, (s >> 1) - 1), c, y - s)
        fill(ctx, x - 1, y - s - 1, 1, 1, '#f0fdfa')
        // Espora que asciende.
        const k = (time * 0.18 + i * 0.37) % 1
        ctx.globalAlpha = 1 - k
        fill(ctx, x + Math.sin(time * 0.7 + i) * 6, y - s - k * 34, 1, 1, '#ecfeff')
        ctx.globalAlpha = 1
      }
    }
  }

  /** Floración nocturna: las magnolias se abren y sueltan polen luminoso. */
  private nightBloom(ctx: CanvasRenderingContext2D, time: number, distance: number, width: number): void {
    const off = Math.floor((distance * MID) % TILE_W)
    for (let x0 = -off; x0 < width; x0 += TILE_W) {
      for (let i = 0; i < NIGHT_BLOOMS.length; i++) {
        const b = NIGHT_BLOOMS[i]
        if (!b) continue
        const x = x0 + b[0]
        if (x < -8 || x > width + 8) continue
        const open = 0.5 + 0.5 * Math.sin(time * 0.8 + i * 1.9)
        ctx.globalAlpha = 0.14 + open * 0.16
        oval(ctx, x, b[1], 7, 5, '#fbcfe8')
        ctx.globalAlpha = 1
        const r = open > 0.5 ? 3 : 2
        fill(ctx, x - r, b[1], r * 2 + 1, 2, '#f9a8d4')
        fill(ctx, x - 1, b[1] - r + 1, 3, r + 2, '#fff1f7')
        fill(ctx, x, b[1], 1, 1, '#fde047')
      }
    }
    for (let i = 0; i < POLLEN; i++) {
      const x = (((i * 197 + time * (5 + (i % 4)) + Math.sin(time * 0.5 + i) * 18) % width) + width) % width
      const y = 44 + ((i * 41 + time * 3) % 74)
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(time * 1.7 + i)
      fill(ctx, x - 1, y - 1, 3, 3, '#f9a8d4')
      ctx.globalAlpha = 1
      fill(ctx, x, y, 1, 1, '#fff7ed')
    }
  }

  /** Estrellas que titilan sobre las ya horneadas; las grandes, con cruz de luz. */
  private starrySky(ctx: CanvasRenderingContext2D, time: number, width: number, bottom: number): void {
    const n = Math.min(110, Math.ceil(width / 13))
    for (let i = 0; i < n; i++) {
      const tw = Math.sin(time * (0.7 + (i % 5) * 0.22) + i * 2.7)
      if (tw < -0.2) continue
      const x = (i * 97 + ((i * i * 31) % 53)) % width
      const y = 25 + ((i * 53) % Math.max(1, bottom - 62))
      ctx.fillStyle = i % 4 === 0 ? '#fde68a' : i % 4 === 1 ? '#bfdbfe' : '#ffffff'
      ctx.fillRect(x, y, 1, 1)
      if (tw > 0.75 && i % 3 === 0) {
        ctx.globalAlpha = (tw - 0.75) * 3
        ctx.fillRect(x - 2, y, 5, 1)
        ctx.fillRect(x, y - 2, 1, 5)
        ctx.globalAlpha = 1
      }
    }
  }

  /** Una estrella fugaz cada ~6 s, con cola que se apaga. */
  private shootingStar(ctx: CanvasRenderingContext2D, time: number, width: number): void {
    const c = time % 6
    if (c > 0.8) return
    const seed = Math.floor(time / 6)
    const x = ((seed * 463) % Math.max(1, width - 160)) + 120 - c * 130
    const y = 27 + ((seed * 17) % 18) + c * 30
    for (let k = 0; k < 14; k++) {
      ctx.globalAlpha = (1 - k / 14) * (1 - c / 0.8)
      fill(ctx, x + k * 2.6, y - k * 0.6, 2, 1, k < 3 ? '#ffffff' : '#c7d2fe')
    }
    ctx.globalAlpha = 1
  }

  /** Mar de Estrellas: el suelo del Salar devuelve el cielo; cada estrella tiembla en el agua. */
  private seaOfStars(ctx: CanvasRenderingContext2D, time: number, distance: number, width: number): void {
    const n = Math.min(120, Math.ceil(width / STAR_ROWS) * 3)
    for (let i = 0; i < n; i++) {
      const tw = Math.sin(time * 1.3 + i * 1.9)
      if (tw < -0.3) continue
      const y = 106 + ((i * 23) % 32)
      const near = y > GROUND_Y - 4
      const x = ((((i * 211 - distance * (near ? 1 : MID)) % width) + width) % width) | 0
      ctx.globalAlpha = 0.45 + tw * 0.4
      ctx.fillStyle = i % 5 === 0 ? '#f5d0fe' : i % 3 === 0 ? '#a5f3fc' : '#ffffff'
      ctx.fillRect(x, y, 1, near ? 2 : 1)
      if (tw > 0.7) ctx.fillRect(x - 1, y, 3, 1)
    }
    ctx.globalAlpha = 1
  }
}
