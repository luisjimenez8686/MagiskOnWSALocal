import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { cloud, sky, spread, tuft } from '../art/nature'
import { Painter, ramp, rgb, type Rand, type Ramp, type RGB } from '../art/Painter'
import { motion, type Motion } from '../Motion'
import { ctx2d } from '../sprites/pixelArt'
import type { Critters } from './critters'
import { fadeTop, rngOf, TILE_W, type Moves, type SceneTiles, type Sheet } from './bakeKit'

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
  /** Nivel del parque (1–8): decide qué edificios hay en el horizonte. 0 es la reserva sin construir (`WILD_SCENE`). */
  readonly level: number
  /** (L4·63) Clínica Veterinaria construida. */
  readonly clinic: boolean
  readonly r: Rand
}

const CLINIC_SCENE = 100
/** La reserva lejos de los edificios: solo montañas, bosque y pradera. Es donde acampa el equipo. */
export const WILD_SCENE = 0
/** Nivel del parque y sus instalaciones del horizonte, en el número con el que se guarda cada escena. */
export const parkScene = (level: number, clinic: boolean): number => level + (clinic ? CLINIC_SCENE : 0)

/** Movimiento de un plano: `root` = fila anclada (por defecto, el pie del plano). */
export interface Move {
  readonly k: Exclude<Moves, 'still'>
  readonly amp: number
  readonly s?: number
  readonly root?: number
}

/** Viento: el pie queda quieto y la punta recorre `amp` px. Con `root` en lo alto, cuelga. */
export const windy = (amp: number, s = 0, root?: number): Move => ({ k: 'sway', amp, s, ...(root === undefined ? {} : { root }) })
/** Corriente submarina: vaivén ancho y lento. */
export const tide = (amp: number, s = 0): Move => ({ k: 'sea', amp, s })
/** Luz que crece y mengua mientras se desliza `amp` px. */
export const breath = (amp: number, s = 0): Move => ({ k: 'breath', amp, s })

/** Matas sueltas a lo largo de un borde, para que el viento las peine. */
export function meadow(p: Painter, r: Rand, ramps: readonly Ramp[], n: number, h: number, base = GROUND_Y - 2): void {
  for (const x of spread(W, n, r, 0.95)) {
    const c = ramps[Math.floor(r() * ramps.length)]
    const s = h * (0.65 + r() * 0.7)
    if (c) tuft(p, x, base + Math.round(r() * 2), s, 4 + Math.round(r() * 4), c, Math.round(x))
  }
}

