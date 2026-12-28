import { t, type TranslationKey } from '../../i18n'
import { ACHIEVEMENT_IDS, achievementName, achievementNeed, achievementProgress, achievementText, type AchievementId } from '../../game/progression/AchievementSystem'
import { LAB, TEMPERAMENT } from '../../game/config'
import { INCLUSION_IDS, SKELETON_IDS } from '../../game/sanctuary/Lab'
import { specialistName } from '../../game/SpecialistSystem'
import { formatNumber } from '../../game/format'

const LAB_SKELETONS = SKELETON_IDS.length
import { SPECIAL_MORPHS, TRAIT_IDS, traitName, traitText } from '../../game/sanctuary/Genome'
import { INSPECT_RANKS } from '../../game/park/Inspection'
import { ParkSystem } from '../../game/ParkSystem'
import type { GameWorld } from '../../game/GameWorld'
import { AMPHIBIOUS, vocalFamily, livesIn, type Diet, TEMPERAMENT_OF, temperamentName, dietName, rarityMarksOn, rarityName, RARITY_MARK, SPECIES, SPECIES_IDS, speciesFact2, TRUST_OF, type SpeciesId } from '../../game/speciesCatalog'
import { iconImg } from '../../render/IconArt'
import { UNLOCK } from '../../game/config'
import { masteryRank } from '../../game/combat/Combat'
import { bar, button, el, section, setText, tip } from '../dom'
import { resistantTo, vulnerableTo } from '../../game/combat/Affinity'
import { AFFINITY } from '../../game/config'
import { dinoPortraitUrl, inclusionGemUrl, portraitImg, trophyUrl } from '../portraits'
import { cladeBlock } from '../cladeBlock'
import { studySeals } from '../stalkBlock'
import { herdCount, herdSeals } from '../herdBlock'
import { nightLine } from '../watchBlock'
import { reserveLogBlock } from '../reserveLogBlock'
import { compareBlock } from '../compareBlock'
import { catalystEggButton, commonPending, morphPips, morphsQueue, morphsText, regionsText, traitList } from '../morphs'
import { encyclopediaBlock, openEncyclopedia, realFactsTable } from '../realFacts'
import { quizBlock } from '../quizBlock'
import { timeBlock } from '../timeBlock'
import { continentBlock } from '../continentBlock'
import { plantBlock } from '../plantBlock'
import { careerBlock } from '../careerBlock'
import { stripBlock } from '../stripBlock'
import { noteField } from '../noteField'
import { subviews } from '../views'
import { sketchBlock } from '../sketchBlock'
import { speciesTools } from '../speciesTools'
import type { TabRender } from '../types'
import { BIOME_IDS } from '../../game/world/biomes'
import { UNIQUE_DEFS, UNIQUE_TIER_COLOR } from '../../game/progression/UniqueSystem'
import { uniqueIcon } from '../uniqueIcon'

/** (L3·43) Color del nombre por rango, según el tema. */
const TIER_INK = { rare: 'var(--r-rare)', epic: 'var(--u-epic)', legendary: 'var(--s-photographer)', mythic: 'var(--u-mythic)' } as const

/** Ficha abierta; sobrevive a las reconstrucciones de la pestaña (foto nueva, rescate...). */
let remembered: SpeciesId | null = null

/** (L2·44) Filtro del Álbum: Todos · Bioma (gira por los 12) · Dieta (gira por las 4) · Raros · (L4·60) Morfos incompletos. */
type AlbumFilter = 'all' | 'biome' | 'diet' | 'rare' | 'morphs'
const DIETS: readonly Diet[] = ['herbivore', 'carnivore', 'flyer', 'swimmer']
let filter: AlbumFilter = 'all'
let biomeIdx = 0
let dietIdx = 0

function matches(id: SpeciesId): boolean {
  const s = SPECIES[id]
  if (filter === 'biome') return livesIn(s, BIOME_IDS[biomeIdx] ?? 'fern_valley')
  if (filter === 'diet') return s.diet === DIETS[dietIdx]
  if (filter === 'rare') return s.rarity === 'rare' || s.rarity === 'legendary'
  return true
}

