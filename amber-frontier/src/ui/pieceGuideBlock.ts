import { isBiomeUnlocked } from '../game/ExpeditionSystem'
import type { GameWorld } from '../game/GameWorld'
import { SKELETON_PIECES, type SkeletonId } from '../game/sanctuary/Lab'
import type { PieceLead } from '../game/sanctuary/pieceGuide'
import { getLocale, LOCALE_INFO, t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { BIOME_ICON } from './biomeIcons'
import { biomeLock } from './biomeLock'
import { button, el, tip } from './dom'

/** Hueco que se está mirando; sobrevive a las reconstrucciones de la pestaña. */
let open: { id: SkeletonId; piece: number } | null = null
const ICON: Readonly<Record<PieceLead['source'], IconId>> = {
  buried: 'pickaxe', pit: 'dest_pit', bone: 'fossil', lair: 'signpost', tarpit: 'biome_marsh', apex: 'station_apex', fossil: 'eye',
}

const share = (v: number): string => (v * 100).toLocaleString(LOCALE_INFO[getLocale()].htmlLang, { maximumFractionDigits: v < 0.1 ? 1 : 0 })

/**
 * (L5·53) Guía de piezas de un esqueleto: una ficha por hueco; al tocar una que falta se ve dónde hay más probabilidades de hallarla en
 * este mundo, con un botón para ir.
 */
export function pieceGuide(world: GameWorld, id: SkeletonId, changed: () => void): { root: HTMLElement; update(): void } {
  const lab = world.lab
  const root = el('div', 'tb-col tb-guide')
  const chips = el('div', 'tb-choice')
  const panel = el('div', 'tb-col')
  root.append(chips, panel)
  const btns = SKELETON_PIECES.map((p, i) => {
    const b = button(t(`skeleton.piece.${p}`), () => {
      open = open?.id === id && open.piece === i ? null : { id, piece: i }
      changed()
    })
    chips.append(b)
    return b
  })
  let last = ''
  const update = (): void => {
    const piece = open?.id === id && !lab.hasPiece(id, open.piece) ? open.piece : -1
    const at = world.expedition.biome
    const key = `${lab.state.skeletons[id]}|${piece}|${piece < 0 ? '' : `${at}|${world.mine.islands[at]?.seed ?? 0}`}`
    if (key === last) return
    last = key
    root.hidden = lab.complete(id)
    btns.forEach((b, i) => {
      const got = lab.hasPiece(id, i)
      b.disabled = got
      b.classList.toggle('found', got)
      b.classList.toggle('active', piece === i)
      b.setAttribute('aria-expanded', String(piece === i))
      if (!got) tip(b, t('ui.guide.tap'))
    })
    panel.replaceChildren()
    panel.hidden = piece < 0
    if (piece < 0) return
    const home = world.pieceHome(id)
    panel.append(el('div', 'tb-small tb-strong', t('ui.guide.where', { piece: t(`skeleton.piece.${SKELETON_PIECES[piece] ?? 'skull'}`) })))
    if (!home) return
    const biome = t(`biome.${home}.name`)
    const top = el('div', 'tb-row tb-small')
    top.append(iconImg(BIOME_ICON[home]), el('span', 'tb-grow', t('ui.guide.home', { biome })))
    panel.append(top)
    for (const lead of world.pieceLeads(id, home)) {
      const row = el('div', 'tb-row tb-small')
      row.append(
        iconImg(ICON[lead.source]),
        el('span', 'tb-grow', lead.source === 'buried' ? t('ui.guide.buried', { n: lead.gallery + 1 }) : t(`ui.guide.${lead.source}`)),
        el('span', 'tb-strong', t('ui.guide.chance', { p: share(lead.chance) })),
      )
      panel.append(row)
    }
    if (home === at) panel.append(el('div', 'tb-small tb-good', t('ui.guide.here')))
    else if (isBiomeUnlocked(world.expedition.state, home, world.stars)) panel.append(button(t('ui.guide.go', { biome }), () => world.setBiome(home), 'expedition'))
    else panel.append(el('div', 'tb-small tb-muted', t('ui.guide.locked', { need: biomeLock(home) })))
  }
  return { root, update }
}
