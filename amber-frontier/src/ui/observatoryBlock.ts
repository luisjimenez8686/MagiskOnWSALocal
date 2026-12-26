import { isSea } from '../game/world/biomes'
import { OBSERVATORY } from '../game/config'
import { clock } from '../game/endgame/Endgame'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { levelText, skyLevel } from '../game/world/Levels'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { goodsChips } from './costChips'
import { button, el, section, setDisabled, setLabel, setText } from './dom'
import { WEATHER_ICON } from './weatherIcons'

/** Los próximos climas de la isla, con su icono: «Próximos climas (en 2:10): lluvia, niebla». */
export function aheadLine(world: GameWorld): { readonly root: HTMLElement; update(): void } {
  const root = el('div', 'tb-row tb-small tb-wrap')
  const lead = el('span')
  const list = el('span', 'tb-row tb-wrap')
  root.append(lead, list)
  let key = ''
  return {
    root,
    update: () => {
      root.hidden = !world.domeOn || !world.weather.enabled
      if (root.hidden) return
      setText(lead, t('ui.observ.next', { t: clock(Math.ceil(world.weather.left)) }))
      const next = world.weatherAhead
      const k = next.join()
      if (k === key) return
      key = k
      list.replaceChildren(...next.map((w) => {
        const one = el('span', 'tb-row')
        one.append(iconImg(WEATHER_ICON[w]), document.createTextNode(t(`ui.weather.${w}`)))
        return one
      }))
    },
  }
}

/** (L5·16) Observatorio Meteorológico: restaurarlo, los dos próximos climas y el que se puede pedir cada hora. */
export function observatoryBlock(world: GameWorld): { readonly root: HTMLElement; update(): void } {
  const root = section(t('ui.observ.title'), 'dome')
  const note = el('div', 'tb-small tb-muted')
  const cost = goodsChips(world, OBSERVATORY.cost)
  const fix = button(`${t('ui.observ.restore')} ${formatNumber(OBSERVATORY.funds)}`, () => world.restoreDome(), 'funds')
  const pay = el('div', 'tb-row tb-wrap')
  pay.append(cost.root, fix)
  const ahead = aheadLine(world)
  const calls = el('div', 'tb-row tb-wrap')
  const btns = (['clear', 'rain'] as const).map((kind) => {
    const b = button(t(kind === 'clear' ? 'toast.callClear' : 'toast.callRain'), () => world.callWeather(kind), WEATHER_ICON[kind])
    calls.append(b)
    return { kind, b }
  })
  root.append(note, pay, ahead.root, calls)
  return {
    root,
    update: () => {
      const tier = world.domeTier
      const on = world.domeOn
      pay.hidden = on || tier < 0
      calls.hidden = !on
      ahead.update()
      if (!on) {
        const rich = cost.update()
        setText(note, tier < 0 ? t('ui.observ.hidden') : t('ui.observ.ruin', { n: levelText(skyLevel(tier)) }))
        setDisabled(fix, !rich || world.funds < OBSERVATORY.funds)
        return
      }
      const wait = world.weatherWait()
      setText(note, wait > 0 ? t('ui.observ.wait', { t: clock(Math.ceil(wait / 1000)) }) : t('ui.observ.ready', { m: Math.round(OBSERVATORY.seconds / 60) }))
      for (const q of btns) {
        const can = world.canCall(q.kind)
        // Bajo el agua no llueve: el botón lo dice en vez de quedarse mudo.
        setLabel(q.b, q.kind === 'rain' && isSea(world.expedition.biome) ? t('ui.observ.dry') : t(q.kind === 'clear' ? 'toast.callClear' : 'toast.callRain'))
        setDisabled(q.b, !can || wait > 0)
      }
    },
  }
}
