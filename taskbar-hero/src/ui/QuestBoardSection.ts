import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { formatQuestProgress, QUEST_DEFS, type QuestId } from '../game/progression/DailyQuestSystem'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'

interface QuestRow {
  el: HTMLElement
  title: HTMLElement
  desc: HTMLElement
  fill: HTMLElement
  count: HTMLElement
  reward: HTMLElement
  reroll: HTMLButtonElement
  claim: HTMLButtonElement
}

/**
 * Tablón de Contratos (pestaña Progreso): 3 filas con progreso, recompensa, [↻] y [Reclamar],
 * más la barra 0/3 → 3/3 con el Cofre del Gremio. Solo DOM: toda la lógica está en GameWorld.
 */
export class QuestBoardSection {
  readonly el: HTMLElement
  private readonly header = h('span', { class: 'muted small' })
  private readonly rows: QuestRow[] = []
  /** Misión mostrada en cada fila (cambia al rotar o re-tirar). */
  private readonly ids: Array<QuestId | null> = [null, null, null]
  private readonly totalFill = h('div', { class: 'fill' })
  private readonly totalText = h('span', { class: 'muted small' })
  private readonly chest: HTMLButtonElement
  private readonly rerollHint = h('div', { class: 'muted small' })

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    const list = h('div', { class: 'quest-list' })
    for (let i = 0; i < 3; i++) {
      const row = this.makeRow(i)
      this.rows.push(row)
      list.append(row.el)
    }
    this.chest = h(
      'button',
      {
        class: 'small-btn chest-btn',
        onclick: () => {
          if (world.openGuildChest()) this.refresh()
          else cb.playClick()
        },
      },
      '🎁 Abrir Cofre del Gremio',
    )
    this.el = h(
      'div',
      {},
      h('div', { class: 'section' }, 'Contratos del Día ', this.header),
      list,
      h(
        'div',
        { class: 'row quest-total' },
        h('div', { class: 'progress grow gold-fill' }, this.totalFill),
        this.totalText,
        this.chest,
      ),
      this.rerollHint,
    )
  }

  private makeRow(i: number): QuestRow {
    const title = h('span', { class: 'quest-title grow' })
    const desc = h('div', { class: 'muted small' })
    const fill = h('div', { class: 'fill' })
    const count = h('span', { class: 'small quest-count' })
    const reward = h('span', { class: 'small gold' })
    const reroll = h(
      'button',
      {
        class: 'small-btn',
        title: 'Cambiar este contrato por otro de su categoría (1 gratis al día)',
        onclick: () => {
          const id = this.ids[i]
          if (id && this.world.rerollQuest(id)) this.cb.playClick()
          this.refresh()
        },
      },
      '↻',
    )
    const claim = h(
      'button',
      {
        class: 'small-btn claim-btn',
        onclick: () => {
          const id = this.ids[i]
          if (id) this.world.claimQuest(id)
          this.refresh()
        },
      },
      'Reclamar',
    )
    const el = h(
      'div',
      { class: 'quest' },
      h('div', { class: 'row tight' }, title, reroll, claim),
      desc,
      h('div', { class: 'row tight' }, h('div', { class: 'progress grow' }, fill), count, reward),
    )
    return { el, title, desc, fill, count, reward, reroll, claim }
  }

  refresh(): void {
    const q = this.world.quests
    const quests = q.quests
    for (let i = 0; i < this.rows.length; i++) {
      const row = this.rows[i]
      const quest = quests[i]
      if (!row) continue
      row.el.hidden = !quest
      if (!quest) continue
      this.ids[i] = quest.id
      const def = QUEST_DEFS[quest.id]
      const reward = this.world.questReward(quest.id)
      setText(row.title, `📜 ${def.title}`)
      setText(row.desc, def.description)
      row.fill.style.width = `${Math.round((quest.progress / def.target) * 100)}%`
      setText(row.count, formatQuestProgress(quest))
      // Guardia Dominical: el valor ya viene duplicado; la etiqueta lo explica.
      const sunday = this.world.sundayMults.isActive ? ' ☀️2x' : ''
      setText(row.reward, `+${formatNumber(reward.gold)} Oro · +${formatNumber(reward.xp)} XP${sunday}`)
      toggleClass(row.el, 'ready', quest.completed && !quest.claimed)
      toggleClass(row.el, 'done', quest.claimed)
      row.reroll.hidden = quest.completed
      setDisabled(row.reroll, !q.canReroll)
      row.claim.hidden = !quest.completed
      setDisabled(row.claim, quest.claimed)
      setText(row.claim, quest.claimed ? '✓ Cobrado' : 'Reclamar')
    }
    const done = q.completedCount
    setText(this.header, `(${done}/3)`)
    setText(this.totalText, `${done}/3`)
    this.totalFill.style.width = `${Math.round((done / 3) * 100)}%`
    const opened = q.state.guildChestClaimed
    setDisabled(this.chest, !q.chestReady)
    toggleClass(this.chest, 'glow', q.chestReady)
    setText(this.chest, opened ? '✓ Cofre abierto' : '🎁 Abrir Cofre del Gremio')
    setText(
      this.rerollHint,
      q.canReroll ? 'Puedes cambiar 1 contrato hoy (↻). Cofre: mín. Raro + 10% XP.' : 'Cambio diario usado. Vuelve mañana para nuevos contratos.',
    )
  }
}
