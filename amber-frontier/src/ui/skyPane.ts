import { SKY } from '../game/config'
import { clock } from '../game/endgame/Endgame'
import { formatNumber } from '../game/format'
import { SKY_GOOD_COLOR, type GameWorld } from '../game/GameWorld'
import { BIOMES } from '../game/world/biomes'
import { levelText, skyLevel } from '../game/world/Levels'
import { SKY_GOODS, SKY_TOOLS, skyCost, type SkyToolId } from '../game/world/Sky'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { paintSkyPlan, SKY_PLAN_H, SKY_PLAN_W } from '../render/sky/SkyMap'
import { GOOD_ICON } from './costChips'
import { button, el, section, setDisabled, setLabel, setText, toggle, tip } from './dom'
import { observatoryBlock } from './observatoryBlock'
import { relayBlock } from './relayBlock'
import type { TabRender } from './types'

interface Block {
  readonly root: HTMLElement
  update(): void
}

/** Niveles · Cielo: cómo va el de esta isla, el observatorio, el refugio, lo recogido y el equipo con el que se sube. */
export const renderSkyPane: TabRender = (root, { world }) => {
  const isle = isleBlock(world)
  const dome = observatoryBlock(world)
  const relay = relayBlock(world, 'sky')
  const tools = toolBlock(world)
  tools.root.append(relay.root)
  root.append(isle.root, dome.root, tools.root)
  return () => {
    isle.update()
    dome.update()
    relay.update()
    tools.update()
  }
}

/** El cielo de la isla en curso: sus alturas, qué hace el equipo y cuándo subirá. */
function isleBlock(world: GameWorld): Block {
  const root = section(t('ui.sky.title'), 'heli')
  root.dataset['anchor'] = 'sky'
  const where = el('div', 'tb-small tb-strong')
  const plan = el('canvas', 'tb-isle')
  plan.width = SKY_PLAN_W
  plan.height = SKY_PLAN_H
  const state = el('div', 'tb-small')
  const go = button(t('ui.sky.send'), () => {
    const v = world.skyVisit
    if (!v.on) world.orderSky()
    else if (v.leaving) v.travel(v.tier)
    else v.leave()
  }, 'heli')
  const auto = toggle(t('ui.sky.auto'), world.sky.auto, (v) => world.setSkyAuto(v))
  const box = auto.querySelector('input')
  const row = el('div', 'tb-row tb-wrap')
  row.append(go, auto)
  const stats = el('div', 'tb-small tb-muted')
  const airStats = el('div', 'tb-small tb-muted')
  root.append(where, plan, state, row, el('div', 'tb-small tb-muted', t('ui.sky.how')), stats, airStats)

  let key = ''
  return {
    root,
    update: () => {
      const v = world.skyVisit
      const s = world.sky
      const ex = world.expedition
      const f = world.skyField
      const at = v.on && v.phase !== 'ride' ? v.tier : -1
      const k = f ? `${f.biome}|${f.isle.seed}|${f.isle.cycle}|${f.version}|${at}` : `${ex.biome}|-`
      if (k !== key) {
        key = k
        plan.hidden = f === null
        if (f) paintSkyPlan(plan, f, at)
      }
      const name = BIOMES[ex.biome].name
      if (f) {
        let p = 0
        for (let q = 0; q < SKY.levels; q++) p += f.progress(q)
        setText(where, t('ui.sky.where', { isle: name, n: levelText(skyLevel(f.isle.high - 1)), max: levelText(skyLevel(SKY.levels - 1)), p: Math.floor((p / SKY.levels) * 100) }))
      } else setText(where, t('ui.sky.new', { isle: name }))
      const going = !v.on && ex.trip.on && ex.trip.kind === 'sky'
      setText(state, v.on ? t('ui.sky.above', { n: levelText(v.level) }) : going ? t('ui.sky.going') : !s.auto ? t('ui.sky.never') : s.wait > 0 ? t('ui.sky.next', { t: clock(Math.ceil(s.wait)) }) : t('ui.sky.soon'))
      setLabel(go, t(!v.on ? 'ui.sky.send' : v.leaving ? 'ui.sky.stay' : 'ui.sky.leave'))
      setDisabled(go, v.on ? v.phase === 'ride' || v.phase === 'out' : !world.canSky)
      if (box && box.checked !== s.auto) box.checked = s.auto
      stats.hidden = s.peaks === 0
      setText(stats, t('ui.sky.stats', { peaks: formatNumber(s.peaks), bridges: formatNumber(s.bridges), nests: formatNumber(s.nests) }))
      airStats.hidden = s.hidden + s.resin + s.zips === 0
      setText(airStats, t('ui.sky.airStats', { h: formatNumber(s.hidden), r: formatNumber(s.resin), z: formatNumber(s.zips) }))
    },
  }
}

