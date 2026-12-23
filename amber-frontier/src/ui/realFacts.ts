import { cladeOf } from '../game/progression/Cladogram'
import { eats, isDinosaur, isWingspan, PALEO_FACTS, REAL_GROUP, realMetres, TIMELINE, TIMELINE_START, timelineSpan, weightLike, yearsBeforeRex } from '../game/paleoFacts'
import { PALEO, periodName, SPECIES, SPECIES_IDS, speciesFact2, type SpeciesId } from '../game/speciesCatalog'
import { matchesQuery } from '../game/speciesQuery'
import type { GameWorld } from '../game/GameWorld'
import { getLocale, LOCALE_INFO, t } from '../i18n'
import { button, copyText, el, section } from './dom'
import { fossilMapUrl, naturalPlateUrl, scaleChartUrl } from './portraits'
import { KEEP_FOCUS } from './speciesTools'

const lang = (): string => LOCALE_INFO[getLocale()].htmlLang
const num = (n: number, digits = 1): string => n.toLocaleString(lang(), { maximumFractionDigits: digits })

/** «12 m» o, en los voladores, «7 m de envergadura». */
export const metresText = (id: SpeciesId): string => t(isWingspan(id) ? 'ui.real.span' : 'ui.real.metres', { m: num(realMetres(id)) })

/** Punto medio de la estimación de peso (0 si no la hay), para comparar. */
export function midKg(id: SpeciesId): number {
  const kg = PALEO_FACTS[id].kg
  return kg === null ? 0 : (kg[0] + kg[1]) / 2
}

/** Solo el peso, sin la comparación. */
export function weightShort(id: SpeciesId): string {
  const kg = PALEO_FACTS[id].kg
  if (kg === null) return t('ui.real.noWeight')
  const tonnes = kg[1] >= 1500
  const v = (x: number): string => num(tonnes ? x / 1000 : x)
  const range = kg[0] === kg[1] ? v(kg[0]) : `${v(kg[0])}–${v(kg[1])}`
  return t(tonnes ? 'ui.real.tonnes' : 'ui.real.kilos', { w: range })
}

function weightText(id: SpeciesId): string {
  const text = weightShort(id)
  const like = weightLike(id)
  return like === null ? text : `${text} · ${t(like[0] === 'elephants' ? 'ui.real.elephants' : 'ui.real.people', { n: num(like[1]) })}`
}

function ageText(id: SpeciesId): string {
  const [from, to] = PALEO_FACTS[id].ma
  const period = periodName(PALEO[id][0])
  return from === to ? t('ui.real.ageAbout', { a: from, period }) : t('ui.real.age', { a: from, b: to, period })
}

function placesText(id: SpeciesId): string {
  const names = new Intl.DisplayNames([lang()], { type: 'region' })
  return new Intl.ListFormat(lang(), { type: 'conjunction' }).format(PALEO_FACTS[id].at.map((c) => names.of(c) ?? c))
}

function rexText(id: SpeciesId): string | null {
  if (id === 'trex') return null
  const n = yearsBeforeRex(id)
  return n === 0 ? t('ui.real.withRex') : t('ui.real.beforeRex', { n })
}

function groupText(id: SpeciesId): string {
  const real = REAL_GROUP[id]
  const g = real === undefined ? t(`clade.${cladeOf(id)}`) : t(`group.${real}`)
  return isDinosaur(id) ? g : t('ui.real.notDino', { g })
}

/** Filas de la ficha real: [rótulo, valor]. */
function rows(id: SpeciesId): [string, string][] {
  const d = PALEO_FACTS[id]
  return [
    [t('ui.real.sci'), d.sci],
    [t('ui.real.means'), t(`species.${id}.means`)],
    [t('ui.real.when'), ageText(id)],
    [t(isWingspan(id) ? 'ui.real.wing' : 'ui.compare.length'), t('ui.real.metres', { m: num(realMetres(id)) })],
    [t('ui.real.weight'), weightText(id)],
    [t('ui.real.eats'), t(`eats.${eats(id)}`)],
    [t('ui.real.group'), groupText(id)],
    [t('ui.real.found'), placesText(id)],
    [t('ui.real.by'), `${d.by}, ${d.year}`],
  ]
}

/** La ficha completa como texto plano, para copiarla. */
export function realSheetText(id: SpeciesId): string {
  const extra = rexText(id)
  return [SPECIES[id].name, ...rows(id).map(([k, v]) => `${k}: ${v}`), ...(extra ? [extra] : []), SPECIES[id].fact, speciesFact2(id)].join('\n')
}

/** Escala del tiempo, del Devónico a hoy, con la franja en que vivió la especie. */
function timeline(id: SpeciesId): HTMLElement {
  const box = el('div', 'tb-time')
  for (const [name, from, to] of TIMELINE) {
    const seg = el('span', `tb-time-seg ${name}`)
    seg.style.width = `${(100 * (from - to)) / TIMELINE_START}%`
    seg.title = name === 'carboniferous' || name === 'cenozoic' ? t(`ui.real.${name}`) : periodName(name)
    box.append(seg)
  }
  const [a, b] = timelineSpan(id)
  const mark = el('span', 'tb-time-mark')
  mark.style.left = `${a}%`
  mark.style.width = `${b - a}%`
  box.append(mark)
  return box
}

/** Dibujo de la ficha, con su texto para lectores de pantalla. */
function picture(cls: string, url: string, alt: string): HTMLImageElement {
  const img = el('img', cls)
  img.src = url
  img.alt = alt
  img.draggable = false
  return img
}

