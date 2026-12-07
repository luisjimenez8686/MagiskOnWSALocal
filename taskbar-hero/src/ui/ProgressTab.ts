import { MusicSection } from './MusicSection'
import { POMODORO } from '../game/config'
import { formatClock } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { ENEMY_DEFS } from '../game/entities/Enemy'
import { ACHIEVEMENTS } from '../game/progression/AchievementSystem'
import { BESTIARY_IDS, bestiaryBonus, nextMilestone } from '../game/progression/BestiarySystem'
import { h, setDisabled, setText, toggleClass } from './dom'
import { QuestBoardSection } from './QuestBoardSection'
import { StorySection } from './StorySection'
import { StreakSection } from './StreakSection'
import type { Tab, UiCallbacks } from './types'

const STATUS: Record<string, string> = {
  idle: 'Listo para concentrarte.',
  focus: 'Enfocado: +25% Oro y XP.',
  boss_fight: '¡Descanso! Derrota al Jefe Pomodoro.',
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
  private readonly beasts = new Map<string, HTMLElement>()
  private readonly badges = new Map<string, HTMLElement>()
  private readonly achCount = h('span', { class: 'muted small' })
  private readonly quests: QuestBoardSection
  private readonly streak: StreakSection
  private readonly story: StorySection
  private readonly music: MusicSection

  constructor(world: GameWorld, cb: UiCallbacks) {
    this.quests = new QuestBoardSection(world, cb)
    this.streak = new StreakSection(world, cb)
    this.story = new StorySection(world, cb)
    this.music = new MusicSection(world, cb, true)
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
    const bestiary = h('div', { class: 'list' })
    for (const id of BESTIARY_IDS) {
      const info = h('span', { class: 'muted small' })
      this.beasts.set(id, info)
      bestiary.append(h('div', { class: 'row tight' }, h('span', { class: 'grow' }, ENEMY_DEFS[id].name), info))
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
        h('div', { class: 'muted small' }, 'Al terminar el foco aparece un Jefe Pomodoro con 10x oro y un cofre.'),
      ),
      this.music.el,
      this.streak.el,
      this.quests.el,
      h(
        'div',
        { class: 'row' },
        h('div', { class: 'grow muted small' }, 'Tarjeta compartible con tus estadísticas de hoy.'),
        h('button', { class: 'small-btn', onclick: () => cb.openStatsCard() }, 'Tarjeta RPG'),
      ),
      this.story.el,
      h('div', { class: 'section' }, 'Bestiario'),
      h('div', { class: 'muted small' }, 'Hitos de bajas: +2% / +5% / +10% / +15% de daño contra ese tipo.'),
      bestiary,
      h('div', { class: 'section' }, 'Logros ', this.achCount),
      badges,
    )
  }

  refresh(world: GameWorld): void {
    this.music.refresh()
    const pomo = world.pomodoro
    const remaining = world.pomodoroRemaining()
    setText(this.clock, pomo.state === 'focus' ? formatClock(remaining) : pomo.state === 'boss_fight' ? '¡JEFE!' : formatClock(POMODORO.defaultSeconds))
    setText(this.status, STATUS[pomo.state] ?? '')
    const ratio = pomo.state === 'focus' ? 1 - remaining / pomo.duration : pomo.state === 'boss_fight' ? 1 : 0
    this.fill.style.width = `${Math.round(ratio * 100)}%`
    setDisabled(this.start, pomo.state !== 'idle')
    setDisabled(this.test, pomo.state !== 'idle')
    setDisabled(this.cancel, pomo.state !== 'focus')
    this.quests.refresh()
    this.streak.refresh()
    this.story.refresh()

    for (const [id, el] of this.beasts) {
      const kills = world.bestiary.kills(id as keyof typeof ENEMY_DEFS)
      const bonus = bestiaryBonus(kills)
      const next = nextMilestone(kills)
      setText(el, `${kills} bajas${bonus > 0 ? ` · +${Math.round(bonus * 100)}%` : ''}${next ? ` · sig. ${next}` : ' · máx.'}`)
    }
    let unlocked = 0
    for (const [id, el] of this.badges) {
      const on = world.achievements.isUnlocked(id)
      if (on) unlocked++
      toggleClass(el, 'on', on)
    }
    setText(this.achCount, `${unlocked}/${ACHIEVEMENTS.length}`)
  }
}
