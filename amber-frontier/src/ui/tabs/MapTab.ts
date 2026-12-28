import { t, type TranslationKey } from '../../i18n'
import { ATLAS, COMBAT } from '../../game/config'
import type { GameWorld } from '../../game/GameWorld'
import { clock } from '../../game/endgame/Endgame'
import { CHAPTERS, DECISIONS, MAIN_CHAPTERS, NOTES, parseSectorCode, SECTORS, sectorCodeText, seededSector } from '../../game/world/AtlasSystem'
import { LANDMARKS, LANDMARKS_PER_BIOME, WONDERS } from '../../game/world/Landmarks'
import { neighbours, supplyLines } from '../../game/world/SeaRoutes'
import { isleAt, MAP_H, MAP_W, MapArt } from '../../render/MapArt'
import { WonderCard } from '../../render/WonderCard'
import { apexOf } from '../../game/combat/Combat'
import { SPECIES, SPECIES_IDS } from '../../game/speciesCatalog'
import { BAIT_IDS, isBiomeUnlocked } from '../../game/ExpeditionSystem'
import { formatNumber } from '../../game/format'
import { pieceName, specialistName } from '../../game/SpecialistSystem'
import { BASE_BIOMES, BIOME_IDS, BIOMES, isOuterBiome, isPlayableBiome, PLAYABLE_BIOMES, type BiomeId } from '../../game/world/biomes'
import { bar, button, copyText, el, section, setDisabled, setLabel, setText, toggle, tip } from '../dom'
import { iconImg } from '../../render/IconArt'
import { destBlock } from '../destBlock'
import { forecastBlock } from '../forecastBlock'
import { forkBlock } from '../forkBlock'
import { watchBlock } from '../watchBlock'
import { renderLevelsPane } from '../levelsPane'
import { aheadLine } from '../observatoryBlock'
import { nextBlock } from '../nextBlock'
import { stalkBlock } from '../stalkBlock'
import { worldBlock } from '../worldBlock'
import { BIOME_ICON } from '../biomeIcons'
import { raidLive, renderChallengesPane, waveText } from '../challengesPane'
import { doctorPortraitUrl, portraitImg } from '../portraits'
import { lettersBlock } from '../lettersBlock'
import { subviews } from '../views'
import { WEATHER_ICON } from '../weatherIcons'
import { biomeLock } from '../biomeLock'
import type { TabRender } from '../types'

/** Un solo mapa horneado para toda la sesión. */
const mapArt = new MapArt()
/** Las postales también se quedan: la Tableta rehace la pestaña con cada novedad y volver a pintarlas se vería como un parpadeo. */
let atlasCard: WonderCard | null = null
let epilogueCards: readonly [WonderCard, WonderCard] | null = null
let epilogueStart = -1
/** (L5·96) Con menos movimiento las postales no se pasan solas: cuántas se han pasado a mano. */
let epilogueTurns = 0
const newCard = (): WonderCard => new WonderCard(el('canvas', 'tb-postcard'))

/** Mapa: Expedición (la isla en curso), Niveles (cielo, superficie y mina), Archipiélago (mapa, campamentos y sectores), Desafíos y Crónica. */
export const renderMapTab: TabRender = (outer, ctx) =>
  subviews(outer, ctx, 'map', (v) => t(`ui.map.view.${v}`), { expedition: renderExpeditionPane, levels: renderLevelsPane, atlas: renderAtlasPane, challenges: renderChallengesPane, chronicle: renderChroniclePane })

/** (L4·10) El registro se recuerda abierto o cerrado. */
let reportOpen = false

