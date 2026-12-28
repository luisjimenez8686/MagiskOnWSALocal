import { CARE, DISTRICTS, GESTURE, GROUND_Y } from '../../game/config'
import { gestureOf } from '../../game/park/Care'
import type { ParkWalker } from '../../game/ParkSystem'
import { SPECIES, SPECIES_IDS } from '../../game/speciesCatalog'
import { ball, bar, OAK, STEEL } from '../art/build'
import { Painter, ramp, tone } from '../art/Painter'
import {
  keeperArt, KEEPER_AXIS, KEEPER_FRAMES, KEEPER_H, KEEPER_SOLE, KEEPER_W, KEEPERS, REACH, SPAN, type KeeperAct, type KeeperTool,
} from '../people/keeper'
import { strideFrame } from '../people/moves'
import { turnFlip, turnFrame } from '../people/sheets'
import type { SceneLight } from '../SceneLight'
import { bodyMap, columnAt, type BodyMap } from '../sprites/bodyMap'
import type { BakedSheet } from '../sprites/sheet'
import { LEAF, LEAF_D } from './parkKit'

/** Los animales y quien los cuida van en el mismo plano. */
const S = DISTRICTS.scale
const FLOOR = GROUND_Y + 4 + GESTURE.front
/** s que tarda en darse la vuelta para irse. */
const SPIN = 0.36
/** Al alzarla, la punta de la herramienta va de 4 en 4 px: pocos dibujos distintos. */
const STEP = 4
/** s que se guardan los dibujos de quien cuida tras la última vez. */
const KEEP = 25
/** Largo (px) por debajo del cual un animal cuenta como pequeño. */
const SMALL = 86
const SIZES = ['small', 'medium', 'large', 'huge'] as const

const MESH = ramp('#7f93a3', 1, '#1c2838', '#e8f6ff')
const PAINT = ramp('#e8a02c', 1, '#5a2420', '#fff0b0')
const RUBBER = ramp('#3a3d4c', 1, '#11121e', '#aab4cc')
const MUD = ramp('#8a5f40', 1, '#33202a', '#d8ac7c')
const HAY = ramp('#d8b45a', 0.9, '#6a4030', '#fff0b0')

interface Slot {
  walker: ParkWalker | null
  sheet: BakedSheet | null
  k: number
  bottom: number
}

/**
 * (L5·33) El gesto de vínculo propio de cada familia, con su cuidador o cuidadora a escala: llega andando, hace lo suyo
 * justo donde toca (se lee el contorno del animal), salen los corazones y se va por donde vino. Todo se hornea una vez.
 */
export class GestureArt {
  private readonly slots: readonly Slot[] = Array.from({ length: CARE.maxWishes + 2 }, () => ({ walker: null, sheet: null, k: 1, bottom: 0 }))
  private used = 0
  private last = 0
  private readonly cells = new Map<number, HTMLCanvasElement>()
  private readonly props = new Map<string, HTMLCanvasElement>()

  /** Animación en la que se lee el contorno (y se queda el animal). */
  static anim(w: ParkWalker, sheet: BakedSheet): string {
    const { diet } = SPECIES[w.species]
    if (diet === 'swimmer') return 'walk'
    if (diet === 'flyer') return 'perch'
    return gestureOf(w.species, w.baby) === 'browse' && sheet.rows['browse'] !== undefined ? 'browse' : 'idle'
  }

  /** Come del follaje izado: el cuello en alto. */
  static browsing(w: ParkWalker): boolean {
    return w.care === 'caress' && w.careT > GESTURE.come + 1.4 && w.careT < GESTURE.go && gestureOf(w.species, w.baby) === 'browse'
  }

  begin(): void {
    for (let i = 0; i < this.used; i++) {
      const s = this.slots[i]
      if (s) s.walker = s.sheet = null
    }
    this.used = 0
  }

  /** Apunta a un animal al que están atendiendo; se dibuja al final, por delante de todos. */
  add(w: ParkWalker, sheet: BakedSheet, k: number, bottom: number): void {
    const s = this.slots[this.used]
    if (!s) return
    this.used++
    s.walker = w
    s.sheet = sheet
    s.k = k
    s.bottom = bottom
  }

