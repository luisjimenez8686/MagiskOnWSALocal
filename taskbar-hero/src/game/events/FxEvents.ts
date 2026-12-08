/**
 * Eventos de PRESENTACIÓN que la lógica emite para audio y UI (se vacían una vez por frame).
 * Los eventos de dominio (logros, bestiario, estadísticas) van por GameEventBus.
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
  /** Habilidad Definitiva lanzada (sonido por clase). */
  | { type: 'ultimate'; kind: 'holy' | 'arrowRain' | 'meteor' | 'banner' | 'hunterShot' | 'timeRift' }
  | { type: 'thunder' }
  | { type: 'boost' }
  | { type: 'progressChanged' }
  | { type: 'eventSpawned' }
  | { type: 'merchantOpened' }
  /** Encuentro de Camino: aparición (o bendición elegida en el Altar). */
  | { type: 'roadEvent'; kind: 'altar' | 'bard' | 'caravan' }
  /** Clic en el Altar: la UI abre el mini-popover de bendición anclado en (x, y) lógicos del canvas. */
  | { type: 'altarOpened'; x: number; y: number }
  | { type: 'achievement' }
  | { type: 'questReady' }
  /** Expansión AM: oferta de Reliquias lista para elegir. */
  | { type: 'relicOffer' }
  | { type: 'guildChest' }
  | { type: 'bastionBuilt' }
  /** Legendario o Mítico obtenido: fanfarria especial. */
  | { type: 'rareDrop'; rarity: string }
  /** Mecánica de familia de arma (parada, sísmico, runa...). */
  | { type: 'weaponProc'; mechanic: string }
  /** Un jefe avisa de un golpe (ventana de parada). */
  | { type: 'bossTelegraph' }
  /** Parada a tiempo (perfecta = últimos 0.22 s). */
  | { type: 'parry'; perfect: boolean }
  /** Se recogió un objeto del suelo (clic, mascota o automático). */
  | { type: 'dropCollected' }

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
