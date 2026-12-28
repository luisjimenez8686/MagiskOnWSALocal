import { GAME_HEIGHT, GROUND_Y, PARK_MAP, PETS } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { PET_IDS, type PetId } from '../game/crew/FieldCrew'
import { newStrollPose, strollAt, type Stroll } from '../game/crew/PetStroll'
import { SPECIES } from '../game/speciesCatalog'
import { FieldArt } from './FieldArt'
import type { SceneLight } from './SceneLight'
import { dinoSheets } from './sprites/HdDinosaurs'

/** Un paseo con la altura (px) de cada punta y el tamaño respecto del primer plano. `back`: por detrás de la gente. */
export interface PetPath extends Stroll {
  readonly ya: number
  readonly yb: number
  readonly k: number
  readonly back: boolean
}

/** Lo que sube el vuelo por encima de la línea entre las dos posaderas (px). */
const ARC = 14
const FLOOR = GROUND_Y + 6
const L = PARK_MAP.lab
/**
 * Por la plaza de entrada, delante del Centro de Visitantes: el compsognatus de un lado a otro, el protocerátops a su
 * ritmo y el dimorfodonte del respaldo del banco a la topiaria. La tortuga marina se queda junto al lago del campamento.
 */
const PLAZA: Readonly<Partial<Record<PetId, PetPath>>> = {
  compsognathus: { a: L + 60, b: L + 206, speed: 34, rest: 6, phase: 4, ya: FLOOR + 1, yb: FLOOR + 1, k: 1, back: false },
  protoceratops: { a: L + 236, b: L + 392, speed: 13, rest: 11, phase: 17, ya: FLOOR, yb: FLOOR, k: 1, back: false },
  dimorphodon: { a: L + 172, b: L + 226, speed: 38, rest: 16, phase: 8, ya: GROUND_Y - 24, yb: GROUND_Y - 35, k: 1, back: false },
}

/** (L5·64) Las mascotas que no van de expedición, a su aire por el campamento y por la plaza del Parque. Solo dibuja. */
export class FreePets {
  private readonly pose = newStrollPose()

  constructor(private readonly light: SceneLight) {}

  draw(ctx: CanvasRenderingContext2D, id: PetId, f: PetPath, x0: number, time: number): void {
    const g = strollAt(f, time, this.pose)
    const sheet = dinoSheets(id).normal
    const flyer = SPECIES[id].diet === 'flyer'
    const anim = g.moving ? 'walk' : flyer ? 'perch' : g.t > 3 && g.t < 6 ? 'eat' : 'idle'
    const row = sheet.rows[anim] ?? sheet.rows['idle'] ?? 0
    const n = sheet.frames[anim] ?? 1
    const at = Math.floor(time * (g.moving ? (flyer ? 9 : 7) : 2) + f.phase) % n
    const y = f.ya + (f.yb - f.ya) * g.k - (flyer && g.moving ? Math.sin(g.k * Math.PI) * ARC : 0)
    FieldArt.drawScaled(ctx, this.light.of(sheet.canvas), at * sheet.frameWidth, row * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, Math.round(x0 + g.x), Math.min(GAME_HEIGHT - 2, Math.round(y)), PETS[id].scale * f.k, g.dir === 1)
  }

  /** En la plaza del Parque (en px del Parque), si se ve. */
  drawPlaza(ctx: CanvasRenderingContext2D, w: GameWorld, time: number): void {
    const cam = w.park.camera.px
    if (cam > L + PARK_MAP.entrance.base + PARK_MAP.entrance.centre || cam + w.width < L) return
    for (const id of PET_IDS) {
      const f = PLAZA[id]
      if (f && id !== w.crew.pet && w.petAvailable(id)) this.draw(ctx, id, f, 0, time)
    }
  }
}
