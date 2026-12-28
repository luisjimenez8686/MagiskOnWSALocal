import { t } from '../i18n'
import type { GameWorld } from '../game/GameWorld'
import { packCredit } from './packsBlock'
import { ownCrest, PIONEER_CREST } from '../game/progression/Pioneer'
import { CREST_COLORS, CREST_ICONS, type Crest, packCrest, PAINT_IDS, paintGoal, type PaintId, paintUnlocked, SHIELD_IDS, STYLE_IDS, styleGoal, type StyleId, styleUnlocked } from '../game/progression/Livery'
import { crestArt, crestRev, setCrest } from '../render/Crest'
import { vehicleSwatch } from '../render/vehicles/livery'
import { vehiclePreview } from '../render/vehicles/preview'
import { button, el, section, setText, tip } from './dom'

interface Block {
  root: HTMLElement
  update: () => void
}

/** (L4·46) Guardarropa: pintura del todoterreno, el camión, el Ámbar Rover y los submarinos. */
export function paintBlock(world: GameWorld): Block {
  const root = section(t('ui.paint.title'), 'vehicle')
  const view = el('div', 'tb-paint-view')
  view.setAttribute('role', 'img')
  const grid = el('div', 'tb-paint-grid')
  const status = el('div', 'tb-small tb-muted')
  let shown: PaintId = world.livery.paint
  let drawn = ''
  const btns = PAINT_IDS.map((id) => {
    const b = button(t(`paint.${id}`), () => {
      shown = id
      world.setPaint(id)
      update()
    })
    const sw = el('span', 'tb-paint-swatch')
    const [a, c] = vehicleSwatch(id)
    sw.style.background = `linear-gradient(135deg, ${a} 50%, ${c} 50%)`
    b.prepend(sw)
    grid.append(b)
    return b
  })
  root.append(view, grid, status)
  function update(): void {
    const { archive } = world.endgame
    setCrest(world.crest)
    const key = `${shown}|${crestRev}|${world.crew.vehicle}`
    if (key !== drawn) {
      drawn = key
      view.replaceChildren(vehiclePreview(shown, world.crew.vehicle))
      view.setAttribute('aria-label', t(`paint.${shown}`))
    }
    PAINT_IDS.forEach((id, i) => {
      const b = btns[i]
      if (!b) return
      b.classList.toggle('active', id === world.livery.paint)
      b.classList.toggle('locked', !paintUnlocked(id, archive))
      b.setAttribute('aria-pressed', String(id === world.livery.paint))
    })
    const g = paintGoal(shown, archive)
    const open = g.have >= g.need
    setText(status, open ? t(`paint.${shown}.text`) : t('ui.paint.locked', { need: t(`paint.need.${shown}`, { n: g.need }), have: g.have, n: g.need }))
  }
  return { root, update }
}

/** Muestra de cada estilo del Parque: lo que más se ve de cada uno. */
const STYLE_SWATCH: Readonly<Record<StyleId, readonly [string, string]>> = {
  timber: ['#c08148', '#e8d9b8'], canyon: ['#c8693c', '#e6b07c'], steel: ['#93a4b4', '#d6eef6'], amber: ['#5a3422', '#f0b440'],
}

/** (L5·49) Estilo de las barandas, las farolas, los bancos y el empedrado del Parque. */
export function styleBlock(world: GameWorld): Block {
  const root = el('div', 'tb-col')
  root.dataset['anchor'] = 'style'
  const grid = el('div', 'tb-paint-grid')
  const status = el('div', 'tb-small tb-muted')
  let shown: StyleId = world.livery.style
  const btns = STYLE_IDS.map((id) => {
    const b = button(t(`style.${id}`), () => {
      shown = id
      world.setStyle(id)
      update()
    })
    const sw = el('span', 'tb-paint-swatch')
    const [a, c] = STYLE_SWATCH[id]
    sw.style.background = `linear-gradient(135deg, ${a} 50%, ${c} 50%)`
    b.prepend(sw)
    grid.append(b)
    return b
  })
  root.append(el('div', 'tb-small tb-strong', t('ui.style.title')), el('div', 'tb-small tb-muted', t('ui.style.hint')), grid, status)
  function update(): void {
    const { archive } = world.endgame
    STYLE_IDS.forEach((id, i) => {
      const b = btns[i]
      if (!b) return
      b.classList.toggle('active', id === world.livery.style)
      b.classList.toggle('locked', !styleUnlocked(id, archive))
      b.setAttribute('aria-pressed', String(id === world.livery.style))
    })
    const g = styleGoal(shown, archive)
    setText(status, g.have >= g.need ? t(`style.${shown}.text`) : t('ui.paint.locked', { need: t(`style.need.${shown}`, { n: g.need }), have: g.have, n: g.need }))
  }
  return { root, update }
}

