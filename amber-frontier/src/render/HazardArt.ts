import { GAME_HEIGHT, GROUND_Y, hazardOf, SKY_FADE, type FieldHazard } from '../game/config'
import type { PlayableBiomeId } from '../game/world/biomes'
import { ball, bar } from './art/build'
import { limb, mass, tuft } from './art/nature'
import { clamp, hex, mix, Painter, ramp, rgb, tone, type Ramp, type RGB } from './art/Painter'
import { MATS } from './destinations/kit'
import { setGlow } from './Emissive'
import type { SceneLight } from './SceneLight'
import { rocking } from './softLight'
import { sheet, step, VEIL_W } from './WeatherArt'

/**
 * Peligro del entorno en los rescates y los Hitos Apex: crecida, calor, corriente, brea, ventisca, ceniza o esporas.
 * Dos velos en bucle que se deslizan, partículas sueltas que salen de una fórmula del tiempo (sin estado ni memoria)
 * y lo que atrapa al animal por las patas. Todo mengua a la vez conforme el equipo estabiliza la zona.
 */
const VEIL_H = GROUND_Y - SKY_FADE + 6
/** Tramo (px) en el que los velos nacen desde el borde transparente. */
const FADE_IN = 34

interface VeilSpec {
  readonly r: Ramp
  /** Escala horizontal del ruido y cuánto se aplasta en vertical. */
  readonly scale: number
  readonly flat: number
  /** Umbral (más bajo = más nube) y opacidad máxima. */
  readonly cut: number
  readonly max: number
  /** 0 = parejo en todo el alto; 1 = pegado al suelo. */
  readonly low: number
}
interface Flakes {
  /** px de ancho de pantalla por partícula y tope. */
  readonly every: number
  readonly cap: number
  /** Velocidad de avance y de caída (negativa = sube). */
  readonly vx: number
  readonly vy: number
  readonly w: number
  readonly h: number
  readonly sway: number
  readonly near: string
  readonly far: string
}
interface Spec {
  readonly back: VeilSpec
  readonly front: VeilSpec
  /** Velocidad de los velos (px/s): el de atrás y el de delante. */
  readonly drift: readonly [number, number]
  readonly flakes: Flakes
}

