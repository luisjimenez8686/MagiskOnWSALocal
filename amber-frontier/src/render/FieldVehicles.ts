import { FIELD_PROPS, GROUND_Y, VEHICLE_GAP } from '../game/config'
import type { DroneMode } from '../game/crew/FieldCrew'
import type { PaintId } from '../game/progression/Livery'
import { crestRev } from './Crest'
import { driverArt, DRIVER_HIP } from './people/drivers'
import { moveFrame } from './people/moves'
import { drawStrip, type MoveStrip } from './people/sheets'
import type { SceneLight } from './SceneLight'
import { viewWidth } from './screen'
import { rocking } from './softLight'
import { fill, otri } from './sprites/hdDraw'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'
import { JEEP_AUX, JEEP_AXLES, JEEP_AXLE_Y, JEEP_LAMP, JEEP_DOOR, JEEP_HELM, JEEP_RADAR, JEEP_WHEEL_R, jeepBack, jeepFar, jeepFront, jeepRoom } from './vehicles/JeepArt'
import { jeepFace, jeepHalf, jeepShield, jeepShieldAt, jeepSpan, jeepTail } from './vehicles/JeepEnds'
import { beamArt, BEAM_Y, haloArt, HALO, rollFrame, wheel } from './vehicles/kit'
import { type Livery, liveryOf } from './vehicles/livery'
import { coneArt, droneArt, turretArt } from './vehicles/SmallArt'
import { PROP, SUB_HELM, SUB_LAMP, SUB_PROBE, subArt, subCabin, subDesk, subGlass, subInside, subOutside, subProp, subRoom, subShell, subShroud } from './vehicles/SubArt'
import { subFace, SUB_GLOBE, subSection, subSpan, subTail } from './vehicles/SubEnds'
import { type Seat, TurnArt, TURN_STEPS } from './vehicles/turn'
import { TRUCK_AXLES, TRUCK_AXLE_Y, TRUCK_H, TRUCK_W, TRUCK_WHEEL_R, truckArt } from './vehicles/TruckArt'

/**
 * (F5·42–43) Vehículos de la expedición, torreta, dron y burbujas de diálogo del equipo. Las láminas se hornean la
 * primera vez que salen; por frame solo se copian. Las ruedas giran según lo recorrido y quien conduce pestañea.
 */
const { w: JEEP_W, h: JEEP_H } = FIELD_PROPS.jeep
const { w: SUB_W, h: SUB_H } = FIELD_PROPS.sub
const { w: DRONE_W, h: DRONE_H } = FIELD_PROPS.drone
const { w: TURRET_W, h: TURRET_H } = FIELD_PROPS.turret
/** Distancia del centro del último especialista a la rueda trasera (para las rodadas en la nieve). */
export const JEEP_REAR_WHEEL = VEHICLE_GAP + JEEP_W - JEEP_AXLES[0]
const BUBBLE_FONT = '9px "Courier New", monospace'
/** (L4·16) Color del LED y del abanico de cada módulo del dron. */
const LED: Readonly<Record<DroneMode, string>> = { scan: '#38bdf8', photo: '#fde047', medic: '#34d399' }
const LAMP_COLOR = '#ffe9a8'
const SUB_LIGHT = '#d8fbff'
const DRONE_Y = GROUND_Y - 85
/** Lado de cada faro; el foco del submarino va en el centro. */
const PAIR = [-1, 1] as const
const CENTRE = [0] as const
/** El pico de los bocadillos. */
function tailArt(): HTMLCanvasElement {
  const c = createCanvas(9, 7)
  otri(ctx2d(c), 1, 0, 4, 5, 7, 0, '#f8fafc')
  return c
}
const CONE_H = GROUND_Y - 2 - (DRONE_Y + DRONE_H - 2)

/** Plazas de atrás: columna de la lámina de lado y hacia qué costado (px desde el centro; negativo, el lejano yendo al este). */
export const RIDERS = [{ x: 30, t: -15 }, { x: 42, t: 0 }, { x: 54, t: 15 }] as const
/** Volante a la derecha: yendo al este, quien conduce queda del lado de quien mira. */
const HELM_SIDE = 11
/** (L5·69) El otro asiento de delante: cuánto asoma por delante de quien conduce, yendo al este y al oeste (px), y a qué altura. */
export const MATE = { t: -12, slip: [8, -12], lift: [1, -2] } as const
/** De la celda de una persona a la lámina del todoterreno: eje, borde superior y hasta dónde asoma por encima de la puerta. */
export const RIDER = { axis: 48, top: JEEP_DOOR - 49, cut: JEEP_DOOR + 8 } as const

