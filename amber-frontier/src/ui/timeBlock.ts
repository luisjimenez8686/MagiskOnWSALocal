import type { GameWorld } from '../game/GameWorld'
import { aliveAt, busiest, crowd, periodAt, plantsAt, timeAt, timeSpot, TIME_FROM, TIME_TO } from '../game/paleoTime'
import { SPECIES_IDS, type SpeciesId } from '../game/speciesCatalog'
import { t } from '../i18n'
import { el, section, setText } from './dom'
import { periodText } from './realFacts'
import { plantFace, speciesFaces } from './speciesFaces'

/** Rayas en que se parte la barra. */
const BARS = 72
let at: number | null = null

/**
 * (L5·55) Línea del tiempo geológica: al deslizarla se ve qué especies y qué plantas vivían a la vez. La altura de cada raya dice cuántas
 * del catálogo vivían entonces; su color, el periodo.
 */
export function timeBlock(world: GameWorld, onSpecies: (id: SpeciesId) => void): HTMLElement {
  const sec = section(t('ui.time.title'), 'timer')
  sec.dataset['anchor'] = 'time'
  sec.append(el('div', 'tb-small tb-muted', t('ui.time.hint')))
  at ??= busiest()
  const counts = crowd(BARS)
  const top = Math.max(1, ...counts)
  const box = el('div', 'tb-line')
  const chart = el('div', 'tb-line-bars')
  chart.setAttribute('aria-hidden', 'true')
  const bars = counts.map((n, i) => {
    const b = el('span', `tb-time-seg ${periodAt(timeAt((i + 0.5) / BARS))}`)
    b.style.height = `${n === 0 ? 4 : 12 + (88 * n) / top}%`
    chart.append(b)
    return b
  })
  const input = el('input', 'tb-line-range')
  input.type = 'range'
  input.min = '0'
  input.max = '1000'
  input.step = '1'
  input.value = String(Math.round(timeSpot(at) * 1000))
  input.dataset['interactive'] = ''
  input.setAttribute('aria-label', t('ui.time.title'))
  box.append(chart, input)
  const ends = el('div', 'tb-time-ends tb-muted')
  ends.append(el('span', '', t('ui.real.start', { n: TIME_FROM })), el('span', '', t('ui.real.start', { n: TIME_TO })))
  const now = el('div', 'tb-strong')
  const count = el('div', 'tb-small')
  const faces = el('div')
  const flora = el('div', 'tb-row tb-wrap tb-small')
  sec.append(box, ends, now, count, faces, flora)

  let last = ''
  const paint = (): void => {
    const ma = at ?? TIME_TO
    const text = t('ui.time.at', { n: ma, period: periodText(periodAt(ma)) })
    setText(now, text)
    input.setAttribute('aria-valuetext', text)
    const spot = timeSpot(ma) * BARS
    bars.forEach((b, i) => b.classList.toggle('on', i === Math.min(BARS - 1, Math.floor(spot))))
    const alive = aliveAt(ma)
    const plants = plantsAt(ma)
    setText(count, t('ui.time.count', { n: alive.length, total: SPECIES_IDS.length }))
    // Solo se rehace la rejilla cuando cambia quién vivía: al deslizar no parpadea.
    const key = `${alive.join()}|${plants.join()}`
    if (key === last) return
    last = key
    faces.replaceChildren(speciesFaces(world, alive, onSpecies))
    flora.replaceChildren()
    flora.hidden = plants.length === 0
    if (plants.length > 0) flora.append(el('span', 'tb-muted', t('ui.time.plants')), ...plants.map((p) => plantFace(p)))
  }
  input.addEventListener('input', () => {
    at = timeAt(Number(input.value) / 1000)
    paint()
  })
  paint()
  return sec
}
