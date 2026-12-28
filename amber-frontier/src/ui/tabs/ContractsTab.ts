import { focusChart, FOCUS_TAG_COLOR } from '../focusChart'
import { FOCUS_TAGS } from '../../game/wellbeing/FocusLog'
import { formatClock } from '../../game/format'
import { t } from '../../i18n'
import { DESK, ENDGAME, PRESTIGE, PRODUCTIVITY } from '../../game/config'
import { PATENT_BRANCHES, SHOP_ITEMS, shopPrice, type PatentBranch, type ShopItem } from '../../game/endgame/Endgame'
import { RESEARCH_COUNT, researchReward } from '../../game/endgame/Research'
import { PALETTES } from '../../render/people/specialists'
import { iconImg } from '../../render/IconArt'
import { formatNumber } from '../../game/format'
import { FOSSILS_PER_EGG } from '../../game/GameWorld'
import { bar, button, el, section, setDisabled, setLabel, setText, tip } from '../dom'
import { budgetBlock } from '../budgetBlock'
import { dayReportBlock } from '../dayReportBlock'
import { grantsBlock } from '../grantsBlock'
import { doctorPortraitUrl, portraitImg } from '../portraits'
import { renderTradePane } from '../tradeBlocks'
import { subviews } from '../views'
import type { TabRender } from '../types'

function clock(ms: number): string {
  const m = Math.ceil(ms / 60000)
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
}

/** Lo que suma una rama del Árbol de Patentes con `r` rangos. */
function branchFx(b: PatentBranch, r: number): string {
  const p = (v: number): number => Math.round(r * v * 100)
  switch (b) {
    case 'eco': return t('tree.eco.fx', { a: p(ENDGAME.ecoFunds), b: p(ENDGAME.ecoBreed) })
    case 'geno': return t('tree.geno.fx', { a: p(ENDGAME.genoDna), b: p(ENDGAME.genoMorph) })
    case 'exp': return t('tree.exp.fx', { a: p(ENDGAME.expDamage), b: p(ENDGAME.expXp) })
    case 'visit': return t('tree.visit.fx', { a: (r * ENDGAME.visitReputation).toFixed(1), b: p(ENDGAME.visitTips), c: p(ENDGAME.visitBreed), d: p(ENDGAME.visitSafari) })
  }
}

/** Contratos: Hoy (enfoque, tareas y contratos), Muelle (trueque y reciclaje), Ciencia y Reserva. */
export const renderContractsTab: TabRender = (outer, ctx) =>
  subviews(outer, ctx, 'desk', (v) => t(`ui.desk.view.${v}`), { today: renderTodayPane, trade: renderTradePane, science: renderSciencePane, reserve: renderReservePane })

