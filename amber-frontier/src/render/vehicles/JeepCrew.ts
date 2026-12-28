import { FIELD_PROPS, GROUND_Y, VEHICLE_GAP } from '../../game/config'
import type { GameWorld } from '../../game/GameWorld'
import type { SpecialistId } from '../../game/SpecialistSystem'
import type { CrewMember } from '../../game/world/CrewStage'
import { driverBeat, MATE, type Passengers, RIDER, RIDERS } from '../FieldVehicles'
import { driverArt, DRIVER_HIP } from '../people/drivers'
import type { Kit } from '../people/kits'
import { moveFrame } from '../people/moves'
import { drawStrip } from '../people/sheets'
import type { SpecialistSheets } from '../people/SpecialistSheets'
import type { SceneLight } from '../SceneLight'
import { JEEP_HELM } from './JeepArt'

/** s que tarda el conductor de siempre en correrse al asiento de al lado. */
const SHIFT_SECONDS = 0.45
type Cast = { readonly members: readonly CrewMember[]; of(id: SpecialistId): CrewMember }

/**
 * (L5·69) Quienes viajan en el todoterreno: en cuanto sube, quien va al mando del equipo toma el volante y el conductor
 * de siempre pasa al asiento de al lado; detrás, los demás, cada uno en su plaza. Solo lee el mundo.
 */
export class JeepCrew {
  private readonly mates: HTMLCanvasElement[] = []
  /** 0: el conductor de siempre al volante; 1: ya en el otro asiento. */
  private shift = 0
  private last = 0

  constructor(private readonly light: SceneLight, private readonly dolls: SpecialistSheets) {}

  /** ¿Lleva el volante quien está al mando? (En la mina o en el cielo, el vehículo espera fuera.) */
  static led(w: GameWorld, cast: Cast): boolean {
    const id = w.formation()[0]
    return id !== undefined && cast.of(id).aboard && !w.mineVisit.on && !w.skyVisit.on
  }

  /** Van entre el fondo de la cabina y la puerta. `x`: punto de referencia del vehículo; `west`: se pinta en espejo. */
  draw(ctx: CanvasRenderingContext2D, w: GameWorld, cast: Cast, x: number, jolt: number, west: boolean, kit: Kit | null): void {
    const dt = w.time - this.last
    this.last = w.time
    const lead = JeepCrew.led(w, cast) ? (w.formation()[0] ?? null) : null
    // Tras un rato sin verse, ya está sentado donde toca.
    this.shift = lead === null ? 0 : dt > 1 || dt < 0 ? 1 : Math.min(1, this.shift + dt / SHIFT_SECONDS)
    if (w.mineVisit.on || w.skyVisit.on) return
    const left = Math.round(x - VEHICLE_GAP - FIELD_PROPS.jeep.w)
    const top = GROUND_Y - FIELD_PROPS.jeep.h + 2 - jolt
    let n = 0
    for (const m of cast.members) if (m.aboard && m.id !== lead && n < RIDERS.length) n++
    if (n === 0 && lead === null) return
    ctx.save()
    ctx.beginPath()
    ctx.rect(left, 0, FIELD_PROPS.jeep.w, top + RIDER.cut)
    ctx.clip()
    const all = cast.members
    let i = west ? n - 1 : 0
    for (let k = west ? all.length - 1 : 0; k >= 0 && k < all.length; k += west ? -1 : 1) {
      const m = all[k]
      if (!m?.aboard || m.id === lead || i < 0 || i >= n) continue
      const s = this.dolls.strip(m.id, w.team.member(m.id), w.wardrobe[m.id], kit, 'ride')
      // El del fondo va antes y algo más alto.
      drawStrip(ctx, this.light.of(s.canvas), moveFrame(s.move, w.time + i * 1.4, 1, 0), left + (RIDERS[i]?.x ?? 34), top + RIDER.top - (west ? i : n - 1 - i), false)
      i += west ? -1 : 1
    }
    if (lead !== null) {
      const mate = this.light.of(this.mateArt(driverBeat(w.time + 3)))
      const s = this.dolls.strip(lead, w.team.member(lead), w.wardrobe[lead], kit, 'drive')
      const u = this.shift * this.shift * (3 - 2 * this.shift)
      const side = west ? 1 : 0
      const mx = left + JEEP_HELM.x - DRIVER_HIP.x + Math.round(MATE.slip[side] * u)
      const my = top + JEEP_HELM.top - Math.round(MATE.lift[side] * u)
      // Hacia el oeste, el asiento de al lado es el del costado cercano.
      if (!west) ctx.drawImage(mate, mx, my)
      if (s.move === 'drive' || s.move === 'ride') drawStrip(ctx, this.light.of(s.canvas), moveFrame(s.move, w.time, 1, 0), left + JEEP_HELM.x, top + JEEP_HELM.top, false)
      if (west) ctx.drawImage(mate, mx, my)
    }
    ctx.restore()
  }

  private mateArt(f: number): HTMLCanvasElement {
    return (this.mates[f] ??= driverArt('mate', f))
  }

  /** Los mismos, para cuando el vehículo da la vuelta. */
  passengers(world: () => GameWorld, cast: (w: GameWorld) => Cast, kit: (w: GameWorld) => Kit | null): Passengers {
    const others = (w: GameWorld): readonly CrewMember[] => {
      const lead = w.formation()[0]
      return JeepCrew.led(w, cast(w)) ? cast(w).members.filter((m) => m.id !== lead) : cast(w).members
    }
    return {
      led: () => JeepCrew.led(world(), cast(world())),
      count: () => others(world()).length,
      art: (i, turn) => {
        const w = world()
        const m = others(w)[i] as CrewMember
        return this.dolls.seated(m.id, w.team.member(m.id), w.wardrobe[m.id], kit(w), turn)
      },
      driver: (sub, turn) => {
        const w = world()
        const id = w.formation()[0] ?? 'tracker'
        return this.dolls.driving(id, w.team.member(id), w.wardrobe[id], kit(w), sub ? 'pilot' : 'drive', turn)
      },
    }
  }
}
