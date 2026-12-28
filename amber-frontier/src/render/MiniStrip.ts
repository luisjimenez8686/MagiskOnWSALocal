import { MINI_STRIP } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import type { ParkWalker } from '../game/ParkSystem'
import { SPECIES } from '../game/speciesCatalog'
import { ground, tuft } from './art/nature'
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
/** Agua de los favoritos marinos: superficie. */
const SEA_Y = 20
/** Lo que tardan en deshacerse los extremos. */
const FADE = 90

const GRASS = ramp('#5f9a3f', 0.95, '#1f4438', '#dcef8e')
const EARTH = ramp('#7a5a3c', 0.85, '#38283a', '#d8b88a')
const PEBBLE = ramp('#a39c94', 0.8)
const SEA = ramp('#2f8fb0', 0.9, '#123a63', '#c8f6ff')
const SAND = ramp('#c9a873', 0.8, '#4a5a78', '#f2e2b4')
const KELP = ramp('#3f8f62', 0.95, '#123f4a', '#b4e08a')
const CORAL = ramp('#d8727a', 0.9, '#5a2c58', '#ffc9b0')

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
 * (L5·76) Cinta mínima de 48 px: un dedo de prado (o de agua) y el dinosaurio favorito de paseo. No usa las coordenadas de la
 * escena: dibuja en los píxeles de su propio lienzo, donde los animales caben enteros a la escala del Parque.
 */
export class MiniStrip {
  private land: HTMLCanvasElement | null = null
  private deep: HTMLCanvasElement | null = null
  private waves: HTMLCanvasElement | null = null
  private readonly edge = ends()
  private readonly turns = new Turns()
  /** Lámina en uso, para no compararla con la otra en cada fotograma. */
  private star: ParkWalker | null = null
  private sheet: BakedSheet | null = null
  /** Tamaño al que se ve respecto del del Parque, y medio largo del animal (px del lienzo). */
  scale = 1
  reach = 0

  /** Los pequeños se ven a su tamaño de campo; los que no caben, al del Parque. */
  private pick(wk: ParkWalker): BakedSheet {
    if (wk === this.star && this.sheet) return this.sheet
    const park = variantSheet(wk.species, wk.rare, wk.morph, wk.female, wk.patternSeed, true, false, wk.region)
    const field = variantSheet(wk.species, wk.rare, wk.morph, wk.female, wk.patternSeed, false, false, wk.region)
    const fits = field.frameHeight <= MINI_STRIP.tall
    this.star = wk
    this.sheet = fits ? field : park
    this.scale = fits ? field.frameHeight / park.frameHeight : 1
    this.reach = this.sheet.frameWidth >> 1
    return this.sheet
  }

  draw(ctx: CanvasRenderingContext2D, w: GameWorld, light: SceneLight, width: number): void {
    ctx.clearRect(0, 0, width, MINI_H)
    const wk = starOf(w)
    const diet = wk ? SPECIES[wk.species].diet : 'herbivore'
    const time = w.time
    if (wk && diet === 'swimmer') {
      const deep = light.of((this.deep ??= sea()))
      const waves = light.of((this.waves ??= ripples()))
      const off = Math.round((time * 7) % TILE)
      for (let x = 0; x < width; x += TILE) ctx.drawImage(deep, x, SEA_Y)
      this.animal(ctx, w, wk, light, 'sea')
      this.bubbles(ctx, time, width)
      for (let x = -off; x < width; x += TILE) ctx.drawImage(waves, x, SEA_Y - 3)
    } else {
      const land = light.of((this.land ??= meadow()))
      if (wk && diet === 'flyer') this.shadow(ctx, w.mini.x, 16, 0.16)
      for (let x = 0; x < width; x += TILE) ctx.drawImage(land, x, FEET - TURF)
      if (wk) this.animal(ctx, w, wk, light, diet === 'flyer' ? 'air' : 'land')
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

  private animal(ctx: CanvasRenderingContext2D, w: GameWorld, wk: ParkWalker, light: SceneLight, where: 'land' | 'air' | 'sea'): void {
    const m = w.mini
    if (m.x < 0) return
    const s = this.pick(wk)
    const x = Math.round(m.x)
    const h = s.frameHeight
    const walking = m.act === 'walk' || m.pace > 0
    const anim = walking ? 'walk' : m.act === 'look' ? 'roar' : m.act
    const row = s.rows[anim] ?? 0
    const count = s.frames[anim] ?? 1
    let frame: number
    let bottom = FEET + 1
    if (where === 'air') {
      frame = wingFrame(m.phase, SPECIES[wk.species].size) % count
      bottom = Math.round(clamp(FEET - 22 + Math.sin(m.phase * 0.9) * 5, h - 4, FEET - 6))
    } else if (where === 'sea') {
      frame = Math.floor(m.phase * 6) % count
      bottom = Math.round(clamp(SEA_Y + 44 + h / 2 + Math.sin(m.phase * 0.8) * 4, h, MINI_H - 2))
    } else if (walking) frame = Math.floor(m.phase * 6) % count
    // Otea: levanta la cabeza y se queda así.
    else if (m.act === 'look') frame = Math.min(count >> 1, Math.floor(m.since * 5))
    else frame = Math.floor(m.since * 3) % count
    if (where === 'land') this.shadow(ctx, x, Math.round(s.frameWidth * 0.3), 0.2)
    const spun = this.turns.progress(m, m.dir, w.time, turnSeconds(s.frameWidth))
    dinoTurns.warm(s, w.time)
    if (spun < 1) {
      const step = turnStep(spun)
      const near = step === 0 || step === DINO_STEPS
      const img = near ? s.canvas : dinoTurns.frame(s, step)
      FieldArt.drawScaledXY(ctx, light.of(img), near ? frame * s.frameWidth : 0, near ? row * h : 0, near ? s.frameWidth : img.width, near ? h : img.height, x, bottom - (step & 1), 1, 1, pastFront(step) === (m.dir === 1))
    } else FieldArt.drawScaledXY(ctx, light.of(s.canvas), frame * s.frameWidth, row * h, s.frameWidth, h, x, bottom, 1, 1, m.dir === 1)
  }
}
