import { t } from '../i18n'
import type { GameWorld } from '../game/GameWorld'
import { addDays, flameTier, STREAK_MILESTONES, weekdayOf } from '../game/progression/StreakSystem'
import { dayKey } from '../game/progression/ProductivityStats'
import { h, setDisabled, setText } from './dom'
import type { UiCallbacks } from './types'

const WEEKDAY = ['D', 'L', 'M', 'X', 'J', 'V', 'S'] as const
const FLAME_COLOR = { orange: '#fb923c', blue: '#7dd3fc', purple: '#d8b4fe', gold: '#fde047' } as const

/**
 * Racha en la pestaña Progreso: últimos 7 días estilo calendario medieval, racha actual/récord,
 * barra hacia el siguiente Cofre de Racha y botón de reclamar. Solo DOM.
 */
export class StreakSection {
  readonly el: HTMLElement
  private readonly days: { box: HTMLElement; label: HTMLElement; mark: HTMLElement }[] = []
  private readonly counter = h('div', { class: 'streak-counter' })
  private readonly bonus = h('div', { class: 'muted small' })
  private readonly fill = h('div', { class: 'fill' })
  private readonly nextText = h('div', { class: 'muted small' })
  private readonly claim: HTMLButtonElement
  private sig = ''

  constructor(
    private readonly world: GameWorld,
    cb: UiCallbacks,
  ) {
    const strip = h('div', { class: 'streak-strip' })
    for (let i = 0; i < 7; i++) {
      const label = h('div', { class: 'day-label' })
      const mark = h('div', { class: 'day-mark' })
      const box = h('div', { class: 'streak-day' }, label, mark)
      this.days.push({ box, label, mark })
      strip.append(box)
    }
    this.claim = h('button', {
      class: 'small-btn claim',
      onclick: () => {
        if (world.claimStreakChest() !== null) cb.playClick()
        this.sig = ''
        this.refresh()
      },
    }, t('streak.chest'))
    this.el = h(
      'div',
      {},
      h('div', { class: 'section' }, t('streak.title')),
      h('div', { class: 'row tight' }, this.counter, h('div', { class: 'grow' }), this.claim),
      strip,
      h('div', { class: 'progress thin' }, this.fill),
      this.nextText,
      this.bonus,
    )
  }

  refresh(): void {
    const w = this.world
    const st = w.streak
    const s = st.state
    const pending = st.pendingMilestones
    const sig = `${s.currentStreak}|${s.longestStreak}|${s.todayDate}|${st.completedToday}|${s.log.length}|${pending.join(',')}|${s.shields}|${s.titleUnlocked}`
    if (sig === this.sig) return
    this.sig = sig
    const today = s.todayDate || dayKey(Date.now())
    const byDate = new Map(s.log.map((e) => [e.date, e.kind]))
    for (let i = 0; i < 7; i++) {
      const date = addDays(today, i - 6)
      const d = this.days[i]
      if (!d) continue
      setText(d.label, WEEKDAY[weekdayOf(date)] ?? '?')
      const kind = date === today && st.completedToday ? 'done' : byDate.get(date)
      setText(d.mark, kind === 'done' ? '🔥' : kind === 'shield' ? '🛡️' : kind === 'refuge' ? '🏰' : date === today ? '…' : '·')
      d.box.className = `streak-day${date === today ? ' today' : ''}${kind ? ` ${kind}` : ''}`
      d.box.title = `${date}${kind === 'done' ? t('streak.dayDone') : kind === 'shield' ? t('streak.dayShield') : kind === 'refuge' ? t('streak.dayRefuge') : ''}`
    }
    const color = FLAME_COLOR[flameTier(s.currentStreak)]
    this.counter.replaceChildren(
      h('b', { style: `color:${color}` }, t('streak.days', { n: s.currentStreak })),
      h('span', { class: 'muted small' }, t('streak.record', { best: s.longestStreak, shields: s.shields })),
      s.titleUnlocked ? h('span', { class: 'streak-title' }, ` · ${t('streak.titleName')}`) : '',
    )
    const next = st.nextMilestone
    const prev = [...STREAK_MILESTONES].reverse().find((d) => d <= s.currentStreak) ?? 0
    const ratio = next ? (s.currentStreak - prev) / Math.max(1, next - prev) : 1
    this.fill.style.width = `${Math.round(Math.min(1, ratio) * 100)}%`
    setText(this.nextText, next ? t('streak.next', { day: next, left: next - s.currentStreak }) : t('streak.allChests'))
    this.claim.hidden = pending.length === 0
    setDisabled(this.claim, pending.length === 0)
    if (pending[0] !== undefined) setText(this.claim, t('streak.chestDay', { day: pending[0] }))
    setText(
      this.bonus,
      t('streak.bonus', { pct: Math.round(w.streakBonus * 100), today: st.completedToday ? '✔' : `${Math.round(st.todayProgress * 100)}%` }),
    )
  }
}
