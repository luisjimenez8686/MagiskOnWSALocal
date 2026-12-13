import { t, type TranslationKey } from '../../i18n'
import { ACHIEVEMENT_IDS, achievementName, achievementText } from '../../game/progression/AchievementSystem'
import { dietName, rarityName, RARITY_COLOR, SPECIES, SPECIES_IDS, type SpeciesId } from '../../game/speciesCatalog'
import { iconImg } from '../../render/IconArt'
import { UNLOCK } from '../../game/config'
import { masteryRank, unlockDefeats } from '../../game/combat/Combat'
import { bar, el, section } from '../dom'
import { dinoPortraitUrl, portraitImg } from '../portraits'
import type { TabRender } from '../types'

/** Ficha abierta; sobrevive a las reconstrucciones de la pestaña (foto nueva, rescate...). */
let remembered: SpeciesId | null = null

/**
 * Álbum: cuadrícula de retratos de las 33 especies; al tocar una se muestra su ficha (fotos, mejor
 * momento, dato) encima de la cuadrícula. Después, los logros. Se reconstruye con el progreso.
 */
export const renderAlbumTab: TabRender = (root, { world }) => {
  const album = world.album.state
  const head = section(t('ui.album.title', { seen: world.album.seenCount, total: SPECIES_IDS.length }), 'album')
  head.append(el('div', 'tb-small tb-muted', t('ui.album.photos', { n: album.totalPhotos })))
  const detail = el('div', 'tb-card')
  head.append(detail)
  const grid = el('div', 'tb-grid')
  head.append(grid)
  root.append(head)

  const tiles = new Map<SpeciesId, HTMLButtonElement>()
  let selected: SpeciesId | null = null

  const showDetail = (id: SpeciesId | null): void => {
    if (selected) tiles.get(selected)?.classList.remove('active')
    selected = id
    remembered = id
    detail.replaceChildren()
    if (id === null) {
      detail.append(el('div', 'tb-small tb-muted', t('ui.album.tapHint')))
      return
    }
    tiles.get(id)?.classList.add('active')
    const def = SPECIES[id]
    const entry = album.entries[id]
    detail.append(portraitImg(dinoPortraitUrl(id, false), entry.seen ? 'tb-portrait-dino' : 'tb-portrait-dino unknown'))
    const body = el('div', 'tb-grow tb-col')
    if (entry.seen) {
      const name = el('div', 'tb-strong', def.name)
      name.style.color = RARITY_COLOR[def.rarity]
      body.append(
        name,
        el('div', 'tb-small tb-muted', `${rarityName(def.rarity)} · ${dietName(def.diet)}`),
        el('div', 'tb-small', t('ui.album.entry', {
          photos: entry.photos, best: Math.round(entry.bestPhoto),
          moment: t(`ui.moment.${entry.bestMoment}` as TranslationKey), rescued: entry.rescued, hatched: entry.hatched,
        })),
        el('div', 'tb-small tb-fact', def.fact),
      )
      body.append(defeatsBlock(id, entry.defeats, world.park.enclosure(id) !== undefined))
    } else {
      body.append(el('div', 'tb-strong', t('ui.album.unknown')), el('div', 'tb-small tb-muted', t('ui.album.unknownHint')))
      body.append(defeatsBlock(id, entry.defeats, false))
    }
    detail.append(body)
  }

  for (const id of SPECIES_IDS) {
    const entry = album.entries[id]
    const tile = el('button', entry.seen ? 'tb-tile' : 'tb-tile locked')
    tile.type = 'button'
    tile.setAttribute('data-interactive', '')
    tile.title = entry.seen ? SPECIES[id].name : t('ui.album.unknown')
    tile.style.borderColor = entry.seen ? RARITY_COLOR[SPECIES[id].rarity] : ''
    tile.append(portraitImg(dinoPortraitUrl(id, false), entry.seen ? 'tb-tile-img' : 'tb-tile-img unknown'))
    if (entry.photos > 0) tile.append(iconImg('camera'))
    tile.addEventListener('click', (ev) => {
      ev.stopPropagation()
      showDetail(selected === id ? null : id)
    })
    tiles.set(id, tile)
    grid.append(tile)
  }
  showDetail(remembered)

  const ach = section(t('ui.album.achievements', { n: world.achievements.unlocked.size, total: ACHIEVEMENT_IDS.length }), 'trophy')
  for (const id of ACHIEVEMENT_IDS) {
    const got = world.achievements.unlocked.has(id)
    const row = el('div', got ? 'tb-ach' : 'tb-ach locked')
    row.append(iconImg(got ? 'trophy' : 'lock_closed'))
    const body = el('div', 'tb-grow')
    body.append(el('div', 'tb-strong tb-small', achievementName(id)), el('div', 'tb-small tb-muted', achievementText(id)))
    row.append(body)
    ach.append(row)
  }
  root.append(ach)
  return () => {}
}

/** Bajas y barra de desbloqueo (`Sometidos: 8 / 12`) o rango de Maestría tras desbloquear. */
function defeatsBlock(id: SpeciesId, defeats: number, unlocked: boolean): HTMLDivElement {
  const box = el('div', 'tb-col')
  const need = unlockDefeats(id)
  const line = el('div', 'tb-small tb-strong')
  const b = bar(unlocked ? '#fbbf24' : '#a3e635')
  if (!unlocked && defeats < need) {
    line.textContent = t('combat.defeats', { n: defeats, need })
    b.set(defeats / need)
  } else {
    const r = masteryRank(defeats)
    const next = UNLOCK.mastery[r]
    line.textContent = r > 0 ? t('combat.masteryRank', { r: ['I', 'II', 'III'][r - 1] ?? String(r), n: defeats }) : t('combat.masteryNone', { n: defeats, next: next ?? defeats })
    b.set(next === undefined ? 1 : defeats / next)
  }
  box.append(line, b.root)
  return box
}
