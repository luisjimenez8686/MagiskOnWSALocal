import { ULTIMATE, ULTIMATE_TEXT, ULTIMATES, ultimateFor } from '../game/abilities/UltimateSystem'
import { CLASS_IDS, CLASSES, type ClassId } from '../game/classes/ClassRegistry'
import { SKILL_LEVELS, skillAt, type PathBranch } from '../game/classes/HeroPath'
import type { GameWorld } from '../game/GameWorld'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'

interface ChoiceRow {
  index: number
  a: HTMLButtonElement
  b: HTMLButtonElement
  level: HTMLElement
}

const BRANCHES: readonly PathBranch[] = ['A', 'B']

/**
 * Grimorio (sub-pestaña de Mejoras): rama A/B de cada habilidad del Camino del Héroe y Definitiva
 * A/B por clase. Cambiar es gratis, salvo en plena pelea contra el Jefe de la Región. Solo DOM.
 */
export class GrimoireSection {
  readonly el: HTMLElement
  private selected: ClassId
  private readonly classButtons = new Map<ClassId, HTMLButtonElement>()
  private readonly rows: ChoiceRow[] = []
  private readonly ultButtons = new Map<PathBranch, HTMLButtonElement>()
  private readonly note = h('div', { class: 'muted small' })
  private readonly status = h('div', { class: 'small grimoire-status' })
  private sig = ''

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    this.selected = world.progress.classId
    const classRow = h('div', { class: 'seg' })
    for (const id of CLASS_IDS) {
      const btn = h('button', {
        onclick: () => {
          this.selected = id
          this.sig = ''
          cb.playClick()
          this.refresh()
        },
      }, CLASSES[id].name)
      this.classButtons.set(id, btn)
      classRow.append(btn)
    }
    const list = h('div', { class: 'list grimoire' })
    for (let i = 0; i < SKILL_LEVELS.length; i++) {
      const level = h('span', { class: 'path-level' }, `Nv.${SKILL_LEVELS[i]}`)
      const a = h('button', { class: 'grim-btn', onclick: () => this.chooseSkill(i, 'A') })
      const b = h('button', { class: 'grim-btn', onclick: () => this.chooseSkill(i, 'B') })
      list.append(h('div', { class: 'row tight grim-row' }, level, a, b))
      this.rows.push({ index: i, a, b, level })
    }
    const ultRow = h('div', { class: 'row tight grim-row' }, h('span', { class: 'path-level' }, 'Def.'))
    for (const br of BRANCHES) {
      const btn = h('button', { class: 'grim-btn', onclick: () => this.chooseUltimate(br) })
      this.ultButtons.set(br, btn)
      ultRow.append(btn)
    }
    this.el = h(
      'div',
      { class: 'grimoire-section' },
      h('div', { class: 'section' }, 'Grimorio'),
      h(
        'div',
        { class: 'muted small' },
        'Elige la rama A o B de cada habilidad y tu Definitiva. Es gratis y puedes cambiarlo cuando quieras, salvo contra el Jefe de la Región.',
      ),
      classRow,
      list,
      ultRow,
      this.note,
      this.status,
    )
  }

  private chooseSkill(index: number, branch: PathBranch): void {
    const r = this.world.chooseSkillBranch(this.selected, index, branch)
    this.feedback(r)
  }

  private chooseUltimate(branch: PathBranch): void {
    const r = this.world.selectUltimate(this.selected, branch)
    this.feedback(r)
  }

  private feedback(r: 'ok' | 'boss' | 'busy' | 'same'): void {
    if (r === 'ok') this.cb.playClick()
    setText(
      this.status,
      r === 'boss'
        ? 'Bloqueado: estás luchando contra el Jefe de la Región.'
        : r === 'busy'
          ? 'Espera a que termine la Definitiva.'
          : '',
    )
    this.sig = ''
    this.refresh()
  }

  refresh(): void {
    const w = this.world
    const p = w.progress
    const sel = this.selected
    const choices = p.path.heroPathChoices[sel]
    const ultBranch = p.path.selectedUltimate[sel]
    const boss = w.inRegionBossFight
    const sig = `${sel}|${p.classId}|${p.level}|${choices.join('')}|${ultBranch}|${boss}`
    if (sig === this.sig) return
    this.sig = sig
    for (const [id, btn] of this.classButtons) {
      toggleClass(btn, 'active', id === sel)
      setText(btn, id === p.classId ? `★ ${CLASSES[id].name}` : CLASSES[id].name)
    }
    for (const row of this.rows) {
      const lvl = SKILL_LEVELS[row.index] ?? 0
      toggleClass(row.level, 'locked', p.level < lvl)
      for (const br of BRANCHES) {
        const btn = br === 'A' ? row.a : row.b
        const s = skillAt(sel, row.index, br)
        if (!s) continue
        setText(btn, `${br} · ${s.name}`)
        btn.title = `${s.name}\n${s.text}${p.level < lvl ? `\nSe activa en Nv.${lvl}` : ''}`
        toggleClass(btn, 'active', choices[row.index] === br)
        setDisabled(btn, boss && choices[row.index] !== br)
      }
    }
    for (const [br, btn] of this.ultButtons) {
      const kind = ultimateFor(sel, br)
      setText(btn, `${br} · ${ULTIMATES[kind].name}`)
      btn.title = `${ULTIMATES[kind].name}\n${ULTIMATE_TEXT[kind]}`
      toggleClass(btn, 'active', ultBranch === br)
      setDisabled(btn, boss && ultBranch !== br)
    }
    const kind = ultimateFor(sel, ultBranch)
    setText(
      this.note,
      `Definitiva: ${ULTIMATE_TEXT[kind]} Al cambiarla, la energía baja como mucho al ${ULTIMATE.switchEnergyCap}%.`,
    )
    if (!boss && this.status.textContent?.startsWith('Bloqueado')) setText(this.status, '')
  }
}
