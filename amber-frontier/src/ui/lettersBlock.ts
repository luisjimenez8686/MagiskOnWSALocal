import { LETTER } from '../game/config'
import { LETTER_IDS, letterCount } from '../game/crew/SquadLife'
import type { GameWorld } from '../game/GameWorld'
import { getLocale, LOCALE_INFO, t } from '../i18n'
import { el, section, setText } from './dom'
import { doctorPortraitUrl, portraitImg } from './portraits'

/** (L5·67) Las cartas de la Dra. Mar Arce, archivadas con su fecha; de las que faltan solo se sabe qué las trae. */
export function lettersBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const root = section(t('ui.letters.title'), 'scroll')
  root.dataset['anchor'] = 'letters'
  const count = el('div', 'tb-small tb-strong')
  root.append(count)
  const cards = LETTER_IDS.map((id) => {
    const card = el('div', 'tb-card tb-col')
    const head = el('div', 'tb-row')
    const face = portraitImg(doctorPortraitUrl(true))
    const who = el('div', 'tb-grow')
    const title = el('div', 'tb-strong')
    const when = el('div', 'tb-small tb-muted')
    who.append(title, when)
    head.append(face, who)
    const body = el('div', 'tb-letter')
    body.append(el('div', 'tb-small tb-fact', t(`letter.${id}.text`)), el('div', 'tb-small tb-strong', t('chronicle.epilogue.sign')))
    card.append(head, body)
    root.append(card)
    return { id, card, face, title, when, body }
  })
  const fmt = new Intl.DateTimeFormat(LOCALE_INFO[getLocale()].htmlLang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  let last = -1
  const update = (): void => {
    const n = letterCount(world.squad)
    if (n === last) return
    last = n
    setText(count, t('ui.letters.count', { n, max: LETTER_IDS.length }))
    for (const c of cards) {
      const day = world.squad.letters[c.id]
      const got = day !== undefined
      c.card.classList.toggle('locked', !got)
      c.face.hidden = c.body.hidden = !got
      setText(c.title, got ? t(`letter.${c.id}.title`) : t(`letter.${c.id}.need`, { n: LETTER[c.id] }))
      c.when.hidden = !day
      if (day) setText(c.when, fmt.format(new Date(`${day}T00:00:00Z`)))
    }
  }
  update()
  return { root, update }
}