/** (L4·48) Editor del emblema de la Reserva: forma, figura, color de fondo y color de la figura. */
export function crestBlock(world: GameWorld): Block {
  const root = section(t('ui.crest.title'), 'crest')
  const top = el('div', 'tb-row')
  const view = el('div', 'tb-crest-view')
  view.setAttribute('role', 'img')
  view.setAttribute('aria-label', t('ui.crest.title'))
  const picks = el('div', 'tb-grow')
  top.append(view, picks)
  root.append(el('div', 'tb-small tb-muted', t('ui.crest.hint')), top)

  const set = (patch: Partial<Crest>): void => {
    world.setCrest(patch)
    update()
  }
  const shapes = el('div', 'tb-crest-row')
  const shapeBtns = SHIELD_IDS.map((shield) => {
    const b = button('', () => set({ shield }), undefined, 'tb-crest-btn')
    tip(b, t(`crest.shield.${shield}`))
    shapes.append(b)
    return b
  })
  const icons = el('div', 'tb-crest-row')
  const iconBtns = CREST_ICONS.map((icon) => {
    const b = button('', () => set({ icon }), undefined, 'tb-crest-btn')
    tip(b, t(`crest.icon.${icon}`))
    icons.append(b)
    return b
  })
  picks.append(shapes, icons)
  const row = (label: string, key: 'field' | 'mark'): HTMLButtonElement[] => {
    const line = el('div', 'tb-row tb-wrap')
    line.append(el('span', 'tb-small tb-crest-label', label))
    const list = CREST_COLORS.map((color, i) => {
      const s = el('button', 'tb-swatch')
      s.type = 'button'
      s.dataset['interactive'] = ''
      s.style.background = color
      tip(s, `${label}: ${t(`crest.color.${i as CrestColor}`)}`)
      s.addEventListener('click', () => set({ [key]: i }))
      line.append(s)
      return s
    })
    root.append(line)
    return list
  }
  const fields = row(t('ui.crest.field'), 'field')
  const marks = row(t('ui.crest.mark'), 'mark')

  // (L5·10) Los de los paquetes: se ponen encima del propio, que se conserva.
  const packBtns = world.packs.packs.flatMap((p) => p.crests.map((it) => {
    const key = `${p.id}/${it.id}`
    const b = button('', () => {
      world.setPackCrest(world.livery.pack === key ? '' : key)
      update()
    }, undefined, 'tb-crest-btn')
    b.append(crestArt(8, packCrest(it)))
    tip(b, `${it.name} \u00b7 ${packCredit(p)}`)
    return { b, key }
  }))
  if (packBtns.length > 0) {
    const line = el('div', 'tb-crest-row')
    line.append(...packBtns.map((x) => x.b))
    root.append(el('div', 'tb-small tb-muted', t('ui.packs.yours')), line)
  }
  // (L5·93) El de Pionero, si se tiene.
  const gift = ownCrest(PIONEER_CREST, world.endgame.archive)
  if (gift) {
    const b = button(t('ui.pioneer.crest'), () => {
      world.setPackCrest(world.livery.pack === PIONEER_CREST ? '' : PIONEER_CREST)
      update()
    }, undefined, 'tb-crest-btn tb-crest-own')
    b.prepend(crestArt(8, gift))
    root.append(b)
    packBtns.push({ b, key: PIONEER_CREST })
  }
  const packNote = el('div', 'tb-small tb-warn', t('ui.packs.missing'))
  root.append(packNote)

  let drawn = ''
  function update(): void {
    const c = world.livery.crest
    const own = world.livery.pack === '' || world.findCrest(world.livery.pack, world.endgame.archive) === null
    const key = `${c.shield}|${c.icon}|${c.field}|${c.mark}|${world.livery.pack}|${own ? 1 : 0}`
    if (key === drawn) return
    drawn = key
    view.replaceChildren(crestArt(18, world.crest))
    for (const x of packBtns) mark(x.b, x.key === world.livery.pack)
    packNote.hidden = world.livery.pack === '' || !own
    SHIELD_IDS.forEach((shield, i) => shapeBtns[i]?.replaceChildren(crestArt(8, { ...c, shield })))
    CREST_ICONS.forEach((icon, i) => iconBtns[i]?.replaceChildren(crestArt(8, { ...c, icon })))
    SHIELD_IDS.forEach((id, i) => mark(shapeBtns[i], own && id === c.shield))
    CREST_ICONS.forEach((id, i) => mark(iconBtns[i], own && id === c.icon))
    fields.forEach((b, i) => mark(b, own && i === c.field))
    marks.forEach((b, i) => mark(b, own && i === c.mark))
  }
  return { root, update }
}

type CrestColor = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

function mark(b: HTMLButtonElement | undefined, on: boolean): void {
  b?.classList.toggle('active', on)
  b?.setAttribute('aria-pressed', String(on))
}