/** Álbum: las especies, la enciclopedia y la vitrina de lo conseguido. Se reconstruye con el progreso. */
export const renderAlbumTab: TabRender = (outer, ctx) =>
  subviews(outer, ctx, 'album', (v) => t(`ui.album.view.${v}`), { species: renderSpeciesPane, lore: renderLorePane, showcase: renderShowcasePane })

/** Enciclopedia: la pregunta del día, la ficha real de cada especie, su tiempo, su sitio en el mundo y sus plantas. */
const renderLorePane: TabRender = (root, { world, actions }) => {
  /** Los retratos de la línea del tiempo, del mapa y de las plantas abren la ficha real de esa especie. */
  const read = (id: SpeciesId): void => {
    openEncyclopedia(id)
    actions.showTab('album', 'real')
  }
  const quiz = quizBlock(world)
  if (quiz) root.append(quiz)
  root.append(encyclopediaBlock(world), timeBlock(world, read), continentBlock(world, read), plantBlock(world, read))
  const sketches = sketchBlock(world)
  if (sketches) root.append(sketches)
  // (L4·55) Cladograma: sus retratos abren la ficha del Álbum.
  if (world.panelShown('clades')) root.append(cladeBlock(world, (id) => {
    remembered = id
    actions.showTab('album', 'entry')
  }))
  return () => undefined
}

/** Vitrina: la tira de fotos, copas, hallazgos, inclusiones, bitácora, récords y logros. */
const renderShowcasePane: TabRender = (root, { world, actions }) => {
  root.append(careerBlock(world, actions), stripBlock(world, actions))
  if (world.panelShown('showcase')) root.append(trophiesBlock(world), uniquesBlock(world.uniques), inclusionsBlock(world))
  root.append(reserveLogBlock(world))
  const archive = archiveBlock(world)
  root.append(archive.root)
  const ach = section(t('ui.album.achievements', { n: world.achievements.unlocked.size, total: ACHIEVEMENT_IDS.length }), 'trophy')
  const counts: { id: AchievementId; n: HTMLDivElement }[] = []
  for (const id of ACHIEVEMENT_IDS) {
    const got = world.achievements.unlocked.has(id)
    const row = el('div', got ? 'tb-ach' : 'tb-ach locked')
    row.append(iconImg(got ? 'trophy' : 'lock_closed'))
    const body = el('div', 'tb-grow')
    body.append(el('div', 'tb-strong tb-small', achievementName(id)), el('div', 'tb-small tb-muted', achievementText(id)))
    row.append(body)
    // (L4·92) Lo que falta, a la vista, en los que piden una cantidad.
    if (!got && achievementNeed(id) > 1) {
      const n = el('div', 'tb-small tb-ach-n')
      counts.push({ id, n })
      row.append(n)
    }
    ach.append(row)
  }
  root.append(ach)
  return () => {
    archive.update()
    for (const c of counts) setText(c.n, `${formatNumber(Math.floor(achievementProgress(c.id, world.stats)))} / ${formatNumber(achievementNeed(c.id))}`)
  }
}

/**
 * Especies: cuadrícula de retratos de todo el catálogo; al tocar una se muestra su ficha (fotos, mejor momento, dato) encima de la
 * cuadrícula.
 */
