import { t, type TranslationKey } from '../../i18n'
import { ACHIEVEMENT_IDS, achievementName, achievementText } from '../../game/progression/AchievementSystem'
import { dietName, rarityName, RARITY_COLOR, SPECIES, SPECIES_IDS } from '../../game/speciesCatalog'
import { iconImg } from '../../render/IconArt'
import { el, section } from '../dom'
import { dinoPortraitUrl, portraitImg } from '../portraits'
import type { TabRender } from '../types'

/** Álbum: fichas de especies (fotos, mejor momento, dato) y logros. Se reconstruye con el progreso. */
export const renderAlbumTab: TabRender = (root, { world }) => {
  const album = world.album.state
  const head = section(t('ui.album.title', { seen: world.album.seenCount, total: SPECIES_IDS.length }), 'album')
  head.append(el('div', 'tb-small tb-muted', t('ui.album.photos', { n: album.totalPhotos })))
  root.append(head)
  for (const id of SPECIES_IDS) {
    const def = SPECIES[id]
    const entry = album.entries[id]
    const card = el('div', entry.seen ? 'tb-card' : 'tb-card locked')
    card.append(portraitImg(dinoPortraitUrl(id, false), entry.seen ? 'tb-portrait-dino' : 'tb-portrait-dino unknown'))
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
    } else {
      body.append(el('div', 'tb-strong', t('ui.album.unknown')), el('div', 'tb-small tb-muted', t('ui.album.unknownHint')))
    }
    card.append(body)
    if (entry.photos > 0) card.append(iconImg('camera'))
    root.append(card)
  }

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
