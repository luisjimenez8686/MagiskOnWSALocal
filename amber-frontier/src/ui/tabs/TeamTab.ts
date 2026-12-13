import { t } from '../../i18n'
import { ENERGY, SPECIALIST } from '../../game/config'
import { formatNumber } from '../../game/format'
import {
  ABILITY_OF, abilityName, gearName, gearUpgradeCost, GEAR_SLOTS, SPECIALIST_COLOR, SPECIALIST_IDS,
  specialistName, specialistRole, xpToNext,
} from '../../game/SpecialistSystem'
import { iconImg } from '../../render/IconArt'
import { bar, button, el, section, setDisabled, setText, toggle } from '../dom'
import { portraitImg, specialistPortraitUrl } from '../portraits'
import { parkBonusBlock } from '../parkBonus'
import { resourcesBlock } from '../resources'
import type { TabRender } from '../types'

/** Equipo: nivel, energía, habilidad, líder y mejoras de equipo de campo de cada especialista. */
export const renderTeamTab: TabRender = (root, { world }) => {
  const team = world.team
  const top = section(t('ui.team.title'), 'team')
  top.append(
    toggle(t('ui.team.auto'), team.state.autoAbilities, (v) => {
      team.state.autoAbilities = v
    }),
    toggle(t('hud.autoUltTip'), world.expedition.state.autoUltimate, (v) => world.setAutoUltimate(v)),
    toggle(t('hud.autoLvlTip'), world.expedition.state.autoAdvance, (v) => world.setAutoAdvance(v)),
  )
  root.append(top)
  const res = resourcesBlock(world)
  root.append(res.root)
  const bonus = parkBonusBlock(world)
  root.append(bonus.root)

  const updaters: (() => void)[] = []
  for (const id of SPECIALIST_IDS) {
    const m = team.member(id)
    const card = el('div', 'tb-card tb-col')
    const head = el('div', 'tb-row')
    head.append(portraitImg(specialistPortraitUrl(id, m)))
    const who = el('div', 'tb-grow')
    const name = el('div', 'tb-strong', specialistName(id))
    name.style.color = SPECIALIST_COLOR[id]
    const role = el('div', 'tb-muted tb-small')
    who.append(name, role)
    head.append(who)
    const leaderBtn = button('', () => world.setLeader(id), 'leader', 'tb-icon-btn')
    leaderBtn.title = t('ui.team.makeLeader')
    head.append(leaderBtn)
    card.append(head)

    const xp = bar('#a3e635')
    const energy = bar(SPECIALIST_COLOR[id])
    const abilityBtn = button(abilityName(ABILITY_OF[id]), () => world.useAbility(id), 'flame')
    const energyRow = el('div', 'tb-row')
    energyRow.append(energy.root, abilityBtn)
    card.append(xp.root, energyRow)

    const gearRows: { btn: HTMLButtonElement; label: HTMLSpanElement; slot: (typeof GEAR_SLOTS)[number] }[] = []
    for (const slot of GEAR_SLOTS) {
      const row = el('div', 'tb-row tb-small')
      const label = el('span', 'tb-grow')
      const btn = button('', () => world.upgradeGear(id, slot), 'funds')
      row.append(label, btn)
      card.append(row)
      gearRows.push({ btn, label, slot })
    }
    root.append(card)

    updaters.push(() => {
      const isLeader = team.leader === id
      leaderBtn.classList.toggle('active', isLeader)
      setText(role, `${specialistRole(id)} · ${t('ui.level', { n: m.level })}${isLeader ? ` · ${t('ui.team.leader')}` : ''}`)
      xp.set(m.level >= SPECIALIST.maxLevel ? 1 : m.xp / xpToNext(m.level))
      energy.set(m.energy / ENERGY.max)
      setDisabled(abilityBtn, !team.isReady(id))
      for (const g of gearRows) {
        const tier = m.gear[g.slot]
        setText(g.label, gearName(id, g.slot, tier))
        if (tier >= SPECIALIST.maxGearTier) {
          setText(g.btn, t('ui.max'))
          setDisabled(g.btn, true)
        } else {
          const cost = gearUpgradeCost(tier)
          const txt = formatNumber(cost)
          if (g.btn.lastChild?.textContent !== txt) g.btn.replaceChildren(iconImg('funds'), document.createTextNode(txt))
          setDisabled(g.btn, world.funds < cost)
        }
      }
    })
  }
  return () => {
    res.update()
    bonus.update()
    for (const u of updaters) u()
  }
}
