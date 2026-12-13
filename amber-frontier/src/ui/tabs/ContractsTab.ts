import { t, type TranslationKey } from '../../i18n'
import { PRESTIGE } from '../../game/config'
import { formatNumber } from '../../game/format'
import { FOSSILS_PER_EGG } from '../../game/GameWorld'
import { bar, button, el, section, setDisabled, setText } from '../dom'
import type { TabRender } from '../types'

function clock(ms: number): string {
  const m = Math.ceil(ms / 60000)
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
}

/** (9) Contratos de Campo y (11) Nueva Reserva. */
export const renderContractsTab: TabRender = (root, { world }) => {
  const cs = world.contracts
  const sec = section(t('ui.contracts.title'), 'trophy')
  const rotate = el('div', 'tb-small tb-muted')
  const wallet = el('div', 'tb-small tb-strong')
  sec.append(rotate, wallet)
  const rows: (() => void)[] = []
  cs.state.list.forEach((c, i) => {
    const card = el('div', 'tb-card')
    const body = el('div', 'tb-grow tb-col')
    const title = el('div', 'tb-strong', t(`contract.${c.kind}` as TranslationKey, { n: c.target }))
    const reward = el('div', 'tb-small tb-muted', t('ui.contracts.reward', { n: formatNumber(c.funds), f: c.fossils, m: c.medals }))
    const b = bar('#93c5fd')
    body.append(title, reward, b.root)
    const btn = button(t('ui.contracts.claim'), () => world.claimContract(i), 'trophy')
    card.append(body, btn)
    sec.append(card)
    rows.push(() => {
      b.set(c.progress / c.target)
      if (c.claimed) {
        setText(btn, t('ui.contracts.done'))
        setDisabled(btn, true)
      } else setDisabled(btn, !cs.canClaim(i))
    })
  })
  const exchange = button(t('ui.contracts.exchange', { n: FOSSILS_PER_EGG }), () => world.exchangeFossils(), 'egg')
  sec.append(exchange)
  root.append(sec)

  const pre = section(t('ui.prestige.title'), 'park')
  const preText = el('div', 'tb-small tb-muted')
  const have = el('div', 'tb-small')
  let armed = false
  const go = button(t('ui.prestige.go'), () => {
    if (!world.canPrestige) return
    if (!armed) {
      armed = true
      setText(go, t('ui.prestige.confirm'))
      return
    }
    armed = false
    world.newReserve()
  }, 'park')
  pre.append(preText, have, go)
  root.append(pre)

  return () => {
    setText(rotate, t('ui.contracts.rotate', { t: clock(cs.msToRotate(Date.now())) }))
    setText(wallet, t('ui.contracts.wallet', { f: cs.state.fossils, m: cs.state.medals }))
    for (const r of rows) r()
    setDisabled(exchange, cs.state.fossils < FOSSILS_PER_EGG)
    setText(preText, t('ui.prestige.text', { n: world.patentsOnPrestige() }))
    const p = world.prestige
    setText(have, t('ui.prestige.have', { c: p.count, p: p.patents, f: Math.round(p.patents * PRESTIGE.fundsPerPatent * 100), k: Math.round(p.patents * PRESTIGE.calmPerPatent * 100) }))
    setDisabled(go, !world.canPrestige)
    if (!world.canPrestige) setText(go, t('ui.prestige.locked'))
    else if (!armed) setText(go, t('ui.prestige.go'))
  }
}