  draw(ctx: CanvasRenderingContext2D, light: SceneLight, time: number): void {
    if (this.used > 0) this.last = time
    // Hace rato que no atienden a nadie: se sueltan los dibujos.
    else if (this.cells.size > 0 && Math.abs(time - this.last) > KEEP) this.cells.clear()
    for (let i = 0; i < this.used; i++) {
      const s = this.slots[i]
      if (s?.walker && s.sheet) this.scene(ctx, light, s.walker, s.sheet, s.k, s.bottom, time)
    }
    ctx.globalAlpha = 1
  }

  private scene(ctx: CanvasRenderingContext2D, light: SceneLight, w: ParkWalker, sheet: BakedSheet, k: number, bottom: number, time: number): void {
    const g = gestureOf(w.species, w.baby)
    const m = bodyMap(sheet, GestureArt.anim(w, sheet))
    const t = w.careT
    const who = (SPECIES_IDS.indexOf(w.species) * 7 + (w.baby ? 1 : 0)) % KEEPERS
    const size = w.baby ? 0 : SIZES.indexOf(SPECIES[w.species].size)
    const X = (col: number): number => w.x + (w.dir === 1 ? 1 : -1) * (m.w / 2 - col) * k
    const Y = (row: number): number => bottom - (m.h - row) * k
    if (g === 'barnacles') return this.dive(ctx, light, w, m, who, X, Y, time)
    const f = -w.dir
    const busy = t >= GESTURE.come && t < GESTURE.go
    const pace = busy ? Math.floor((t - GESTURE.come) * 6) : 0
    let act: KeeperAct = 'pole'
    let tool: KeeperTool = 'broom'
    let tx: number
    let ty: number
    switch (g) {
      case 'plates':
      case 'scratch':
      case 'cub':
      case 'mud': {
        // A los pequeños se les atiende de frente: si no, quien cuida los taparía.
        const small = w.baby || (m.tail - m.nose) * k < SMALL
        // Si además es espigado, por detrás de la cabeza.
        const tall = small && (FLOOR - Y(m.crownY)) / S >= SPAN.reach[1]
        const col = columnAt(m, tall ? 0.2 : small ? 0.07 : g === 'mud' ? 0.42 : g === 'plates' ? 0.46 : 0.4)
        tx = X(col)
        ty = Y(g === 'mud' ? flank(m, col) : m.top[col] ?? 0) + (g === 'plates' ? 5 : 3)
        const h = (FLOOR - ty) / S
        if (g === 'mud') [act, tool] = h > SPAN.kneel[1] ? ['reach', 'sponge'] : ['kneel', 'sponge']
        else if (g === 'cub' || h < SPAN.kneel[1]) [act, tool] = ['kneel', 'soft']
        else if (small && h < SPAN.reach[1]) [act, tool] = ['reach', 'soft']
        else tool = g === 'plates' ? 'broom' : 'rake'
        break
      }
      case 'horns': {
        // Lo que más asoma de la cabeza: el cuerno si es largo, el pico si no.
        const col = Math.min(m.w - 1, m.nose + 3)
        tx = X(col)
        ty = Y(m.top[col] ?? 0) + 2
        ;[act, tool] = (FLOOR - ty) / S > SPAN.kneel[1] ? ['reach', 'cloth'] : ['kneel', 'cloth']
        break
      }
      case 'target':
        tx = X(m.nose) + w.dir * 5
        ty = Y(m.noseY)
        tool = 'ball'
        break
      case 'browse':
        tx = X(m.nose) + w.dir * 7
        ty = Y(m.noseY) - 1
        ;[act, tool] = ['crank', 'none']
        break
      default:
        tx = w.perchX
        ty = w.perchY >= 0 ? w.perchY : GESTURE.rest[SPECIES[w.species].size]
        // Posado casi en el suelo: le atusa las alas con un cepillo suave.
        if ((FLOOR - ty) / S < 40) [act, tool] = ['kneel', 'soft']
        else tool = BARS[size] ?? 'bar1'
    }
    const span = act === 'crank' ? SPAN.pole : SPAN[act === 'reach' ? 'reach' : act === 'kneel' ? 'kneel' : 'pole']
    const h = Math.max(span[0], Math.min(span[1], (FLOOR - ty) / S))
    const arm = 15
    const stand = act === 'crank' ? tx - f * (arm + REACH.crank + 3) * S : tx - f * REACH[act === 'pole' ? 'pole' : act === 'reach' ? 'reach' : 'kneel'] * S
    const rolls = g === 'browse' || g === 'target'
    // --- llega, trabaja y se va
    let x = stand
    let alpha = 1
    let cell: HTMLCanvasElement
    let flip = f < 0
    if (t < GESTURE.come) {
      const p = t / GESTURE.come
      const e = 1 - (1 - p) * (1 - p) * 0.35 - (1 - p) * 0.65
      x = stand - f * GESTURE.walk * (1 - e)
      alpha = Math.min(1, p * 4)
      cell = this.cell(who, rolls ? 'push' : 'walk', 'none', 0, strideFrame((GESTURE.walk * e) / S, rolls ? 'push' : 'walk'))
    } else if (busy) {
      // La herramienta sube desde la cintura y, al acabar, vuelve a bajar.
      const lift = act === 'pole' ? Math.min(1, (t - GESTURE.come) / 0.5, Math.max(0, GESTURE.go - t) / 0.5) : 1
      const from = Math.min(h, 40)
      cell = this.cell(who, act, tool, lift < 1 ? Math.round((from + (h - from) * lift * lift * (3 - 2 * lift)) / STEP) * STEP : Math.round(h), act === 'crank' && this.cranking(t) === 0 ? 0 : lift < 1 ? 0 : pace % KEEPER_FRAMES[act])
    } else if (rolls) {
      // Se lleva el aparato andando hacia atrás.
      const q = Math.min(1, (t - GESTURE.go) / (CARE.seconds.caress - GESTURE.go))
      x = stand - f * GESTURE.walk * q
      alpha = Math.min(1, (1 - q) * 4)
      cell = this.cell(who, 'push', 'none', 0, strideFrame((GESTURE.walk * (1 - q)) / S, 'push'))
    } else {
      const spun = (t - GESTURE.go) / SPIN
      if (spun < 1) {
        cell = this.cell(who, 'turn', 'none', 0, turnFrame(spun))
        flip = turnFlip(spun, -f)
      } else {
        const q = Math.min(1, (t - GESTURE.go - SPIN) / (CARE.seconds.caress - GESTURE.go - SPIN))
        x = stand - f * GESTURE.walk * q
        alpha = Math.min(1, (1 - q) * 4)
        cell = this.cell(who, 'walk', 'none', 0, strideFrame((GESTURE.walk * q) / S, 'walk'))
        flip = f > 0
      }
    }
    // --- lo que queda detrás de quien cuida
    ctx.globalAlpha = alpha
    ctx.fillStyle = 'rgba(14, 12, 24, 0.3)'
    ctx.fillRect(Math.round(x) - 10, FLOOR - 1, 20, 2)
    ctx.fillRect(Math.round(x) - 7, FLOOR - 2, 14, 4)
    if (g === 'browse') this.hoist(ctx, light, x + f * (REACH.crank + 3) * S, f, arm, ty, t)
    if (g === 'mud') {
      ctx.globalAlpha = 1
      this.mud(ctx, m, X, Y, t, time)
      ctx.globalAlpha = alpha
    }
    this.figure(ctx, light.of(cell), x, FLOOR, flip)
    if (g === 'mud') this.pail(ctx, light, t, x, stand, f, alpha)
    if (g === 'target') this.panel(ctx, light, x + f * 13 * S, f)
    ctx.globalAlpha = 1
    // --- lo que se nota en el animal
    const work = t > GESTURE.come + 0.4 && t < GESTURE.go - 0.4
    if (g === 'browse') {
      if (GestureArt.browsing(w)) crumbs(ctx, tx, ty + 6, time, '#84a83a', 26)
    } else if (g === 'target') {
      if (work) this.touch(ctx, tx, ty, t)
    } else if (g !== 'mud') {
      if (work) crumbs(ctx, tx, ty + 2, time, g === 'horns' ? '#ffe9a8' : g === 'perch' ? '#e8d8b0' : '#e0c49a', 12)
      if ((g === 'horns' || g === 'plates') && t > GESTURE.hearts - 1) shine(ctx, m, X, Y, t, g === 'horns')
    }
  }

