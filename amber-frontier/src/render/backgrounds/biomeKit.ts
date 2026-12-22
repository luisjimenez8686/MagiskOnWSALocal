import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { cloud, sky } from '../art/nature'
import { Painter, ramp, rgb, type Rand, type Ramp, type RGB } from '../art/Painter'
import { fadeTop, rngOf, TILE_W, type SceneTiles } from './bakeKit'

/**
 * Horneado de un bioma a partir de su receta. Cada plano se pinta con los colores del día, después se
 * gradúa para la fase (amanecer, ocaso, noche) y se funde con la bruma del horizonte según su distancia;
 * por último van las luces propias (lava, hongos, faroles), que no se apagan de noche.
 */
export const W = TILE_W
export const TAU = Math.PI * 2
/** Base de lo que se apoya en el plano medio: la tapa el borde del suelo. */
export const MID_BASE = GROUND_Y - 2

export interface Env {
  readonly phase: DayPhase
  readonly night: boolean
  /** Luces encendidas (ocaso y noche). */
  readonly lit: boolean
  /** Nivel del parque (1–6): decide qué edificios hay en el horizonte. */
  readonly level: number
  readonly r: Rand
}

export interface Plane {
  /** Cuánto se funde con el horizonte (0 cerca, 0.7 muy lejos). */
  readonly haze: number
  paint(p: Painter, e: Env): void
  /** Luces propias, después del tinte de la fase. */
  glow?(p: Painter, e: Env): void
}

export type Stops = readonly (readonly [number, string])[]

export interface Recipe {
  readonly seed: number
  readonly sky: Readonly<Record<DayPhase, Stops>>
  readonly clouds?: 'puffy' | 'thin' | 'none'
  readonly stars?: number
  /** Sobre el cielo y detrás de los montes (rayos, Vía Láctea, humo). */
  backdrop?(p: Painter, e: Env): void
  readonly far: readonly Plane[]
  /** Sobre todo el plano lejano ya compuesto (reflejo del salar, haces de luz). */
  after?(p: Painter, e: Env): void
  readonly mid: readonly Plane[]
  afterMid?(p: Painter, e: Env): void
  readonly ground: Plane
  readonly near: Plane
  /** Fuerza del tinte de la fase (cueva: 0). */
  readonly grade?: number
}

/** [saturación, ×r, ×g, ×b, +r, +g, +b] por fase. */
const GRADE: Readonly<Record<DayPhase, readonly number[]>> = {
  dawn: [0.95, 0.98, 0.9, 0.94, 14, 5, 14],
  day: [1, 1, 1, 1, 0, 0, 0],
  dusk: [0.95, 0.95, 0.72, 0.68, 22, 4, 20],
  night: [0.62, 0.37, 0.48, 0.73, -1, 3, 17],
}
const NEAR: Readonly<Record<DayPhase, readonly number[]>> = {
  dawn: [0.9, 0.62, 0.56, 0.62, 6, 2, 10],
  day: [1, 0.66, 0.66, 0.68, 0, 0, 4],
  dusk: [0.9, 0.55, 0.4, 0.42, 8, 0, 12],
  night: [0.6, 0.17, 0.22, 0.34, 2, 4, 14],
}

const CLOUD: Readonly<Record<DayPhase, Ramp>> = {
  dawn: ramp('#f3d3d8', 0.7, '#9a86c0', '#fffaf0'),
  day: ramp('#e4eef6', 0.8, '#86a6cc', '#ffffff'),
  dusk: ramp('#e58f78', 0.8, '#5b3a86', '#ffe0a8'),
  night: ramp('#26345f', 0.5, '#0a1230', '#7f93cc'),
}
const STARS = ['#ffffff', '#fef3c7', '#bfdbfe', '#fbcfe8'].map(rgb)

/** Tiñe una pieza suelta (destino, edificio, isla) como el escenario de esa fase; `k` = fuerza. */
export function gradePhase(p: Painter, phase: DayPhase, k = 1): void {
  if (phase !== 'day') p.grade(lerpGrade(GRADE[phase], k), NO_HAZE, 0)
}
const NO_HAZE: RGB = [0, 0, 0]

