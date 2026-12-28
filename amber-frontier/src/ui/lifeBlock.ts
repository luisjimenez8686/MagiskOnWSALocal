import type { GameWorld } from '../game/GameWorld'
import { feastDay, personaOf, type Life, type PersonaId } from '../game/park/Life'
import type { SpeciesId } from '../game/speciesCatalog'
import { BIOMES } from '../game/world/biomes'
import { getLocale, LOCALE_INFO, t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { lookName } from './breedBlock'
import { button, el, tip } from './dom'
import { dinoLookUrl, dinoPortraitUrl, portraitImg } from './portraits'

/** Recintos con las hojas abiertas y cuál enseñan (número del ejemplar); sobreviven a las reconstrucciones de la pestaña. */
const open = new Map<SpeciesId, number>()

const PERSONA_ICON: Readonly<Record<PersonaId, IconId>> = {
  curious: 'eye', sleepy: 'moon', glutton: 'fruit', playful: 'ball', lookout: 'herd_watch', photogenic: 'camera',
}
const DAY_MS = 86_400_000

const line = (icon: IconId, text: string, cls = ''): HTMLElement => {
  const row = el('div', `tb-life-line ${cls}`)
  row.append(iconImg(icon), el('span', 'tb-grow', text))
  return row
}

/** (L5·40) Hojas de vida de un recinto: una tira con sus ejemplares y la ficha compacta del elegido. */
export function lifeSheets(world: GameWorld, id: SpeciesId): { root: HTMLElement; update: () => void } {
  const root = el('div', 'tb-col')
  const btn = button('', () => {
    if (open.has(id)) open.delete(id)
    else open.set(id, 0)
    paint()
  }, 'scroll')
  const label = document.createTextNode('')
  btn.append(label)
  const panel = el('div', 'tb-col')
  root.append(btn, panel)
  const fmt = new Intl.DateTimeFormat(LOCALE_INFO[getLocale()].htmlLang, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  const date = (day: number): string => fmt.format(new Date(day * DAY_MS))
  let last = ''

  const face = (l: Life, cub: boolean, cls: string): HTMLImageElement =>
    portraitImg(l.rare && l.morph === 'normal' && !cub ? dinoPortraitUrl(id, true) : dinoLookUrl(id, l), cls)

  const paint = (): void => {
    const park = world.park
    const lives = park.lives(id)
    const at = open.get(id)
    label.textContent = at === undefined ? t('ui.life.open', { n: lives.length }) : t('ui.life.close')
    btn.classList.toggle('active', at !== undefined)
    btn.setAttribute('aria-expanded', String(at !== undefined))
    panel.replaceChildren()
    panel.hidden = at === undefined
    root.hidden = lives.length === 0
    if (at === undefined) return
    const lead = park.leaderOf(id)
    const cubs = park.cubsOf(id)
    const l = lives.find((o) => o.n === at) ?? lives.find((o) => o.n === lead) ?? lives[0]
    if (!l) return
    if (lives.length > 1) {
      const strip = el('div', 'tb-strip')
      for (const o of lives) {
        const b = el('button', o === l ? 'tb-strip-item active' : 'tb-strip-item')
        b.type = 'button'
        b.setAttribute('data-interactive', '')
        b.setAttribute('aria-pressed', String(o === l))
        tip(b, `${t('ui.life.name', { n: o.n })} · ${t(`persona.${personaOf(id, o.n)}`)}`)
        b.append(face(o, cubs.includes(o.n), 'tb-strip-img'))
        b.addEventListener('click', (ev) => {
          ev.stopPropagation()
          open.set(id, o.n)
          const x = strip.scrollLeft
          paint()
          const again = panel.querySelector('.tb-strip')
          if (again) again.scrollLeft = x
        })
        strip.append(b)
      }
      panel.append(strip)
    }
    const cub = cubs.includes(l.n)
    const persona = personaOf(id, l.n)
    const card = el('div', 'tb-life')
    const top = el('div', 'tb-row')
    const who = el('div', 'tb-grow tb-col')
    const title = el('div', 'tb-row tb-small')
    title.append(el('span', 'tb-strong', t('ui.life.name', { n: l.n })), el('span', 'tb-muted', t(cub ? 'ui.life.cub' : 'ui.life.adult')))
    const mark = el('span', 'tb-life-persona')
    mark.append(iconImg(PERSONA_ICON[persona]), el('span', '', t(`persona.${persona}`)))
    who.append(title, mark)
    top.append(face(l, cub, 'tb-life-face'), who)
    card.append(top, el('div', 'tb-small tb-muted', t(`persona.note.${persona}`)))
    const today = park.today
    const days = Math.max(0, today - l.day)
    if (l.n === lead) card.append(line('leader', t('ui.life.leader'), 'tb-gold'))
    const when = date(l.day)
    card.append(
      line('signpost', l.from === 'before' || l.from === 'lab' || l.from === 'born' ? t(`ui.life.${l.from}`, { date: when }) : t('ui.life.from', { biome: BIOMES[l.from].name, date: when })),
      line('clade', t('ui.life.gen', { g: l.gen, look: l.rare && l.morph === 'normal' ? t('ui.life.rare') : lookName(l) })),
      l.feast === today && today > 0
        ? line('gift', t('ui.life.feast'), 'tb-gold')
        : line('calendar', t(days === 0 ? 'ui.life.new' : days === 1 ? 'ui.life.day' : 'ui.life.days', { n: days, date: date(feastDay(l.day, today)) })),
    )
    const shot = world.album.state.entries[id]
    const photo = line('camera', shot.photos > 0 ? t('ui.life.photo', { moment: t(`ui.moment.${shot.bestMoment}`) }) : t('ui.life.noPhoto'))
    if (shot.photos > 0 && shot.stars > 0) photo.append(el('span', 'tb-life-stars', '\u2605'.repeat(shot.stars)))
    card.append(photo, line('fence', t('ui.life.escapes', { n: l.escapes })))
    panel.append(card)
  }

  return {
    root,
    update: () => {
      const e = world.park.enclosure(id)
      if (!e) return
      const shot = world.album.state.entries[id]
      // Con las hojas cerradas basta el número; abiertas, todo lo que enseñan.
      const now = open.has(id) ? `${world.park.today}|${e.babies}|${shot.photos}|${shot.stars}|${e.life.join(';')}` : String(e.life.length)
      if (now === last) return
      last = now
      paint()
    },
  }
}