  /** Buceo: baja desde la superficie junto al lomo y va quitando percebes uno a uno. */
  private dive(ctx: CanvasRenderingContext2D, light: SceneLight, w: ParkWalker, m: BodyMap, who: number, X: (c: number) => number, Y: (r: number) => number, time: number): void {
    const t = w.careT
    const small = Math.abs(X(m.tail) - X(m.nose)) < SMALL
    const col = columnAt(m, small ? 0.9 : 0.5)
    const tx = X(col)
    const D = DISTRICTS
    // La mano llega al costado sin que asome la cabeza ni toquen fondo las aletas.
    const at = columnAt(m, 0.5)
    const mid = Y(((m.top[at] ?? 0) + (m.bottom[at] ?? m.h)) / 2)
    const ty = Math.max(D.surface + 25, Math.min(D.bed - 30, mid))
    const p = Math.min(1, t / GESTURE.come)
    const q = Math.min(1, Math.max(0, (t - GESTURE.go) / (CARE.seconds.caress - GESTURE.go)))
    const x = tx - w.dir * (REACH.dive * S + (1 - p) * (1 - p) * 26 + q * q * 26)
    const y = ty + 36 * S - (1 - p) * (1 - p) * 12 - q * q * 12 + Math.sin(time * 1.7) * 1.2
    const left = Math.max(0, t - GESTURE.come - 0.5)
    for (let i = 0; i < 7; i++) {
      const c = columnAt(m, 0.3 + i * 0.062)
      const a = m.top[c] ?? 0
      const b = m.bottom[c] ?? m.h
      const bx = Math.round(X(c))
      const by = Math.round(Y(a + (b - a) * (0.24 + 0.36 * ((i * 0.618) % 1))))
      const gone = left - ((i * 3) % 7) * 0.62
      if (gone <= 0) {
        ctx.globalAlpha = Math.min(1, p * 3)
        ctx.fillStyle = '#5d5668'
        ctx.fillRect(bx - 1, by, 4, 2)
        ctx.fillStyle = '#e9dcc4'
        ctx.fillRect(bx, by - 1, 2, 2)
        ctx.fillStyle = '#fffaf0'
        ctx.fillRect(bx, by - 1, 1, 1)
      } else if (gone < 1.4) {
        ctx.globalAlpha = 1 - gone / 1.4
        ctx.fillStyle = '#efe4d0'
        ctx.fillRect(bx + Math.round(Math.sin(gone * 6 + i) * 2), by + Math.round(gone * 13), 2, 1)
      }
    }
    ctx.globalAlpha = Math.min(1, p * 3, (1 - q) * 3)
    const busy = p >= 1 && q <= 0
    this.figure(ctx, light.of(this.cell(who, 'dive', 'scraper', 36, Math.floor(time * (busy ? 4 : 7)) % KEEPER_FRAMES.dive)), x, y, w.dir < 0)
    // Burbujas del regulador, a bocanadas.
    const mouth = y - 58 * S
    ctx.fillStyle = 'rgba(224, 242, 254, 0.85)'
    for (let i = 0; i < 5; i++) {
      const u = (time * 0.7 + i * 0.13) % 1
      const by = mouth - u * 30
      if (by < D.surface + 2) continue
      const r = 1 + Math.round(u * 1.4)
      ctx.fillRect(Math.round(x + w.dir * 8 + Math.sin(u * 9 + i) * 2), Math.round(by), r, r)
    }
    ctx.globalAlpha = 1
  }

