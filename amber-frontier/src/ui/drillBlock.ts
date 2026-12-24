import { CONTAINMENT_EMERGENCY } from '../game/config'
import type { DrillBlock } from '../game/ContainmentEmergencySystem'
import { clock } from '../game/endgame/Endgame'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { t } from '../i18n'
import { button, el, section, setDisabled, setText } from './dom'

/** Contención: el Simulacro a mano, por qué no se puede ahora mismo y cómo han ido las emergencias de verdad. */
export function drillBlock(world: GameWorld): { root: HTMLDivElement; update: () => void } {
  const root = section(t('ui.drill.title'), 'station_arena')
  root.dataset['anchor'] = 'drill'
  const hint = el('div', 'tb-small tb-muted')
  const record = el('div', 'tb-small')
  const btn = button(t('ui.drill.btn'), () => world.startDrill(), 'alert')
  root.append(hint, btn, record)
  const why = (b: DrillBlock | null): string => {
    switch (b) {
      case null: return t('ui.drill.hint')
      case 'level': return t('ui.drill.level', { n: CONTAINMENT_EMERGENCY.minParkLevel })
      case 'cooldown': return t('ui.drill.cooldown', { t: clock(Math.ceil(world.emergency.state.drill)) })
      default: return t(`ui.drill.${b}`)
    }
  }
  const update = (): void => {
    const b = world.drillBlock()
    setText(hint, why(b))
    setDisabled(btn, b !== null)
    const s = world.emergency.state
    const seen = s.contained + s.backup > 0
    record.hidden = !seen
    if (seen) setText(record, `${t('ui.drill.record', { c: formatNumber(s.contained), b: formatNumber(s.backup) })}${s.best > 0 ? ` · ${t('ui.drill.best', { t: clock(Math.round(s.best)) })}` : ''}`)
  }
  update()
  return { root, update }
}
