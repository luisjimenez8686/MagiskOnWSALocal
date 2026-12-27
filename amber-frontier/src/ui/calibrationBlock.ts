import { CALIBRATION, SPECIALIST } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { formatNumber } from '../game/format'
import { calSeal, cheapestUpgrade, meanCalibration, MODULE_CHOICES, moduleFx, moduleRank, moduleSum, type ModuleChoice, type NextPiece } from '../game/progression/Calibration'
import { pieceName, specialistName, type GearSlot, type SpecialistId } from '../game/SpecialistSystem'
import { t } from '../i18n'
import { button, el, section, setDisabled, setText, toggle, tip } from './dom'

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'] as const

const percent = (v: number): number => Math.round(v * 1000) / 10

/** Mejoras de la última compra; sobrevive a la reconstrucción de la pestaña que provoca comprar. */
let bought = 0

/** (Extra·4) Taller de calibración: qué toca mejorar, un botón para comprarlo todo y la compra automática. */
export function calibrationBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const root = section(t('ui.cal.title'), 'wrench')
  root.dataset['anchor'] = 'cal'
  const next = el('div', 'tb-small tb-strong')
  const all = button(t('ui.cal.all'), () => {
    bought = world.upgradeAllNow()
    setText(done, doneText())
  }, 'funds')
  const doneText = (): string => (bought > 0 ? t('ui.cal.done', { n: bought }) : '')
  const done = el('span', 'tb-small tb-good', doneText())
  const row = el('div', 'tb-row tb-wrap')
  row.append(all, done)
  const auto = toggle(t('ui.cal.auto'), world.team.state.autoGear, (v) => world.setAutoGear(v))
  const mean = el('div', 'tb-small')
  root.append(next, row, auto, mean, el('div', 'tb-small tb-muted', t('ui.cal.text', { n: CALIBRATION.perRank })))
  const [a = 0, b = 0, c = 0] = CALIBRATION.seals
  root.append(el('div', 'tb-small tb-muted', t('ui.cal.seals', { a, b, c })))
  const piece: NextPiece = { id: 'tracker', slot: 'gear', funds: 0, stone: 0 }
  const update = (): void => {
    const team = world.team.state
    const c = cheapestUpgrade(team, world.resources.stone, piece)
    setText(next, c === null ? t('ui.cal.none') : t('ui.cal.next', { piece: pieceName(c.id, team.members[c.id], c.slot, true), who: specialistName(c.id), n: formatNumber(c.funds) }))
    setDisabled(all, c === null || world.funds < c.funds)
    setText(mean, t('ui.cal.mean', { n: Math.round(meanCalibration(team) * 10) / 10 }))
  }
  return { root, update }
}

/** (L5·30) Los tres detalles que puede estrenar una pieza, como tres gemas junto a su nombre. */
export function sealMarks(): { root: HTMLElement; update: (tier: number, cal: number) => void } {
  const root = el('span', 'cal-gems')
  const gems = CALIBRATION.seals.map((_, i) => {
    const g = el('i', `cal-gem s${i + 1}`)
    root.append(g)
    return g
  })
  return {
    root,
    update: (tier, cal) => {
      root.hidden = tier < SPECIALIST.maxGearTier
      if (root.hidden) return
      const now = calSeal(cal)
      gems.forEach((g, i) => g.classList.toggle('on', i < now))
      const next = CALIBRATION.seals[now]
      const name = (n: number): string => t(n <= 1 ? 'seal.1' : n === 2 ? 'seal.2' : 'seal.3')
      tip(root, [now > 0 ? `${name(now)}.` : '', next === undefined ? '' : t('ui.cal.sealNext', { name: name(now + 1), n: next })].filter((s) => s !== '').join(' '))
    },
  }
}

export interface ModuleRow {
  root: HTMLElement
  update: (hidden: boolean) => void
}

/** Las dos opciones del módulo de una pieza; aparece con el primer rango. */
export function moduleRow(world: GameWorld, id: SpecialistId, slot: GearSlot): ModuleRow {
  const root = el('div', 'tb-choice tb-module')
  root.hidden = true
  const btns: { c: ModuleChoice; b: HTMLButtonElement }[] = []
  for (const c of MODULE_CHOICES) {
    const b = button(t(`mod.${moduleFx(slot, c)}`), () => world.setModule(id, slot, c))
    btns.push({ c, b })
    root.append(b)
  }
  return {
    root,
    update: (hidden) => {
      const m = world.team.member(id)
      const rank = moduleRank(m.cal[slot])
      root.hidden = hidden || rank === 0
      if (root.hidden) return
      for (const { c, b } of btns) {
        const fx = moduleFx(slot, c)
        setText(b, `${t(`mod.${fx}`)} ${ROMAN[rank] ?? rank}`)
        b.classList.toggle('active', m.mod[slot] === c)
        const text = `${t(`mod.${fx}.fx`, { n: percent(rank * CALIBRATION.module[fx]) })} ${t('ui.cal.total', { n: percent(moduleSum(world.team.state, fx)) })}`
        tip(b, text)
      }
    },
  }
}