  private figure(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, sole: number, flip: boolean): void {
    const w = Math.round(KEEPER_W * S)
    const h = Math.round(KEEPER_H * S)
    const top = Math.round(sole - KEEPER_SOLE * S)
    const ax = Math.round(KEEPER_AXIS * S)
    if (!flip) {
      ctx.drawImage(img, Math.round(x) - ax, top, w, h)
      return
    }
    ctx.save()
    ctx.translate(Math.round(x) + ax, top)
    ctx.scale(-1, 1)
    ctx.drawImage(img, 0, 0, w, h)
    ctx.restore()
  }

  private cell(who: number, act: KeeperAct, tool: KeeperTool, h: number, i: number): HTMLCanvasElement {
    const key = (((who * 8 + ACTS.indexOf(act)) * 16 + TOOLS.indexOf(tool)) * 256 + h) * 16 + i
    let img = this.cells.get(key)
    if (img) return img
    // Las más antiguas dejan sitio: con dos escenas a la vez bastan unas decenas.
    if (this.cells.size >= 72) for (const old of this.cells.keys()) {
      this.cells.delete(old)
      break
    }
    this.cells.set(key, img = keeperArt(who, act, tool, h, i))
    return img
  }

  // ---------------------------------------------------------------- aparatos

  private prop(key: string, make: () => HTMLCanvasElement): HTMLCanvasElement {
    let img = this.props.get(key)
    if (!img) this.props.set(key, img = make())
    return img
  }

