import { demoBiomeAllowed } from '../game/demo'
import type { GameWorld } from '../game/GameWorld'
import { CURATED, curatedFacts, CURATED_IDS, curatedOf, type CuratedId } from '../game/world/curatedSeeds'
import { islandOf, seedFrom } from '../game/world/Island'
import { BIOMES, isPlayableBiome, type BiomeId } from '../game/world/biomes'
import { t } from '../i18n'
import { ISLE_MAP_H, ISLE_MAP_W, paintIslandMap } from '../render/IslandMap'
import { BIOME_ICON } from './biomeIcons'
import { button, copyText, el, section, setDisabled, setText, tip } from './dom'

/** Lo que se estaba mirando y desde qué mundo: la Tableta rehace el Mapa cuando algo cambia, y no debe perderse lo elegido. */
let draft: { readonly from: number; readonly text: string } | null = null

/**
 * Semilla del mundo: la que genera todas las islas de la partida. Se puede copiar para compartirla, escribir otra (número o
 * palabra), pedir una al azar o elegir una de las seis destacadas (L5·94), y ver cómo quedaría la isla elegida antes de
 * desembarcar en ese mundo.
 */
export function worldBlock(world: GameWorld, selected: () => BiomeId): { root: HTMLElement; update(): void } {
  const root = section(t('ui.seed.title'), 'seed')
  root.dataset['anchor'] = 'seed'
  const now = el('div', 'tb-strong tb-grow')
  // (L5·100) La promesa de `EXPANSION`: ninguna ampliación mueve un mundo ya empezado.
  tip(now, t('ui.seed.contract'))
  const copy = button(t('ui.sector.copy'), () => {
    void copyText(String(world.expedition.campaign.seed)).then((ok) => setText(copy, t(ok ? 'ui.sector.copied' : 'ui.sector.shareFail')))
  })
  const head = el('div', 'tb-row')
  head.append(now, copy)
  const input = el('input', 'tb-input tb-grow')
  input.placeholder = t('ui.seed.placeholder')
  input.maxLength = 40
  input.dataset['interactive'] = ''
  const here = world.expedition.campaign.seed
  input.value = draft?.from === here ? draft.text : String(here)
  const show = (text: string): void => {
    input.value = text
    draft = { from: world.expedition.campaign.seed, text }
  }
  input.addEventListener('input', () => show(input.value))
  const random = button(t('ui.seed.random'), () => {
    show(String(world.randomSeed()))
  }, 'rotate')
  const row = el('div', 'tb-row')
  row.append(input, random)
  // Las destacadas: cada una, con el icono de la isla que enseña lo suyo.
  const picks = el('div', 'tb-seeds')
  const chips = CURATED_IDS.filter((id) => demoBiomeAllowed(CURATED[id].biome)).map((id) => {
    const node = button(t(`seed.${id}.name`), () => {
      show(String(CURATED[id].seed))
    }, BIOME_ICON[CURATED[id].biome])
    picks.append(node)
    return { id, node }
  })
  const what = el('div', 'tb-small')
  const why = el('div', 'tb-small tb-strong')
  const map = el('canvas', 'tb-isle')
  map.width = ISLE_MAP_W
  map.height = ISLE_MAP_H
  const keep = el('div', 'tb-small tb-muted', t('ui.seed.keep'))
  const go = button(t('ui.seed.apply'), () => {
    const seed = seedFrom(input.value)
    if (seed !== null && world.setSeed(seed)) setText(copy, t('ui.sector.copy'))
  }, 'expedition')
  root.append(el('div', 'tb-small tb-muted', t('ui.seed.text')), head, el('div', 'tb-small tb-muted', t('ui.seed.picks')), picks, row, what, why, map, go, keep)

  const facts = new Map<CuratedId, string>()
  const factOf = (id: CuratedId): string => {
    let s = facts.get(id)
    if (s === undefined) {
      const [a, b] = curatedFacts(id)
      facts.set(id, (s = t(`seed.${id}.text`, { a, b })))
    }
    return s
  }
  let key = ''
  return {
    root,
    update: () => {
      const s = world.expedition.campaign
      const seed = seedFrom(input.value)
      const pick = selected()
      const star = seed === null ? null : (chips.find((c) => CURATED[c.id].seed === seed)?.id ?? null)
      // Una destacada enseña la isla por la que lo es; las demás, la elegida en el mapa.
      const biome = star ? CURATED[star].biome : isPlayableBiome(pick) ? pick : s.biome
      const own = seed === s.seed
      const seen = world.atlas.state.wonders[biome]
      const k = `${s.seed}|${s.cleared}|${s.biome}|${seed}|${biome}|${seen}`
      if (k === key) return
      key = k
      const mine = curatedOf(s.seed)
      setText(now, mine ? t('ui.seed.currentNamed', { n: s.seed, name: t(`seed.${mine}.name`) }) : t('ui.seed.current', { n: s.seed }))
      setText(what, seed === null ? t('ui.seed.empty') : t('ui.seed.other', { n: seed, biome: BIOMES[biome].name }))
      why.hidden = star === null
      if (star) setText(why, factOf(star))
      for (const c of chips) {
        c.node.classList.toggle('active', c.id === star)
        c.node.setAttribute('aria-pressed', String(c.id === star))
      }
      map.hidden = seed === null
      if (seed !== null) paintIslandMap(map, islandOf(biome, seed), -1, 0, seen, world.forksKnown || star === 'ring')
      setDisabled(go, seed === null || own)
      keep.hidden = own || seed === null
    },
  }
}
