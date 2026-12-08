import { t } from '../i18n'
import type { GameWorld } from '../game/GameWorld'
import { formatRiftTime, RIFT, riftAffixNames, riftRegionName } from '../game/WeeklyRiftSystem'
import { iconImg } from '../render/IconArt'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'

/** Ficha de la Fisura del Vacío semanal en la pestaña Mapa. Solo DOM. */
export class RiftSection {
  readonly el: HTMLElement
  private readonly week = h('div', { class: 'muted small' })
  private readonly boss = h('div', {})
  private readonly affixes = h('div', { class: 'muted small' })
  private readonly times = h('div', { class: 'muted small' })
  private readonly reward = h('div', { class: 'small' })
  private readonly enter: HTMLButtonElement
  private sig = ''

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    this.enter = h('button', {
      class: 'small-btn travel-btn',
      onclick: () => {
        if (this.world.startRift()) this.cb.playClick()
        this.sig = ''
        this.refresh()
      },
    })
    this.el = h(
      'div',
      { class: 'region-card rift-card', hidden: true },
      h('div', { class: 'region-title' }, iconImg('rift'), ' ', t('rift.title')),
      this.week,
      this.boss,
      this.affixes,
      this.times,
      this.reward,
      this.enter,
    )
  }

  refresh(): void {
    const w = this.world
    const block = w.riftBlock()
    const r = w.progress.expansion.rift
    const sig = `${block}|${r.week}|${r.region}|${r.claimedWeek}|${r.weekBest}|${r.bestTime}`
    if (sig === this.sig) return
    this.sig = sig
    setText(this.week, t('rift.week', { week: r.week }))
    setText(this.boss, t('rift.boss', { region: riftRegionName(r) }))
    setText(this.affixes, t('rift.affixes', { affixes: riftAffixNames(r) }))
    setText(this.times, t('rift.times', { week: formatRiftTime(r.weekBest), best: formatRiftTime(r.bestTime) }))
    const claimed = w.riftRewardClaimed
    setText(this.reward, claimed ? t('rift.claimed') : t('rift.reward', { emblems: RIFT.emblems }))
    toggleClass(this.reward, 'muted', claimed)
    setText(this.enter, block === 'busy' ? t('rift.fighting') : block === 'boss' ? t('rift.bossBusy') : t('rift.enter'))
    setDisabled(this.enter, block !== 'ok')
  }
}