const SPEC: Readonly<Record<FieldHazard, Spec>> = {
  flood: {
    back: { r: ramp('#a9bccb', 0.7, '#54708c', '#eef6fb'), scale: 64, flat: 2.6, cut: 0.44, max: 0.34, low: 0.5 },
    front: { r: ramp('#c3d2dc', 0.6, '#6d8aa4', '#ffffff'), scale: 48, flat: 3, cut: 0.52, max: 0.26, low: 0.75 },
    drift: [16, 34],
    flakes: { every: 11, cap: 170, vx: -46, vy: 235, w: 1, h: 5, sway: 0, near: 'rgba(226, 241, 252, 0.72)', far: 'rgba(112, 146, 178, 0.55)' },
  },
  heat: {
    back: { r: ramp('#eec07a', 0.7, '#b4683a', '#fff0c8'), scale: 72, flat: 3.4, cut: 0.47, max: 0.34, low: 0.6 },
    front: { r: ramp('#ffdf9e', 0.5, '#e09a4a', '#fffbe6'), scale: 40, flat: 5, cut: 0.55, max: 0.3, low: 0.8 },
    drift: [22, 48],
    flakes: { every: 15, cap: 120, vx: -58, vy: -9, w: 2, h: 1, sway: 3, near: 'rgba(255, 244, 208, 0.9)', far: 'rgba(206, 132, 62, 0.6)' },
  },
  current: {
    back: { r: ramp('#6f8f78', 0.7, '#254a52', '#cfe6c4'), scale: 58, flat: 4.2, cut: 0.45, max: 0.4, low: 0.25 },
    front: { r: ramp('#93b09a', 0.6, '#3b6466', '#e6f7e0'), scale: 40, flat: 6, cut: 0.53, max: 0.32, low: 0.35 },
    drift: [46, 104],
    flakes: { every: 12, cap: 160, vx: -165, vy: 6, w: 6, h: 1, sway: 5, near: 'rgba(226, 250, 244, 0.7)', far: 'rgba(120, 164, 150, 0.6)' },
  },
  tar: {
    back: { r: ramp('#6d5c74', 0.7, '#2a2036', '#c8b4c4'), scale: 60, flat: 2.2, cut: 0.48, max: 0.36, low: 0.75 },
    front: { r: ramp('#8c7a86', 0.6, '#443650', '#e0d0d0'), scale: 44, flat: 2.8, cut: 0.56, max: 0.28, low: 0.9 },
    drift: [7, 15],
    flakes: { every: 24, cap: 80, vx: -7, vy: -16, w: 2, h: 2, sway: 5, near: 'rgba(58, 42, 62, 0.75)', far: 'rgba(214, 160, 92, 0.6)' },
  },
  blizzard: {
    back: { r: ramp('#cfe0f2', 0.5, '#7f9fc8', '#ffffff'), scale: 56, flat: 3, cut: 0.42, max: 0.46, low: 0.4 },
    front: { r: ramp('#eaf3fc', 0.4, '#a9c2e2', '#ffffff'), scale: 38, flat: 4.4, cut: 0.52, max: 0.36, low: 0.55 },
    drift: [92, 176],
    flakes: { every: 3, cap: 460, vx: -205, vy: 74, w: 2, h: 2, sway: 4, near: 'rgba(255, 255, 255, 0.95)', far: 'rgba(182, 206, 236, 0.85)' },
  },
  ash: {
    back: { r: ramp('#746b70', 0.8, '#332d38', '#c4b8b4'), scale: 54, flat: 1.9, cut: 0.45, max: 0.44, low: 0.35 },
    front: { r: ramp('#948a8a', 0.6, '#4a4248', '#dcd2cc'), scale: 40, flat: 2.6, cut: 0.55, max: 0.32, low: 0.6 },
    drift: [18, 38],
    flakes: { every: 8, cap: 200, vx: -26, vy: 27, w: 2, h: 1, sway: 5, near: 'rgba(214, 206, 202, 0.9)', far: 'rgba(70, 62, 68, 0.75)' },
  },
  spores: {
    back: { r: ramp('#b9c46a', 0.7, '#5f7a3a', '#f6f7c0'), scale: 52, flat: 1.8, cut: 0.46, max: 0.36, low: 0.45 },
    front: { r: ramp('#d6dc8a', 0.6, '#87a04a', '#fffde0'), scale: 36, flat: 2.4, cut: 0.56, max: 0.28, low: 0.65 },
    drift: [9, 19],
    flakes: { every: 10, cap: 170, vx: -10, vy: -10, w: 2, h: 2, sway: 8, near: 'rgba(252, 250, 186, 0.95)', far: 'rgba(158, 190, 74, 0.8)' },
  },
}

export type TrapSize = 'tiny' | 'small' | 'large'

/** Lo que atrapa las patas: tira de `n` celdas apoyadas en el suelo (o centradas en el cuerpo, bajo el agua). */
interface Trap {
  readonly img: HTMLCanvasElement
  readonly w: number
  readonly h: number
  readonly n: number
  readonly fps: number
  readonly body: boolean
}
interface Baked {
  readonly hazard: FieldHazard
  readonly back: HTMLCanvasElement
  readonly front: HTMLCanvasElement
  /** Lámina de agua que corre por el suelo (solo en las crecidas). */
  readonly stream: HTMLCanvasElement | null
  /** Para una cría, un animal corriente y uno grande. */
  readonly tiny: Trap
  readonly small: Trap
  readonly large: Trap
}

const STREAM_H = 21
/** Filas del suelo que quedan por debajo de `GROUND_Y` en lo que atrapa las patas. */
const SINK = 4

export class HazardArt {
  private readonly kits = new Map<PlayableBiomeId, Baked>()
  private readonly hearts = [heart(false), heart(true)] as const

