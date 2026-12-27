import { CONTAINMENT_RIG as CR, DISTRICTS, GROUND_Y, CONTAINMENT_EMERGENCY as CE } from '../game/config'
import type { ContainmentEmergencySystem } from '../game/ContainmentEmergencySystem'
import { FLYER_ALTITUDE } from '../game/GameWorld'
import { SPECIES } from '../game/speciesCatalog'
import { LURE_H, LURE_W, lureArt, NET_SIDE, netArt, PROBE_W, PROBE_Y, SONIC_H, SONIC_LINE, SONIC_W, sonicBuoy, sonicProbe, WALL_H, WALL_OFF, WALL_W, WALL_X, wallArt } from './park/RigArt'
import type { SceneLight } from './SceneLight'
import { fill } from './sprites/hdDraw'

/** Pie de la barrera y del cebo, algo por delante de la línea del suelo. */
const FEET = GROUND_Y + 7

/**
 * (L5·24) La herramienta de cada fugado, en px del parque: la red cae sobre el volador, la boya canta en la superficie,
 * la barrera se alza delante del terópodo y el cebo llega rodando. Solo lee la emergencia.
 */
export class RigRenderer {
  private net: HTMLCanvasElement | null = null
  private netKey = -1
  private netW = 0
  private netH = 0
  private readonly walls: HTMLCanvasElement[] = []
  private readonly buoys: HTMLCanvasElement[] = []
  private readonly probes: HTMLCanvasElement[] = []
  private readonly lures: HTMLCanvasElement[] = []

  constructor(private readonly light: SceneLight) {}

  /** Cuánto está puesta: de 0 a 1 al desplegarse y de vuelta a 0 al recogerse. */
  static level(em: ContainmentEmergencySystem): number {
    const r = em.rig
    return r.on ? Math.min(1, r.t / CR.raise) : Math.max(0, 1 - r.folded / CR.fold)
  }

  /** Lo que la red ha hecho bajar al volador (0–1): empieza cuando le cae encima. */
  static pull(em: ContainmentEmergencySystem): number {
    const r = em.rig
    if (r.kind !== 'net') return 0
    const u = r.on ? Math.min(1, Math.max(0, r.t - CR.raise) / 0.35) : Math.max(0, 1 - r.folded / CR.fold)
    return u * u * (3 - 2 * u)
  }

  /** Canto de la barrera que mira al animal. `wide`: lo que mide él. */
  static wallX(em: ContainmentEmergencySystem, wide: number): number {
    const e = em.foe
    const front = e.standX - DISTRICTS.landHalf[SPECIES[e.species].size] - CE.stage.gap
    return Math.round(Math.max(front + 34, e.standX - wide / 2 - 10))
  }

  /** Mientras ruge junto a la cerca se va horneando, pieza a pieza, para que nada dé un tirón al salir. */
  warm(em: ContainmentEmergencySystem, wide: number, h: number): void {
    switch (em.rig.kind) {
      case 'net': this.netOf(wide, h); break
      case 'barrier': if (this.walls.length <= WALL_OFF) this.wall(this.walls.length); break
      case 'buoy': if (this.probes.length < 4) this.probe(this.probes.length); break
      case 'lure': this.lure(SPECIES[em.foe.species].diet === 'carnivore', Math.floor(em.t * 8) % 3); break
    }
  }

  private wall(f: number): HTMLCanvasElement {
    return (this.walls[f] ??= wallArt(f))
  }

  private probe(f: number): HTMLCanvasElement {
    return (this.probes[f] ??= sonicProbe(f))
  }

  private lure(meat: boolean, f: number): HTMLCanvasElement {
    return (this.lures[(meat ? 3 : 0) + f] ??= lureArt(meat, f))
  }

  /** Medidas de la red para un animal de `wide` × `h` (a saltos, para no volver a hornearla). */
  private netOf(wide: number, h: number): HTMLCanvasElement {
    const w = Math.max(60, Math.min(168, Math.round((wide * 0.86) / 12) * 12))
    const nh = Math.max(40, Math.min(76, Math.round((h * 0.86) / 8) * 8))
    const key = w * 1000 + nh
    this.netW = w
    this.netH = nh
    if (this.net === null || this.netKey !== key) {
      this.net = netArt(w, nh, Math.max(6, FEET - 3 - (this.netTop(nh) + nh)))
      this.netKey = key
    }
    return this.net
  }

