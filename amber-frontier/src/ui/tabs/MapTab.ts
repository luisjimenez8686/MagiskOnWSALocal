import { t, type TranslationKey } from '../../i18n'
import { ATLAS, COMBAT, ENDGAME, REPUTATION, TRAVERSE } from '../../game/config'
import { clock, weeklyReward } from '../../game/endgame/Endgame'
import { CHAPTERS, DECISIONS, NOTES, parseSectorCode, SECTORS, sectorCodeText, seededSector } from '../../game/world/AtlasSystem'
import { currentLeg, TRAVERSE_WAVES } from '../../game/world/Traverse'
import { isleAt, MAP_H, MAP_W, MapArt } from '../../render/MapArt'
import { apexOf } from '../../game/combat/Combat'
import { SPECIES } from '../../game/speciesCatalog'
import { BAIT_IDS, isBiomeUnlocked } from '../../game/ExpeditionSystem'
import { formatNumber } from '../../game/format'
import { pieceName, specialistName } from '../../game/SpecialistSystem'
import { BIOME_IDS, BIOMES, isOuterBiome, isPlayableBiome, type BiomeId } from '../../game/world/biomes'
import type { IconId } from '../../render/IconArt'
import { bar, button, copyText, el, section, setDisabled, setLabel, setText, toggle } from '../dom'
import { iconImg } from '../../render/IconArt'
import { destBlock } from '../destBlock'
import { nextBlock } from '../nextBlock'
import { doctorPortraitUrl, portraitImg } from '../portraits'
import type { TabRender } from '../types'

/** Un solo mapa horneado para toda la sesión. */
const mapArt = new MapArt()

const BIOME_ICON: Readonly<Record<BiomeId, IconId>> = {
  fern_valley: 'biome_fern',
  amber_canyon: 'biome_canyon',
  tar_marsh: 'biome_marsh',
  frost_plateau: 'biome_boreal',
  coral_lagoon: 'biome_lagoon',
  ash_peaks: 'biome_caldera',
  geothermal_rift: 'biome_rift',
  ochre_dunes: 'biome_dunes', primordial_canopy: 'biome_canopy', magnolia_vale: 'biome_magnolia', permian_basin: 'biome_permian', mirror_salt: 'biome_salt',
}

const WEATHER_ICON: Readonly<Record<string, IconId>> = { clear: 'sun', rain: 'rain', storm: 'storm', fog: 'fog', ash: 'ash', aurora: 'aurora', sandstorm: 'sandstorm', spores: 'spores', mineral: 'mineral', eclipse: 'eclipse' }

/** Mapa: progreso de la expedición en curso y selección de bioma. */
export const renderMapTab: TabRender = (outer, ctx) => {
  // (F4) Tres vistas: Expedición (lo de siempre), Archipiélago (mapa, campamentos, sector) y Crónica.
  const views: { id: MapView; label: TranslationKey }[] = [
    { id: 'expedition', label: 'ui.map.view.expedition' },
    { id: 'atlas', label: 'ui.map.view.atlas' },
    { id: 'chronicle', label: 'ui.map.view.chronicle' },
  ]
  const bar0 = el('div', 'tb-choice')
  const panes: Record<MapView, HTMLDivElement> = { expedition: el('div'), atlas: el('div'), chronicle: el('div') }
  const btns: HTMLButtonElement[] = []
  const show = (v: MapView): void => {
    currentView = v
    views.forEach((x, i) => btns[i]?.classList.toggle('active', x.id === v))
    for (const k of MAP_VIEWS) panes[k].hidden = k !== v
  }
  for (const v of views) btns.push(button(t(v.label), () => show(v.id)))
  bar0.append(...btns)
  outer.append(bar0, panes.expedition, panes.atlas, panes.chronicle)
  const upExp = renderExpeditionPane(panes.expedition, ctx)
  const upAtlas = renderAtlasPane(panes.atlas, ctx)
  const upChron = renderChroniclePane(panes.chronicle, ctx)
  show(currentView)
  return () => {
    if (currentView === 'expedition') upExp()
    else if (currentView === 'atlas') upAtlas()
    else upChron()
  }
}