  /** Lo que ha subido la carga (0–1). */
  private lift(t: number): number {
    const up = Math.min(1, Math.max(0, (t - GESTURE.come - 0.2) / 1.5))
    const down = Math.min(1, Math.max(0, (t - GESTURE.go + 0.9) / 0.9))
    return up * up * (3 - 2 * up) * (1 - down * down * (3 - 2 * down))
  }

  /** Está dándole a la manivela: 1 sube, −1 baja. */
  private cranking(t: number): number {
    return t > GESTURE.come + 0.2 && t < GESTURE.come + 1.7 ? 1 : t > GESTURE.go - 0.9 && t < GESTURE.go ? -1 : 0
  }

  /** Grúa de mano con ruedas: sube un haz de follaje fresco hasta la boca. */
  private hoist(ctx: CanvasRenderingContext2D, light: SceneLight, x: number, f: number, arm: number, ty: number, t: number): void {
    const tall = Math.round((FLOOR - ty) / S / 6) * 6 + 16
    const img = light.of(this.prop(`hoist${tall}`, () => hoistArt(tall, arm)))
    const w = Math.round(img.width * S)
    const h = Math.round(img.height * S)
    const u = this.lift(t)
    const hook = x + f * arm * S
    const y = FLOOR - 16 + (ty - FLOOR + 16) * u
    const roof = FLOOR - (tall - 3) * S
    ctx.fillStyle = '#4a3a3c'
    ctx.fillRect(Math.round(hook), Math.round(roof), 1, Math.max(0, Math.round(y - 8 - roof)))
    const eaten = Math.min(4, Math.max(0, Math.floor(((t - GESTURE.come - 2) / 2.6) * 4)))
    const load = light.of(this.prop(`load${eaten}`, () => loadArt(eaten)))
    ctx.drawImage(load, Math.round(hook - (load.width * S) / 2), Math.round(y - 9), Math.round(load.width * S), Math.round(load.height * S))
    if (f > 0) ctx.drawImage(img, Math.round(x - 12 * S), FLOOR + 1 - h, w, h)
    else {
      ctx.save()
      ctx.translate(Math.round(x + 12 * S), FLOOR + 1 - h)
      ctx.scale(-1, 1)
      ctx.drawImage(img, 0, 0, w, h)
      ctx.restore()
    }
  }

  /** Panel de malla con ruedas: con los carnívoros se trabaja siempre con contacto protegido. */
  private panel(ctx: CanvasRenderingContext2D, light: SceneLight, x: number, f: number): void {
    const img = light.of(this.prop('panel', panelArt))
    const w = Math.round(img.width * S)
    const h = Math.round(img.height * S)
    if (f > 0) ctx.drawImage(img, Math.round(x - w / 2), FLOOR + 1 - h, w, h)
    else {
      ctx.save()
      ctx.translate(Math.round(x + w / 2), FLOOR + 1 - h)
      ctx.scale(-1, 1)
      ctx.drawImage(img, 0, 0, w, h)
      ctx.restore()
    }
  }

  /** Cubo de barro tibio: lo trae en la mano, lo deja al lado y se lo vuelve a llevar. */
  private pail(ctx: CanvasRenderingContext2D, light: SceneLight, t: number, x: number, stand: number, f: number, alpha: number): void {
    const img = light.of(this.prop('pail', pailArt))
    const w = Math.round(img.width * S)
    const h = Math.round(img.height * S)
    const down = Math.min(1, Math.max(0, (t - GESTURE.come + 0.1) / 0.3), Math.max(0, (GESTURE.go + SPIN - t) / 0.3))
    const held = 13
    const side = t > GESTURE.go ? -f : f
    const px = x + side * 3 + (stand - f * 13 - x - side * 3) * down
    ctx.globalAlpha = alpha
    ctx.drawImage(img, Math.round(px - w / 2), Math.round(FLOOR + 1 - h - held * (1 - down)), w, h)
  }

