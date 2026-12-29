import { MINI_REALM, MINI_STRIP, MINI_STUNT, WINGBEAT } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { miniGait, type MiniGait, stuntRise, stuntSlope } from '../game/MiniWalk'
import type { ParkWalker } from '../game/ParkSystem'
import { SPECIES } from '../game/speciesCatalog'
import { clump, cloud, ground, tuft } from './art/nature'
import { bayer, clamp, Painter, ramp, rgb, tone } from './art/Painter'
import { FieldArt } from './FieldArt'
import type { SceneLight } from './SceneLight'
import { variantSheet } from './sprites/DinoVariants'
import { hash as noiseHash } from './sprites/dino/Raster'
import { DINO_STEPS } from './sprites/dinoTurn'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import type { BakedSheet } from './sprites/sheet'
import { dinoTurns, pastFront, Turns, turnSeconds, turnStep } from './turning'
import { wingFrame } from './wings'

/** Alto del lienzo de la cinta (dos px por cada uno de los 48 de la pantalla) y largo del trozo de prado que se repite. */
export const MINI_H = 96
const TILE = 768
/** Suelo: dónde pisa y lo que asoma la hierba por encima. */
const FEET = MINI_H - MINI_STRIP.soil
const TURF = 12
/** Superficie del mar y del río: por encima del mar queda aire para los saltos. */
const { sea: SEA_Y, river: RIVER_Y, treetops: TREES_Y } = MINI_REALM
/** Tamaño de la salpicadura según el del animal. */
const SIZE_K = { small: 0.4, medium: 0.6, large: 0.8, huge: 1 } as const
/** Lo que tardan en deshacerse los extremos. */
const FADE = 90

const GRASS = ramp('#5f9a3f', 0.95, '#1f4438', '#dcef8e')
const EARTH = ramp('#7a5a3c', 0.85, '#38283a', '#d8b88a')
const PEBBLE = ramp('#a39c94', 0.8)
const SEA = ramp('#2f8fb0', 0.9, '#123a63', '#c8f6ff')
const SAND = ramp('#c9a873', 0.8, '#4a5a78', '#f2e2b4')
const KELP = ramp('#3f8f62', 0.95, '#123f4a', '#b4e08a')
const CORAL = ramp('#d8727a', 0.9, '#5a2c58', '#ffc9b0')
const RIVER = ramp('#4a9a94', 0.85, '#1f4a56', '#d0f4e4')
const MUD = ramp('#a58a62', 0.85, '#4a4038', '#e6d2a0')
const REED = ramp('#7ba244', 0.95, '#2a4a34', '#dce88a')
const CATTAIL = ramp('#8a5a34', 0.8)
const LILY = ramp('#5fa552', 0.9, '#1f4f3c', '#c4ea8c')
const LEAVES = ramp('#4f9440', 0.95, '#1c4038', '#d2ec84')
const FAR_LEAVES = ramp('#6ea27c', 0.7, '#3f6c66', '#cfe6b0')
const PUFF = ramp('#eef4fb', 0.55, '#b4c6dc', '#ffffff')

/** Prado: hierba con tréboles y alguna flor sobre un dedo de tierra. */
function meadow(): HTMLCanvasElement {
  const p = new Painter(TILE, TURF + MINI_STRIP.soil, true)
  ground(p, () => TURF - 1, p.h, EARTH, { turf: GRASS, turfH: 4, blades: 5, stones: PEBBLE, stoneAmount: 0.05, seed: 11 })
  for (let i = 0; i < 26; i++) {
    const x = Math.round(noiseHash(i, 5) * TILE)
    tuft(p, x, TURF, 4 + noiseHash(i, 7) * 5, 5, GRASS, i + 3, { spread: 0.9 })
    if (i % 3 !== 0) continue
    const c = rgb(['#ffd45a', '#ff9ac0', '#f4f0ff'][(i / 3) % 3] ?? '#ffd45a')
    p.put(x + 4, TURF - 5, c)
    p.put(x + 3, TURF - 4, c)
    p.put(x + 5, TURF - 4, c)
    p.put(x + 4, TURF - 4, tone(EARTH, 0.6))
  }
  return p.canvas()
}