/** Hoy: (L4·85) el día en tres cifras, enfoque, misiones del escritorio, tareas del día y (9) contratos de campo. */
const renderTodayPane: TabRender = (root, { world, actions }) => {
  const day = dayReportBlock(world)
  root.append(day.root)
  // (L3·35) Enfoque: etiqueta, inicio rápido y minutos de los últimos 7 días.
  const focus = section(t('ui.focus.title'), 'timer')
  const tagRow = el('div', 'tb-choice')
  const tagBtns = FOCUS_TAGS.map((tag) => {
    const b = button('', () => actions.setSettings({ focusTag: tag }))
    const dot = el('span', 'tb-dot')
    dot.style.background = FOCUS_TAG_COLOR[tag]
    b.append(dot, document.createTextNode(t(`focus.${tag}`)))
    tagRow.append(b)
    return () => {
      b.classList.toggle('active', world.settings.focusTag === tag)
      // La etiqueta no cambia a mitad de un foco: los minutos ya contados serían de otra.
      setDisabled(b, world.pomodoro.state === 'focus' && world.settings.focusTag !== tag)
    }
  })
  const pomoBtn = button(t('ui.focus.start'), () => (world.pomodoro.state === 'idle' ? world.startPomodoro(Date.now()) : world.cancelPomodoro()), 'timer')
  const chart = focusChart(world)
  // (L5·79) El diario entero, a una hoja de cálculo.
  const csv = button(t('ui.focus.csv'), () => actions.exportFocus(), 'export')
  tip(csv, t('ui.focus.csvTip'))
  const focusBtns = el('div', 'tb-row tb-wrap')
  focusBtns.append(pomoBtn, csv)
  focus.append(tagRow, focusBtns, chart.root)
  root.append(focus)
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
  daily.dataset['anchor'] = 'daily'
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
  sec.dataset['anchor'] = 'contracts'
  const rotate = el('div', 'tb-small tb-muted')
  const wallet = el('div', 'tb-small tb-strong')
  sec.append(rotate, wallet)
  const rows: (() => void)[] = []
  cs.state.list.forEach((c, i) => {
    const card = el('div', 'tb-card')
    const body = el('div', 'tb-grow tb-col')
    const title = el('div', 'tb-strong', t(`contract.${c.kind}`, { n: c.target }))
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

  return () => {
    for (const f of tagBtns) f()
    const po = world.pomodoro
    setLabel(pomoBtn, po.state === 'idle' ? t('ui.focus.start') : `${t(po.state === 'focus' ? 'ui.focus.cancel' : 'ui.hud.break')} ${formatClock(po.remaining(Date.now()))}`)
    chart.update()
    day.update()
    for (const d of deskRows) d()
    setText(dailyNote, t('ui.daily.note', { n: formatNumber(world.dailyReward()), xp: PRODUCTIVITY.dailyXp, done: r.state.tasksDone }))
    for (const d of dailyRows) d()
    setText(rotate, t('ui.contracts.rotate', { t: clock(cs.msToRotate(world.workClock(Date.now()))) }))
    setText(wallet, t('ui.contracts.wallet', { f: cs.state.fossils, m: cs.state.medals }))
    for (const r of rows) r()
    setDisabled(exchange, cs.state.fossils < FOSSILS_PER_EGG)
  }
}

/** Ciencia: Subvenciones Científicas y los encargos de la Dra. Mar Arce. */
const renderSciencePane: TabRender = (root, { world }) => {
  const grants = grantsBlock(world)
  root.append(grants.root)
  // (L3·26) Encargos de Investigación de la Dra. Mar Arce (15 hitos tras la Crónica).
  const res = section(t('ui.research.title'), 'scroll')
  res.dataset['anchor'] = 'research'
  const resLock = el('div', 'tb-small tb-muted', t('ui.research.locked'))
  const resCard = el('div', 'tb-card tb-research')
  const resBody = el('div', 'tb-grow tb-col')
  const resStep = el('div', 'tb-small tb-muted')
  const resTitle = el('div', 'tb-strong')
  const resText = el('div', 'tb-small tb-quote')
  const resProg = el('div', 'tb-small')
  const resBar = bar('#f0abfc')
  const resReward = el('div', 'tb-small tb-muted')
  resBody.append(resStep, resTitle, resText, resProg, resBar.root, resReward)
  const resBtn = button(t('ui.research.claim'), () => world.claimResearch(), 'scroll')
  const resFace = portraitImg(doctorPortraitUrl())
  resCard.append(resFace, resBody, resBtn)
  const resDone = el('div', 'tb-small tb-strong', t('ui.research.done'))
  res.append(resLock, resCard, resDone)
  if (world.panelShown('research')) root.append(res)
  let lastRes = ''

  return () => {
    grants.update()
    const unlocked = world.endgame.research.unlocked
    const v = world.researchNow()
    resLock.hidden = unlocked
    resDone.hidden = !unlocked || !world.researchDone
    resCard.hidden = !v
    if (v) {
      const step = world.endgame.research.step
      const key = `${step}|${v.value}|${v.ready ? 1 : 0}`
      if (key !== lastRes) {
        lastRes = key
        setText(resStep, t('ui.research.step', { n: step + 1, max: RESEARCH_COUNT }))
        setText(resTitle, t(`research.${v.id}.title`))
        setText(resText, t(`research.${v.id}.text`))
        const rw = researchReward(step)
        setText(resReward, t('ui.research.reward', { f: formatNumber(rw.funds), m: rw.medals, a: rw.amber }))
        setText(resProg, `${formatNumber(v.value)} / ${formatNumber(v.target)}`)
        resBar.set(v.value / v.target)
        resCard.classList.toggle('done', v.ready)
        resFace.src = doctorPortraitUrl(v.ready)
        setDisabled(resBtn, !v.ready)
      }
    }
  }
}

/** Reserva: hitos de presupuesto, Tienda de Medallas, (11) Nueva Reserva y Árbol de Patentes. */
const renderReservePane: TabRender = (root, { world }) => {
  const cs = world.contracts
  const budget = budgetBlock(world)
  root.append(budget.root)
  // (L3·31) Tienda de Medallas de Campo: paletas exclusivas, decoraciones del Parque y consumibles.
  const shop = section(t('ui.shop.title'), 'medal')
  const shopWallet = el('div', 'tb-small tb-strong')
  shop.append(el('div', 'tb-small tb-muted', t('ui.shop.hint')), shopWallet)
  const shopRows: (() => void)[] = []
  const grid = el('div', 'tb-shop')
  for (const item of SHOP_ITEMS) {
    const card = el('div', 'tb-shop-item')
    const head = el('div', 'tb-row')
    const pal = item.startsWith('palette') ? Number(item.slice(7)) : -1
    if (pal >= 0) {
      const sw = el('span', 'tb-swatch tb-swatch-static')
      sw.style.background = PALETTES[8 + pal]?.[0] ?? '#444'
      sw.style.borderColor = PALETTES[8 + pal]?.[2] ?? '#888'
      head.append(sw)
    } else head.append(iconImg(item === 'bait' ? 'expedition' : item === 'catalyst' ? 'egg' : 'park'))
    head.append(el('div', 'tb-small tb-strong tb-grow', t(`shop.${item}.name`)))
    const desc = el('div', 'tb-small tb-muted', t(`shop.${item}.text`))
    const buy = button('', () => world.buyShop(item as ShopItem), 'medal')
    card.append(head, desc, buy)
    grid.append(card)
    shopRows.push(() => {
      const own = world.shopOwned(item)
      const price = shopPrice(item)
      card.classList.toggle('owned', own)
      setLabel(buy, own ? t('ui.shop.owned') : item === 'catalyst' && world.endgame.shop.catalysts > 0 ? t('ui.shop.priceHave', { n: price, h: world.endgame.shop.catalysts }) : t('ui.shop.price', { n: price }))
      setDisabled(buy, own || cs.state.medals < price)
    })
  }
  shop.append(grid)
  root.append(shop)

  const pre = section(t('ui.prestige.title'), 'park')
  pre.dataset['anchor'] = 'patents'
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
  const patents = world.panelShown('patents')
  if (patents) root.append(pre)

  // (L3·28 y L4·79) Árbol de Patentes Genéticas: 4 ramas × 5 rangos (el rango k cuesta k patentes).
  const tree = section(t('ui.tree.title'), 'patent')
  const treeFree = el('div', 'tb-small tb-strong')
  tree.append(el('div', 'tb-small tb-muted', t('ui.tree.hint')), treeFree)
  const treeRows: (() => void)[] = []
  for (const b of PATENT_BRANCHES) {
    const card = el('div', 'tb-card tb-branch')
    const body = el('div', 'tb-grow tb-col')
    const name = el('div', 'tb-strong', t(`tree.${b}.name`))
    const pips = el('div', 'tb-pips')
    const pipEls: HTMLSpanElement[] = []
    for (let k = 0; k < ENDGAME.treeRanks; k++) {
      const pip = el('span', 'tb-pip')
      pipEls.push(pip)
      pips.append(pip)
    }
    const fx = el('div', 'tb-small tb-muted')
    body.append(name, pips, fx)
    const inv = button('', () => world.investPatent(b), 'patent')
    card.append(body, inv)
    tree.append(card)
    treeRows.push(() => {
      const r = world.endgame.tree[b]
      pipEls.forEach((p, i) => p.classList.toggle('on', i < r))
      setText(fx, branchFx(b, r))
      const cost = world.patentCost(b)
      setLabel(inv, cost === 0 ? t('ui.tree.max') : t('ui.tree.invest', { n: cost }))
      setDisabled(inv, cost === 0 || world.patentsFree < cost)
    })
  }
  let respecArmed = false
  const respec = button('', () => {
    if (!respecArmed) {
      respecArmed = true
      setLabel(respec, t('ui.prestige.confirm'))
      return
    }
    respecArmed = false
    world.respecTree()
  }, 'rotate')
  tree.append(respec)
  if (patents) root.append(tree)

  return () => {
    budget.update()
    setText(shopWallet, t('ui.shop.wallet', { m: cs.state.medals }))
    for (const s of shopRows) s()
    setText(treeFree, t('ui.tree.free', { n: world.patentsFree, p: world.prestige.patents }))
    for (const tr of treeRows) tr()
    if (!respecArmed) setLabel(respec, world.endgame.tree.freeRespec ? t('ui.tree.respecFree') : t('ui.tree.respec', { n: ENDGAME.respecMedals }))
    setText(preText, t('ui.prestige.text', { n: world.patentsOnPrestige() }))
    const p = world.prestige
    setText(have, t('ui.prestige.have', { c: p.count, p: p.patents, f: Math.round(p.patents * PRESTIGE.fundsPerPatent * 100), k: Math.round(p.patents * PRESTIGE.calmPerPatent * 100) }))
    setDisabled(go, !world.canPrestige)
    if (!world.canPrestige) setText(go, t('ui.prestige.locked'))
    else if (!armed) setText(go, t('ui.prestige.go'))
  }
}
