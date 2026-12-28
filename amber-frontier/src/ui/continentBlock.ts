import { CONTINENT } from '../game/config'
import { continentNeed, CONTINENT_SPECIES } from '../game/continents'
import { demoSpeciesAllowed } from '../game/demo'
import type { GameWorld } from '../game/GameWorld'
import type { SpeciesId } from '../game/speciesCatalog'
import { CONTINENT_IDS, type ContinentId } from '../game/worldMap'
import { t } from '../i18n'
import { bar, el, section, tip } from './dom'
import { continentMapUrl, continentMedalUrl, portraitImg } from './portraits'
import { speciesFaces } from './speciesFaces'

/** Continente desplegado; sobrevive a las reconstrucciones de la pestaña. */
let open: ContinentId | null = null
const RANK_BAR = ['#7fa39a', '#c07a45', '#c3d0da', '#fbbf24'] as const

/** (L5·56) Mapa de descubrimientos: cada continente se enciende con lo que se conoce de él, y cada escalón da Medallas. */
export function continentBlock(world: GameWorld, onSpecies: (id: SpeciesId) => void): HTMLElement {
  const sec = section(t('ui.cont.title'), 'map')
  sec.dataset['anchor'] = 'continents'
  const [a, b, c] = CONTINENT.steps.map((s) => Math.round(s * 100))
  sec.append(el('div', 'tb-small tb-muted', t('ui.cont.hint', { a: a ?? 0, b: b ?? 0, c: c ?? 0 })))
  const views = CONTINENT_IDS.map((id) => ({ id, ...world.continent(id) })).filter((v) => v.total > 0)
  const map = portraitImg(continentMapUrl(CONTINENT_IDS.map((id) => {
    const v = world.continent(id)
    return [v.total > 0 ? v.seen / v.total : 0, v.rank] as const
  })), 'tb-lamina tb-world')
  map.alt = views.map((v) => `${t(`continent.${v.id}`)}: ${v.seen}/${v.total}`).join(', ')
  sec.append(map)
  const lists = new Map<ContinentId, { row: HTMLButtonElement; body: HTMLElement }>()
  const paint = (): void => {
    for (const [id, l] of lists) {
      const on = open === id
      l.row.classList.toggle('active', on)
      l.row.setAttribute('aria-expanded', String(on))
      l.body.hidden = !on
      if (on && l.body.childElementCount === 0) l.body.append(speciesFaces(world, CONTINENT_SPECIES[id].filter(demoSpeciesAllowed), onSpecies))
    }
  }
  for (const v of views) {
    const row = el('button', 'tb-btn tb-cont')
    row.type = 'button'
    row.dataset['interactive'] = ''
    const text = el('span', 'tb-grow tb-cont-text')
    const line = el('span', 'tb-row')
    line.append(el('span', 'tb-strong tb-grow', t(`continent.${v.id}`)), el('span', '', `${v.seen}/${v.total}`))
    const track = bar(RANK_BAR[v.rank] ?? RANK_BAR[0])
    track.set(v.seen / v.total)
    const next = v.rank + 1
    const need = v.rank >= CONTINENT.steps.length ? 0 : continentNeed(v.total, next) - v.seen
    text.append(line, track.root, el('span', 'tb-small tb-muted', need > 0 ? t('ui.cont.next', { rank: t(`continent.rank.${next as 1 | 2 | 3}`), n: need }) : t('ui.cont.done')))
    const medal = portraitImg(continentMedalUrl(v.rank), 'tb-medal')
    if (v.rank > 0) tip(medal, t(`continent.rank.${v.rank as 1 | 2 | 3}`))
    row.append(medal, text)
    row.addEventListener('click', (ev) => {
      ev.stopPropagation()
      open = open === v.id ? null : v.id
      paint()
    })
    const body = el('div', 'tb-col')
    lists.set(v.id, { row, body })
    sec.append(row, body)
  }
  paint()
  return sec
}
