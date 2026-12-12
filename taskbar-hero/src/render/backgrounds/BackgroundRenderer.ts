import { BACKGROUND, BackgroundSystem, PHASE_FILE } from '../../game/world/BackgroundSystem'
import { BIOMES, type BiomeId } from '../../game/world/BiomeSystem'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { bakeCity } from './CityHorizon'
import { bakeBackground, type BakedBackground, type BakedLayer, type BgLight } from './ProceduralBackgrounds'

const BG_DIR = `${import.meta.env.BASE_URL}assets/backgrounds/`
const PHASES: readonly DayPhase[] = ['day', 'dusk', 'night']
const S = BACKGROUND.scale
/** Alto del escenario en pantalla: justo hasta el borde superior del suelo. */
const LAYER_PX = BACKGROUND.layerHeight * S
const TILE_PX = BACKGROUND.tileWidth * S
/** Margen lateral para que el screen shake no deje huecos. */
const PAD = 10

interface ExternalLayers {
  layer1?: HTMLImageElement
  layer2?: HTMLImageElement
  layer3?: HTMLImageElement
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null)
    img.onerror = () => resolve(null)
    img.src = url
  })
}

interface Star {
  x: number
  y: number
  phase: number
  big: boolean
}

/** Estrellas fijas (fracción del ancho, y en px de pantalla). */
const STARS: readonly Star[] = (() => {
  let s = 99
  const r = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
  return Array.from({ length: 46 }, () => ({ x: r(), y: 6 + r() * 66, phase: r() * 6.28, big: r() < 0.15 }))
})()

const CLOUDS: readonly { x: number; y: number; w: number }[] = [
  { x: 0.08, y: 30, w: 22 },
  { x: 0.34, y: 46, w: 16 },
  { x: 0.58, y: 26, w: 26 },
  { x: 0.83, y: 52, w: 14 },
]

/**
 * Escenario con parallax en la franja de 140 px. Cada (bioma, fase) se hornea una vez; por frame
 * solo se hace drawImage de los tiles desplazados más unos pocos fillRect de elementos animados.
 * Todo se compone en un buffer y se pega DETRÁS del suelo (destination-over) con la opacidad
 * elegida, así el tinte del suelo y las entidades nunca se ven afectados. Solo dibuja: no es
 * interactivo (click-through intacto).
 */
export class BackgroundRenderer {
  private readonly cache = new Map<string, BakedBackground>()
  private readonly external = new Map<string, ExternalLayers>()
  /** Ciudades del horizonte por (bioma, fase, nivel); null = sin fundar. */
  private readonly cities = new Map<string, BakedLayer | null>()
  private buffer: HTMLCanvasElement | null = null
  private bctx: CanvasRenderingContext2D | null = null

  /** PNG opcionales `public/assets/backgrounds/<bioma>_<day|sunset|night>_layer<1|2|3>.png`. */
  async loadExternal(): Promise<number> {
    let loaded = 0
    const jobs: Promise<void>[] = []
    for (const b of BIOMES) {
      for (const phase of PHASES) {
        const key = BackgroundSystem.cacheKey(b.id, phase)
        for (const n of [1, 2, 3] as const) {
          jobs.push(
            loadImage(`${BG_DIR}${b.id}_${PHASE_FILE[phase]}_layer${n}.png`).then((img) => {
              if (!img) return
              const entry = this.external.get(key) ?? {}
              entry[`layer${n}`] = img
              this.external.set(key, entry)
              loaded++
            }),
          )
        }
      }
    }
    await Promise.all(jobs)
    return loaded
  }

  /** Suelo externo (layer3) si existe para este bioma y fase. */
  groundOverride(biome: BiomeId, phase: DayPhase): HTMLImageElement | undefined {
    return this.external.get(BackgroundSystem.cacheKey(biome, phase))?.layer3
  }

  private baked(biome: BiomeId, phase: DayPhase): BakedBackground {
    const key = BackgroundSystem.cacheKey(biome, phase)
    let b = this.cache.get(key)
    if (!b) {
      b = bakeBackground(biome, phase)
      this.cache.set(key, b)
    }
    return b
  }

  private city(biome: BiomeId, phase: DayPhase, level: number): BakedLayer | null {
    const key = `${biome}:${phase}:${level}`
    let c = this.cities.get(key)
    if (c === undefined) {
      c = bakeCity(biome, phase, level)
      this.cities.set(key, c)
    }
    return c
  }