  constructor(private readonly light: SceneLight) {}

  /** Hornea lo de una isla antes de que haga falta. */
  warm(biome: PlayableBiomeId): Baked {
    let b = this.kits.get(biome)
    if (!b) {
      if (this.kits.size >= 3) this.kits.delete(this.kits.keys().next().value ?? biome)
      b = bake(biome)
      this.kits.set(biome, b)
    }
    return b
  }

  /** Por detrás del animal: velo de fondo. `k` = fuerza del peligro (0–1). */
  drawBack(ctx: CanvasRenderingContext2D, biome: PlayableBiomeId, k: number, time: number, width: number): void {
    if (k <= 0) return
    const b = this.warm(biome)
    ctx.globalAlpha = Math.min(1, k)
    slide(ctx, this.light.of(b.back), time * SPEC[b.hazard].drift[0], SKY_FADE, width)
    ctx.globalAlpha = 1
  }

  /** Lo que sujeta al animal, por delante de sus patas; se hunde en el suelo conforme cede. */
  drawTrap(ctx: CanvasRenderingContext2D, biome: PlayableBiomeId, k: number, time: number, x: number, cy: number, size: TrapSize): void {
    if (k <= 0) return
    const b = this.warm(biome)
    const t = b[size]
    const f = Math.floor(time * t.fps) % t.n
    const img = this.light.of(t.img)
    if (t.body) {
      ctx.globalAlpha = Math.min(1, k * 1.2)
      ctx.drawImage(img, f * t.w, 0, t.w, t.h, Math.round(x - t.w / 2), Math.round(cy - t.h / 2), t.w, t.h)
      ctx.globalAlpha = 1
      return
    }
    const rows = Math.max(1, Math.round(t.h * Math.min(1, 0.2 + k)))
    const bob = b.hazard === 'flood' ? Math.round(rocking(Math.sin(time * 2.1))) : 0
    if (k < 0.12) ctx.globalAlpha = k / 0.12
    ctx.drawImage(img, f * t.w, 0, t.w, rows, Math.round(x - t.w / 2), GROUND_Y + SINK - rows + bob, t.w, rows)
    ctx.globalAlpha = 1
  }

  /** Por delante de todos: velo cercano, agua que corre y partículas sueltas. */
  drawFront(ctx: CanvasRenderingContext2D, biome: PlayableBiomeId, k: number, time: number, width: number): void {
    if (k <= 0) return
    const b = this.warm(biome)
    const s = SPEC[b.hazard]
    ctx.globalAlpha = Math.min(1, k)
    slide(ctx, this.light.of(b.front), time * s.drift[1], SKY_FADE, width)
    if (b.stream) {
      const down = Math.round((1 - Math.min(1, k)) * 12)
      slide(ctx, this.light.of(b.stream), time * 62, GAME_HEIGHT - STREAM_H - 4 + down + Math.round(Math.sin(time * 1.7)), width)
    }
    this.flakes(ctx, s.flakes, k, time, width)
    if (b.hazard === 'current') this.bubbles(ctx, k, time, width)
    ctx.globalAlpha = 1
  }

  private flakes(ctx: CanvasRenderingContext2D, f: Flakes, k: number, time: number, width: number): void {
    const n = Math.min(f.cap, Math.ceil((width / f.every) * Math.min(1, 0.15 + k)))
    const span = GROUND_Y - SKY_FADE + 4
    const wide = width + 16
    for (let near = 0; near < 2; near++) {
      ctx.fillStyle = near === 1 ? f.near : f.far
      const v = near === 1 ? 1 : 0.62
      for (let i = near; i < n; i += 2) {
        const x = mod(i * 173.3 + time * f.vx * v * (0.85 + (i % 5) * 0.08), wide) - 8
        const y = mod(i * 61.7 + time * f.vy * v * (0.85 + (i % 3) * 0.12), span)
        // Nacen apagadas bajo el borde transparente.
        const a = Math.min(1, y / FADE_IN, (span - y) / 6)
        if (a <= 0.08) continue
        ctx.globalAlpha = a * Math.min(1, 0.3 + k)
        const yy = SKY_FADE + y + (f.sway > 0 ? Math.sin(time * 1.6 + i * 1.7) * f.sway * a : 0)
        ctx.fillRect(x | 0, Math.max(SKY_FADE, yy | 0), near === 1 ? f.w : Math.max(1, f.w - 1), f.h)
      }
    }
  }

