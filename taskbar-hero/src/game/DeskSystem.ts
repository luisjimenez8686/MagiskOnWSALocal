import { asObj, int, str } from './ExpansionState'

/**
 * Tareas del escritorio (sección Pomodoro): 3 tareas del día con texto editable y casilla.
 * Completar una da oro/XP y 1 Piedra de Reino (máx. 3 al día, con antirretroceso del reloj).
 * También guarda el "Ciclo con descanso" (25/5 o 50/10). Lógica pura.
 */
export const DESK = {
  tasks: 3,
  textMax: 48,
  rewardsPerDay: 3,
} as const

export type PomoCycle = 'off' | '25_5' | '50_10'
export const CYCLES: Readonly<Record<Exclude<PomoCycle, 'off'>, { focus: number; rest: number }>> = {
  '25_5': { focus: 25 * 60, rest: 5 * 60 },
  '50_10': { focus: 50 * 60, rest: 10 * 60 },
}

export interface DeskTask {
  text: string
  done: boolean
  /** Ya dio su recompensa hoy (desmarcar y volver a marcar no repite). */
  rewarded: boolean
}

export interface DeskState {
  day: string
  tasks: DeskTask[]
  rewardsToday: number
  cycle: PomoCycle
  /** El grupo está en el Bastión por el descanso del ciclo. */
  onBreak: boolean
  totalDone: number
}

export function newDeskState(): DeskState {
  return {
    day: '',
    tasks: Array.from({ length: DESK.tasks }, () => ({ text: '', done: false, rewarded: false })),
    rewardsToday: 0,
    cycle: 'off',
    onBreak: false,
    totalDone: 0,
  }
}

/** Día nuevo: se desmarcan las tareas (el texto se conserva). Un día anterior nunca reinicia. */
export function ensureDeskDay(s: DeskState, today: string): boolean {
  if (s.day !== '' && today <= s.day) return false
  s.day = today
  s.rewardsToday = 0
  for (const task of s.tasks) {
    task.done = false
    task.rewarded = false
  }
  return true
}

export function setTaskText(s: DeskState, i: number, text: string): void {
  const task = s.tasks[i]
  if (task) task.text = text.replace(/[\u0000-\u001f]/g, '').slice(0, DESK.textMax)
}

/** Marca/desmarca. Devuelve true si toca recompensa. */
export function toggleTask(s: DeskState, i: number): { done: boolean; reward: boolean } {
  const task = s.tasks[i]
  if (!task) return { done: false, reward: false }
  task.done = !task.done
  if (!task.done || task.rewarded) return { done: task.done, reward: false }
  task.rewarded = true
  s.totalDone++
  if (s.rewardsToday >= DESK.rewardsPerDay) return { done: true, reward: false }
  s.rewardsToday++
  return { done: true, reward: true }
}

export function parseDesk(v: unknown): DeskState {
  const o = asObj(v)
  const s = newDeskState()
  const day = str(o['day'], '', 10)
  s.day = /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : ''
  const list = Array.isArray(o['tasks']) ? o['tasks'] : []
  for (let i = 0; i < DESK.tasks; i++) {
    const t = asObj(list[i])
    const task = s.tasks[i]
    if (!task) continue
    task.text = str(t['text'], '', DESK.textMax)
    task.done = t['done'] === true
    task.rewarded = t['rewarded'] === true
  }
  s.rewardsToday = int(o['rewardsToday'], 0, 0, DESK.rewardsPerDay)
  const c = o['cycle']
  s.cycle = c === '25_5' || c === '50_10' ? c : 'off'
  s.onBreak = o['onBreak'] === true
  s.totalDone = int(o['totalDone'], 0)
  return s
}
