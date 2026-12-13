import { t, type TranslationKey } from '../../i18n'
import { COMBAT, REPUTATION } from '../../game/config'
import { apexOf } from '../../game/combat/Combat'
import { SPECIES } from '../../game/speciesCatalog'
import { BAIT_IDS, isBiomeUnlocked } from '../../game/ExpeditionSystem'
import { formatNumber } from '../../game/format'
import { BIOME_IDS, BIOMES, isPlayableBiome, type BiomeId } from '../../game/world/biomes'
import type { IconId } from '../../render/IconArt'
import { bar, button, el, section, setDisabled, setText } from '../dom'
import { iconImg } from '../../render/IconArt'
import type { TabRender } from '../types'

const BIOME_ICON: Readonly<Record<BiomeId, IconId>> = {
  fern_valley: 'biome_fern',
  amber_canyon: 'biome_canyon',
  tar_marsh: 'biome_marsh',
  frost_plateau: 'biome_boreal',
  coral_lagoon: 'biome_lagoon',
  ash_peaks: 'biome_caldera',
}

const WEATHER_ICON: Readonly<Record<string, IconId>> = { clear: 'sun', rain: 'rain', storm: 'storm', fog: 'fog', ash: 'ash', aurora: 'aurora' }

/** Mapa: progreso de la expedición en curso y selección de bioma. */
export const renderMapTab: TabRender = (root, { world }) => {
  const exp = world.expedition
  const status = section(t('ui.map.current'), 'expedition')
  const stageLine = el('div', 'tb-row')
  const stageBar = bar('#f59e0b')
  const info = el('div', 'tb-row tb-muted')
  const weatherIcon = el('span')
  const radarLine = el('div', 'tb-small')
  const radarBar = bar('#c084fc')
  const clueLine = el('div', 'tb-small tb-muted')
  const worldLine = el('div', 'tb-small tb-strong')
  const powerLine = el('div', 'tb-small tb-strong')
  const powerBar = bar('#a3e635')
  const apexLine = el('div', 'tb-small tb-muted')
  status.append(stageLine, stageBar.root, powerLine, powerBar.root, apexLine, info, weatherIcon, radarLine, radarBar.root, clueLine, worldLine)
  root.append(status)

  // (3) Cebo: uno por expedición.
  const baitSec = section(t('ui.map.bait'), 'dna')
  const baitInfo = el('div', 'tb-small tb-muted')
  baitSec.append(baitInfo)
  const baitBtns: HTMLButtonElement[] = []
  const baitTexts: Text[] = []
  for (const b of BAIT_IDS) {
    const row = el('div', 'tb-row tb-small')
    const label = el('span', 'tb-grow')
    label.append(el('span', 'tb-strong', t(`bait.${b}.name` as TranslationKey)), document.createTextNode(` · ${t(`bait.${b}.text` as TranslationKey)}`))
    const btn = button('', () => world.setBait(b), 'funds')
    const txt = document.createTextNode('')
    btn.append(txt)
    baitBtns.push(btn)
    baitTexts.push(txt)
    row.append(label, btn)
    baitSec.append(row)
  }
  root.append(baitSec)

  const list = section(t('ui.map.biomes'), 'map')
  const biomeLines: { id: BiomeId; node: HTMLDivElement }[] = []
  for (const id of BIOME_IDS) {
    const b = BIOMES[id]
    const row = el('div', 'tb-card')
    row.append(iconImg(BIOME_ICON[id], 'tb-icon-lg'))
    const body = el('div', 'tb-grow')
    body.append(el('div', 'tb-strong', b.name), el('div', 'tb-muted tb-small', b.blurb))
    if (isPlayableBiome(id)) {
      const line = el('div', 'tb-small')
      body.append(line)
      biomeLines.push({ id, node: line })
    }
    row.append(body)
    if (!isPlayableBiome(id)) {
      row.classList.add('locked')
      row.append(el('span', 'tb-tag', t('ui.map.soon')))
    } else if (!isBiomeUnlocked(exp.state, id, world.stars)) {
      row.classList.add('locked')
      const tag = t('ui.map.unlockAfter', { n: b.unlockExpeditions }) + (id === 'coral_lagoon' ? ` ${t('ui.map.unlockStars', { n: REPUTATION.lagoonStars })}` : '')
      row.append(iconImg('lock_closed'), el('span', 'tb-tag', tag))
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
    setText(stageLine, `${BIOMES[s.biome].name} · ${t('hud.wave', { level: exp.level, wave: s.stage, waves: COMBAT.waves })}`)
    stageBar.set((s.stage - 1 + s.eventsDone / Math.max(1, exp.queueLen)) / COMBAT.waves)
    const power = world.squadPower
    const rec = world.recommended()
    setText(powerLine, `${t('combat.powerTitle')}: ${t('combat.power', { p: formatNumber(power), r: formatNumber(rec) })}`)
    powerBar.set(power / Math.max(1, rec))
    powerLine.classList.toggle('tb-warn', power < rec)
    setText(apexLine, `${t('combat.apex', { name: SPECIES[apexOf(s.biome, exp.level)].name })} · ${t('combat.mastery.clears', { n: s.clears, max: COMBAT.clearsToAdvance })}`)
    for (const bl of biomeLines) {
      if (!isPlayableBiome(bl.id)) continue
      const lv = s.level[bl.id]
      setText(bl.node, `${t('combat.level', { n: lv })} · ${t('combat.power', { p: formatNumber(power), r: formatNumber(world.recommended(bl.id)) })} · ${t('combat.apex', { name: SPECIES[apexOf(bl.id, lv)].name })}`)
    }
    setText(info, t('ui.map.info', { rescues: s.rescues, phase: t(`phase.${world.dayNight.phase}` as TranslationKey) }))
    setText(radarLine, s.revealed ? t('ui.map.revealed') : t('ui.map.radar', { n: Math.round(s.radar) }))
    radarBar.set(s.revealed ? 1 : s.radar / 100)
    setText(clueLine, t('ui.map.clues', { n: s.cluesFound, e: s.escapes }))
    const we = world.worldEvents.event
    worldLine.hidden = !we.active
    if (we.active) setText(worldLine, t('ui.map.world', { name: t(`world.${we.kind}.name` as TranslationKey) }))
    const bait = s.bait
    setText(baitInfo, bait ? t('ui.map.baitActive', { name: t(`bait.${bait}.name` as TranslationKey) }) : t('ui.map.baitCost', { n: formatNumber(world.baitCost()) }))
    const cost = formatNumber(world.baitCost())
    BAIT_IDS.forEach((b, i) => {
      const btn = baitBtns[i]
      const txt = baitTexts[i]
      if (!btn || !txt) return
      const label = bait === b ? t('ui.map.here') : cost
      if (txt.data !== label) txt.data = label
      btn.classList.toggle('active', bait === b)
      setDisabled(btn, bait !== null || world.funds < world.baitCost())
    })
    const w = world.weather.kind
    if (w !== lastWeather) {
      lastWeather = w
      weatherIcon.replaceChildren(iconImg(WEATHER_ICON[w] ?? 'sun'), document.createTextNode(t(`ui.weather.${w}` as TranslationKey)))
    }
  }
}
