import { t } from '../i18n'
import { ULTIMATES, ultimateFor } from '../game/abilities/UltimateSystem'
import {
  CLASS_IDENTITY,
  LEGACY_PER_LEVEL,
  legacyLevels,
  MASTERY_MAX,
  MASTERY_PER_LEVEL,
  MASTERY_PERKS,
  masteryNeed,
} from '../game/classes/ClassMastery'
import { CLASSES, type ClassId } from '../game/classes/ClassRegistry'
import type { GameWorld } from '../game/GameWorld'
import { h } from './dom'

const RATING_LABELS = [
  ['hp', 'mastery.rating.hp'],
  ['attack', 'mastery.rating.attack'],
  ['speed', 'mastery.rating.speed'],
  ['range', 'mastery.rating.range'],
] as const

function pips(n: number): string {
  return '■'.repeat(n) + '□'.repeat(5 - n)
}

function pct(v: number): string {
  return `${Math.round(v * 1000) / 10}%`
}

/** Ficha del héroe: su papel, en qué destaca, su Definitiva y su Maestría con ventajas por nivel. */
export class ClassMasterySection {
  readonly el = h('div', { class: 'mastery' })
  private signature = ''

  /** `classId`: héroe elegido en la pestaña Equipo (por defecto, el líder). */
  refresh(world: GameWorld, classId: ClassId = world.progress.classId): void {
    const p = world.progress
    const id = classId
    const m = p.mastery[id]
    const legacy = legacyLevels(p.mastery)
    const sig = `${id}|${m.level}|${Math.floor((m.xp / masteryNeed(m.level)) * 20)}|${legacy}|${p.path.selectedUltimate[id]}`
    if (sig === this.signature) return
    this.signature = sig

    const cls = CLASSES[id]
    const ident = CLASS_IDENTITY[id]
    const ult = ULTIMATES[ultimateFor(id, p.path.selectedUltimate[id])]
    const ratings = h('div', { class: 'mastery-ratings' })
    for (const [key, label] of RATING_LABELS) {
      ratings.append(h('span', { class: 'small' }, `${t(label)} `, h('b', { class: 'pips' }, pips(ident.rating[key]))))
    }
    const maxed = m.level >= MASTERY_MAX
    const need = masteryNeed(m.level)
    const fill = maxed ? 100 : Math.round((m.xp / need) * 100)
    const bar = h('div', { class: 'mastery-bar' }, h('div', { class: 'mastery-fill', style: `width:${fill}%` }))
    const perks = h('div', { class: 'mastery-perks' })
    for (const perk of MASTERY_PERKS[id]) {
      const on = m.level >= perk.level
      perks.append(
        h('div', { class: on ? 'mastery-perk on' : 'mastery-perk', title: perk.text },
          h('span', {}, on ? perk.icon : '🔒'),
          h('span', { class: 'small' }, ` M${perk.level} ${perk.name}: `, h('span', { class: 'muted' }, perk.text)),
        ),
      )
    }
    const ownBonus = m.level * MASTERY_PER_LEVEL
    const legacyBonus = legacy * LEGACY_PER_LEVEL
    this.el.replaceChildren(
      h('div', { class: 'small mastery-role' }, `🎭 ${ident.role}`),
      ratings,
      h('div', { class: 'muted small' }, t('mastery.summary', { passive: cls.passive, ult: ult.name, range: cls.attackRange })),
      h('div', { class: 'row tight' },
        h('div', { class: 'label grow' }, t('mastery.level', { lv: m.level, max: MASTERY_MAX })),
        h('span', { class: 'muted small' }, maxed ? t('mastery.maxed') : `${Math.floor(m.xp)}/${need}`),
      ),
      bar,
      h('div', { class: 'muted small' },
        t('mastery.bonusLine', { own: pct(ownBonus), legacy, legacyBonus: pct(legacyBonus) })),
      perks,
    )
  }
}
