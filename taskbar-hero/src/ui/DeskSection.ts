import { t } from '../i18n'
import type { GameWorld } from '../game/GameWorld'
import { DESK } from '../game/DeskSystem'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'

/** Tareas del escritorio + Ciclo con descanso, en la sección Pomodoro de Progreso. Solo DOM. */
export class DeskSection {
  readonly el: HTMLElement
  private readonly boxes: HTMLInputElement[] = []
  private readonly texts: HTMLInputElement[] = []
  private readonly info = h('div', { class: 'muted small' })
  private readonly inspire = h('div', { class: 'muted small' })
  private readonly cycle25: HTMLButtonElement
  private readonly cycle50: HTMLButtonElement
  private sig = ''

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    const list = h('div', { class: 'list exp-list' })
    for (let i = 0; i < DESK.tasks; i++) {
      const box: HTMLInputElement = h('input', {
        type: 'checkbox',
        onchange: () => {
          this.world.toggleDeskTask(i)
          this.cb.playClick()
          this.sig = ''
          this.refresh()
        },
      })
      const text: HTMLInputElement = h('input', {
        type: 'text',
        class: 'exp-task-text',
        maxLength: DESK.textMax,
        placeholder: t('desk.placeholder', { n: i + 1 }),
        onchange: () => this.world.setDeskText(i, text.value),
      })
      list.append(h('label', { class: 'row tight exp-task' }, box, text))
      this.boxes.push(box)
      this.texts.push(text)
    }
    const startCycle = (c: '25_5' | '50_10'): void => {
      this.world.startCycle(c)
      this.cb.playClick()
      this.sig = ''
      this.refresh()
    }
    this.cycle25 = h('button', { class: 'small-btn', onclick: () => startCycle('25_5') }, t('desk.cycle25'))
    this.cycle50 = h('button', { class: 'small-btn', onclick: () => startCycle('50_10') }, t('desk.cycle50'))
    this.el = h(
      'div',
      { class: 'desk-section' },
      h('div', { class: 'section' }, t('desk.title')),
      list,
      this.info,
      h('div', { class: 'row tight' }, h('span', { class: 'small grow' }, t('desk.cycleLabel')), this.cycle25, this.cycle50),
      this.inspire,
    )
  }

  refresh(): void {
    const w = this.world
    const d = w.progress.expansion.desk
    const insp = Math.round(w.inspiration.progress * 100)
    const sig = `${d.day}|${d.tasks.map((x) => `${x.done}${x.text}`).join('|')}|${d.rewardsToday}|${d.cycle}|${d.onBreak}|${w.pomodoro.state}|${insp}`
    if (sig === this.sig) return
    this.sig = sig
    d.tasks.forEach((task, i) => {
      const box = this.boxes[i]
      const text = this.texts[i]
      if (!box || !text) return
      box.checked = task.done
      if (document.activeElement !== text) text.value = task.text
      toggleClass(text, 'done', task.done)
    })
    setText(this.info, d.onBreak ? t('desk.onBreak') : t('desk.rewards', { n: d.rewardsToday, max: DESK.rewardsPerDay }))
    const idle = w.pomodoro.state === 'idle'
    setDisabled(this.cycle25, !idle)
    setDisabled(this.cycle50, !idle)
    toggleClass(this.cycle25, 'active', d.cycle === '25_5')
    toggleClass(this.cycle50, 'active', d.cycle === '50_10')
    setText(this.inspire, w.inspiration.active ? t('inspire.active') : t('inspire.progress', { n: insp }))
  }
}
