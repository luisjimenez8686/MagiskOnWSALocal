import type { Shot } from '../game/combat/Combat'
import { CREW_STAGE, GROUND_Y } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { SPECIALIST_COLOR, SPECIALIST_IDS, type SpecialistId } from '../game/SpecialistSystem'
import type { CrewMember } from '../game/world/CrewStage'
import { SOLE } from './people/Figure'
import type { Kit } from './people/kits'
import { moveFrame, MUZZLE, travels, type Move } from './people/moves'
import { drawStrip, turnFlip, turnFrame } from './people/sheets'
import type { SpecialistSheets } from './people/SpecialistSheets'
import type { ProjectilePool } from './ProjectilePool'
import type { SceneLight } from './SceneLight'
import type { Silhouettes } from './Silhouettes'
import { fill } from './sprites/hdDraw'
import { px } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'
import { torchBeam } from './WeatherArt'

const SPEC_TOP = GROUND_Y - SOLE
/** Altura de la linterna frontal sobre el suelo. */
export const LAMP_Y = GROUND_Y - 62
const BUBBLE = 'rgba(224, 242, 254, 0.85)'

/** Cómo se ve el equipo en la escena de turno. Quien dibuja reutiliza el mismo objeto. */
export interface CrewLook {
  kit: Kit | null
  /** Disparos en curso si hay una contención de verdad (retroceso y fogonazo); null si solo se trabaja. */
  shots: readonly Shot[] | null
  /** s que quedan de la sacudida por un golpe, y px que echa atrás. */
  hurt: number
  recoil: number
  /** Linternas de noche. `lead`: también la del líder (en la expedición la dibuja la vida nocturna). */
  lights: boolean
  leadLight: boolean
  wet: boolean
  cheer: boolean
  /** Energía bajo los pies y marca de quien va al frente. */
  bars: boolean
  /** Px que baja (o, bucear, que sube) todo el plano, y opacidad. */
  drop: number
  alpha: number
  /** Px que cede el suelo donde pisa cada uno (un puente colgante), según su x; null si es firme. */
  give: ((x: number) => number) | null
}

export const crewLook = (): CrewLook => ({ kit: null, shots: null, hurt: 0, recoil: 0, lights: false, leadLight: false, wet: false, cheer: false, bars: true, drop: 0, alpha: 1, give: null })

/**
 * El equipo, cada uno donde esté (`CrewStage`): su postura, la herramienta, la linterna, las burbujas y la energía.
 * Sirve para la expedición y para las emergencias del Parque. Solo lee el mundo.
 */
export class CrewRenderer {
  /** (L2·8) Haz de linterna (horneado la primera noche). */
  private beam: HTMLCanvasElement | null = null

  constructor(
    private readonly light: SceneLight,
    private readonly dolls: SpecialistSheets,
    private readonly shots: ProjectilePool,
    private readonly flash: Silhouettes,
  ) {}

