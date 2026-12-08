import { AlchemySection } from './AlchemySection'
import { t } from '../i18n'
import { BASTION_TABLE, BUILDING_IDS, BUILDINGS, MAX_BUILDING_LEVEL, type BuildingId } from '../game/bastion/BastionSystem'
import { STREAK } from '../game/config'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'

interface Card {
  id: BuildingId
  el: HTMLElement
  level: HTMLElement
  bonus: HTMLElement
  cost: HTMLElement
  btn: HTMLButtonElement
}

/**
 * Gestión del Bastión, mostrada dentro del panel (pestaña Mapa → nodo 🏰 Mi Bastión, o el botón
 * 🏰 del HUD). Piedra de Reino, bonos activos, 4 edificios, racha y Escudos. Solo DOM.
 */
export class BastionView {
  private readonly alchemy: AlchemySection
  readonly el: HTMLElement
  private readonly stone = h('span', { class: 'bastion-stone' })
  private readonly summary = h('div', { class: 'muted small' })
  private readonly visit: HTMLButtonElement
  private readonly cards: Card[] = []
  private readonly streakLine = h('div', { class: 'small' })
  private readonly shields = h('span', { class: 'small' })
  private readonly buyShield: HTMLButtonElement
  private readonly refuge: HTMLInputElement

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
    onBack: () => void,
  ) {
    this.visit = h(
      'button',
      {
        class: 'small-btn travel-btn',
        onclick: () => {
          world.toggleBastionVisit()
          cb.playClick()
          this.refresh()
        },
      },
      t('bastion.visit'),
    )
    const back = h('button', { class: 'small-btn', onclick: () => onBack() }, t('bastion.backMap'))
    const grid = h('div', { class: 'bastion-grid' })
    for (const id of BUILDING_IDS) {
      const card = this.makeCard(id)
      this.cards.push(card)
      grid.append(card.el)
    }
    this.buyShield = h(
      'button',
      {
        class: 'small-btn',
        onclick: () => {
          if (world.buyStreakShield()) cb.playClick()
          this.refresh()
        },
      },
      t('bastion.buyShield', { cost: STREAK.shieldCost }),
    )
    this.refuge = h('input', {
      type: 'checkbox',
      onchange: () => cb.onSettingsChange({ workdayMode: this.refuge.checked }),
    })
    const refugeCard = h(
      'div',
      { class: 'region-card bastion-refuge' },
      h('div', { class: 'region-title' }, t('bastion.streakTitle')),
      this.streakLine,
      h('div', { class: 'row tight' }, this.shields, this.buyShield),
      h('label', { class: 'row tight small' }, this.refuge, ` ${t('bastion.refuge')}`),
      h('div', { class: 'muted small' }, t('bastion.refugeHint')),
    )
    this.alchemy = new AlchemySection(world, cb)
    this.el = h(
      'div',
      { class: 'bastion-view', hidden: true },
      h('div', { class: 'row tight bastion-head' }, back, h('span', { class: 'region-title grow' }, t('bastion.mine')), this.stone),
      this.summary,
      h('div', { class: 'row end' }, this.visit),
      grid,
      refugeCard,
      this.alchemy.el,
    )
  }

  private makeCard(id: BuildingId): Card {
    const def = BUILDINGS[id]
    const level = h('span', { class: 'bastion-level' })
    const bonus = h('div', { class: 'muted small' })
    const cost = h('div', { class: 'small' })
    const btn = h(
      'button',
      {
        class: 'small-btn',
        onclick: () => {
          // El martillo suena vía el evento 'bastionBuilt' (SoundSystem.playBuild).
          if (!this.world.upgradeBuilding(id)) this.cb.playClick()
          this.refresh()
        },
      },
      t('bastion.rebuild'),
    )
    const el = h(
      'div',
      { class: 'bastion-card' },
      h('div', { class: 'row tight' }, h('span', { class: 'grow bastion-name' }, `${def.icon} ${def.name}`), level),
      bonus,
      cost,
      btn,
    )
    return { id, el, level, bonus, cost, btn }
  }

  refresh(world: GameWorld = this.world): void {
    this.alchemy.refresh()
    const b = world.bastion
    const m = b.modifiers
    setText(this.stone, `🪨 ${formatNumber(b.state.stone)}`)
    const bonuses: string[] = []
    if (m.goldMult > 1) bonuses.push(t('bastion.bonusGold', { n: Math.round((m.goldMult - 1) * 100) }))
    if (m.offlineEfficiencyMult > 1) bonuses.push(`+${Math.round((m.offlineEfficiencyMult - 1) * 100)}% offline`)
    if (m.forgeCostMult < 1) bonuses.push(t('bastion.bonusForge', { n: Math.round((1 - m.forgeCostMult) * 100) }))
    if (m.energyChargeMult > 1) bonuses.push(t('bastion.bonusEnergy', { n: Math.round((m.energyChargeMult - 1) * 100) }))
    const rested = b.restedActive ? ` · ☕ ${world.restedMinutesLeft}/${Math.round(m.restedCapSeconds / 60)} min` : ''
    setText(this.summary, `${bonuses.length > 0 ? bonuses.join(' · ') : t('bastion.ruined')}${rested}`)
    setText(this.visit, t(world.scene.inBastion ? 'bastion.back' : 'bastion.visit'))

    for (const c of this.cards) {
      const lv = b.level(c.id)
      const def = BUILDINGS[c.id]
      setText(c.level, t('common.levelOf', { lv, max: MAX_BUILDING_LEVEL }))
      const max = lv >= MAX_BUILDING_LEVEL
      setText(c.bonus, max ? def.bonusText(lv) : `${def.bonusText(lv)} → ${def.bonusText(lv + 1)}`)
      const check = world.checkBuilding(c.id)
      toggleClass(c.el, 'master', max)
      if (max) {
        setText(c.cost, t('bastion.master'))
        setText(c.btn, t('bastion.done'))
        setDisabled(c.btn, true)
        continue
      }
      const cost = check.cost
      let costText = cost ? t('bastion.cost', { gold: formatNumber(cost.gold), stone: cost.stone }) : ''
      if (!check.ok && check.reason === 'requirement') costText = t('bastion.req', { req: check.requirement ?? '' })
      if (c.id === 'courtyard' && lv < MAX_BUILDING_LEVEL) {
        const days = BASTION_TABLE.courtyardStreak[lv + 1] ?? 0
        costText += t('bastion.orStreak', { days })
      }
      setText(c.cost, costText)
      setText(c.btn, t(lv === 0 ? 'bastion.rebuild' : 'bastion.upgrade'))
      setDisabled(c.btn, !check.ok)
    }

    const st = world.streak.state
    const today = world.streak.completedToday
      ? t('streak.todayDone')
      : t('streak.todayProgress', { min: Math.floor(st.todayActiveSeconds / 60), goal: STREAK.activeSecondsGoal / 60, kills: st.todayKills, killsGoal: STREAK.killsGoal })
    setText(this.streakLine, t('bastion.streakLine', { days: st.currentStreak, best: st.longestStreak, today }))
    setText(this.shields, `🛡️ ${st.shields} / ${m.maxShields}`)
    setDisabled(this.buyShield, st.shields >= m.maxShields || world.progress.gold < STREAK.shieldCost)
    if (this.refuge.checked !== world.settings.workdayMode) this.refuge.checked = world.settings.workdayMode
  }
}
