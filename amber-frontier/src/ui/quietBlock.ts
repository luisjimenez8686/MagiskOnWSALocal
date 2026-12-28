import { QUIET_HOURS } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import type { Settings } from '../game/Settings'
import { DAY_MINUTES, QUIET_MODES, type QuietSlot, type QuietSlots } from '../game/wellbeing/QuietHours'
import { t } from '../i18n'
import { clockOf } from './clockText'
import { choice, el, section, setText, toggle } from './dom'

const two = (n: number): string => String(n).padStart(2, '0')
const toField = (m: number): string => `${two(Math.floor(m / 60))}:${two(m % 60)}`

/** De «HH:MM» al minuto del día, en pasos de un cuarto de hora. null = aún a medio escribir. */
export function fromField(v: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(v)
  if (!m) return null
  const min = Number(m[1]) * 60 + Number(m[2])
  return min >= DAY_MINUTES ? null : (Math.round(min / QUIET_HOURS.step) * QUIET_HOURS.step) % DAY_MINUTES
}

/** (L5·74) Horario tranquilo: dos franjas con su hora, su modo y si solo cuentan entre semana. */
export function quietBlock(world: GameWorld, set: (patch: Partial<Settings>) => void): { root: HTMLElement; update: () => void } {
  const root = section(t('ui.set.quiet'), 'moon')
  const change = (i: 0 | 1, patch: Partial<QuietSlot>): void => {
    const q = world.settings.quiet
    const next: QuietSlots = i === 0 ? [{ ...q[0], ...patch }, q[1]] : [q[0], { ...q[1], ...patch }]
    set({ quiet: next })
  }
  for (const i of [0, 1] as const) {
    const slot = world.settings.quiet[i]
    const box = el('div', 'quiet-slot')
    const more = el('div', 'tb-stack')
    more.hidden = !slot.on
    const field = (at: 'from' | 'to', label: string): HTMLLabelElement => {
      const l = el('label', 'quiet-time tb-small')
      l.dataset['interactive'] = ''
      const input = el('input', 'tb-input')
      input.type = 'time'
      input.step = String(QUIET_HOURS.step * 60)
      input.value = toField(slot[at])
      input.dataset['interactive'] = ''
      const commit = (): void => {
        const m = fromField(input.value)
        if (m !== null) change(i, at === 'from' ? { from: m } : { to: m })
        input.value = toField(world.settings.quiet[i][at])
      }
      // Al salir del campo: a mitad de escribir aún no es la hora que se quiere.
      input.addEventListener('blur', commit)
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') input.blur()
      })
      l.append(document.createTextNode(label), input)
      return l
    }
    const times = el('div', 'tb-row')
    times.append(field('from', t('ui.set.quietFrom')), field('to', t('ui.set.quietTo')))
    more.append(
      times,
      choice(QUIET_MODES.map((m) => ({ value: m, label: t(`quiet.${m}`) })), slot.mode, (mode) => change(i, { mode })),
      toggle(t('ui.set.quietWork'), slot.work, (work) => change(i, { work })),
    )
    box.append(toggle(t('ui.set.quietSlot', { n: i + 1 }), slot.on, (on) => {
      more.hidden = !on
      change(i, { on })
    }), more)
    root.append(box)
  }
  const now = el('div', 'tb-small tb-strong')
  root.append(now, el('div', 'tb-small tb-muted', t('ui.set.quietNote')))
  return {
    root,
    update: () => {
      const q = world.quietSlot
      const any = world.settings.quiet.some((x) => x.on)
      now.hidden = !any
      setText(now, q ? t('ui.set.quietNow', { mode: t(`quiet.${q.mode}`), time: clockOf(q.to) }) : t('ui.set.quietOff'))
    },
  }
}
