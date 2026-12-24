import { CONTAINMENT_EMERGENCY, CREW_STAGE, DISTRICTS, FIELD_PROPS, RESPONSE_TEAM as RT, VEHICLE_GAP } from '../config'
import type { ContainmentEmergencySystem } from '../ContainmentEmergencySystem'
import type { SpecialistId } from '../SpecialistSystem'
import { SPECIES } from '../speciesCatalog'
import { crewScene, CrewStage } from './CrewStage'

/**
 * El equipo que acude a una emergencia del Parque, en px del parque: el todoterreno entra por la izquierda, bajan,
 * rodean al animal y, con él ya en casa, vuelven al vehículo y se marchan. En una laguna bajan buceando desde la
 * superficie y suben al acabar. Es solo presentación: la contención no espera a nadie.
 */
export class ResponseTeam {
  readonly cast = new CrewStage()
  /** Hay algo que dibujar (también mientras se marchan). */
  on = false
  /** Ya ha terminado: recogen y se van. */
  leaving = false
  /** Punto de referencia del todoterreno (como `GameWorld.vehicleX`), lo que ha rodado y si se mueve. */
  truckX = 0
  rolled = 0
  driving = false
  wet = false
  /** Bajo el agua: de 1 (en la superficie) a 0 (en el fondo). */
  dive = 0
  /** Balizas levantadas y valla rota: de 0 a 1. */
  alarm = 0
  private t = 0
  private away = 0
  private readonly scene = crewScene()

  step(dt: number, em: ContainmentEmergencySystem, width: number, order: readonly SpecialistId[], shown: boolean): void {
    if (!shown) {
      this.on = this.leaving = false
      return
    }
    if (em.active) {
      if (!this.on || this.leaving) this.arrive(em, width, order)
    } else {
      if (!this.on) return
      if (!this.leaving) this.recall()
    }
    this.t += dt
    this.pose(em)
    if (this.wet) this.dive = this.leaving ? Math.min(1, this.dive + dt / RT.diveSeconds) : Math.max(0, this.dive - dt / RT.diveSeconds)
    else this.drive(dt)
    const cast = this.cast
    cast.update(dt, this.scene, order)
    if (this.leaving && !this.wet) for (const m of cast.members) if (!m.aboard && Math.abs(m.x - m.toX) < 3) m.aboard = true
    const gone = this.leaving && (this.wet ? this.dive >= 1 : this.away > RT.driveOffSeconds)
    this.alarm = Math.max(0, Math.min(1, this.alarm + (this.leaving ? -dt / RT.lowerSeconds : dt / RT.raiseSeconds)))
    if (gone && this.alarm <= 0) this.on = this.leaving = false
  }

  /** Sitio donde para el todoterreno. */
  private get stop(): number {
    return this.scene.front - GUARD_SPAN * this.scene.spacing - RT.truckGap + VEHICLE_GAP
  }

  private pose(em: ContainmentEmergencySystem): void {
    const e = em.foe
    const s = this.scene
    s.kind = em.phase === 'drones' || (em.phase === 'sedated' && !em.won) ? 'shelter' : 'guard'
    s.half = DISTRICTS.landHalf[SPECIES[e.species].size]
    s.cx = e.standX
    s.front = e.standX - s.half - CONTAINMENT_EMERGENCY.stage.gap
    s.warn = e.charge >= 0
    s.won = em.won && (em.phase === 'sedated' || em.phase === 'return')
  }

  private arrive(em: ContainmentEmergencySystem, width: number, order: readonly SpecialistId[]): void {
    const s = this.scene
    this.on = true
    this.leaving = false
    this.t = this.rolled = this.away = 0
    this.wet = s.wet = SPECIES[em.foe.species].diet === 'swimmer'
    s.flank = true
    s.recall = false
    s.spacing = CONTAINMENT_EMERGENCY.stage.spacing
    s.width = width
    this.pose(em)
    this.cast.place(s, order)
    // Si se llega a mirar con la contención empezada, ya están todos en su puesto.
    const fresh = em.phase === 'alert' && em.t < RT.freshSeconds
    this.dive = fresh && this.wet ? 1 : 0
    this.alarm = fresh ? 0 : 1
    this.truckX = this.stop
    this.driving = false
    for (const m of this.cast.members) m.aboard = false
    if (!fresh || this.wet) return
    this.driving = true
    this.truckX -= RT.approach
    let i = 0
    for (const id of order) {
      const m = this.cast.of(id)
      // Bajan por la puerta de delante, uno tras otro; quienes rodean al animal, los primeros.
      const turn = order.length - 1 - i++
      m.x = this.stop - VEHICLE_GAP - RT.door + (turn % 3) * 14
      m.z = m.toX > em.foe.standX ? CREW_STAGE.back : m.toZ
      m.lag = RT.approachSeconds + turn * RT.stagger
      m.aboard = true
    }
  }

  private recall(): void {
    this.leaving = true
    this.t = 0
    this.away = 0
    this.scene.recall = !this.wet
    this.scene.truck = this.stop - VEHICLE_GAP - RT.door
  }

  private drive(dt: number): void {
    const was = this.truckX
    if (this.leaving) {
      let all = true
      for (const m of this.cast.members) if (!m.aboard) all = false
      if (all || this.t > RT.boardSeconds) this.away += dt
      // Arranca despacio y sale por la derecha.
      this.truckX = this.stop + RT.driveOff * this.away * this.away
      if (this.away > 0) for (const m of this.cast.members) m.aboard = true
    } else {
      const u = Math.min(1, this.t / RT.approachSeconds)
      if (this.driving) this.truckX = this.stop - RT.approach * (1 - u) * (1 - u)
      for (const m of this.cast.members) if (m.aboard && m.lag <= 0) m.aboard = false
    }
    this.driving = this.truckX - was > 0.01
    this.rolled += Math.max(0, this.truckX - was)
  }

  /** Largo del todoterreno, para saber si aún se ve. */
  get truckLeft(): number {
    return this.truckX - VEHICLE_GAP - FIELD_PROPS.jeep.w
  }
}

/** Puestos (en separaciones) que ocupa la fila de guardia por detrás del primero. */
const GUARD_SPAN = 2.05
