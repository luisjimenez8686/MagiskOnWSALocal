/**
 * Eventos que la lógica emite para las capas de presentación (audio, guardado...).
 * La lógica nunca llama directamente al audio ni al storage.
 */
export type GameEvent =
  | { type: 'hit'; crit: boolean; target: 'hero' | 'enemy' }
  | { type: 'manualHit' }
  | { type: 'enemyKilled'; boss: boolean }
  | { type: 'coin' }
  | { type: 'levelUp'; level: number }
  | { type: 'pomodoroBoss' }
  | { type: 'heroDown' }
  | { type: 'loot'; rarity: string }
  | { type: 'frenzy' }
  | { type: 'boost' }
  | { type: 'progressChanged' }

export class EventQueue {
  private events: GameEvent[] = []

  push(event: GameEvent): void {
    this.events.push(event)
  }

  /** Devuelve y vacía los eventos pendientes. */
  drain(): GameEvent[] {
    if (this.events.length === 0) return EMPTY
    const out = this.events
    this.events = []
    return out
  }
}

const EMPTY: GameEvent[] = []
