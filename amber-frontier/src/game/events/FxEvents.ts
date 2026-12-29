import type { RigKind } from '../ContainmentRig'
import type { WaveEventKind } from '../combat/WaveEvents'
import { FLOATING_TEXT, LIMITS, type DigLayer } from '../config'
import type { StationKind } from '../ExpeditionSystem'

/**
 * Eventos de PRESENTACIÓN (sonidos, UI) que la lógica emite y main.ts vacía cada frame.
 * La lógica nunca llama al audio ni al almacenamiento.
 */
/** Familias de voz: plano corporal, con los carnívoros bípedos separados en ágiles y grandes. */
export type VocalFamily = 'theropod' | 'raptor' | 'hadrosaur' | 'sauropod' | 'ceratopsian' | 'thyreophoran' | 'pterosaur' | 'marine' | 'crocodilian' | 'glider' | 'synapsid' | 'fish'

/** (L5·84) Turnos de los coros del Parque. */
export type ChoirPart = 'duskCall' | 'duskAnswer' | 'rainCall' | 'rainAnswer'

export type GameEvent =
  | { type: 'click' }
  /** El jugador toma el mando de una persona, o lo suelta. */
  | { type: 'command'; on: boolean }
  /** (L2·24) Combo de sinergia (Foto de Portada y/o Muestra Intacta). */
  | { type: 'synergyProc'; cover: boolean; intact: boolean }
  | { type: 'track' }
  | { type: 'photo' }
  /** (L5·26) Un paraje queda dibujado en el cuaderno. */
  | { type: 'sketch' }
  | { type: 'fork' }
  /** (L5·29) Se abre una línea de suministro entre dos islas vecinas. */
  | { type: 'supply' }
  /** (L5·30) Una pieza calibrada estrena detalles. */
  | { type: 'seal' }
  /** (L3·19) Se abrió un Tour VIP del monorraíl. */
  | { type: 'tour' }
  /** (L5·3) El barco zarpa, y llega. */
  | { type: 'setSail' }
  | { type: 'landfall' }
  /** (L5·5) Empieza un fenómeno del archipiélago. */
  | { type: 'phenomenon' }
  | { type: 'dna' }
  | { type: 'rescue'; species: string }
  | { type: 'hatch'; rare: boolean }
  | { type: 'levelUp' }
  | { type: 'ability'; id: 'flare' | 'calmProtocol' | 'burst' | 'scan' | 'perimeter' | 'turret' }
  | { type: 'incident' }
  | { type: 'incidentResolved' }
  /** Emergencia de contención del Parque (`dart`: un dardo que acierta de lleno, si se está viendo). */
  | { type: 'emergency'; stage: 'alert' | 'engage' | 'dart' | 'ultimate' | 'backup' | 'sedated' | 'resolved' | 'bounce' | RigKind }
  /** Trabajo de campo a la vista: llegan a la estación, un golpe de pico de los buenos (y en qué capa), y la dejan terminada. */
  | { type: 'station'; kind: StationKind; stage: 'start' | 'work' | 'done'; layer?: DigLayer }
  | { type: 'coin' }
  /** La mina: un golpe de pico, una casilla abierta, un hallazgo, una antorcha, la vagoneta al vaciarse y el ascensor. */
  | { type: 'mine'; what: 'pick' | 'break' | 'gem' | 'torch' | 'timber' | 'cart' | 'lift' | 'stop' | 'find' | 'cable' | 'slab' | 'unseal' | 'grotto' | 'seeds' | 'rest' }
  /** Los pilares del cielo: el helicóptero coge vueltas y se posa, salto en ala delta, tabla, puente entero, recogida y hallazgo. */
  | { type: 'sky'; what: 'spool' | 'land' | 'glide' | 'rope' | 'plank' | 'bridge' | 'work' | 'pick' | 'balloon' | 'find' | 'resin' | 'zip' | 'unhook' | 'rest' }
  /** «El Acecho»: rastro fresco, agachados, olfatea, mira, quietos a la orden, cruje una rama, lo que se vino a ver, descubiertos, a correr, los deja; sale a su encuentro, se les encara, forman, escarba, carga, lo frenan, se cuela, se calma, dardo y bengala; el corazón y el resuello del animal. */
  | { type: 'stalk'; what: 'trail' | 'creep' | 'watch' | 'greet' | 'sniff' | 'look' | 'safe' | 'still' | 'snap' | 'study' | 'climax' | 'spotted' | 'run' | 'halt' | 'lost' | 'ambush' | 'face' | 'stand' | 'gather' | 'rush' | 'held' | 'slip' | 'hit' | 'snatch' | 'cage' | 'landed' | 'calm' | 'dart' | 'flare' | 'beat' | 'breath' }
  /** (L4·4) Evento en plena oleada (cartel en la franja). */
  | { type: 'waveEvent'; kind: WaveEventKind | 'pair' }
  /** (L4·8) Domo de Emergencia desplegado. */
  | { type: 'dome' }
  /** (L4·7) Empieza la Fiebre de Ámbar. */
  | { type: 'fever' }
  | { type: 'complete' }
  /** (L4·83) Un esqueleto fósil entero, una inclusión de ámbar abierta, un Combo de definitivas y una pausa visual hecha. */
  | { type: 'skeletonDone' }
  | { type: 'inclusion' }
  | { type: 'comboUlt' }
  | { type: 'eyeDone' }
  | { type: 'achievement'; id: string }
  | { type: 'pomodoroDone' }
  | { type: 'breakOver' }
  /** (L5·74) Un horario ha cambiado los ajustes (Modo Reunión o Diorama Pacífico): hay que aplicarlos y guardarlos. */
  | { type: 'quietHours' }
  /** (L5·73) Boletín semanal listo. */
  | { type: 'bulletin' }
  | { type: 'modeChanged' }
  | { type: 'progressChanged' }
  /** (21) Vocalización procedural de una familia de dinosaurios. */
  | { type: 'vocal'; family: VocalFamily }
  /** (L5·84) Un turno de un coro: qué se canta y a qué lado se oye (−1 izquierda … 1 derecha). */
  | { type: 'choir'; part: ChoirPart; pan: number }
  /** (L5·87) Algo nuevo de verdad: una especie que no se conocía o un esqueleto entero. */
  | { type: 'unlock'; what: 'species' | 'skeleton' }
  /** (F6·49) Ping de sonar (dron o Escaneo del rastreador). */
  | { type: 'sonar' }
  /** (F6·48) Entrada en estado de flujo. */
  | { type: 'flow' }