/** Agua: más honda cuanto más abajo, con vetas de luz; la superficie va aparte, porque se mueve. */
function sea(): HTMLCanvasElement {
  const p = new Painter(TILE, MINI_H - SEA_Y, true)
  for (let y = 0; y < p.h; y++) for (let x = 0; x < TILE; x++) {
    const v = y / p.h
    const ray = Math.sin(((x + y * 0.7) / TILE) * Math.PI * 2 * 11) * 0.5 + Math.sin(((x + y * 0.5) / TILE) * Math.PI * 2 * 27) * 0.5
    p.put(x, y, tone(SEA, 0.42 - v * 0.95 + Math.max(0, ray) * 0.22 * (1 - v) + (bayer(x, y) - 0.5) * 0.2), 0.62 + v * 0.3)
  }
  // El fondo: arena con ondas, algas y algún coral.
  const bed = p.h - MINI_STRIP.soil
  ground(p, (x) => bed + Math.sin((x / TILE) * Math.PI * 2 * 9) * 1.2, p.h, SAND, { stones: PEBBLE, stoneAmount: 0.06, seed: 5 })
  for (let i = 0; i < 30; i++) {
    const x = Math.round(noiseHash(i, 15) * TILE)
    if (i % 4 === 0) tuft(p, x, bed + 2, 7 + noiseHash(i, 17) * 4, 5, CORAL, i + 9, { spread: 1.1 })
    else tuft(p, x, bed + 2, 9 + noiseHash(i, 17) * 14, 4, KELP, i + 9, { spread: 0.45 })
  }
  return p.canvas()
}

/** Río: orilla de juncos al fondo, agua verdosa hasta la panza y un lecho de limo con cantos. */
function river(): HTMLCanvasElement {
  const p = new Painter(TILE, MINI_H - RIVER_Y + 30, true)
  const top = 30
  const shore = (x: number): number => top - 4 + Math.sin((x / TILE) * Math.PI * 2 * 5) * 1.6
  ground(p, shore, top + 4, EARTH, { turf: GRASS, turfH: 3, blades: 4, seed: 23 })
  for (let y = top; y < p.h; y++) for (let x = 0; x < TILE; x++) {
    const v = (y - top) / (p.h - top)
    const glint = Math.sin(((x + y * 1.4) / TILE) * Math.PI * 2 * 17) * 0.5 + Math.sin(((x - y) / TILE) * Math.PI * 2 * 31) * 0.5
    p.put(x, y, tone(RIVER, 0.5 - v * 0.8 + Math.max(0, glint) * 0.24 * (1 - v) + (bayer(x, y) - 0.5) * 0.2), 0.72 + v * 0.2)
  }
  const bed = p.h - MINI_STRIP.soil
  ground(p, (x) => bed + Math.sin((x / TILE) * Math.PI * 2 * 7) * 1.4, p.h, MUD, { stones: PEBBLE, stoneAmount: 0.14, seed: 31 })
  // Juncos en manchas, con claros por los que se ve venir al animal.
  for (let i = 0; i < 40; i++) {
    const x = Math.round(noiseHash(i, 41) * TILE)
    if (Math.sin((x / TILE) * Math.PI * 2 * 4) < 0) {
      if (i % 3 === 0) tuft(p, x, bed + 2, 6 + noiseHash(i, 43) * 6, 4, KELP, i + 51, { spread: 0.6 })
      continue
    }
    tuft(p, x, top + 2, 12 + noiseHash(i, 43) * 13, 5, REED, i + 51, { spread: 0.34, head: CATTAIL })
  }
  return p.canvas()
}

