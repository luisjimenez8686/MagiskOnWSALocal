import { BUDGET } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { formatNumber } from '../game/format'
import { budgetCount, budgetPerk, budgetProgress, budgetReached } from '../game/progression/Budget'
import { t } from '../i18n'
import { bar, el, section, setText } from './dom'

/** (L4·78) Hitos de Presupuesto: avance hacia el siguiente y lo que ya suman los alcanzados. */
export function budgetBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const root = section(t('ui.budget.title'), 'budget')
  const line = el('div', 'tb-small tb-strong')
  const b = bar('#fde047')
  const next = el('div', 'tb-small')
  const sum = el('div', 'tb-small tb-good')
  root.append(el('div', 'tb-small tb-muted', t('ui.budget.hint')), line, b.root, next, sum)
  const update = (): void => {
    const total = world.totalFunds
    const n = budgetReached(total)
    const mark = BUDGET.marks[n]
    setText(line, t('ui.budget.line', { n, max: BUDGET.marks.length, f: formatNumber(Math.floor(total)) }))
    b.set(budgetProgress(total))
    setText(next, mark === undefined ? t('ui.budget.all') : t('ui.budget.next', { n: formatNumber(mark), perk: t(`budget.${budgetPerk(n)}`) }))
    sum.hidden = n === 0
    setText(sum, t('ui.budget.sum', {
      a: Math.round(budgetCount(n, 'speed') * BUDGET.speed * 100),
      b: Math.round(budgetCount(n, 'storage') * BUDGET.storage * 100),
      c: budgetCount(n, 'queue') * BUDGET.queue,
    }))
  }
  update()
  return { root, update }
}