type MapView = 'expedition' | 'atlas' | 'chronicle'
const MAP_VIEWS: readonly MapView[] = ['expedition', 'atlas', 'chronicle']
/** La vista elegida se recuerda mientras la app está abierta. */
let currentView: MapView = 'expedition'

/** (L4·10) El registro se recuerda abierto o cerrado. */
let reportOpen = false

const renderExpeditionPane: TabRender = (root, { world, actions }) => {
  const exp = world.expedition
  const steps = nextBlock(world, actions)
  root.append(steps.root)
  const status = section(t('ui.map.current'), 'expedition')
  const stageLine = el('div', 'tb-row')
  const stageBar = bar('#f59e0b')
  const info = el('div', 'tb-row tb-muted')
  const weatherIcon = el('div', 'tb-row')
  const radarLine = el('div', 'tb-small')
  const radarBar = bar('#c084fc')
  const clueLine = el('div', 'tb-small tb-muted')
  const worldLine = el('div', 'tb-small tb-strong')
  const powerLine = el('div', 'tb-small tb-strong')
  const powerBar = bar('#a3e635')
  const apexLine = el('div', 'tb-small tb-muted')
  // (Extra·2) Preparación para el nivel siguiente y elección a mano entre los conquistados.
  const readyLine = el('div', 'tb-small')
  const readyBar = bar('#38bdf8')
  const lvDown = button('\u2212', () => world.stepLevel(-1), undefined, 'tb-step')
  const lvUp = button('+', () => world.stepLevel(1), undefined, 'tb-step')
  lvDown.title = t('ui.map.levelDown')
  lvUp.title = t('ui.map.levelUp')
  const lvText = el('span', 'tb-strong')
  const lvBest = el('span', 'tb-small tb-muted')
  const lvRow = el('div', 'tb-row')
  lvRow.append(lvDown, lvText, lvUp, lvBest)
  const auto = toggle(t('hud.autoLvlTip'), exp.state.autoAdvance, (v) => world.setAutoAdvance(v))
  status.append(stageLine, stageBar.root, powerLine, powerBar.root, apexLine, readyLine, readyBar.root, lvRow, auto, info, weatherIcon, radarLine, radarBar.root, clueLine, worldLine)
  root.append(status)
  const dest = destBlock(world)
  root.append(dest.root)

  // (L3·25) Expedición Semanal del Archipiélago: 2 modificadores fijos por semana y 3 premios.
  const wk = section(t('ui.weekly.title'), 'calendar')
  const wkMods = el('div', 'tb-row tb-wrap')
  const wkModEls = [el('span', 'tb-tag tb-mod'), el('span', 'tb-tag tb-mod')] as const
  wkMods.append(...wkModEls)
  const wkFx = el('div', 'tb-small tb-muted')
  const wkIsle = el('div', 'tb-small')
  const wkTiers = el('div', 'tb-row tb-small tb-tiers')
  const tierEls: HTMLSpanElement[] = []
  for (let k = 1; k <= ENDGAME.weeklyTiers; k++) {
    const r = weeklyReward(k)
    const tier = el('span', 'tb-tier', t('ui.weekly.tier', { n: k, m: r.medals, f: r.fossils, a: r.amber }))
    tierEls.push(tier)
    wkTiers.append(tier)
  }
  const wkState = el('div', 'tb-small tb-strong')
  const wkBtn = button('', () => (world.endgame.weekly.active ? world.stopWeekly() : world.startWeekly()), 'calendar')
  const wkLock = el('div', 'tb-small tb-muted', t('ui.weekly.locked', { n: ENDGAME.weeklyMinRuns }))
  wk.append(wkMods, wkFx, wkIsle, wkTiers, wkState, wkBtn, wkLock)
  root.append(wk)
  let lastWk = ''

  // (L4·30) Travesía del Archipiélago: tres islas encadenadas, 18 oleadas y prima al final.
  const tv = section(t('ui.traverse.title'), 'traverse')
  const tvHint = el('div', 'tb-small tb-muted', t('ui.traverse.hint', { w: TRAVERSE_WAVES, p: Math.round(TRAVERSE.bonus * 100) }))
  const tvLegs = el('div', 'tb-row tb-wrap tb-small')
  const tvLegEls: HTMLSpanElement[] = []
  for (let k = 0; k < TRAVERSE.legs; k++) {
    const s = el('span', 'tb-tier')
    tvLegEls.push(s)
    tvLegs.append(s)
  }
  const tvState = el('div', 'tb-small tb-strong')
  const tvBar = bar('#67e8f9')
  const tvGains = el('div', 'tb-small tb-muted')
  const tvBtn = button('', () => (world.endgame.traverse.active ? world.stopTraverse() : world.startTraverse()), 'traverse')
  tv.append(tvHint, tvLegs, tvState, tvBar.root, tvGains, tvBtn)
  root.append(tv)
  const paintTraverse = (): void => {
    const s = world.endgame.traverse
    const ok = world.traverseAvailable
    tvLegs.hidden = tvBar.root.hidden = tvGains.hidden = !s.active
    if (s.active) {
      tvLegEls.forEach((e, k) => {
        const b = s.legs[k]
        setText(e, b === undefined ? '' : `${k + 1}. ${BIOMES[b].name}`)
        e.classList.toggle('done', k < s.leg)
      })
      const here = currentLeg(s)
      setText(tvState, t('ui.traverse.progress', { n: Math.min(TRAVERSE_WAVES, world.traverseWaves + 1), max: TRAVERSE_WAVES, leg: here === null ? '' : BIOMES[here].name }))
      tvBar.set(world.traverseWaves / TRAVERSE_WAVES)
      setText(tvGains, t('ui.traverse.gains', { f: formatNumber(s.funds), x: formatNumber(s.xp), b: formatNumber(Math.round(s.funds * TRAVERSE.bonus)) }))
    } else setText(tvState, ok ? t('ui.traverse.runs', { n: s.runs }) : t('ui.traverse.need', { n: TRAVERSE.legs, h: world.openIsles }))
    setLabel(tvBtn, t(s.active ? 'ui.traverse.stop' : 'ui.traverse.start'))
    setDisabled(tvBtn, !s.active && !ok)
    tv.classList.toggle('tb-weekly-on', s.active)
  }
  paintTraverse()

  // (L4·10) Registro Táctico de la última expedición (4 líneas, plegable).
  const rep = section(t('ui.report.title'), 'scroll')
  const repBtn = button('', () => {
    reportOpen = !reportOpen
    paintReport()
  })
  const repBody = el('div', 'tb-col tb-small')
  const repLines = [el('div', 'tb-strong'), el('div'), el('div'), el('div')] as const
  repBody.append(...repLines)
  rep.append(repBtn, repBody)
  root.append(rep)
  function paintReport(): void {
    setText(repBtn, t(reportOpen ? 'ui.report.hide' : 'ui.report.show'))
    repBody.hidden = !reportOpen
    if (!reportOpen) return
    const r = exp.state.report
    if (r === null) {
      setText(repLines[0], t('ui.report.none'))
      for (const i of [1, 2, 3] as const) setText(repLines[i], '')
      return
    }
    setText(repLines[0], t(r.won ? 'ui.report.won' : 'ui.report.lost', { biome: BIOMES[r.biome].name, level: r.level, time: clock(r.seconds), downs: r.downs }))
    setText(repLines[1], t('ui.report.pulse', { pulse: t(`pulse.${r.pulse}`), share: r.share, weak: r.weak }))
    setText(repLines[2], t('ui.report.mitigated', { n: formatNumber(r.mitigated) }))
    setText(repLines[3], r.tip === null ? t('ui.report.maxed') : t('ui.report.tip', { who: specialistName(r.tip.id), gear: pieceName(r.tip.id, world.team.member(r.tip.id), r.tip.slot, true) }))
  }
  paintReport()

  // (3) Cebo: uno por expedición.
  const baitSec = section(t('ui.map.bait'), 'dna')
  const baitInfo = el('div', 'tb-small tb-muted')
  baitSec.append(baitInfo)
  const baitBtns: HTMLButtonElement[] = []
  const baitTexts: Text[] = []
  for (const b of BAIT_IDS) {
    const row = el('div', 'tb-row tb-small')
    const label = el('span', 'tb-grow')
    label.append(el('span', 'tb-strong', t(`bait.${b}.name`)), document.createTextNode(` · ${t(`bait.${b}.text`)}`))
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
    // (L4·29) Fenómeno nocturno de las islas exteriores.
    if (isOuterBiome(id)) body.append(el('div', 'tb-small tb-muted', `${t('ui.map.night', { name: t(`night.${id}.name`) })} · ${t(`night.${id}.fx`)}`))
    if (isPlayableBiome(id)) {
      const line = el('div', 'tb-small')
      body.append(line)
      biomeLines.push({ id, node: line })
    }
    row.append(body)
    if (!isPlayableBiome(id)) {
      row.classList.add('locked')
      row.append(el('span', 'tb-tag', t('ui.map.soon')))
    } else if (id === 'geothermal_rift' && !isBiomeUnlocked(exp.state, id, world.stars)) {
      row.classList.add('locked', 'tb-secret')
      body.append(el('div', 'tb-small tb-lock-req', t('ui.map.riftLock')))
      row.append(iconImg('lock_closed'))
    } else if (!isBiomeUnlocked(exp.state, id, world.stars)) {
      row.classList.add('locked')
      const tag = id === 'permian_basin' ? t('ui.map.permianLock', { n: b.unlockExpeditions }) : t('ui.map.unlockAfter', { n: b.unlockExpeditions }) + (id === 'coral_lagoon' ? ` ${t('ui.map.unlockStars', { n: REPUTATION.lagoonStars })}` : '')
      body.append(el('div', 'tb-small tb-lock-req', tag))
      row.append(iconImg('lock_closed'))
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
    steps.update()
    dest.update()
    if (reportOpen) paintReport()
    paintTraverse()
    const s = exp.state
    // Semanal.
    const ew = world.endgame.weekly
    const avail = world.weeklyAvailable
    const wkKey = `${world.weekly.week}|${ew.active ? 1 : 0}|${ew.clears}|${avail ? 1 : 0}|${world.weeklyBiomeNow}|${world.weeklyDaysLeft}|${world.weeklyInPlay ? 1 : 0}`
    if (wkKey !== lastWk) {
      lastWk = wkKey
      world.weekly.mods.forEach((m, i) => {
        const e = wkModEls[i]
        if (e) setText(e, t(`weekly.mod.${m}`))
      })
      setText(wkFx, world.weekly.mods.map((m) => t(`weekly.fx.${m}`)).join(' · '))
      setText(wkIsle, t('ui.weekly.isle', { name: BIOMES[world.weeklyBiomeNow].name, d: world.weeklyDaysLeft }))
      tierEls.forEach((el0, i) => el0.classList.toggle('done', i < ew.clears))
      setText(wkState, ew.clears >= ENDGAME.weeklyTiers ? t('ui.weekly.complete') : ew.active ? (world.weeklyInPlay ? t('ui.weekly.active') : t('ui.weekly.away')) : t('ui.weekly.idle', { n: ew.clears, max: ENDGAME.weeklyTiers }))
      setLabel(wkBtn, ew.active ? t('ui.weekly.stop') : t('ui.weekly.start'))
      setDisabled(wkBtn, !avail || (!ew.active && ew.clears >= ENDGAME.weeklyTiers))
      wkLock.hidden = avail
      wk.classList.toggle('tb-weekly-on', world.weeklyInPlay)
    }
    setText(stageLine, `${BIOMES[s.biome].name} · ${t('hud.wave', { level: exp.level, wave: s.stage, waves: COMBAT.waves })}`)
    stageBar.set((s.stage - 1 + s.eventsDone / Math.max(1, exp.queueLen)) / COMBAT.waves)
    const power = world.squadPower
    const rec = world.recommended()
    setText(powerLine, `${t('combat.powerTitle')}: ${t('combat.power', { p: formatNumber(power), r: formatNumber(rec) })}`)
    powerBar.set(power / Math.max(1, rec))
    powerLine.classList.toggle('tb-warn', power < rec)
    setText(apexLine, `${t('combat.apex', { name: SPECIES[apexOf(s.biome, exp.level)].name })} · ${t('combat.mastery.clears', { n: s.clears, max: Math.max(s.clears, exp.clearsNeeded) })}`)
    const ready = Math.min(1, exp.nextReadiness)
    setText(readyLine, t(ready >= 1 ? 'ui.map.ready' : 'ui.map.readying', { n: exp.level + 1, p: Math.floor(ready * 100) }))
    readyBar.set(ready)
    const best = s.best[s.biome]
    setText(lvText, t('combat.level', { n: exp.level }))
    setText(lvBest, t('ui.map.best', { n: best }))
    setDisabled(lvDown, exp.level <= 1)
    setDisabled(lvUp, exp.level >= best)
    for (const bl of biomeLines) {
      if (!isPlayableBiome(bl.id)) continue
      const lv = s.level[bl.id]
      setText(bl.node, `${t('combat.level', { n: lv })} · ${t('combat.power', { p: formatNumber(power), r: formatNumber(world.recommended(bl.id)) })} · ${t('combat.apex', { name: SPECIES[apexOf(bl.id, lv)].name })}`)
    }
    setText(info, t('ui.map.info', { rescues: s.rescues, phase: t(`phase.${world.dayNight.phase}`) }))
    setText(radarLine, s.revealed ? t('ui.map.revealed') : t('ui.map.radar', { n: Math.round(s.radar) }))
    radarBar.set(s.revealed ? 1 : s.radar / 100)
    setText(clueLine, t('ui.map.clues', { n: s.cluesFound, e: s.escapes }))
    const we = world.worldEvents.event
    worldLine.hidden = !we.active
    if (we.active) setText(worldLine, t('ui.map.world', { name: t(`world.${we.kind}.name`) }))
    const bait = s.bait
    setText(baitInfo, bait ? t('ui.map.baitActive', { name: t(`bait.${bait}.name`) }) : t('ui.map.baitCost', { n: formatNumber(world.baitCost()) }))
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
      weatherIcon.replaceChildren(iconImg(WEATHER_ICON[w] ?? 'sun'), document.createTextNode(t(`ui.weather.${w}`)))
    }
  }
}

