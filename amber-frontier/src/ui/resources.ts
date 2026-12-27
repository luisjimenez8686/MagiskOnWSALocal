import { t } from '../i18n'
import { RESOURCES } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { button, el, section, setDisabled, setText } from './dom'

/** Bloque de recursos de campo: raciones, madera y piedra, con la compra de raciones. */
export function resourcesBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const root = section(t('ui.res.title'), 'card')
  const line = el('div', 'tb-small tb-strong')
  const warn = el('div', 'tb-small tb-warn', t('ui.res.hungry'))
  // (L5·29) Lo que suman aquí las líneas de suministro.
  const supply = el('div', 'tb-small tb-strong')
  const hint = el('div', 'tb-small tb-muted', t('ui.res.hint'))
  const buy = button(t('ui.res.buy', { n: RESOURCES.buyAmount }), () => world.buyRations(), 'funds')
  root.append(line, supply, warn, hint, buy)
  let last = ''
  const update = (): void => {
    const r = world.resources
    const key = `${r.rations}|${r.wood}|${r.stone}|${world.rationCap}`
    if (key !== last) {
      last = key
      setText(line, t('ui.res.line', { r: r.rations, max: world.rationCap, w: r.wood, s: r.stone }))
    }
    const plus = Math.round(world.atlas.supplyBonus(world.expedition.biome) * 100)
    supply.hidden = plus === 0
    if (plus > 0) setText(supply, t('ui.res.supply', { p: plus }))
    warn.hidden = r.rations > 0
    setDisabled(buy, world.funds < RESOURCES.buyCost || r.rations >= world.rationCap)
  }
  update()
  return { root, update }
}
