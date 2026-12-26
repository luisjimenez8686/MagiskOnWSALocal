import { MINE, PX_PER_METRE, RAIL, RELAY, SKY } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { BIOMES } from '../game/world/biomes'
import { bare, linked, rootShown } from '../game/world/Depths'
import { levelText, mineLevel, skyLevel, skyMetres, skyZoneOf, zoneOf } from '../game/world/Levels'
import { floorY } from '../game/world/Mine'
import { cablesUp } from '../game/world/Heights'
import { t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { LIFT_H, LIFT_ROW, LIFT_ROWS, LIFT_W, paintLift } from '../render/LiftArt'
import { bar, button, el, setDisabled, setLabel, setText } from './dom'
import { markTab } from './keyboard'
import { readingOf, renderMinePane, soundings } from './minePane'
import { aheadLine } from './observatoryBlock'
import { renderSkyPane } from './skyPane'
import { liftRealm, setLiftRealm, type Realm } from './views'
import type { TabRender } from './types'
import { WEATHER_ICON } from './weatherIcons'

/** Nivel de cada fila de la columna, de +5 a −10. */
const levelAt = (row: number): number => SKY.levels - row

/**
 * (L5·20) Mapa · Niveles: el corte vertical de la isla, de +5 a −10. Un clic en un nivel y el equipo va; al lado, lo que hay
 * en el que se señala, y debajo, el panel de la mina o el del cielo.
 */
export const renderLevelsPane: TabRender = (root, ctx) => {
  const { world } = ctx
  const lift = liftBlock(world)
  root.append(lift.root)
  // Debajo, el equipo y los materiales de cada mundo; solo el que toca.
  const realms = (['mine', 'sky'] as const).filter((r) => world.panelShown(r))
  const pick = el('div', 'tb-choice tb-views')
  pick.hidden = realms.length < 2
  root.append(pick)
  const panes = new Map<Realm, { root: HTMLElement; update: () => void }>()
  const btns = new Map<Realm, HTMLButtonElement>()
  const show = (r: Realm): void => {
    setLiftRealm(r)
    if (!panes.has(r)) {
      const box = el('div')
      root.append(box)
      panes.set(r, { root: box, update: (r === 'mine' ? renderMinePane : renderSkyPane)(box, ctx) })
    }
    for (const [k, p] of panes) p.root.hidden = k !== r
    for (const [k, b] of btns) markTab(b, k === r)
    panes.get(r)?.update()
  }
  for (const r of realms) {
    const b = button(t(r === 'mine' ? 'ui.mine.title' : 'ui.sky.title'), () => {
      ctx.actions.uiSound('tab')
      show(r)
    }, r === 'mine' ? 'mine' : 'heli')
    btns.set(r, b)
    pick.append(b)
  }
  const asked = liftRealm()
  const here: Realm = world.level > 0 ? 'sky' : 'mine'
  const first = realms.find((r) => r === asked) ?? realms.find((r) => r === here) ?? realms[0]
  if (first) show(first)
  return () => {
    lift.update()
    for (const p of panes.values()) if (!p.root.hidden) p.update()
  }
}

interface Block {
  readonly root: HTMLElement
  update(): void
}

/** Lo que hay en un nivel: icono y texto. */
type Trait = readonly [icon: IconId, text: string, good: boolean]

function liftBlock(world: GameWorld): Block {
  const root = el('div', 'tb-section')
  root.dataset['anchor'] = 'levels'
  const box = el('div', 'lift')
  const shaft = el('div', 'lift-shaft')
  shaft.setAttribute('role', 'group')
  shaft.setAttribute('aria-label', t('ui.lift.title'))
  const canvas = el('canvas', 'lift-art')
  canvas.width = LIFT_W
  canvas.height = LIFT_H
  shaft.append(canvas)
  shaft.style.setProperty('--row', `${LIFT_ROW}px`)
  /** Nivel señalado con el ratón o el teclado, y el último elegido. */
  let over: number | null = null
  let picked: number | null = null
  const rows = Array.from({ length: LIFT_ROWS }, (_, i) => {
    const n = levelAt(i)
    const zone = n > 0 ? skyZoneOf(n - 1) : n < 0 ? zoneOf(-n - 1) : 'ground'
    const b = el('button', `lift-row z-${zone}`)
    b.type = 'button'
    b.setAttribute('data-interactive', '')
    b.append(el('span', 'lift-n', levelText(n)))
    const pips = el('span', 'lift-pips')
    const fill = el('i', 'lift-fill')
    b.append(pips, fill)
    b.addEventListener('click', (ev) => {
      ev.stopPropagation()
      picked = n
      world.goToLevel(n)
      update()
    })
    for (const ev of ['pointerenter', 'focus'] as const) b.addEventListener(ev, () => {
      over = n
      update()
    })
    for (const ev of ['pointerleave', 'blur'] as const) b.addEventListener(ev, () => {
      over = null
      update()
    })
    shaft.append(b)
    return { n, b, pips, fill, p: -1, marks: '' }
  })

  const side = el('div', 'lift-side')
  const face = el('span', 'level-face')
  const name = el('span', 'tb-strong')
  const head = el('div', 'tb-row')
  head.append(face, name)
  const how = el('div', 'tb-small tb-muted')
  const prog = bar('var(--amber)')
  const list = el('div', 'tb-col lift-traits')
  const ahead = aheadLine(world)
  const go = button('', () => world.goToLevel(shown()), 'nav_next')
  const why = el('div', 'tb-small tb-muted')
  side.append(head, how, prog.root, list, ahead.root, go, why, el('div', 'tb-small tb-muted lift-tip', t('ui.lift.how')))
  box.append(shaft, side)
  root.append(box)

  const shown = (): number => over ?? picked ?? world.level
  let art = ''
  let traitKey = ''
  const update = (): void => {
    const f = world.mineField
    const s = world.skyField
    const ex = world.expedition
    const k = [ex.biome, f?.isle.seed, f?.version, s?.isle.seed, s?.version, world.mine.relay, world.sky.relay].join('|')
    if (k !== art) {
      art = k
      paintLift(canvas, { sky: s, mine: f, seed: ex.island.seed % 9973, wet: ex.biome === 'coral_lagoon', relayMine: world.mine.relay, relaySky: world.sky.relay })
    }
    const at = world.level
    const to = world.heading
    const waves = soundings(world)
    for (const r of rows) {
      const open = openLevel(world, r.n)
      r.b.classList.toggle('shut', !open)
      r.b.classList.toggle('active', r.n === at)
      r.b.classList.toggle('going', to === r.n && r.n !== at)
      r.b.classList.toggle('over', r.n === shown())
      r.b.setAttribute('aria-disabled', String(!world.canReach(r.n)))
      const p = Math.round((r.n < 0 ? (f?.progress(-r.n - 1) ?? 0) : r.n > 0 ? (s?.progress(r.n - 1) ?? 0) : 0) * 100)
      if (p !== r.p) {
        r.p = p
        r.fill.style.height = `${p}%`
      }
      // Un punto de color por lo que marca el sismógrafo.
      const q = r.n < 0 ? waves?.[-r.n - 1] : undefined
      const marks = q ? `${q.rich ? 'r' : ''}${q.vault ? 'v' : ''}${q.lake ? 'l' : ''}` : ''
      if (marks !== r.marks) {
        r.marks = marks
        r.pips.replaceChildren(...[...marks].map((m) => el('i', `pip-${m}`)))
      }
    }
    detail(shown(), at, to)
  }

  const detail = (n: number, at: number, to: number | null): void => {
    const f = world.mineField
    const s = world.skyField
    const g = -n - 1
    const q = n - 1
    setText(face, levelText(n))
    face.classList.toggle('below', n < 0)
    face.classList.toggle('above', n > 0)
    setText(name, n === 0 ? t('ui.lift.surface') : n > 0 ? t(`sky.zone.${skyZoneOf(q)}`) : t(`mine.zone.${zoneOf(g)}`))
    const open = openLevel(world, n)
    const p = n < 0 ? (f?.progress(g) ?? 0) : n > 0 ? (s?.progress(q) ?? 0) : 0
    setText(how, n === 0
      ? BIOMES[world.expedition.biome].name
      : [n > 0 ? t('ui.lift.high', { m: skyMetres(q) }) : t('ui.lift.deep', { m: Math.round(floorY(g) / PX_PER_METRE) }), ...(open ? [t(n > 0 ? 'ui.lift.seen' : 'ui.lift.dug', { p: Math.floor(p * 100) })] : [])].join(' · '))
    prog.root.hidden = n === 0 || !open
    prog.set(p)
    const traits = traitsOf(world, n)
    const k = traits.map((x) => x.join()).join('|')
    if (k !== traitKey) {
      traitKey = k
      list.replaceChildren(...traits.map(([icon, text, good]) => {
        const row = el('div', good ? 'tb-row tb-small tb-good' : 'tb-row tb-small')
        row.append(iconImg(icon), el('span', 'tb-grow', text))
        return row
      }))
    }
    if (n === 0) ahead.update()
    else ahead.root.hidden = true
    const can = world.canReach(n)
    setLabel(go, n === at ? t('ui.lift.here') : n === to ? t('ui.lift.going') : t('ui.lift.go', { n: levelText(n) }))
    setDisabled(go, n === at || n === to || !can)
    go.hidden = !open
    why.hidden = open && (can || n === at || n === to)
    if (!why.hidden) setText(why, open ? t('ui.lift.busy') : shutText(world, n))
  }
  return { root, update }
}

function openLevel(world: GameWorld, n: number): boolean {
  if (n === 0) return true
  return n < 0 ? world.panelShown('mine') && -n <= (world.mineField?.isle.deep ?? 1) : world.panelShown('sky') && n <= (world.skyField?.isle.high ?? 1)
}

/** Qué falta para llegar a un nivel. */
function shutText(world: GameWorld, n: number): string {
  if (n > 0) return t('ui.lift.shut', { up: levelText(Math.max(0, Math.min(n - 1, world.skyField?.isle.high ?? 0))) })
  const g = -n - 1
  const f = world.mineField
  const deep = f?.isle.deep ?? 0
  if (g === deep && deep > 0) return t('ui.lift.dig', { up: levelText(mineLevel(g - 1)), c: Math.max(1, (MINE.unlock[g - 1] ?? 0) - (f?.advance(g - 1) ?? 0)) })
  return t('ui.lift.shut', { up: levelText(Math.min(0, n + 1)) })
}

/** Lo que se sabe de un nivel. */
function traitsOf(world: GameWorld, n: number): Trait[] {
  const out: Trait[] = []
  if (n === 0) {
    const w = world.weather.kind
    return [[WEATHER_ICON[w], t(`ui.weather.${w}`), false]]
  }
  if (n < 0) {
    const g = -n - 1
    const f = world.mineField
    if (g === RELAY.gallery && world.mine.relay) out.push(['relay', t('ui.lift.relay'), true])
    if (!f) return out
    if (linked(f, g)) out.push(['minecart', t('ui.lift.rails', { p: Math.round(RAIL.yield * 100) }), true])
    if (f.depths.vault.gallery === g && f.isle.vault.open) out.push(['vault', t('ui.lift.vaultOpen'), true])
    if (f.depths.lakes.some((q) => q.gallery === g && bare(f, q))) out.push(['water', t('ui.lift.lake'), true])
    if (f.depths.roots.some((q, i) => q.gallery === g && rootShown(f, i))) out.push(['seed', t('ui.lift.roots'), false])
    const q = soundings(world)?.[g]
    if (q) for (const [kind, text] of readingOf(q)) out.push([kind === 'vault' ? 'vault' : 'seismo', text, false])
    return out
  }
  const q = n - 1
  const s = world.skyField
  if (q === RELAY.tier && world.sky.relay) out.push(['relay', t('ui.lift.relay'), true])
  if (!s || q >= s.isle.high) return out
  if (cablesUp(s, q) > 0) out.push(['rope', t('ui.lift.zip'), true])
  if (s.heights.dome === q) out.push(['dome', t(s.isle.dome ? 'ui.lift.dome' : 'ui.lift.domeRuin'), s.isle.dome])
  if (s.heights.thermals.some((h) => h.tier === q)) out.push(['wing', t('ui.lift.thermal'), false])
  if (skyLevel(q) === SKY.levels) out.push(['fruit', t('ui.lift.resin'), false])
  return out
}
