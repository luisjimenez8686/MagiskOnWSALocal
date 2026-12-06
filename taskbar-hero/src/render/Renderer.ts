import type { ClassId } from '../game/classes/ClassRegistry'
import { ENERGY } from '../game/config'
import type { Combatant } from '../game/entities/Combatant'
import type { Enemy } from '../game/entities/Enemy'
import type { Pet, PetId } from '../game/entities/PetSystem'
import { ENCHANTS } from '../game/items/ForgeSystem'
import type { DayPhase } from '../game/world/DayNightSystem'
import type { Projectile } from '../game/entities/ProjectileSystem'
import type { FloatingTextKind } from '../game/FloatingText'
import { formatClock, formatNumber } from '../game/format'
import { frameIndex, type AnimState } from '../game/graphics/SpriteAnimator'
import type { GameWorld } from '../game/GameWorld'
import { BiomeRenderer } from './BiomeRenderer'
import { rowFor, type SpriteLibrary, type SpriteSheet } from './sprites/AssetLoader'
import type { SpriteKey } from './sprites/manifest'

const FONT = '"Consolas", "Courier New", monospace'

const TEXT_STYLE: Readonly<Record<FloatingTextKind, { color: string; size: number }>> = {
  damage: { color: '#ffffff', size: 11 },
  crit: { color: '#fde047', size: 15 },
  gold: { color: '#fbbf24', size: 11 },
  info: { color: '#e5e7eb', size: 10 },
  loot: { color: '#ffffff', size: 12 },
  heal: { color: '#86efac', size: 11 },
  levelUp: { color: '#fde047', size: 13 },
}

/** Lo mínimo para dibujar un sprite animado (héroe, enemigos, eventos, mascotas). */
interface SpriteTarget {
  readonly centerX: number
  readonly feetY: number
  readonly anim: AnimState
}

interface SpriteOptions {
  flip?: boolean
  alpha?: number
  flash?: boolean
  /** Desplazamiento horizontal visual (knockback). */
  offsetX?: number
  /** Escala vertical (p. ej. sentado junto a la fogata). */
  scaleY?: number
}

const HERO_SPRITE: Readonly<Record<ClassId, SpriteKey>> = {
  warrior: 'hero_warrior',
  archer: 'hero_archer',
  mage: 'hero_mage',
}

const PET_SPRITE: Readonly<Record<PetId, SpriteKey>> = {
  wolf: 'pet_wolf',
  fairy: 'pet_fairy',
  dragon: 'pet_dragon',
  cat: 'pet_cat',
}

/** Mezcla un color #rrggbb hacia otro (tinte del atardecer en partículas). */
function mixHex(a: string, b: string, t: number): string {
  if (a.length !== 7 || b.length !== 7) return a
  const ch = (hex: string, i: number): number => parseInt(hex.slice(i, i + 2), 16)
  const out = [1, 3, 5].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t))
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