const renderSpeciesPane: TabRender = (root, { world, actions }) => {
  const album = world.album.state
  const head = section(t('ui.album.title', { seen: world.album.seenCount, total: SPECIES_IDS.length }), 'album')
  head.dataset['anchor'] = 'entry'
  head.append(el('div', 'tb-small tb-muted', t('ui.album.photos', { n: album.totalPhotos })))
  if (world.album.sceneCount > 0) head.append(herdCount(world))
  // (F6·47) Estrellas y postal.
  const starRow = el('div', 'tb-row tb-wrap')
  starRow.append(
    el('div', 'tb-small tb-grow', t('ui.album.starsLine', { n: world.album.threeStarCount, total: SPECIES_IDS.length })),
    button(t('ui.album.postcard'), () => actions.exportPostcard(), 'camera'),
    ...(actions.desktop ? [button(t('ui.album.postcardCopy'), () => actions.copyPostcard(), 'card')] : []),
  )
  head.append(starRow, el('div', 'tb-small tb-muted', t('ui.album.starsHint')))
  const detail = el('div', 'tb-card tb-detail')
  head.append(detail)
  const grid = el('div', 'tb-grid')
  const filters = el('div', 'tb-choice tb-filters')
  const fBtns: Record<AlbumFilter, HTMLButtonElement> = {
    all: button('', () => pick('all')),
    biome: button('', () => pick('biome')),
    diet: button('', () => pick('diet')),
    rare: button('', () => pick('rare')),
    morphs: button('', () => pick('morphs')),
  }
  filters.append(fBtns.all, fBtns.biome, fBtns.diet, fBtns.rare, fBtns.morphs)
  // (L3·46) Buscador y orden, además de los filtros.
  const tools = speciesTools(world, 'album', () => applyFilter())
  const noMorphs = el('div', 'tb-small tb-muted', t('ui.morphs.empty'))
  head.append(filters, tools.root, noMorphs, grid)
  root.append(head)

  const tiles = new Map<SpeciesId, HTMLButtonElement>()
  let selected: SpeciesId | null = null

  const showDetail = (id: SpeciesId | null): void => {
    if (selected) {
      tiles.get(selected)?.classList.remove('active')
      tiles.get(selected)?.setAttribute('aria-expanded', 'false')
    }
    selected = id
    remembered = id
    detail.replaceChildren()
    if (id === null) {
      detail.append(el('div', 'tb-small tb-muted', t('ui.album.tapHint')))
      return
    }
    tiles.get(id)?.classList.add('active')
    tiles.get(id)?.setAttribute('aria-expanded', 'true')
    const def = SPECIES[id]
    const entry = album.entries[id]
    detail.append(portraitImg(dinoPortraitUrl(id, false), entry.seen ? 'tb-portrait-dino' : 'tb-portrait-dino unknown'))
    const body = el('div', 'tb-grow tb-col')
    if (entry.seen) {
      const name = el('div', 'tb-strong', def.name)
      name.style.color = `var(--r-${def.rarity})`
      const seals = studySeals(world, id)
      const night = nightLine(id)
      body.append(
        name,
        el('div', 'tb-small tb-muted', `${rarityName(def.rarity)} · ${dietName(def.diet)}`),
        // (L2·20) Temperamento y especialista que mejor lo lee.
        el('div', 'tb-small tb-muted', t('ui.album.temper', { t: temperamentName(TEMPERAMENT_OF[id]), who: specialistName(TEMPERAMENT[TEMPERAMENT_OF[id]].best) })),
        // Cómo se toma que se le acerque gente: de cerca, con cuidado o solo a escondidas.
        trustLine(id),
        // (L5·27) Si andaba de noche, y por qué se cree.
        ...(night ? [night] : []),
        // (L4·1) Afinidad táctica de su familia.
        affinityLines(id),
        el('div', 'tb-small', t('ui.album.entry', {
          photos: entry.photos, best: Math.round(entry.bestPhoto),
          moment: t(`ui.moment.${entry.bestMoment}`), rescued: entry.rescued, hatched: entry.hatched,
        })),
        starsLine(entry.stars),
        el('div', 'tb-small tb-fact', def.fact),
        // (L2·18) Pureza genómica y morfos vistos; (L4·60) cuáles faltan y su Catalizador.
        el('div', 'tb-small tb-strong', t('ui.album.genomeLine', { p: Math.floor(world.genome.purity(id)), n: world.album.morphCount(id), m: SPECIAL_MORPHS.length })),
        ...(seals ? [seals] : []),
        ...(world.expedition.stalkKnown ? [herdSeals(world, id)] : []),
        morphsBlock(world, id),
        traitsBlock(world, id),
        lineageLine(world, id),
        noteField(world, id),
        paleoBlock(id),
        compareBlock(world, id),
      )
      body.append(defeatsBlock(entry.defeats, world.defeatsNeeded(id), world.park.enclosure(id) !== undefined))
    } else {
      body.append(el('div', 'tb-strong', t('ui.album.unknown')), el('div', 'tb-small tb-muted', t('ui.album.unknownHint')))
      body.append(defeatsBlock(entry.defeats, world.defeatsNeeded(id), false))
    }
    detail.append(body)
  }

  for (const id of SPECIES_IDS) {
    const entry = album.entries[id]
    const tile = el('button', entry.seen ? 'tb-tile' : 'tb-tile locked')
    tile.type = 'button'
    tile.setAttribute('data-interactive', '')
    tip(tile, entry.seen ? SPECIES[id].name : t('ui.album.unknown'))
    tile.style.borderColor = entry.seen ? `var(--r-${SPECIES[id].rarity})` : ''
    tile.append(portraitImg(dinoPortraitUrl(id, false), entry.seen ? 'tb-tile-img' : 'tb-tile-img unknown'))
    if (entry.photos > 0) tile.append(iconImg('camera'))
    if (entry.stars > 0) tile.append(el('span', 'tb-tile-stars', '\u2605'.repeat(entry.stars)))
    if (entry.seen) tile.append(el('span', 'tb-tile-morphs', `${world.album.morphCount(id)}/${SPECIAL_MORPHS.length}`))
    if (rarityMarksOn()) tile.append(el('span', 'tb-tile-mark', RARITY_MARK[SPECIES[id].rarity]))
    tile.addEventListener('click', (ev) => {
      ev.stopPropagation()
      showDetail(selected === id ? null : id)
    })
    tiles.set(id, tile)
  }
  showDetail(remembered)

  function applyFilter(): void {
    fBtns.all.textContent = t('ui.album.fAll')
    fBtns.biome.textContent = filter === 'biome' ? t(`biome.${BIOME_IDS[biomeIdx] ?? 'fern_valley'}.name`) : t('ui.album.fBiome')
    fBtns.diet.textContent = filter === 'diet' ? dietName(DIETS[dietIdx] ?? 'herbivore') : t('ui.album.fDiet')
    fBtns.rare.textContent = t('ui.album.fRare')
    fBtns.morphs.textContent = t('ui.morphs.filter')
    // (L4·60) Diario de Mutaciones: primero las que están más cerca de completarse, con su recuento en el retrato.
    const pool = filter === 'morphs' ? morphsQueue(world, SPECIES_IDS) : SPECIES_IDS.filter(matches)
    noMorphs.hidden = filter !== 'morphs' || pool.length > 0
    grid.classList.toggle('show-morphs', filter === 'morphs')
    const nodes: HTMLElement[] = []
    for (const id of tools.apply(pool, (id) => world.album.note(id), SPECIES_IDS.length)) {
      const tile = tiles.get(id)
      if (tile) nodes.push(tile)
    }
    grid.replaceChildren(...nodes)
    for (const k of ['all', 'biome', 'diet', 'rare', 'morphs'] as const) fBtns[k].classList.toggle('active', filter === k)
  }
  // Pulsar de nuevo Bioma o Dieta pasa al siguiente.
  function pick(f: AlbumFilter): void {
    if (f === filter && f === 'biome') biomeIdx = (biomeIdx + 1) % BIOME_IDS.length
    else if (f === filter && f === 'diet') dietIdx = (dietIdx + 1) % DIETS.length
    filter = f
    applyFilter()
  }
  applyFilter()
  return () => undefined
}

