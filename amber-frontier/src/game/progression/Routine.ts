import { DESK, ONBOARDING, PRODUCTIVITY } from '../config'
import { mulberry } from '../world/AtlasSystem'

/**
 * (F6·44 y 48) Rutina del jugador: tutorial de 4 pasos, 3 tareas diarias y récords de flujo.
 * Lógica pura: GameWorld avisa con `signal()` / `addDaily()` desde los puntos donde ya ocurre cada cosa.
 */
/** (L2·44) Pista → primer rescate → Parque → huevo. */
export type OnboardStep = 'clue' | 'rescue' | 'park' | 'egg'
export const ONBOARD_STEPS: readonly OnboardStep[] = ['clue', 'rescue', 'park', 'egg']

export type DailyKind = keyof typeof PRODUCTIVITY.dailyTargets
export const DAILY_KINDS: readonly DailyKind[] = ['photo', 'rescue', 'defeat', 'hatch', 'incident', 'pomodoro', 'explore', 'care']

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
  /** (L2·38) Misiones del Escritorio: 3 tareas reales que escribe el jugador. `paid` evita cobrar dos veces el mismo día. */
  desk: DeskTask[]
}

export interface DeskTask {
  text: string
  done: boolean
  paid: boolean
}

const newDesk = (): DeskTask[] => Array.from({ length: DESK.count }, () => ({ text: '', done: false, paid: false }))

export function newRoutineState(): RoutineState {
  return { onboard: 0, day: '', tasks: [], tasksDone: 0, flows: 0, flowBest: 0, fromDemo: false, desk: newDesk() }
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
    // (L2·38) Día nuevo: las Misiones del Escritorio se desmarcan (el texto se conserva).
    if (this.state.day !== day) for (const d of this.state.desk) {
      d.done = false
      d.paid = false
    }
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

  /** (L2·38) Marca o desmarca una Misión del Escritorio. Devuelve true si toca pagar (primera vez hoy). */
  toggleDesk(i: number): boolean {
    const d = this.state.desk[i]
    if (!d || d.text.trim() === '') return false
    d.done = !d.done
    if (!d.done || d.paid) return false
    d.paid = true
    return true
  }

  setDeskText(i: number, text: string): void {
    const d = this.state.desk[i]
    if (!d) return
    const clean = text.replace(/[\u0000-\u001f]/g, '').trim().slice(0, DESK.maxLength)
    // Cambiar el texto de una tarea ya cobrada no permite cobrarla otra vez hoy.
    if (clean !== d.text) d.done = false
    d.text = clean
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
  if (Array.isArray(o['desk'])) {
    o['desk'].slice(0, DESK.count).forEach((raw: unknown, i: number) => {
      const d = s.desk[i]
      if (!d || typeof raw !== 'object' || raw === null) return
      const r = raw as Record<string, unknown>
      d.text = typeof r['text'] === 'string' ? r['text'].slice(0, DESK.maxLength) : ''
      d.done = r['done'] === true
      d.paid = r['paid'] === true
    })
  }
  return s
}
