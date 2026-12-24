import { GROUND_Y, TURRET } from '../game/config'
import type { Shot } from '../game/combat/Combat'
import type { GameWorld } from '../game/GameWorld'
import { SPECIALIST_IDS, type SpecialistId } from '../game/SpecialistSystem'
import { MUZZLE } from './people/moves'
import { FLASH_X, ShotArt, type BeamId, type Strip } from './ShotArt'

/**
 * Dibujo de los proyectiles del combate (24, preasignados en `Squad.shots`). El arte vive en `ShotArt`; aquí
 * solo se lee el estado de cada disparo y se coloca su celda (sin `new` ni cierres en el bucle de 30 FPS).
 */
/** Último tramo del vuelo en el que se abre el impacto. */
const HIT_AT = 0.72

export class ProjectilePool {
  private readonly art = new ShotArt()
  private calm = false
  /** Quien trabaja está con otra cosa entre manos: solo se ve lo que ocurre en el objetivo. */
  private away = false

  /**
   * `shots` son los del escuadrón que actúa: el de la expedición o, con `drop` ≠ null, el que atiende la emergencia
   * del Parque (`drop` = px que baja su plano). `dx`, `dy`: cuánto se ha movido el objetivo de su puesto.
   */
  draw(ctx: CanvasRenderingContext2D, w: GameWorld, shots: readonly Shot[], targetY: number, dx: number, dy: number, drop: number | null = null): void {
    const order = w.formation()
    const park = drop !== null
    // En el campo los instrumentos no hacen daño: nada tapa al animal al que se fotografía o se atiende.
    this.calm = !park && w.expedition.event.station !== 'containment'
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i]
      if (!s || !s.active) continue
      const id = SPECIALIST_IDS[s.from]
      if (!id) continue
      const slot = order.indexOf(id)
      // (L4·12) Los pulsos de la torreta salen de su bocina.
      const turret = s.kind === 'turret_pulse'
      const at = turret || slot < 0 ? 0 : slot
      if (turret) {
        const tx = (park ? w.emergencyX(0) : w.specialistX(0)) + TURRET.ahead + 14
        this.drawShot(ctx, s, tx, GROUND_Y + (drop ?? 0) - 27, Math.max(tx + 8, s.to - 18 + dx), targetY + dy, w.time)
        continue
      }
      if (park) {
        const px = w.emergencyX(at) + MUZZLE[id][0]
        this.drawShot(ctx, s, px, GROUND_Y + (drop ?? 0) + MUZZLE[id][1], Math.max(px + 8, s.to - 18 + dx), targetY + dy, w.time)
        continue
      }
      // Cada disparo sale de donde está quien lo hace, mire hacia donde mire.
      const m = w.cast.of(id)
      const x0 = m.x + m.face * MUZZLE[id][0]
      const goal = s.to + dx
      this.away = m.move !== 'work' && m.move !== 'snap' && m.move !== 'aim'
      this.drawShot(ctx, s, x0, GROUND_Y + m.z + MUZZLE[id][1] + (m.move === 'snap' ? 9 : 0), m.x <= goal ? Math.max(x0 + 8, goal - 18) : Math.min(x0 - 8, goal + 18), targetY + dy, w.time)
    }
  }

  /** (L4·42) Fogonazo en la boca del instrumento: `fired` va de 1 (dispara) a 0. */
  drawMuzzle(ctx: CanvasRenderingContext2D, id: SpecialistId, x: number, y: number, fired: number): void {
    const s = this.art.flash(id)
    cell(ctx, s, Math.min(s.n - 1, Math.floor((1 - fired) * s.n)), Math.round(x - FLASH_X), Math.round(y - s.h / 2))
  }

  private drawShot(ctx: CanvasRenderingContext2D, s: Shot, x0: number, y0: number, x1: number, y1: number, time: number): void {
    const t = s.t
    const img = this.art.shot(s.kind)
    // Los que van despacio describen un arco suave; las ondas, en línea recta.
    const arc = s.kind === 'tranq_dart' || s.kind === 'harpoon_tranq' || s.kind === 'net_bolas' ? Math.sin(t * Math.PI) * 10 : 0
    const x = Math.round(x0 + (x1 - x0) * t)
    const y = Math.round(y0 + (y1 - y0) * t - arc)
    const spin = Math.floor(time * 18)
    switch (s.kind) {
      case 'camera_flash':
        if (this.calm) {
          // Obturador: el flash salta en la cámara y al animal solo le llega un brillo.
          if (this.away) return
          this.centre(ctx, img, Math.min(img.n - 1, Math.floor(t * img.n)), x0, y0, Math.max(0, 0.95 - t))
          if (t < 0.3) this.centre(ctx, img, 1, x1, y1, 0.3 - t)
          return
        }
        // El destello nace sobre el objetivo.
        this.centre(ctx, img, Math.min(img.n - 1, Math.floor(t * img.n)), x1, y1, Math.max(0, 1 - t * 0.7))
        break
      case 'pick_chip': case 'scan_wave': case 'med_pulse':
        // Trabajo de campo: ocurre sobre el objetivo, sin proyectil ni impacto.
        this.centre(ctx, img, Math.min(img.n - 1, Math.floor(t * img.n)), x1, y1 + (s.kind === 'pick_chip' ? ((s.from * 13) % 17) - 4 : 0), s.kind === 'pick_chip' ? 1 : 0.62)
        return
      case 'scanner_beam': {
        const sweep = Math.sin(t * Math.PI * 2) * 12
        if (!(this.calm && this.away)) this.beam(ctx, 'scan', spin, x0, y0, x1, y1 + sweep, Math.max(0, 1 - t) * (this.calm ? 0.55 : 1))
        this.centre(ctx, img, spin % img.n, x1, y1 + sweep, this.calm ? 0.5 * (1 - t) : 1)
        if (this.calm) return
        break
      }
      case 'thermal_flare': {
        // Haz térmico: brota del lanzador, arde un instante y se apaga desde atrás.
        const head = Math.min(1, t * 4)
        const tail = Math.max(0, (t - 0.55) / 0.45)
        const xa = x0 + (x1 - x0) * tail
        const ya = y0 + (y1 - y0) * tail
        this.beam(ctx, 'thermal', spin, xa, ya, x0 + (x1 - x0) * head, y0 + (y1 - y0) * head, 1)
        if (head >= 1) this.centre(ctx, img, spin % img.n, x1, y1, 1 - tail * 0.8)
        break
      }
      case 'plasma_arc':
        this.beam(ctx, 'plasma', spin, x0, y0, x1, y1, Math.max(0, 1 - t * 0.9))
        this.centre(ctx, img, spin % img.n, x1, y1, Math.max(0, 1 - t * 0.6))
        break
      case 'net_bolas':
        // La malla se abre en vuelo y acaba envolviendo al objetivo.
        this.centre(ctx, img, Math.min(img.n - 1, Math.floor(t * 1.25 * img.n)), x, y, 1)
        break
      case 'sonic_pulse': case 'sonic_ring': case 'turret_pulse': case 'cryo_mist':
        this.centre(ctx, img, Math.min(img.n - 1, Math.floor(t * img.n)), x, y, 1 - t * 0.35)
        break
      case 'tranq_dart': {
        const tr = this.art.trail()
        cell(ctx, tr, spin % tr.n, x - 10 - tr.w + 4, y - 5)
        this.centre(ctx, img, spin % img.n, x, y, 1)
        break
      }
      default:
        this.centre(ctx, img, spin % img.n, x, y, 1)
    }
    if (t > HIT_AT) {
      const hit = this.art.impact(s.kind, s.crit)
      this.centre(ctx, hit, Math.min(hit.n - 1, Math.floor(((t - HIT_AT) / (1 - HIT_AT)) * hit.n)), x1, y1, 1)
    }
  }

  private centre(ctx: CanvasRenderingContext2D, s: Strip, i: number, cx: number, cy: number, a: number): void {
    ctx.globalAlpha = a
    cell(ctx, s, i, Math.round(cx - s.w / 2), Math.round(cy - s.h / 2))
    ctx.globalAlpha = 1
  }

  /** Haz continuo: el tramo se repite en columnas estrechas que siguen la pendiente. */
  private beam(ctx: CanvasRenderingContext2D, id: BeamId, frame: number, x0: number, y0: number, x1: number, y1: number, a: number): void {
    const s = this.art.beam(id)
    const dir = x1 < x0 ? -1 : 1
    const len = Math.round(Math.abs(x1 - x0))
    if (len <= 0 || a <= 0) return
    const step = 4
    const row = (frame % s.n) * s.w
    ctx.globalAlpha = a
    for (let i = 0; i < len; i += step) {
      const wd = Math.min(step, len - i)
      ctx.drawImage(s.img, row + (i % s.w), 0, wd, s.h, Math.round(x0) + (dir > 0 ? i : -i - wd), Math.round(y0 + ((y1 - y0) * i) / len - s.h / 2), wd, s.h)
    }
    ctx.globalAlpha = 1
  }
}

function cell(ctx: CanvasRenderingContext2D, s: Strip, i: number, x: number, y: number): void {
  ctx.drawImage(s.img, i * s.w, 0, s.w, s.h, x, y, s.w, s.h)
}
