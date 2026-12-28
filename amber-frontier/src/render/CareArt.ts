import { CARE, GESTURE, GROUND_Y } from '../game/config'
import { CareSystem, foodOf, gestureOf, reachOf, type FoodKind, type Toy, type WishKind } from '../game/park/Care'
import type { ParkWalker } from '../game/ParkSystem'
import { FEATHERED, SPECIES, type SpeciesDef, type SpeciesId } from '../game/speciesCatalog'
import { ball, bar } from './art/build'
import { Painter, ramp, rgb, tone, type Ramp } from './art/Painter'
import { iconCanvas, type IconId } from './IconArt'
import { BONE, CORAL, CREAM, LEAF, LEAF_D, RED, TEAL, YEL } from './park/parkKit'

/**
 * (Extra·5) Vínculo: bocadillos de lo que pide cada animal y lo que se le da, a escala real (35 px = 1 m): ramas
 * con fruta, piezas de carne, peces, pelotas de lona, cometas, el chorro del baño y el regalo que trae. Todo se
 * hornea una vez; por fotograma solo hay copias.
 */
type Size = SpeciesDef['size']
const SIZES: readonly Size[] = ['small', 'medium', 'large', 'huge']
/** Largo (px) de la ración y radio de la pelota para cada talla. */
const RATION = [13, 19, 27, 34] as const
const BALL_R = [5, 7, 10, 12] as const
/** Vistas de la pelota al rodar. */
const TURNS = 6

const HIDE = ramp('#b4532a', 0.95, '#3a1026', '#ffd0a0')
const FAT = ramp('#f0cfa8', 0.8, '#7a4050', '#fff8ea')
const SCALES = ramp('#6fa9c8', 1, '#1c2f5c', '#f4ffff')
const SHELL = ramp('#d8956a', 1, '#5a2840', '#fff0d0')
const CHITIN = ramp('#6a8a3a', 1, '#1c2038', '#f0ffb0')
const LINEN = ramp('#f0a63c', 1, '#6a2a2c', '#fff2c4')
const PLUME = ramp('#4fb8a8', 1, '#16345a', '#eafff4')
const GOLD = rgb('#f5b83c')

export class CareArt {
  private readonly wishes = new Map<string, HTMLCanvasElement>()
  private readonly rations = new Map<string, HTMLCanvasElement>()
  private readonly balls: (readonly HTMLCanvasElement[] | undefined)[] = []
  private kiteImg: HTMLCanvasElement | null = null
  private heartImg: HTMLCanvasElement | null = null
  private readonly tokens = new Map<string, HTMLCanvasElement>()

  /** Bocadillo con lo que pide `id`. */
  wish(kind: WishKind, id: SpeciesId, baby: boolean): HTMLCanvasElement {
    const icon = iconOf(kind, id, baby)
    let img = this.wishes.get(icon)
    if (!img) this.wishes.set(icon, img = wishBalloon(icon))
    return img
  }

  private ration(food: FoodKind, size: number): HTMLCanvasElement {
    const key = RATION_KEY[food][size] ?? food
    let img = this.rations.get(key)
    if (!img) this.rations.set(key, img = rationArt(food, RATION[size] ?? 19))
    return img
  }