  private netTop(h: number): number {
    return Math.round(GROUND_Y - FLYER_ALTITUDE + CR.netDrop - h / 2 - 5)
  }

  /** Encima del animal (o delante de él): red, barrera y cebo. `x`, `wide`, `h`: lo último que se midió de él. */
  drawFront(ctx: CanvasRenderingContext2D, em: ContainmentEmergencySystem, x: number, wide: number, h: number, time: number): void {
    const r = em.rig
    const u = RigRenderer.level(em)
    if (r.kind === 'net') {
      if (u <= 0) return
      const img = this.light.of(this.netOf(wide, h))
      const nw = this.netW
      const nh = this.netH
      const left = Math.round(x - nw / 2)
      const top = this.netTop(nh)
      if (r.on && u < 1) {
        // Sale del lanzador hecha un ovillo y se abre en el aire.
        const k = 0.18 + 0.82 * u * u
        const x0 = em.teamX + 22
        const y0 = GROUND_Y - 44
        const cx = x0 + (x - x0) * u
        const cy = y0 + (top + nh / 2 - 12 - y0) * u - Math.sin(u * Math.PI) * 14
        const w = Math.round(nw * k)
        const hh = Math.round(nh * k)
        ctx.drawImage(img, NET_SIDE, 0, nw, nh, Math.round(cx - w / 2), Math.round(cy - hh / 2), w, hh)
        return
      }
      if (r.on) {
        // Un tirón de vez en cuando: se resiste, pero los cabos aguantan.
        const tug = Math.sin(time * 9) > 0.86 ? 1 : 0
        ctx.drawImage(img, left - NET_SIDE, top - tug)
        return
      }
      ctx.globalAlpha = u
      ctx.drawImage(img, NET_SIDE, 0, nw, nh, left, Math.round(top + (1 - u) * 22), nw, nh)
      ctx.globalAlpha = 1
      return
    }
    if (r.kind === 'barrier') {
      if (!r.used) return
      const fight = em.phase === 'fight'
      // La primera vez sale del suelo; luego los postes se quedan en pie, recargando, hasta el final.
      const rise = fight ? (r.on && u < 1 && !this.stood(em) ? u : 1) : em.phase === 'sedated' || em.phase === 'drones' ? Math.max(0, 1 - em.t / CR.fold) : 0
      if (rise <= 0) return
      const f = !r.on ? WALL_OFF : r.bounce < 0.33 ? 4 + Math.floor(r.bounce / 0.11) : Math.floor(time * 7) % 4
      const hh = Math.round(WALL_H * rise)
      const img = this.wall(Math.min(WALL_OFF, f))
      const wx = RigRenderer.wallX(em, wide) - WALL_X
      if (r.on && !this.stood(em)) ctx.drawImage(img, 0, 0, WALL_W, hh, wx, FEET - hh, WALL_W, hh)
      else if (r.on && u < 1) {
        // Ya en pie: solo se enciende.
        ctx.drawImage(this.light.of(this.wall(WALL_OFF)), wx, FEET - WALL_H)
        ctx.globalAlpha = u
        ctx.drawImage(img, wx, FEET - WALL_H)
        ctx.globalAlpha = 1
      } else ctx.drawImage(r.on ? img : this.light.of(img), 0, 0, WALL_W, hh, wx, FEET - hh, WALL_W, hh)
      return
    }
    if (r.kind !== 'lure' || u <= 0) return
    const meat = SPECIES[em.foe.species].diet === 'carnivore'
    const f = r.on ? Math.min(2, Math.floor((r.t / CR.seconds.lure) * 3)) : 2
    const to = x - wide * 0.4 - CR.at.lure - LURE_W / 2
    const from = em.teamX + 10
    const e = r.on ? 1 - (1 - u) * (1 - u) : 1
    const lx = Math.round(from + (to - from) * e)
    ctx.globalAlpha = r.on ? Math.min(1, u * 3) : u
    ctx.drawImage(this.light.of(this.lure(meat, f)), lx, FEET + 3 - LURE_H)
    ctx.globalAlpha = 1
    if (!r.on || u < 1) return
    // El olor sube y va hacia él.
    for (let i = 0; i < 5; i++) {
      const v = (time * 0.7 + i * 0.2) % 1
      ctx.globalAlpha = Math.sin(v * Math.PI) * 0.8
      fill(ctx, Math.round(lx + 16 + i * 8 + v * 12 + Math.sin(v * 7 + i) * 3), Math.round(FEET - 24 - v * 26), 2, 2, meat ? (i % 2 ? '#fecaca' : '#fda4af') : i % 2 ? '#d9f99d' : '#a3e635')
    }
    ctx.globalAlpha = 1
  }

