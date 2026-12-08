import { t } from '../i18n'
import type { GameWorld } from '../game/GameWorld'
import { ACTS } from '../game/story/StoryCampaign'
import { h, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'

/**
 * "Crónica del Reino" en la pestaña Progreso: lista de actos de la trama (leídos, nuevos o
 * bloqueados con su pista) y botón para leer/releer cada uno en el diálogo. Solo DOM.
 */
export class StorySection {
  readonly el: HTMLElement
  private readonly count = h('span', { class: 'muted small' })
  private readonly rows = new Map<string, { row: HTMLElement; mark: HTMLElement; info: HTMLElement; btn: HTMLButtonElement }>()
  private sig = ''

  constructor(
    private readonly world: GameWorld,
    cb: UiCallbacks,
  ) {
    const list = h('div', { class: 'story-list' })
    for (const act of ACTS) {
      const mark = h('span', { class: 'story-mark' })
      const info = h('span', { class: 'story-info muted small' })
      const btn = h('button', { class: 'small-btn', onclick: () => cb.openStory(act.id) }, t('story.read'))
      const row = h('div', { class: 'story-row' }, mark, h('div', { class: 'grow' }, h('div', { class: 'story-title' }, act.title), info), btn)
      this.rows.set(act.id, { row, mark, info, btn })
      list.append(row)
    }
    this.el = h('div', { class: 'story-section' }, h('div', { class: 'section' }, `${t('story.title')} `, this.count), list)
  }

  refresh(): void {
    const acts = this.world.storyActs()
    const sig = acts.map((a) => `${a.unlocked ? 1 : 0}${a.read ? 1 : 0}`).join('')
    if (sig === this.sig) return
    this.sig = sig
    let read = 0
    let unlocked = 0
    for (const { act, unlocked: open, read: done } of acts) {
      const r = this.rows.get(act.id)
      if (!r) continue
      if (open) unlocked++
      if (done) read++
      setText(r.mark, !open ? '🔒' : done ? '✓' : '✦')
      setText(r.info, !open ? act.hint : t(done ? 'story.wasRead' : 'story.new'))
      setText(r.btn, t(done ? 'story.reread' : 'story.read'))
      r.btn.hidden = !open
      toggleClass(r.row, 'locked', !open)
      toggleClass(r.row, 'fresh', open && !done)
    }
    setText(this.count, t('story.count', { read, unlocked, total: ACTS.length }))
  }
}