/** (F4·31–34, 37) Mapa del archipiélago con niebla, avistamientos, campamentos y Sector Inexplorado. */
const renderAtlasPane: TabRender = (root, { world }) => {
  const atlas = world.atlas
  const sec = section(t('ui.atlas.title'), 'map')
  const canvas = el('canvas', 'tb-map')
  canvas.width = MAP_W
  canvas.height = MAP_H
  canvas.dataset['interactive'] = ''
  const g = canvas.getContext('2d')
  if (g) g.imageSmoothingEnabled = false
  let selected: BiomeId = world.expedition.biome
  canvas.addEventListener('click', (ev) => {
    const r = canvas.getBoundingClientRect()
    const id = isleAt(((ev.clientX - r.left) / r.width) * MAP_W, ((ev.clientY - r.top) / r.height) * MAP_H)
    if (id) selected = id
  })
  // (L3·29) Migración diaria: icono migratorio sobre la isla de llegada y línea con la especie.
  const migLine = el('div', 'tb-row tb-small tb-migration')
  const migText = el('span', 'tb-grow')
  migLine.append(iconImg('migrate'), migText)
  sec.append(canvas, el('div', 'tb-small tb-muted', t('ui.atlas.hint')), migLine)
  root.append(sec)
  const migration: { from: BiomeId; to: BiomeId } = { from: 'fern_valley', to: 'amber_canyon' }
  let lastMig = -1

  // Ficha de la isla seleccionada.
  const card = el('div', 'tb-card tb-col')
  const head = el('div', 'tb-row')
  const icon = el('span')
  const name = el('span', 'tb-strong tb-grow')
  const goBtn = button(t('ui.atlas.go'), () => world.setBiome(selected), 'expedition')
  head.append(icon, name, goBtn)
  const sectorsLine = el('div', 'tb-small')
  const sectorBar = bar('#93c5fd')
  const sightLine = el('div', 'tb-small')
  const campLine = el('div', 'tb-row tb-small')
  const campLabel = el('span', 'tb-grow')
  const campBtn = button(t('ui.atlas.build'), () => world.buildCamp(selected), 'funds')
  campLine.append(campLabel, campBtn)
  const campFx = el('div', 'tb-small tb-muted')
  card.append(head, sectorsLine, sectorBar.root, sightLine, campLine, campFx)
  root.append(card)

  // (F4·37) Sector Inexplorado sembrado por código.
  const sct = section(t('ui.sector.title'), 'expedition')
  const sctText = el('div', 'tb-small tb-muted', t('ui.sector.text'))
  const row = el('div', 'tb-row')
  const input = el('input', 'tb-input tb-grow')
  input.placeholder = t('ui.sector.placeholder')
  input.maxLength = 12
  input.dataset['interactive'] = ''
  let code = world.randomSectorCode()
  input.value = sectorCodeText(code)
  const preview = el('div', 'tb-small')
  const status = el('div', 'tb-small tb-strong')
  const newBtn = button(t('ui.sector.new'), () => {
    code = world.randomSectorCode()
    input.value = sectorCodeText(code)
  })
  const copyBtn = button(t('ui.sector.copy'), () => {
    const c = parseSectorCode(input.value) ?? code
    void copyText(sectorCodeText(c)).then((ok) => setText(copyBtn, ok ? t('ui.sector.copied') : t('ui.sector.shareFail')))
  })
  const goSector = button(t('ui.sector.enter'), () => {
    const c = parseSectorCode(input.value)
    if (c === null) {
      setText(status, t('ui.sector.invalid'))
      return
    }
    code = c
    input.value = sectorCodeText(c)
    if (world.startSector(c) === 'locked') setText(status, t('ui.sector.locked'))
  }, 'expedition')
  row.append(input, newBtn, copyBtn)
  // (L3·30) Récord del sector (nivel máximo y mejor tiempo) y tarjeta para compartir el reto.
  const recLine = el('div', 'tb-small tb-strong tb-record')
  const shareBtn = button(t('ui.sector.shareBtn'), () => {
    const c = parseSectorCode(input.value) ?? code
    void copyText(world.sectorShareText(c)).then((ok) => setLabel(shareBtn, ok ? t('ui.sector.shared') : t('ui.sector.shareFail')))
  }, 'card')
  sct.append(sctText, row, preview, recLine, goSector, shareBtn, status)
  root.append(sct)

  const sectorsOf = (b: BiomeId): number => atlas.sectors(b)
  const unlocked = (b: BiomeId): boolean => isBiomeUnlocked(world.expedition.state, b, world.stars)
  let lastSel: BiomeId | null = null
  let lastInput = ''
  return () => {
    const mg = world.migration
    migration.from = mg.from
    migration.to = mg.to
    if (g) mapArt.draw(g, atlas.state, sectorsOf, unlocked, world.expedition.biome, selected, world.time, migration)
    if (mg.day !== lastMig) {
      lastMig = mg.day
      setText(migText, t('ui.migration.today', { line: world.migrationText() }))
    }
    const b = selected
    if (b !== lastSel) {
      lastSel = b
      icon.replaceChildren(iconImg(BIOME_ICON[b]))
      setText(name, BIOMES[b].name)
    }
    const open = unlocked(b)
    const n = open ? atlas.sectors(b) : 0
    goBtn.hidden = !open || world.expedition.biome === b
    setText(sectorsLine, !open ? t('ui.atlas.locked') : n >= SECTORS ? t('ui.atlas.sectorsDone', { n, max: SECTORS }) : t('ui.atlas.sectors', { n, max: SECTORS, p: Math.round(atlas.nextSectorProgress(b) * 100) }))
    sectorBar.set(n / SECTORS)
    const sg = atlas.sightingIn(b)
    setText(sightLine, sg ? `${t('ui.atlas.sighting', { name: SPECIES[sg.species].name, m: Math.ceil(sg.left / 60) })} · ${t('ui.atlas.sightingFx')}` : t('ui.atlas.noSighting'))
    sightLine.classList.toggle('tb-strong', sg !== null)
    const lv = atlas.state.camps[b]
    const cost = atlas.campCost(b)
    setText(campLabel, cost && !atlas.campReady(b) ? `${t('ui.atlas.camp', { n: lv, max: ATLAS.campMax })} · ${t('ui.atlas.campNeed', { n: lv + 1 })}` : cost ? `${t('ui.atlas.camp', { n: lv, max: ATLAS.campMax })} · ${t('ui.res.cost', { w: cost.wood, s: cost.stone })}` : t('ui.atlas.camp', { n: lv, max: ATLAS.campMax }))
    if (cost) {
      campBtn.hidden = false
      const txt = formatNumber(cost.funds)
      if (campBtn.lastChild?.textContent !== txt) campBtn.replaceChildren(iconImg('funds'), document.createTextNode(txt))
      setDisabled(campBtn, !open || !atlas.campReady(b) || world.funds < cost.funds || world.resources.wood < cost.wood || world.resources.stone < cost.stone)
    } else campBtn.hidden = true
    setText(campFx, t('ui.atlas.campFx', { f: Math.round(lv * ATLAS.campFundsPerLevel * 100), e: Math.round(-lv * ATLAS.campEnemyAtkPerLevel * 100) }))
    campFx.hidden = lv === 0
    // Sector sembrado: vista previa del código escrito y estado del activo.
    if (input.value !== lastInput) {
      lastInput = input.value
      const c = parseSectorCode(input.value)
      if (c !== null) {
        const s = seededSector(c)
        setText(preview, t('ui.sector.preview', { code: sectorCodeText(c), biome: BIOMES[s.biome].name, mod: t(`sector.mod.${s.mod}`), name: SPECIES[s.species].name }))
      } else setText(preview, t('ui.sector.invalid'))
      setLabel(shareBtn, t('ui.sector.shareBtn'))
    }
    const rc = parseSectorCode(input.value)
    const rec = rc === null ? null : world.sectorRecord(rc)
    setText(recLine, rec ? t('ui.sector.record', { level: rec.level, time: rec.best > 0 ? clock(rec.best) : '—' }) : t('ui.sector.noRecord'))
    recLine.classList.toggle('tb-muted', rec === null)
    const act = atlas.activeSector()
    if (act) setText(status, t('ui.sector.active', { code: sectorCodeText(act.code), m: Math.ceil(atlas.state.sectorLeft / 60) }))
  }
}

