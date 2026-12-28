import type { GameWorld } from '../game/GameWorld'
import { cluesNeeded, knowsPlant, PLANT_IDS, plantAllowed, plantCount, PLANTS, sameEra, type PlantId } from '../game/paleoFlora'
import { demoBiomeAllowed } from '../game/demo'
import { SPECIES_IDS, type SpeciesId } from '../game/speciesCatalog'
import { t } from '../i18n'
import { bar, el, section, tip } from './dom'
import { plantPlateUrl } from './portraits'
import { countryNames, joinList, picture } from './realFacts'
import { plantFace, speciesFaces } from './speciesFaces'

/** Lámina abierta; sobrevive a las reconstrucciones de la pestaña. */
let open: PlantId = 'ginkgo'
/** Retratos de quienes vivieron entre ellas. */
const NEIGHBOURS = 24

/** De las plantas que faltan en sus islas, la que se busca antes que esta (los indicios van de una en una). */
function before(world: GameWorld, id: PlantId): PlantId | null {
  const flora = world.album.state.flora
  const homes = PLANTS[id].homes.filter(demoBiomeAllowed)
  let first: PlantId | null = null
  for (const b of homes) {
    const next = PLANT_IDS.find((p) => !knowsPlant(flora, p) && PLANTS[p].homes.includes(b)) ?? null
    // En cuanto haya una isla donde le toca a ella, no hay que esperar a nadie.
    if (next === id) return null
    first ??= next
  }
  return first
}

function sheet(world: GameWorld, id: PlantId, onSpecies: (id: SpeciesId) => void): HTMLElement[] {
  const d = PLANTS[id]
  const plant = t(`plant.${id}`)
  const where = joinList(d.homes.filter(demoBiomeAllowed).map((b) => t(`biome.${b}.name`)))
  if (!knowsPlant(world.album.state.flora, id)) {
    const need = cluesNeeded(id, world.expedition.state.seed)
    const have = Math.min(need, world.album.state.flora.clues[PLANT_IDS.indexOf(id)] ?? 0)
    const track = bar('#84cc16')
    track.set(have / need)
    const first = before(world, id)
    return [
      el('div', 'tb-strong', t('ui.plants.unknown')),
      el('div', 'tb-small', t('ui.plants.where', { list: where })),
      el('div', 'tb-small tb-muted', t('ui.plants.clues', { n: have, max: need })),
      track.root,
      ...(first ? [el('div', 'tb-small tb-muted', t('ui.plants.first', { name: t(`plant.${first}`) }))] : []),
    ]
  }
  const grid = el('dl', 'tb-real')
  const [from, to] = d.ma
  const rows: [string, string][] = [
    [t('ui.real.sci'), d.sci],
    [t('ui.plants.group'), t(`plantGroup.${d.group}`)],
    [t('ui.real.when'), to === 0 ? t('ui.plants.alive', { a: from }) : t('ui.plants.age', { a: from, b: to })],
    [t('ui.plants.height'), d.metres === null ? t('ui.plants.noHeight') : t('ui.plants.upTo', { m: d.metres })],
    [t('ui.real.found'), countryNames(d.at)],
  ]
  rows.forEach(([k, v], i) => grid.append(el('dt', 'tb-muted', k), el('dd', i === 0 ? 'tb-real-sci' : '', v)))
  const peers = SPECIES_IDS.filter((s) => sameEra(id, s))
  return [
    el('div', 'tb-strong', plant),
    picture('tb-lamina', plantPlateUrl(id), t(d.metres === null ? 'ui.plants.plateNo' : 'ui.plants.plate', { name: plant })),
    el('div', 'tb-small tb-muted tb-center', t(d.metres === null ? 'ui.plants.plateNo' : 'ui.plants.plate', { name: plant })),
    grid,
    el('div', 'tb-small tb-fact', t(`plant.${id}.text`)),
    el('div', 'tb-small tb-muted', t('ui.plants.where', { list: where })),
    ...(peers.length > 0 ? [el('div', 'tb-small tb-strong', t('ui.plants.with')), speciesFaces(world, peers.slice(0, NEIGHBOURS), onSpecies)] : []),
  ]
}

/** (L5·60) Paleobotánica: doce plantas de verdad que se encuentran siguiendo sus indicios, con su lámina y su ficha. */
export function plantBlock(world: GameWorld, onSpecies: (id: SpeciesId) => void): HTMLElement {
  const pool = PLANT_IDS.filter(plantAllowed)
  const sec = section(t('ui.plants.title', { n: plantCount(world.album.state.flora), total: pool.length }), 'seed')
  sec.dataset['anchor'] = 'plants'
  sec.append(el('div', 'tb-small tb-muted', t('ui.plants.hint')))
  if (!pool.includes(open)) open = 'ginkgo'
  const grid = el('div', 'tb-grid tb-faces')
  const card = el('div', 'tb-card tb-col')
  const tiles = pool.map((id) => {
    const known = knowsPlant(world.album.state.flora, id)
    const b = el('button', known ? 'tb-tile' : 'tb-tile locked')
    b.type = 'button'
    b.dataset['interactive'] = ''
    const label = known ? t(`plant.${id}`) : t('ui.plants.unknown')
    tip(b, label)
    b.setAttribute('aria-label', label)
    b.append(plantFace(id, known))
    b.addEventListener('click', (ev) => {
      ev.stopPropagation()
      open = id
      paint()
    })
    grid.append(b)
    return { id, b }
  })
  const paint = (): void => {
    for (const q of tiles) {
      q.b.classList.toggle('active', q.id === open)
      q.b.setAttribute('aria-pressed', String(q.id === open))
    }
    card.replaceChildren(...sheet(world, open, onSpecies))
  }
  paint()
  sec.append(grid, card)
  return sec
}
