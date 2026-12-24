import { TURNING } from '../game/config'
import type { SpeciesId } from '../game/speciesCatalog'
import { DINO_ANGLES, DINO_STEPS, DinoTurn } from './sprites/dinoTurn'
import type { BakedSheet } from './sprites/sheet'

/**
 * Darse la vuelta. Nadie se voltea de golpe ni se aplasta como una lámina: se pasa de cara, con volumen. `Turns`
 * recuerda hacia dónde se vio mirar a cada uno por última vez (una ficha por individuo, que se crea al verlo por
 * primera vez) y dice por dónde va su giro; `DinoTurns` guarda los ángulos horneados de cada lámina.
 */
interface Facing {
  dir: 1 | -1
  /** Momento en que empezó a girar y última vez que se le vio. */
  at: number
  seen: number
}

export class Turns {
  private readonly of = new WeakMap<object, Facing>()

  /** Avance 0–1 del giro hacia `dir` (1 = ya mira allí), si tarda `secs` segundos. */
  progress(who: object, dir: 1 | -1, time: number, secs: number): number {
    let f = this.of.get(who)
    if (!f) this.of.set(who, (f = { dir, at: -99, seen: time }))
    // Si no estaba a la vista, aparece ya vuelto.
    const away = time - f.seen > TURNING.forget || time < f.seen
    f.seen = time
    if (f.dir !== dir) {
      const done = Math.min(1, Math.max(0, (time - f.at) / secs))
      f.dir = dir
      // A medio girar, vuelve por donde iba.
      f.at = away ? -99 : time - (1 - done) * secs
    } else if (away) f.at = -99
    return Math.min(1, Math.max(0, (time - f.at) / secs))
  }
}

/** Lo que tarda en volverse un animal de `wide` px de largo: cuanto más grande, más despacio. */
export const turnSeconds = (wide: number): number => TURNING.base + wide * TURNING.perPx

/** Paso (0–9) que toca con avance `p`. */
export const turnStep = (p: number): number => Math.round(p * p * (3 - 2 * p) * DINO_STEPS)

/** De ese paso en adelante ya mira hacia el lado nuevo: la lámina va volteada. */
export const pastFront = (step: number): boolean => step > DINO_ANGLES

class DinoTurns {
  private readonly sheets = new WeakMap<HTMLCanvasElement, DinoTurn>()
  private last = -1

  private of(id: SpeciesId, sheet: BakedSheet): DinoTurn {
    let t = this.sheets.get(sheet.canvas)
    if (!t) this.sheets.set(sheet.canvas, (t = new DinoTurn(sheet, id)))
    return t
  }

  /** Va horneando los ángulos de lo que hay a la vista: como mucho uno por frame, para que no se note. */
  warm(id: SpeciesId, sheet: BakedSheet, time: number): void {
    if (time === this.last) return
    const t = this.of(id, sheet)
    if (t.ready) return
    this.last = time
    t.warm()
  }

  /** Lámina a `step` pasos de la vuelta (1–8): del 5 en adelante se dibuja volteada. */
  frame(id: SpeciesId, sheet: BakedSheet, step: number): HTMLCanvasElement {
    return this.of(id, sheet).frame(pastFront(step) ? DINO_STEPS - step : step)
  }
}

/** Una sola colección para todas las escenas: las láminas también son compartidas. */
export const dinoTurns = new DinoTurns()
