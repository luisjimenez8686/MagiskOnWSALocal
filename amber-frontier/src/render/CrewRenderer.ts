import type { Shot } from '../game/combat/Combat'
import { COMMAND, CREW_STAGE, GROUND_Y, laneY } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { SPECIALIST_COLOR, SPECIALIST_IDS, specialistRank, type SpecialistId } from '../game/SpecialistSystem'
import type { CrewMember } from '../game/world/CrewStage'
import { EMOTE_FRAMES, EMOTE_SECS, EMOTE_WAIT, emoteOf, emoteRank } from './people/emotes'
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

/** Sombra de contacto: ancho y alto (px). */
const SHADE_W = 30
const SHADE_H = 7

/** Óvalo suave que oscurece el suelo justo debajo de alguien. */
export function shadeArt(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = SHADE_W
  c.height = SHADE_H
  const g = c.getContext('2d')
  if (!g) return c
  for (let y = 0; y < SHADE_H; y++) for (let x = 0; x < SHADE_W; x++) {
    const u = ((x + 0.5) / SHADE_W) * 2 - 1
    const v = ((y + 0.5) / SHADE_H) * 2 - 1
    const d = u * u + v * v
    if (d >= 1) continue
    // Tres escalones, sin degradados: se lee igual de nítida que el resto del dibujo.
    g.fillStyle = `rgba(14, 12, 24, ${d < 0.3 ? 0.42 : d < 0.65 ? 0.3 : 0.15})`
    g.fillRect(x, y, 1, 1)
  }
  return c
}

/** Cómo se ve el equipo en la escena de turno. Quien dibuja reutiliza el mismo objeto. */
export interface CrewLook {
  kit: Kit | null
  /** Disparos en curso si hay una contención de verdad (retroceso y fogonazo); null si solo se trabaja. */
  shots: readonly Shot[] | null
  /** s que quedan de la sacudida por un golpe, y px que echa atrás. */
  hurt: number
  recoil: number
  /** Quienes están en el suelo tras un golpe: con todos, aparte (han salido rodando de entre las matas) o solo ellos. */
  fallen: 'all' | 'skip' | 'only'
  /** Px que se mueve todo lo que pisan (la jaula, al recibir una embestida). */
  sway: number
  /** Linternas de noche. `lead`: también la del líder (en la expedición la dibuja la vida nocturna). */
  lights: boolean
  leadLight: boolean
  /** Fuerza del haz (0–1). */
  beam: number
  wet: boolean
  cheer: boolean
  /** (L5·65) s desde el último Hito Apex: quien tiene rango de maestría hace su gesto; negativo = ninguno. */
  mastery: number
  /** Energía bajo los pies y marca de quien va al frente. */
  bars: boolean
  /** Px que baja (o, bucear, que sube) todo el plano, y opacidad. */
  drop: number
  alpha: number
  /** Px bajo `GROUND_Y` en los que pisa quien está en `x` por el carril `z`; null si el suelo es llano (`laneY`). */
  foot: ((x: number, z: number) => number) | null
}

export const crewLook = (): CrewLook => ({ kit: null, shots: null, hurt: 0, recoil: 0, fallen: 'all', sway: 0, lights: false, leadLight: false, beam: 0.45, wet: false, cheer: false, mastery: -1, bars: true, drop: 0, alpha: 1, foot: null })

/**
 * El equipo, cada uno donde esté (`CrewStage`): su postura, la herramienta, la linterna, las burbujas y la energía.
 * Sirve para la expedición y para las emergencias del Parque. Solo lee el mundo.
 */
export class CrewRenderer {
  private readonly shade = shadeArt()
  /** (L2·8) Haz de linterna (horneado la primera noche). */
  private beam: HTMLCanvasElement | null = null
  /** (L5·65) Cuándo empezó cada uno su gesto (s desde el Hito Apex): −1 = aún no, infinito = lo dejó a medias. */
  private readonly bows = new Float64Array(SPECIALIST_IDS.length).fill(-1)

