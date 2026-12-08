import { t } from '../i18n'
import { CLASSES, type ClassId } from '../game/classes/ClassRegistry'
import {
  CLASS_TALENTS,
  describeTalent,
  TALENT_MASTERY_FROM,
  TALENT_MAX_RANK,
  talentCost,
  talentRank,
} from '../game/classes/TalentSystem'
import type { GameWorld } from '../game/GameWorld'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'
import { iconImg } from '../render/IconArt'
import { vowName } from '../game/VowSystem'

interface TalentRow {
  id: string
  level: HTMLElement
  effect: HTMLElement
  button: HTMLButtonElement
}

/**
 * Talentos de la clase actual en la pestaña Mejoras: Emblemas de Valor, Rango del héroe y los 4
 * talentos con su rango y coste. Se reconstruye al cambiar de clase. Solo DOM.
 */
export class TalentSection {
  readonly el: HTMLElement
  private readonly header = h('div', { class: 'muted small talent-header' })
  /** Insignias de Votos cumplidos junto al Rango. */
  private readonly badges = h('span', { class: 'vow-badges' })
  private badgeSig = ''
  private readonly list = h('div', { class: 'list' })
  private rows: TalentRow[] = []
  private classId: ClassId | null = null

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    this.el = h(
      'div',
      { class: 'talent-section' },
      h('div', { class: 'section' }, t('talents.title')),
      h('div', { class: 'row tight' }, h('div', { class: 'grow' }, this.header), this.badges),
      this.list,
      h('div', { class: 'muted small keep-note' }, t('talents.hint')),
    )
  }

  private build(classId: ClassId): void {
    this.classId = classId
    this.list.replaceChildren()
    this.rows = []
    for (const def of CLASS_TALENTS[classId]) {
      const level = h('span', { class: 'muted' })
      const effect = h('div', { class: 'muted small' })
      const button = h('button', {
        class: 'buy emblem',
        onclick: () => {
          if (this.world.buyTalent(def.id).ok) this.cb.playClick()
          this.refresh()
        },
      })
      this.list.append(
        h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, `${def.icon} `, h('b', {}, def.name), ' ', level), effect), button),
      )
      this.rows.push({ id: def.id, level, effect, button })
    }
  }

  refresh(): void {
    const p = this.world.progress
    if (this.classId !== p.classId) this.build(p.classId)
    const tal = p.talents
    const rank = this.world.heroRank
    const next = rank.next === null ? '' : t('talents.nextRank', { total: rank.total, next: rank.next, title: rank.nextTitle ?? '' })
    setText(this.header, t('talents.header', { n: tal.emblems, hero: CLASSES[p.classId].name, rank: rank.title, next }))
    const badges = p.expansion.vows.badges
    const sig = badges.join(',')
    if (sig !== this.badgeSig) {
      this.badgeSig = sig
      this.badges.replaceChildren(
        ...badges.map((id) => {
          const img = iconImg(id === 'iron' ? 'vow_iron' : id === 'purist' ? 'vow_purist' : 'vow_haste', 'vow-badge')
          img.title = vowName(id)
          return img
        }),
      )
    }
    for (const row of this.rows) {
      const def = CLASS_TALENTS[p.classId].find((d) => d.id === row.id)
      if (!def) continue
      const r = talentRank(tal, p.classId, def.id)
      setText(row.level, `${r}/${TALENT_MAX_RANK}`)
      toggleClass(row.level, 'mastery', r >= TALENT_MASTERY_FROM)
      setText(row.effect, r > 0 ? t('common.withNext', { now: describeTalent(def, r), next: describeTalent(def, r + 1) }) : describeTalent(def, 1))
      if (r >= TALENT_MAX_RANK) {
        setText(row.button, t('common.max'))
        setDisabled(row.button, true)
      } else {
        const cost = talentCost(r)
        setText(row.button, `${cost} 🎖️`)
        setDisabled(row.button, tal.emblems < cost)
      }
    }
  }
}
