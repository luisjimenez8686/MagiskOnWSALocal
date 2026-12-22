import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { SPECIALIST_IDS } from '../game/SpecialistSystem'
import { t } from '../i18n'
import { el, section, setText } from './dom'

const pct = (v: number): string => (Math.round(v * 1000) / 10).toString()

/**
 * Bloque compacto «Bonos del Parque al Escuadrón» (Equipo y Parque): lo que aporta cada especie del
 * santuario al combate, y las estadísticas resultantes del escuadrón.
 */
export function parkBonusBlock(world: GameWorld): { root: HTMLDivElement; update: () => void } {
  const root = section(t('combat.parkBonus'), 'park')
  const line1 = el('div', 'tb-small tb-strong')
  const line2 = el('div', 'tb-small tb-muted')
  const stats = el('div', 'tb-small')
  root.append(line1, line2, stats)
  const update = (): void => {
    const b = world.park.getParkCombatBonuses()
    setText(line1, t('combat.parkBonusLine', { atk: pct(b.atk), hp: pct(b.hp), crit: pct(b.crit), def: pct(b.def) }))
    setText(line2, t('combat.parkBonusLine2', { aps: pct(b.aps), en: pct(b.energy), pen: pct(b.shieldPen), res: pct(b.bossRes) }))
    const st = world.expedition.squad.stats
    let atk = 0
    for (const id of SPECIALIST_IDS) atk += st.atk[id]
    setText(stats, `${t('combat.stats', { hp: formatNumber(st.maxHp), atk: formatNumber(Math.round(atk)), def: pct(st.def), crit: pct(st.crit) })} · ${t('combat.power', { p: formatNumber(world.squadPower), r: formatNumber(world.recommended()) })}`)
  }
  update()
  return { root, update }
}