  private ensureBuffer(width: number, dpr: number): CanvasRenderingContext2D | null {
    const w = Math.round((width + PAD * 2) * dpr)
    const h = Math.round(LAYER_PX * dpr)
    if (!this.buffer) {
      this.buffer = document.createElement('canvas')
      this.bctx = this.buffer.getContext('2d')
    }
    const buf = this.buffer
    if (buf.width !== w || buf.height !== h) {
      buf.width = w
      buf.height = h
    }
    const ctx = this.bctx
    if (!ctx) return null
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.setTransform(dpr, 0, 0, dpr, PAD * dpr, 0)
    ctx.imageSmoothingEnabled = false
    return ctx
  }

  /**
   * Dibuja el escenario detrás de lo ya pintado (suelo). `groundTop` es la y del borde superior
   * del suelo en la franja (128 con un suelo de 12 px).
   */
  draw(
    main: CanvasRenderingContext2D,
    bg: BackgroundSystem,
    biome: BiomeId,
    phase: DayPhase,
    width: number,
    groundTop: number,
    opacity: number,
    dpr: number,
    cityLevel = 0,
  ): void {
    const ctx = this.ensureBuffer(width, dpr)
    const buf = this.buffer
    if (!ctx || !buf) return
    const ext = this.external.get(BackgroundSystem.cacheKey(biome, phase))
    const baked = this.baked(biome, phase)
    const t = bg.time

    // Capa 1: cielo + sol/luna/estrellas/nubes + horizonte lejano (0.15x).
    if (ext?.layer1) {
      this.tiles(ctx, ext.layer1, bg.offset(BACKGROUND.farSpeed, ext.layer1.width * S), width, ext.layer1.width * S)
    } else {
      ctx.drawImage(baked.sky, -PAD, 0, width + PAD * 2, LAYER_PX)
      if (baked.openSky) this.drawSkyLife(ctx, biome, phase, width, t, bg)
      const off = bg.offset(BACKGROUND.farSpeed, TILE_PX)
      this.tiles(ctx, baked.far.canvas, off, width, TILE_PX)
      this.animateLights(ctx, baked.far.lights, off, width, t, phase)
    }
    // Ciudad de la región sobre el horizonte lejano (misma velocidad 0.15x).
    const city = cityLevel > 0 ? this.city(biome, phase, cityLevel) : null
    if (city) {
      const off = bg.offset(BACKGROUND.farSpeed, TILE_PX)
      this.tiles(ctx, city.canvas, off, width, TILE_PX)
      this.animateLights(ctx, city.lights, off, width, t, phase)
    }
    // Capa 2: plano medio (0.45x).
    const midImg = ext?.layer2
    if (midImg) {
      this.tiles(ctx, midImg, bg.offset(BACKGROUND.midSpeed, midImg.width * S), width, midImg.width * S)
    } else {
      const off = bg.offset(BACKGROUND.midSpeed, TILE_PX)
      this.tiles(ctx, baked.mid.canvas, off, width, TILE_PX)
      this.animateLights(ctx, baked.mid.lights, off, width, t, phase)
    }

    main.save()
    main.globalCompositeOperation = 'destination-over'
    main.globalAlpha = opacity
    main.imageSmoothingEnabled = false
    main.drawImage(buf, -PAD, groundTop - LAYER_PX, width + PAD * 2, LAYER_PX)
    main.restore()
  }

  private tiles(ctx: CanvasRenderingContext2D, img: CanvasImageSource, offset: number, width: number, tile: number): void {
    for (let x = -offset - PAD; x < width + PAD; x += tile) ctx.drawImage(img, Math.round(x), 0, tile, LAYER_PX)
  }

  // ---------- Vida del cielo ----------