export class EventQueue {
  private events: GameEvent[] = []
  private spare: GameEvent[] = []

  push(event: GameEvent): void {
    this.events.push(event)
  }

  /** Devuelve los eventos pendientes y deja la cola vacía (dos listas que se alternan). */
  drain(): readonly GameEvent[] {
    const out = this.events
    this.events = this.spare
    this.events.length = 0
    this.spare = out
    return out
  }
}

/** Texto flotante (+12 ADN, ¡Rescatado!...). Pool fijo de 24, sin asignar por frame. */
export interface FloatingText {
  text: string
  x: number
  y: number
  age: number
  color: string
  big: boolean
}

export class FloatingTextPool {
  readonly items: FloatingText[] = []
  private readonly pool: FloatingText[] = []

  spawn(text: string, x: number, y: number, color: string, big = false): void {
    if (this.items.length >= LIMITS.floatingTexts) this.recycle(0)
    const f = this.pool.pop() ?? { text: '', x: 0, y: 0, age: 0, color: '', big: false }
    f.text = text
    f.x = x
    f.y = y
    f.age = 0
    f.color = color
    f.big = big
    this.items.push(f)
  }

  private recycle(i: number): void {
    const f = this.items[i]
    if (!f) return
    this.items.splice(i, 1)
    this.pool.push(f)
  }

  update(dt: number): void {
    let w = 0
    for (let i = 0; i < this.items.length; i++) {
      const f = this.items[i]
      if (!f) continue
      f.age += dt
      f.y -= (FLOATING_TEXT.rise / FLOATING_TEXT.life) * dt
      if (f.age >= FLOATING_TEXT.life) this.pool.push(f)
      else this.items[w++] = f
    }
    this.items.length = w
  }

  /** Desplaza los textos con el scroll de la expedición. */
  scroll(dx: number, dy = 0): void {
    for (const f of this.items) {
      f.x -= dx
      f.y -= dy
    }
  }
}

/** Avisos en la esquina de la franja (logro, eclosión, incidente...). Máx. 3 a la vez. */
export interface Toast {
  title: string
  text: string
  color: string
  time: number
  life: number
}

export class ToastQueue {
  readonly items: Toast[] = []
  /** (L2·40) Diorama Pacífico: los avisos no se muestran. */
  muted = false
  /** Hay un cartel de la escena encima de su sitio: esperan sin gastar su tiempo de lectura. */
  waiting = false

  push(title: string, text: string, color = '#f59e0b', life = 4): void {
    if (this.muted) return
    if (this.items.length >= 3) this.items.shift()
    this.items.push({ title, text, color, time: 0, life })
  }

  update(dt: number): void {
    if (this.waiting) return
    let w = 0
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i]
      if (!it) continue
      it.time += dt
      if (it.time < it.life) this.items[w++] = it
    }
    this.items.length = w
  }
}
