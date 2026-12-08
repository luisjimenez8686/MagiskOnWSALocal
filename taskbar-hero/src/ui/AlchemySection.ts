import { t } from '../i18n'
import type { GameWorld } from '../game/GameWorld'
import { ALCHEMY, ELIXIR_IDS, elixirDesc, elixirName, stockTotal, type ElixirId } from '../game/AlchemySystem'
import { iconImg } from '../render/IconArt'
import { costLabel } from './costLabel'
import { h, setDisabled, setText } from './dom'
import type { UiCallbacks } from './types'

interface Row {
  id: ElixirId
  stock: HTMLElement
  brew: HTMLButtonElement
  drink: HTMLButtonElement
}

/** Alquimia del Bastión: preparar y beber elixires (máx. 1 activo, reserva de 5). Solo DOM. */
export class AlchemySection {
  readonly el: HTMLElement
  private readonly status = h('div', { class: 'small' })
  private readonly lock = h('div', { class: 'muted small' })
  private readonly body: HTMLElement
  private readonly auto: HTMLInputElement
  private readonly rows: Row[] = []
  private sig = ''

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    this.auto = h('input', {
      type: 'checkbox',
      onchange: () => {
        this.world.setAutoDrink(this.auto.checked)
        this.cb.playClick()
      },
    })
    const list = h('div', { class: 'list exp-list' })
    for (const id of ELIXIR_IDS) {
      const stock = h('span', { class: 'exp-badge' })
      const brew = h('button', {
        class: 'buy kingdom',
        onclick: () => {
          if (this.world.brewElixir(id) === 'ok') this.cb.playClick()
          this.sig = ''
          this.refresh()
        },
      })
      const drink = h('button', {
        class: 'small-btn',
        onclick: () => {
          if (this.world.drinkElixir(id)) this.cb.playClick()
          this.sig = ''
          this.refresh()
        },
      }, t('elixir.drink'))
      list.append(
        h(
          'div',
          { class: 'row exp-row' },
          iconImg('elixir'),
          h('div', { class: 'grow' }, h('div', {}, h('b', {}, elixirName(id)), ' ', stock), h('div', { class: 'muted small' }, elixirDesc(id))),
          h('div', { class: 'col' }, brew, drink),
        ),
      )
      this.rows.push({ id, stock, brew, drink })
    }
    this.body = h('div', {}, this.status, list, h('label', { class: 'row tight small' }, this.auto, ` ${t('elixir.autoDrink')}`))
    this.el = h('div', { class: 'bastion-card alchemy-card' }, h('div', { class: 'region-title' }, t('elixir.title')), this.lock, this.body)
  }

  refresh(): void {
    const w = this.world
    const a = w.progress.expansion.alchemy
    const unlocked = w.alchemyUnlocked
    const res = w.resources
    const mins = Math.ceil(a.remaining / 60)
    const sig = `${unlocked}|${a.active}|${mins}|${a.stock.fury},${a.stock.seeker},${a.stock.sage}|${a.autoDrink}|${res.wood},${res.wheat},${w.bastion.state.stone}`
    if (sig === this.sig) return
    this.sig = sig
    this.body.hidden = !unlocked
    setText(this.lock, unlocked ? '' : t('elixir.locked'))
    this.auto.checked = a.autoDrink
    const total = stockTotal(a)
    setText(
      this.status,
      (a.active ? t('elixir.active', { name: elixirName(a.active), min: mins }) : t('elixir.none')) + ' · ' + t('elixir.stock', { n: total, max: ALCHEMY.maxStock }),
    )
    for (const row of this.rows) {
      setText(row.stock, `x${a.stock[row.id]}`)
      const cost = w.elixirCost(row.id)
      setText(row.brew, `${t('elixir.brew')} ${costLabel(cost)}`)
      setDisabled(row.brew, total >= ALCHEMY.maxStock || !w.canAffordKingdom(cost))
      setDisabled(row.drink, a.active !== null || a.stock[row.id] <= 0)
    }
  }
}