  constructor(
    private readonly light: SceneLight,
    private readonly dolls: SpecialistSheets,
    private readonly shots: ProjectilePool,
    private readonly flash: Silhouettes,
  ) {}

  /** (L5·65) s que lleva `c` con su gesto, o −1. Empieza en cuanto se para, con un instante de diferencia entre unos y otros. */
  private bow(c: CrewMember, mastery: number): number {
    const at = this.bows[c.slot] ?? -1
    if (mastery < 0) {
      this.bows[c.slot] = -1
      return -1
    }
    const still = !travels(c.move) && c.move !== 'aim' && c.down <= 0
    if (at < 0) {
      if (!still || mastery < 0.15 + c.slot * 0.07 || mastery > EMOTE_WAIT) return -1
      this.bows[c.slot] = mastery
      return 0
    }
    if (!still) this.bows[c.slot] = Infinity
    const since = still ? mastery - at : -1
    return since >= 0 && since < EMOTE_SECS ? since : -1
  }

  /** Dibuja a los que van por detrás del objetivo (`behind`) o a los de delante. */
  draw(ctx: CanvasRenderingContext2D, w: GameWorld, cast: { readonly depth: readonly CrewMember[] }, o: CrewLook, behind: boolean): void {
    if (o.alpha <= 0) return
    const push = -Math.round(o.hurt * o.recoil) + (o.hurt > 0 ? Math.floor(w.time * 40) % 2 : 0) + o.sway
    const lead = w.formation()[0]
    for (const c of cast.depth) {
      // Quien vuela lo dibuja la escena, con sus alas.
      if (c.aboard || c.move === 'glide' || (o.fallen === 'only' ? c.down <= 0 : c.z < -0.5 !== behind || (o.fallen === 'skip' && c.down > 0))) continue
      const id = c.id
      // Retroceso al disparar y sacudida al recibir un golpe.
      const fired = o.shots === null ? 0 : recoilOf(o.shots, id)
      const x = Math.round(c.x - c.face * fired * 3) + push
      const sole = c.hung ? 0 : Math.round(o.foot ? o.foot(c.x, c.z) : laneY(c.z))
      const ground = sole - Math.round(c.rise) + o.drop
      // En pleno salto sube el cuerpo; la sombra se queda en el suelo.
      const dz = ground - Math.round(c.hop)
      // Dándose la vuelta; en plena acción (disparo, golpe) se gira de una vez.
      const spun = c.spin > 0 && fired === 0 && o.hurt <= 0 ? 1 - c.spin / CREW_STAGE.turn : -1
      // (L5·65) Tras un Hito Apex, cada uno su gesto de maestría.
      const since = this.bow(c, o.mastery)
      const rank = since >= 0 ? specialistRank(w.team.member(id).level) : 0
      const want: Move = spun >= 0 ? (c.move === 'carry' ? 'haul' : 'turn') : rank > 0 ? emoteOf(rank) : o.cheer && !travels(c.move) && c.move !== 'aim' ? 'cheer' : c.move
      const s = this.dolls.strip(id, w.team.member(id), w.wardrobe[id], o.kit, want)
      // En guardia, 0–1 apunta, 2 dispara y 3 se recupera.
      const turning = spun >= 0 && (s.move === 'turn' || s.move === 'haul')
      const i = turning ? turnFrame(spun) : s.move === 'aim' ? (fired > 0.5 ? 2 : fired > 0 ? 3 : Math.floor(c.clock * 1.4) % 2) : emoteRank(s.move) > 0 ? Math.max(0, Math.min(EMOTE_FRAMES - 1, Math.floor((since / EMOTE_SECS) * EMOTE_FRAMES))) : moveFrame(s.move, s.move === 'cheer' && want !== c.move ? w.time + c.walked : c.clock, c.span, c.walked)
      const flip = turning ? turnFlip(spun, c.face) : c.face < 0
      // La sombra bajo las botas: es lo que dice que pisan el suelo.
      if (!o.wet && !c.hung) {
        ctx.globalAlpha = o.alpha * (1 - Math.min(0.45, c.hop / 40))
        // (En una tarima, la sombra cae sobre ella.)
        ctx.drawImage(this.shade, x - (SHADE_W >> 1), GROUND_Y + ground - (SHADE_H >> 1))
      }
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
        ctx.globalAlpha = o.beam * o.alpha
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
      const helm = w.command.on && w.command.who === id
      if (helm) helmMark(ctx, x, GROUND_Y - 78 + dz + lampDrop(s.move) + (Math.floor(w.time * 2) % 2), w.command.use !== null && w.command.since > COMMAND.named, w.command.has('use'))
      if (!o.bars) continue
      ctx.globalAlpha = o.alpha
      // Energía de la habilidad bajo los pies (parpadea llena).
      const m = w.team.member(id)
      const full = m.energy >= 100
      fill(ctx, x - 9, GROUND_Y + ground + 2, 18, 3, OUTLINE)
      if (!full || Math.floor(w.time * 4) % 2 === 0) fill(ctx, x - 8, GROUND_Y + ground + 3, Math.round(16 * m.energy / 100), 1, SPECIALIST_COLOR[id])
      if (id === lead && !helm) leaderMark(ctx, x, GROUND_Y - 78 + dz + (Math.floor(w.time * 2) % 2))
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
const LAMP_DROP: Partial<Record<Move, number>> = { duck: 21, fall: 24, brush: 15, inspect: 15, lurk: 14, measure: 14, plaster: 13, sit: 12, stake: 11, sneak: 10, brace: 9, push: 7, snap: 6, work: 6, dig: 3, shovel: 3, sift: 3, feed: 2, pour: 2 }
export const lampDrop = (move: Move): number => LAMP_DROP[move] ?? 0

/** Quien lleva el jugador: una flecha clara y, si tiene algo a mano, la tecla con la que se usa. */
function helmMark(ctx: CanvasRenderingContext2D, x: number, y: number, ready: boolean, down: boolean): void {
  fill(ctx, x - 5, y - 4, 11, 3, OUTLINE)
  fill(ctx, x - 4, y - 1, 9, 1, OUTLINE)
  fill(ctx, x - 3, y, 7, 1, OUTLINE)
  fill(ctx, x - 2, y + 1, 5, 1, OUTLINE)
  fill(ctx, x - 1, y + 2, 3, 1, OUTLINE)
  fill(ctx, x - 4, y - 3, 9, 1, HELM)
  fill(ctx, x - 3, y - 2, 7, 1, HELM)
  fill(ctx, x - 2, y - 1, 5, 1, HELM)
  fill(ctx, x - 1, y, 3, 1, HELM)
  px(ctx, x, y + 1, HELM)
  if (!ready) return
  // La tecla, hundida mientras se pulsa.
  const k = y - 17 + (down ? 1 : 0)
  fill(ctx, x - 6, k, 13, 12 - (down ? 1 : 0), OUTLINE)
  fill(ctx, x - 5, k + 1, 11, 8, KEYCAP)
  if (!down) fill(ctx, x - 5, k + 9, 11, 2, KEYCAP_SIDE)
  fill(ctx, x - 2, k + 2, 1, 6, OUTLINE)
  fill(ctx, x - 1, k + 2, 4, 1, OUTLINE)
  fill(ctx, x - 1, k + 4, 3, 1, OUTLINE)
  fill(ctx, x - 1, k + 7, 4, 1, OUTLINE)
}
const HELM = '#5eead4'
const KEYCAP = '#f4efe2'
const KEYCAP_SIDE = '#b9ad96'

function leaderMark(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  fill(ctx, x - 3, y - 3, 7, 1, OUTLINE)
  fill(ctx, x - 2, y - 2, 5, 1, '#f59e0b')
  fill(ctx, x - 1, y - 1, 3, 1, '#f59e0b')
  px(ctx, x, y, '#f59e0b')
}