  /** Dibuja a los que van por detrás del objetivo (`behind`) o a los de delante. */
  draw(ctx: CanvasRenderingContext2D, w: GameWorld, cast: { readonly depth: readonly CrewMember[] }, o: CrewLook, behind: boolean): void {
    if (o.alpha <= 0) return
    const push = -Math.round(o.hurt * o.recoil) + (o.hurt > 0 ? Math.floor(w.time * 40) % 2 : 0)
    const lead = w.formation()[0]
    for (const c of cast.depth) {
      // Quien vuela lo dibuja la escena, con sus alas; quien cuelga de una tirolina, no.
      if (c.aboard || (c.move === 'glide' && c.rise <= 0) || c.z < -0.5 !== behind) continue
      const id = c.id
      // Retroceso al disparar y sacudida al recibir un golpe.
      const fired = o.shots === null ? 0 : recoilOf(o.shots, id)
      const x = Math.round(c.x - c.face * fired * 3) + push
      const dz = Math.round(c.z) - Math.round(c.rise) + o.drop + (o.give ? Math.round(o.give(c.x)) : 0)
      // Dándose la vuelta; en plena acción (disparo, golpe) se gira de una vez.
      const spun = c.spin > 0 && fired === 0 && o.hurt <= 0 ? 1 - c.spin / CREW_STAGE.turn : -1
      const want: Move = spun >= 0 ? (c.move === 'carry' ? 'haul' : 'turn') : o.cheer && !travels(c.move) && c.move !== 'aim' ? 'cheer' : c.move
      const s = this.dolls.strip(id, w.team.member(id), w.wardrobe[id], o.kit, want)
      // En guardia, 0–1 apunta, 2 dispara y 3 se recupera.
      const turning = spun >= 0 && (s.move === 'turn' || s.move === 'haul')
      const i = turning ? turnFrame(spun) : s.move === 'aim' ? (fired > 0.5 ? 2 : fired > 0 ? 3 : Math.floor(c.clock * 1.4) % 2) : moveFrame(s.move, s.move === 'cheer' && want !== c.move ? w.time + c.walked : c.clock, c.span, c.walked)
      const flip = turning ? turnFlip(spun, c.face) : c.face < 0
      ctx.globalAlpha = o.alpha
      drawStrip(ctx, this.light.of(s.canvas), i, x, SPEC_TOP + dz, flip)
      if (o.hurt > 0 && o.shots !== null) {
        ctx.globalAlpha = Math.min(0.24, o.hurt * 1.6) * o.alpha
        drawStrip(ctx, this.flash.of(s.canvas), i, x, SPEC_TOP + dz, flip)
        ctx.globalAlpha = o.alpha
      }
      // (L4·42) Fogonazo propio en la boca de cada instrumento.
      if (fired > 0) this.shots.drawMuzzle(ctx, id, x, GROUND_Y + dz + MUZZLE[id][1], MUZZLE[id][0], c.face, fired)
      // (L2·8) De noche cada miembro lleva su haz de linterna.
      if (o.lights && (o.leadLight || id !== lead)) {
        const beam = (this.beam ??= torchBeam('#fff2b0'))
        ctx.save()
        ctx.translate(x, LAMP_Y - 17 + dz + lampDrop(s.move))
        ctx.scale(c.face, 1)
        ctx.globalAlpha = 0.45 * o.alpha
        ctx.drawImage(beam, 7, 0)
        ctx.restore()
      }
      if (o.wet) {
        const hy = GROUND_Y - 57 + dz + lampDrop(s.move)
        // Burbujas que suben del casco (posición calculada con el tiempo, sin estado).
        for (let b = 0; b < 3; b++) {
          const t = (w.time * 0.9 + b * 0.37 + c.slot * 0.21) % 1
          const by = Math.round(hy - 18 - t * 26)
          const bx = Math.round(x + 6 * c.face + Math.sin(w.time * 3 + b * 2 + c.slot) * 2)
          ctx.fillStyle = BUBBLE
          ctx.fillRect(bx, by, b === 0 ? 2 : 1, b === 0 ? 2 : 1)
        }
      }
      ctx.globalAlpha = 1
      if (!o.bars) continue
      ctx.globalAlpha = o.alpha
      // Energía de la habilidad bajo los pies (parpadea llena).
      const m = w.team.member(id)
      const full = m.energy >= 100
      fill(ctx, x - 9, GROUND_Y + dz + 2, 18, 3, OUTLINE)
      if (!full || Math.floor(w.time * 4) % 2 === 0) fill(ctx, x - 8, GROUND_Y + dz + 3, Math.round(16 * m.energy / 100), 1, SPECIALIST_COLOR[id])
      if (id === lead) leaderMark(ctx, x, GROUND_Y - 78 + dz + (Math.floor(w.time * 2) % 2))
      ctx.globalAlpha = 1
    }
  }
}

/** Lo reciente que es el último disparo de esa persona: de 1 (ahora) a 0. */
function recoilOf(shots: readonly Shot[], id: SpecialistId): number {
  const idx = SPECIALIST_IDS.indexOf(id)
  let best = 0
  for (let k = 0; k < shots.length; k++) {
    const sh = shots[k]
    if (!sh || !sh.active || sh.from !== idx || sh.t > 0.35) continue
    best = Math.max(best, 1 - sh.t / 0.35)
  }
  return best
}

/** Px que baja la cabeza (y la linterna) en cada postura. */
const LAMP_DROP: Partial<Record<Move, number>> = { brush: 15, inspect: 15, measure: 14, plaster: 13, sit: 12, stake: 11, sneak: 10, brace: 9, push: 7, snap: 6, work: 6, dig: 3, shovel: 3, sift: 3, feed: 2, pour: 2 }
export const lampDrop = (move: Move): number => LAMP_DROP[move] ?? 0

function leaderMark(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  fill(ctx, x - 3, y - 3, 7, 1, OUTLINE)
  fill(ctx, x - 2, y - 2, 5, 1, '#f59e0b')
  fill(ctx, x - 1, y - 1, 3, 1, '#f59e0b')
  px(ctx, x, y, '#f59e0b')
}