  private bubbles(ctx: CanvasRenderingContext2D, k: number, time: number, width: number): void {
    ctx.fillStyle = 'rgba(224, 242, 254, 0.8)'
    const span = GROUND_Y - SKY_FADE
    for (let i = 0; i < 26; i++) {
      const u = (time * (0.16 + (i % 4) * 0.03) + i * 0.137) % 1
      const x = mod(i * 97.1 - time * 70, width + 20) - 10
      ctx.globalAlpha = k * Math.min(1, (1 - u) * 2.4) * 0.8
      const r = i % 4 === 0 ? 3 : 2
      ctx.fillRect((x + Math.sin(time * 4 + i) * 2) | 0, (GROUND_Y - u * span) | 0, r, r)
    }
  }

  /** Corazón que sube flotando sobre un animal ya a salvo. `u` va de 0 a 1. */
  drawHeart(ctx: CanvasRenderingContext2D, x: number, top: number, u: number, time: number): void {
    const img = this.hearts[u > 0.12 && Math.floor(time * 5) % 2 === 0 ? 1 : 0]
    ctx.globalAlpha = clamp(Math.min(u * 6, (1 - u) * 3.2), 0, 1)
    ctx.drawImage(img, Math.round(x - img.width / 2 + Math.sin(u * 7) * 3), Math.max(SKY_FADE + 1, Math.round(top - 4 - u * 16 - img.height / 2)))
    ctx.globalAlpha = 1
  }
}

const mod = (a: number, n: number): number => ((a % n) + n) % n

function slide(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, off: number, y: number, width: number): void {
  for (let x = -Math.round(mod(off, VEIL_W)); x < width; x += VEIL_W) ctx.drawImage(img, x, Math.round(y))
}

// ---------------------------------------------------------------- horneado

function bake(biome: PlayableBiomeId): Baked {
  const hazard = hazardOf(biome)
  const s = SPEC[hazard]
  return { hazard, back: veil(s.back, 11), front: veil(s.front, 37), stream: hazard === 'flood' ? stream(biome) : null, tiny: trap(biome, hazard, 60), small: trap(biome, hazard, 104), large: trap(biome, hazard, 170) }
}

/** Nube en bucle con volumen: luz desde arriba a la izquierda y grano de píxel. */
function veil(v: VeilSpec, seed: number): HTMLCanvasElement {
  return sheet(VEIL_W, VEIL_H, (x, y, p) => {
    const t = y / VEIL_H
    // Nace bajo el borde transparente y se deshace al tocar el suelo.
    const born = clamp(y / FADE_IN, 0, 1) * clamp((VEIL_H - y) / 9, 0, 1)
    const n = p.fbm(x, y * v.flat, v.scale, seed)
    const weight = 1 - v.low * (1 - t) * 0.9
    const a = clamp((n - v.cut + (weight - 1) * 0.16) * 4.2, 0, 1) * born * weight
    if (a <= 0.03) return null
    const up = p.fbm(x + 3, (y + 3) * v.flat, v.scale, seed)
    return [tone(v.r, (n - up) * 7 + 0.15 - t * 0.25), step(a, x, y) * v.max]
  })
}