export interface Plane {
  /** Cuánto se funde con el horizonte (0 cerca, 0.7 muy lejos). */
  readonly haze: number
  /** Cómo se mueve (sin esto, el plano queda quieto y se funde con los demás quietos). */
  readonly move?: Move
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
  /** Pintado en el propio cielo (Vía Láctea). */
  backdrop?(p: Painter, e: Env): void
  /** Entre el cielo y los montes, sin tinte de fase: aurora, haces de luz, penacho del volcán. */
  readonly air?: readonly Plane[]
  readonly far: readonly Plane[]
  /** Sobre todo el plano lejano ya compuesto (reflejo del salar): obliga a que ese plano quede quieto. */
  after?(p: Painter, e: Env): void
  /** Luz entre el plano lejano y el medio, y por delante del medio (sin tinte de fase). */
  readonly light?: readonly Plane[]
  readonly mid: readonly Plane[]
  afterMid?(p: Painter, e: Env): void
  readonly lightMid?: readonly Plane[]
  readonly ground: readonly Plane[]
  /** Bichos a ras del camino. */
  readonly critters?: Critters
  readonly near: readonly Plane[]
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

export const CLOUD: Readonly<Record<DayPhase, Ramp>> = {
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

/** Lo mismo, con las luces encendidas: `lights` son los colores que no se apagan con la noche. */
export function gradeLit(p: Painter, phase: DayPhase, lights: ReadonlySet<number>, k = 1): void {
  if (phase !== 'day') p.grade(lerpGrade(GRADE[phase], k), NO_HAZE, 0, phase === 'dawn' ? undefined : lights)
}

/** Tiñe una pieza suelta como un plano del bioma: la hora del día y su bruma. */
export function tint(p: Painter, b: Pick<Recipe, 'sky' | 'grade'>, phase: DayPhase, haze: number): void {
  const stops = b.sky[phase]
  p.grade(lerpGrade(GRADE[phase], b.grade ?? 1), rgb(stops[stops.length - 1]?.[1] ?? '#ffffff'), haze)
}
/** Pie de lo que crece en el plano lejano. */
export const FAR_BASE = 116

function lerpGrade(g: readonly number[], k: number): readonly number[] {
  return g.map((v, i) => (i < 4 ? 1 : 0) * (1 - k) + v * k)
}

const RAW: readonly number[] = [1, 1, 1, 1, 0, 0, 0]
/** El primer plano no puede tapar al equipo: solo ocupa la banda de abajo. */
const NEAR_BAND = 18

/** Fila pintada más alta y más baja de una lámina. */
function extent(c: HTMLCanvasElement): readonly [number, number] {
  const d = ctx2d(c).getImageData(0, 0, c.width, c.height).data
  let a = c.height
  let b = 0
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if ((d[(y * c.width + x) * 4 + 3] ?? 0) > 0) {
    if (y < a) a = y
    b = y + 1
    break
  }
  return a >= b ? [0, 0] : [a, b]
}

function sheet(p: Painter, m: Move | undefined, root: number, fade: boolean): Sheet {
  const img = p.canvas()
  if (fade) fadeTop(img)
  const [top, bottom] = extent(img)
  const r = m?.root ?? root
  return { img, move: m?.k ?? 'still', amp: m?.amp ?? 0, s: m?.s ?? 0, root: r, tip: Math.abs(top - r) > Math.abs(bottom - r) ? top : bottom, top, bottom, life: p.life }
}

/** Con qué se pinta un bioma a una hora: su entorno, el color del horizonte y la fuerza del tinte. */
export interface Bench {
  readonly phase: DayPhase
  readonly horizon: RGB
  readonly k: number
  env(n: number): Env
}

export function benchOf(b: Pick<Recipe, 'seed' | 'sky' | 'grade'>, phase: DayPhase, level = 1): Bench {
  const stops = b.sky[phase]
  return {
    phase,
    horizon: rgb(stops[stops.length - 1]?.[1] ?? '#ffffff'),
    k: b.grade ?? 1,
    env: (n) => ({ phase, night: phase === 'night', lit: phase === 'night' || phase === 'dusk', level: level % CLINIC_SCENE, clinic: level >= CLINIC_SCENE, r: rngOf(b.seed + n) }),
  }
}

interface StackO {
  /** Primer plano: más oscuro y solo en la banda de abajo. */
  readonly near?: boolean
  /** Sin tinte de fase. */
  readonly raw?: boolean
  readonly onto?: Painter
  readonly extra?: (e: Env) => readonly Motion[]
  readonly done?: (p: Painter) => void
  /** Se desvanece arriba, donde termina la franja. */
  readonly fade?: boolean
}

/** Tiñe lo pintado para su plano y le pone después sus luces. */
export function finish(p: Painter, k: Bench, haze: number, o: Pick<StackO, 'near' | 'raw'>, glow?: () => void): void {
  p.grade(o.raw ? RAW : lerpGrade((o.near ? NEAR : GRADE)[k.phase], k.k), k.horizon, haze)
  glow?.()
  if (o.near) p.clear((_x, y) => y < GAME_HEIGHT - NEAR_BAND)
}

/** Pinta los planos: los quietos seguidos se funden en una sola lámina; los que se mueven van aparte. */
export function* stack(k: Bench, out: Sheet[], list: readonly Plane[], n: number, root: number, o: StackO = {}): Generator<void, void> {
  let still: Painter | null = o.onto ?? null
  const flush = (): void => {
    if (!still) return
    o.done?.(still)
    out.push(sheet(still, undefined, root, o.fade ?? true))
    still = null
  }
  let { extra } = o
  for (const l of list) {
    const e = k.env(n)
    const p = new Painter(W, GAME_HEIGHT, true)
    l.paint(p, e)
    if (extra) p.life = [...p.life, ...extra(e)]
    extra = undefined
    finish(p, k, l.haze, o, () => l.glow?.(p, e))
    if (l.move) {
      flush()
      out.push(sheet(p, l.move, root, o.fade ?? true))
    } else if (still) still.over(p)
    else still = p
    yield
  }
  flush()
}

/** Solo el cielo: astros, nubes y lo que haya en el aire, sin montes. */
export function* skySteps(b: Recipe, phase: DayPhase): Generator<void, readonly Sheet[]> {
  const { after: _after, afterMid: _afterMid, light: _light, lightMid: _lightMid, critters: _critters, ...rest } = b
  return (yield* bakeSteps({ ...rest, far: [], mid: [], ground: [], near: [] }, phase)).far
}

/** Hornea por pasos: quien quiera repartir el trabajo entre frames avanza el generador. */
export function* bakeSteps(b: Recipe, phase: DayPhase, level = 1): Generator<void, SceneTiles> {
  const bench = benchOf(b, phase, level)
  const { env, horizon } = bench
  const stops = b.sky[phase].map(([t, c]) => [t, rgb(c)] as const)

  const far: Sheet[] = []
  const back = new Painter(W, GAME_HEIGHT, true)
  sky(back, stops, GROUND_Y)
  const e0 = env(5)
  if (phase === 'night' && b.stars) {
    for (let i = 0; i < b.stars; i++) {
      const x = e0.r() * W
      const y = 20 + e0.r() * 74
      back.put(x, y, STARS[i % STARS.length] ?? horizon, 0.5 + e0.r() * 0.5)
    }
    back.life.push(motion('twinkle', 0, 26, W, 56, '#ffffff', { c2: '#fde68a', s: b.seed % 97 }))
  }
  b.backdrop?.(back, e0)
  const clouds: Sheet[] = []
  const kind = b.clouds ?? 'puffy'
  // Dos láminas de nubes a distinta velocidad.
  if (kind !== 'none') for (let half = 0; half < 2; half++) {
    const p = new Painter(W, GAME_HEIGHT, true)
    for (let i = half; i < 4; i += 2) {
      const x = 40 + i * 118 + e0.r() * 60
      const y = 44 + e0.r() * 22
      if (kind === 'puffy') cloud(p, x, y, 34 + e0.r() * 40, 11 + e0.r() * 9, CLOUD[phase], b.seed + i, phase === 'night' ? 0.55 : 0.92)
      else for (let j = 0; j < 3; j++) {
        const len = 26 + e0.r() * 44
        const cx = x + (e0.r() - 0.5) * 40
        for (let q = 0; q < len; q++) p.put(cx + q, y + j * 4 + Math.sin(q * 0.1 + j) * 0.8, CLOUD[phase][j === 0 ? 6 : 5], Math.sin((q / len) * Math.PI) * 0.7)
      }
    }
    clouds.push(sheet(p, { k: 'drift', amp: half ? 2.1 : 3.4 }, 0, true))
  }
  yield
  if (b.after) {
    const { after } = b
    yield* stack(bench, far, b.far, 1, FAR_BASE, { onto: back, done: (p) => after(p, env(6)) })
    far.push(...clouds)
  } else {
    far.push(sheet(back, undefined, 0, true))
    if (b.air) yield* stack(bench, far, b.air, 8, FAR_BASE, { raw: true })
    far.push(...clouds)
    yield* stack(bench, far, b.far, 1, FAR_BASE)
  }
  if (b.light) yield* stack(bench, far, b.light, 6, FAR_BASE, { raw: true })

  const mid: Sheet[] = []
  const { afterMid } = b
  yield* stack(bench, mid, b.mid, 2, MID_BASE + 1, afterMid ? { done: (p) => afterMid(p, env(7)) } : {})
  if (b.lightMid) yield* stack(bench, mid, b.lightMid, 7, MID_BASE, { raw: true })
  const ground: Sheet[] = []
  yield* stack(bench, ground, b.ground, 3, GROUND_Y, { fade: false, ...(b.critters ? { extra: b.critters } : {}) })
  const near: Sheet[] = []
  yield* stack(bench, near, b.near, 4, GAME_HEIGHT, { fade: false, near: true })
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
