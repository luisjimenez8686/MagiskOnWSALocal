import type { SystemInfo } from '../../shared/ipc'
import { errorLine } from '../../shared/scrub'
import { DIAGNOSTIC } from '../game/config'

/**
 * (L5·98) Diagnóstico para soporte. Es un informe técnico y sale igual en los cinco idiomas, para que quien ayude lo
 * entienda; en la Tableta se ve entero antes de pegarlo. No lleva nombres, rutas, semilla, apodos, tareas ni música:
 * solo números y nombres de ajustes.
 */
export interface ErrorNote {
  text: string
  times: number
  /** Reloj real (ms) de la última vez. */
  at: number
}

/** Los últimos errores distintos, ya limpios: lo que se guarda en memoria tampoco tiene datos de nadie. */
export class ErrorLog {
  readonly notes: ErrorNote[] = []
  total = 0

  add(error: unknown, at: number): void {
    this.total++
    const text = errorLine(error, DIAGNOSTIC.errorText)
    const i = this.notes.findIndex((n) => n.text === text)
    const note = i < 0 ? { text, times: 0, at } : (this.notes.splice(i, 1)[0] as ErrorNote)
    note.times++
    note.at = at
    this.notes.unshift(note)
    if (this.notes.length > DIAGNOSTIC.errors) this.notes.length = DIAGNOSTIC.errors
  }
}

export interface DiagnosticFacts {
  version: string
  store: string
  demo: boolean
  /** `null` fuera del escritorio. */
  system: SystemInfo | null
  screen: { w: number; h: number; ratio: number }
  window: { w: number; h: number }
  canvas: { w: number; h: number }
  locale: string
  strip: string
  anchor: string
  edge: string
  uiScale: number
  /** Ajustes encendidos que cambian lo que se ve o se mueve. */
  flags: readonly string[]
  fps: { mean: number; slow: number; target: number }
  battery: boolean
  steam: { on: boolean; cloud: boolean; failed: boolean }
  save: { version: number; slot: number; failing: boolean }
  minutes: number
  now: number
  errors: ErrorLog
}

const yes = (v: boolean): string => (v ? 'on' : 'off')
const size = (s: { w: number; h: number }): string => `${Math.round(s.w)}x${Math.round(s.h)}`

export function diagnosticText(d: DiagnosticFacts): string {
  const s = d.system
  const ago = (at: number): number => Math.max(0, Math.round((d.now - at) / 60_000))
  const lines = [
    `Amber Frontier ${d.version} (${d.store}${d.demo ? ', demo' : ''})`,
    s ? `system: ${s.os} ${s.arch}, electron ${s.electron}, gpu ${yes(s.gpu)}, ${s.memory} MB` : 'system: web',
    `screen: ${size(d.screen)} @${+d.screen.ratio.toFixed(2)}${s ? `, displays ${s.displays}` : ''}; window ${size(d.window)}; canvas ${size(d.canvas)}`,
    `view: ${d.strip} ${d.anchor} ${d.edge}, ui x${d.uiScale}, ${d.locale}${d.flags.length > 0 ? `; ${d.flags.join(' ')}` : ''}`,
    `fps: ${d.fps.mean > 0 ? `${d.fps.mean.toFixed(1)} of ${d.fps.target}, slow frame ${Math.round(d.fps.slow)} ms` : 'no data'}, battery ${yes(d.battery)}`,
    `steam: ${yes(d.steam.on)}, cloud ${d.steam.failed ? 'failed' : yes(d.steam.cloud)}`,
    `save: v${d.save.version}, slot ${d.save.slot}, ${d.save.failing ? 'not saving' : 'ok'}`,
    `errors: ${d.errors.total + (s?.failures.length ?? 0)} in ${d.minutes} min`,
  ]
  for (const n of d.errors.notes) lines.push(`- x${n.times}, ${ago(n.at)} min ago: ${n.text}`)
  for (const f of s?.failures ?? []) lines.push(`- main: ${f}`)
  return lines.join('\n')
}
