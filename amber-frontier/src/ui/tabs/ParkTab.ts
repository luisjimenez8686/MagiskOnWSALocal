import { t, type TranslationKey } from '../../i18n'
import { AERIAL, EXHIBITION, NICKNAME_MAX, MEADOW, GROVE, PARK, PX_PER_METRE, SUMMIT, SURVEY, THEME } from '../../game/config'
import { formatNumber } from '../../game/format'
import { floraOf, knowsPlant, plantAllowed, PLANT_IDS, plantOf, sameEra } from '../../game/paleoFlora'
import { groveAppeal, parkLevelCost, preferredHabitat, ParkSystem, type HabitatId, SUPPLY_IDS, VISITOR_PROFILES, type VisitorProfile } from '../../game/ParkSystem'
import { RARITY_MARK, rarityMarksOn, SPECIES, SPECIES_IDS, type SpeciesId, TEMPERAMENT_OF, temperamentName } from '../../game/speciesCatalog'
import { iconImg } from '../../render/IconArt'
import { bar, button, el, section, setDisabled, setLabel, setText, toggle, tip } from '../dom'
import { dinoPortraitUrl, portraitImg } from '../portraits'
import { exhibits } from '../../game/park/Exhibition'
import { kindOf } from '../../game/park/ParkMap'
import { parkBonusBlock } from '../parkBonus'
import { resourcesBlock } from '../resources'
import { bondRow, careBlock } from '../careBlock'
import { familyTree } from '../breedBlock'
import { lifeSheets } from '../lifeBlock'
import { parkVisitBlock } from '../parkVisitBlock'
import { coverBlock } from '../coverBlock'
import { crestBlock, styleBlock } from '../liveryBlock'
import { programBlock } from '../programBlock'
import { drillBlock } from '../drillBlock'
import { openEncyclopedia } from '../realFacts'
import { sanctuaryBlocks } from '../sanctuaryBlock'
import { pedestalBlock } from '../pedestalBlock'
import { parkMaterials } from '../../game/sanctuary/Resources'
import { speciesTools } from '../speciesTools'
import { plantFace } from '../speciesFaces'
import { noteField } from '../noteField'
import type { TabRender } from '../types'

function costLabel(btn: HTMLButtonElement, cost: number): void {
  const txt = formatNumber(cost)
  if (btn.lastChild?.textContent !== txt) btn.replaceChildren(iconImg('funds'), document.createTextNode(txt))
}

/** (F4·35) Color de fondo del recinto en la vista de plano según su hábitat. */
const HABITAT_TINT: Readonly<Record<HabitatId, string>> = {
  forest: '#14532d', plains: '#4d5b1a', swamp: '#2d3a1a', rocky: '#44403c', snow: '#475569', water: '#0e4a5e',
}

const pct = (v: number): number => Math.round(v * 100)
const visitorCount: Record<VisitorProfile, number> = { family: 0, photographer: 0, scientist: 0, vip: 0 }
const INCIDENT_TITLE = {
  breach: 'toast.incident', generator: 'toast.incidentGenerator', vet: 'toast.incidentVet', storm: 'toast.incidentStorm',
  filter: 'toast.incidentFilter', mesh: 'toast.incidentMesh',
} as const satisfies Record<string, TranslationKey>

/** Emblema y Vista de plano desplegados: sobreviven a las reconstrucciones de la pestaña (cada cambio la rehace). */
let crestOpen = false
let planOpen = false