/** (L3·32) Subvista compacta del Archivo de Récords Históricos (toda la cuenta; sobrevive a la Nueva Reserva). */
let archiveOpen = false
function archiveBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const sec = section(t('ui.archive.title'), 'trophy')
  const toggleBtn = button('', () => {
    archiveOpen = !archiveOpen
    paint()
  }, 'album')
  const grid = el('div', 'tb-archive')
  const cells: { key: string; value: HTMLDivElement }[] = []
  for (const key of ['crit', 'deepest', 'focus', 'streak', 'skeletons', 'kills', 'ancestral', 'photos'] as const) {
    const cell = el('div', 'tb-archive-cell')
    const value = el('div', 'tb-archive-value')
    cell.append(value, el('div', 'tb-small tb-muted', t(`ui.archive.${key}`)))
    grid.append(cell)
    cells.push({ key, value })
  }
  sec.append(el('div', 'tb-small tb-muted', t('ui.archive.hint')), toggleBtn, grid)
  let last = ''
  const paint = (): void => {
    grid.hidden = !archiveOpen
    toggleBtn.textContent = ''
    toggleBtn.append(iconImg('album'), document.createTextNode(archiveOpen ? t('ui.archive.hide') : t('ui.archive.show')))
    toggleBtn.classList.toggle('active', archiveOpen)
    last = ''
    update()
  }
  const update = (): void => {
    if (!archiveOpen) return
    const a = world.endgame.archive
    const key = `${a.maxCrit}|${a.deepest}|${Math.floor(a.focusSeconds / 60)}|${a.bestStreak}|${a.skeletons}|${a.kills}|${a.ancestralKills}|${a.photos}`
    if (key === last) return
    last = key
    const hours = a.focusSeconds / 3600
    const values: Record<string, string> = {
      crit: formatNumber(a.maxCrit),
      deepest: t('ui.archive.level', { n: a.deepest }),
      focus: hours >= 10 ? `${Math.floor(hours)} h` : `${hours.toFixed(1)} h`,
      streak: t('ui.archive.days', { n: a.bestStreak }),
      skeletons: `${a.skeletons} / ${LAB_SKELETONS}`,
      kills: formatNumber(a.kills),
      ancestral: formatNumber(a.ancestralKills),
      photos: formatNumber(a.photos),
    }
    for (const c of cells) c.value.textContent = values[c.key] ?? ''
  }
  paint()
  return { root: sec, update }
}