/** Lo que queda por delante de quien se mete en el agua: el tinte y, en el río, los nenúfares. */
function overWater(r: ReturnType<typeof ramp>, y0: number, alpha: number, pads: boolean): HTMLCanvasElement {
  const p = new Painter(TILE, MINI_H - MINI_STRIP.soil - y0 + 6, true)
  for (let y = 4; y < p.h; y++) for (let x = 0; x < TILE; x++) p.put(x, y, tone(r, 0.35 - (y / p.h) * 0.6), alpha)
  if (pads) for (let i = 0; i < 9; i++) {
    const x = 20 + Math.round(noiseHash(i, 61) * (TILE - 40))
    const wide = 7 + Math.round(noiseHash(i, 63) * 5)
    for (let dy = 0; dy < 4; dy++) for (let dx = -wide; dx <= wide; dx++) {
      const q = Math.hypot(dx / wide, (dy - 1.5) / 2)
      // El corte de la hoja, por donde se le ve el agua.
      if (q > 1 || (dx > wide * 0.2 && dx < wide * 0.55 && dy < 2)) continue
      p.put(x + dx, 3 + dy, tone(LILY, 0.55 - dy * 0.35 + (dx < 0 ? 0.15 : 0)))
    }
    if (i % 3 !== 0) continue
    for (const [dx, dy, c] of [[-2, 1, '#ffb8d6'], [-1, 0, '#ffe0ee'], [0, -1, '#ffffff'], [1, 0, '#ffe0ee'], [2, 1, '#ffb8d6'], [0, 0, '#ffd45a'], [-1, 1, '#ff9ac0'], [0, 1, '#ffd45a'], [1, 1, '#ff9ac0']] as const) p.put(x - 2 + dx, 2 + dy, rgb(c))
  }
  return p.canvas()
}

/** Desde el aire solo se ven las copas de los árboles: una fila lejana, más clara, y otra delante. */
function treetops(): HTMLCanvasElement {
  const p = new Painter(TILE, MINI_H - TREES_Y + 16, true)
  const base = p.h
  const row = (n: number, r: ReturnType<typeof ramp>, lift: number, rx: number, seed: number): void => {
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * TILE + (noiseHash(i, seed) - 0.5) * 12
      const ry = 11 + noiseHash(i, seed + 1) * 5
      // Las de los bordes, por los dos lados: el trozo se repite sin costura.
      for (const at of [x - TILE, x, x + TILE]) if (at > -40 && at < TILE + 40) clump(p, at, base - lift + 2, rx + noiseHash(i, seed + 2) * 7, ry, r, seed + i, { leaf: 4 })
    }
  }
  row(26, FAR_LEAVES, 9, 15, 71)
  row(22, LEAVES, 1, 17, 83)
  return p.canvas()
}

/** Tres nubes sueltas, en fila en la misma lámina. */
const CLOUD_W = 120
const CLOUD_H = 34
function clouds(): HTMLCanvasElement {
  const p = new Painter(CLOUD_W * 3, CLOUD_H, true)
  cloud(p, 60, 30, 84, 20, PUFF, 3, 0.85)
  cloud(p, 180, 26, 56, 15, PUFF, 8, 0.75)
  cloud(p, 300, 29, 72, 17, PUFF, 14, 0.8)
  return p.canvas()
}

/** Ondas de la superficie, que resbalan despacio. */
function ripples(): HTMLCanvasElement {
  const c = createCanvas(TILE, 5)
  const g = ctx2d(c)
  for (let x = 0; x < TILE; x++) {
    const y = 2 + Math.round(Math.sin((x / TILE) * Math.PI * 2 * 16) * 0.8 + Math.sin((x / TILE) * Math.PI * 2 * 41) * 0.7)
    g.fillStyle = noiseHash(x >> 2, 3) > 0.35 ? '#e8fdff' : '#a6e6f2'
    g.fillRect(x, y, 1, 1)
    g.fillStyle = 'rgba(120, 205, 226, 0.7)'
    g.fillRect(x, y + 1, 1, 4 - y)
  }
  return c
}

/** Columna que borra los extremos de la cinta. */
function ends(): HTMLCanvasElement {
  const c = createCanvas(FADE, 1)
  const g = ctx2d(c)
  for (let x = 0; x < FADE; x++) {
    const k = 1 - (x + 0.5) / FADE
    g.fillStyle = `rgba(0, 0, 0, ${k * k * (3 - 2 * k)})`
    g.fillRect(x, 0, 1, 1)
  }
  return c
}