/** Quienes viajan detrás: cuántos son y su dibujo, sentados, en cada ángulo (1 de cara, −1 de espaldas). */
export interface Passengers {
  count(): number
  art(i: number, turn: number): HTMLCanvasElement
  /** (L5·69) ¿Lleva los mandos quien va al frente del equipo? Y su dibujo, conduciendo, en cada ángulo. */
  led(): boolean
  driver(sub: boolean, turn: number): HTMLCanvasElement
}

/** Gesto de quien conduce: 1 pestañea, 2 habla por radio de vez en cuando. */
export function driverBeat(time: number): number {
  const t = time % 7
  return t < 0.14 || (t > 3 && t < 3.14) ? 1 : t > 4.6 && t < 5.8 && Math.floor(t * 6) % 2 === 0 ? 2 : 0
}

export class FieldVehicles {
  private readonly jeepBacks: HTMLCanvasElement[] = []
  private readonly jeepEmpty: HTMLCanvasElement[] = []
  private readonly jeepFronts: HTMLCanvasElement[] = []
  private readonly jeepWheels: HTMLCanvasElement[] = []
  private readonly subs: HTMLCanvasElement[] = []
  private readonly subHulls: HTMLCanvasElement[] = []
  private subCab: HTMLCanvasElement | null = null
  private subTable: HTMLCanvasElement | null = null
  private readonly props: HTMLCanvasElement[] = []
  private shroud: HTMLCanvasElement | null = null
  private readonly trucks: HTMLCanvasElement[] = []
  private readonly truckWheels: HTMLCanvasElement[] = []
  private readonly turret: HTMLCanvasElement[] = []
  private readonly drone: Readonly<Record<DroneMode, HTMLCanvasElement[]>> = { scan: [], photo: [], medic: [] }
  private readonly cones: Partial<Record<DroneMode, HTMLCanvasElement>> = {}
  private beam: HTMLCanvasElement | null = null
  private subBeam: HTMLCanvasElement | null = null
  private readonly halo: HTMLCanvasElement[] = []
  private turning: { readonly sub: boolean; readonly level: number; readonly lit: boolean; readonly paint: PaintId; readonly rev: number; readonly led: boolean; readonly art: TurnArt } | null = null
  private readonly bubbles = new Map<string, HTMLCanvasElement>()
  private tail: HTMLCanvasElement | null = null

  private paint: PaintId = 'classic'
  private livery: Livery = liveryOf('classic')
  private rev = 0

  constructor(private readonly light: SceneLight) {}

  /** (L4·46 y 48) Pintura y emblema de la Reserva: si cambian, los vehículos se vuelven a pintar. */
  dress(paint: PaintId): void {
    if (paint === this.paint && this.rev === crestRev) return
    this.paint = paint
    this.rev = crestRev
    this.livery = liveryOf(paint)
    this.jeepBacks.length = this.jeepEmpty.length = this.jeepFronts.length = this.subs.length = this.subHulls.length = this.trucks.length = 0
  }

  /** Todoterreno detrás del grupo (`x`: su punto de referencia, `GameWorld.vehicleX`); `px` = lo recorrido; `lit` = faros. */
  drawJeepBack(ctx: CanvasRenderingContext2D, x: number, time: number, px: number, moving: boolean, level: number, led: boolean): void {
    const left = Math.round(x - VEHICLE_GAP - JEEP_W)
    const f = driverBeat(time)
    // Con el líder al volante, el fondo va vacío y a los de delante los pinta `JeepCrew`.
    const img = led ? (this.jeepEmpty[level] ??= jeepBack(-1, level, this.livery)) : (this.jeepBacks[level * 3 + f] ??= jeepBack(f, level, this.livery))
    ctx.drawImage(this.light.of(img), left, GROUND_Y - JEEP_H + 2 - this.jolt(px, moving))
  }

  /** Bote de la carrocería con las piedras del camino (px). */
  jolt(px: number, moving: boolean): number {
    return moving && Math.floor(px / 11) % 2 === 0 ? 1 : 0
  }

