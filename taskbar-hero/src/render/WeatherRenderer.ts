import type { GameWorld } from '../game/GameWorld'
import { WEATHER, type WeatherKind, type WeatherSystem } from '../game/world/WeatherSystem'

/**
 * Clima pixel art dentro de la franja de 140 px: lluvia + rayos, niebla, ceniza y ventisca.
 * Solo lee el pool fijo de `WeatherSystem` (45 partículas). Nunca es interactivo y el destello del
 * rayo se limita a los píxeles del escenario (source-atop): jamás ilumina el escritorio.
 */
export class WeatherRenderer {
  draw(ctx: CanvasRenderingContext2D, world: GameWorld, width: number, groundTop: number): void {
    const w = world.weather
    if (!w.enabled) return
    const k = w.intensity
    // Durante la transición el clima anterior se desvanece mientras entra el nuevo.
    if (k < 1 && w.previous !== w.kind) this.drawLayer(ctx, w, w.previous, 1 - k, width, groundTop, world)
    this.drawLayer(ctx, w, w.kind, k, width, groundTop, world)
  }

  private drawLayer(
    ctx: CanvasRenderingContext2D,
    w: WeatherSystem,
    kind: WeatherKind,
    alpha: number,
    width: number,
    groundTop: number,
    world: GameWorld,
  ): void {
    if (alpha <= 0.01) return
    switch (kind) {
      case 'storm':
        if (world.settings.backgroundMode === 'full') {
          // Cielo encapotado: oscurece solo los píxeles del escenario (source-atop).
          ctx.save()
          ctx.globalCompositeOperation = 'source-atop'
          ctx.globalAlpha = 0.16 * alpha
          ctx.fillStyle = '#1e293b'
          ctx.fillRect(0, 0, width, groundTop)
          ctx.restore()
        }
        this.particles(ctx, w, 'storm', alpha, groundTop)
        if (w.lightning && kind === w.kind) this.lightning(ctx, w, groundTop, world.settings.backgroundMode === 'full', width)
        break
      case 'fog':
        this.fog(ctx, world.background.time, alpha, width, groundTop)
        break
      case 'ash':
        this.particles(ctx, w, 'ash', alpha, groundTop)
        break
      case 'blizzard':
        this.particles(ctx, w, 'blizzard', alpha, groundTop)
        break
      case 'clear':
        break
    }
  }

  private particles(ctx: CanvasRenderingContext2D, w: WeatherSystem, kind: WeatherKind, alpha: number, groundTop: number): void {
    for (const p of w.particles) {
      if (!p.active) continue
      const x = Math.round(p.x)
      const y = Math.round(p.y)
      if (y > groundTop + 2) continue
      // Nacen discretamente: desvanecido en los 24 px superiores de la franja.
      const edge = Math.min(1, (y + 4) / 24)
      if (kind === 'storm') {
        if (p.variant === 2) {
          ctx.globalAlpha = alpha * 0.7
          ctx.fillStyle = '#bfdbfe'
          ctx.fillRect(x - 2, y - 1, 1, 1)
          ctx.fillRect(x + 1, y - 1, 1, 1)
          ctx.fillRect(x - 1, y - 2, 2, 1)
          continue
        }
        ctx.globalAlpha = alpha * 0.8 * edge
        ctx.fillStyle = '#7891b0'
        ctx.fillRect(x, y, 1, 4)
        ctx.fillRect(x + 1, y - 4, 1, 4)
        ctx.fillRect(x + 2, y - 8, 1, 4)
        ctx.fillRect(x + 3, y - 12, 1, 3)
      } else if (kind === 'ash') {
        if (p.variant === 1) {
          const flick = Math.sin(p.age * 9 + p.phase) > 0
          ctx.globalAlpha = alpha * (flick ? 0.95 : 0.5) * edge
          ctx.fillStyle = flick ? '#fb923c' : '#ef4444'
        } else {
          ctx.globalAlpha = alpha * 0.7 * edge
          ctx.fillStyle = '#9ca3af'
        }
        ctx.fillRect(x, y, 2, 2)
      } else if (kind === 'blizzard') {
        if (p.variant === 3) {
          ctx.globalAlpha = alpha * 0.12
          ctx.fillStyle = '#e0f2fe'
          ctx.fillRect(x, y, p.size, 1)
          continue
        }
        ctx.globalAlpha = alpha * 0.9 * edge
        ctx.fillStyle = p.size === 3 ? '#ffffff' : '#e2e8f0'
        ctx.fillRect(x, y, p.size, p.size)
      }
    }
    ctx.globalAlpha = 1
  }

  /** 3 bandas de niebla pixelada (alfa ≤ 0.22) a ras de suelo, a distintas velocidades. */
  private fog(ctx: CanvasRenderingContext2D, t: number, alpha: number, width: number, groundTop: number): void {
    const bands = [
      { y: groundTop - 52, h: 14, speed: 6, a: 0.12 },
      { y: groundTop - 34, h: 16, speed: 11, a: 0.16 },
      { y: groundTop - 16, h: 16, speed: 17, a: 0.2 },
    ]
    ctx.fillStyle = '#e2e8f0'
    for (const b of bands) {
      for (let x = -32; x < width + 32; x += 16) {
        const shift = (t * b.speed) % 16
        const wave = Math.sin((x + t * b.speed) * 0.02) * 0.5 + 0.5
        const h = Math.round(b.h * (0.5 + wave * 0.5) / 2) * 2
        ctx.globalAlpha = Math.min(0.22, b.a * (0.6 + wave * 0.4)) * alpha
        ctx.fillRect(Math.round(x - shift), b.y + (b.h - h), 16, h)
      }
    }
    ctx.globalAlpha = 1
  }

  /** Rayo quebrado (180 ms) + destello limitado al escenario. */
  private lightning(ctx: CanvasRenderingContext2D, w: WeatherSystem, groundTop: number, flash: boolean, width: number): void {
    const l = w.lightning
    if (!l) return
    const k = 1 - l.time / WEATHER.lightningFlash
    if (flash) {
      // source-atop: solo aclara píxeles ya pintados del escenario, nunca el escritorio.
      ctx.save()
      ctx.globalCompositeOperation = 'source-atop'
      ctx.globalAlpha = 0.18 * k
      ctx.fillStyle = '#e0f2fe'
      ctx.fillRect(0, 0, width, groundTop)
      ctx.restore()
    }
    let x = l.x
    let y = 0
    let s = l.seed
    ctx.globalAlpha = Math.min(1, k * 1.5)
    while (y < groundTop) {
      s = (s * 1103515245 + 12345) & 0x7fffffff
      const seg = 8 + (s % 10)
      const dx = ((s >> 8) % 9) - 4
      ctx.fillStyle = '#7dd3fc'
      ctx.fillRect(x - 1, y, 4, seg)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x, y, 2, seg)
      y += seg
      x += dx
    }
    ctx.fillStyle = '#e0f2fe'
    ctx.fillRect(x - 4, groundTop - 2, 10, 2)
    ctx.globalAlpha = 1
  }
}