/** Quien pasea: el favorito o, si no hay, con quien más vínculo se tiene. */
function starOf(w: GameWorld): ParkWalker | null {
  const id = w.miniSpecies
  let any: ParkWalker | null = null
  if (id !== null) for (const wk of w.park.walkers) {
    if (wk.species !== id || wk.baby) continue
    if (wk.fav) return wk
    any ??= wk
  }
  return any
}

/**
 * (L5·76) Cinta mínima de 48 px: el dinosaurio favorito de paseo por su medio, sea el prado, el río, el mar o el aire. No usa las coordenadas de la
 * escena: dibuja en los píxeles de su propio lienzo, donde los animales caben enteros a la escala del Parque.
 */
export class MiniStrip {
  private land: HTMLCanvasElement | null = null
  private deep: HTMLCanvasElement | null = null
  private waves: HTMLCanvasElement | null = null
  private stream: HTMLCanvasElement | null = null
  private seaVeil: HTMLCanvasElement | null = null
  private riverVeil: HTMLCanvasElement | null = null
  private trees: HTMLCanvasElement | null = null
  private sky: HTMLCanvasElement | null = null
  private readonly edge = ends()
  private readonly turns = new Turns()
  /** Lámina en uso, para no compararla con la otra en cada fotograma. */
  private star: ParkWalker | null = null
  private sheet: BakedSheet | null = null
  /** Tamaño al que se ve respecto del del Parque, y medio largo del animal (px del lienzo). */
  scale = 1
  reach = 0

  /** Los pequeños se ven a su tamaño de campo; los que no caben (y, en el mar, los que no podrían saltar), al del Parque. */
  private pick(wk: ParkWalker): BakedSheet {
    if (wk === this.star && this.sheet) return this.sheet
    const park = variantSheet(wk.species, wk.rare, wk.morph, wk.female, wk.patternSeed, true, false, wk.region)
    const field = variantSheet(wk.species, wk.rare, wk.morph, wk.female, wk.patternSeed, false, false, wk.region)
    const fits = field.frameHeight <= (SPECIES[wk.species].diet === 'swimmer' ? MINI_REALM.swimmer : MINI_STRIP.tall)
    this.star = wk
    this.sheet = fits ? field : park
    this.scale = fits ? field.frameHeight / park.frameHeight : 1
    this.reach = this.sheet.frameWidth >> 1
    return this.sheet
  }