/** Parque: nivel del santuario, ingresos, recintos (bienestar y cercas) e incidentes. */
export const renderParkTab: TabRender = (root, { world, actions }) => {
  const park = world.park
  const head = section(t('ui.park.title'), 'park')
  const levelLine = el('div', 'tb-row tb-strong')
  const levelText = el('div', 'tb-muted tb-small')
  const income = el('div', 'tb-row')
  const upRow = el('div', 'tb-row')
  const upLabel = el('span', 'tb-grow tb-small')
  const upBtn = button('', () => world.upgradePark(), 'funds')
  upRow.append(upLabel, upBtn)
  const photoBtn = button(t('photo.title'), () => actions.openPhoto(), 'camera')
  const incident = el('div', 'tb-alert')
  const starsLine = el('div', 'tb-row tb-strong')
  const factors = el('div', 'tb-small tb-muted')
  const visitorsLine = el('div', 'tb-small tb-muted')
  // (L4·69) Ronda General: suministros bajos y cercas pendientes, en una sola acción.
  const roundRow = el('div', 'tb-row')
  const roundLabel = el('span', 'tb-grow tb-small')
  const roundBtn = button(t('ui.round.btn'), () => world.generalRound(), 'wrench')
  roundRow.append(roundLabel, roundBtn)
  head.append(levelLine, levelText, income, upRow, roundRow, incident, starsLine, factors, visitorsLine, photoBtn)
  // (L4·48) Emblema de la Reserva: se abre desde la cabecera, plegado de entrada.
  const crest = crestBlock(world)
  const showCrest = (): void => {
    crest.root.hidden = !crestOpen
    crestBtn.classList.toggle('active', crestOpen)
    crestBtn.setAttribute('aria-expanded', String(crestOpen))
  }
  const crestBtn = button(t('ui.crest.edit'), () => {
    crestOpen = !crestOpen
    showCrest()
  }, 'crest')
  showCrest()
  head.append(crestBtn)
  // (L5·49) El estilo del recorrido, con el emblema.
  const style = styleBlock(world)
  crest.root.append(style.root)
  const program = programBlock(world)
  const drill = drillBlock(world)
  root.append(head, crest.root, program.root, drill.root)
  const care = careBlock(world)
  root.append(care.root)
  const res = resourcesBlock(world)
  root.append(res.root)
  const bonus = parkBonusBlock(world)
  root.append(bonus.root)
  // (L3·17–24) Santuario profundo, Puestos, Taller del Safari y Comentarios.
  const sanct = sanctuaryBlocks(world)
  root.append(...sanct.roots)
  const visit = world.panelShown('visit') || world.visit.on ? parkVisitBlock(world, actions) : null
  if (visit) root.append(visit.root)
  const honour = world.panelShown('pedestals') ? pedestalBlock(world) : null
  if (honour) root.append(honour.root)

  // (6) Suministros.
  const sup = section(t('ui.park.supplies'), 'lab')
  // (L5·46) Semáforo de reservas, antes del detalle.
  const cover = coverBlock(world)
  sup.append(cover.root)
  const supRows: (() => void)[] = []
  for (const k of SUPPLY_IDS) {
    const line = el('div', 'tb-row tb-small')
    const label = el('span', 'tb-grow')
    const buy = button(formatNumber(ParkSystem.restockCost()), () => world.restock(k), 'funds')
    line.append(label, buy)
    const b = bar(k === 'forage' ? '#84cc16' : k === 'protein' ? '#f87171' : '#facc15')
    sup.append(line, b.root)
    supRows.push(() => {
      const v = park.state.supplies[k]
      const r = park.supplyRate(k)
      const net = Math.round((r.prod - r.use) * 10) / 10
      setText(label, t('ui.park.supplyLine', { name: t(`supply.${k}`), v: Math.floor(v), cap: Math.round(park.supplyCap), rate: (net >= 0 ? '+' : '') + net }))
      b.set(v / park.supplyCap)
      setDisabled(buy, world.funds < ParkSystem.restockCost() || v >= park.supplyCap - 1)
    })
  }
  sup.append(toggle(t('ui.park.autoRestock'), park.state.autoRestock, (v) => world.setAutoRestock(v)))
  root.append(sup)

  // (F4·35) Vista de plano: el santuario visto desde arriba; un toque enfoca el recinto.
  const plan = section(t('ui.park.plan'), 'map')
  const planHint = el('div', 'tb-small tb-muted', t('ui.park.planHint'))
  const grid = el('div', 'tb-grid')
  const showPlan = (): void => {
    grid.hidden = planHint.hidden = !planOpen
    planBtn.classList.toggle('active', planOpen)
    planBtn.setAttribute('aria-expanded', String(planOpen))
  }
  const planBtn = button(t('ui.park.plan'), () => {
    planOpen = !planOpen
    showPlan()
  }, 'map')
  showPlan()
  plan.append(planBtn, planHint, grid)
  const planTiles: (() => void)[] = []
  for (const id of SPECIES_IDS) {
    const e = park.enclosure(id)
    if (!e) continue
    const tile = el('div', 'tb-tile')
    tile.dataset['interactive'] = ''
    tile.append(portraitImg(dinoPortraitUrl(id, e.rare > 0), 'tb-tile-img'))
    tile.addEventListener('click', () => world.focusEnclosure(id))
    grid.append(tile)
    planTiles.push(() => {
      tile.style.background = HABITAT_TINT[e.habitat]
      tile.style.borderColor = e.welfare >= 75 ? 'var(--ok)' : e.welfare >= 45 ? 'var(--gold)' : 'var(--bad)'
      tile.classList.toggle('active', park.focus === id)
      tip(tile, `${SPECIES[id].name} · ${t(`habitat.${e.habitat}`)} · ${Math.round(e.welfare)} %${park.focus === id ? ` · ${t('ui.park.focus')}` : ''}`)
    })
  }
  root.append(plan)

  const encl = section(t('ui.park.enclosures'), 'fence')
  const slots = el('div', 'tb-small tb-muted')
  const pinHint = el('div', 'tb-small tb-muted')
  // (L2·29) Recintos fijados y paseo de la cámara.
  encl.append(slots, toggle(t('ui.park.tour'), world.settings.parkTour, (v) => actions.setSettings({ parkTour: v })), pinHint)
  const rows = new Map<SpeciesId, () => void>()
  const cards = new Map<SpeciesId, HTMLElement>()
  // En el orden en que se recorren: Reserva, Gran Aviario y Oceanario.
  const owned: readonly SpeciesId[] = [...park.exhibited()]
  // (L3·46) Búsqueda y orden.
  const list = el('div', 'tb-col tb-list')
  let visible: SpeciesId[] = []
  const tools = speciesTools(world, 'park', () => arrange())
  const arrange = (): void => {
    visible = tools.apply(owned, (id) => `${park.nickname(id) ?? ''} ${world.album.note(id)}`)
    const nodes: HTMLElement[] = []
    for (const id of visible) {
      const c = cards.get(id)
      if (c) nodes.push(c)
      rows.get(id)?.()
    }
    list.replaceChildren(...nodes)
  }
  if (owned.length > 1) encl.append(tools.root)
  encl.append(list)
  for (const id of owned) {
    const e = park.enclosure(id)
    if (!e) continue
    const def = SPECIES[id]
    const card = el('div', 'tb-card')
    card.append(portraitImg(dinoPortraitUrl(id, e.rare > 0), 'tb-portrait-dino'))
    const body = el('div', 'tb-grow tb-col')
    const name = el('div', 'tb-row')
    const nameText = el('span', 'tb-strong tb-grow', def.name)
    nameText.style.color = `var(--r-${def.rarity})`
    const tag = el('span', 'tb-tag', t(`park.zone.${kindOf(id)}`))
    const see = button(t('ui.park.see'), () => world.focusEnclosure(id), 'eye')
    if (rarityMarksOn()) name.append(el('span', 'tb-tile-mark', RARITY_MARK[def.rarity]))
    name.append(nameText, tag)
    const stats = el('div', 'tb-small tb-muted')
    const social = el('div', 'tb-small')
    const welfare = bar('#4ade80')
    const fenceRow = el('div', 'tb-row tb-small')
    const fenceLabel = el('span', 'tb-grow')
    const fenceBtn = button('', () => world.upgradeFence(id), 'funds')
    fenceRow.append(fenceLabel, fenceBtn)
    // (F3·29) Hábitat del recinto: el preferido de la especie da +15 de bienestar.
    const habRow = el('div', 'tb-row tb-small')
    const habLabel = el('span', 'tb-grow')
    const habBtn = button(t('ui.habitat.change'), () => world.cycleHabitat(id), 'funds')
    habRow.append(habLabel, habBtn)
    // (L2·16) Apodo y Favorito (uno solo en todo el santuario).
    const nickRow = el('div', 'tb-row tb-small')
    const nick = el('input', 'tb-input tb-grow')
    nick.placeholder = t('ui.park.nickname')
    nick.maxLength = NICKNAME_MAX
    nick.value = park.nickname(id) ?? ''
    nick.dataset['interactive'] = ''
    nick.addEventListener('change', () => world.setNickname(id, nick.value))
    const favBtn = button(t('ui.park.favorite'), () => world.toggleFavorite(id))
    nickRow.append(nick, favBtn)
    // (L2·29) Fijar en exhibición y (L2·36) enriquecimiento por dieta.
    const extraRow = el('div', 'tb-row tb-small tb-wrap')
    // En alemán o francés el nombre no cabe junto a los tres botones: toma su propia línea.
    const enrichLabel = el('span', 'tb-grow tb-long')
    const pinBtn = button(t('ui.park.pin'), () => world.togglePin(id))
    // (L4·68) Orden de los fijados: un puesto a la izquierda o a la derecha.
    const leftBtn = button('', () => world.movePin(id, -1), 'nav_prev')
    const rightBtn = button('', () => world.movePin(id, 1), 'nav_next')
    tip(leftBtn, t('ui.park.moveLeft'))
    tip(rightBtn, t('ui.park.moveRight'))
    // (L4·63) Vacuna preventiva.
    const vaxBtn = button(t('ui.vaccine.one'), () => world.vaccinate(id), 'syringe')
    const enrichBtn = button('', () => world.buyEnrichment(id), 'funds')
    const facts = button(t('ui.care.real'), () => {
      openEncyclopedia(id)
      actions.showTab('album', 'real')
    }, 'scroll')
    extraRow.append(enrichLabel, enrichBtn, see, leftBtn, pinBtn, rightBtn, vaxBtn, facts)
    // (L5·2) Jardinería Aérea: orquídeas y fibra del Cielo.
    const airRow = el('div', 'tb-row tb-small tb-wrap')
    const airLabel = el('span', 'tb-grow')
    const airBtn = button('', () => world.plantAerial(id), 'orchid')
    airRow.append(airLabel, airBtn)
    // (L5·17 y 60) Arboleda fósil: se elige entre las plantas encontradas y se cambia cuando se quiera.
    const groveRow = el('div', 'tb-col tb-small')
    const groveLabel = el('div', '')
    const groveTiles = el('div', 'tb-row tb-wrap')
    const plants = PLANT_IDS.filter((p) => plantAllowed(p) && knowsPlant(world.album.state.flora, p)).map((p) => {
      const tile = button('', () => world.plantGrove(id, p))
      tile.classList.add('tb-tile')
      tile.append(plantFace(p))
      if (sameEra(p, id)) tile.append(iconImg('timer'))
      groveTiles.append(tile)
      return { p, tile, a: Math.round((groveAppeal(id, floraOf(p)) - 1) * 100) }
    })
    const groveNote = el('div', 'tb-muted')
    groveRow.append(groveLabel, groveTiles, groveNote)
    // (L5·37) Pradera Mixta: los retratos de quienes pueden compartir recinto o, si ya comparte, con quién.
    const mixRow = el('div', 'tb-row tb-small tb-wrap')
    const mixLabel = el('span', 'tb-grow tb-long')
    const mate = park.mateOf(id)
    const options = park.meadowOptions(id)
    mixRow.append(mixLabel)
    if (mate) mixRow.append(button(t('ui.park.meadowSplit'), () => world.splitMeadow(id), 'fence'))
    for (const o of options) {
      const tile = button('', () => world.joinMeadow(id, o))
      tile.classList.add('tb-tile')
      tile.append(portraitImg(dinoPortraitUrl(o, (park.enclosure(o)?.rare ?? 0) > 0), 'tb-tile-img'))
      tip(tile, t('ui.park.meadowWith', { name: SPECIES[o].name, m: Math.round(park.meadowSaving(id, o) / PX_PER_METRE) }))
      mixRow.append(tile)
    }
    mixRow.hidden = !mate && options.length === 0
    mixLabel.classList.toggle('tb-good', mate !== null)
    setText(mixLabel, mate ? t('ui.park.meadowOn', { name: SPECIES[mate].name, n: pct(MEADOW.appeal) }) : t('ui.park.meadow', { n: pct(MEADOW.appeal) }))
    const bond = bondRow(world, id)
    // (L5·4) Tres generaciones de los nacidos aquí.
    const kin = familyTree(world, id)
    // (L5·40) La hoja de vida de cada ejemplar, con su carácter.
    const lives = lifeSheets(world, id)
    body.append(name, stats, social, welfare.root, bond.root, fenceRow, habRow, mixRow, airRow, groveRow, nickRow, noteField(world, id), extraRow, lives.root, kin.root)
    card.append(body)
    card.dataset['anchor'] = `enc-${id}`
    cards.set(id, card)
    rows.set(id, () => {
      see.classList.toggle('active', park.focus === id)
      bond.update()
      kin.update()
      lives.update()
      const isFav = park.state.favorite === id
      favBtn.classList.toggle('active', isFav)
      favBtn.classList.toggle('tb-fav', isFav)
      const nn = park.nickname(id)
      setText(nameText, nn ? `${nn} (${def.name})` : def.name)
      nameText.classList.toggle('tb-fav-name', isFav)
      const pinned = park.isPinned(id)
      setText(pinBtn, t(pinned ? 'ui.park.pinned' : 'ui.park.pin'))
      pinBtn.classList.toggle('active', pinned)
      leftBtn.hidden = rightBtn.hidden = !pinned
      if (pinned) {
        setDisabled(leftBtn, park.pinNeighbor(id, -1) === null)
        setDisabled(rightBtn, park.pinNeighbor(id, 1) === null)
      }
      vaxBtn.hidden = !park.state.clinic || e.vaccine > 0
      if (!vaxBtn.hidden) {
        tip(vaxBtn, `${formatNumber(world.vaccineCost())} · ${t('ui.vaccine.hint')}`)
        setDisabled(vaxBtn, world.funds < world.vaccineCost())
      }
      const item = t(`enrich.${def.diet}`)
      enrichBtn.hidden = e.enrich
      if (e.enrich) setText(enrichLabel, t('ui.park.enriched', { item }))
      else {
        setText(enrichLabel, item)
        costLabel(enrichBtn, world.enrichCost())
        setDisabled(enrichBtn, world.funds < world.enrichCost())
      }
      enrichLabel.classList.toggle('tb-good', e.enrich)
      airRow.hidden = !e.aerial && !world.panelShown('sky')
      airBtn.hidden = e.aerial
      airLabel.classList.toggle('tb-good', e.aerial)
      setText(airLabel, t(e.aerial ? 'ui.park.aerialOn' : 'ui.park.aerial', { w: AERIAL.welfare, a: Math.round(AERIAL.appeal * 100) }))
      if (!e.aerial) {
        setLabel(airBtn, t('ui.park.aerialCost', { o: AERIAL.orchid, f: AERIAL.fiber }))
        tip(airBtn, t('ui.park.aerialHave', { o: world.sky.goods.orchid, f: world.sky.goods.fiber }))
        setDisabled(airBtn, !world.canPlantAerial)
      }
      const grown = plantOf(e.flora)
      groveRow.hidden = grown === null && !world.panelShown('mine')
      if (!groveRow.hidden) {
        groveLabel.classList.toggle('tb-good', grown !== null)
        const fx = { w: GROVE.welfare, a: Math.round((grown === null ? GROVE.appeal : groveAppeal(id, e.flora) - 1) * 100) }
        setText(groveLabel, grown === null ? t('ui.park.grove', fx) : t('ui.park.groveOn', { ...fx, plant: t(`plant.${grown}`) }))
        setText(groveNote, t('ui.park.groveHave', { n: GROVE.seeds, have: world.mine.seeds }))
        for (const { p, tile, a } of plants) {
          tile.classList.toggle('active', p === grown)
          setDisabled(tile, p === grown || !world.canPlantGrove)
          tip(tile, t('ui.park.grovePick', { plant: t(`plant.${p}`), a, n: GROVE.seeds, have: world.mine.seeds }) + (sameEra(p, id) ? ` ${t('ui.park.groveEra')}.` : ''))
        }
      }
      // (L3·14) Generación del linaje (G2, G3...) junto a las cifras del recinto.
      setText(stats, `${t('ui.park.enclosureStats', { count: e.count, rare: e.rare, welfare: Math.round(e.welfare) })} · ${t('ui.park.temper', { t: temperamentName(TEMPERAMENT_OF[id]) })}${e.gen > 1 ? ` · ${t('ui.park.gen', { g: e.gen, n: Math.round(ParkSystem.lineageBonus(e) * 100) })}` : ''}`)
      // (5) Vida social, (6) escasez y (10) cría natural.
      const notes: string[] = []
      if (park.isHerd(id)) notes.push(t('ui.park.herd'))
      if (park.peacefulNeighbor(id)) notes.push(t('ui.park.peaceful'))
      const rival = park.rivalNeighbor(id)
      if (rival) notes.push(t('ui.park.rival', { name: SPECIES[rival].name }))
      if (park.shortOf(id)) notes.push(t('ui.park.shortage'))
      const district = park.districtOf(id)
      if (district) notes.push(t('ui.park.district', { name: t(`district.${district}`), a: pct(THEME.appeal), w: THEME.welfare }))
      if (park.inDemand(id)) notes.push(t('ui.park.inDemand', { p: pct(SURVEY.funds) }))
      if (exhibits(park.exhibit, id)) notes.push(t('ui.park.inExhibit', { p: pct(EXHIBITION.bonus) }))
      if (e.vaccine > 0) notes.push(t('ui.vaccine.on', { h: Math.floor(e.vaccine / 3600), m: Math.floor((e.vaccine % 3600) / 60) }))
      if (e.egg >= 0) notes.push(t('ui.park.egg', { m: Math.ceil(e.egg / 60) }))
      if (e.babies > 0) notes.push(t('ui.park.baby'))
      setText(social, notes.join(' · '))
      social.hidden = notes.length === 0
      social.classList.toggle('tb-warn', rival !== null || park.shortOf(id))
      welfare.set(e.welfare / 100)
      const pref = preferredHabitat(id)
      const match = e.habitat === pref
      setText(habLabel, match
        ? t('ui.habitat.ok', { h: t(`habitat.${e.habitat}`) })
        : t('ui.habitat.want', { h: t(`habitat.${e.habitat}`), p: t(`habitat.${pref}`) }))
      habLabel.classList.toggle('tb-good', match)
      costLabel(habBtn, world.habitatCost())
      setDisabled(habBtn, world.funds < world.habitatCost())
      const low = e.fence < def.fenceReq
      setText(fenceLabel, t(low ? 'ui.park.fenceLow' : 'ui.park.fence', { level: e.fence, req: def.fenceReq }))
      fenceLabel.classList.toggle('tb-warn', low)
      if (e.fence >= PARK.maxFence) {
        setText(fenceBtn, t('ui.max'))
        setDisabled(fenceBtn, true)
      } else {
        const cost = world.fenceCost(e.fence)
        const mat = world.fenceMats(e.fence)
        costLabel(fenceBtn, cost)
        tip(fenceBtn, t('ui.res.cost', { w: mat.wood, s: mat.stone }))
        setText(fenceLabel, `${t(low ? 'ui.park.fenceLow' : 'ui.park.fence', { level: e.fence, req: def.fenceReq })} · ${t('ui.res.cost', { w: mat.wood, s: mat.stone })}`)
        setDisabled(fenceBtn, world.funds < cost || world.resources.wood < mat.wood || world.resources.stone < mat.stone)
      }
    })
  }
  arrange()
  if (owned.length === 0) encl.append(el('div', 'tb-muted tb-small', t('ui.park.empty')))
  root.append(encl)

  return () => {
    if (!grid.hidden) for (const f of planTiles) f()
    drill.update()
    program.update()
    bonus.update()
    care.update()
    res.update()
    sanct.update()
    visit?.update()
    honour?.update()
    crest.update()
    style.update()
    const lvl = park.state.level
    setText(levelLine, t('ui.park.level', { level: lvl, max: PARK.maxParkLevel }))
    setDisabled(photoBtn, park.dinoCount === 0)
    // (L4·64) Los dos últimos niveles dicen además qué dan.
    const perk = lvl >= SUMMIT.genomicsLevel - 1 ? ` · ${lvl >= SUMMIT.genomicsLevel ? t('ui.park.perk.8', { n: pct(SUMMIT.heritageFunds), p: SUMMIT.pinsHeritage }) : t('ui.park.perk.7', { n: pct(SUMMIT.genomicsHatch) })}` : ''
    setText(levelText, `${t(`parkLevel.${lvl}` as TranslationKey)}${perk}`)
    const todo = world.roundPending()
    roundRow.hidden = park.speciesCount === 0
    const calm = todo.supplies === 0 && todo.fences === 0
    setText(roundLabel, calm ? t('ui.round.ok') : t('ui.round.pending', { s: todo.supplies, f: todo.fences }))
    roundLabel.classList.toggle('tb-warn', !calm)
    setDisabled(roundBtn, calm)
    setText(pinHint, t('ui.park.pinHint', { n: park.maxPins }))
    setText(income, t('ui.park.income', { fpm: formatNumber(world.fundsPerMinute()), dinos: park.dinoCount, species: park.speciesCount }))
    const cost = parkLevelCost(lvl)
    if (cost === null) {
      setText(upLabel, t('ui.park.maxLevel'))
      setText(upBtn, t('ui.max'))
      setDisabled(upBtn, true)
    } else {
      const mat = parkMaterials(lvl)
      setText(upLabel, `${t('ui.park.nextLevel', { name: t(`parkLevel.${lvl + 1}` as TranslationKey) })} · ${t('ui.res.cost', { w: mat.wood, s: mat.stone })}`)
      costLabel(upBtn, cost)
      setDisabled(upBtn, world.funds < cost || world.resources.wood < mat.wood || world.resources.stone < mat.stone)
    }
    const inc = park.incident
    incident.hidden = inc === null
    if (inc) {
      setText(incident, inc.kind === 'breach'
        ? t('ui.park.incident', { name: SPECIES[inc.species].name })
        : t('ui.pair', { a: t(INCIDENT_TITLE[inc.kind]), b: SPECIES[inc.species].name }))
    }
    const rep = world.reputation
    setText(starsLine, t('ui.park.stars', { n: rep.stars }))
    setText(factors, t('ui.park.factors', { d: pct(rep.diversity), w: pct(rep.welfare), s: pct(rep.security), a: pct(rep.album), i: pct(rep.infra) }))
    for (const p of VISITOR_PROFILES) visitorCount[p] = 0
    for (const v of park.visitors) if (v.active) visitorCount[v.profile]++
    setText(visitorsLine, t('ui.park.visitors', { f: visitorCount.family, p: visitorCount.photographer, s: visitorCount.scientist, v: visitorCount.vip, n: formatNumber(park.state.tips) }))
    cover.update()
    for (const r of supRows) r()
    setText(slots, t('ui.park.slots', { total: park.speciesCount, m: formatNumber(Math.round(park.worldWidth / PX_PER_METRE)) }))
    slots.hidden = park.speciesCount === 0
    for (const id of visible) rows.get(id)?.()
  }
}