  /** ¿Estaban ya los postes en pie de otra vez? */
  private stood(em: ContainmentEmergencySystem): boolean {
    return em.rig.again
  }

  private buoyX(em: ContainmentEmergencySystem): number {
    return Math.round(em.foe.standX - DISTRICTS.landHalf[SPECIES[em.foe.species].size] - CR.at.buoy)
  }

  /** La boya sigue a flote desde que sale hasta que acaba la contención. */
  private afloat(em: ContainmentEmergencySystem): number {
    const r = em.rig
    if (r.kind !== 'buoy' || !r.used) return 0
    if (em.phase !== 'fight') return em.phase === 'sedated' || em.phase === 'drones' ? Math.max(0, 1 - em.t / CR.fold) : 0
    return r.again || !r.on ? 1 : Math.min(1, r.t / CR.raise)
  }

  /** Bajo el agua: el cable, el emisor y las ondas que van hacia el animal. */
  drawUnder(ctx: CanvasRenderingContext2D, em: ContainmentEmergencySystem, time: number): void {
    const a = this.afloat(em)
    if (a <= 0) return
    const x = this.buoyX(em)
    const y = DISTRICTS.surface + 5 - Math.round((1 - a) * 30) + this.bob(time)
    ctx.globalAlpha = a
    ctx.drawImage(this.probe(em.rig.on ? 1 + (Math.floor(time * 8) % 3) : 0), x - PROBE_W / 2, y)
    ctx.globalAlpha = 1
    if (!em.rig.on) return
    const cy = y + PROBE_Y
    for (let i = 0; i < 4; i++) {
      const v = (time * 0.55 + i / 4) % 1
      const r = 11 + v * 118
      ctx.globalAlpha = Math.min(1, (1 - v) * 1.25) * RigRenderer.level(em)
      const n = Math.ceil(r * 0.5)
      // Con su sombra azul: se leen igual sobre el agua clara que sobre el fondo.
      for (let k = 0; k < 2; k++) {
        ctx.fillStyle = k === 0 ? '#0b4a70' : '#f0fdff'
        for (let j = 0; j <= n; j++) {
          const t = (j / n - 0.5) * 1.05
          ctx.fillRect(Math.round(x + Math.cos(t) * r) + 1 - k, Math.round(cy + Math.sin(t) * r * 0.8) + 1 - k, 2, 2)
        }
      }
    }
    ctx.globalAlpha = 1
  }

  /** En la superficie: el flotador con sus bocinas. */
  drawFloat(ctx: CanvasRenderingContext2D, em: ContainmentEmergencySystem, time: number): void {
    const a = this.afloat(em)
    if (a <= 0) return
    const lit = em.rig.on && Math.floor(time * 6) % 2 === 0 ? 1 : 0
    const img = (this.buoys[lit] ??= sonicBuoy(lit === 1))
    ctx.globalAlpha = a
    ctx.drawImage(this.light.of(img), 0, 0, SONIC_W, SONIC_H, this.buoyX(em) - SONIC_W / 2, DISTRICTS.surface - SONIC_LINE - Math.round((1 - a) * 26) + this.bob(time), SONIC_W, SONIC_H)
    ctx.globalAlpha = 1
  }

  private bob(time: number): number {
    return Math.round(Math.sin(time * 1.9 + 1) * 1.5)
  }
}

