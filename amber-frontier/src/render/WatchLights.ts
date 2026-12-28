import { GROUND_Y, ISLAND, laneY, NIGHT_WATCH } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { isSea, type PlayableBiomeId } from '../game/world/biomes'
import { ISLAND_LENGTH, type Island } from '../game/world/Island'
import { rocking } from './softLight'
import { hash } from './sprites/dino/Raster'
import { ball, bar, DARK_STEEL, LIT, OAK, post, STEEL } from './art/build'
import { tuft } from './art/nature'
import { bayer, clamp, Painter, ramp, rgb, tone, type Ramp } from './art/Painter'
import { MATS } from './destinations/kit'
import { setGlow } from './Emissive'
import type { SceneLight } from './SceneLight'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/**
 * (L5·27) Faroles de la guardia nocturna, a escala (35 px = 1 m): en tierra, una estaca de 1,6 m con su gancho y un farol de
 * campaña; bajo el agua, una baliza de luz fría que flota atada a su plomo. Siempre en los mismos sitios de cada isla, con su
 * charco de luz en el suelo y un resplandor que alcanza a quien pasa. Se hornea una vez por isla; por frame solo se copia.
 */
const W = 34
const H = 62
/** La estaca y, colgando de su gancho, el farol. */
const CX = 12
const HOOK_X = 22
const HOOK_Y = 7
const LAMP_W = 11
const LAMP_H = 17
const BRASS = ramp('#c08a3c', 1, '#4a2430', '#ffe9a8')
const COLD: Ramp = ramp('#9feaff', 0.9, '#1c5f8a', '#ffffff')
const BUOY = ramp('#f0a63c', 1, '#6a2a2c', '#fff2c4')
const HALO_W = 116
const HALO_H = 96
const POOL_W = 132
const POOL_H = 18
/** Segundos que tardan en encenderse o apagarse del todo. */
const FADE = 1.6

interface Kit {
  readonly stand: HTMLCanvasElement
  readonly lamp: HTMLCanvasElement
  readonly halo: HTMLCanvasElement
  readonly pool: HTMLCanvasElement
}

export class WatchLights {
  /** Cuánto alumbran: 0 apagados, 1 encendidos. */
  level = 0
  private biome: PlayableBiomeId | null = null
  private kit: Kit | null = null
  private last = 0

  /** Una vez por frame: se encienden cuando ya se ve la noche y se apagan con la guardia. */
  step(w: GameWorld, night: boolean): void {
    const dt = Math.max(0, Math.min(0.1, w.time - this.last))
    this.last = w.time
    const on = night && w.expedition.state.nightWatch && w.expedition.raid === null
    this.level = clamp(this.level + (on ? dt : -dt) / FADE, 0, 1)
    const { biome } = w.expedition
    if (this.level <= 0 || (this.biome === biome && this.kit)) return
    this.biome = biome
    this.kit = isSea(biome) ? seaKit() : landKit(biome)
  }

  /** Detrás del equipo: el charco de luz, la estaca y el farol. `left`–`right`: lo que se ve, en px de la escena del equipo. */
  drawBack(ctx: CanvasRenderingContext2D, w: GameWorld, light: SceneLight, left: number, right: number): void {
    const k = this.kit
    if (!k || this.level <= 0) return
    const { distance, biome, island } = w.expedition
    const wet = isSea(biome)
    const last = near(distance + right + POOL_W) + 1
    for (let n = near(distance + left - POOL_W); n <= last; n++) {
      if (!planted(n, island)) continue
      const x = Math.round(at(n) - distance)
      const y = GROUND_Y + Math.round(laneY(-0.8))
      const swing = w.lowPower ? 0 : Math.round(rocking(Math.sin(w.time * (wet ? 0.8 : 1.3) + n * 1.7) * (wet ? 2 : 1)))
      ctx.globalAlpha = this.level * 0.5
      ctx.drawImage(k.pool, x - (POOL_W >> 1) + (wet ? 0 : HOOK_X - CX), y - (POOL_H >> 1) + 2)
      ctx.globalAlpha = this.level
      ctx.drawImage(light.of(k.stand), x - CX, y - H + 3)
      ctx.drawImage(light.of(k.lamp), x - CX + (wet ? CX : HOOK_X) - (LAMP_W >> 1) + swing, y - H + 3 + HOOK_Y)
    }
    ctx.globalAlpha = 1
  }