/** Agua turbia que corre a ras de suelo: crestas de espuma, reflejos y broza. */
function stream(biome: PlayableBiomeId): HTMLCanvasElement {
  const mud = MATS[biome].soil
  const r = ramp(hex(mix(mud[4], [112, 158, 170], 0.5)), 0.8, '#3d6472', '#f6fdff')
  return sheet(VEIL_W, STREAM_H + 10, (x, y, p) => {
    const crest = 2.4 + (p.noise(x, 3, 32, 5) - 0.5) * 4 + (p.noise(x, 9, 12, 8) - 0.5) * 2
    const d = y - crest
    if (d < 0) return null
    if (d < 1) return [tone(r, 1), 0.95]
    const rip = p.noise(x, y * 5, 24, 13)
    return [tone(r, d < 2.4 ? 0.7 : (rip - 0.5) * 2.6 - d * 0.04), 0.7]
  })
}

function trap(biome: PlayableBiomeId, hazard: FieldHazard, w: number): Trap {
  const m = MATS[biome]
  const n = hazard === 'tar' || hazard === 'current' ? 8 : hazard === 'spores' || hazard === 'ash' ? 6 : 1
  const h = hazard === 'current' ? (w < 80 ? 40 : 76) : hazard === 'spores' ? 26 : 22
  const all = new Painter(w * n, h)
  const lit = new Painter(w * n, h)
  for (let f = 0; f < n; f++) {
    const p = new Painter(w, h)
    const g = new Painter(w, h)
    const t = f / n
    switch (hazard) {
      case 'tar': pool(p, w, h, t); break
      case 'blizzard': drift(p, w, h, ramp('#dfeaf8', 0.6, '#7f9ccc', '#ffffff')); break
      case 'heat': drift(p, w, h, biome === 'mirror_salt' ? ramp('#ece4ee', 0.6, '#a99ac8', '#ffffff') : m.soil); break
      case 'ash': embers(p, g, w, h, f, biome === 'geothermal_rift'); break
      case 'spores': fungus(p, w, h, t); break
      case 'flood': logs(p, w, m.bark, m.leaf); break
      case 'current': swirl(p, w, h, t); break
    }
    all.paste(p.canvas(), f * w, 0)
    lit.paste(g.canvas(), f * w, 0)
  }
  const img = all.canvas()
  if (hazard === 'ash') setGlow(img, lit.canvas())
  return { img, w, h, n, fps: hazard === 'current' ? 11 : hazard === 'tar' ? 5 : 6, body: hazard === 'current' }
}

/** Montículo bajo de nieve, arena o ceniza que tapa las patas. */
function drift(p: Painter, w: number, h: number, r: Ramp): void {
  const top = (x: number): number => {
    const u = (x / w) * 2 - 1
    const k = Math.pow(Math.max(0, 1 - u * u), 0.7)
    return h - k * (h - 8) * (0.72 + 0.28 * Math.sin(u * 5 + 1)) - p.noise(x, 1, 9, 3) * 2 * k
  }
  mass(p, 1, w - 1, top, h, r, { relief: 14, end: { ink: 0.4, shadow: 0 } })
  // Ondulaciones del viento.
  for (let i = 0; i < w / 9; i++) {
    const x = 8 + i * 9
    const y = top(x) + 4 + (i % 3) * 2
    for (let k = 0; k < 7; k++) if (p.has(x + k, y + (k >> 2))) p.put(x + k, y + (k >> 2), tone(r, k < 5 ? -0.55 : 0.8))
  }
}

