import { POMODORO } from '../game/config'
import { formatClock } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { h, setDisabled, setText } from './dom'
import type { Tab, UiCallbacks } from './types'

const STATUS: Record<string, string> = {
  idle: 'Listo para concentrarte.',
  focus: 'Enfocado: +25% Oro y XP.',
  boss_fight: '¡Descanso! Derrota al Jefe Pomodoro.',
}

export class PomodoroTab implements Tab {
  readonly id = 'pomodoro'
  readonly label = 'Pomodoro'
  readonly el: HTMLElement
  private readonly status = h('div', { class: 'muted' })
  private readonly clock = h('div', { class: 'clock' })
  private readonly fill = h('div', { class: 'fill' })
  private readonly start: HTMLButtonElement
  private readonly test: HTMLButtonElement
  private readonly cancel: HTMLButtonElement

  constructor(world: GameWorld, cb: UiCallbacks) {
    this.start = h('button', {
      onclick: () => {
        world.startPomodoro(POMODORO.defaultSeconds)
        cb.playClick()
        this.refresh(world)
      },
    }, `Iniciar ${POMODORO.defaultSeconds / 60} min`)
    this.test = h('button', {
      class: 'small-btn',
      title: 'Ciclo de prueba de 10 segundos',
      onclick: () => {
        world.startPomodoro(POMODORO.testSeconds)
        cb.playClick()
        this.refresh(world)
      },
    }, 'Test 10s')
    this.cancel = h('button', {
      class: 'small-btn',
      onclick: () => {
        world.cancelPomodoro()
        cb.playClick()
        this.refresh(world)
      },
    }, 'Cancelar')
    this.el = h(
      'div',
      { class: 'tab center' },
      this.clock,
      h('div', { class: 'progress' }, this.fill),
      this.status,
      h('div', { class: 'row gap' }, this.start, this.test, this.cancel),
      h('div', { class: 'muted small' }, 'Al terminar el foco aparece un Jefe Pomodoro con 10x oro y un cofre.'),
      h('button', { class: 'small-btn', onclick: () => cb.openStatsCard() }, 'Tarjeta RPG'),
    )
  }

  refresh(world: GameWorld): void {
    const pomo = world.pomodoro
    const remaining = world.pomodoroRemaining()
    setText(this.clock, pomo.state === 'focus' ? formatClock(remaining) : pomo.state === 'boss_fight' ? '¡JEFE!' : formatClock(POMODORO.defaultSeconds))
    setText(this.status, STATUS[pomo.state] ?? '')
    const ratio = pomo.state === 'focus' ? 1 - remaining / pomo.duration : pomo.state === 'boss_fight' ? 1 : 0
    this.fill.style.width = `${Math.round(ratio * 100)}%`
    setDisabled(this.start, pomo.state !== 'idle')
    setDisabled(this.test, pomo.state !== 'idle')
    setDisabled(this.cancel, pomo.state !== 'focus')
  }
}