/** Ficha de datos reales: lámina, datos, escala del tiempo, mapa de hallazgos y talla junto a una persona. */
export function realFactsTable(id: SpeciesId): HTMLElement {
  const box = el('div', 'tb-col')
  const grid = el('dl', 'tb-real')
  rows(id).forEach(([k, v], i) => {
    grid.append(el('dt', 'tb-muted', k), el('dd', i === 0 ? 'tb-real-sci' : '', v))
  })
  const ends = el('div', 'tb-time-ends tb-muted')
  ends.append(el('span', '', t('ui.real.start', { n: TIMELINE_START })), el('span', '', t('ui.real.today')))
  box.append(picture('tb-lamina', naturalPlateUrl(id), t('ui.real.plate', { name: SPECIES[id].name })), grid, timeline(id), ends)
  const extra = rexText(id)
  if (extra) box.append(el('div', 'tb-small', extra))
  box.append(
    el('div', 'tb-small tb-muted', t('ui.real.map')),
    picture('tb-lamina', fossilMapUrl(id), placesText(id)),
    el('div', 'tb-small tb-muted', t('ui.paleo.scale')),
    picture('tb-lamina', scaleChartUrl(id, realMetres(id)), metresText(id)),
  )
  return box
}

/** Sección abierta, especie elegida y búsqueda; sobreviven a las reconstrucciones de la pestaña. */
let open = false
let current: SpeciesId = 'trex'
let query = ''
/** Nombres que caben sin alargar demasiado la lista. */
const MAX_NAMES = 12

/** Abre la enciclopedia por una especie (desde el Parque u otra ficha). */
export function openEncyclopedia(id: SpeciesId): void {
  open = true
  query = ''
  current = id
}

/** Enciclopedia de datos reales de las 108 especies, en texto; se puede leer desde el principio. */
export function encyclopediaBlock(world: GameWorld): HTMLElement {
  const sec = section(t('ui.real.title', { n: SPECIES_IDS.length }), 'scroll')
  sec.dataset['anchor'] = 'real'
  sec.append(el('div', 'tb-small tb-muted', t('ui.real.hint')))
  const label = document.createTextNode('')
  const toggle = button('', () => {
    open = !open
    paint()
  })
  toggle.append(label)
  const panel = el('div', 'tb-col')
  sec.append(toggle, panel)

  const input = el('input', 'tb-input tb-grow')
  input.type = 'search'
  input.placeholder = t('sort.search')
  input.setAttribute('aria-label', t('sort.search'))
  input.maxLength = 30
  input.value = query
  input.dataset['interactive'] = ''
  input.dataset[KEEP_FOCUS] = 'search-real'
  const names = el('div', 'tb-choice tb-real-names')
  const sheet = el('div', 'tb-card tb-col')
  const nav = el('div', 'tb-row')
  const count = el('span', 'tb-small tb-muted tb-grow tb-center')
  const step = (d: number): void => {
    current = SPECIES_IDS[(SPECIES_IDS.indexOf(current) + d + SPECIES_IDS.length) % SPECIES_IDS.length] ?? current
    paint()
  }
  const prev = button('‹', () => step(-1))
  const next = button('›', () => step(1))
  prev.title = t('ui.real.prev')
  next.title = t('ui.real.next')
  nav.append(prev, count, next)
  panel.append(input, names, nav, sheet)

  const paintNames = (): void => {
    const q = query.trim()
    names.replaceChildren()
    names.hidden = q === ''
    if (q === '') return
    const found = SPECIES_IDS.filter((id) => matchesQuery(q, SPECIES[id].name, PALEO_FACTS[id].sci))
    for (const id of found.slice(0, MAX_NAMES)) {
      const b = button(SPECIES[id].name, () => {
        current = id
        paint()
      })
      b.classList.toggle('active', id === current)
      names.append(b)
    }
    if (found.length === 0) names.append(el('div', 'tb-small tb-muted', t('sort.none')))
    else if (found.length > MAX_NAMES) names.append(el('div', 'tb-small tb-muted', t('ui.real.more', { n: found.length - MAX_NAMES })))
  }
  input.addEventListener('input', () => {
    query = input.value
    paintNames()
  })

  const paint = (): void => {
    label.textContent = open ? t('ui.real.hide') : t('ui.real.show')
    toggle.classList.toggle('active', open)
    toggle.setAttribute('aria-expanded', String(open))
    panel.hidden = !open
    if (!open) return
    paintNames()
    count.textContent = `${SPECIES_IDS.indexOf(current) + 1}/${SPECIES_IDS.length}`
    const id = current
    const copy = button(t('ui.real.copy'), () => {
      void copyText(realSheetText(id)).then((ok) => {
        copy.textContent = t(ok ? 'ui.real.copied' : 'ui.real.copyFail')
      })
    }, 'card')
    const head = el('div', 'tb-row tb-wrap')
    head.append(el('div', 'tb-strong tb-grow', SPECIES[id].name), copy)
    const seen = world.album.state.entries[id].seen
    sheet.replaceChildren(
      head,
      el('div', seen ? 'tb-small tb-good' : 'tb-small tb-muted', t(seen ? 'ui.real.seen' : 'ui.real.unseen')),
      realFactsTable(id),
      el('div', 'tb-small tb-fact', SPECIES[id].fact),
      el('div', 'tb-small tb-fact', speciesFact2(id)),
    )
  }
  paint()
  return sec
}
