import { DeskSection } from './DeskSection'
import { CodexSection } from './CodexSection'
import { MusicSection } from './MusicSection'
import { POMODORO } from '../game/config'
import { formatClock } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { ENEMY_DEFS } from '../game/entities/Enemy'
import { ACHIEVEMENTS } from '../game/progression/AchievementSystem'
import { BESTIARY_IDS, huntRank, nextRankKills, rankThresholds, type HuntRank } from '../game/progression/BestiarySystem'
import type { EnemyTypeId } from '../game/entities/EnemyRegistry'
import { t, type TranslationKey } from '../i18n'
import { h, setDisabled, setText, toggleClass } from './dom'
import { QuestBoardSection } from './QuestBoardSection'
import { StorySection } from './StorySection'
import { StreakSection } from './StreakSection'
import type { Tab, UiCallbacks } from './types'

const STATUS: Record<string, TranslationKey> = {
  idle: 'pomo.idle',
  focus: 'pomo.focus',
  boss_fight: 'pomo.boss',
}

/** Progreso: Pomodoro, Contratos del Día, Tarjeta RPG, Crónica del Reino, Bestiario y Logros. */
export class ProgressTab implements Tab {
  readonly id = 'progress'
  readonly labelKey = 'ui.tab.progress' as const
  readonly el: HTMLElement
  private readonly status = h('div', { class: 'muted' })
  private readonly clock = h('div', { class: 'clock' })
  private readonly fill = h('div', { class: 'fill' })
  private readonly start: HTMLButtonElement
  private readonly test: HTMLButtonElement
  private readonly cancel: HTMLButtonElement
  private readonly beasts = new Map<EnemyTypeId, { row: HTMLElement; rank: HTMLElement; info: HTMLElement; fill: HTMLElement; last: number }>()
  private readonly mastered = h('span', { class: 'muted small' })
  private readonly badges = new Map<string, HTMLElement>()
  private readonly achCount = h('span', { class: 'muted small' })
  private readonly quests: QuestBoardSection
  private readonly streak: StreakSection
  private readonly story: StorySection
  private readonly music: MusicSection
  private readonly desk: DeskSection
  private readonly codex: CodexSection

