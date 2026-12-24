import { DESTINATION } from '../game/config'
import type { DestinationKind } from '../game/ExpeditionSystem'
import { formatNumber } from '../game/format'
import { DEST_NAME, type GameWorld } from '../game/GameWorld'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { el, section, toggle } from './dom'

/** Lo que solo se encuentra en ese destino. */
function extra(kind: DestinationKind, k: number): string {
  switch (kind) {
    case 'pit':
      return t('dest.extra.pit', { n: DESTINATION.pitFossils * k })
    case 'tower':
      return t('dest.extra.tower', { n: DESTINATION.towerMedals * k, r: DESTINATION.towerRadar })
    case 'geode':
      return t('dest.extra.geode', { n: DESTINATION.geodeAmber * k })
    case 'dock':
      return t('dest.extra.dock', { n: DESTINATION.dockDna * 2 * k })
    // Los escenarios de las incursiones no se eligen ni tienen botín.
    case 'arena':
    case 'shaft':
      return ''
    default:
      return t(`dest.extra.${kind}`)
  }
}

/** (Extra·5) Destino de la expedición: en la encrucijada, los dos posibles con su botín; después, el que toca. */
export function destBlock(world: GameWorld): { root: HTMLElement; update(): void } {
  const root = section(t('ui.dest.title'), 'signpost')
  const hint = el('div', 'tb-small tb-muted')
  const cards = el('div', 'tb-dests')
  const foot = el('div', 'tb-small')
  root.append(hint, cards, foot)
  const x = world.expedition
  let key = ''

  const card = (kind: DestinationKind, chosen: boolean, open: boolean): HTMLElement => {
    const c = el(open ? 'button' : 'div', `tb-dest${chosen ? ' active' : ''}`)
    if (c instanceof HTMLButtonElement) {
      c.type = 'button'
      c.setAttribute('data-interactive', '')
      c.setAttribute('aria-pressed', String(chosen))
      c.addEventListener('click', (ev) => {
        ev.stopPropagation()
        if (!chosen) world.swapDestination()
      })
    }
    const head = el('div', 'tb-row tb-strong')
    head.append(iconImg(`dest_${kind}`), el('span', '', t(DEST_NAME[kind])))
    const loot = x.destLoot(kind)
    const k = world.sundayMult
    const parts: string[] = []
    if (loot.funds > 0) parts.push(t('ui.dest.funds', { n: formatNumber(loot.funds * k) }))
    if (loot.wood > 0) parts.push(t('ui.dest.wood', { n: loot.wood * k }))
    if (loot.stone > 0) parts.push(t('ui.dest.stone', { n: loot.stone * k }))
    if (loot.rations > 0) parts.push(t('ui.dest.rations', { n: loot.rations * k }))
    c.append(head, el('div', 'tb-small', parts.map((s) => s.replace(' ', '\u00a0')).join(' · ')), el('div', 'tb-small tb-dest-extra', extra(kind, k)))
    return c
  }

  const paint = (): void => {
    const { destination, destAlt, destPref } = x.state
    const open = destAlt !== null
    hint.textContent = t(open ? 'ui.dest.fork' : 'ui.dest.road')
    cards.replaceChildren(card(destination, true, open), ...(destAlt ? [card(destAlt, false, true)] : []))
    foot.replaceChildren(toggle(t('ui.dest.prefer', { name: t(DEST_NAME[destination]) }), destPref === destination, (v) => world.setDestPref(v ? destination : null)))
    if (destPref !== null && destPref !== destination) foot.append(el('div', 'tb-muted', t('ui.dest.preferred', { name: t(DEST_NAME[destPref]) })))
  }

  return {
    root,
    update: () => {
      const s = x.state
      const now = `${s.destination}|${s.destAlt}|${s.destPref}|${x.level}|${world.sundayMult}`
      if (now === key) return
      key = now
      paint()
    },
  }
}