/**
 * Dibuja el estado del juego en el Canvas. Solo lee el estado, nunca lo modifica.
 * Trabaja en píxeles lógicos (CSS) y escala por devicePixelRatio. Pixel art sin suavizado.
 */
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D
  private readonly biome = new BiomeRenderer()
  private width = 0
  private height = 0
  private dpr = 1
  private hudText = ''
  private hudWidth = 0
  private phase: DayPhase = 'day'
  private readonly duskColors = new Map<string, string>()

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private sprites: SpriteLibrary,
  ) {
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) throw new Error('Canvas 2D no disponible')
    this.ctx = ctx
  }

  setSprites(sprites: SpriteLibrary): void {
    this.sprites = sprites
  }

  resize(width: number, height: number, dpr: number): void {
    this.width = width
    this.height = height
    this.dpr = dpr
    this.canvas.width = Math.round(width * dpr)
    this.canvas.height = Math.round(height * dpr)
    this.applyBaseTransform()
  }

  private applyBaseTransform(): void {
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    // Cambiar el tamaño del canvas resetea el contexto: reaplicamos pixel-art.
    this.ctx.imageSmoothingEnabled = false
  }

  /** Dibuja un frame. Devuelve el borde derecho del mini HUD (para colocar el botón de menú). */
  render(world: GameWorld): number {
    const ctx = this.ctx
    // Limpiar a transparente total: cualquier píxel no dibujado deja ver el escritorio.
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    this.applyBaseTransform()

    // Screen shake: SOLO se desplaza el contexto del canvas. La ventana nunca se mueve
    // y las hitboxes (lógica) siguen en su posición base.
    const shake = world.fx.shake
    ctx.save()
    ctx.translate(shake.offsetX, shake.offsetY)

    this.phase = world.dayNight.phase
    this.biome.draw(ctx, world.biome, this.width, this.height, this.phase)

    if (world.camp.active) this.drawCampfire(world.camp.fireX, world.feetY, world.biome.time)
    this.drawWorldEvents(world)
    const combat = world.combat
    for (const d of combat.dying) this.drawEnemy(d)
    if (combat.enemy) this.drawEnemy(combat.enemy)
    if (world.pet) this.drawPet(world.pet)
    this.drawHero(world)
    for (const p of combat.projectiles.projectiles) this.drawProjectile(p)
    this.drawParticles(world)
    this.drawFloatingTexts(world)
    this.drawNotification(world)

    ctx.restore()
    this.drawToast(world)
    return this.drawHud(world)
  }

  // ---------------------------------------------------------------- Personajes

  private drawShadow(c: { centerX: number; feetY: number; width: number }, alpha = 1, groundY = c.feetY): void {
    const ctx = this.ctx
    ctx.globalAlpha = alpha
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
    ctx.beginPath()
    ctx.ellipse(c.centerX, groundY - 1, c.width * 0.55, 3, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }

  /** Dibuja el sprite de una entidad. Devuelve la Y aproximada de la parte superior del sprite. */
  private drawSprite(t: SpriteTarget, sheet: SpriteSheet, opts: SpriteOptions = {}): number {
    const ctx = this.ctx
    const anim = t.anim
    const frame = frameIndex(anim, sheet.frames[anim.name])
    const row = rowFor(sheet, anim.name)
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const dw = fw * sheet.scale
    const dh = Math.round(fh * sheet.scale * (opts.scaleY ?? 1))
    const x = Math.round(t.centerX - dw / 2 + (opts.offsetX ?? 0))
    const y = Math.round(t.feetY - dh)
    const alpha = opts.alpha ?? 1

    ctx.save()
    ctx.globalAlpha = alpha
    if (opts.flip) {
      // Mirando a la izquierda (enemigos de frente al héroe).
      ctx.translate(x + dw, y)
      ctx.scale(-1, 1)
    } else {
      ctx.translate(x, y)
    }
    ctx.drawImage(sheet.image, frame * fw, row * fh, fw, fh, 0, 0, dw, dh)
    if (opts.flash) {
      ctx.globalAlpha = alpha * 0.85
      ctx.drawImage(sheet.white, frame * fw, row * fh, fw, fh, 0, 0, dw, dh)
    }
    ctx.restore()
    return y + Math.round(dh * 0.06)
  }

  /** Sprite de un combatiente con knockback (héroe a la izquierda, enemigos volteados a la derecha). */
  private drawCombatant(c: Combatant, sheet: SpriteSheet, flip: boolean, alpha: number, scaleY = 1): number {
    return this.drawSprite(c, sheet, {
      flip,
      alpha,
      flash: c.hitTimer > 0,
      offsetX: c.knockbackAmount * (flip ? 1 : -1),
      scaleY,
    })
  }

  private drawHero(world: GameWorld): void {
    const hero = world.hero
    const ctx = this.ctx
    const sheet = this.sprites[HERO_SPRITE[world.progress.classId]]
    this.drawShadow(hero, hero.dead ? 0.5 : 1)

    // Auras sutiles: Frenesí (rosa) e impulso manual (azul).
    if (hero.inFrenzy || hero.boosted) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 120)
      ctx.fillStyle = hero.inFrenzy
        ? `rgba(244, 114, 182, ${0.12 + pulse * 0.12})`
        : `rgba(56, 189, 248, ${0.1 + pulse * 0.1})`
      ctx.beginPath()
      ctx.ellipse(hero.centerX, hero.centerY, hero.width * 0.9, hero.height * 0.65, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    // Junto a la fogata el héroe se sienta (sprite achatado).
    const top = this.drawCombatant(hero, sheet, false, 1, world.camp.active ? 0.82 : 1)
    if (hero.dead) return
    const enchant = world.progress.inventory.equipped?.enchant
    if (enchant) {
      // Chispa del encantamiento junto al arma.
      const t = Math.floor(world.biome.time * 8)
      const colors = ENCHANTS[enchant].particles
      ctx.fillStyle = colors[t % colors.length] ?? '#ffffff'
      ctx.fillRect(Math.round(hero.right + 2 + (t % 3)), Math.round(hero.centerY - 8 - ((t * 5) % 9)), 2, 2)
    }
    const barY = Math.min(top, hero.feetY - hero.height) - 9
    this.drawBar(hero.centerX, barY, Math.max(30, hero.width), 4, hero.hp / hero.maxHp, hpColor(hero.hp / hero.maxHp))
    // Energía / Ultimate (o tiempo restante de Frenesí).
    const energy = hero.inFrenzy ? hero.frenzyTime / ENERGY.frenzyDuration : hero.energy / ENERGY.max
    this.drawBar(hero.centerX, barY + 5, Math.max(30, hero.width), 2, energy, hero.inFrenzy ? '#f472b6' : '#22d3ee')
  }

  private drawEnemy(enemy: Enemy): void {
    const sheet = this.sprites[enemy.def.id]
    const fade = enemy.dead ? Math.max(0, 1 - enemy.deathTime / 0.45) : 1
    const base = enemy.def.id === 'ghost' ? 0.72 : 1
    this.drawShadow(enemy, fade * base)
    const top = this.drawCombatant(enemy, sheet, true, (enemy.dead ? 0.4 + 0.6 * fade : 1) * base)
    if (enemy.dead) return
    const barY = Math.min(top, enemy.feetY - enemy.height) - 7
    const barW = Math.max(26, enemy.width)
    this.drawBar(enemy.centerX, barY, barW, 4, enemy.hp / enemy.maxHp, '#ef4444')
    const ctx = this.ctx
    let ix = Math.round(enemy.centerX + barW / 2 + 2)
    if (enemy.burn) {
      ctx.fillStyle = '#fb923c'
      ctx.fillRect(ix, barY, 3, 4)
      ix += 4
    }
    if (enemy.chillTime > 0) {
      ctx.fillStyle = '#7dd3fc'
      ctx.fillRect(ix, barY, 3, 4)
    }
    if (enemy.def.id === 'chat_boss') {
      ctx.font = `bold 10px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      ctx.lineWidth = 3
      ctx.strokeStyle = 'rgba(20, 12, 4, 0.9)'
      ctx.strokeText(enemy.displayName, Math.round(enemy.centerX), barY - 2)
      ctx.fillStyle = '#c4b5fd'
      ctx.fillText(enemy.displayName, Math.round(enemy.centerX), barY - 2)
    }
  }

  private drawPet(pet: Pet): void {
    const sheet = this.sprites[PET_SPRITE[pet.def.id]]
    this.drawShadow({ centerX: pet.centerX, feetY: pet.feetY, width: pet.width * 0.8 }, pet.def.flying ? 0.5 : 1)
    const target = { centerX: pet.centerX, feetY: pet.drawFeetY, anim: pet.anim }
    const top = this.drawSprite(target, sheet, { offsetX: pet.actionTime > 0 ? 3 : 0 })
    if (pet.loveTime > 0) {
      // Corazón pixel art al acariciarla.
      const ctx = this.ctx
      const x = Math.round(pet.centerX - 3)
      const y = Math.round(top - 10 - (1.2 - pet.loveTime) * 8)
      ctx.globalAlpha = Math.min(1, pet.loveTime * 2)
      ctx.fillStyle = '#f472b6'
      ctx.fillRect(x, y, 2, 2)
      ctx.fillRect(x + 4, y, 2, 2)
      ctx.fillRect(x - 1, y + 1, 8, 2)
      ctx.fillRect(x, y + 3, 6, 1)
      ctx.fillRect(x + 1, y + 4, 4, 1)
      ctx.fillRect(x + 2, y + 5, 2, 1)
      ctx.globalAlpha = 1
    }
  }

  // ---------------------------------------------------------------- Eventos y campamento

  private drawWorldEvents(world: GameWorld): void {
    const ev = world.worldEvents
    const m = ev.merchant
    if (m) {
      const alpha = m.sold ? Math.max(0, m.timeLeft / 1.5) : Math.min(1, (60 - m.timeLeft) / 0.5)
      this.drawShadow(m, alpha)
      const top = this.drawSprite(m, this.sprites.merchant, { flip: true, alpha })
      if (!m.sold) {
        // "!" flotante.
        const bob = Math.round(Math.sin(world.biome.time * 4) * 2)
        const x = Math.round(m.centerX - 4)
        const y = top - 16 + bob
        const ctx = this.ctx
        ctx.fillStyle = '#1a1c2c'
        ctx.fillRect(x - 1, y - 1, 10, 14)
        ctx.fillStyle = '#facc15'
        ctx.fillRect(x, y, 8, 12)
        ctx.fillStyle = '#1a1c2c'
        ctx.fillRect(x + 3, y + 2, 2, 5)
        ctx.fillRect(x + 3, y + 8, 2, 2)
      }
    }
    const g = ev.goblin
    if (g && !g.caught) {
      this.drawShadow(g)
      this.drawSprite(g, this.sprites.treasure_goblin)
      // Destellos de la bolsa de oro.
      if (Math.floor(world.biome.time * 6) % 2 === 0) {
        this.ctx.fillStyle = '#fff7ae'
        this.ctx.fillRect(Math.round(g.x + 2), Math.round(g.feetY - 30), 2, 2)
      }
    }
  }

  /** Fogata pixel art: troncos, llama parpadeante y un halo cálido muy suave (sin tapar el escritorio). */
  private drawCampfire(x: number, feetY: number, t: number): void {
    const ctx = this.ctx
    const cx = Math.round(x)
    const by = Math.round(feetY)
    const f = Math.floor(t * 8) % 3
    ctx.fillStyle = 'rgba(251, 146, 60, 0.16)'
    ctx.beginPath()
    ctx.ellipse(cx, by - 8, 22, 14, 0, 0, Math.PI * 2)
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

  private drawBar(cx: number, y: number, width: number, height: number, ratio: number, color: string): void {
    const ctx = this.ctx
    const x = Math.round(cx - width / 2)
    const yy = Math.round(y)
    ctx.fillStyle = 'rgba(15, 17, 26, 0.8)'
    ctx.fillRect(x - 1, yy - 1, width + 2, height + 2)
    ctx.fillStyle = color
    ctx.fillRect(x, yy, Math.round(width * Math.max(0, Math.min(1, ratio))), height)
  }

  // ---------------------------------------------------------------- Proyectiles y FX

  private drawProjectile(p: Projectile): void {
    const ctx = this.ctx
    const x = Math.round(p.x)
    const y = Math.round(p.y)
    if (p.kind === 'arrow') {
      ctx.fillStyle = '#a16207'
      ctx.fillRect(x - 12, y, 12, 2)
      ctx.fillStyle = '#e5e7eb'
      ctx.fillRect(x, y - 1, 3, 4)
      ctx.fillStyle = p.crit ? '#fde047' : '#f5f5f4'
      ctx.fillRect(x - 15, y - 2, 3, 2)
      ctx.fillRect(x - 15, y + 2, 3, 2)
      return
    }
    // Bola de fuego brillante (violeta si es apoyo del chat).
    if (p.owner === 'support') {
      ctx.fillStyle = 'rgba(145, 70, 255, 0.3)'
      ctx.fillRect(x - 7, y - 7, 14, 14)
      ctx.fillStyle = '#9146ff'
      ctx.fillRect(x - 5, y - 3, 10, 6)
      ctx.fillRect(x - 3, y - 5, 6, 10)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x - 2, y - 2, 4, 4)
      return
    }
    ctx.fillStyle = 'rgba(251, 146, 60, 0.25)'
    ctx.fillRect(x - 7, y - 7, 14, 14)
    ctx.fillStyle = '#f97316'
    ctx.fillRect(x - 5, y - 3, 10, 6)
    ctx.fillRect(x - 3, y - 5, 6, 10)
    ctx.fillStyle = '#fde047'
    ctx.fillRect(x - 2, y - 2, 4, 4)
  }

  private drawParticles(world: GameWorld): void {
    const ctx = this.ctx
    const ps = world.fx.particles
    for (const p of ps.particles) {
      const t = p.age / p.life
      ctx.globalAlpha = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4)
      ctx.fillStyle = this.phase === 'dusk' ? this.duskColor(p.color) : p.color
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size)
    }
    // Arco de corte (slash) de los críticos.
    ctx.lineWidth = 2
    for (const s of ps.slashes) {
      const t = s.age / s.life
      ctx.globalAlpha = 1 - t
      ctx.strokeStyle = '#fef9c3'
      ctx.beginPath()
      ctx.arc(s.x + 6, s.y, 10 + t * 8, -1.4 + t * 0.6, 0.9 + t * 0.6)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  private duskColor(color: string): string {
    let c = this.duskColors.get(color)
    if (!c) {
      c = mixHex(color, '#fb923c', 0.22)
      this.duskColors.set(color, c)
    }
    return c
  }

  private drawFloatingTexts(world: GameWorld): void {
    const texts = world.fx.texts
    if (texts.length === 0) return
    const ctx = this.ctx
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(20, 12, 4, 0.9)'
    for (const text of texts) {
      const style = TEXT_STYLE[text.kind]
      ctx.font = `bold ${style.size}px ${FONT}`
      const x = Math.round(Math.max(30, Math.min(this.width - 30, text.x)))
      const y = Math.round(Math.max(style.size + 2, text.y))
      ctx.globalAlpha = text.opacity
      ctx.strokeText(text.text, x, y)
      ctx.fillStyle = text.color ?? style.color
      ctx.fillText(text.text, x, y)
    }
    ctx.globalAlpha = 1
  }

  private drawNotification(world: GameWorld): void {
    const n = world.fx.notification
    if (!n) return
    const ctx = this.ctx
    const fadeIn = Math.min(1, n.time / 0.25)
    const fadeOut = Math.min(1, (n.duration - n.time) / 0.4)
    ctx.globalAlpha = Math.max(0, Math.min(fadeIn, fadeOut))
    ctx.font = `bold 12px ${FONT}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const w = Math.ceil(ctx.measureText(n.text).width) + 16
    const cx = Math.round(this.width / 2)
    const y = 16
    ctx.fillStyle = 'rgba(15, 17, 26, 0.78)'
    ctx.fillRect(cx - w / 2, y - 9, w, 18)
    ctx.fillStyle = '#facc15'
    ctx.fillRect(cx - w / 2, y + 8, w, 1)
    ctx.fillText(n.text, cx, y + 1)
    ctx.globalAlpha = 1
  }

  /** Aviso discreto de logro abajo a la derecha (sin interacción: no afecta al click-through). */
  private drawToast(world: GameWorld): void {
    const t = world.toasts.current
    if (!t) return
    const ctx = this.ctx
    const slide = Math.min(1, t.time / 0.25, (t.duration - t.time) / 0.35)
    ctx.globalAlpha = Math.max(0, slide)
    ctx.font = `bold 10px ${FONT}`
    const w = Math.max(ctx.measureText(t.title).width, ctx.measureText(t.text).width) + 16
    const hgt = 30
    const x = Math.round(this.width - w - 6 + (1 - slide) * 20)
    const y = this.height - hgt - 20
    ctx.fillStyle = 'rgba(12, 14, 24, 0.85)'
    ctx.fillRect(x, y, w, hgt)
    ctx.fillStyle = '#facc15'
    ctx.fillRect(x, y, 2, hgt)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillStyle = '#fde68a'
    ctx.fillText(t.title, x + 8, y + 4)
    ctx.font = `10px ${FONT}`
    ctx.fillStyle = '#e5e7eb'
    ctx.fillText(t.text, x + 8, y + 16)
    ctx.globalAlpha = 1
  }

  // ---------------------------------------------------------------- HUD

  private drawHud(world: GameWorld): number {
    const ctx = this.ctx
    const p = world.progress
    const phaseIcon = this.phase === 'night' ? ' ☾' : this.phase === 'dusk' ? ' ◐' : ''
    let text = `Nv. ${p.level} | Oleada ${p.wave} | Oro: ${formatNumber(p.gold)} | ${world.biome.current.name}${phaseIcon}`
    const pomo = world.pomodoro
    let timer = ''
    if (pomo.state === 'focus') timer = ` Foco ${formatClock(world.pomodoroRemaining())}`
    else if (pomo.state === 'boss_fight') timer = ' ¡Jefe Pomodoro!'
    ctx.font = `bold 11px ${FONT}`
    if (text !== this.hudText) {
      this.hudText = text
      this.hudWidth = Math.ceil(ctx.measureText(text).width)
    }
    const timerWidth = timer ? Math.ceil(ctx.measureText(timer).width) : 0
    const h = 16
    const x = 4
    const y = this.height - h - 2
    const w = this.hudWidth + timerWidth + 10
    ctx.fillStyle = 'rgba(10, 12, 20, 0.72)'
    ctx.fillRect(x, y, w, h)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#e5e7eb'
    ctx.fillText(text, x + 5, y + h / 2 + 1)
    if (timer) {
      ctx.fillStyle = pomo.state === 'focus' ? '#fca5a5' : '#facc15'
      ctx.fillText(timer, x + 5 + this.hudWidth, y + h / 2 + 1)
    }
    text = ''
    return x + w
  }
}

function hpColor(ratio: number): string {
  if (ratio > 0.5) return '#4ade80'
  if (ratio > 0.25) return '#facc15'
  return '#f87171'
}