/** Charca de brea: superficie espesa, brillos y burbujas que crecen y revientan. */
function pool(p: Painter, w: number, h: number, t: number): void {
  const r = ramp('#35293a', 1, '#0c0810', '#cdb8dc')
  const cy = h - 7
  p.begin()
  p.area(0, h - 16, w, h, (x, y) => {
    const d = Math.hypot((x - w / 2) / (w / 2 - 1), (y - cy) / 7) + (p.noise(x, y, 9, 4) - 0.5) * 0.12
    if (d > 1) return null
    const rip = Math.sin(x * 0.16 + Math.sin(y * 0.9) * 2 + t * Math.PI * 2)
    return tone(r, y < cy - 4 ? 0.85 : rip > 0.86 ? 0.65 : -0.45 + p.relief(x, y, 10, 6) * 0.5)
  })
  p.end({ ink: 0.55, shadow: 0 })
  const n = Math.round(w / 34)
  for (let i = 0; i < n; i++) {
    const u = (t + i * 0.37) % 1
    const x = w * (0.12 + (0.76 * (i + 0.5)) / n)
    const y = cy - 2 + (i % 3) * 2.4
    const q = 1.4 + u * 3.6
    if (u < 0.86) {
      ball(p, x, y - q * 0.4, q, q * 0.9, r, { end: { ink: 0.5, shadow: 0 } })
      p.put(x - q * 0.4, y - q * 0.9, rgb('#f4e8ff'))
    } else for (const [dx, dy] of [[-4, -3], [4, -4], [0, -6], [-2, -5], [3, -1]] as const) p.rect(x + dx, y + dy, 2, 1, tone(r, 0.6))
  }
}

/** Escoria y ceniza caliente: rescoldos que laten entre los bloques. */
function embers(p: Painter, g: Painter, w: number, h: number, f: number, cyan: boolean): void {
  drift(p, w, h, ramp('#6b6066', 0.8, '#2c2630', '#b8aca8'))
  const hot: readonly RGB[] = cyan ? [rgb('#1a8fb4'), rgb('#5ff0ff'), rgb('#e6ffff')] : [rgb('#c8401a'), rgb('#ff9a2e'), rgb('#ffe9a0')]
  for (let i = 0; i < w / 5; i++) {
    const x = 6 + ((i * 37) % (w - 12))
    const y = h - 3 - ((i * 23) % (h - 9))
    if (!p.has(x, y) || !p.has(x, y - 2)) continue
    const b = Math.sin((f / 6) * Math.PI * 2 + i * 1.9)
    const c = hot[b > 0.5 ? 2 : b > -0.3 ? 1 : 0] ?? hot[0]
    if (!c) continue
    p.rect(x, y, i % 3 === 0 ? 3 : 2, 1, c)
    g.rect(x, y, i % 3 === 0 ? 3 : 2, 1, c)
    if (b > 0.5) g.glow(x + 1, y, 4, 3, c, 0.3, true)
  }
}

/** Hongos hinchados que sueltan una bocanada por turno. */
function fungus(p: Painter, w: number, h: number, t: number): void {
  const cap = ramp('#c9a24a', 0.9, '#6a4a2a', '#fff0b0')
  const stem = ramp('#e6dcc0', 0.7, '#8a7a5a', '#ffffff')
  const moss = ramp('#7f9a4a')
  mass(p, 2, w - 2, (x) => h - 6 * Math.pow(Math.max(0, 1 - Math.pow((x / w) * 2 - 1, 2)), 0.5) - p.noise(x, 2, 7, 5) * 2, h, moss, { relief: 9, end: { ink: 0.45, shadow: 0 } })
  const n = Math.round(w / 15)
  for (let i = 0; i < n; i++) {
    const x = w * (0.07 + (0.86 * (i + 0.5)) / n) + ((i * 7) % 5) - 2
    const u = (t + i * 0.29) % 1
    const swell = u < 0.7 ? u / 0.7 : 1 - (u - 0.7) / 0.3
    const s = 3 + ((i * 5) % 4) * 0.9
    const y = h - 5 - s * (i % 2 === 0 ? 1.7 : 1)
    p.begin()
    p.rect(x - 1, y, 3, h - y - 2, tone(stem, 0.3))
    p.rect(x + 1, y, 1, h - y - 2, tone(stem, -0.5))
    p.end({ ink: 0.5, shadow: 0 })
    ball(p, x, y - 1, s + swell, s * 0.8 + swell * 0.8, cap, { tex: (px, py) => ((Math.round(px * 1.3) + Math.round(py) * 3) % 7 === 0 ? 0.9 : 0), end: { ink: 0.6, shadow: 0 } })
    if (u > 0.72) {
      const q = (u - 0.72) / 0.28
      for (let k = 0; k < 7; k++) p.put(x + Math.cos(k * 1.7) * (2 + q * 6), y - s - q * 7 + Math.sin(k * 2.3) * 2, rgb(k % 2 === 0 ? '#fffbd0' : '#c8d86a'), 1 - q * 0.6)
    }
  }
}