  private drawSkyLife(ctx: CanvasRenderingContext2D, biome: BiomeId, phase: DayPhase, width: number, t: number, bg: BackgroundSystem): void {
    const cx = Math.round(width * 0.78)
    if (phase === 'night') {
      for (let i = 0; i < STARS.length; i++) {
        const s = STARS[i]
        if (!s) continue
        const tw = Math.sin(t * 1.7 + s.phase)
        if (tw < -0.55) continue
        const a = fade(s.y) * (tw > 0.6 ? 1 : 0.55)
        ctx.globalAlpha = a
        ctx.fillStyle = tw > 0.6 ? '#ffffff' : '#c7d2fe'
        const x = Math.round(s.x * width)
        const y = Math.round(s.y)
        ctx.fillRect(x, y, 2, 2)
        if (s.big && tw > 0.6) {
          ctx.globalAlpha = a * 0.5
          ctx.fillRect(x - 2, y, 6, 2)
          ctx.fillRect(x, y - 2, 2, 6)
        }
      }
      ctx.globalAlpha = 1
      if (biome === 'tundra' || biome === 'astral' || biome === 'void') this.drawAurora(ctx, width, t)
      this.drawMoon(ctx, cx, 34)
      return
    }
    if (phase === 'day') this.drawSun(ctx, cx, 30, '#fde047', '#fef9c3', 9)
    else this.drawSun(ctx, cx, 84, '#fb923c', '#fde68a', 12)
    // Nubes: deriva lenta propia + un poco de parallax.
    const drift = t * 4 + bg.scroll * 0.08
    const span = width + 120
    const color = phase === 'day' ? '#ffffff' : '#fca5a5'
    const shade = phase === 'day' ? '#dbeafe' : '#c084fc'
    for (const c of CLOUDS) {
      const x = Math.round(((((c.x * span - drift) % span) + span) % span) - 60)
      this.cloud(ctx, x, c.y, c.w, color, shade, biome === 'volcano' ? 0.55 : 0.85)
    }
  }

  private drawSun(ctx: CanvasRenderingContext2D, cx: number, cy: number, body: string, core: string, r: number): void {
    ctx.globalAlpha = 0.18
    ctx.fillStyle = body
    this.disc(ctx, cx, cy, r + 6)
    ctx.globalAlpha = 1
    this.disc(ctx, cx, cy, r)
    ctx.fillStyle = core
    this.disc(ctx, cx - 2, cy - 2, Math.max(2, r - 5))
  }

  /** Luna con halo sutil: llena en días pares del mes, creciente en impares. */
  private drawMoon(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    const full = new Date().getDate() % 2 === 0
    ctx.globalAlpha = 0.12
    ctx.fillStyle = '#e0e7ff'
    this.disc(ctx, cx, cy, 16)
    ctx.globalAlpha = 1
    const r = 8
    for (let y = -r; y <= r; y += 2) {
      for (let x = -r; x <= r; x += 2) {
        if (x * x + y * y > r * r) continue
        if (!full && (x - 5) * (x - 5) + (y + 2) * (y + 2) <= r * r) continue
        ctx.fillStyle = (x + y) % 6 === 0 && full ? '#cbd5e1' : '#f1f5f9'
        ctx.fillRect(cx + x, cy + y, 2, 2)
      }
    }
  }