function lerpGrade(g: readonly number[], k: number): readonly number[] {
  return g.map((v, i) => (i < 4 ? 1 : 0) * (1 - k) + v * k)
}

function plane(l: Plane, e: Env, horizon: RGB, k: number, table = GRADE): Painter {
  const p = new Painter(W, GAME_HEIGHT, true)
  l.paint(p, e)
  p.grade(lerpGrade(table[e.phase], k), horizon, l.haze)
  l.glow?.(p, e)
  return p
}

/** Hornea por pasos: quien quiera repartir el trabajo entre frames avanza el generador. */
export function* bakeSteps(b: Recipe, phase: DayPhase, level = 1): Generator<void, SceneTiles> {
  const env = (n: number): Env => ({ phase, night: phase === 'night', lit: phase === 'night' || phase === 'dusk', level, r: rngOf(b.seed + n) })
  const stops = b.sky[phase].map(([t, c]) => [t, rgb(c)] as const)
  const horizon = stops[stops.length - 1]?.[1] ?? rgb('#ffffff')
  const k = b.grade ?? 1

  const back = new Painter(W, GAME_HEIGHT, true)
  sky(back, stops, GROUND_Y)
  const e0 = env(5)
  if (phase === 'night' && b.stars) for (let i = 0; i < b.stars; i++) {
    const x = e0.r() * W
    const y = 20 + e0.r() * 74
    back.put(x, y, STARS[i % STARS.length] ?? horizon, 0.5 + e0.r() * 0.5)
  }
  b.backdrop?.(back, e0)
  const kind = b.clouds ?? 'puffy'
  if (kind !== 'none') for (let i = 0; i < 4; i++) {
    const x = 40 + i * 118 + e0.r() * 60
    const y = 44 + e0.r() * 22
    if (kind === 'puffy') cloud(back, x, y, 34 + e0.r() * 40, 11 + e0.r() * 9, CLOUD[phase], b.seed + i, phase === 'night' ? 0.55 : 0.92)
    else for (let j = 0; j < 3; j++) {
      const len = 26 + e0.r() * 44
      const cx = x + (e0.r() - 0.5) * 40
      for (let q = 0; q < len; q++) back.put(cx + q, y + j * 4 + Math.sin(q * 0.1 + j) * 0.8, CLOUD[phase][j === 0 ? 6 : 5], Math.sin((q / len) * Math.PI) * 0.7)
    }
  }
  yield
  for (const l of b.far) {
    back.over(plane(l, env(1), horizon, k))
    yield
  }
  b.after?.(back, env(6))
  const far = back.canvas()
  fadeTop(far)

  const m = new Painter(W, GAME_HEIGHT, true)
  for (const l of b.mid) {
    m.over(plane(l, env(2), horizon, k))
    yield
  }
  b.afterMid?.(m, env(7))
  const mid = m.canvas()
  fadeTop(mid)
  const ground = plane(b.ground, env(3), horizon, k).canvas()
  yield
  const near = plane(b.near, env(4), horizon, k, NEAR).canvas()
  return { far, mid, ground, near }
}

/** Cielos de uso general. */
export const SKY: Readonly<Record<DayPhase, Stops>> = {
  dawn: [[0, '#7f9fe0'], [0.45, '#c9bfe6'], [0.75, '#ffd3c4'], [1, '#fff0d2']],
  day: [[0, '#3f97dc'], [0.5, '#86c9ef'], [1, '#e3f5f4']],
  dusk: [[0, '#3f2f86'], [0.4, '#a5487f'], [0.72, '#f08a5a'], [1, '#ffd08a']],
  night: [[0, '#070b22'], [0.55, '#14224e'], [1, '#2c4680']],
}

/** Perfil ondulado y periódico (las frecuencias son vueltas enteras por tile). */
export function wave(x: number, ...k: readonly (readonly [amp: number, freq: number, phase: number])[]): number {
  let v = 0
  for (const [a, f, ph] of k) v += Math.sin((x / W) * TAU * f + ph) * a
  return v
}