/** Troncos y ramas arrastrados por la crecida, atravesados entre las patas. */
function logs(p: Painter, w: number, bark: Ramp, leaf: Ramp): void {
  for (const [a, y, l, r, tilt] of [[0.3, 7, 0.62, 5, -3], [0.05, 11, 0.56, 6, 2], [0.42, 15, 0.52, 5, 1]] as const) {
    const x0 = w * a
    const x1 = Math.min(w - 5, w * (a + l))
    bar(p, x0, y + tilt, x1, y, r, bark, { ink: 0.65, shadow: 0.2 })
    for (let k = x0 + 5; k < x1 - 4; k += 7) p.rect(k, y + tilt * (1 - (k - x0) / (x1 - x0)) - 1 + (k % 3), 4, 1, tone(bark, -0.7))
    ball(p, x1, y, r * 0.42, r * 0.5, ramp('#d8b684', 0.8), { end: { ink: 0.65, shadow: 0 } })
    limb(p, [[x0 + 12, y + tilt], [x0 + 16, y + tilt - 5], [x0 + 22, y + tilt - 8]], 2.2, 1, bark, Math.round(a * 20), { bark: 0.2, bare: true, end: { ink: 0.6, shadow: 0 } })
  }
  for (const [a, q] of [[0.14, 8], [0.52, 9], [0.86, 7]] as const) tuft(p, w * a, 12 + q * 0.3, q, 8, leaf, Math.round(a * 50))
}

/** Remolino bajo el agua: cintas aplastadas que envuelven el cuerpo, más claras por delante que por detrás. */
function swirl(p: Painter, w: number, h: number, t: number): void {
  const c = [rgb('#3f7a78'), rgb('#8fcabd'), rgb('#eefff8')] as const
  for (let i = 0; i < 7; i++) {
    // Cada cinta da la vuelta a su altura; tres vueltas del motivo cierran el bucle.
    const a0 = (i * 2.4) % (Math.PI * 2) + t * Math.PI * 2
    const level = (i + 0.5) / 7
    const rx = (w / 2 - 3) * (0.55 + 0.45 * Math.sin(level * Math.PI))
    const cy = h * (0.12 + level * 0.76)
    const len = 90 + ((i * 29) % 50)
    for (let k = 0; k < len; k++) {
      const u = k / len
      const a = a0 + u * 1.7
      const x = w / 2 + Math.cos(a) * rx
      const y = cy + Math.sin(a) * h * 0.09
      const front = Math.sin(a) > 0
      const q = !front ? 0 : u > 0.75 ? 2 : 1
      p.put(x, y, c[q], (front ? 0.3 : 0.14) + u * (front ? 0.6 : 0.2))
      if (front && u > 0.35) p.put(x, y + 1, c[0], 0.5 * u)
    }
  }
}

const HEART = ['.##...##.', '####.####', '#########', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'] as const
function heart(big: boolean): HTMLCanvasElement {
  const k = big ? 1.34 : 1.12
  const w = Math.round(9 * k) + 4
  const p = new Painter(w, w)
  const r = ramp('#f0567c', 1, '#8a1c4a', '#ffd6e0')
  p.begin()
  p.area(2, 2, w - 2, w - 2, (x, y) => {
    const cx = Math.floor((x - 1.5) / k)
    const cy = Math.floor((y - 1.5) / k)
    if (HEART[cy]?.[cx] !== '#') return null
    return cy <= 2 && cx <= 2 && cx + cy >= 2 && cx + cy <= 3 ? rgb('#ffffff') : tone(r, 0.45 - cy * 0.13 - cx * 0.04)
  })
  p.end({ ink: 0.85, shadow: 0 })
  return p.canvas()
}