  /** Escena del cuidado de `w`: su cuerpo va de `top` a `bottom` y mide `width` de largo. */
  scene(ctx: CanvasRenderingContext2D, w: ParkWalker, top: number, bottom: number, width: number, time: number): void {
    const { diet, size } = SPECIES[w.species]
    const k = w.baby ? 0 : SIZES.indexOf(size)
    const t = w.careT
    const water = diet === 'swimmer'
    const air = diet === 'flyer'
    switch (w.care) {
      case 'food': {
        const img = this.ration(foodOf(w.species), k)
        // Se la lanzan desde el paseo: cae ante el morro y desaparece a bocados.
        const mouth = air || water ? 0.46 : 0.42
        const x1 = w.x + w.dir * Math.max(width * mouth, 14)
        const y1 = air || water ? (top + bottom) / 2 : GROUND_Y + 5
        const fly = Math.min(1, t / CARE.toss)
        if (fly < 1) {
          const x = x1 + w.dir * 34 * (1 - fly)
          const from = GROUND_Y + 14
          const y = from + (y1 - from) * fly - Math.sin(fly * Math.PI) * (air ? 34 : 46)
          ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2))
          return
        }
        const eaten = air || water ? (t - CARE.toss) / 0.5 : (t - CARE.toss - 0.3) / (CARE.seconds.food - CARE.toss - 0.9)
        const bites = Math.min(4, Math.max(0, Math.floor(eaten * 4)))
        if (bites >= 4) return
        const cut = Math.round((img.width * bites) / 4)
        const rest = img.width - cut
        // Muerde por el lado del morro.
        const x0 = Math.round(x1 - img.width / 2)
        const y0 = Math.round(y1 - (air || water ? img.height / 2 : img.height))
        if (w.dir === 1) ctx.drawImage(img, cut, 0, rest, img.height, x0 + cut, y0, rest, img.height)
        else ctx.drawImage(img, 0, 0, rest, img.height, x0, y0, rest, img.height)
        if (bites > 0 && !water) {
          ctx.fillStyle = CRUMB[foodOf(w.species)]
          for (let i = 0; i < 3; i++) {
            const p = (time * 2.2 + i / 3) % 1
            ctx.fillRect(Math.round(x1 - w.dir * (rest / 2) + (i - 1) * 4), Math.round(y1 - 8 + p * 8), 1, 1)
          }
        }
        return
      }
      case 'caress': {
        const img = this.heartImg ??= heartArt()
        for (let i = 0; i < 4; i++) {
          // (L5·33) Al final de su gesto: primero el trabajo, luego el cariño.
          const on = t - GESTURE.hearts - i * 0.35
          const p = (on * 0.55) % 1
          if (on < 0 || t > CARE.seconds.caress - 0.2) continue
          ctx.globalAlpha = Math.min(1, p * 6, (1 - p) * 2.4)
          ctx.drawImage(img, Math.round(w.x + (i - 1.5) * Math.min(22, width * 0.2) + Math.sin(p * 7 + i) * 4 - 4), Math.round(top + 10 - p * 30))
        }
        ctx.globalAlpha = 1
        return
      }
      case 'bath':
        this.bath(ctx, w, top, bottom, width, time)
        return
      case 'gift': {
        // Lo suelta ante el morro; bota una vez y se queda brillando.
        const img = this.token(w.species)
        const p = Math.min(1, t / 0.8)
        const x = w.x + w.dir * (reachOf(w) * (0.7 + 0.5 * p))
        const y0 = (top + bottom) / 2
        const y = p < 1 ? y0 + (GROUND_Y + 5 - y0) * p * p - Math.sin(p * Math.PI) * 10 : GROUND_Y + 5
        ctx.globalAlpha = Math.min(1, (CARE.seconds.gift - t) * 3)
        ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height))
        if (p >= 1) {
          const s = Math.abs(Math.sin(t * 5))
          ctx.fillStyle = '#fff7cc'
          const r = Math.round(2 + s * 3)
          ctx.fillRect(Math.round(x) - r, Math.round(y) - 8, r * 2 + 1, 1)
          ctx.fillRect(Math.round(x), Math.round(y) - 8 - r, 1, r * 2 + 1)
        }
        ctx.globalAlpha = 1
        return
      }
      default:
    }
  }

  /** Chorro que llega del paseo en arco, espuma en el lomo y gotas que caen por los lados. */
  private bath(ctx: CanvasRenderingContext2D, w: ParkWalker, top: number, bottom: number, width: number, time: number): void {
    const t = w.careT
    const end = CARE.seconds.bath
    const on = t < end - 1
    const from = w.x - w.dir * (width * 0.5 + 40)
    const back = top + (bottom - top) * 0.3
    if (on) for (let i = 0; i < 26; i++) {
      const p = (i / 26 + time * 1.7) % 1
      if (p > t * 2.2) continue
      const x = from + (w.x - from) * p
      const y = GROUND_Y + 12 + (back - GROUND_Y - 12) * p - Math.sin(p * Math.PI) * 30
      ctx.fillStyle = i % 3 === 0 ? '#f4feff' : '#8fd4f4'
      ctx.fillRect(Math.round(x), Math.round(y + Math.sin(i * 5) * 1.5), i % 2 === 0 ? 2 : 3, 2)
    }
    const foam = Math.min(1, t / 1.4) * (on ? 1 : Math.max(0, end - t))
    const half = width * 0.27
    for (let i = 0; i < 9; i++) {
      const u = (i - 4) / 4
      const r = Math.round((2 + ((i * 5) % 3)) * foam)
      if (r <= 0) continue
      const x = Math.round(w.x + u * half)
      const y = Math.round(back + u * u * 5 + ((i * 7) % 3))
      ctx.fillStyle = '#dff4fb'
      ctx.fillRect(x - r, y - r + 1, r * 2 + 1, r * 2 - 1)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x - r + 1, y - r, r * 2 - 1, r)
    }
    ctx.fillStyle = '#a8def4'
    for (let i = 0; i < 8; i++) {
      const p = (time * 1.5 + i * 0.37) % 1
      ctx.fillRect(Math.round(w.x + ((i * 0.618) % 1 - 0.5) * width * 0.6), Math.round(back + 8 + (GROUND_Y + 3 - back - 8) * p * p), 1, 2)
    }
  }

  /** Pelota o cometa del que juega. */
  toy(ctx: CanvasRenderingContext2D, t: Toy, top: number, time: number): void {
    const w = t.walker
    if (!w) return
    const { diet, size } = SPECIES[w.species]
    const fade = Math.min(1, (CARE.seconds.play - w.careT) * 2)
    ctx.globalAlpha = Math.max(0, fade)
    if (diet === 'flyer') {
      const img = this.kiteImg ??= kiteArt()
      const y = Math.round(Math.max(34, top - 2 + Math.sin(t.spin * 4.2) * 10))
      const x = Math.round(t.x)
      ctx.drawImage(img, x - 7, y - 9)
      // Cola de lazos que ondea.
      for (let i = 1; i <= 5; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#0d9488' : '#f59e0b'
        ctx.fillRect(Math.round(x - w.dir * i * 3 + Math.sin(time * 7 - i) * 1.6), y + 7 + i * 2, 2, 2)
      }
    } else {
      const k = w.baby ? 0 : SIZES.indexOf(size)
      const list = this.balls[k] ??= Array.from({ length: TURNS }, (_, i) => ballArt(BALL_R[k] ?? 7, (i / TURNS) * Math.PI))
      const n = ((Math.floor((t.spin / Math.PI) * TURNS) % TURNS) + TURNS) % TURNS
      const img = list[n]
      const floor = CareSystem.floor(w)
      if (img) {
        const wet = diet === 'swimmer'
        if (!wet) {
          const s = Math.max(2, Math.round((img.width / 2) * (1 - Math.min(0.6, t.up / 70))))
          ctx.fillStyle = 'rgba(20, 24, 40, 0.28)'
          ctx.fillRect(Math.round(t.x) - s, floor - 1, s * 2, 2)
        }
        const bob = wet && t.up < 1 ? Math.sin(time * 3) * 1.5 + img.height * 0.35 : 0
        ctx.drawImage(img, Math.round(t.x - img.width / 2), Math.round(floor - t.up - img.height + bob))
        if (wet && t.up < 1) {
          ctx.fillStyle = '#eafaff'
          ctx.fillRect(Math.round(t.x - img.width / 2) - 3, floor, img.width + 6, 1)
        }
      }
    }
    ctx.globalAlpha = 1
  }

  private token(id: SpeciesId): HTMLCanvasElement {
    const { diet } = SPECIES[id]
    const kind = diet === 'swimmer' ? 'shell' : diet === 'flyer' || FEATHERED.includes(id) ? 'feather' : diet === 'carnivore' ? 'tooth' : 'scute'
    let img = this.tokens.get(kind)
    if (!img) this.tokens.set(kind, img = tokenArt(kind))
    return img
  }
}