  constructor(world: GameWorld, cb: UiCallbacks) {
    this.quests = new QuestBoardSection(world, cb)
    this.streak = new StreakSection(world, cb)
    this.story = new StorySection(world, cb)
    this.music = new MusicSection(world, cb, true)
    this.desk = new DeskSection(world, cb)
    this.codex = new CodexSection(world, cb)
    this.start = h('button', {
      onclick: () => {
        world.setPomoCycle('off')
        world.startPomodoro(POMODORO.defaultSeconds)
        cb.playClick()
        this.refresh(world)
      },
    }, t('pomo.start', { min: POMODORO.defaultSeconds / 60 }))
    this.test = h('button', {
      class: 'small-btn',
      title: t('pomo.testTip'),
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
        world.setPomoCycle('off')
        cb.playClick()
        this.refresh(world)
      },
    }, t('common.cancel'))
    const bestiary = h('div', { class: 'list' })
    for (const id of BESTIARY_IDS) {
      const info = h('span', { class: 'muted small' })
      const rank = h('span', { class: 'hunt-rank' })
      const fill = h('div', { class: 'fill' })
      const row = h(
        'div',
        { class: 'hunt-row' },
        h('div', { class: 'row tight' }, rank, h('span', { class: 'grow' }, ENEMY_DEFS[id].name), info),
        h('div', { class: 'progress hunt-bar' }, fill),
      )
      this.beasts.set(id, { row, rank, info, fill, last: -1 })
      bestiary.append(row)
    }
    const badges = h('div', { class: 'badges' })
    for (const a of ACHIEVEMENTS) {
      const el = h('div', { class: 'badge', title: `${a.name}\n${a.description}` }, a.name)
      this.badges.set(a.id, el)
      badges.append(el)
    }
    this.el = h(
      'div',
      { class: 'tab' },
      h(
        'div',
        { class: 'center' },
        this.clock,
        h('div', { class: 'progress' }, this.fill),
        this.status,
        h('div', { class: 'row gap' }, this.start, this.test, this.cancel),
        h('div', { class: 'muted small' }, t('pomo.hint')),
      ),
      this.desk.el,
      this.music.el,
      this.streak.el,
      this.quests.el,
      h(
        'div',
        { class: 'row' },
        h('div', { class: 'grow muted small' }, t('card.hint')),
        h('button', { class: 'small-btn', onclick: () => cb.openStatsCard() }, t('card.title')),
      ),
      h(
        'div',
        { class: 'row' },
        h('div', { class: 'grow muted small' }, t('scroll.hint')),
        h('button', { class: 'small-btn', 'data-interactive': '', onclick: () => cb.openDayScroll() }, t('scroll.title')),
      ),
      this.story.el,
      this.codex.el,
      h('div', { class: 'section' }, `${t('bestiary.title')} · ${t('hunt.title')} `, this.mastered),
      h('div', { class: 'muted small' }, t('hunt.help')),
      bestiary,
      h('div', { class: 'section' }, `${t('ach.title')} `, this.achCount),
      badges,
    )
  }

  refresh(world: GameWorld): void {
    this.music.refresh()
    this.desk.refresh()
    const pomo = world.pomodoro
    const remaining = world.pomodoroRemaining()
    setText(this.clock, pomo.state === 'focus' ? formatClock(remaining) : pomo.state === 'boss_fight' ? t('pomo.bossClock') : formatClock(POMODORO.defaultSeconds))
    const statusKey = STATUS[pomo.state]
    setText(this.status, statusKey ? t(statusKey) : '')
    const ratio = pomo.state === 'focus' ? 1 - remaining / pomo.duration : pomo.state === 'boss_fight' ? 1 : 0
    this.fill.style.width = `${Math.round(ratio * 100)}%`
    setDisabled(this.start, pomo.state !== 'idle')
    setDisabled(this.test, pomo.state !== 'idle')
    setDisabled(this.cancel, pomo.state !== 'focus')
    this.quests.refresh()
    this.streak.refresh()
    this.story.refresh()
    this.codex.refresh()

    let mastered = 0
    for (const [id, b] of this.beasts) {
      const kills = world.bestiary.kills(id)
      const rank = huntRank(id, kills)
      if (rank >= 3) mastered++
      if (kills === b.last) continue
      b.last = kills
      const next = nextRankKills(id, kills)
      const prev = rank === 0 ? 0 : (rankThresholds(id)[rank - 1] ?? 0)
      setText(b.rank, t(`hunt.rank${rank}`))
      b.rank.dataset.rank = String(rank)
      setText(b.info, `${t('hunt.kills', { kills })} · ${next ? t('hunt.next', { rank: t(`hunt.rank${(rank + 1) as HuntRank}`), kills: next }) : t('hunt.max')}`)
      b.fill.style.width = `${next ? Math.round(((kills - prev) / Math.max(1, next - prev)) * 100) : 100}%`
      const perks = [1, 2, 3].filter((r) => r <= rank).map((r) => t(`hunt.perk${r as HuntRank}`)).join(' · ')
      b.row.title = rank >= 3 ? `${perks}\n\n${t('hunt.noteTitle')}:\n«${t(`hunt.note.${id}`)}»` : perks
    }
    setText(this.mastered, t('hunt.mastered', { n: mastered, total: BESTIARY_IDS.length }))
    let unlocked = 0
    for (const [id, el] of this.badges) {
      const on = world.achievements.isUnlocked(id)
      if (on) unlocked++
      toggleClass(el, 'on', on)
    }
    setText(this.achCount, `${unlocked}/${ACHIEVEMENTS.length}`)
  }
}
