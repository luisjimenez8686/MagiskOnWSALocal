import type { GameWorld } from '../game/GameWorld'
import { SIDE_FORK } from '../game/config'
import { FORK_PICKS, FORK_PREFS } from '../game/SideFork'
import { forkKey } from '../game/world/Island'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { choice, el, section, setText } from './dom'
import { FORK_ICON, forkPay } from './forkPrompt'

/** (L5·28) Los desvíos del camino: qué hay en cada uno y qué hace el equipo si nadie elige. */
export function forkBlock(world: GameWorld): { root: HTMLElement; update(): void } {
  const root = section(t('ui.fork.head'), 'signpost')
  root.dataset['anchor'] = 'fork'
  root.append(el('div', 'tb-small tb-muted', t('ui.fork.hint')))
  const lines = FORK_PICKS.map((pick) => {
    const row = el('div', 'tb-row tb-small')
    const pay = el('span', 'tb-muted')
    row.append(iconImg(FORK_ICON[pick]), el('div', 'tb-grow', t(forkKey(pick))), pay)
    root.append(row)
    return { pick, pay }
  })
  root.append(el('div', 'tb-small tb-muted', t('ui.fork.wait', { n: SIDE_FORK.seconds })), choice(FORK_PREFS.map((value) => ({ value, label: t(`ui.fork.pref.${value}`) })), world.expedition.state.forkPref, (v) => world.setForkPref(v)))
  const update = (): void => {
    for (const { pick, pay } of lines) setText(pay, forkPay(world, pick))
  }
  update()
  return { root, update }
}
