import { CONTAINMENT_EMERGENCY } from '../game/config'
import type { DrillBlock } from '../game/ContainmentEmergencySystem'
import { PROTOCOL_IDS, RIG_KINDS } from '../game/ContainmentRig'
import { clock } from '../game/endgame/Endgame'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { button, choice, el, section, setDisabled, setText, tip } from './dom'

/**
 * Contención: el Simulacro a mano, por qué no se puede ahora mismo, con qué protocolo se trabaja (L5·25), la herramienta
 * de cada clase de animal (L5·24) y cómo han ido las emergencias de verdad.
 */
export function drillBlock(world: GameWorld): { root: HTMLDivElement; update: () => void } {
  const root = section(t('ui.drill.title'), 'station_arena')
  root.dataset['anchor'] = 'drill'
  const hint = el('div', 'tb-small tb-muted')
  const record = el('div', 'tb-small')
  const btn = button(t('ui.drill.btn'), () => world.startDrill(), 'alert')
  const how = el('div', 'tb-small tb-muted')
  const state = world.emergency.state
  const pick = choice(PROTOCOL_IDS.map((value) => ({ value, label: t(`protocol.${value}.name`) })), state.protocol, (id) => {
    world.setProtocol(id)
    setText(how, t(`protocol.${id}.text`))
  })
  pick.setAttribute('aria-label', t('ui.protocol.title'))
  setText(how, t(`protocol.${state.protocol}.text`))
  const rigs = el('div', 'tb-rigs')
  for (const k of RIG_KINDS) {
    const row = el('div', 'tb-row tb-small tb-rig')
    row.append(iconImg(`rig_${k}`), el('span', '', t(`rig.${k}.name`)))
    tip(row, t(`rig.${k}.text`))
    rigs.append(row)
  }
  root.append(hint, btn, el('div', 'tb-small tb-strong', t('ui.protocol.title')), pick, how, el('div', 'tb-small tb-strong', t('ui.rig.title')), rigs, record)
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