const CRUMB: Readonly<Record<FoodKind, string>> = { fruit: '#84cc16', meat: '#e08a5a', fish: '#bae6fd', bug: '#a3b85a', shell: '#f0c8a0' }
const RATION_KEY: Readonly<Record<FoodKind, readonly string[]>> = {
  fruit: ['fruit0', 'fruit1', 'fruit2', 'fruit3'], meat: ['meat0', 'meat1', 'meat2', 'meat3'], fish: ['fish0', 'fish1', 'fish2', 'fish3'],
  bug: ['bug0', 'bug1', 'bug2', 'bug3'], shell: ['shell0', 'shell1', 'shell2', 'shell3'],
}

/** Icono de cada petición (la comida depende de lo que come). */
export function iconOf(kind: WishKind, id: SpeciesId, baby = false): IconId {
  switch (kind) {
    case 'food': return foodOf(id)
    case 'play': return 'ball'
    case 'caress': return `care_${gestureOf(id, baby)}`
    case 'bath': return 'brush'
    case 'gift': return 'gift'
  }
}

function wishBalloon(icon: IconId): HTMLCanvasElement {
  const p = new Painter(28, 32)
  const inside = (x: number, y: number, g: number): boolean => Math.pow(Math.abs((x - 13.5) / (12.6 + g)), 3.6) + Math.pow(Math.abs((y - 12.5) / (11.6 + g)), 3.6) <= 1
  p.begin()
  p.area(0, 0, 28, 26, (x, y) => (!inside(x, y, 0) ? null : inside(x, y, -1.8) ? tone(CREAM, 0.95 - Math.max(0, y - 16) * 0.08) : tone(YEL, 0.4 - (y - 12) * 0.05)))
  for (let i = 0; i < 5; i++) p.rect(11 + (i >> 1), 24 + i, 6 - i, 1, GOLD)
  p.end({ ink: 0.7, shadow: 0 })
  p.paste(iconCanvas(icon), 6, 5)
  return p.canvas()
}