  /** Lo que queda por delante de quien viaja: chapa, parabrisas, techo y ruedas. */
  drawJeepFront(ctx: CanvasRenderingContext2D, x: number, time: number, px: number, moving: boolean, level: number, lit: boolean): void {
    const left = Math.round(x - VEHICLE_GAP - JEEP_W)
    const top = GROUND_Y - JEEP_H + 2
    const body = top - this.jolt(px, moving)
    const n = level * 2 + (lit ? 1 : 0)
    ctx.drawImage(this.light.of(this.jeepFronts[n] ??= jeepFront(level, lit, this.livery)), left, body)
    if (lit) {
      // Los faros encendidos no se apagan con la noche.
      fill(ctx, left + JEEP_LAMP.x - 4, body + JEEP_LAMP.y - 2, 4, 5, LAMP_COLOR)
      fill(ctx, left + JEEP_LAMP.x - 3, body + JEEP_LAMP.y - 1, 2, 3, '#fffdf0')
    }
    const k = rollFrame(px, JEEP_WHEEL_R)
    const img = this.light.of(this.jeepWheels[k] ??= wheel(JEEP_WHEEL_R, k))
    for (const a of JEEP_AXLES) ctx.drawImage(img, left + a - img.width / 2, top + JEEP_AXLE_Y - img.width / 2)
    // (L4·17) El georradar late mientras barre el suelo.
    if (level >= 3 && Math.floor(time * 3) % 3 === 0) fill(ctx, left + JEEP_RADAR.x - 8, body + JEEP_RADAR.y + 1, 19, 1, '#eaffff')
  }

  /**
   * El vehículo dando la vuelta. `yaw`: 0 mira al este, 1 al oeste; `rear`: gira de espaldas a quien mira. `cx`: centro
   * en pantalla; `riders`, quienes van detrás: los mismos, con lo que llevan puesto, en todos los ángulos.
   */
  drawTurning(ctx: CanvasRenderingContext2D, cx: number, drop: number, yaw: number, rear: boolean, time: number, sub: boolean, level: number, lit: boolean, riders: Passengers): void {
    const set = this.turnOf(sub, level, lit, riders)
    const west = yaw > 0.5
    const k = Math.max(1, Math.min(TURN_STEPS, Math.round((west ? 1 - yaw : yaw) * 2 * TURN_STEPS)))
    const img = this.light.of(set.frame(k, rear, west))
    const top = (sub ? GROUND_Y - SUB_H - 5 + Math.round(rocking(Math.sin(time * 1.6) * 2)) : GROUND_Y - JEEP_H + 2) + drop
    const x = Math.round(cx)
    if (lit) this.sweep(ctx, x, top, yaw, sub, level)
    ctx.save()
    ctx.translate(x, top)
    if (west) ctx.scale(-1, 1)
    ctx.drawImage(img, -img.width / 2, 0)
    ctx.restore()
    if (!lit || rear) return
    // De cara, los faros deslumbran: un halo por cada uno, donde cae en este ángulo.
    const a = yaw * Math.PI
    const halo = (this.halo[sub ? 1 : 0] ??= haloArt(sub ? SUB_LIGHT : LAMP_COLOR))
    const lamp = sub ? SUB_LAMP : JEEP_LAMP
    ctx.globalAlpha = Math.sin(a) * 0.9
    for (const side of sub ? CENTRE : PAIR) ctx.drawImage(halo, Math.round(x + (lamp.x - (sub ? SUB_W : JEEP_W) / 2) * Math.cos(a) - side * 21 * Math.sin(a) - HALO / 2), top + lamp.y - HALO / 2)
    ctx.globalAlpha = 1
  }

  /** Los haces de los faros giran con el vehículo: se acortan al venir de cara o alejarse y se abren hacia el otro lado. */
  private sweep(ctx: CanvasRenderingContext2D, x: number, top: number, yaw: number, sub: boolean, level: number): void {
    const c = Math.cos(yaw * Math.PI)
    if (Math.abs(c) < 0.04) return
    const img = sub ? (this.subBeam ??= beamArt(SUB_LIGHT)) : (this.beam ??= beamArt(LAMP_COLOR))
    ctx.save()
    ctx.globalAlpha = Math.abs(c)
    ctx.translate(x, top)
    ctx.scale(c, 1)
    if (sub) ctx.drawImage(img, SUB_LAMP.x - SUB_W / 2, SUB_LAMP.y - BEAM_Y)
    else {
      ctx.drawImage(img, JEEP_LAMP.x - JEEP_W / 2, JEEP_LAMP.y - BEAM_Y)
      if (level >= 1) ctx.drawImage(img, JEEP_AUX.x + 2 - JEEP_W / 2, JEEP_AUX.y - BEAM_Y - 2)
    }
    ctx.restore()
  }

