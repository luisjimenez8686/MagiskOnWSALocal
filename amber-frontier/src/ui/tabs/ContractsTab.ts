import { t, type TranslationKey } from '../../i18n'
import { DESK, PRESTIGE, PRODUCTIVITY } from '../../game/config'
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
  // (L2·38) Misiones del Escritorio: 3 tareas reales del jugador (marcar = +15 % al huevo y fondos).
  const desk = section(t('ui.desk.title'), 'trophy')
  desk.append(el('div', 'tb-small tb-muted', t('ui.desk.hint')))
  const deskRows: (() => void)[] = []
  world.routine.state.desk.forEach((d, i) => {
    const row = el('div', 'tb-row tb-small')
    const box = button('', () => world.toggleDesk(i), undefined, 'tb-check')
    const input = el('input', 'tb-input tb-grow')
    input.placeholder = t('ui.desk.placeholder')
    input.maxLength = DESK.maxLength
    input.value = d.text
    input.dataset['interactive'] = ''
    input.addEventListener('change', () => world.setDeskText(i, input.value))
    row.append(box, input)
    desk.append(row)
    deskRows.push(() => {
      box.classList.toggle('active', d.done)
      input.classList.toggle('tb-done', d.done)
      setDisabled(box, d.text === '')
    })
  })
  root.append(desk)
  // (F6·48) Tres tareas del día (iguales para todos; cambian a medianoche).
  const daily = section(t('ui.daily.title'), 'timer')
  const dailyNote = el('div', 'tb-small tb-muted')
  daily.append(dailyNote)
  const dailyRows: (() => void)[] = []
  const r = world.routine
  r.state.tasks.forEach((task, i) => {
    const row = el('div', 'tb-daily')
    const body = el('div', 'tb-grow tb-col')
    const label = el('div', 'tb-small tb-strong', t(`daily.${task.kind}`, { n: task.target }))
    const prog = el('div', 'tb-small tb-muted')
    const b = bar('#86efac')
    body.append(label, prog, b.root)
    const btn = button(t('ui.contracts.claim'), () => world.claimDaily(i), 'trophy')
    row.append(body, btn)
    daily.append(row)
    dailyRows.push(() => {
      b.set(task.progress / task.target)
      setText(prog, `${formatNumber(task.progress)} / ${formatNumber(task.target)}`)
      row.classList.toggle('done', task.claimed)
      if (task.claimed) setText(btn, t('ui.contracts.done'))
      setDisabled(btn, task.claimed || task.progress < task.target)
    })
  })
  if (r.state.tasks.length === 0) daily.append(el('div', 'tb-small tb-muted', t('ui.daily.none')))
  root.append(daily)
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
    for (const d of deskRows) d()
    setText(dailyNote, t('ui.daily.note', { n: formatNumber(world.dailyReward()), xp: PRODUCTIVITY.dailyXp, done: r.state.tasksDone }))
    for (const d of dailyRows) d()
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