function rationArt(food: FoodKind, w: number): HTMLCanvasElement {
  const h = Math.round(w * 0.62)
  // Con aire a los lados para que el contorno no se corte.
  const p = new Painter(w + 8, h + 3)
  p.ox = 3
  const cx = (w + 1) / 2
  switch (food) {
    case 'fruit': {
      // Rama frondosa recién cortada con frutos.
      p.begin()
      p.line(1, h * 0.72, w, h * 0.55, Math.max(1, w / 14), tone(LEAF_D, -0.6))
      const n = Math.round(w / 3.4)
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1)
        const r = w * 0.13 + ((i * 7) % 3) * 0.5
        leaf(p, 2 + u * (w - 4), h * 0.55 + (i % 2 === 0 ? -1 : 1) * h * 0.2, r, i % 3 === 0 ? LEAF_D : LEAF)
      }
      p.end({ ink: 0.55, shadow: 0 })
      const m = Math.max(2, Math.round(w / 8))
      for (let i = 0; i < m; i++) ball(p, 3 + ((i + 0.5) / m) * (w - 5), h * (0.62 + (i % 2) * 0.16), Math.max(1.4, w / 15), Math.max(1.4, w / 15), CORAL, { gloss: 1 })
      break
    }
    case 'meat': {
      // Pierna con su hueso: ancha arriba, afinada hacia la caña, con veta de grasa y brillo.
      const r = Math.max(1.3, w / 13)
      bar(p, w * 0.5, h * 0.56, w - r * 1.6, h * 0.56, r * 1.5, BONE)
      ball(p, w - r * 1.2, h * 0.56 - r * 0.8, r, r, BONE)
      ball(p, w - r * 1.2, h * 0.56 + r * 0.8, r, r, BONE)
      p.begin()
      p.area(0, 0, w + 2, h + 2, (x, y) => {
        const u = (x - 1) / (w * 0.72)
        if (u < 0 || u > 1) return null
        const half = h * 0.46 * (u < 0.36 ? Math.sqrt(1 - Math.pow((0.36 - u) / 0.37, 2)) : 1 - Math.pow((u - 0.36) / 0.64, 1.6) * 0.7)
        const v = (y - h * 0.54) / half
        if (!(Math.abs(v) <= 1)) return null
        const vein = Math.abs(v + 0.25 - Math.sin(u * 5) * 0.16) < 0.12 && u > 0.12 && u < 0.7
        return tone(vein ? FAT : HIDE, (vein ? 0.3 : 0.35) - v * 0.55 - u * 0.25 + (p.noise(x * 1.3, y, 3, 5) - 0.5) * 0.35)
      })
      p.end({ ink: 0.6, shadow: 0 })
      break
    }
    case 'fish': {
      p.begin()
      const L = w * 0.72
      p.area(0, 0, w + 2, h + 2, (x, y) => {
        const u = (x - 1) / L
        const dy = (y - h * 0.52) / (h * 0.42)
        if (u <= 1 && u >= 0) {
          const half = Math.pow(Math.sin(Math.min(1, u * 0.92 + 0.1) * Math.PI), 0.7)
          if (Math.abs(dy) <= half) return tone(SCALES, dy > 0.25 ? 0.9 : 0.25 - dy * 0.7 + (((x + y) & 1) === 0 ? 0.12 : -0.12))
        }
        const v = (x - 1 - L * 0.94) / (w - L * 0.94)
        return v >= 0 && v <= 1 && Math.abs(dy) <= 0.2 + v * 0.8 && Math.abs(dy) >= v * 0.35 - 0.1 ? tone(SCALES, -0.2 - v * 0.3) : null
      })
      p.end({ ink: 0.6, shadow: 0 })
      p.put(Math.round(w * 0.14), Math.round(h * 0.42), rgb('#141a30'))
      break
    }
    case 'bug': {
      // Bandeja de corteza con escarabajos.
      p.begin()
      p.area(0, Math.round(h * 0.62), w + 1, h + 1, (x, y) => (Math.hypot((x - cx) / (w * 0.5), (y - h * 0.62) / (h * 0.42)) > 1 ? null : tone(HIDE, 0.1 - (y - h * 0.62) * 0.14)))
      p.end({ ink: 0.55, shadow: 0 })
      const m = Math.max(3, Math.round(w / 6))
      for (let i = 0; i < m; i++) ball(p, 2.5 + ((i + 0.4) / m) * (w - 3), h * (0.5 + (i % 2) * 0.14), Math.max(1.5, w / 11), Math.max(1.2, w / 15), i % 2 === 0 ? CHITIN : TEAL, { gloss: 1 })
      break
    }
    case 'shell': {
      const m = Math.max(3, Math.round(w / 7))
      for (let i = 0; i < m; i++) {
        const r = w / 8 + ((i * 5) % 3) * 0.4
        ball(p, 3 + ((i + 0.4) / m) * (w - 5), h * (0.7 - (i % 2) * 0.24), r, r, i % 2 === 0 ? SHELL : BONE, { tex: (_x, _y, dx, dy) => (Math.sin(Math.atan2(dy, dx) * 2 + Math.hypot(dx, dy) * 9) > 0.3 ? -0.5 : 0) })
      }
    }
  }
  return p.canvas()
}