  /** Adelanta un ángulo de la vuelta que viene, para que no haya que hornearlos de golpe. */
  warmTurn(sub: boolean, level: number, lit: boolean, riders: Passengers): void {
    this.turnOf(sub, level, lit, riders).warm()
  }

  /** Ya no hace falta: la próxima se compone con la gente y la pintura que haya entonces. */
  endTurn(): void {
    this.turning = null
  }

  private turnOf(sub: boolean, level: number, lit: boolean, riders: Passengers): TurnArt {
    const now = this.turning
    if (now && now.sub === sub && now.level === level && now.lit === lit && now.paint === this.paint && now.rev === this.rev && now.led === riders.led()) return now.art
    const c = createCanvas(sub ? SUB_W : JEEP_W, sub ? SUB_H : JEEP_H)
    const g = ctx2d(c)
    const px = (i: HTMLCanvasElement): ImageData => ctx2d(i).getImageData(0, 0, i.width, i.height)
    const l = this.livery
    const led = riders.led()
    let art: TurnArt
    // Láminas vacías y sin la luz del momento: esa se aplica después a cada ángulo.
    if (sub) {
      g.drawImage(subProp(0), PROP.x - 4, PROP.y - PROP.h / 2)
      g.drawImage(subShroud(), PROP.x - 6, PROP.y - PROP.h / 2 - 2)
      g.drawImage(subShell(level, l), 0, 0)
      art = new TurnArt(
        { side: px(c), front: px(subFace(level, lit, l)), rear: px(subTail(level, l)), half: subSection, room: { side: px(subRoom()), span: subSpan }, globe: { ...SUB_GLOBE, back: px(subCabin()), glass: px(subGlass()) } },
        [{ x: SUB_HELM.x, t: 0, top: SUB_HELM.top, axis: DRIVER_HIP.x, cut: SUB_H, art: (turn) => (led ? riders.driver(true, turn) : driverArt('sub', 0, turn)) }],
      )
    } else {
      this.light.plain(() => {
        g.translate(JEEP_W, -(GROUND_Y - JEEP_H + 2))
        this.drawJeepFront(g, VEHICLE_GAP, 0.4, 0, false, level, lit)
      })
      const side = px(c)
      // El vidrio inclinado va aparte: aquí solo cuenta la chapa y el marco.
      for (let y = 11; y < JEEP_DOOR; y++) for (let x = 99; x < 118; x++) if ((side.data[(y * JEEP_W + x) * 4 + 3] ?? 0) < 250) side.data[(y * JEEP_W + x) * 4 + 3] = 0
      const n = Math.min(RIDERS.length, riders.count())
      const seats: Seat[] = [{ x: JEEP_HELM.x, t: HELM_SIDE, top: JEEP_HELM.top, axis: DRIVER_HIP.x, cut: RIDER.cut, art: (turn) => (led ? riders.driver(false, turn) : driverArt('jeep', 0, turn)) }]
      if (led) seats.push({ x: JEEP_HELM.x, ...MATE, top: JEEP_HELM.top, axis: DRIVER_HIP.x, cut: RIDER.cut, art: (turn) => driverArt('mate', 0, turn) })
      for (let i = 0; i < n; i++) {
        const s = RIDERS[i] ?? RIDERS[0]
        seats.push({ ...s, top: RIDER.top, axis: RIDER.axis, cut: RIDER.cut, lift: [n - 1 - i, i], art: (turn) => riders.art(i, turn) })
      }
      art = new TurnArt(
        { side, front: px(jeepFace(level, lit, l)), rear: px(jeepTail(level, lit, l)), half: jeepHalf, far: px(jeepFar(l)), room: { side: px(jeepRoom(level)), span: jeepSpan }, shield: { art: px(jeepShield()), at: jeepShieldAt } },
        seats,
      )
    }
    this.turning = { sub, level, lit, paint: this.paint, rev: this.rev, led, art }
    return art
  }