  /** Barro extendido por el lomo, con su vaho. */
  private mud(ctx: CanvasRenderingContext2D, m: BodyMap, X: (c: number) => number, Y: (r: number) => number, t: number, time: number): void {
    const on = (t - GESTURE.come - 0.4) / 2.8
    const off = Math.min(1, Math.max(0, (CARE.seconds.caress - t) / 0.9))
    if (on <= 0) return
    for (let i = 0; i < 11; i++) {
      const u = 0.26 + i * 0.034
      const k = Math.min(1, on * 1.6 - Math.abs(i - 5) * 0.12)
      if (k <= 0) continue
      const c = columnAt(m, u)
      const x = Math.round(X(c))
      const y = Math.round(Y(flank(m, c))) + 1 + (i % 3)
      ctx.globalAlpha = k * off
      ctx.fillStyle = '#6f4a33'
      ctx.fillRect(x - 2, y, 5, 2 + (i % 2))
      ctx.fillStyle = '#a5774f'
      ctx.fillRect(x - 1, y, 2, 1)
    }
    ctx.fillStyle = '#fff4e4'
    for (let i = 0; i < 3; i++) {
      const p = (time * 0.35 + i / 3) % 1
      const c = columnAt(m, 0.32 + i * 0.1)
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.34 * Math.min(1, on) * off
      ctx.fillRect(Math.round(X(c) + Math.sin(p * 6 + i) * 3), Math.round(Y(flank(m, c)) - 2 - p * 16), 2, 3)
    }
    ctx.globalAlpha = 1
  }

  /** Cada vez que toca la diana, un anillo de aprobación. */
  private touch(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
    const p = ((t - GESTURE.come - 0.4) * 0.72) % 1
    const r = 4 + p * 9
    ctx.globalAlpha = (1 - p) * 0.9
    ctx.fillStyle = '#fff1b8'
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1)
    }
    ctx.globalAlpha = 1
  }
}

const ACTS: readonly KeeperAct[] = ['walk', 'push', 'turn', 'pole', 'reach', 'kneel', 'crank', 'dive']
const TOOLS: readonly KeeperTool[] = ['none', 'broom', 'rake', 'ball', 'bar0', 'bar1', 'bar2', 'bar3', 'cloth', 'sponge', 'soft', 'scraper']
const BARS: readonly KeeperTool[] = ['bar0', 'bar1', 'bar2', 'bar3']

/** Fila del lomo en esa columna, sin contar la vela de los que la llevan. */
function flank(m: BodyMap, col: number): number {
  const a = columnAt(m, 0.25)
  const b = columnAt(m, 0.82)
  const u = Math.max(0, Math.min(1, (col - a) / Math.max(1, b - a)))
  return Math.max(m.top[col] ?? 0, (m.top[a] ?? 0) * (1 - u) + (m.top[b] ?? 0) * u)
}

/** Polvillo que cae mientras cepillan. */
function crumbs(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, c: string, fall: number): void {
  ctx.fillStyle = c
  for (let i = 0; i < 5; i++) {
    const p = (time * 0.9 + i * 0.21) % 1
    ctx.globalAlpha = 1 - p * p
    ctx.fillRect(Math.round(x + (i - 2) * 3 + Math.sin(p * 5 + i) * 2), Math.round(y + p * fall), i % 2 === 0 ? 2 : 1, 1)
  }
  ctx.globalAlpha = 1
}

/** Destellos: las placas (a lo largo del lomo) o los cuernos, relucientes. */
function shine(ctx: CanvasRenderingContext2D, m: BodyMap, X: (c: number) => number, Y: (r: number) => number, t: number, horn: boolean): void {
  ctx.fillStyle = '#fffbe6'
  for (let i = 0; i < 3; i++) {
    const p = (t - GESTURE.hearts + 1 - i * 0.45) % 1.6
    if (p < 0 || p > 0.7) continue
    const c = horn ? m.crownX + (i - 1) * 3 : columnAt(m, 0.32 + i * 0.14)
    const x = Math.round(X(c))
    const y = Math.round(Y(horn ? m.crownY + 2 + i * 3 : (m.top[c] ?? 0) + 2))
    const r = Math.round(Math.sin((p / 0.7) * Math.PI) * 4)
    ctx.fillRect(x - r, y, r * 2 + 1, 1)
    ctx.fillRect(x, y - r, 1, r * 2 + 1)
  }
}