function leaf(p: Painter, x: number, y: number, r: number, c: Ramp): void {
  p.area(Math.floor(x - r), Math.floor(y - r), Math.ceil(x + r) + 1, Math.ceil(y + r) + 1, (px, py) => {
    const d = Math.hypot((px - x) / r, (py - y) / (r * 0.72))
    return d > 1 ? null : tone(c, 0.35 - (py - y) * 0.16 - d * 0.2)
  })
}

/** Pelota de lona cosida a gajos, girada `a`. */
function ballArt(r: number, a: number): HTMLCanvasElement {
  const p = new Painter(r * 2 + 3, r * 2 + 3)
  ball(p, r + 1, r + 1, r, r, LINEN, {
    gloss: 1,
    color: (_x, _y, dx, dy) => {
      const u = dx * Math.cos(a) + dy * Math.sin(a)
      const v = -dx * Math.sin(a) + dy * Math.cos(a)
      const bulge = Math.sqrt(Math.max(0, 1 - v * v)) * 0.42
      return Math.abs(u) < bulge * 0.9 ? CREAM : v > 0 ? TEAL : LINEN
    },
  })
  return p.canvas()
}

function kiteArt(): HTMLCanvasElement {
  const p = new Painter(16, 20)
  p.begin()
  p.area(0, 0, 16, 18, (x, y) => {
    const dx = Math.abs(x - 7) / 6.6
    const dy = y < 7 ? (7 - y) / 6.6 : (y - 7) / 10
    if (dx + dy > 1) return null
    return tone((x < 7) === (y < 7) ? CORAL : YEL, 0.3 - (x - 7) * 0.05 - (y - 7) * 0.04)
  })
  p.end({ ink: 0.65, shadow: 0 })
  return p.canvas()
}