  /** Todoterreno aparcado en el campamento, vacío y con el motor apagado: `x` = su borde izquierdo. */
  drawParked(ctx: CanvasRenderingContext2D, x: number, ground: number, level: number): void {
    const top = ground - JEEP_H + 1
    ctx.drawImage(this.light.of(this.jeepEmpty[level] ??= jeepBack(-1, level, this.livery)), x, top)
    ctx.drawImage(this.light.of(this.jeepFronts[level * 2] ??= jeepFront(level, false, this.livery)), x, top)
    const img = this.light.of(this.jeepWheels[0] ??= wheel(JEEP_WHEEL_R, 0))
    for (const a of JEEP_AXLES) ctx.drawImage(img, x + a - img.width / 2, top + JEEP_AXLE_Y - img.width / 2)
  }

  /** (L2·26) Faros del todoterreno de noche; (L4·17) los auxiliares alcanzan más lejos. */
  drawJeepLights(ctx: CanvasRenderingContext2D, x: number, level: number): void {
    const left = Math.round(x - VEHICLE_GAP - JEEP_W)
    const top = GROUND_Y - JEEP_H + 2
    const img = (this.beam ??= beamArt(LAMP_COLOR))
    ctx.drawImage(img, left + JEEP_LAMP.x, top + JEEP_LAMP.y - BEAM_Y)
    if (level >= 1) ctx.drawImage(img, left + JEEP_AUX.x + 2, top + JEEP_AUX.y - BEAM_Y - 2)
  }

  /** (L2·26) Submarino detrás del grupo en la Laguna de Coral: cabecea y su hélice gira al avanzar. */
  drawSub(ctx: CanvasRenderingContext2D, x: number, time: number, moving: boolean, level: number, lit: boolean, pilot: MoveStrip | null = null): void {
    const left = Math.round(x - VEHICLE_GAP - SUB_W + 2)
    const top = GROUND_Y - SUB_H - 5 + Math.round(rocking(Math.sin(time * 1.6) * 2))
    if (lit) ctx.drawImage((this.subBeam ??= beamArt(SUB_LIGHT)), left + SUB_LAMP.x, top + SUB_LAMP.y - BEAM_Y)
    const k = Math.floor(time * (moving ? 14 : 3)) % 3
    ctx.drawImage(this.light.of(this.props[k] ??= subProp(k)), left + PROP.x - 4, top + PROP.y - PROP.h / 2)
    ctx.drawImage(this.light.of(this.shroud ??= subShroud()), left + PROP.x - 6, top + PROP.y - PROP.h / 2 - 2)
    const f = driverBeat(time + 2)
    if (pilot) {
      // (L5·69) Quien va al frente pilota: entre el fondo de la burbuja y el vidrio.
      ctx.drawImage(this.light.of(this.subCab ??= subInside()), left, top)
      ctx.save()
      ctx.beginPath()
      ctx.arc(left + SUB_GLOBE.x, top + SUB_GLOBE.y, SUB_GLOBE.r - 1, 0, Math.PI * 2)
      ctx.clip()
      drawStrip(ctx, this.light.of(pilot.canvas), moveFrame(pilot.move, time, 1, 0), left + SUB_HELM.x, top + SUB_HELM.top, false)
      ctx.drawImage(this.light.of(this.subTable ??= subDesk()), left, top)
      ctx.restore()
      ctx.drawImage(this.light.of(this.subHulls[level] ??= subOutside(level, this.livery)), left, top)
    } else ctx.drawImage(this.light.of(this.subs[level * 3 + f] ??= subArt(f, level, this.livery)), left, top)
    if (level >= 3 && Math.floor(time * 3) % 3 === 0) fill(ctx, left + SUB_PROBE.x - 8, top + SUB_PROBE.y - 1, 11, 1, '#eaffff')
  }

  /** Convoy tras el grupo (`x`: su centro), por delante del vehículo del equipo: camión o, bajo el agua, submarino de carga. */
  drawConvoy(ctx: CanvasRenderingContext2D, vehicleX: number, x: number, time: number, px: number, moving: boolean, wet: boolean): void {
    const nose = vehicleX - VEHICLE_GAP + 6
    if (wet) {
      this.drawSub(ctx, Math.max(nose + SUB_W, x + SUB_W / 2) + VEHICLE_GAP, time + 1.7, moving, 2, false)
      return
    }
    const left = Math.round(Math.max(nose, x - TRUCK_W / 2))
    const top = GROUND_Y - TRUCK_H - 3
    const f = driverBeat(time + 4)
    ctx.drawImage(this.light.of(this.trucks[f] ??= truckArt(f, this.livery)), left, top - (moving && Math.floor(px / 13) % 2 === 0 ? 1 : 0))
    const k = rollFrame(px, TRUCK_WHEEL_R)
    const img = this.light.of(this.truckWheels[k] ??= wheel(TRUCK_WHEEL_R, k))
    for (const a of TRUCK_AXLES) ctx.drawImage(img, left + a - img.width / 2, top + TRUCK_AXLE_Y - img.width / 2)
  }