/** Lo recogido y las cuatro mejoras: lo que dan y lo que cuesta el nivel siguiente. */
function toolBlock(world: GameWorld): Block {
  const root = section(t('ui.sky.tools'), 'wing')
  const bag = el('div', 'tb-row tb-wrap sky-bag')
  bag.append(el('span', 'tb-small tb-muted', t('ui.sky.stock')))
  const held = SKY_GOODS.map((g) => {
    const c = el('span', 'tb-small sky-good')
    c.style.setProperty('--tier', SKY_GOOD_COLOR[g])
    tip(c, t(`skyGood.${g}`))
    const n = el('span')
    c.append(iconImg(GOOD_ICON[g]), n)
    bag.append(c)
    return n
  })
  root.append(bag)
  const rows = SKY_TOOLS.map((id: SkyToolId) => {
    const card = el('div', 'tb-card')
    const body = el('div', 'tb-grow')
    const pips = el('span', 'mine-pips')
    for (let k = 0; k < SKY.tools.max; k++) pips.append(el('i'))
    const head = el('div', 'tb-row')
    head.append(el('span', 'tb-strong', t(`ui.sky.${id}`)), pips)
    const fx = el('div', 'tb-small tb-muted')
    const cost = el('div', 'tb-row tb-wrap mine-cost')
    const chips = SKY_GOODS.map((g) => {
      const c = el('span', 'tb-small sky-good')
      c.style.setProperty('--tier', SKY_GOOD_COLOR[g])
      tip(c, t(`skyGood.${g}`))
      const n = el('span')
      c.append(iconImg(GOOD_ICON[g]), n)
      cost.append(c)
      return { c, n }
    })
    const btn = button('', () => world.upgradeSkyTool(id), 'funds')
    const price = document.createTextNode('')
    btn.append(price)
    tip(btn, t('ui.sky.upgrade'))
    body.append(head, fx, cost)
    card.append(iconImg(id, 'tb-icon-lg'), body, btn)
    root.append(card)
    return { id, pips, fx, cost, chips, btn, price }
  })
  return {
    root,
    update: () => {
      const s = world.sky
      SKY_GOODS.forEach((g, i) => {
        const n = held[i]
        if (n) setText(n, formatNumber(s.goods[g]))
      })
      for (const r of rows) {
        const lv = s.tools[r.id]
        const c = skyCost(s, r.id)
        for (let k = 0; k < r.pips.children.length; k++) r.pips.children[k]?.classList.toggle('on', k < lv)
        setText(r.fx, t(`ui.sky.${r.id}Fx`, { n: Math.round(SKY.tools[r.id] * Math.min(SKY.tools.max, lv + 1) * 100) }))
        r.cost.hidden = c === null
        let short = false
        if (c) SKY_GOODS.forEach((g, i) => {
          const need = c.goods[i] ?? 0
          const chip = r.chips[i]
          if (!chip) return
          chip.c.hidden = need === 0
          chip.c.classList.toggle('tb-warn', s.goods[g] < need)
          if (s.goods[g] < need) short = true
          setText(chip.n, `${formatNumber(s.goods[g])}/${formatNumber(need)}`)
        })
        const label = c ? formatNumber(c.funds) : t('ui.sky.max')
        if (r.price.data !== label) r.price.data = label
        setDisabled(r.btn, c === null || short || world.funds < c.funds)
      }
    },
  }
}