function heartArt(): HTMLCanvasElement {
  const p = new Painter(10, 10)
  p.begin()
  p.area(0, 0, 10, 10, (x, y) => {
    const u = (x - 4.5) / 4
    const v = (3.6 - y) / 3.8
    const f = Math.pow(u * u + v * v - 0.62, 3) - u * u * v * v * v
    return f > 0 ? null : tone(RED, 0.5 - (x + y - 7) * 0.12)
  })
  p.end({ ink: 0.6, shadow: 0 })
  return p.canvas()
}

type Token = 'tooth' | 'feather' | 'shell' | 'scute'
/** Lo que regala: un diente mudado, una pluma, una concha o una placa. */
function tokenArt(kind: Token): HTMLCanvasElement {
  const p = new Painter(14, 14)
  if (kind === 'shell') {
    ball(p, 6.5, 7, 5, 5, SHELL, { tex: (_x, _y, dx, dy) => (Math.sin(Math.atan2(dy, dx) * 2 + Math.hypot(dx, dy) * 9) > 0.3 ? -0.5 : 0.1) })
    return p.canvas()
  }
  p.begin()
  p.area(0, 0, 14, 14, (x, y) => {
    if (kind === 'tooth') {
      const v = y / 12
      const c = 5 + v * v * 3
      return v <= 1 && Math.abs(x - c) <= 3.4 * (1 - v) + 0.4 ? tone(y < 4 ? FAT : BONE, 0.6 - (x - c) * 0.22) : null
    }
    if (kind === 'feather') {
      const v = (y - 1) / 11
      const c = 9 - v * 6
      const half = v < 0.75 ? Math.sin(Math.min(1, v * 1.25 + 0.12) * Math.PI) * 3.4 : 0.4
      return v >= 0 && v <= 1 && Math.abs(x - c) <= half ? tone(Math.abs(x - c) < 0.6 ? CREAM : PLUME, 0.4 - (x - c) * 0.2) : null
    }
    const d = Math.abs(x - 6.5) / 6 + Math.max(0, 11 - y) / 11 - 0.25
    return d <= 0.76 && y <= 11 ? tone(HIDE, 0.7 - (x - 6) * 0.14 - (y % 3 === 0 ? 0.35 : 0)) : null
  })
  p.end({ ink: 0.6, shadow: 0 })
  return p.canvas()
}