/** (F4·36) Crónica Científica de la Dra. Mar Arce. */
const renderChroniclePane: TabRender = (root, { world }) => {
  const atlas = world.atlas
  const head = section(t('ui.map.view.chronicle'), 'album')
  const by = el('div', 'tb-small tb-muted', t('ui.chronicle.by'))
  const prog = el('div', 'tb-small tb-strong')
  const card0 = el('div', 'tb-row')
  const info = el('div', 'tb-grow tb-col')
  info.append(by, prog)
  card0.append(portraitImg(doctorPortraitUrl()), info)
  head.append(card0)
  root.append(head)
  const chapters: { title: HTMLDivElement; text: HTMLDivElement; card: HTMLDivElement }[] = []
  for (let i = 1; i <= CHAPTERS; i++) {
    const card = el('div', 'tb-card tb-col')
    const title = el('div', 'tb-strong')
    const text = el('div', 'tb-small tb-fact')
    card.append(title, text)
    root.append(card)
    chapters.push({ title, text, card })
  }
  const notesSec = section(t('ui.chronicle.notes'), 'album')
  const notes: HTMLDivElement[] = []
  notesSec.append(el('div', 'tb-small tb-muted', t('ui.chronicle.notesHint')))
  for (let i = 1; i <= NOTES; i++) {
    // (L2·47) Dos notas por bioma: cabecera con el bioma antes de cada par.
    if (i % 2 === 1) notesSec.append(el('div', 'tb-small tb-strong', t(`biome.${BIOME_IDS[(i - 1) / 2] ?? 'fern_valley'}.name`)))
    const n = el('div', 'tb-small')
    notes.push(n)
    notesSec.append(n)
  }
  root.append(notesSec)
  const dec = section(t('ui.chronicle.decide'), 'album')
  const decText = el('div', 'tb-small tb-muted', t('ui.chronicle.decideText'))
  dec.append(decText)
  const decBtns: HTMLButtonElement[] = []
  for (const d of DECISIONS) {
    const row = el('div', 'tb-card')
    const body = el('div', 'tb-grow tb-col')
    body.append(el('div', 'tb-strong', t(`chronicle.decision.${d}.name`)), el('div', 'tb-small tb-muted', t(`chronicle.decision.${d}.text`)))
    const b = button(t('ui.chronicle.choose'), () => world.decideChronicle(d))
    decBtns.push(b)
    row.append(body, b)
    dec.append(row)
  }
  const chosen = el('div', 'tb-small tb-strong')
  dec.append(chosen)
  root.append(dec)

  let lastKey = -1
  return () => {
    const s = atlas.state
    const key = s.chapters * 100 + s.notes * 4 + DECISIONS.indexOf(s.decision as (typeof DECISIONS)[number]) + 1
    if (key === lastKey) return
    lastKey = key
    setText(prog, t('ui.chronicle.progress', { c: s.chapters, cm: CHAPTERS, n: s.notes, nm: NOTES }))
    chapters.forEach((c, i) => {
      const n = i + 1
      const open = n <= s.chapters
      c.card.classList.toggle('locked', !open)
      setText(c.title, open ? t(`chronicle.ch${n}.title` as TranslationKey) : t('ui.chronicle.lockedChapter', { req: t(`chronicle.req.${n}` as TranslationKey) }))
      setText(c.text, open ? t(`chronicle.ch${n}.text` as TranslationKey) : '')
      c.text.hidden = !open
    })
    notes.forEach((nd, i) => {
      const open = i < s.notes
      setText(nd, open ? `${i + 1}. ${t(`chronicle.note${i + 1}` as TranslationKey)}` : `${i + 1}. ${t('ui.chronicle.noteLocked')}`)
      nd.classList.toggle('tb-muted', !open)
    })
    for (const b of decBtns) setDisabled(b, !atlas.canDecide)
    chosen.hidden = s.decision === 'none'
    if (s.decision !== 'none') setText(chosen, t('ui.chronicle.chosen', { name: t(`chronicle.decision.${s.decision}.name`) }))
  }
}
