import { MINE, PX_PER_METRE } from '../game/config'
import { clock } from '../game/endgame/Endgame'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { BIOMES, PLAYABLE_BIOMES } from '../game/world/biomes'
import { sound, type Sounding } from '../game/world/Depths'
import { levelText, mineLevel } from '../game/world/Levels'
import { MINE_TOOLS, stock, toolCost, type MineToolId } from '../game/world/Mine'
import { BIOME_MINERALS, MINERAL_IDS, MINERAL_TIER, type MineralId } from '../game/world/Minerals'
import { t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { paintTrace } from '../render/LiftArt'
import { MINE_PLAN_W, minePlanHeight, paintMinePlan } from '../render/mine/MineMap'
import { specimen } from '../render/mine/stamps'
import { button, el, section, setDisabled, setLabel, setText, toggle, tip } from './dom'
import { relayBlock } from './relayBlock'
import type { TabRender } from './types'

type Piece = MineralId | 'amber'
/** Del más corriente al más raro; el ámbar cierra la vitrina. */
const PIECES: readonly Piece[] = [...MINERAL_IDS, 'amber']
const TOOL_ICON: Readonly<Record<MineToolId, IconId>> = { pick: 'pickaxe', lamp: 'lantern', cart: 'minecart', props: 'timber' }
const TIERS = [0, 1, 2] as const

/** La pieza elegida se recuerda mientras la app está abierta. */
let picked: Piece = 'quartz'

/** Niveles · Mina: cómo va la de esta isla, el sismógrafo, el puesto de relevo, el equipo con el que se trabaja y la colección de minerales. */
export const renderMinePane: TabRender = (root, { world }) => {
  const isle = isleBlock(world)
  const seismo = seismoBlock(world)
  const relay = relayBlock(world, 'mine')
  const tools = toolBlock(world)
  const shelf = shelfBlock(world)
  tools.root.append(relay.root)
  root.append(isle.root, seismo.root, tools.root, shelf.root)
  return () => {
    isle.update()
    seismo.update()
    relay.update()
    tools.update()
    shelf.update()
  }
}

interface Block {
  readonly root: HTMLElement
  update(): void
}

/** La mina de la isla en curso: su corte, qué hace el equipo y cuándo bajará. */
function isleBlock(world: GameWorld): Block {
  const root = section(t('ui.mine.title'), 'mine')
  root.dataset['anchor'] = 'mine'
  const where = el('div', 'tb-small tb-strong')
  const plan = el('canvas', 'tb-isle')
  plan.width = MINE_PLAN_W
  const state = el('div', 'tb-small')
  const go = button(t('ui.mine.send'), () => {
    const v = world.mineVisit
    if (!v.on) world.orderMine()
    else if (v.leaving) v.travel(v.gallery)
    else v.leave()
  }, 'mine')
  const auto = toggle(t('ui.mine.auto'), world.mine.auto, (v) => world.setMineAuto(v))
  const box = auto.querySelector('input')
  const row = el('div', 'tb-row tb-wrap')
  row.append(go, auto)
  const stats = el('div', 'tb-small tb-muted')
  const deepStats = el('div', 'tb-small tb-muted')
  root.append(where, plan, state, row, el('div', 'tb-small tb-muted', t('ui.mine.how', { n: MINE.torchWood })), stats, deepStats)

  let key = ''
  return {
    root,
    update: () => {
      const v = world.mineVisit
      const m = world.mine
      const ex = world.expedition
      const f = world.mineField
      const at = v.on && v.phase !== 'ride' ? v.gallery : -1
      const k = f ? `${f.biome}|${f.isle.seed}|${f.isle.cycle}|${f.version}|${at}` : `${ex.biome}|-`
      if (k !== key) {
        key = k
        plan.hidden = f === null
        if (f) {
          // Hasta el nivel siguiente al del pozo: lo de más abajo aún no se conoce.
          const h = minePlanHeight(f)
          if (plan.height !== h) plan.height = h
          paintMinePlan(plan, f, at)
        }
      }
      const name = BIOMES[ex.biome].name
      if (f) {
        let p = 0
        for (let g = 0; g < MINE.galleries; g++) p += f.progress(g)
        setText(where, t('ui.mine.where', { isle: name, n: levelText(mineLevel(f.isle.deep - 1)), max: levelText(mineLevel(MINE.galleries - 1)), p: Math.floor((p / MINE.galleries) * 100) }))
      } else setText(where, t('ui.mine.new', { isle: name }))
      const going = !v.on && ex.trip.on && ex.trip.kind === 'mine'
      setText(state, v.on ? t('ui.mine.below', { n: levelText(v.level) }) : going ? t('ui.mine.going') : !m.auto ? t('ui.mine.never') : m.wait > 0 ? t('ui.mine.next', { t: clock(Math.ceil(m.wait)) }) : t('ui.mine.soon'))
      setLabel(go, t(!v.on ? 'ui.mine.send' : v.leaving ? 'ui.mine.stay' : 'ui.mine.leave'))
      setDisabled(go, v.on ? v.phase === 'ride' || v.phase === 'out' : going || !ex.canOrder || world.resting)
      if (box && box.checked !== m.auto) box.checked = m.auto
      stats.hidden = m.tiles === 0
      setText(stats, t('ui.mine.stats', { tiles: formatNumber(m.tiles), caves: formatNumber(m.caves), bones: formatNumber(m.skeletons) }))
      deepStats.hidden = m.vaults + m.lakes + m.seeds === 0
      setText(deepStats, t('ui.mine.deepStats', { v: formatNumber(m.vaults), l: formatNumber(m.lakes), s: formatNumber(m.seeds) }))
    },
  }
}

/** Lo que marca la aguja en cada galería de la mina de esta isla; se vuelve a medir solo cuando algo cambia. */
let sounded: { key: string; list: readonly Sounding[] } | null = null
export function soundings(world: GameWorld): readonly Sounding[] | null {
  const f = world.mineField
  if (!f) return null
  const key = `${f.isle.seed}|${f.isle.cycle}|${f.version}`
  if (sounded?.key !== key) sounded = { key, list: Array.from({ length: MINE.galleries }, (_, g) => sound(f, g)) }
  return sounded.list
}

/** La aguja, en palabras: primero lo que no se debe pasar por alto. */
export function readingOf(q: Sounding): readonly (readonly [kind: 'vault' | 'lake' | 'rich' | 'calm', text: string])[] {
  const out: (readonly ['vault' | 'lake' | 'rich' | 'calm', string])[] = []
  if (q.vault) out.push(['vault', t('ui.seismo.vault')])
  if (q.lake) out.push(['lake', t('ui.seismo.lake')])
  if (q.rich) out.push(['rich', t(q.c >= 0 ? 'ui.seismo.east' : 'ui.seismo.west', { m: Math.max(1, Math.round((Math.abs(q.c) * MINE.tile) / PX_PER_METRE)) })])
  if (out.length === 0) out.push(['calm', t(q.score > 0 ? 'ui.seismo.some' : 'ui.seismo.quiet')])
  return out
}

const DRUM_W = 34
const DRUM_H = 17

/** (L5·14) Sismógrafo: una tira con el temblor de las diez galerías y, en palabras, lo que conviene ir a buscar. */
function seismoBlock(world: GameWorld): Block {
  const root = section(t('ui.seismo.title'), 'seismo')
  const drum = el('div', 'seismo')
  const heads = Array.from({ length: MINE.galleries }, (_, i) => el('span', '', levelText(mineLevel(i))))
  const strip = el('canvas')
  strip.width = DRUM_W * MINE.galleries
  strip.height = DRUM_H
  drum.append(...heads, strip)
  const keys = el('div', 'tb-row tb-wrap tb-small tb-muted')
  for (const [k, text] of [['r', 'ui.seismo.keyRich'], ['v', 'ui.seismo.keyVault'], ['l', 'ui.seismo.keyLake']] as const) {
    const one = el('span', 'tb-row')
    one.append(el('i', `pip-${k}`), document.createTextNode(t(text)))
    keys.append(one)
  }
  const list = el('div', 'tb-col tb-small')
  root.append(drum, keys, list)
  let was: readonly Sounding[] | null = null
  let deep = -1
  return {
    root,
    update: () => {
      const now = soundings(world)
      root.hidden = now === null
      const f = world.mineField
      if (!now || !f || (now === was && deep === f.isle.deep)) return
      was = now
      deep = f.isle.deep
      const g = strip.getContext('2d')
      if (!g) return
      g.fillStyle = '#f0e6ca'
      g.fillRect(0, 0, strip.width, DRUM_H)
      now.forEach((q, i) => {
        const x = i * DRUM_W
        g.fillStyle = i % 2 ? '#e8dcba' : '#f0e6ca'
        g.fillRect(x, 0, DRUM_W, DRUM_H)
        g.fillStyle = '#d5c79f'
        g.fillRect(x, DRUM_H >> 1, DRUM_W, 1)
        paintTrace(g, x + 2, 1, DRUM_W - 4, DRUM_H - 2, q, f.isle.seed + i)
        heads[i]?.classList.toggle('shut', i >= f.isle.deep)
      })
      // Como mucho, cuatro avisos: antes los que ya están a mano.
      const news = now.flatMap((q, i) => readingOf(q).filter(([k]) => k !== 'calm').map(([k, text]) => ({ i, k, text }))).sort((a, b) => Number(a.i >= f.isle.deep) - Number(b.i >= f.isle.deep) || a.i - b.i).slice(0, 4)
      list.replaceChildren(...news.map((q) => {
        const row = el('div', q.i < f.isle.deep ? 'tb-row' : 'tb-row tb-muted')
        row.append(el('i', `pip-${q.k === 'rich' ? 'r' : q.k === 'vault' ? 'v' : 'l'}`), el('span', 'tb-strong', levelText(mineLevel(q.i))), el('span', 'tb-grow', q.text))
        return row
      }))
    },
  }
}

/** Picos, lámparas, vagoneta y entibado: lo que dan ahora y lo que cuesta el nivel siguiente. */
function toolBlock(world: GameWorld): Block {
  const root = section(t('ui.mine.tools'), 'pickaxe')
  const rows = MINE_TOOLS.map((id) => {
    const card = el('div', 'tb-card')
    const body = el('div', 'tb-grow')
    const pips = el('span', 'mine-pips')
    for (let k = 0; k < MINE.tools.max; k++) pips.append(el('i'))
    const head = el('div', 'tb-row')
    head.append(el('span', 'tb-strong', t(`ui.mine.${id}`)), pips)
    const fx = el('div', 'tb-small tb-muted')
    const cost = el('div', 'tb-row tb-wrap mine-cost')
    const chips = TIERS.map((tier) => {
      const c = el('span', `tb-small mine-tier t${tier}`)
      tip(c, t(`ui.mine.tier${tier}`))
      cost.append(c)
      return c
    })
    const btn = button('', () => world.upgradeMineTool(id), 'funds')
    const price = document.createTextNode('')
    btn.append(price)
    tip(btn, t('ui.mine.upgrade'))
    body.append(head, fx, cost)
    card.append(iconImg(TOOL_ICON[id], 'tb-icon-lg'), body, btn)
    root.append(card)
    return { id, pips, fx, cost, chips, btn, price }
  })
  return {
    root,
    update: () => {
      const m = world.mine
      for (const r of rows) {
        const lv = m.tools[r.id]
        const c = toolCost(m, r.id)
        for (let k = 0; k < r.pips.children.length; k++) r.pips.children[k]?.classList.toggle('on', k < lv)
        // Lo que se consigue con el siguiente (o con el último, si ya está al máximo).
        setText(r.fx, t(`ui.mine.${r.id}Fx`, { n: Math.round(MINE.tools[r.id] * Math.min(MINE.tools.max, lv + 1) * 100) }))
        r.cost.hidden = c === null
        let short = false
        if (c) for (const tier of TIERS) {
          const need = c.tiers[tier]
          const have = stock(m, tier)
          const chip = r.chips[tier]
          if (!chip) continue
          chip.hidden = need === 0
          chip.classList.toggle('tb-warn', have < need)
          if (have < need) short = true
          setText(chip, `${formatNumber(have)}/${formatNumber(need)}`)
        }
        const label = c ? formatNumber(c.funds) : t('ui.mine.max')
        if (r.price.data !== label) r.price.data = label
        setDisabled(r.btn, c === null || short || world.funds < c.funds)
      }
    },
  }
}

/** La vitrina: los quince minerales y el ámbar. Al elegir uno, qué es de verdad y dónde se encuentra. */
function shelfBlock(world: GameWorld): Block {
  const root = section('', 'mineral')
  const title = document.createTextNode('')
  root.querySelector('.tb-section-title')?.append(title)
  const grid = el('div', 'tb-grid mine-shelf')
  const name = el('div', 'tb-strong')
  const tier = el('span', 'tb-tag')
  const head = el('div', 'tb-row')
  head.append(name, tier)
  const fact = el('div', 'tb-small tb-fact')
  const count = el('div', 'tb-small')
  const where = el('div', 'tb-small tb-muted')
  const card = el('div', 'tb-card tb-col')
  card.append(head, fact, count, where)
  root.append(grid, card)
  const tiles = PIECES.map((id) => {
    const b = el('button', `tb-tile mine-tier t${tierOf(id)}`)
    b.type = 'button'
    b.setAttribute('data-interactive', '')
    const img = el('img', 'tb-tile-img')
    img.src = specimen(id).toDataURL('image/png')
    img.alt = ''
    img.draggable = false
    const n = el('span', 'mine-count')
    b.append(img, n)
    b.addEventListener('click', (ev) => {
      ev.stopPropagation()
      picked = id
      update()
    })
    grid.append(b)
    return { id, b, img, n }
  })
  const update = (): void => {
    const m = world.mine
    const found = (id: Piece): number => (id === 'amber' ? m.amber : m.found[id])
    let known = 0
    for (const q of tiles) {
      const n = found(q.id)
      if (n > 0) known++
      q.img.classList.toggle('unknown', n === 0)
      q.b.classList.toggle('locked', n === 0)
      q.b.classList.toggle('active', q.id === picked)
      setText(q.n, n === 0 ? '' : formatNumber(q.id === 'amber' ? n : m.minerals[q.id]))
      const label = n > 0 ? t(`mineral.${q.id}`) : t('ui.mine.unknown')
      tip(q.b, label)
    }
    const head = t('ui.mine.collection', { n: known, max: PIECES.length })
    if (title.data !== head) title.data = head
    const seen = found(picked) > 0
    setText(name, seen ? t(`mineral.${picked}`) : t('ui.mine.unknown'))
    setText(tier, t(`ui.mine.tier${tierOf(picked)}`))
    fact.hidden = !seen
    if (seen) setText(fact, t(`mineral.${picked}.fact`))
    count.hidden = !seen
    if (seen) setText(count, picked === 'amber' ? t('ui.mine.amberFound', { total: formatNumber(m.amber) }) : t('ui.mine.found', { n: formatNumber(m.minerals[picked]), total: formatNumber(m.found[picked]) }))
    setText(where, picked === 'amber' ? t('ui.mine.everywhere') : t('ui.mine.isles', { list: islesOf(picked) }))
  }
  return { root, update }
}

function tierOf(id: Piece): 0 | 1 | 2 {
  return id === 'amber' ? 1 : MINERAL_TIER[id]
}

function islesOf(id: MineralId): string {
  return PLAYABLE_BIOMES.filter((b) => BIOME_MINERALS[b].includes(id)).map((b) => BIOMES[b].name).join(', ')
}
