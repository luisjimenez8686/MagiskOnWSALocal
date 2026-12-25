import type { GameWorld } from '../game/GameWorld'
import { formatNumber } from '../game/format'
import { goalText, newGoalView, readGoal, type Goal, type GoalKind } from '../game/progression/NextSteps'
import { t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { bar, button, el, section, setText, tip } from './dom'
import type { TabId } from './tabIds'
import type { UiActions } from './types'

const ICON: Readonly<Record<GoalKind, IconId>> = {
  level: 'expedition', biome: 'map', park: 'park', gear: 'team', rescue: 'target', egg: 'egg', bond: 'heart', fence: 'fence',
  contract: 'trophy', daily: 'timer', bones: 'lab',
}
/** Pestaña y sección donde se avanza cada meta (las de la expedición avanzan solas). */
const WHERE: Readonly<Partial<Record<GoalKind, readonly [TabId, string?]>>> = {
  park: ['park'], gear: ['team'], egg: ['lab', 'dna'], bond: ['park', 'care'], fence: ['park', 'enclosures'], contract: ['contracts', 'contracts'], daily: ['contracts', 'daily'],
  bones: ['lab', 'bones'],
}

const view = newGoalView()

/** (Extra·5) Próximos pasos: tres metas cercanas con su avance, un salto a su sitio y la opción de cambiarlas. */
export function nextBlock(world: GameWorld, actions: UiActions): { root: HTMLElement; update(): void } {
  const root = section(t('ui.next.title'), 'goal')
  const note = el('div', 'tb-small tb-muted')
  const rows = world.next.state.list.map((g, i) => row(world, actions, g, i))
  root.append(...rows.map((r) => r.root), note)
  return {
    root,
    update: () => {
      root.hidden = rows.length === 0
      for (const r of rows) r.update()
      setText(note, t('ui.next.reward', { n: formatNumber(world.goalReward()), d: world.next.state.done }))
    },
  }
}

function row(world: GameWorld, actions: UiActions, g: Goal, i: number): { root: HTMLElement; update(): void } {
  const root = el('div', 'tb-goal')
  const body = el('div', 'tb-grow tb-col')
  const line = el('div', 'tb-row tb-small')
  const count = el('span', 'tb-muted tb-goal-n')
  line.append(el('span', 'tb-grow', goalText(g)), count)
  const b = bar('#f5b83c')
  body.append(line, b.root)
  root.append(iconImg(ICON[g.kind]), body)
  const to = WHERE[g.kind]
  if (to) root.append(button(t('ui.next.go'), () => actions.showTab(to[0], g.kind === 'bond' || g.kind === 'fence' ? `enc-${g.arg}` : to[1])))
  const other = button('', () => world.swapGoal(i), 'rotate')
  tip(other, t('ui.next.other'))
  other.setAttribute('aria-label', t('ui.next.other'))
  root.append(other)
  return {
    root,
    update: () => {
      const v = readGoal(world, g, view)
      b.set(v.ratio)
      setText(count, v.claim ? t('ui.next.claim') : g.kind === 'bond' ? `${Math.floor(v.ratio * 100)} %` : `${formatNumber(Math.floor(v.now))}/${formatNumber(v.need)}`)
      root.classList.toggle('tb-goal-ready', v.claim || (v.ratio >= 1 && g.kind !== 'bond'))
    },
  }
}