  private disc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
    for (let y = -r; y <= r; y += 2) {
      const half = Math.round(Math.sqrt(Math.max(0, r * r - y * y)) / 2) * 2
      ctx.fillRect(cx - half, cy + y, half * 2, 2)
    }
  }

  private cloud(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, color: string, shade: string, alpha: number): void {
    ctx.globalAlpha = alpha * fade(y)
    ctx.fillStyle = color
    ctx.fillRect(x, y, w * 2, 6)
    ctx.fillRect(x + 6, y - 4, w, 4)
    ctx.fillRect(x + w, y - 6, Math.round(w * 0.6), 6)
    ctx.fillStyle = shade
    ctx.fillRect(x + 2, y + 4, w * 2 - 4, 2)
    ctx.globalAlpha = 1
  }

  /** Aurora boreal pixel art (columnas de 6 px que ondulan). */
  private drawAurora(ctx: CanvasRenderingContext2D, width: number, t: number): void {
    const bands = [
      { base: 26, amp: 9, color: '#34d399', speed: 0.6, len: 18 },
      { base: 34, amp: 7, color: '#22d3ee', speed: 0.45, len: 14 },
      { base: 20, amp: 6, color: '#a78bfa', speed: 0.8, len: 10 },
    ]
    for (const b of bands) {
      ctx.fillStyle = b.color
      for (let x = -PAD; x < width + PAD; x += 6) {
        const w1 = Math.sin(x * 0.012 + t * b.speed)
        const w2 = Math.sin(x * 0.031 - t * b.speed * 1.3)
        const y = Math.round(b.base + w1 * b.amp + w2 * 3)
        const glow = 0.5 + 0.5 * Math.sin(x * 0.02 + t * 1.1)
        const len = Math.round(b.len * (0.6 + glow * 0.4))
        ctx.globalAlpha = (0.16 + glow * 0.22) * fade(y)
        ctx.fillRect(x, y, 6, len)
        ctx.globalAlpha = (0.1 + glow * 0.15) * fade(y)
        ctx.fillRect(x, y + len, 6, Math.round(len * 0.6))
      }
    }
    ctx.globalAlpha = 1
  }

  // ---------- Luces animadas de las capas ----------

  private animateLights(
    ctx: CanvasRenderingContext2D,
    lights: readonly BgLight[],
    offset: number,
    width: number,
    t: number,
    phase: DayPhase,
  ): void {
    if (lights.length === 0) return
    for (let tx = -offset - PAD; tx < width + PAD; tx += TILE_PX) {
      for (const l of lights) {
        const x = Math.round(tx + l.x * S)
        if (x < -PAD - 40 || x > width + PAD + 40) continue
        const y = l.y * S
        switch (l.kind) {
          case 'torch':
            this.torch(ctx, x, y, t + l.x * 0.13, phase)
            break
          case 'rune': {
            if (phase === 'day') break
            const pulse = 0.5 + 0.5 * Math.sin(t * 2 + l.x)
            ctx.globalAlpha = (phase === 'night' ? 0.35 : 0.18) * pulse
            ctx.fillStyle = '#67e8f9'
            ctx.fillRect(x - 6, y - 14, 12, 26)
            ctx.globalAlpha = 1
            break
          }
          case 'lava': {
            const pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + l.x * 0.7)
            ctx.globalAlpha = (phase === 'night' ? 0.4 : phase === 'dusk' ? 0.28 : 0.16) * pulse
            ctx.fillStyle = '#fdba74'
            ctx.fillRect(x - 6, y - 4, 14, 8)
            ctx.globalAlpha = 1
            break
          }
          case 'window': {
            const flick = Math.sin(t * 5 + l.x * 3) > 0.92 ? 0.15 : 0.35
            ctx.globalAlpha = phase === 'night' ? flick : flick * 0.6
            ctx.fillStyle = '#fde68a'
            ctx.fillRect(x - 2, y - 2, 8, 10)
            ctx.globalAlpha = 1
            break
          }
          case 'smoke':
            this.smoke(ctx, x, y, t, phase)
            break
        }
      }
    }
  }

  private torch(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, phase: DayPhase): void {
    const f = Math.floor(t * 9) % 3
    ctx.globalAlpha = phase === 'night' ? 0.3 : phase === 'dusk' ? 0.22 : 0.14
    ctx.fillStyle = '#fb923c'
    ctx.fillRect(x - 10, y - 14, 24, 22)
    ctx.globalAlpha = 1
    ctx.fillStyle = '#f97316'
    ctx.fillRect(x - 1, y - 4, 6, 4)
    ctx.fillStyle = '#fde047'
    ctx.fillRect(x + f * 2 - 1, y - 8, 2, 4)
    ctx.fillRect(x + 1, y - 4, 2, 2)
  }

  private smoke(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, phase: DayPhase): void {
    const color = phase === 'night' ? '#57534e' : '#78716c'
    ctx.fillStyle = color
    for (let i = 0; i < 6; i++) {
      const k = (t * 0.25 + i / 6) % 1
      const py = Math.round(y - k * 22)
      const px = Math.round(x + Math.sin(k * 5 + i) * 6 + k * 14)
      const size = 6 + Math.round(k * 10)
      ctx.globalAlpha = 0.55 * (1 - k) * fade(py)
      ctx.fillRect(px - size / 2, py - size / 2, size, size)
    }
    if (phase !== 'day') {
      ctx.globalAlpha = phase === 'night' ? 0.35 : 0.22
      ctx.fillStyle = '#f97316'
      ctx.fillRect(x - 12, y - 2, 24, 6)
    }
    ctx.globalAlpha = 1
  }
}

/** Alfa del desvanecido superior (24 px) para elementos dibujados por frame. */
function fade(y: number): number {
  if (y >= BACKGROUND.fadePx) return 1
  return Math.max(0, Math.floor(y / 4) * 4 + 2) / BACKGROUND.fadePx
}
