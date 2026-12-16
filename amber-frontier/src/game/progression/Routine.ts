import { ONBOARDING, PRODUCTIVITY } from '../config'
import { mulberry } from '../world/AtlasSystem'

/**
 * (F6·44 y 48) Rutina del jugador: tutorial de 4 pasos, 3 tareas diarias y récords de flujo.
 * Lógica pura: GameWorld avisa con `signal()` / `addDaily()` desde los puntos donde ya ocurre cada cosa.
 */
export type OnboardStep = 'tablet' | 'photo' | 'park' | 'focus'
export const ONBOARD_STEPS: readonly OnboardStep[] = ['tablet', 'photo', 'park', 'focus']

export type DailyKind = keyof typeof PRODUCTIVITY.dailyTargets
export const DAILY_KINDS: readonly DailyKind[] = ['photo', 'rescue', 'defeat', 'hatch', 'incident', 'pomodoro', 'explore']

export interface DailyTask {
  kind: DailyKind
  target: number
  progress: number
  claimed: boolean
}

export interface RoutineState {
  /** Paso actual del tutorial (0–3); 4 = completado u omitido. */
  onboard: number
  /** Día (AAAA-MM-DD) de las tareas actuales. */
  day: string
  tasks: DailyTask[]
  /** Tareas diarias cobradas en total. */
  tasksDone: number
  /** Veces que se entró en flujo y mejor racha de flujo (s). */
  flows: number
  flowBest: number
  /** La partida empezó en la demo (se transfiere a la versión completa). */
  fromDemo: boolean
}

export function newRoutineState(): RoutineState {
  return { onboard: 0, day: '', tasks: [], tasksDone: 0, flows: 0, flowBest: 0, fromDemo: false }
}

function hashDay(day: string): number {
  let h = 2166136261
  for (let i = 0; i < day.length; i++) h = Math.imul(h ^ day.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Las 3 tareas del día: deterministas por fecha (todos los jugadores ven las mismas). */
export function rollDaily(day: string): DailyTask[] {
  const rng = mulberry(hashDay(day))
  const pool = DAILY_KINDS.slice()
  const out: DailyTask[] = []
  while (out.length < PRODUCTIVITY.dailyCount && pool.length > 0) {
    const i = Math.floor(rng() * pool.length)
    const kind = pool.splice(i, 1)[0]
    if (kind === undefined) break
    out.push({ kind, target: PRODUCTIVITY.dailyTargets[kind], progress: 0, claimed: false })
  }
  return out
}

export class Routine {
  constructor(public state: RoutineState) {}

  get onboarding(): boolean {
    return this.state.onboard < ONBOARDING.steps
  }

  get step(): OnboardStep | null {
    return ONBOARD_STEPS[this.state.onboard] ?? null
  }

  /** Avanza el tutorial si la señal es la del paso actual. Devuelve true si se completó el tutorial ahora. */
  signal(s: OnboardStep): boolean {
    if (this.step !== s) return false
    this.state.onboard++
    return this.state.onboard === ONBOARDING.steps
  }

  skipOnboarding(): void {
    this.state.onboard = ONBOARDING.steps
  }

  /** Cambia de día si toca. Devuelve true si se generaron tareas nuevas. */
  ensureDay(day: string): boolean {
    if (this.state.day === day && this.state.tasks.length > 0) return false
    this.state.day = day
    this.state.tasks = rollDaily(day)
    return true
  }

  /** Suma progreso; devuelve cuántas tareas quedaron listas para cobrar con esta suma. */
  add(kind: DailyKind, n: number): number {
    let ready = 0
    for (const task of this.state.tasks) {
      if (task.kind !== kind || task.claimed || task.progress >= task.target) continue
      task.progress = Math.min(task.target, task.progress + n)
      if (task.progress >= task.target) ready++
    }
    return ready
  }

  /** Cobra la tarea i si está completa. */
  claim(i: number): boolean {
    const task = this.state.tasks[i]
    if (!task || task.claimed || task.progress < task.target) return false
    task.claimed = true
    this.state.tasksDone++
    return true
  }
}

function int(v: unknown, d: number, min: number, max: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : d
}

export function parseRoutine(v: unknown, legacy: boolean): RoutineState {
  const s = newRoutineState()
  // Partidas anteriores a la Fase 6: no repetir el tutorial.
  if (legacy) s.onboard = ONBOARDING.steps
  if (typeof v !== 'object' || v === null) return s
  const o = v as Record<string, unknown>
  s.onboard = int(o['onboard'], s.onboard, 0, ONBOARDING.steps)
  s.day = typeof o['day'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o['day']) ? o['day'] : ''
  s.tasksDone = int(o['tasksDone'], 0, 0, 1e9)
  s.flows = int(o['flows'], 0, 0, 1e9)
  s.flowBest = int(o['flowBest'], 0, 0, 1e9)
  s.fromDemo = o['fromDemo'] === true
  if (Array.isArray(o['tasks'])) {
    for (const raw of o['tasks'].slice(0, PRODUCTIVITY.dailyCount)) {
      if (typeof raw !== 'object' || raw === null) continue
      const r = raw as Record<string, unknown>
      const kind = r['kind']
      if (typeof kind !== 'string' || !(DAILY_KINDS as readonly string[]).includes(kind)) continue
      const k = kind as DailyKind
      const target = PRODUCTIVITY.dailyTargets[k]
      s.tasks.push({ kind: k, target, progress: int(r['progress'], 0, 0, target), claimed: r['claimed'] === true })
    }
  }
  if (s.tasks.length === 0) s.day = ''
  return s
}
