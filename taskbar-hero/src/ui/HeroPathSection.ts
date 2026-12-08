import { t } from '../i18n'
import { type ClassId } from '../game/classes/ClassRegistry'
import { PATH_WEAPONS, pathWeaponDef, skillAt, SKILL_LEVELS } from '../game/classes/HeroPath'
import type { GameWorld } from '../game/GameWorld'
import { RARITIES } from '../game/items/ItemCatalog'
import { h, setText, toggleClass } from './dom'

interface Milestone {
  level: number
  row: HTMLElement
  mark: HTMLElement
  weaponLevel: number | null
}

/**
 * "Camino del Héroe" en la pestaña Mejoras: habilidades y armas que se desbloquean jugando al
 * subir de nivel (nunca se compran). Se reconstruye al cambiar de clase. Solo DOM.
 */
export class HeroPathSection {
  readonly el: HTMLElement
  private readonly header = h('div', { class: 'muted small path-header' })
  private readonly list = h('div', { class: 'path-list' })
  private milestones: Milestone[] = []
  private classId: ClassId | null = null
  private choicesSig = ''
  private sig = ''

  constructor(private readonly world: GameWorld) {
    this.el = h('div', { class: 'path-section' }, h('div', { class: 'section' }, t('path.title')), this.header, this.list)
  }

  private build(classId: ClassId): void {
    this.classId = classId
    this.sig = ''
    this.list.replaceChildren()
    const entries: Array<{ level: number; icon: string; name: string; text: string; color: string | null; weapon: boolean }> = []
    const choices = this.world.progress.path.heroPathChoices[classId]
    for (let i = 0; i < SKILL_LEVELS.length; i++) {
      const s = skillAt(classId, i, choices[i] ?? 'A')
      if (s) entries.push({ level: s.level, icon: s.icon, name: s.name, text: s.text, color: null, weapon: false })
    }
    for (const w of PATH_WEAPONS) {
      const def = pathWeaponDef(classId, w)
      if (!def) continue
      const r = RARITIES[w.rarity]
      entries.push({ level: w.level, icon: def.icon, name: def.name, text: t('path.weapon', { rarity: r.label }), color: r.color, weapon: true })
    }
    entries.sort((a, b) => a.level - b.level)
    this.milestones = []
    for (const e of entries) {
      const mark = h('span', { class: 'path-mark' })
      const name = h('b', {}, e.name)
      if (e.color) name.style.color = e.color
      const row = h(
        'div',
        { class: 'path-row', title: e.text },
        mark,
        h('span', { class: 'path-level' }, t('common.lv', { lv: e.level })),
        h('div', { class: 'grow' }, h('div', {}, `${e.icon} `, name), h('div', { class: 'muted small' }, e.text)),
      )
      this.list.append(row)
      this.milestones.push({ level: e.level, row, mark, weaponLevel: e.weapon ? e.level : null })
    }
  }

  refresh(): void {
    const p = this.world.progress
    const cs = p.path.heroPathChoices[p.classId].join('')
    if (this.classId !== p.classId || this.choicesSig !== cs) {
      this.choicesSig = cs
      this.build(p.classId)
    }
    const sig = `${p.classId}|${p.level}|${p.path.claimed[p.classId].length}`
    if (sig === this.sig) return
    this.sig = sig
    let next: Milestone | null = null
    for (const m of this.milestones) {
      const open = p.level >= m.level
      setText(m.mark, open ? '✓' : '🔒')
      toggleClass(m.row, 'locked', !open)
      if (!open && !next) next = m
    }
    setText(
      this.header,
      next
        ? t('path.next', { lv: p.level, next: next.level, left: next.level - p.level })
        : t('path.complete', { lv: p.level }),
    )
  }
}
