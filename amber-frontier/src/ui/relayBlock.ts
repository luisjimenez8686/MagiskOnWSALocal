import { RELAY } from '../game/config'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { levelText, mineLevel, skyLevel } from '../game/world/Levels'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { goodsChips, mineralChips } from './costChips'
import { button, el, setDisabled, setLabel, setText } from './dom'

/** (L5·19) Puesto de relevo de la mina (−5) o del cielo (+3): qué hace, lo que cuesta y montarlo. */
export function relayBlock(world: GameWorld, where: 'mine' | 'sky'): { readonly root: HTMLElement; update(): void } {
  const mine = where === 'mine'
  const level = levelText(mine ? mineLevel(RELAY.gallery) : skyLevel(RELAY.tier))
  const root = el('div', 'tb-card')
  const body = el('div', 'tb-grow')
  const [fiber, orchid, stone] = RELAY.sky.cost
  const cost = mine ? mineralChips(world, RELAY.mine.cost) : goodsChips(world, { fiber, orchid, stone })
  const funds = mine ? RELAY.mine.funds : RELAY.sky.funds
  const note = el('div', 'tb-small tb-muted')
  const go = button(t('ui.relay.build'), () => (mine ? world.buildMineRelay() : world.buildSkyRelay()), 'funds')
  body.append(el('div', 'tb-strong', t(mine ? 'ui.relay.mine' : 'ui.relay.sky', { n: level })), note, cost.root)
  root.append(iconImg('relay', 'tb-icon-lg'), body, go)
  return {
    root,
    update: () => {
      const on = mine ? world.mine.relay : world.sky.relay
      const open = mine ? world.relayMineOpen : world.relaySkyOpen
      setText(note, on || open ? t('ui.relay.text', { p: Math.round(RELAY.refill * 100) }) : t('ui.relay.shut', { n: level }))
      cost.root.hidden = on || !open
      const rich = cost.update()
      setLabel(go, on ? t('ui.relay.on') : `${t('ui.relay.build')} ${formatNumber(funds)}`)
      setDisabled(go, on || !open || !rich || world.funds < funds)
    },
  }
}
