import { t } from '../i18n'
import type { GameWorld } from '../game/GameWorld'
import { CODEX, CODEX_GUIDES, CODEX_PAGES, guideTextKey, guideTitleKey, pageTextKey, pageTitleKey, regionComplete } from '../game/CodexSystem'
import { BOOK_TWO_CHOICES, choiceDescKey, choiceNameKey, titleKey, type BookTwoChoice } from '../game/story/BookTwo'
import { REGIONS } from '../game/world/RegionRegistry'
import { iconImg } from '../render/IconArt'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'

/**
 * Subvista «Códice» de Progreso: 6 fichas guía, 12 Páginas Perdidas y la decisión del Libro
 * Segundo. Plegable para no alargar la pestaña. Solo DOM; refresco por firma.
 */
export class CodexSection {
  readonly el: HTMLElement
  private readonly body = h('div', { class: 'exp-codex' })
  private readonly count = h('span', { class: 'muted small' })
  private readonly toggle: HTMLButtonElement
  private readonly pages = new Map<string, { row: HTMLElement; title: HTMLElement; text: HTMLElement }>()
  private readonly bookInfo = h('div', { class: 'muted small' })
  private readonly bookBtns = new Map<BookTwoChoice, HTMLButtonElement>()
  private open = false
  private sig = ''

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    this.toggle = h('button', {
      class: 'small-btn',
      onclick: () => {
        this.open = !this.open
        this.cb.playClick()
        this.sig = ''
        this.refresh()
      },
    }, t('codex.open'))
    const guides = h('div', { class: 'list exp-list' })
    for (const g of CODEX_GUIDES) {
      guides.append(h('details', { class: 'exp-codex-entry' }, h('summary', {}, t(guideTitleKey(g))), h('div', { class: 'muted small' }, t(guideTextKey(g)))))
    }
    const pageList = h('div', { class: 'list exp-list' })
    for (const p of CODEX_PAGES) {
      const title = h('span', { class: 'grow' })
      const text = h('div', { class: 'muted small' })
      const row = h('div', { class: 'exp-codex-entry' }, h('div', { class: 'row tight' }, iconImg('scroll'), title, h('span', { class: 'muted small' }, REGIONS[p.region].shortName)), text)
      this.pages.set(p.id, { row, title, text })
      pageList.append(row)
    }
    const book = h('div', { class: 'list exp-list' })
    for (const c of BOOK_TWO_CHOICES) {
      const btn: HTMLButtonElement = h('button', {
        class: 'small-btn',
        title: t(choiceDescKey(c)),
        onclick: () => {
          if (this.world.chooseBookTwo(c)) this.cb.playClick()
          this.sig = ''
          this.refresh()
        },
      }, t(choiceNameKey(c)))
      this.bookBtns.set(c, btn)
      book.append(h('div', { class: 'row tight' }, btn, h('span', { class: 'muted small grow' }, t(choiceDescKey(c)))))
    }
    this.body.append(
      h('div', { class: 'muted small' }, t('codex.intro', { pct: Math.round(CODEX.regionXpPct * 100) })),
      h('div', { class: 'section' }, t('codex.guides')),
      guides,
      h('div', { class: 'section' }, t('codex.pages'), ' ', this.count),
      pageList,
      h('div', { class: 'section' }, t('book2.title')),
      this.bookInfo,
      book,
    )
    this.el = h(
      'div',
      {},
      h('div', { class: 'section row tight' }, iconImg('codex'), h('span', { class: 'grow' }, t('codex.title')), this.toggle),
      this.body,
    )
  }

  refresh(): void {
    const w = this.world
    const found = w.exp.codex.pages
    const b2 = w.exp.book2
    const sig = `${this.open}|${found.join(',')}|${b2.choice ?? ''}|${w.canChooseBookTwo}|${w.bookTwoSealed}`
    if (sig === this.sig) return
    this.sig = sig
    this.body.hidden = !this.open
    setText(this.toggle, this.open ? t('codex.close') : t('codex.open'))
    setText(this.count, `${found.length}/${CODEX_PAGES.length}`)
    for (const p of CODEX_PAGES) {
      const e = this.pages.get(p.id)
      if (!e) continue
      const has = found.includes(p.id)
      setText(e.title, has ? t(pageTitleKey(p)) : t('codex.missing'))
      const bonus = has && regionComplete(w.exp.codex, p.region) && p.index === 2 ? `  ${t('codex.bonus', { pct: Math.round(CODEX.regionXpPct * 100) })}` : ''
      setText(e.text, has ? t(pageTextKey(p)) + bonus : t('codex.missingHint'))
      toggleClass(e.row, 'locked', !has)
    }
    const info = !w.bookTwoSealed
      ? t('book2.locked')
      : b2.choice
        ? `${t('book2.chosen', { name: t(choiceNameKey(b2.choice)), title: t(titleKey(b2.choice)) })}${w.canChooseBookTwo ? ` · ${t('book2.canChange')}` : ''}`
        : t('book2.choose')
    setText(this.bookInfo, info)
    for (const [c, btn] of this.bookBtns) {
      setDisabled(btn, !w.canChooseBookTwo || b2.choice === c)
      toggleClass(btn, 'on', b2.choice === c)
    }
  }
}