/** (F6·47) «Mejor foto: ★★☆». */
function starsLine(stars: number): HTMLDivElement {
  const line = el('div', 'tb-small')
  line.append(document.createTextNode(`${t('ui.album.bestStars')} `))
  const s = el('span', 'tb-stars')
  for (let i = 0; i < 3; i++) s.append(el('span', i < stars ? '' : 'off', '\u2605'))
  line.append(s)
  return line
}

/** Bajas y barra de desbloqueo (`Sometidos: 8 / 12`) o rango de Maestría tras desbloquear. */
function defeatsBlock(defeats: number, need: number, unlocked: boolean): HTMLDivElement {
  const box = el('div', 'tb-col')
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

/** (L4·60) Diario de Mutaciones de una especie: muestras, lo que falta, adaptaciones y su huevo catalizado. */
function morphsBlock(world: GameWorld, id: SpeciesId): HTMLElement {
  const box = el('div', 'tb-col')
  const row = el('div', 'tb-row tb-wrap tb-morph-line')
  row.append(morphPips(world, id))
  if (commonPending(world, id) && world.park.enclosure(id)) {
    const b = catalystEggButton(world, id)
    b.update()
    row.append(b.root)
  }
  box.append(row, el('div', 'tb-small tb-muted', morphsText(world, id)))
  const regions = regionsText(world, id)
  if (regions !== null) box.append(el('div', 'tb-small tb-good', regions))
  return box
}

/** (22) Ficha paleontológica: los datos reales, el segundo dato curioso y la escala frente a una persona. */
function paleoBlock(id: SpeciesId): HTMLElement {
  const box = el('div', 'tb-col')
  box.append(
    el('div', 'tb-small tb-strong', t('ui.paleo.title')),
    realFactsTable(id),
    el('div', 'tb-small tb-fact', speciesFact2(id)),
  )
  // (L4·38) Semiacuático: su recinto es mixto.
  if (AMPHIBIOUS.has(id)) box.append(el('div', 'tb-small', t('ui.album.amphibious')))
  return box
}

/** (L3·10) Rasgos genómicos: huecos según la pureza (50/75/100 %) y un botón por rasgo. */
function traitsBlock(world: GameWorld, id: SpeciesId): HTMLElement {
  const box = el('div', 'tb-col')
  const g = world.genome
  const slots = g.slots(id)
  const used = g.state[id].traits.length
  box.append(el('div', 'tb-small tb-strong', t('ui.genome.traits', { n: used, max: slots })))
  if (slots === 0) {
    box.append(el('div', 'tb-small tb-muted', t('ui.genome.locked')))
    return box
  }
  const row = el('div', 'tb-choice tb-wrap')
  for (const tr of TRAIT_IDS) {
    const on = g.has(id, tr)
    const b = button(traitName(tr), () => world.toggleTrait(id, tr), undefined, on ? 'active' : '')
    tip(b, traitText(tr))
    if (!on && used >= slots) b.disabled = true
    row.append(b)
  }
  box.append(row, el('div', 'tb-small tb-muted', t('ui.genome.hint')))
  // (L4·53) Banco de Semillas: guardar estos rasgos o aplicar una combinación ya guardada.
  const seeds = el('div', 'tb-row tb-wrap')
  for (let slot = 0; slot < LAB.bankSlots; slot++) {
    const set = world.lab.state.bank[slot]
    if (set && world.canApplyBank(id)) {
      const use = button(t('ui.bank.use', { n: slot + 1 }), () => world.applyBank(slot, id), 'seed')
      tip(use, traitList(set))
      seeds.append(use)
    }
  }
  if (used > 0) for (let slot = 0; slot < LAB.bankSlots; slot++) {
    const save = button(t('ui.bank.save', { n: slot + 1 }), () => world.bankTraits(slot, id))
    tip(save, t('ui.bank.saveHint', { n: slot + 1 }))
    seeds.append(save)
  }
  if (seeds.childElementCount > 0) box.append(seeds)
  return box
}

/** (L3·14) Linaje del recinto: generación más alta y su bono de atractivo. */
function lineageLine(world: GameWorld, id: SpeciesId): HTMLElement {
  const e = world.park.enclosure(id)
  if (!e) return el('div')
  const b = Math.round(ParkSystem.lineageBonus(e) * 100)
  return el('div', 'tb-small', e.gen > 1 ? t('ui.lineage.line', { g: e.gen, n: b, max: Math.round(LAB.lineageCap * 100) }) : t('ui.lineage.founders'))
}

/** (L3·16) Vitrina de las 20 inclusiones de ámbar (L4·59) y su bono acumulado. */
function inclusionsBlock(world: GameWorld): HTMLElement {
  const lab = world.lab
  const n = lab.inclusionCount
  const sec = section(t('ui.inclusion.title', { n, total: INCLUSION_IDS.length }), 'album')
  sec.append(el('div', 'tb-small tb-muted', t('ui.inclusion.bonus', { h: Math.round(n * LAB.inclusionHatch * 100), l: Math.round(n * LAB.inclusionLuck * 100) })))
  const grid = el('div', 'tb-gem-grid')
  INCLUSION_IDS.forEach((inc, i) => {
    const found = lab.hasInclusion(i)
    const cell = el('div', found ? 'tb-gem' : 'tb-gem locked')
    cell.append(portraitImg(inclusionGemUrl(i, found), 'tb-gem-img'))
    cell.append(el('div', 'tb-small', found ? t(`inclusion.${inc}`) : t('ui.inclusion.unknown')))
    tip(cell, found ? t(`inclusion.${inc}.text`) : t('ui.inclusion.hint'))
    grid.append(cell)
  })
  sec.append(grid)
  return sec
}

/** (L4·65) Vitrina de los Inspectores: una copa por rango y cuántas veces se ganó. */
function trophiesBlock(world: GameWorld): HTMLElement {
  const { wins } = world.inspection.state
  const sec = section(t('ui.album.trophies'), 'trophy')
  sec.dataset['anchor'] = 'showcase'
  if (wins.every((n) => n === 0)) sec.append(el('div', 'tb-small tb-muted', t('ui.album.trophyEmpty')))
  const grid = el('div', 'tb-cups')
  INSPECT_RANKS.forEach((rank, i) => {
    const n = wins[i] ?? 0
    const cell = el('div', n > 0 ? 'tb-gem' : 'tb-gem locked')
    cell.append(portraitImg(trophyUrl(rank, n > 0), 'tb-cup-img'), el('div', 'tb-small', t('ui.album.trophyRow', { rank, n })))
    grid.append(cell)
  })
  sec.append(grid)
  return sec
}

/** Vitrina de hallazgos únicos: icono, nombre, bono y texto (los no hallados, en gris). */
function uniquesBlock(u: { count: number; has(id: string): boolean }): HTMLElement {
  const sec = section(t('ui.unique.title', { n: u.count, total: UNIQUE_DEFS.length }), 'trophy')
  sec.append(el('div', 'tb-small tb-muted', t('ui.unique.hint')))
  const grid = el('div', 'tb-unique-grid')
  for (const d of UNIQUE_DEFS) {
    const known = u.has(d.id)
    const cell = el('div', known ? 'tb-unique' : 'tb-unique locked')
    cell.append(uniqueIcon(d, UNIQUE_TIER_COLOR[d.tier], known))
    const txt = el('div', 'tb-col')
    const name = el('div', 'tb-small tb-strong', known ? t(`unique.${d.id}.name` as TranslationKey) : t('ui.unique.unknown'))
    name.style.color = known ? TIER_INK[d.tier] : ''
    txt.append(name, el('div', 'tb-small tb-muted', `${t(`unique.tier.${d.tier}`)} · ${t(`ui.unique.bonus.${d.bonus}`, { n: Math.round(d.value * 100) })}`))
    if (known) txt.append(el('div', 'tb-small tb-fact', t(`unique.${d.id}.text` as TranslationKey)))
    else if (d.biomes.length > 0) {
      // (L4·40) Pista de dónde buscarlo.
      const only = d.biomes[0]
      txt.append(el('div', 'tb-small tb-muted', d.biomes.length === 1 && only ? t('ui.unique.only', { biome: t(`biome.${only}.name`) }) : t('ui.unique.onlyNew')))
    }
    tip(cell, known ? t(`unique.${d.id}.text` as TranslationKey) : '')
    cell.append(txt)
    grid.append(cell)
  }
  sec.append(grid)
  return sec
}

/** (L4·1) Familia, pulso al que es vulnerable y pulso que resiste. */
function trustLine(id: SpeciesId): HTMLDivElement {
  const trust = TRUST_OF[id]
  const box = el('div', 'tb-row tb-small tb-trust')
  const text = el('div', 'tb-grow')
  text.append(el('span', `tb-strong tb-trust-${trust}`, t(`trust.${trust}`)), document.createTextNode(` · ${t(`trust.${trust}.text`)}`))
  box.append(iconImg(`trust_${trust}`), text)
  return box
}

function affinityLines(id: SpeciesId): HTMLDivElement {
  const box = el('div', 'tb-col tb-small')
  box.append(el('div', 'tb-strong', t('ui.affinity.title', { family: t(`family.${vocalFamily(id)}`) })))
  const weak = vulnerableTo(id)
  const tough = resistantTo(id)
  const a = el('div', 'tb-row tb-good')
  a.append(iconImg(`pulse_${weak}`), document.createTextNode(t('ui.affinity.weak', { pulse: t(`pulse.${weak}`), p: Math.round(AFFINITY.vulnerable * 100) })))
  const b = el('div', 'tb-row tb-muted')
  b.append(iconImg(`pulse_${tough}`), document.createTextNode(t('ui.affinity.resist', { pulse: t(`pulse.${tough}`), p: Math.round(AFFINITY.resistant * 100) })))
  box.append(a, b)
  return box
}
