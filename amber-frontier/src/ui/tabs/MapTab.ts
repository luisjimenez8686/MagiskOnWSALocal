import { t, type TranslationKey } from '../../i18n'
import { EXPEDITION } from '../../game/config'
import { isBiomeUnlocked } from '../../game/ExpeditionSystem'
import { BIOME_IDS, BIOMES, isPlayableBiome, type BiomeId } from '../../game/world/biomes'
import type { IconId } from '../../render/IconArt'
import { bar, button, el, section, setText } from '../dom'
import { iconImg } from '../../render/IconArt'
import type { TabRender } from '../types'

const BIOME_ICON: Readonly<Record<BiomeId, IconId>> = {
  fern_valley: 'biome_fern',
  amber_canyon: 'biome_canyon',
  tar_marsh: 'biome_soon',
  frost_plateau: 'biome_soon',
  coral_lagoon: 'biome_lagoon',
  ash_peaks: 'biome_soon',
}

const WEATHER_ICON: Readonly<Record<string, IconId>> = { clear: 'sun', rain: 'rain', fog: 'fog', ash: 'ash' }

/** Mapa: progreso de la expedición en curso y selección de bioma. */
export const renderMapTab: TabRender = (root, { world }) => {
  const exp = world.expedition
  const status = section(t('ui.map.current'), 'expedition')
  const stageLine = el('div', 'tb-row')
  const stageBar = bar('#f59e0b')
  const info = el('div', 'tb-row tb-muted')
  const weatherIcon = el('span')
  status.append(stageLine, stageBar.root, info, weatherIcon)
  root.append(status)

  const list = section(t('ui.map.biomes'), 'map')
  for (const id of BIOME_IDS) {
    const b = BIOMES[id]
    const row = el('div', 'tb-card')
    row.append(iconImg(BIOME_ICON[id], 'tb-icon-lg'))
    const body = el('div', 'tb-grow')
    body.append(el('div', 'tb-strong', b.name), el('div', 'tb-muted tb-small', b.blurb))
    row.append(body)
    if (!isPlayableBiome(id)) {
      row.classList.add('locked')
      row.append(el('span', 'tb-tag', t('ui.map.soon')))
    } else if (!isBiomeUnlocked(exp.state, id)) {
      row.classList.add('locked')
      row.append(iconImg('lock_closed'), el('span', 'tb-tag', t('ui.map.unlockAfter', { n: b.unlockExpeditions })))
    } else if (exp.biome === id) {
      row.append(el('span', 'tb-tag active', t('ui.map.here')))
    } else {
      row.append(button(t('ui.map.go'), () => world.setBiome(id), 'expedition'))
    }
    list.append(row)
  }
  root.append(list)

  let lastWeather = ''
  return () => {
    const s = exp.state
    setText(stageLine, t('ui.map.stage', { biome: BIOMES[s.biome].name, stage: s.stage, total: EXPEDITION.stages, level: exp.level }))
    stageBar.set(s.eventsDone / EXPEDITION.eventsPerStage)
    setText(info, t('ui.map.info', { rescues: s.rescues, phase: t(`phase.${world.dayNight.phase}` as TranslationKey) }))
    const w = world.weather.kind
    if (w !== lastWeather) {
      lastWeather = w
      weatherIcon.replaceChildren(iconImg(WEATHER_ICON[w] ?? 'sun'), document.createTextNode(t(`ui.weather.${w}` as TranslationKey)))
    }
  }
}