const renderExpeditionPane: TabRender = (root, { world, actions }) => {
  const exp = world.expedition
  const steps = nextBlock(world, actions)
  const live = raidLive(world)
  root.append(live.root, steps.root)
  const status = section(t('ui.map.current'), 'expedition')
  const stageLine = el('div', 'tb-row')
  const stageBar = bar('#f59e0b')
  const info = el('div', 'tb-row tb-muted')
  const weatherIcon = el('div', 'tb-row')
  const ahead = aheadLine(world)
  const radarLine = el('div', 'tb-small')
  const radarBar = bar('#c084fc')
  const clueLine = el('div', 'tb-small tb-muted')
  const worldLine = el('div', 'tb-small tb-strong')
  const phenLine = el('div', 'tb-small tb-good')
  const powerLine = el('div', 'tb-small tb-strong')
  const powerBar = bar('#a3e635')
  const apexLine = el('div', 'tb-small tb-muted')
  // (Extra·2) Preparación para el nivel siguiente y elección a mano entre los conquistados.
  const readyLine = el('div', 'tb-small')
  const readyBar = bar('#38bdf8')
  const lvDown = button('\u2212', () => world.stepLevel(-1), undefined, 'tb-step')
  const lvUp = button('+', () => world.stepLevel(1), undefined, 'tb-step')
  tip(lvDown, t('ui.map.levelDown'))
  tip(lvUp, t('ui.map.levelUp'))
  const lvText = el('span', 'tb-strong')
  const lvBest = el('span', 'tb-small tb-muted')
  const lvRow = el('div', 'tb-row')
  lvRow.append(lvDown, lvText, lvUp, lvBest)
  const auto = toggle(t('hud.autoLvlTip'), exp.state.autoAdvance, (v) => world.setAutoAdvance(v))
  status.append(stageLine, stageBar.root, powerLine, powerBar.root, apexLine, readyLine, readyBar.root, lvRow, auto, info, weatherIcon, ahead.root, radarLine, radarBar.root, clueLine, worldLine, phenLine)
  root.append(status)
  const forecast = forecastBlock(world)
  root.append(forecast.root)
  // (L5·27) Guardia nocturna, cuando el equipo ya conoce el terreno.
  const watch = world.panelShown('nightWatch') ? watchBlock(world) : null
  if (watch) root.append(watch.root)
  // (L5·28) Los desvíos entre estaciones y la costumbre del equipo.
  const fork = world.forksKnown ? forkBlock(world) : null
  if (fork) root.append(fork.root)
  const dest = destBlock(world)
  root.append(dest.root)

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
  // «El Acecho»: seguir el rastro de un depredador (desde que se conoce el oficio).
  const stalk = exp.stalkKnown ? stalkBlock(world) : null
  root.append(...(stalk ? [stalk.root] : []), baitSec)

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
    } else if (!isBiomeUnlocked(exp.state, id, world.stars)) {
      row.classList.add('locked')
      if (id === 'geothermal_rift') row.classList.add('tb-secret')
      body.append(el('div', 'tb-small tb-lock-req', biomeLock(id)))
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
    live.update()
    // En una incursión la isla de la campaña espera: aquí solo queda por dónde va y cómo dejarla.
    const away = exp.raid !== null
    for (const e of [status, forecast.root, dest.root, baitSec, list]) e.hidden = away
    if (watch) watch.root.hidden = away
    if (stalk) stalk.root.hidden = away
    if (away) return
    steps.update()
    forecast.update()
    watch?.update()
    fork?.update()
    dest.update()
    stalk?.update()
    if (reportOpen) paintReport()
    const s = exp.state
    setText(stageLine, `${BIOMES[s.biome].name} · ${waveText(world)}`)
    stageBar.set((s.stage - 1 + s.eventsDone / Math.max(1, exp.queueLen)) / COMBAT.waves)
    const power = world.squadPower
    const rec = world.recommended()
    setText(powerLine, t('ui.pair', { a: t('combat.powerTitle'), b: t('combat.power', { p: formatNumber(power), r: formatNumber(rec) }) }))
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
    setText(info, t('ui.map.info', { rescues: s.rescues, phase: t(`phase.${world.fieldPhase}`) }))
    setText(radarLine, s.revealed ? t('ui.map.revealed') : t('ui.map.radar', { n: Math.round(s.radar) }))
    radarBar.set(s.revealed ? 1 : s.radar / 100)
    setText(clueLine, t('ui.map.clues', { n: s.cluesFound, e: s.escapes }))
    const we = world.worldEvents.event
    worldLine.hidden = !we.active
    if (we.active) setText(worldLine, t('ui.map.world', { name: t(`world.${we.kind}.name`) }))
    // (L5·5) Fenómeno en curso, o su efecto mientras dure.
    const ph = world.phenomena
    phenLine.hidden = ph.boon === null
    if (ph.boon) setText(phenLine, t('ui.map.phenomenon', { name: t(`phenomenon.${ph.boon}.name`), m: Math.max(1, Math.ceil(ph.boonLeft / 60)) }))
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
    ahead.update()
    const w = world.weather.kind
    if (w !== lastWeather) {
      lastWeather = w
      weatherIcon.replaceChildren(iconImg(WEATHER_ICON[w]), document.createTextNode(t(`ui.weather.${w}`)))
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
  // Parajes de la isla: los que ya se conocen, por su nombre.
  const placeLine = el('div', 'tb-small')
  const placeList = el('div', 'tb-small tb-muted')
  // (L5·26) Los que están dibujados y lo que rinde de más la isla por ellos.
  const sketchLine = el('div', 'tb-small')
  let lastPlaces = ''
  // Su maravilla: la postal, el nombre y lo que se cuenta de ella. Sin ver, solo la silueta.
  const wonderBox = el('div', 'tb-col')
  const wonderName = el('div', 'tb-strong')
  const postcard = (atlasCard ??= newCard())
  const wonderText = el('div', 'tb-small tb-muted')
  const wonderCount = el('div', 'tb-small')
  const wonderGo = button(t('ui.atlas.wonderGo'), () => world.orderWonder(), 'vehicle')
  wonderBox.append(wonderName, postcard.canvas, wonderText, wonderGo, wonderCount)
  const sightLine = el('div', 'tb-small')
  const campLine = el('div', 'tb-row tb-small')
  const campLabel = el('span', 'tb-grow')
  const campBtn = button(t('ui.atlas.build'), () => world.buildCamp(selected), 'funds')
  campLine.append(campLabel, campBtn)
  const campFx = el('div', 'tb-small tb-muted')
  // (L5·29) Sus vecinas, con el nivel de cada campamento, y las líneas de suministro que haya.
  const supplyLine = el('div', 'tb-small')
  const supplyRow = el('div', 'tb-row tb-wrap')
  supplyRow.dataset['anchor'] = 'supply'
  let lastSupply = ''
  card.append(head, sectorsLine, sectorBar.root, placeLine, placeList, sketchLine, sightLine, campLine, campFx, supplyLine, supplyRow, wonderBox)
  root.append(card)

  const seedSec = worldBlock(world, () => selected)
  root.append(seedSec.root)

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
    seedSec.update()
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
    const mask = open ? atlas.state.landmarks[b] : 0
    placeLine.hidden = placeList.hidden = !open
    sketchLine.hidden = !open || mask === 0
    const places = `${b}|${mask}|${atlas.state.sketches[b]}`
    if (places !== lastPlaces) {
      lastPlaces = places
      setText(placeLine, t('ui.atlas.landmarks', { n: atlas.landmarks(b), max: LANDMARKS_PER_BIOME }))
      setText(placeList, LANDMARKS[b].map((k, i) => ((mask >> i) & 1 ? t(`landmark.${k}`) : t('ui.atlas.landmarkUnknown'))).join(' · '))
      const gains = (['funds', 'dna'] as const).map((g) => ({ g, p: Math.round(atlas.sketchBonus(b, g) * 100) })).filter((q) => q.p > 0).map((q) => t(q.g === 'dna' ? 'ui.sketch.dna' : 'ui.sketch.funds', { p: q.p }))
      setText(sketchLine, [t('ui.sketch.count', { n: atlas.sketches(b), max: LANDMARKS_PER_BIOME }), ...gains].join(' · '))
    }
    wonderBox.hidden = !open || !isPlayableBiome(b)
    if (open && isPlayableBiome(b)) {
      const seen = atlas.state.wonders[b]
      const kind = WONDERS[b]
      setText(wonderName, t(seen ? `wonder.${kind}` : 'ui.atlas.wonderUnknown'))
      setText(wonderText, t(seen ? `wonder.${kind}.text` : 'ui.atlas.wonderHint'))
      setText(wonderCount, t('ui.atlas.wonders', { n: atlas.wonders(), max: PLAYABLE_BIOMES.length }))
      postcard.show(b, seen, world.lowPower || world.still)
      wonderGo.hidden = world.expedition.biome !== b
      setDisabled(wonderGo, !world.canWonder)
    }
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
    supplyLine.hidden = supplyRow.hidden = !open
    const near = neighbours(b)
    const supply = `${b}|${lv}|${near.map((x) => atlas.state.camps[x]).join()}`
    if (open && supply !== lastSupply) {
      lastSupply = supply
      const lines = supplyLines(atlas.state.camps, b)
      setText(supplyLine, lines > 0 ? t('ui.atlas.supply', { n: lines, p: Math.round(atlas.supplyBonus(b) * 100) }) : t('ui.atlas.supplyHint', { n: ATLAS.supply.camp, p: Math.round(ATLAS.supply.bonus * 100) }))
      supplyLine.classList.toggle('tb-muted', lines === 0)
      supplyLine.classList.toggle('tb-strong', lines > 0)
      supplyRow.replaceChildren(...near.map((x) => {
        const camp = atlas.state.camps[x]
        const chip = el('span', 'tb-tag supply-tag')
        chip.classList.toggle('active', lv >= ATLAS.supply.camp && camp >= ATLAS.supply.camp)
        chip.append(iconImg(BIOME_ICON[x]), document.createTextNode(`${camp}/${ATLAS.campMax}`))
        tip(chip, BIOMES[x].name)
        return chip
      }))
    }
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

/** (F4·36, L4·91) Crónica Científica de la Dra. Mar Arce: seis capítulos, la decisión, tres más por las islas de fuera y el epílogo. */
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
  const addChapter = (into: HTMLElement): void => {
    const card = el('div', 'tb-card tb-col')
    const title = el('div', 'tb-strong')
    const text = el('div', 'tb-small tb-fact')
    card.append(title, text)
    into.append(card)
    chapters.push({ title, text, card })
  }
  for (let i = 1; i <= MAIN_CHAPTERS; i++) addChapter(root)

  // (L5·67) Cartas de la doctora en los momentos que de verdad cuentan.
  const letters = lettersBlock(world)
  root.append(letters.root)

  const dec = section(t('ui.chronicle.decide'), 'album')
  const decText = el('div', 'tb-small tb-muted', t('ui.chronicle.decideText'))
  dec.append(decText)
  const decRows: { root: HTMLElement; button: HTMLButtonElement }[] = []
  for (const d of DECISIONS) {
    const row = el('div', 'tb-card')
    const body = el('div', 'tb-grow tb-col')
    body.append(el('div', 'tb-strong', t(`chronicle.decision.${d}.name`)), el('div', 'tb-small tb-muted', t(`chronicle.decision.${d}.text`)))
    const b = button(t('ui.chronicle.choose'), () => world.decideChronicle(d))
    decRows.push({ root: row, button: b })
    row.append(body, b)
    dec.append(row)
  }
  const chosen = el('div', 'tb-small tb-strong')
  dec.append(chosen)
  root.append(dec)

  const late = section(t('ui.chronicle.part2'), 'album')
  for (let i = MAIN_CHAPTERS + 1; i <= CHAPTERS; i++) addChapter(late)
  const end = epilogueCard(world)
  late.append(end.root)
  root.append(late)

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

  let lastKey = ''
  return () => {
    end.update()
    letters.update()
    const s = atlas.state
    const written = atlas.noteCount()
    const key = `${s.chapters}|${written}|${s.decision}`
    if (key === lastKey) return
    lastKey = key
    setText(prog, t('ui.chronicle.progress', { c: s.chapters, cm: CHAPTERS, n: written, nm: NOTES }))
    chapters.forEach((c, i) => {
      const n = i + 1
      const open = n <= s.chapters
      c.card.classList.toggle('locked', !open)
      setText(c.title, open ? t(`chronicle.ch${n}.title` as TranslationKey) : t('ui.chronicle.lockedChapter', { req: t(`chronicle.req.${n}` as TranslationKey) }))
      setText(c.text, open ? t(`chronicle.ch${n}.text` as TranslationKey) : '')
      c.text.hidden = !open
    })
    notes.forEach((nd, i) => {
      const open = atlas.noteOpen(i)
      const text = open ? t(`chronicle.note${i + 1}` as TranslationKey) : i < BASE_BIOMES.length * 2 ? t('ui.chronicle.noteLocked') : t('ui.chronicle.noteOuter', { n: ATLAS.outerNotes[i & 1] ?? SECTORS })
      setText(nd, `${i + 1}. ${text}`)
      nd.classList.toggle('tb-muted', !open)
    })
    const done = s.decision !== 'none'
    decText.hidden = done
    decRows.forEach((r, i) => {
      // Ya elegido, solo queda el camino que se tomó.
      r.root.hidden = done && DECISIONS[i] !== s.decision
      r.button.hidden = done
      setDisabled(r.button, !atlas.canDecide)
    })
    chosen.hidden = !done
    if (done) setText(chosen, t('ui.chronicle.chosen', { name: t(`chronicle.decision.${s.decision as (typeof DECISIONS)[number]}.name`) }))
  }
}

const NUMBERS = ['species', 'km', 'wonders', 'photos', 'rescues', 'focus'] as const
/** Segundos que se queda cada isla en la postal del epílogo, y cuándo empieza a pintarse la siguiente (ya acabado el fundido). */
const SLIDE = 9
const SLIDE_NEXT = 2.5

/** (L4·91) El epílogo: las catorce maravillas de una en una, lo que escribe la doctora y la reserva en números. */
function epilogueCard(world: GameWorld): { root: HTMLElement; update: () => void } {
  const card = el('div', 'tb-card tb-col')
  const title = el('div', 'tb-strong')
  const body = el('div', 'tb-letter')
  // Dos postales superpuestas: la siguiente se pinta sin verse y una se funde con la otra.
  const slides = (epilogueCards ??= [newCard(), newCard()])
  const frame = el('div', 'tb-slides')
  frame.append(slides[0].canvas, slides[1].canvas)
  const where = el('div', 'tb-small tb-muted')
  const texts = [el('div', 'tb-small tb-fact'), el('div', 'tb-small tb-fact'), el('div', 'tb-small tb-fact')] as const
  const sign = el('div', 'tb-small tb-strong', t('chronicle.epilogue.sign'))
  const grid = el('div', 'tb-archive tb-archive-3')
  const cells = NUMBERS.map((k) => {
    const cell = el('div', 'tb-archive-cell')
    const value = el('div', 'tb-archive-value')
    cell.append(value, el('div', 'tb-small tb-muted', t(`ui.chronicle.num.${k}`)))
    grid.append(cell)
    return value
  })
  const turn = button(t('ui.chronicle.slideNext'), () => void epilogueTurns++, 'nav_next')
  body.append(frame, where, turn, ...texts, sign, el('div', 'tb-small tb-strong', t('ui.chronicle.numbers')), grid)
  card.append(title, body)
  let last = -1
  let slide = -1
  const update = (): void => {
    const s = world.atlas.state
    const n = s.epilogue ? BIOME_IDS.length + 1 : world.atlas.epilogueIsles()
    if (n !== last) {
      last = n
      card.classList.toggle('locked', !s.epilogue)
      body.hidden = !s.epilogue
      setText(title, s.epilogue ? t('chronicle.epilogue.title') : t('ui.chronicle.epilogueLocked', { n, max: BIOME_IDS.length }))
      if (s.epilogue) {
        setText(texts[0], t('chronicle.epilogue.text'))
        if (s.decision !== 'none') setText(texts[1], t(`chronicle.epilogue.${s.decision}`))
        setText(texts[2], t('chronicle.epilogue.end'))
      }
    }
    if (!s.epilogue) return
    const now = performance.now() / 1000
    if (epilogueStart < 0) epilogueStart = now
    const i = world.still ? epilogueTurns : Math.floor((now - epilogueStart) / SLIDE)
    turn.hidden = !world.still
    const b = BIOME_IDS[i % BIOME_IDS.length] ?? 'fern_valley'
    const seen = s.wonders[b]
    slides[(i & 1) as 0 | 1].show(b, seen, world.lowPower || world.still)
    if (world.still || (now - epilogueStart) % SLIDE > SLIDE_NEXT) {
      const next = BIOME_IDS[(i + 1) % BIOME_IDS.length] ?? 'fern_valley'
      slides[(1 - (i & 1)) as 0 | 1].show(next, s.wonders[next], true)
    }
    if (i !== slide) {
      slide = i
      slides[0].canvas.classList.toggle('off', (i & 1) === 1)
      slides[1].canvas.classList.toggle('off', (i & 1) === 0)
      setText(where, seen ? `${t(`wonder.${WONDERS[b]}`)} · ${t(`biome.${b}.name`)}` : t(`biome.${b}.name`))
    }
    let metres = 0
    for (const id of BIOME_IDS) metres += s.explored[id]
    const hours = world.stats.focusSeconds / 3600
    const values = [
      `${world.album.seenCount} / ${SPECIES_IDS.length}`, `${formatNumber(Math.round(metres / 1000))} km`, `${world.atlas.wonders()} / ${BIOME_IDS.length}`,
      formatNumber(world.album.state.totalPhotos), formatNumber(world.stats.rescues), `${formatNumber(Math.floor(hours))} h`,
    ]
    cells.forEach((c, k) => setText(c, values[k] ?? ''))
  }
  return { root: card, update }
}