  draw(ctx: CanvasRenderingContext2D, w: GameWorld, light: SceneLight, width: number): void {
    ctx.clearRect(0, 0, width, MINI_H)
    const wk = starOf(w)
    const gait: MiniGait = wk ? miniGait(wk.species) : 'land'
    const time = w.time
    if (gait === 'sea') {
      this.tile(ctx, light.of((this.deep ??= sea())), width, 0, SEA_Y)
      if (wk) this.splash(ctx, w, wk)
      if (wk) this.animal(ctx, w, wk, light, gait)
      this.tile(ctx, light.of((this.seaVeil ??= overWater(SEA, SEA_Y, 0.2, false))), width, 0, SEA_Y - 4)
      this.bubbles(ctx, time, width)
      this.tile(ctx, light.of((this.waves ??= ripples())), width, time * 7, SEA_Y - 3)
    } else if (gait === 'river') {
      this.tile(ctx, light.of((this.stream ??= river())), width, 0, RIVER_Y - 30)
      if (wk) this.animal(ctx, w, wk, light, gait)
      this.tile(ctx, light.of((this.riverVeil ??= overWater(RIVER, RIVER_Y, 0.42, true))), width, 0, RIVER_Y - 4)
      this.tile(ctx, light.of((this.waves ??= ripples())), width, time * 11, RIVER_Y - 3)
      if (wk) this.wake(ctx, w)
    } else if (gait === 'air') {
      this.drift(ctx, light.of((this.sky ??= clouds())), time, width)
      this.tile(ctx, light.of((this.trees ??= treetops())), width, 0, TREES_Y - 16)
      if (wk) this.animal(ctx, w, wk, light, gait)
    } else {
      this.tile(ctx, light.of((this.land ??= meadow())), width, 0, FEET - TURF)
      if (wk) this.animal(ctx, w, wk, light, gait)
    }
    ctx.globalCompositeOperation = 'destination-out'
    ctx.drawImage(this.edge, 0, 0, FADE, 1, 0, 0, FADE, MINI_H)
    ctx.save()
    ctx.translate(width, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(this.edge, 0, 0, FADE, 1, 0, 0, FADE, MINI_H)
    ctx.restore()
    ctx.globalCompositeOperation = 'source-over'
  }

  /** Un trozo de paisaje repetido a lo largo de la cinta, corrido `off` px. */
  private tile(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, width: number, off: number, y: number): void {
    for (let x = -Math.round(off % TILE); x < width; x += TILE) ctx.drawImage(img, x, y)
  }

  /** Nubes que pasan despacio, cada una a su altura y a su paso. */
  private drift(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, time: number, width: number): void {
    const span = width + CLOUD_W * 2
    const n = Math.max(2, Math.round(width / 420))
    for (let i = 0; i < n; i++) {
      const at = span * ((i + noiseHash(i, 91) * 0.6) / n) - time * (3 + noiseHash(i, 93) * 4)
      const x = (((at % span) + span) % span) - CLOUD_W
      ctx.drawImage(img, (i % 3) * CLOUD_W, 0, CLOUD_W, CLOUD_H, Math.round(x), Math.round(2 + noiseHash(i, 95) * 26), CLOUD_W, CLOUD_H)
    }
  }

  /** Lo que salta el agua al salir y al caer: corona de gotas, cortina y dos anillos de espuma. */
  private splash(ctx: CanvasRenderingContext2D, w: GameWorld, wk: ParkWalker): void {
    const big = SIZE_K[SPECIES[wk.species].size]
    const dark = w.dayNight.phase === 'night'
    const foam = dark ? '#a9bfe6' : '#f6feff'
    const drop = dark ? '#86a4d8' : '#bfeefc'
    for (let q = 0; q < 2; q++) {
      const s = w.mini.splashes[q]
      if (!s || s.t >= MINI_STUNT.splash) continue
      const k = s.t / MINI_STUNT.splash
      const cx = s.x + s.dir * this.reach * (q === 0 ? 0.35 : 0.5)
      const n = Math.round(12 + big * 22)
      for (let i = 0; i < n; i++) {
        const side = (i / (n - 1)) * 2 - 1
        const vx = side * (34 + 46 * big) * (0.6 + noiseHash(i, 3 + q) * 0.7) + s.dir * 14
        const vy = (62 + 58 * big) * (1 - Math.abs(side) * 0.45) * (0.6 + noiseHash(i, 5 + q) * 0.5)
        const y = SEA_Y - vy * s.t + 105 * s.t * s.t
        if (y > SEA_Y + 1) continue
        const r = noiseHash(i, 7) > 0.45 ? 3 : 2
        ctx.globalAlpha = Math.min(1, 1.5 - k * 1.3)
        ctx.fillStyle = i % 3 === 0 ? drop : foam
        ctx.fillRect(Math.round(cx + vx * s.t), Math.round(y), r, k < 0.35 ? r + 1 : r)
      }
      ctx.fillStyle = foam
      const ring = Math.round((12 + 42 * big) * (0.35 + k))
      ctx.globalAlpha = 0.8 * (1 - k)
      if (k < 0.4) {
        const h = (8 + 15 * big) * Math.sin((k / 0.4) * Math.PI)
        for (let i = -4; i <= 4; i++) {
          const tall = Math.max(0, Math.round(h * (1 - Math.abs(i) * 0.19)))
          ctx.fillRect(Math.round(cx + i * (3 + big * 2)), SEA_Y - tall, 3, tall)
        }
      }
      ctx.fillRect(Math.round(cx) - ring, SEA_Y - 1, ring * 2, 2)
      ctx.fillRect(Math.round(cx) - Math.round(ring * 0.65), SEA_Y + 2, Math.round(ring * 1.3), 1)
    }
    ctx.globalAlpha = 1
  }

  /** Gotas que le resbalan por la panza en lo alto del salto. */
  private drips(ctx: CanvasRenderingContext2D, x: number, y: number, p: number, dir: number): void {
    ctx.fillStyle = '#e8fbff'
    for (let i = 0; i < 9; i++) {
      const t = (p - 0.4 - i * 0.022) * MINI_STUNT.seconds
      if (t < 0 || t > 0.6) continue
      const at = y + 120 * t * t
      if (at > SEA_Y) continue
      ctx.globalAlpha = 0.9 - t
      ctx.fillRect(Math.round(x + (noiseHash(i, 21) - 0.6) * this.reach * 1.3 * dir), Math.round(at), 2, 3)
    }
    ctx.globalAlpha = 1
  }

  /** Espuma donde el cuerpo corta el agua del río, más larga cuando anda, y ondas que se abren detrás. */
  private wake(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const m = w.mini
    if (m.x < 0) return
    const r = this.reach * 0.62
    ctx.fillStyle = w.dayNight.phase === 'night' ? '#a9c4dc' : '#f0fff8'
    ctx.globalAlpha = 0.75
    for (let i = -7; i <= 7; i++) {
      const y = RIVER_Y + Math.round(Math.sin(w.time * 3.1 + i * 1.9) * 0.9)
      if (noiseHash(i + 20, Math.floor(w.time * 2.5)) > 0.32) ctx.fillRect(Math.round(m.x + (i / 7) * r), y, 5, 2)
    }
    for (let i = 0; i < 3; i++) {
      const k = (m.phase * 0.55 + i / 3) % 1
      ctx.globalAlpha = 0.5 * (1 - k) * m.pace
      ctx.fillRect(Math.round(m.x - m.dir * (r + k * 46) - 7), RIVER_Y + 1 + Math.round(k * 4), 14, 1)
    }
    ctx.globalAlpha = 1
  }

  /** Burbujas que suben sueltas desde el fondo. */
  private bubbles(ctx: CanvasRenderingContext2D, time: number, width: number): void {
    ctx.fillStyle = '#d8fbff'
    const n = Math.ceil(width / 170)
    for (let i = 0; i < n; i++) {
      const t = time * 0.16 + i * 0.37
      const k = t % 1
      const x = ((i * 389 + Math.floor(t) * 211) % width) + Math.sin(time * 1.7 + i) * 2
      ctx.globalAlpha = Math.min(1, k * 6, (1 - k) * 6) * 0.7
      const r = i % 3 === 0 ? 3 : 2
      ctx.fillRect(Math.round(x), Math.round(FEET - k * (FEET - SEA_Y - 4)), r, r)
    }
    ctx.globalAlpha = 1
  }

  private shadow(ctx: CanvasRenderingContext2D, x: number, r: number, a: number): void {
    ctx.fillStyle = '#0b1512'
    ctx.globalAlpha = a
    ctx.fillRect(Math.round(x - r), FEET - 1, r * 2, 3)
    ctx.fillRect(Math.round(x - r * 0.7), FEET - 2, Math.round(r * 1.4), 5)
    ctx.globalAlpha = 1
  }

  private animal(ctx: CanvasRenderingContext2D, w: GameWorld, wk: ParkWalker, light: SceneLight, gait: MiniGait): void {
    const m = w.mini
    if (m.x < 0) return
    const s = this.pick(wk)
    const x = Math.round(m.x)
    const h = s.frameHeight
    const walking = m.act === 'walk' || m.pace > 0
    const anim = walking ? 'walk' : m.act === 'look' ? 'roar' : m.act
    const row = s.rows[anim] ?? 0
    const count = s.frames[anim] ?? 1
    const up = m.stunt >= 0 ? stuntRise(m.stunt) : 0
    let frame: number
    let bottom: number = FEET + 1
    /** Lo que sube o baja el cuerpo por cada unidad de `stuntRise` (px). */
    let swing = 0
    if (gait === 'air') {
      // Sube y baja sin prisa entre las nubes y las copas; en el picado, casi las roza.
      const low = Math.max(h, TREES_Y + 6)
      const cruise = h + (low - h) * (0.42 + 0.36 * Math.sin(m.phase * 0.41))
      swing = low - cruise
      bottom = Math.round(cruise + swing * up + Math.sin(m.phase * 1.3) * 1.5)
      frame = m.stunt > 0.2 && m.stunt < 0.62 ? WINGBEAT.level % count : wingFrame(m.phase, SPECIES[wk.species].size) % count
    } else if (gait === 'sea') {
      // Unas veces nada cerca de la superficie y otras junto al fondo; el salto parte de donde esté.
      const top = SEA_Y + 3 + h
      const deep = Math.max(top, FEET + 1)
      const level = top + (deep - top) * (0.5 + 0.5 * Math.sin(m.phase * 0.33))
      swing = 3 + h - level
      bottom = Math.round(Math.min(MINI_H - 2, level + swing * up + Math.sin(m.phase * 1.1) * 1.5))
      frame = Math.floor(m.phase * (m.stunt >= 0 ? 8 : 6)) % count
    } else {
      // Los altos vadean con las patas en el lecho; los demás flotan con el lomo fuera.
      if (gait === 'river') {
        const afloat = RIVER_Y + h * MINI_REALM.afloat
        if (afloat < FEET - 5) bottom = Math.round(afloat + Math.sin(w.time * 1.3))
      }
      if (walking) frame = Math.floor(m.phase * 6) % count
      // Otea: levanta la cabeza y se queda así.
      else if (m.act === 'look') frame = Math.min(count >> 1, Math.floor(m.since * 5))
      else frame = Math.floor(m.since * 3) % count
    }
    if (gait === 'land') this.shadow(ctx, x, Math.round(s.frameWidth * 0.3), 0.2)
    const spun = this.turns.progress(m, m.dir, w.time, turnSeconds(s.frameWidth))
    dinoTurns.warm(s, w.time)
    if (spun < 1) {
      const step = turnStep(spun)
      const near = step === 0 || step === DINO_STEPS
      const img = near ? s.canvas : dinoTurns.frame(s, step)
      FieldArt.drawScaledXY(ctx, light.of(img), near ? frame * s.frameWidth : 0, near ? row * h : 0, near ? s.frameWidth : img.width, near ? h : img.height, x, bottom - (step & 1), 1, 1, pastFront(step) === (m.dir === 1))
      return
    }
    const tilt = m.stunt >= 0 ? leaning(swing, m.stunt, m.speed, bottom - h / 2, s.frameWidth, h) : 0
    if (Math.abs(tilt) > 0.03) {
      // El cuerpo sigue el arco: morro arriba al subir y abajo al caer.
      ctx.save()
      ctx.translate(x, Math.round(bottom - h / 2))
      ctx.rotate(tilt * m.dir)
      FieldArt.drawScaled(ctx, light.of(s.canvas), frame * s.frameWidth, row * h, s.frameWidth, h, 0, Math.round(h / 2), 1, m.dir === 1)
      ctx.restore()
    } else FieldArt.drawScaledXY(ctx, light.of(s.canvas), frame * s.frameWidth, row * h, s.frameWidth, h, x, bottom, 1, 1, m.dir === 1)
    if (gait === 'sea' && m.stunt > 0.4) this.drips(ctx, x, bottom - h * 0.2, m.stunt, m.dir)
  }
}

/** Inclinación (radianes, positiva hacia abajo) que lleva el cuerpo en la curva, sin que el morro ni la cola se salgan de la cinta. */
function leaning(swing: number, p: number, speed: number, cy: number, wide: number, h: number): number {
  const a = Math.atan2((swing * stuntSlope(p)) / MINI_STUNT.seconds, Math.max(1, speed))
  const over = clamp((cy - h / 2 - 2) / (wide / 2), 0, 0.7)
  const under = clamp((MINI_H - 2 - cy - h / 2) / (wide / 2), 0, 0.7)
  const most = Math.asin(Math.min(over, under))
  return clamp(a, -most, most)
}
