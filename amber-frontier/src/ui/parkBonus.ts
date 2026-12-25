import { PARK_COMBAT_CAPS } from '../game/config'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { SPECIALIST_IDS } from '../game/SpecialistSystem'
import { t } from '../i18n'
import { el, section, setText, tip } from './dom'

const pct = (v: number): string => (Math.round(v * 1000) / 10).toString()

/**
 * Bloque compacto «Bonos del Parque al Equipo» (Equipo y Parque): lo que aporta el santuario al trabajo de campo, ya
 * pasado por la curva de rendimiento decreciente (`PARK_COMBAT_CAPS`), y las estadísticas que le quedan al equipo.
 */
export function parkBonusBlock(world: GameWorld): { root: HTMLDivElement; update: () => void } {
  const root = section(t('combat.parkBonus'), 'park')
  const line1 = el('div', 'tb-small tb-strong')
  const line2 = el('div', 'tb-small tb-strong')
  const cap = el('div', 'tb-small tb-muted', t('combat.parkBonusCap'))
  const stats = el('div', 'tb-small')
  const top = PARK_COMBAT_CAPS.park
  tip(root, t('combat.parkBonusTip', {
    atk: pct(top.atkPct.cap), hp: pct(top.maxHpPct.cap), crit: pct(top.critChance.cap), def: pct(top.defPct.cap),
    aps: pct(top.attackSpeed.cap), en: pct(top.energyGain.cap), pen: pct(top.shieldPen.cap), res: pct(top.bossResist.cap),
  }))
  root.append(line1, line2, cap, stats)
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
