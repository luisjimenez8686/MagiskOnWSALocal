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
      h('div', { class: 'section' }, '🎖️ Talentos de Clase'),
      this.header,
      this.list,
      h('div', { class: 'muted small keep-note' }, 'Las Élites (★) y los Jefes sueltan Emblemas. Los Talentos se conservan al Ascender.'),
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
    const t = p.talents
    const rank = this.world.heroRank
    const next = rank.next === null ? '' : ` · ${rank.total}/${rank.next} rangos para ${rank.nextTitle ?? ''}`
    setText(this.header, `Emblemas: ${t.emblems} 🎖️ · ${CLASSES[p.classId].name} ${rank.title}${next}`)
    for (const row of this.rows) {
      const def = CLASS_TALENTS[p.classId].find((d) => d.id === row.id)
      if (!def) continue
      const r = talentRank(t, p.classId, def.id)
      setText(row.level, `${r}/${TALENT_MAX_RANK}`)
      toggleClass(row.level, 'mastery', r >= TALENT_MASTERY_FROM)
      setText(row.effect, r > 0 ? `${describeTalent(def, r)} (siguiente: ${describeTalent(def, r + 1)})` : describeTalent(def, 1))
      if (r >= TALENT_MAX_RANK) {
        setText(row.button, 'MÁX')
        setDisabled(row.button, true)
      } else {
        const cost = talentCost(r)
        setText(row.button, `${cost} 🎖️`)
        setDisabled(row.button, t.emblems < cost)
      }
    }
  }
}