  /** Delante del equipo: el resplandor, que suma luz a lo que tiene cerca. */
  drawFront(ctx: CanvasRenderingContext2D, w: GameWorld, left: number, right: number): void {
    const k = this.kit
    if (!k || this.level <= 0) return
    const { distance, biome, island } = w.expedition
    const wet = isSea(biome)
    ctx.globalCompositeOperation = 'lighter'
    const last = near(distance + right + HALO_W) + 1
    for (let n = near(distance + left - HALO_W); n <= last; n++) {
      if (!planted(n, island)) continue
      const x = Math.round(at(n) - distance) + (wet ? 0 : HOOK_X - CX)
      const y = GROUND_Y + Math.round(laneY(-0.8)) - H + 3 + HOOK_Y + 10
      ctx.globalAlpha = this.level * (w.lowPower ? 0.5 : 0.5 + Math.sin(w.time * 5.3 + n * 2.1) * 0.03 + Math.sin(w.time * 2.3 + n) * 0.03)
      ctx.drawImage(k.halo, x - (HALO_W >> 1), y - (HALO_H >> 1))
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
}

/** Faroles de una vuelta a la isla. El primero no se pone: ahí se cierra la vuelta. */
const LAP = Math.floor(ISLAND_LENGTH / NIGHT_WATCH.pitch)
/** Número (contando desde la primera vuelta) del farol anterior a ese punto del recorrido. */
const near = (x: number): number => Math.floor((x / ISLAND_LENGTH) * LAP) - 1
/** Sitio de un farol dentro de la isla, el mismo en cada vuelta, y en el recorrido entero. */
const local = (n: number): number => {
  const k = ((n % LAP) + LAP) % LAP
  return k * NIGHT_WATCH.pitch + (hash(k, 27, 5) - 0.5) * 2 * NIGHT_WATCH.jitter
}
const at = (n: number): number => Math.floor(n / LAP) * ISLAND_LENGTH + local(n)
/** ¿Hay farol en ese sitio? No en el agua del embarcadero, ni en la bocamina, ni delante de una veta o un mirador. */
function planted(n: number, island: Island): boolean {
  const x = local(n)
  for (const f of island.forks) if (Math.abs(x - f.vein) < ISLAND.fork.vein / 2 || Math.abs(x - f.lookout) < ISLAND.fork.lookout / 2) return false
  return n % LAP !== 0 && (x < island.harborX - 20 || x > island.harborX + ISLAND.harbor.w + 20) && Math.abs(x - island.mineX) > ISLAND.mine.w / 2 + 10
}

/** Lo que alumbra no se apaga de noche: `lit` dice qué píxeles son luz. */
function glowing(img: HTMLCanvasElement, x: number, y: number, w: number, h: number): HTMLCanvasElement {
  const glow = createCanvas(img.width, img.height)
  ctx2d(glow).drawImage(img, x, y, w, h, x, y, w, h)
  setGlow(img, glow)
  return img
}

function landKit(biome: PlayableBiomeId): Kit {
  const m = MATS[biome]
  const p = new Painter(W, H)
  const base = H - 4
  tuft(p, CX - 6, base, 8, 6, m.leaf, 5)
  post(p, CX, 5, base, 4, OAK, { kind: 'wood', end: { ink: 0.6, shadow: 0.2 } })
  // Tapa de lo que se posa en cada isla, atadura de cuerda y el gancho de hierro.
  if (m.cap) p.area(CX - 2, 4, CX + 2, 7, (x, y) => tone(m.cap ?? OAK, 0.5 - (y - 4) * 0.2 - (x - CX) * 0.1))
  bar(p, CX + 1, 8, HOOK_X, 5, 1.6, DARK_STEEL)
  bar(p, CX + 1, 15, HOOK_X - 4, 7, 1.2, DARK_STEEL)
  p.rect(HOOK_X, 5, 1, 3, tone(DARK_STEEL, 0.2))
  for (const y of [12, 14]) p.rect(CX - 2, y, 4, 1, tone(ramp('#d8c08a'), 0.3))
  ball(p, CX - 4, base - 1, 3.6, 2.6, m.rock, { end: { ink: 0.5, shadow: 0.2 } })
  ball(p, CX + 5, base, 4.2, 3, m.rock, { end: { ink: 0.5, shadow: 0.2 } })
  return { stand: p.canvas(), lamp: fieldLamp(), halo: halo('#ff9c3a', '#ffe0a0'), pool: pool('#ffb45a') }
}

/** Farol de campaña de 32 cm: asa, chimenea, cristal con su llama, guarda de alambre y depósito de latón. */
function fieldLamp(): HTMLCanvasElement {
  const p = new Painter(LAMP_W, LAMP_H)
  const c = LAMP_W >> 1
  p.rect(c - 1, 0, 3, 1, tone(DARK_STEEL, 0.4))
  p.rect(c - 2, 1, 1, 2, tone(DARK_STEEL, 0.2))
  p.rect(c + 2, 1, 1, 2, tone(DARK_STEEL, -0.2))
  p.begin()
  p.area(0, 2, LAMP_W, LAMP_H, (x, y) => {
    const i = Math.abs(x - c)
    const side = (x - c) * -0.13
    if (y < 5) return i > (y === 2 ? 1 : 3) ? null : tone(BRASS, 0.5 + side - (y - 2) * 0.1)
    if (y < 13) {
      if (i > 4) return null
      if (i === 4) return tone(BRASS, x < c ? 0.3 : -0.5)
      // La llama, más blanca abajo y en el centro.
      return tone(LIT, 0.95 - i * 0.2 - Math.abs(y - 10) * 0.08)
    }
    return i > (y === 16 ? 3 : 4) ? null : tone(BRASS, 0.25 + side - (y - 13) * 0.22)
  })
  p.end({ ink: 0.6, shadow: 0.1 })
  p.rect(1, 8, 1, 1, tone(BRASS, 0.8))
  return glowing(p.canvas(), 2, 5, 7, 8)
}

function seaKit(): Kit {
  const p = new Painter(W, H)
  const base = H - 3
  // Plomo de fondeo con su argolla y el cabo hasta la baliza.
  for (let y = 22; y < base - 5; y++) p.put(CX + (Math.sin(y * 0.22) > 0.5 ? 1 : 0), y, tone(ramp('#d8c08a'), y % 3 === 0 ? 0.4 : -0.1))
  p.begin()
  p.area(CX - 8, base - 6, CX + 9, base + 1, (x, y) => {
    const half = 4.5 + (y - base + 6) * 0.6
    return Math.abs(x - CX) > half ? null : tone(STEEL, 0.4 - (x - CX) * 0.06 - (y - base + 6) * 0.12)
  })
  p.end({ ink: 0.6, shadow: 0.2 })
  p.rect(CX - 1, base - 8, 3, 2, tone(DARK_STEEL, 0.4))
  return { stand: p.canvas(), lamp: seaLamp(), halo: halo('#3cb8ff', '#c8f6ff'), pool: pool('#7fdcff') }
}

/** Baliza de buceo: flotador naranja arriba y el cristal de luz fría debajo. */
function seaLamp(): HTMLCanvasElement {
  const p = new Painter(LAMP_W, LAMP_H)
  const c = LAMP_W >> 1
  p.begin()
  p.area(0, 0, LAMP_W, LAMP_H, (x, y) => {
    const i = Math.abs(x - c)
    const side = (x - c) * -0.12
    if (y < 6) return i > Math.sqrt(Math.max(0, 1 - ((y - 5.5) / 6) ** 2)) * 4.6 ? null : tone(BUOY, 0.6 + side - y * 0.09)
    if (y < 13) return i > 4 ? null : i === 4 ? tone(DARK_STEEL, x < c ? 0.4 : -0.3) : tone(COLD, 0.95 - i * 0.2 - Math.abs(y - 9) * 0.07)
    return i > 3 - (y - 13) * 0.7 ? null : tone(DARK_STEEL, 0.2 + side - (y - 13) * 0.15)
  })
  p.end({ ink: 0.6, shadow: 0.1 })
  return glowing(p.canvas(), 2, 6, 7, 7)
}

function halo(edge: string, core: string): HTMLCanvasElement {
  const p = new Painter(HALO_W, HALO_H)
  p.glow(HALO_W / 2, HALO_H / 2, HALO_W / 2, HALO_H / 2, rgb(edge), 0.34, true)
  p.glow(HALO_W / 2, HALO_H / 2, 17, 17, rgb(core), 0.5, true)
  return p.canvas()
}

/** Charco de luz en el suelo: un óvalo tramado que se apaga hacia el borde. */
function pool(c: string): HTMLCanvasElement {
  const p = new Painter(POOL_W, POOL_H)
  const col = rgb(c)
  for (let y = 0; y < POOL_H; y++) for (let x = 0; x < POOL_W; x++) {
    const d = Math.hypot(((x + 0.5) / POOL_W) * 2 - 1, ((y + 0.5) / POOL_H) * 2 - 1)
    const a = Math.floor(clamp(1 - d, 0, 1) * 6 + bayer(x, y) * 0.95) / 6
    if (a > 0) p.put(x, y, col, a * 0.7)
  }
  return p.canvas()
}
