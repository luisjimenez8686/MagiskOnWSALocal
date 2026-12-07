import type { BuildingId } from '../../game/bastion/BastionSystem'
import { BUILDING_IDS, MAX_BUILDING_LEVEL } from '../../game/bastion/BastionSystem'
import { BASTION_LAYOUT } from '../../game/bastion/SceneSystem'
import { GROUND_HEIGHT } from '../../game/config'
import type { GameWorld } from '../../game/GameWorld'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { streakFlameTier } from '../../game/bastion/BastionLife'
import { BRAZIER, generateBrazierFrames, generateTrophyRack, TROPHY_RACK } from './BastionTrophies'
import { ART_POINTS, BUILDING_SIZE, drawStreakShield, generateBuilding, generateGroundTile, type Rect } from './ProceduralBastion'

/** Escala del pixel art del Bastión (1 píxel nativo = 2 px lógicos). */
const S = 2
/** Desvanecido superior de la franja (px). */
const FADE_PX = 24
/** Posición (fracción del ancho) del expositor de trofeos y del brasero de la racha. */
const RACK_AT = 0.32
const BRAZIER_AT = 0.495
const BASTION_DIR = `${import.meta.env.BASE_URL}assets/bastion/`

interface Art {
  image: CanvasImageSource
  w: number
  h: number
  windows: readonly Rect[]
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null)
    img.onerror = () => resolve(null)
    img.src = url
  })
}

/**
 * Escena del Bastión: solo la franja inferior de 140 px, sin cielo ni fondos opacos
 * (lo no dibujado deja ver el escritorio). Es decorativa: no registra hitboxes.
 * Las estructuras se pre-renderizan en una capa estática que solo se rehace al cambiar
 * un nivel, el momento del día o el tamaño; cada frame se añaden fuego, estandartes,
 * cristal, farol y escudos.
 */
export class BastionRenderer {
  private readonly external = new Map<string, HTMLImageElement>()
  private readonly arts = new Map<string, Art>()
  private readonly ground = generateGroundTile()
  private layer: HTMLCanvasElement | null = null
  private layerKey = ''
  private rack: HTMLCanvasElement | null = null
  private rackMask = -1
  private brazier: HTMLCanvasElement[][] | null = null

  /** PNG opcionales: `public/assets/bastion/<id>_lvl<0..3>.png`. Devuelve los cargados. */
  async loadExternal(): Promise<string[]> {
    const jobs: Array<Promise<string | null>> = []
    for (const id of BUILDING_IDS) {
      for (let lv = 0; lv <= MAX_BUILDING_LEVEL; lv++) {
        const name = `${id}_lvl${lv}`
        jobs.push(
          loadImage(`${BASTION_DIR}${name}.png`).then((img) => {
            if (!img) return null
            this.external.set(name, img)
            this.arts.delete(name)
            return name
          }),
        )
      }
    }
    const loaded = (await Promise.all(jobs)).filter((n): n is string => n !== null)
    if (loaded.length > 0) this.layerKey = ''
    return loaded
  }

  private art(id: BuildingId, lv: number): Art {
    const key = `${id}_lvl${lv}`
    let art = this.arts.get(key)
    if (!art) {
      const img = this.external.get(key)
      if (img) {
        art = { image: img, w: img.naturalWidth, h: img.naturalHeight, windows: [] }
      } else {
        const g = generateBuilding(id, lv)
        art = { image: g.canvas, w: BUILDING_SIZE[id].w, h: BUILDING_SIZE[id].h, windows: g.windows }
      }
      this.arts.set(key, art)
    }
    return art
  }

  /** Esquina superior izquierda (lógica) de una estructura. */
  private origin(id: BuildingId, art: Art, width: number, groundTop: number): { x: number; y: number } {
    return { x: Math.round(width * BASTION_LAYOUT[id] - (art.w * S) / 2), y: groundTop - art.h * S }
  }

  draw(ctx: CanvasRenderingContext2D, world: GameWorld, width: number, height: number, dpr: number, phase: DayPhase, alpha: number): void {
    if (alpha <= 0) return
    const levels = world.bastion.state.levels
    const groundTop = height - GROUND_HEIGHT
    const key = `${width}|${height}|${dpr}|${phase}|${BUILDING_IDS.map((id) => levels[id]).join('')}|${this.external.size}|${world.bossTrophies}`
    if (key !== this.layerKey || !this.layer) {
      this.layer = this.buildLayer(world, width, height, dpr, phase)
      this.layerKey = key
    }
    const t = world.biome.time
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.drawImage(this.layer, 0, 0, width, height)
    this.drawDynamic(ctx, world, width, groundTop, phase, t)
    ctx.restore()
  }

