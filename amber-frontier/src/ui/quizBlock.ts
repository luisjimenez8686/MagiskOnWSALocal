import { QUIZ } from '../game/config'
import { quizAnswer, type QuizCard } from '../game/DailyQuizSystem'
import type { GameWorld } from '../game/GameWorld'
import type { Eats } from '../game/paleoFacts'
import { PLANT_IDS, PLANTS, type PlantId } from '../game/paleoFlora'
import { isSpeciesId, periodName, SPECIES, type Period } from '../game/speciesCatalog'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { el, section } from './dom'
import { dinoPortraitUrl, portraitImg } from './portraits'
import { ageText, countryNames, groupText, metresText, weightShort } from './realFacts'
import { plantFace } from './speciesFaces'

const isPlant = (v: string): v is PlantId => (PLANT_IDS as readonly string[]).includes(v)
const name = (id: QuizCard['about']): string => (id === null ? '' : SPECIES[id].name)

function question(c: QuizCard): string {
  switch (c.kind) {
    case 'period': return t('quiz.period', { name: name(c.about) })
    case 'diet': return t('quiz.diet', { name: name(c.about) })
    case 'country': return t('quiz.country', { name: name(c.about) })
    case 'means': return t('quiz.means', { means: c.about === null ? '' : t(`species.${c.about}.means`) })
    default: return t(`quiz.${c.kind}`)
  }
}

function optionText(c: QuizCard, v: string): string {
  if (isSpeciesId(v)) return SPECIES[v].name
  if (isPlant(v)) return t(`plant.${v}`)
  if (c.kind === 'diet') return t(`eats.${v as Eats}`)
  return c.kind === 'country' ? countryNames([v]) : periodName(v as Period)
}

/** El dato que da la razón, a la vista una vez contestada. */
function proof(c: QuizCard, v: string): string {
  if (isPlant(v)) return PLANTS[v].ma[1] === 0 ? t('ui.quiz.alive') : t('ui.quiz.gone', { n: PLANTS[v].ma[1] })
  if (!isSpeciesId(v)) return ''
  if (c.kind === 'heavier') return weightShort(v)
  if (c.kind === 'longer') return metresText(v)
  if (c.kind === 'older') return ageText(v)
  return c.kind === 'means' ? t(`species.${v}.means`) : groupText(v)
}

/**
 * (L5·54) La pregunta del día: tres opciones y, al contestar, el dato de cada una. Acertar empuja el huevo y da un fósil; fallar solo
 * enseña la respuesta.
 */
export function quizBlock(world: GameWorld): HTMLElement | null {
  const { card, right, total, owed } = world.quiz.state
  if (!card) return null
  const sec = section(t('ui.quiz.title'), 'calendar')
  sec.dataset['anchor'] = 'quiz'
  const done = card.picked >= 0
  const good = quizAnswer(card.kind, card.about, card.options)
  const box = el('div', 'tb-card tb-col tb-quiz')
  const top = el('div', 'tb-row')
  // El retrato de quien se pregunta, salvo que dibujarlo dé la respuesta.
  if (card.about !== null && (card.kind !== 'means' || done)) top.append(portraitImg(dinoPortraitUrl(card.about, false), 'tb-portrait-dino'))
  top.append(el('div', 'tb-strong tb-grow', question(card)))
  const list = el('div', 'tb-quiz-list')
  card.options.forEach((v, i) => {
    const b = el('button', 'tb-btn tb-quiz-option')
    b.type = 'button'
    b.dataset['interactive'] = ''
    if (isSpeciesId(v)) b.append(portraitImg(dinoPortraitUrl(v, false), 'tb-tile-img'))
    else if (isPlant(v)) b.append(plantFace(v))
    const text = el('span', 'tb-grow')
    text.append(el('span', 'tb-quiz-name', optionText(card, v)))
    b.append(text)
    if (done) {
      const why = proof(card, v)
      if (why) text.append(el('span', 'tb-small tb-muted', why))
      b.disabled = true
      if (i === good) {
        b.classList.add('right')
        b.append(iconImg('goal'))
      } else if (i === card.picked) b.classList.add('wrong')
    } else b.addEventListener('click', (ev) => {
      ev.stopPropagation()
      world.answerQuiz(i)
    })
    list.append(b)
  })
  box.append(top, list)
  const prize = { f: QUIZ.fossils, p: Math.round(QUIZ.egg * 100) }
  if (!done) box.append(el('div', 'tb-small tb-muted', t('ui.quiz.reward', prize)))
  else {
    const hit = card.picked === good
    const line = el('div', hit ? 'tb-small tb-strong tb-good' : 'tb-small tb-strong', hit ? t('ui.quiz.right', prize) : t('ui.quiz.wrong', { answer: optionText(card, card.options[good] ?? '') }))
    line.setAttribute('role', 'status')
    box.append(line)
    if (owed > 0) box.append(el('div', 'tb-small tb-muted', t('ui.quiz.owed')))
    box.append(el('div', 'tb-small tb-muted', t('ui.quiz.next')))
  }
  sec.append(box)
  if (total > 0) sec.append(el('div', 'tb-small tb-muted', t('ui.quiz.count', { n: right, total })))
  return sec
}