  /** (L4·12) Torreta Bio-Sónica: `rise` 0–1 estira o encoge el trípode; `firing` = bocina en marcha. */
  drawTurret(ctx: CanvasRenderingContext2D, x: number, rise: number, firing: boolean): void {
    const f = firing ? 1 : 0
    const h = Math.max(6, Math.round(TURRET_H * rise))
    ctx.drawImage(this.light.of(this.turret[f] ??= turretArt(f)), 0, 0, TURRET_W, h, Math.round(x - TURRET_W / 2), GROUND_Y + 2 - h, TURRET_W, h)
  }

  /** Dron sobre el equipo; `sweep` (s desde el último barrido) muestra el abanico del escáner. */
  drawDrone(ctx: CanvasRenderingContext2D, x: number, time: number, sweep: number, mode: DroneMode): void {
    const y = Math.round(DRONE_Y + rocking(Math.sin(time * 2.2) * 2))
    const xx = Math.round(x + rocking(Math.sin(time * 0.7) * 6))
    if (sweep < 1) ctx.drawImage((this.cones[mode] ??= coneArt(LED[mode], CONE_H)), xx - 12, DRONE_Y + DRONE_H)
    const f = Math.floor(time * 16) % 2
    ctx.drawImage(this.light.of(this.drone[mode][f] ??= droneArt(f, LED[mode], false)), xx - DRONE_W / 2, y)
  }

  /** Burbuja de diálogo sobre `x` con la base en `y`: entera dentro de la vista, con el pico hacia quien habla. */
  drawBubble(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, name = ''): void {
    const b = this.bubbleArt(text, color, name)
    const left = Math.max(2, Math.min(viewWidth(ctx) - b.width - 2, Math.round(x - b.width / 2)))
    ctx.drawImage(b, left, Math.round(y - b.height - 5))
    ctx.drawImage((this.tail ??= tailArt()), Math.max(left + 3, Math.min(left + b.width - 12, Math.round(x) - 4)), Math.round(y) - 6)
  }

  /** (L5·68) `name`: el nombre propio de quien habla, en una pestaña de su color sobre el bocadillo. */
  private bubbleArt(text: string, color: string, name: string): HTMLCanvasElement {
    const key = `${color}|${name}|${text}`
    const hit = this.bubbles.get(key)
    if (hit) return hit
    const probe = ctx2d(createCanvas(4, 4))
    probe.font = BUBBLE_FONT
    const tag = name === '' ? 0 : Math.ceil(probe.measureText(name).width) + 8
    const w = Math.min(220, Math.max(tag + 6, Math.ceil(probe.measureText(text).width) + 10))
    const h = 13
    const up = tag > 0 ? 10 : 0
    const c = createCanvas(w, h + up)
    const g = ctx2d(c)
    if (tag > 0) {
      fill(g, 4, 0, tag - 2, up + 1, OUTLINE)
      fill(g, 3, 1, tag, up, OUTLINE)
      fill(g, 4, 1, tag - 2, up, color)
      g.font = BUBBLE_FONT
      g.fillStyle = '#10161f'
      g.textBaseline = 'middle'
      g.fillText(name, 7, up / 2 + 1)
      g.translate(0, up)
    }
    fill(g, 1, 0, w - 2, h, OUTLINE)
    fill(g, 0, 1, w, h - 2, OUTLINE)
    fill(g, 2, 1, w - 4, h - 2, '#f8fafc')
    fill(g, 1, 2, w - 2, h - 4, '#f8fafc')
    fill(g, 1, h - 1, w - 2, 1, color)
    g.font = BUBBLE_FONT
    g.fillStyle = '#1f2937'
    g.textBaseline = 'middle'
    g.fillText(text, 5, h / 2 + 0.5, w - 10)
    if (this.bubbles.size > 64) this.bubbles.clear()
    this.bubbles.set(key, c)
    return c
  }
}