  /** Capa estática: suelo + estructuras teñidas por la hora, con el desvanecido superior. */
  private buildLayer(world: GameWorld, width: number, height: number, dpr: number, phase: DayPhase): HTMLCanvasElement {
    const canvas = this.layer ?? createCanvas(1, 1)
    canvas.width = Math.max(1, Math.round(width * dpr))
    canvas.height = Math.max(1, Math.round(height * dpr))
    const ctx = ctx2d(canvas)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.imageSmoothingEnabled = false
    const groundTop = height - GROUND_HEIGHT
    const tw = this.ground.width * S
    for (let x = 0; x < width; x += tw) ctx.drawImage(this.ground, x, groundTop, tw, GROUND_HEIGHT)
    const levels = world.bastion.state.levels
    for (const id of BUILDING_IDS) {
      const art = this.art(id, levels[id])
      const o = this.origin(id, art, width, groundTop)
      ctx.drawImage(art.image, o.x, o.y, art.w * S, art.h * S)
    }
    // Expositor de trofeos de los Jefes de Región.
    if (this.rackMask !== world.bossTrophies || !this.rack) {
      this.rack = generateTrophyRack(world.bossTrophies)
      this.rackMask = world.bossTrophies
    }
    ctx.drawImage(this.rack, Math.round(width * RACK_AT - TROPHY_RACK.w), groundTop - TROPHY_RACK.h * S, TROPHY_RACK.w * S, TROPHY_RACK.h * S)
    // Tinte del atardecer / noche solo sobre lo dibujado (source-atop: nunca oscurece el escritorio).
    if (phase !== 'day') {
      ctx.globalCompositeOperation = 'source-atop'
      ctx.fillStyle = phase === 'dusk' ? 'rgba(251, 146, 60, 0.2)' : 'rgba(30, 41, 99, 0.36)'
      ctx.fillRect(0, 0, width, height)
      ctx.globalCompositeOperation = 'source-over'
      // Ventanas cálidas.
      ctx.fillStyle = phase === 'night' ? '#fcd34d' : '#fde68a'
      for (const id of BUILDING_IDS) {
        const art = this.art(id, levels[id])
        const o = this.origin(id, art, width, groundTop)
        for (const w of art.windows) ctx.fillRect(o.x + w.x * S, o.y + w.y * S, w.w * S, w.h * S)
      }
    }
    // Desvanecido superior: borra gradualmente los 24 px de arriba de la franja.
    const grad = ctx.createLinearGradient(0, 0, 0, FADE_PX)
    grad.addColorStop(0, 'rgba(0,0,0,1)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, width, FADE_PX)
    ctx.globalCompositeOperation = 'source-over'
    return canvas
  }

  private drawDynamic(ctx: CanvasRenderingContext2D, world: GameWorld, width: number, groundTop: number, phase: DayPhase, t: number): void {
    const levels = world.bastion.state.levels
    const night = phase === 'night'
    const frame = Math.floor(t * 8) % 3

    // Forja encendida.
    if (levels.smithy >= 2 && !this.external.has(`smithy_lvl${levels.smithy}`)) {
      const art = this.art('smithy', levels.smithy)
      const o = this.origin('smithy', art, width, groundTop)
      const f = ART_POINTS.smithyForge
      ctx.fillStyle = frame === 0 ? '#f97316' : frame === 1 ? '#fb923c' : '#ea580c'
      ctx.fillRect(o.x + f.x * S, o.y + (f.y + 2) * S, f.w * S, (f.h - 2) * S)
      ctx.fillStyle = '#fde047'
      ctx.fillRect(o.x + (f.x + 3 + (frame - 1)) * S, o.y + (f.y + 3) * S, 4 * S, 2 * S)
    }

    // Brasero de la racha: el color de la llama sube con los días seguidos.
    this.brazier ??= generateBrazierFrames()
    const tier = streakFlameTier(world.streak.state.currentStreak)
    const bf = this.brazier[tier]?.[frame]
    if (bf) {
      const bx = Math.round(width * BRAZIER_AT - BRAZIER.w)
      if (tier > 0 && phase !== 'day') {
        ctx.fillStyle = night ? 'rgba(253, 224, 71, 0.16)' : 'rgba(253, 224, 71, 0.1)'
        ctx.beginPath()
        ctx.ellipse(bx + BRAZIER.w, groundTop - 26, 20, 16, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.drawImage(bf, bx, groundTop - BRAZIER.h * S, BRAZIER.w * S, BRAZIER.h * S)
    }

    // Plaza: fogata, estandartes y escudos de racha.
    const cArt = this.art('courtyard', levels.courtyard)
    const c = this.origin('courtyard', cArt, width, groundTop)
    this.drawFire(ctx, c.x + ART_POINTS.courtyardFire.x * S, groundTop, frame)
    if (levels.courtyard >= 2) {
      const masts = ART_POINTS.courtyardBanners.slice(0, levels.courtyard >= 3 ? 2 : 1)
      masts.forEach((mx, i) => this.drawBanner(ctx, c.x + (mx + 1) * S, c.y + 1 * S, i === 0 ? '#b91c1c' : '#1d4ed8', Math.floor(t * 3 + i) % 2))
    }
    const shields = Math.min(3, world.streak.state.shields)
    const pole = ART_POINTS.shieldPole
    for (let i = 0; i < shields; i++) {
      drawStreakShield(ctx, c.x + (pole.x - 9 + i * 7) * S, c.y + (pole.top + 1) * S, S)
    }

    // Farol de la Taberna.
    if (levels.tavern >= 3 && !this.external.has('tavern_lvl3')) {
      const art = this.art('tavern', 3)
      const o = this.origin('tavern', art, width, groundTop)
      const l = ART_POINTS.tavernLantern
      const lx = o.x + l.x * S
      const ly = o.y + l.y * S
      if (phase !== 'day') {
        ctx.fillStyle = `rgba(252, 211, 77, ${night ? 0.22 : 0.12})`
        ctx.beginPath()
        ctx.ellipse(lx + S, ly + S, 10, 9, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = frame === 1 ? '#fde68a' : '#fcd34d'
      ctx.fillRect(lx, ly, S * 2, S * 2)
    }

    // Cristal arcano levitando.
    if (levels.arcane_tower >= 3 && !this.external.has('arcane_tower_lvl3')) {
      const art = this.art('arcane_tower', 3)
      const o = this.origin('arcane_tower', art, width, groundTop)
      const p = ART_POINTS.towerCrystal
      const cx = o.x + p.x * S
      const cy = Math.round(o.y + p.y * S + Math.sin(t * 2) * 3)
      ctx.fillStyle = night ? 'rgba(167, 139, 250, 0.35)' : 'rgba(129, 140, 248, 0.18)'
      ctx.beginPath()
      ctx.ellipse(cx, cy, night ? 13 : 9, night ? 11 : 8, 0, 0, Math.PI * 2)
      ctx.fill()
      const rows = [1, 3, 5, 5, 3, 1]
      rows.forEach((w, j) => {
        ctx.fillStyle = j < 2 ? '#e0e7ff' : j < 4 ? '#818cf8' : '#6d28d9'
        ctx.fillRect(cx - (w * S) / 2, cy - 6 + j * S, w * S, S)
      })
    }
  }

  /** Fogata de la Plaza (troncos y llamas animadas). */
  private drawFire(ctx: CanvasRenderingContext2D, x: number, groundTop: number, f: number): void {
    const cx = Math.round(x)
    const by = groundTop
    ctx.fillStyle = 'rgba(251, 146, 60, 0.16)'
    ctx.beginPath()
    ctx.ellipse(cx, by - 8, 24, 15, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#78350f'
    ctx.fillRect(cx - 9, by - 3, 18, 3)
    ctx.fillStyle = '#92400e'
    ctx.fillRect(cx - 6, by - 6, 12, 3)
    ctx.fillStyle = '#f97316'
    ctx.fillRect(cx - 6, by - 12, 12, 6)
    ctx.fillRect(cx - 3 + (f - 1) * 2, by - 18, 6, 6)
    ctx.fillStyle = '#fde047'
    ctx.fillRect(cx - 3, by - 12, 6, 6)
    ctx.fillRect(cx - 1 + (f - 1), by - 15, 3, 3)
  }

  /** Estandarte del reino ondeando (2 fotogramas). */
  private drawBanner(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, f: number): void {
    for (let j = 0; j < 6; j++) {
      const wave = (j + f) % 2
      ctx.fillStyle = color
      ctx.fillRect(x, y + j * S + wave, 7 * S, S)
    }
    ctx.fillStyle = '#facc15'
    ctx.fillRect(x + 3 * S, y + 2 * S + f, S, S * 2)
  }
}