/** Mástil de acero con ruedas, torno y brazo. Eje del mástil en x = 12; el brazo sale a la derecha. */
function hoistArt(tall: number, arm: number): HTMLCanvasElement {
  const p = new Painter(18 + arm, tall + 4)
  const base = tall + 2
  bar(p, 3, base - 5, 22, base - 5, 1.6, PAINT)
  for (const x of [5, 20]) {
    ball(p, x, base - 2.4, 2.8, 2.8, RUBBER)
    p.put(x, base - 2, tone(STEEL, 0.8))
  }
  bar(p, 12, base - 6, 12, 5, 1.7, PAINT)
  bar(p, 12, base - 20, 20, base - 6, 1, PAINT)
  bar(p, 12, 4, 12 + arm, 4, 1.4, PAINT)
  bar(p, 12, 13, 12 + arm * 0.55, 5, 0.9, PAINT)
  ball(p, 12 + arm, 4.4, 2, 2, STEEL, { gloss: 1 })
  // Torno con su cable enrollado.
  p.begin()
  p.rect(8, base - 36, 6, 6, tone(STEEL, 0.1))
  p.rect(9, base - 35, 4, 4, tone(OAK, 0.3))
  p.end({ ink: 0.6, shadow: 0.2 })
  return p.canvas()
}

/** Haz de helechos y ramas en su red; `eaten`: bocados (0–4). */
function loadArt(eaten: number): HTMLCanvasElement {
  const p = new Painter(24, 22)
  const r = 9.6 - eaten * 1.7
  p.begin()
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4
    const d = Math.sqrt(i / 26) * r
    const x = 12 + Math.cos(a) * d
    const y = 12 + Math.sin(a) * d * 0.82
    const c = i % 5 === 0 ? HAY : i % 2 === 0 ? LEAF : LEAF_D
    p.area(Math.floor(x - 3), Math.floor(y - 3), Math.ceil(x + 3), Math.ceil(y + 3), (u, v) => (Math.hypot((u - x) / 2.8, (v - y) / 1.9) > 1 ? null : tone(c, 0.5 - (v - 8) * 0.06 - (u - x) * 0.1)))
  }
  p.end({ ink: 0.6, shadow: 0 })
  p.begin()
  p.rect(11, 0, 2, 12 - Math.round(r * 0.8), tone(STEEL, 0.4))
  p.end({ ink: 0.5, shadow: 0 })
  return p.canvas()
}

function panelArt(): HTMLCanvasElement {
  const p = new Painter(24, 48)
  p.area(4, 4, 20, 40, (x, y) => ((x + y) % 4 === 0 || (x - y + 48) % 4 === 0 ? tone(MESH, 0.4) : null))
  bar(p, 3, 4, 3, 42, 1.4, PAINT)
  bar(p, 20, 4, 20, 42, 1.4, PAINT)
  bar(p, 3, 3.5, 20, 3.5, 1.4, PAINT)
  bar(p, 3, 23, 20, 23, 1, PAINT)
  bar(p, 3, 41, 20, 41, 1.4, PAINT)
  for (const x of [4, 19]) ball(p, x, 44.4, 2.4, 2.4, RUBBER)
  return p.canvas()
}

function pailArt(): HTMLCanvasElement {
  const p = new Painter(18, 20)
  p.begin()
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI + (i / 10) * Math.PI
    p.put(8.5 + Math.cos(a) * 6.4, 8 + Math.sin(a) * 6.4, tone(STEEL, 0.4))
  }
  p.end({ ink: 0.5, shadow: 0 })
  p.begin()
  p.area(1, 8, 17, 19, (x, y) => {
    const half = 7.4 - (y - 8) * 0.18
    const u = (x + 0.5 - 9) / half
    return Math.abs(u) > 1 ? null : tone(STEEL, 0.4 - u * 0.5 - (y === 12 || y === 16 ? 0.5 : 0))
  })
  p.end({ ink: 0.62, shadow: 0.24 })
  p.begin()
  p.area(2, 6, 16, 10, (x, y) => (Math.hypot((x - 8.5) / 6.6, (y - 8) / 2) > 1 ? null : tone(MUD, 0.6 - (x - 8) * 0.06)))
  p.end({ ink: 0.5, shadow: 0 })
  return p.canvas()
}
