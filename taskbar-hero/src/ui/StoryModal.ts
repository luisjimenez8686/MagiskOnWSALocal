import { t } from '../i18n'
import { CLASSES } from '../game/classes/ClassRegistry'
import type { GameWorld } from '../game/GameWorld'
import { CHARACTERS, getAct } from '../game/story/StoryCampaign'
import { h } from './dom'
import type { ModalHost } from './Modal'

/**
 * Diálogo de un acto de la Crónica: retrato del personaje (marco de su color), nombre, título y
 * texto, página a página. Al llegar al final se marca como leído. Cabe en el modal de 340 px.
 */
export function showStoryModal(modal: ModalHost, world: GameWorld, actId: string, playClick: () => void): void {
  const act = getAct(actId)
  if (!act) return
  let page = 0
  const render = (): void => {
    const line = act.lines[page]
    if (!line) return
    const who = CHARACTERS[line.speaker]
    const name = line.speaker === 'hero' ? t('story.you', { hero: CLASSES[world.progress.classId].name }) : who.name
    const last = page >= act.lines.length - 1
    const body = [
      h(
        'div',
        { class: 'story-dialog' },
        h('div', { class: 'story-portrait', style: `border-color:${who.color}` }, who.icon),
        h(
          'div',
          { class: 'story-text' },
          h('div', { class: 'story-speaker', style: `color:${who.color}` }, name, h('span', { class: 'muted small' }, ` · ${who.title}`)),
          h('div', { class: 'story-line' }, line.text),
        ),
      ),
      h('div', { class: 'muted small story-page' }, `${page + 1} / ${act.lines.length}`),
    ]
    modal.show(
      `story:${act.id}`,
      act.title,
      body,
      [
        ...(page > 0
          ? [
              {
                label: '◀',
                onClick: () => {
                  playClick()
                  page--
                  render()
                },
              },
            ]
          : []),
        {
          label: t(last ? 'common.close' : 'story.next'),
          primary: true,
          onClick: () => {
            playClick()
            if (last) {
              world.readStoryAct(act.id)
              modal.hide()
              return
            }
            page++
            render()
          },
        },
      ],
    )
  }
  render()
}
