import { GRANTS } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { GRANT_IDS, GRANT_PRIZE, grantGoals, grantReady, type GrantId, type GrantReward } from '../game/endgame/Grants'
import { formatNumber } from '../game/format'
import { SHOP_PALETTES_END } from '../game/progression/Wardrobe'
import { t, type TranslationKey } from '../i18n'
import type { IconId } from '../render/IconArt'
import { iconImg } from '../render/IconArt'
import { PALETTES } from '../render/people/specialists'
import { bar, button, el, section, setDisabled, setText, tip } from './dom'

const ICON: Readonly<Record<GrantId, IconId>> = {
  marine: 'zone_lagoon', feathered: 'grant_feather', permian: 'biome_permian', sky: 'zone_aviary', rift: 'biome_rift',
  genebank: 'egg', observatory: 'camera', births: 'heart', route: 'map', variation: 'morph',
}

/** Lo que paga la etapa, sin las monedas que no da. */
function paintPay(root: HTMLElement, r: GrantReward): void {
  const items = [['funds', r.funds, 'good.funds'], ['fossil', r.fossils, 'good.fossils'], ['medal', r.medals, 'good.medals'], ['amber', r.amber, 'good.amber']] as const
  root.replaceChildren(...items.filter(([, n]) => n > 0).map(([icon, n, name]) => {
    const s = el('span', '')
    tip(s, t(name, { n: formatNumber(n) }))
    s.append(iconImg(icon), document.createTextNode(formatNumber(n)))
    return s
  }))
}

/** (L4·73) Subvenciones Científicas: 10 proyectos de 3 etapas; primero los que se pueden cobrar y los más avanzados. */
export function grantsBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const root = section(t('ui.grants.title'), 'grant')
  root.dataset['anchor'] = 'grants'
  root.append(el('div', 'tb-small tb-muted', t('ui.grants.hint')))
  const s = world.works.grants
  const ratio = (id: GrantId): number => {
    const goal = grantGoals(id)[s.claimed[id]]
    return goal === undefined ? -1 : Math.min(1, s.best[id] / goal)
  }
  const order = GRANT_IDS.slice().sort((a, b) => ratio(b) - ratio(a))
  const rows = order.map((id) => {
    const card = el('div', 'tb-card tb-grant')
    const body = el('div', 'tb-grow tb-col')
    const top = el('div', 'tb-row')
    const pips = el('span', 'tb-pips')
    const pipEls = Array.from({ length: GRANTS.stages }, () => {
      const p = el('span', 'tb-pip tb-pip-ok')
      pips.append(p)
      return p
    })
    top.append(el('span', 'tb-strong tb-grow', t(`grant.${id}.name`)), pips)
    const goalRow = el('div', 'tb-row tb-small')
    const count = el('span', 'tb-strong')
    goalRow.append(el('span', 'tb-grow tb-muted', t(`grant.${id}.goal`)), count)
    const b = bar('#f0abfc')
    const pay = el('div', 'tb-row tb-wrap tb-small tb-price')
    const prize = el('div', 'tb-row tb-small tb-prize')
    const p = GRANT_PRIZE[id]
    if ('frame' in p) prize.append(iconImg('camera'), el('span', '', t('ui.grants.prizeFrame', { name: t(`photo.frame.${p.frame}`) })))
    else {
      const sw = el('span', 'tb-swatch tb-swatch-static')
      const c = PALETTES[SHOP_PALETTES_END + p.palette]
      sw.style.background = c?.[0] ?? '#444'
      sw.style.borderColor = c?.[2] ?? '#888'
      prize.append(sw, el('span', '', t(`wardrobe.grant${p.palette}` as TranslationKey)))
    }
    body.append(top, goalRow, b.root, pay, prize)
    const claim = button(t('ui.contracts.claim'), () => world.claimGrant(id), 'trophy')
    card.append(iconImg(ICON[id], 'tb-icon-lg'), body, claim)
    root.append(card)
    let paid = ''
    return (): void => {
      const n = s.claimed[id]
      const goals = grantGoals(id)
      const goal = goals[n]
      pipEls.forEach((e, i) => e.classList.toggle('on', i < n))
      const done = goal === undefined
      setText(count, `${formatNumber(done ? s.best[id] : Math.min(s.best[id], goal))} / ${formatNumber(goal ?? goals[goals.length - 1] ?? 0)}`)
      b.set(done ? 1 : s.best[id] / goal)
      const r = world.grantReward(id)
      const k = r ? `${n}|${r.funds}` : 'done'
      if (k !== paid) {
        paid = k
        if (r) paintPay(pay, r)
        else pay.replaceChildren(el('span', 'tb-muted', t('ui.grants.done')))
      }
      const ready = grantReady(s, id)
      claim.hidden = !ready
      setDisabled(claim, !ready)
      card.classList.toggle('ready', ready)
      card.classList.toggle('done', done)
    }
  })
  const update = (): void => {
    for (const r of rows) r()
  }
  update()
  return { root, update }
}
