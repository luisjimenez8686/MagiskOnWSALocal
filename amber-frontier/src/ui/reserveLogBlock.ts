import type { GameWorld } from '../game/GameWorld'
import { isBiome, type LogEntry, type LogKind } from '../game/ReserveLogSystem'
import { isSpeciesId, SPECIES } from '../game/speciesCatalog'
import { getLocale, LOCALE_INFO, t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { button, el, section } from './dom'
import { dinoPortraitUrl, portraitImg, trophyUrl } from './portraits'

/** Hitos a la vista antes de desplegar el resto. */
const SHORT = 6
const ICON: Readonly<Partial<Record<LogKind, IconId>>> = { rescue: 'heart', hatch: 'egg', contained: 'shield', crystal: 'resonance', wonder: 'eye', apex: 'target', clades: 'clade', mineDeep: 'mine', skyTop: 'heli', allWonders: 'map', epilogue: 'scroll', reserve: 'crest' }
let open = false

function picture(e: LogEntry): HTMLElement {
  if (isSpeciesId(e.ref)) return portraitImg(dinoPortraitUrl(e.ref, false), 'tb-portrait log-face')
  if (e.kind === 'inspectS') return portraitImg(trophyUrl('S', true), 'log-face')
  const box = el('span', 'log-face log-icon')
  box.append(iconImg(ICON[e.kind] ?? 'album'))
  return box
}

function title(e: LogEntry): string {
  const name = isSpeciesId(e.ref) ? SPECIES[e.ref].name : isBiome(e.ref) ? t(`biome.${e.ref}.name`) : ''
  const what = t(`log.${e.kind}`, { n: e.ref })
  return name ? t('ui.log.with', { what, name }) : what
}

/** (L5·7) Bitácora de la Reserva: los hitos de la partida, del más reciente al más antiguo. */
export function reserveLogBlock(world: GameWorld): HTMLElement {
  const sec = section(t('ui.log.title', { n: world.reserveLog.list.length }), 'scroll')
  sec.dataset['anchor'] = 'logbook'
  const list = world.reserveLog.newest()
  if (list.length === 0) {
    sec.append(el('div', 'tb-small tb-muted', t('ui.log.empty')))
    return sec
  }
  const fmt = new Intl.DateTimeFormat(LOCALE_INFO[getLocale()].htmlLang, { day: 'numeric', month: 'long', year: 'numeric' })
  const box = el('ol', 'log-list')
  const paint = (): void => {
    box.replaceChildren()
    for (const e of open ? list : list.slice(0, SHORT)) {
      const row = el('li', 'log-row')
      const text = el('div', 'tb-col')
      const when = el('time', 'tb-small tb-muted')
      if (e.day) {
        when.dateTime = e.day
        when.textContent = fmt.format(new Date(`${e.day}T12:00:00`))
      } else when.textContent = t('ui.log.before')
      text.append(el('div', 'tb-small tb-strong', title(e)), when)
      row.append(picture(e), text)
      box.append(row)
    }
  }
  paint()
  sec.append(box)
  if (list.length > SHORT) {
    const label = (): string => (open ? t('ui.log.less') : t('ui.log.more', { n: list.length - SHORT }))
    const more = button(label(), () => {
      open = !open
      more.textContent = label()
      paint()
    })
    sec.append(more)
  }
  return sec
}
