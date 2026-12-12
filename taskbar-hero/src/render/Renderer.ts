import { VOWS } from '../game/VowSystem'
import { petStageSheet, type PetSpriteKey } from './sprites/HdCreatures'
import { generateBlessingOrbs, generateRoadArt, ORB_ART, ROAD_ART } from './RoadEncounterArt'
import { ALTAR_ORB } from '../game/world/WorldEventSystem'
import { LOOT_BEAM_DURATION } from '../game/Fx'
import type { ClassId } from '../game/classes/ClassRegistry'
import { EXPEDITION } from '../game/config'
import type { Combatant } from '../game/entities/Combatant'
import type { Enemy } from '../game/entities/Enemy'
import { PET_DEFS, petStage, type Pet, type PetEvolutionStage, type PetId } from '../game/entities/PetSystem'
import { BASTION_LIFE, petWalk } from '../game/bastion/BastionLife'
import { ENCHANTS } from '../game/items/ForgeSystem'
import type { DayPhase } from '../game/world/DayNightSystem'
import type { Projectile } from '../game/entities/ProjectileSystem'
import type { FloatingTextKind } from '../game/FloatingText'
import { formatClock, formatNumber } from '../game/format'
import { AnimState, frameIndex } from '../game/graphics/SpriteAnimator'
import type { GameWorld } from '../game/GameWorld'
import { BiomeRenderer } from './BiomeRenderer'
import { REGION_OF_BIOME } from '../game/world/RegionRegistry'
import { BackgroundRenderer } from './backgrounds/BackgroundRenderer'
import { WeatherRenderer } from './WeatherRenderer'
import { BackgroundSystem } from '../game/world/BackgroundSystem'
import { BastionRenderer } from './bastion/BastionRenderer'
import { BASTION_LAYOUT } from '../game/bastion/SceneSystem'
import { GAME_HEIGHT, GROUND_HEIGHT } from '../game/config'
import { armySize, UNITS, type UnitId } from '../game/kingdom/ArmySystem'
import { PARTY } from '../game/entities/Companion'
import { MASTERY_MAX } from '../game/classes/ClassMastery'
import { rowFor, sheetFromGenerated, type SpriteLibrary, type SpriteSheet } from './sprites/AssetLoader'
import { HeroPaperDollCache } from './sprites/HeroPaperDollCache'
import { ENCHANT_OVERLAY, isCrossbow } from './equipmentVisuals'
import { t } from '../i18n'
import { drawSlashes } from './SlashPool'
import { drawLootDrops } from './LootDropPool'
import { GAME_FEEL } from '../game/config'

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
  /** true = la entidad mira a la izquierda (enemigos frente al héroe). */
  flip?: boolean
  /** Altura de vuelo (px) sobre la línea de suelo. */
  hover?: number
  alpha?: number
  flash?: boolean
  /** Desplazamiento horizontal visual (knockback). */
  offsetX?: number
  /** Escala vertical (p. ej. sentado junto a la fogata). */
  scaleY?: number
}

const PET_SPRITE: Readonly<Record<PetId, PetSpriteKey>> = {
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
/** Soldados del ejército dibujados detrás del héroe como máximo. */
const ARMY_SLOTS = 6
/** Etiquetas de Maestría precalculadas (sin crear strings por frame). */
const MASTERY_LABELS: readonly string[] = Array.from({ length: MASTERY_MAX + 1 }, (_, i) => `★${i}`)
const ARMY_ORDER: readonly UnitId[] = ['knights', 'militia', 'clerics', 'crossbowmen', 'archers']
/** Soldados de cada tipo a dibujar (reutilizado cada frame, sin asignaciones). */
const ARMY_SHOWN: number[] = [0, 0, 0, 0, 0]

/** Color del aro de la Inspiración del Escriba. */
const INSPIRE_COLOR = '#fde68a'

export class Renderer {
  private banterKey = ''
  private banterText = ''
  private banterWidth = 0
  /** Contexto de destino actual (se cambia al buffer durante el fundido de escena). */
  private ctx: CanvasRenderingContext2D
  private readonly mainCtx: CanvasRenderingContext2D
  private readonly biome = new BiomeRenderer()
  /** Escenario con parallax (cielo, horizonte y plano medio) detrás del suelo. */
  readonly background = new BackgroundRenderer()
  /** Estado reutilizado del paseo de mascotas en el Bastión (sin asignaciones por frame). */
  private readonly walkAnims = [new AnimState(), new AnimState(), new AnimState(), new AnimState()]
  private readonly walkPos = { x: 0, walking: false, left: false }
  private readonly walkTarget: { centerX: number; feetY: number; anim: AnimState } = { centerX: 0, feetY: 0, anim: new AnimState() }
  readonly bastion = new BastionRenderer()
  /** Buffer de la expedición solo durante el fundido de 400 ms. */
  private fadeCanvas: HTMLCanvasElement | null = null
  private width = 0
  private height = 0
  private dpr = 1
  private hudText = ''
  private hudWidth = 0
  private phase: DayPhase = 'day'
  private readonly weather = new WeatherRenderer()
  private blizzard = false
  private readonly duskColors = new Map<string, string>()
  private readonly paperDoll: HeroPaperDollCache
  /** Encuentros de Camino horneados una vez (2 fotogramas, se dibujan a x2). */
  private readonly roadArt = generateRoadArt()
  /** Hojas de mascotas evolucionadas [etapa 1, etapa 2] por mascota (se hornean al verse). */
  private readonly petStageSheets: Record<PetId, (SpriteSheet | null)[]> = { wolf: [null, null], fairy: [null, null], cat: [null, null], dragon: [null, null] }
  private readonly orbs = generateBlessingOrbs()

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private sprites: SpriteLibrary,
  ) {
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) throw new Error('Canvas 2D no disponible')
    this.ctx = ctx
    this.mainCtx = ctx
    this.paperDoll = new HeroPaperDollCache(sprites)
  }

  setSprites(sprites: SpriteLibrary): void {
    this.sprites = sprites
    this.paperDoll.setLibrary(sprites)
  }

  /** Vista previa de la pestaña Equipo: la misma hoja que se ve en combate. */
  heroPreviewSheet(world: GameWorld, classId: ClassId): SpriteSheet {
    return this.heroSheet(world, classId)
  }

  /** Hoja del héroe con su equipo visible (Paper-Doll en caché; PNG propio si existe). */
  private heroSheet(world: GameWorld, classId: ClassId): SpriteSheet {
    const l = world.progress.inventory.equippedByClass[classId]
    return this.paperDoll.sheetFor(classId, l.weapon, l.armor, world.progress.wardrobe.loadoutByClass[classId])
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

    // Fase visual: la real o la forzada en Ajustes (no cambia la jugabilidad nocturna).
    this.blizzard = world.weather.enabled && world.weather.kind === 'blizzard'
    this.phase = BackgroundSystem.visualPhase(world.dayNight.phase, world.settings.sceneTime)
    // Screen shake: SOLO se desplaza el contexto del canvas. La ventana nunca se mueve
    // y las hitboxes (lógica) siguen en su posición base.
    const shake = world.fx.shake

    // Escena: expedición ↔ Bastión con fundido cruzado.
    const blend = world.scene.blend
    if (blend < 1) {
      if (blend <= 0) this.drawExpedition(world)
      else this.drawExpeditionFaded(world, 1 - blend)
    }
    if (blend > 0) this.drawBastion(world, blend)

    ctx.save()
    ctx.translate(shake.offsetX, shake.offsetY)
    this.drawParticles(world)
    if (world.settings.debugHitboxes) this.drawDebug(world)
    this.drawFloatingTexts(world)
    this.drawNotification(world)
    this.drawBanner(world)

    ctx.restore()
    this.drawToast(world)
    return this.drawHud(world)
  }

  /** Capa de la expedición (suelo del bioma, eventos, enemigos, mascota, héroe, proyectiles). */
  private drawExpedition(world: GameWorld): void {
    const ctx = this.ctx
    const shake = world.fx.shake
    ctx.save()
    ctx.translate(shake.offsetX, shake.offsetY)
    const biomeId = world.biome.current.id
    this.biome.draw(ctx, world.biome, this.width, this.height, this.phase, this.background.groundOverride(biomeId, this.phase))
    const set = world.settings
    if (set.backgroundMode === 'full') {
      this.background.draw(
        ctx,
        world.background,
        biomeId,
        this.phase,
        this.width,
        this.height - GROUND_HEIGHT,
        set.backgroundOpacity,
        this.dpr,
        world.progress.kingdom.cities[REGION_OF_BIOME[biomeId]],
      )
    }
    this.drawWorldEvents(world)
    this.drawLootBeams(world)
    const combat = world.combat
    for (const d of combat.dying) this.drawEnemy(d)
    // La fila de la oleada, de atrás hacia delante.
    for (let i = combat.queue.length - 1; i >= 0; i--) {
      const q = combat.queue[i]
      if (q) this.drawEnemy(q)
    }
    if (combat.enemy) this.drawEnemy(combat.enemy)
    this.drawArmy(world)
    if (world.pet) this.drawPet(world.pet)
    this.drawParty(world)
    this.drawHero(world)
    for (const p of combat.projectiles.projectiles) this.drawProjectile(world, p)
    drawLootDrops(ctx, world.fx.drops, performance.now() / 1000)
    drawSlashes(ctx, world.fx.slashes)
    this.weather.draw(ctx, world, this.width, this.height - GROUND_HEIGHT)
    this.drawBanter(world)
    ctx.restore()
  }

  /**
   * Charla del trío: burbuja de una línea durante 4 s sobre el héroe que habla. Solo dibujo (nunca
   * entra en el hit-testing). El texto traducido y su ancho se cachean al cambiar la frase.
   */
  private drawBanter(world: GameWorld): void {
    const b = world.banter
    if (!b) return
    const speaker = b.speaker === 0 ? world.hero : (world.companions[b.speaker - 1] ?? world.hero)
    const ctx = this.ctx
    ctx.font = `bold 10px ${FONT}`
    if (b.key !== this.banterKey) {
      this.banterKey = b.key
      this.banterText = t(b.key)
      this.banterWidth = Math.ceil(ctx.measureText(this.banterText).width) + 12
    }
    const w = this.banterWidth
    const fade = Math.min(1, b.left / 0.4, (4 - b.left) / 0.25 + 0.01)
    const cx = Math.round(Math.min(this.width - w / 2 - 4, Math.max(w / 2 + 4, speaker.centerX)))
    const y = Math.round(speaker.feetY - world.hero.height - 26)
    ctx.globalAlpha = Math.max(0, Math.min(1, fade))
    ctx.fillStyle = '#1a1206'
    ctx.fillRect(cx - w / 2 - 1, y - 1, w + 2, 17)
    ctx.fillStyle = '#f3e3bf'
    ctx.fillRect(cx - w / 2, y, w, 15)
    // Rabito hacia el héroe.
    const tx = Math.round(speaker.centerX)
    ctx.fillStyle = '#1a1206'
    ctx.fillRect(tx - 3, y + 15, 7, 2)
    ctx.fillRect(tx - 2, y + 17, 5, 2)
    ctx.fillStyle = '#f3e3bf'
    ctx.fillRect(tx - 2, y + 15, 5, 1)
    ctx.fillRect(tx - 1, y + 16, 3, 2)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#3b1d0a'
    ctx.fillText(this.banterText, cx, y + 8)
    ctx.globalAlpha = 1
  }

  /**
   * Haz de luz de botín (Épico+): columna pixel art del color de la rareza que sube desde el suelo
   * durante 2.2 s. Solo dibujo: no es interactivo (click-through intacto).
   */
  private drawLootBeams(world: GameWorld): void {
    const beams = world.fx.beams
    if (beams.length === 0) return
    const ctx = this.ctx
    const ground = world.groundTop
    for (const b of beams) {
      const k = b.time / LOOT_BEAM_DURATION
      const alpha = Math.min(1, b.time / 0.2) * Math.min(1, (1 - k) / 0.35)
      const height = Math.round(Math.min(1, b.time / 0.3) * 96)
      const x = Math.round(b.x)
      const flicker = Math.floor(b.time * 12) % 2
      ctx.globalAlpha = alpha * 0.35
      ctx.fillStyle = b.color
      ctx.fillRect(x - 5, ground - height, 10, height)
      ctx.globalAlpha = alpha * 0.8
      ctx.fillRect(x - 2, ground - height, 4, height)
      ctx.globalAlpha = alpha
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x - flicker, ground - height, 1 + flicker, height)
      // Chispas que suben por el haz.
      for (let i = 0; i < 3; i++) {
        const sy = ground - ((b.time * 60 + i * 32) % Math.max(1, height))
        ctx.fillRect(x + (i % 2 === 0 ? -4 : 3), Math.round(sy), 1, 1)
      }
    }
    ctx.globalAlpha = 1
  }

  /** Durante el fundido la expedición se dibuja en un buffer y se compone con transparencia. */
  private drawExpeditionFaded(world: GameWorld, alpha: number): void {
    const main = this.mainCtx
    let buf = this.fadeCanvas
    if (!buf) {
      buf = document.createElement('canvas')
      this.fadeCanvas = buf
    }
    if (buf.width !== this.canvas.width || buf.height !== this.canvas.height) {
      buf.width = this.canvas.width
      buf.height = this.canvas.height
    }
    const bctx = buf.getContext('2d')
    if (!bctx) return
    bctx.setTransform(1, 0, 0, 1, 0, 0)
    bctx.clearRect(0, 0, buf.width, buf.height)
    bctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    bctx.imageSmoothingEnabled = false
    this.ctx = bctx
    try {
      this.drawExpedition(world)
    } finally {
      this.ctx = main
    }
    main.save()
    main.setTransform(1, 0, 0, 1, 0, 0)
    main.globalAlpha = alpha
    main.drawImage(buf, 0, 0)
    main.restore()
  }

  /** Bastión: estructuras + héroe sentado junto a la fogata con su mascota. Decorativo. */
  private drawBastion(world: GameWorld, alpha: number): void {
    this.bastion.draw(this.ctx, world, this.width, this.height, this.dpr, this.phase, alpha)
    const fireX = this.width * BASTION_LAYOUT.courtyard
    const feetY = world.feetY
    const hero = world.hero
    const heroAt = { centerX: Math.round(fireX - 30), feetY, anim: hero.anim }
    this.drawShadow({ centerX: heroAt.centerX, feetY, width: hero.width }, alpha)
    this.drawSprite(heroAt, this.heroSheet(world, world.progress.classId), { alpha, scaleY: 0.82 })
    const pet = world.pet
    if (pet) {
      const petAt = { centerX: Math.round(fireX + 26), feetY: this.height - GROUND_HEIGHT + 2, anim: pet.anim }
      this.drawSprite(petAt, this.petSheet(pet.def.id, pet.stage), { alpha, flip: true })
    }
    this.drawBastionWalkers(world, alpha)
  }

  /** Las demás mascotas desbloqueadas pasean por el Bastión (hasta 4 huecos, sin asignaciones). */
  private drawBastionWalkers(world: GameWorld, alpha: number): void {
    const active = world.pet?.def.id ?? null
    const t = world.biome.time
    const feetY = this.height - GROUND_HEIGHT + 2
    let slot = 0
    for (const id of world.progress.pets.unlocked) {
      if (id === active || slot >= BASTION_LIFE.maxWalkers) continue
      const walk = this.walkPos
      petWalk(slot, t, this.width, walk)
      const anim = this.walkAnims[slot]
      if (!anim) break
      anim.loop(walk.walking ? 'walk' : 'idle')
      anim.time = t + slot * 0.37
      const flying = PET_DEFS[id].flying
      const at = this.walkTarget
      at.centerX = Math.round(walk.x)
      at.feetY = feetY
      at.anim = anim
      this.drawShadow({ centerX: at.centerX, feetY, width: 18 }, alpha * (flying ? 0.5 : 1))
      this.drawSprite(at, this.petSheet(id, petStage(world.progress.pets, id)), { alpha, flip: walk.left, hover: flying ? 10 + Math.round(Math.sin(t * 3 + slot) * 2) : 0 })
      slot++
    }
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
    const scale = sheet.scale
    const dw = fw * scale
    const sy = opts.scaleY ?? 1
    const dh = Math.round(fh * scale * sy)
    // Anclaje centro-inferior: los pies (bajo footOffsetY px vacíos del arte) tocan la línea de suelo.
    const foot = Math.round(sheet.footOffsetY * scale * sy)
    const x = Math.round(t.centerX - dw / 2 + (opts.offsetX ?? 0))
    const y = Math.round(t.feetY - (opts.hover ?? 0) - dh + foot)
    const alpha = opts.alpha ?? 1
    // Se voltea solo si la dirección deseada no coincide con la del arte original.
    const flip = (opts.flip ? 'left' : 'right') !== sheet.defaultFacing

    ctx.save()
    ctx.globalAlpha = alpha
    if (flip) {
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
    return y + foot + Math.round((dh - foot) * 0.06)
  }

  /** Sprite de un combatiente con knockback (héroe a la izquierda, enemigos volteados a la derecha). */
  private drawCombatant(c: Combatant, sheet: SpriteSheet, flip: boolean, alpha: number, scaleY = 1, hover = 0): number {
    return this.drawSprite(c, sheet, {
      flip,
      hover,
      alpha,
      flash: c.hitTimer > 0,
      offsetX: c.knockbackAmount * (flip ? 1 : -1),
      scaleY,
    })
  }

  private drawHero(world: GameWorld): void {
    const hero = world.hero
    const ctx = this.ctx
    const sheet = this.heroSheet(world, world.progress.classId)
    this.drawShadow(hero, hero.dead ? 0.5 : 1)

    // Auras sutiles: Celeridad del Golpe Sagrado (dorada) e impulso manual (azul).
    if (hero.hasted || hero.boosted) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 120)
      ctx.fillStyle = hero.hasted
        ? `rgba(250, 204, 21, ${0.1 + pulse * 0.1})`
        : `rgba(56, 189, 248, ${0.1 + pulse * 0.1})`
      ctx.beginPath()
      ctx.ellipse(hero.centerX, hero.centerY, hero.width * 0.9, hero.height * 0.65, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    // Inspiración del Escriba: aro dorado de 1–2 px que respira (sin asignaciones por frame).
    if (world.inspiration.active && !hero.dead) {
      ctx.save()
      ctx.globalAlpha = 0.35 + 0.25 * Math.sin(performance.now() / 400)
      ctx.strokeStyle = INSPIRE_COLOR
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.ellipse(hero.centerX, hero.centerY, hero.width * 0.75, hero.height * 0.6, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    const top = this.drawCombatant(hero, sheet, false, 1)
    if (hero.dead) return
    const enchant = world.progress.inventory.equippedByClass[world.progress.classId].weapon?.enchant
    if (enchant) {
      // Chispa del encantamiento junto al arma.
      const t = Math.floor(world.biome.time * 8)
      const colors = ENCHANTS[enchant].particles
      ctx.fillStyle = colors[t % colors.length] ?? '#ffffff'
      ctx.fillRect(Math.round(hero.right + 2 + (t % 3)), Math.round(hero.centerY - 8 - ((t * 5) % 9)), 2, 2)
    }
    const barY = Math.min(top, hero.feetY - hero.height) - 9
    this.drawBar(hero.centerX, barY, Math.max(30, hero.width), 4, hero.hp / hero.maxHp, hpColor(hero.hp / hero.maxHp))
    // Energía de la Definitiva: cian cargando, dorada parpadeante al 100%.
    const ult = world.ultimate
    const ready = ult.ready
    const gold = Math.floor(performance.now() / 250) % 2 === 0 ? '#facc15' : '#fde68a'
    this.drawBar(hero.centerX, barY + 5, Math.max(30, hero.width), 2, ult.ratio, ready ? gold : '#22d3ee')
    // Rango del héroe (Talentos de clase): una insignia en rombo por rango sobre la barra de vida.
    const rank = world.heroRank.tier
    if (rank > 0) {
      const color = rank >= 5 ? '#67e8f9' : rank >= 3 ? '#facc15' : '#d6d3d1'
      const startX = Math.round(hero.centerX - (rank * 5 - 1) / 2)
      const y = Math.round(barY - 5)
      for (let i = 0; i < rank; i++) {
        const x = startX + i * 5
        ctx.fillStyle = 'rgba(15, 17, 26, 0.85)'
        ctx.fillRect(x - 1, y - 1, 5, 5)
        ctx.fillStyle = color
        ctx.fillRect(x + 1, y, 1, 3)
        ctx.fillRect(x, y + 1, 3, 1)
      }
    }
    // Insignias de los Votos cumplidos a la derecha del Rango (cuadros de 4 px con marco).
    const badges = world.progress.expansion.vows.badges
    if (badges.length > 0) {
      const bx = Math.round(hero.centerX + (rank * 5) / 2 + 3)
      const by = Math.round(barY - 6)
      for (let i = 0; i < badges.length; i++) {
        const id = badges[i]
        if (!id) continue
        ctx.fillStyle = 'rgba(15, 17, 26, 0.85)'
        ctx.fillRect(bx + i * 6 - 1, by - 1, 6, 6)
        ctx.fillStyle = VOWS[id].color
        ctx.fillRect(bx + i * 6, by, 4, 4)
      }
    }
  }

  private drawEnemy(enemy: Enemy): void {
    const sheet = this.sprites[enemy.def.sprite]
    const fade = enemy.dead ? Math.max(0, 1 - enemy.deathTime / 0.45) : 1
    const base = enemy.def.ghostly ? 0.72 : 1
    // Los voladores caen al suelo al morir.
    const hover = enemy.dead ? enemy.hover * fade : enemy.hover
    this.drawShadow(enemy, fade * base * (hover > 0 ? 0.55 : 1))
    if (enemy.telegraphTime > 0 && !enemy.dead) this.drawTelegraphGlow(enemy)
    const top = this.drawCombatant(enemy, sheet, true, (enemy.dead ? 0.4 + 0.6 * fade : 1) * base, 1, hover)
    if (enemy.dead) return
    if (enemy.telegraphTime > 0) this.drawTelegraphMark(enemy, top)
    const barY = Math.min(top, enemy.bounds.y) - 7
    const barW = Math.max(26, enemy.width)
    if (enemy.elite) {
      // Élite: marco del color del afijo alrededor de la barra.
      this.ctx.fillStyle = enemy.elite.color
      this.ctx.fillRect(Math.round(enemy.centerX - barW / 2) - 2, Math.round(barY) - 2, barW + 4, 8)
    }
    // Ventisca: tinte azul frío muy sutil en la barra de vida (ataque enemigo -20%).
    this.drawBar(enemy.centerX, barY, barW, 4, enemy.hp / enemy.maxHp, this.blizzard ? '#d9667a' : '#ef4444')
    // Barrera de Escarcha: escudo azul encima de la vida.
    if (enemy.shield > 0 && enemy.maxShield > 0) {
      this.drawBar(enemy.centerX, barY - 3, barW, 2, enemy.shield / enemy.maxShield, '#93c5fd')
    }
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
    if (enemy.def.id === 'chat_boss' || enemy.elite) {
      ctx.font = `bold 10px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      ctx.lineWidth = 3
      ctx.strokeStyle = 'rgba(20, 12, 4, 0.9)'
      ctx.strokeText(enemy.displayName, Math.round(enemy.centerX), barY - 2)
      ctx.fillStyle = enemy.elite ? enemy.elite.color : '#c4b5fd'
      ctx.fillText(enemy.elite ? `★ ${enemy.displayName}` : enemy.displayName, Math.round(enemy.centerX), barY - 2)
    }
  }

  /**
   * Aviso de golpe de jefe: pulso carmesí que se vuelve dorado en la ventana de parada (últimos 0.5 s).
   * Bloques de píxeles alrededor del cuerpo, detrás del sprite.
   */
  private drawTelegraphGlow(enemy: Enemy): void {
    const ctx = this.ctx
    const inWindow = enemy.telegraphTime <= GAME_FEEL.parryWindow
    const k = 1 - enemy.telegraphTime / GAME_FEEL.telegraph
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() / (inWindow ? 45 : 90))
    const b = enemy.bounds
    const pad = 3 + Math.round(k * 3)
    ctx.globalAlpha = (0.25 + 0.35 * pulse) * (inWindow ? 1 : 0.8)
    ctx.fillStyle = inWindow ? '#fbbf24' : '#dc2626'
    ctx.fillRect(Math.round(b.x - pad), Math.round(b.y - pad), Math.round(b.width + pad * 2), Math.round(b.height + pad))
    ctx.globalAlpha = 0.5 + 0.4 * pulse
    ctx.fillStyle = inWindow ? '#fde68a' : '#f87171'
    ctx.fillRect(Math.round(b.x - pad), Math.round(enemy.feetY - 1), Math.round(b.width + pad * 2), 2)
    ctx.globalAlpha = 1
  }

  /** «¡!» pixel art 16x16 sobre el jefe; tiembla y se agranda en la ventana de parada. */
  private drawTelegraphMark(enemy: Enemy, top: number): void {
    const icon = telegraphIcon()
    const inWindow = enemy.telegraphTime <= GAME_FEEL.parryWindow
    const scale = inWindow ? 2 : 1
    const jitter = inWindow ? (Math.floor(performance.now() / 50) % 2) * 2 - 1 : 0
    const size = 16 * scale
    const x = Math.round(enemy.centerX - size / 2 + jitter)
    const y = Math.round(Math.min(top, enemy.bounds.y) - 14 - size)
    this.ctx.drawImage(icon, x, y, size, size)
  }

  /**
   * Hasta 6 soldados del ejército detrás del héroe (pixel art procedural, 7x12). Con hambre se
   * ven apagados. Solo lee el estado.
   */
  private drawArmy(world: GameWorld): void {
    const a = world.progress.kingdom.army
    const total = armySize(a)
    if (total <= 0 || world.hero.dead) return
    const shown = Math.min(ARMY_SLOTS, total)
    const ctx = this.ctx
    const t = performance.now() / 1000
    const walking = world.hero.anim.name === 'walk'
    ctx.globalAlpha = a.hungry ? 0.45 : 1
    // Reparto proporcional (caballeros delante, tiradores detrás): cada tipo con tropas se ve.
    let used = 0
    for (let i = 0; i < ARMY_ORDER.length; i++) {
      const n = a.units[ARMY_ORDER[i] ?? 'militia']
      const v = n > 0 ? Math.max(1, Math.floor((n / total) * shown)) : 0
      ARMY_SHOWN[i] = v
      used += v
    }
    // Ajuste fino: quita sobrantes de los más numerosos o rellena con los que tengan más tropas.
    for (let guard = 0; used !== shown && guard < 20; guard++) {
      let best = -1
      for (let i = 0; i < ARMY_ORDER.length; i++) {
        const n = a.units[ARMY_ORDER[i] ?? 'militia']
        const v = ARMY_SHOWN[i] ?? 0
        if (used > shown ? v > 1 && (best < 0 || v > (ARMY_SHOWN[best] ?? 0)) : v < n && (best < 0 || n - v > a.units[ARMY_ORDER[best] ?? 'militia'] - (ARMY_SHOWN[best] ?? 0))) best = i
      }
      if (best < 0) break
      ARMY_SHOWN[best] = (ARMY_SHOWN[best] ?? 0) + (used > shown ? -1 : 1)
      used += used > shown ? -1 : 1
    }
    // Detrás del grupo de héroes (y de la mascota): nadie se solapa con los héroes.
    const pet = world.pet
    const rear = world.hero.x - 40 - PARTY.spacing * world.companions.length - (pet ? pet.width + 8 : 0)
    let slot = 0
    for (let u = 0; u < ARMY_ORDER.length; u++) {
      const id = ARMY_ORDER[u] ?? 'militia'
      const n = ARMY_SHOWN[u] ?? 0
      for (let i = 0; i < n; i++, slot++) {
        const row = slot % 2
        const col = Math.floor(slot / 2)
        const x = Math.round(rear - col * 30 - row * 14)
        const bob = walking ? Math.round(Math.abs(Math.sin(t * 8 + slot)) * 2) : 0
        this.drawSoldier(id, x, Math.round(world.hero.feetY - row * 5) - bob)
      }
    }
    ctx.globalAlpha = 1
  }

  /** Los otros dos héroes del grupo, en fila detrás del líder, con su Maestría encima. */
  private drawParty(world: GameWorld): void {
    const ctx = this.ctx
    const alpha = world.hero.dead ? 0.5 : 1
    for (const c of world.companions) {
      this.drawShadow(c, alpha)
      const top = this.drawSprite(c, this.heroSheet(world, c.classId), { alpha })
      const lv = world.progress.mastery[c.classId].level
      const label = MASTERY_LABELS[lv] ?? ''
      ctx.font = `bold 9px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      ctx.lineWidth = 3
      ctx.strokeStyle = 'rgba(20, 12, 4, 0.9)'
      ctx.strokeText(label, Math.round(c.centerX), top - 2)
      ctx.fillStyle = '#c4b5fd'
      ctx.fillText(label, Math.round(c.centerX), top - 2)
    }
  }

  private drawSoldier(id: UnitId, x: number, feet: number): void {
    const ctx = this.ctx
    const [body, trim] = UNITS[id].colors
    // Pixel art a escala 3, relativo a los pies.
    ctx.save()
    ctx.translate(x, feet)
    ctx.scale(3, 3)
    ctx.fillStyle = 'rgba(0,0,0,0.25)'
    ctx.fillRect(-1, -1, 9, 2)
    ctx.fillStyle = '#3b2a1e'
    ctx.fillRect(1, -4, 2, 4)
    ctx.fillRect(4, -4, 2, 4)
    ctx.fillStyle = body
    ctx.fillRect(0, -9, 7, 5)
    ctx.fillStyle = '#f2c79b'
    ctx.fillRect(2, -12, 3, 3)
    ctx.fillStyle = trim
    if (id === 'knights') {
      // Yelmo con penacho y escudo.
      ctx.fillRect(1, -13, 5, 2)
      ctx.fillStyle = '#dc2626'
      ctx.fillRect(3, -15, 1, 2)
      ctx.fillStyle = trim
      ctx.fillRect(6, -9, 2, 4)
    } else if (id === 'crossbowmen') {
      // Casco de hierro y ballesta horizontal.
      ctx.fillRect(1, -13, 5, 2)
      ctx.fillStyle = '#78350f'
      ctx.fillRect(5, -8, 4, 1)
      ctx.fillStyle = trim
      ctx.fillRect(8, -10, 1, 5)
    } else if (id === 'clerics') {
      // Túnica larga, capucha y báculo con cruz dorada.
      ctx.fillStyle = body
      ctx.fillRect(0, -5, 7, 2)
      ctx.fillRect(1, -13, 5, 2)
      ctx.fillStyle = '#a16207'
      ctx.fillRect(7, -15, 1, 12)
      ctx.fillStyle = trim
      ctx.fillRect(6, -15, 3, 1)
      ctx.fillRect(7, -16, 1, 3)
      ctx.fillRect(3, -8, 1, 3)
      ctx.fillRect(2, -7, 3, 1)
    } else if (id === 'militia') {
      // Lanza.
      ctx.fillRect(7, -16, 1, 13)
      ctx.fillStyle = '#e5e7eb'
      ctx.fillRect(7, -17, 1, 2)
    } else {
      // Capucha y arco.
      ctx.fillStyle = body
      ctx.fillRect(1, -13, 5, 2)
      ctx.fillStyle = trim
      ctx.fillRect(7, -12, 1, 7)
      ctx.fillRect(6, -13, 1, 1)
      ctx.fillRect(6, -5, 1, 1)
    }
    ctx.restore()
  }

  /**
   * Hoja de la mascota en su etapa: la 0 es la del catálogo (respeta PNG propios); las evolucionadas se
   * hornean la primera vez que se ven (al evolucionar) y quedan en caché: nunca por frame.
   */
  private petSheet(id: PetId, stage: PetEvolutionStage): SpriteSheet {
    if (stage === 0) return this.sprites[PET_SPRITE[id]]
    const slot = this.petStageSheets[id]
    const cached = slot[stage - 1]
    if (cached) return cached
    const sheet = sheetFromGenerated(PET_SPRITE[id], petStageSheet(PET_SPRITE[id], stage))
    slot[stage - 1] = sheet
    return sheet
  }

  private drawPet(pet: Pet): void {
    const sheet = this.petSheet(pet.def.id, pet.stage)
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

  /** Overlay de depuración: línea de suelo (verde), hitboxes (cian) y anclaje de los pies (rojo). */
  private drawDebug(world: GameWorld): void {
    const ctx = this.ctx
    const ground = Math.round(world.feetY)
    ctx.fillStyle = '#22c55e'
    ctx.fillRect(0, ground, this.width, 1)
    ctx.strokeStyle = '#22d3ee'
    ctx.lineWidth = 1
    const box = (b: { x: number; y: number; width: number; height: number }, footX: number, footY: number): void => {
      ctx.strokeRect(Math.round(b.x) + 0.5, Math.round(b.y) + 0.5, Math.round(b.width) - 1, Math.round(b.height) - 1)
      ctx.fillStyle = '#ef4444'
      ctx.fillRect(Math.round(footX) - 1, Math.round(footY) - 1, 3, 3)
    }
    const hero = world.hero
    box(hero.bounds, hero.centerX, hero.feetY)
    const enemy = world.combat.enemy
    if (enemy && !enemy.dead) box(enemy.bounds, enemy.centerX, enemy.feetY)
    if (world.pet) {
      const p = world.pet
      box({ x: p.centerX - p.width / 2, y: p.drawFeetY - p.height, width: p.width, height: p.height }, p.centerX, p.feetY)
    }
  }

  // ---------------------------------------------------------------- Eventos y campamento

  /** Encuentro de Camino: Altar (con orbes de elección), Bardo (con notas) o Caravana. */
  private drawRoadEncounter(world: GameWorld): void {
    const r = world.worldEvents.road
    if (!r) return
    const ctx = this.ctx
    const time = world.biome.time
    const alpha = r.alpha
    const frames = this.roadArt[r.kind]
    const fr = frames[Math.floor(time * (r.kind === 'altar' ? 2 : 4)) % frames.length]
    if (!fr) return
    const art = ROAD_ART[r.kind]
    const w = art.w * 2
    const hgt = art.h * 2
    const x = Math.round(r.centerX - w / 2)
    const top = Math.round(r.feetY - hgt)
    this.drawShadow(r, alpha * 0.8)
    ctx.globalAlpha = alpha
    if (r.kind === 'altar' && !r.resolved) {
      // Halo suave de la runa.
      ctx.globalAlpha = alpha * (0.18 + 0.08 * Math.sin(time * 3))
      ctx.fillStyle = '#93c5fd'
      ctx.beginPath()
      ctx.ellipse(r.centerX, top + hgt * 0.55, w * 0.6, hgt * 0.45, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = alpha
    }
    ctx.drawImage(fr, x, top, w, hgt)
    if (r.kind === 'altar' && !r.resolved) {
      const s = ALTAR_ORB.size
      const g = ALTAR_ORB.gap
      const bob = Math.round(Math.sin(time * 3) * 2)
      const oy = r.feetY - r.height - s - g + bob
      ctx.drawImage(this.orbs.gold, Math.round(r.x - g), oy, ORB_ART * 2, ORB_ART * 2)
      ctx.drawImage(this.orbs.xp, Math.round(r.x + r.width + g - s), oy - bob * 2, ORB_ART * 2, ORB_ART * 2)
    } else if (r.kind === 'bard' && !r.resolved) {
      // Notas musicales que suben y se desvanecen (dos, desfasadas).
      for (let i = 0; i < 2; i++) {
        const p = (time * 0.7 + i * 0.5) % 1
        const nx = Math.round(x + w - 6 + p * 10 + i * 4)
        const ny = Math.round(top + 8 - p * 18)
        ctx.globalAlpha = alpha * (1 - p)
        ctx.fillStyle = i === 0 ? '#fde68a' : '#c4b5fd'
        ctx.fillRect(nx, ny, 2, 2)
        ctx.fillRect(nx + 1, ny - 5, 1, 5)
        ctx.fillRect(nx + 2, ny - 5, 2, 1)
      }
    }
    ctx.globalAlpha = 1
  }

  private drawWorldEvents(world: GameWorld): void {
    this.drawRoadEncounter(world)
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

  /**
   * Fogata del Viajero: tienda de lona, espada clavada en el suelo, troncos y llama parpadeante,
   * con un halo cálido muy suave (sin tapar el escritorio).
   */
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

  private drawProjectile(world: GameWorld, p: Projectile): void {
    const ctx = this.ctx
    const x = Math.round(p.x)
    const y = Math.round(p.y)
    const chat = p.label !== null
    // Encantamiento visible: el del líder en sus disparos; el del compañero viaja en el proyectil.
    const enchant = chat
      ? null
      : p.owner === 'hero'
        ? (world.progress.inventory.equippedByClass[world.progress.classId].weapon?.enchant ?? null)
        : p.enchant
    const fx = enchant ? ENCHANT_OVERLAY[enchant] : null
    if (p.kind === 'arrow') {
      const shooter: ClassId = p.owner === 'hero' ? world.progress.classId : 'archer'
      const bolt = !chat && isCrossbow(this.paperDoll.weaponStyle(shooter))
      if (fx) {
        // Estela elemental detrás de la punta.
        ctx.globalAlpha = 0.55
        ctx.fillStyle = fx.edge
        ctx.fillRect(x - 22, y, 8, 2)
        ctx.globalAlpha = 0.8
        ctx.fillStyle = fx.core
        ctx.fillRect(x - 16, y - 1, 6, 4)
        ctx.globalAlpha = 1
      }
      if (bolt) {
        // Virote de ballesta: corto, grueso, punta de hierro y aletas metálicas.
        ctx.fillStyle = '#57534e'
        ctx.fillRect(x - 9, y - 1, 9, 3)
        ctx.fillStyle = fx ? fx.spark : '#cbd5e1'
        ctx.fillRect(x, y - 2, 3, 5)
        ctx.fillStyle = p.crit ? '#fde047' : '#94a3b8'
        ctx.fillRect(x - 11, y - 2, 3, 2)
        ctx.fillRect(x - 11, y + 2, 3, 2)
        return
      }
      ctx.fillStyle = '#a16207'
      ctx.fillRect(x - 12, y, 12, 2)
      ctx.fillStyle = fx ? fx.spark : '#e5e7eb'
      ctx.fillRect(x, y - 1, 3, 4)
      ctx.fillStyle = p.crit ? '#fde047' : '#f5f5f4'
      ctx.fillRect(x - 15, y - 2, 3, 2)
      ctx.fillRect(x - 15, y + 2, 3, 2)
      return
    }
    // Bola de fuego brillante (violeta si es apoyo del chat).
    if (chat) {
      ctx.fillStyle = 'rgba(145, 70, 255, 0.3)'
      ctx.fillRect(x - 7, y - 7, 14, 14)
      ctx.fillStyle = '#9146ff'
      ctx.fillRect(x - 5, y - 3, 10, 6)
      ctx.fillRect(x - 3, y - 5, 6, 10)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x - 2, y - 2, 4, 4)
      return
    }
    // Bola arcana: núcleo blanco, llama y halo. El encantamiento tiñe la llama y deja estela.
    if (fx) {
      ctx.globalAlpha = 0.5
      ctx.fillStyle = fx.edge
      ctx.fillRect(x - 14, y - 2, 7, 4)
      ctx.globalAlpha = 1
    }
    ctx.fillStyle = 'rgba(129, 140, 248, 0.28)'
    ctx.fillRect(x - 7, y - 7, 14, 14)
    ctx.fillStyle = fx ? fx.edge : '#6366f1'
    ctx.fillRect(x - 5, y - 3, 10, 6)
    ctx.fillRect(x - 3, y - 5, 6, 10)
    const caster: ClassId = p.owner === 'hero' ? world.progress.classId : 'mage'
    ctx.fillStyle = fx ? fx.core : (this.paperDoll.weaponAccent(caster) ?? '#22d3ee')
    ctx.fillRect(x - 3, y - 2, 6, 4)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x - 1, y - 1, 2, 2)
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
    const y = this.height - GAME_HEIGHT + 32
    ctx.fillStyle = 'rgba(15, 17, 26, 0.78)'
    ctx.fillRect(cx - w / 2, y - 9, w, 18)
    ctx.fillStyle = '#facc15'
    ctx.fillRect(cx - w / 2, y + 8, w, 1)
    ctx.fillText(n.text, cx, y + 1)
    ctx.globalAlpha = 1
  }

  /**
   * Estandarte de Entrada de la expedición: se dibuja dentro de la franja de juego (140 px),
   * sin capturar clics, y se desvanece solo.
   */
  private drawBanner(world: GameWorld): void {
    // El estandarte dorado de nivel tiene prioridad sobre el de expedición.
    const level = world.levelBanner
    const b = level ?? world.expedition.banner
    if (!b) return
    const gold = level !== null
    const ctx = this.ctx
    const total = EXPEDITION.bannerSeconds
    const alpha = Math.max(0, Math.min(1, b.time / 0.3, (total - b.time) / 0.6))
    ctx.globalAlpha = alpha
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `bold 13px ${FONT}`
    const titleW = Math.ceil(ctx.measureText(b.title).width)
    ctx.font = `10px ${FONT}`
    const subW = Math.ceil(ctx.measureText(b.subtitle).width)
    const w = Math.max(titleW, subW) + 28
    const h = 34
    const cx = Math.round(this.width / 2)
    const x = Math.round(cx - w / 2)
    const y = this.height - GAME_HEIGHT + 44
    // Pergamino oscuro con borde dorado (taberna medieval).
    ctx.fillStyle = gold ? 'rgba(48, 34, 8, 0.92)' : 'rgba(22, 18, 24, 0.9)'
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = gold ? '#fde047' : '#c8a45d'
    ctx.fillRect(x, y, w, 1)
    ctx.fillRect(x, y + h - 1, w, 1)
    ctx.fillRect(x, y, 1, h)
    ctx.fillRect(x + w - 1, y, 1, h)
    ctx.fillStyle = gold ? '#ca8a04' : '#5a4632'
    ctx.fillRect(x - 5, y + 6, 5, h - 12)
    ctx.fillRect(x + w, y + 6, 5, h - 12)
    ctx.font = `bold 13px ${FONT}`
    ctx.fillStyle = gold ? '#fef08a' : '#f5d78e'
    ctx.fillText(b.title, cx, y + 12)
    ctx.font = `10px ${FONT}`
    ctx.fillStyle = '#e7dcc4'
    ctx.fillText(b.subtitle, cx, y + 25)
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
    const accent = t.accent ?? '#facc15'
    ctx.fillStyle = accent
    ctx.fillRect(x, y, 2, hgt)
    if (t.accent) {
      // Drop raro: marco fino del color de la rareza.
      ctx.fillRect(x, y, w, 1)
      ctx.fillRect(x, y + hgt - 1, w, 1)
      ctx.fillRect(x + w - 1, y, 1, hgt)
    }
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillStyle = t.accent ?? '#fde68a'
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
    const exp = world.expedition
    const crisis = exp.isCrisis ? ' 🔥' : ''
    const where = world.scene.inBastion ? `🏰 ${t('ui.hud.bastion')}` : `${exp.hudLabel}${crisis}`
    // Bien Descansado: icono cálido con los minutos restantes (solo en combate).
    const rested = !world.scene.inBastion && world.bastion.restedActive ? ` | ☕ ${world.restedMinutesLeft}m` : ''
    // Materias primas del Reino junto al oro (la Piedra es la del Bastión).
    const k = p.kingdom
    const res = ` 🪵${formatNumber(k.wood)} 🪨${formatNumber(world.bastion.state.stone)} 🌾${formatNumber(k.wheat)}`
    // Bendición del Altar del Reino con sus minutos restantes.
    const bless = world.worldEvents.blessing
    const blessing = bless ? ` | ✦ ${t(`road.blessing.${bless}`)} ${Math.ceil(world.worldEvents.roadState.blessingLeft / 60)}m` : ''
    let text = `${t('ui.hud.level')} ${p.level} | ${where} | 🪙${formatNumber(p.gold)}${res}${rested}${blessing}${phaseIcon}`
    const pomo = world.pomodoro
    let timer = ''
    if (pomo.state === 'focus') timer = ` ${t('ui.hud.focus')} ${formatClock(world.pomodoroRemaining())}`
    else if (pomo.state === 'boss_fight') timer = ` ${t('ui.hud.pomodoroBoss')}`
    ctx.font = `bold 11px ${FONT}`
    if (text !== this.hudText) {
      this.hudText = text
      this.hudWidth = Math.ceil(ctx.measureText(text).width)
    }
    const timerWidth = timer ? Math.ceil(ctx.measureText(timer).width) : 0
    const h = 16
    const x = 4
    // Arriba de la franja de juego: los personajes quedan libres abajo.
    const y = this.height - GAME_HEIGHT + 2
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


let telegraphCanvas: HTMLCanvasElement | null = null

/** Icono «¡!» 16x16 (contorno oscuro, relleno carmesí y oro). Se hornea una vez. */
function telegraphIcon(): HTMLCanvasElement {
  if (telegraphCanvas) return telegraphCanvas
  const c = document.createElement('canvas')
  c.width = 16
  c.height = 16
  const g = c.getContext('2d')
  if (g) {
    const rows = [
      '................',
      '..OOOO....OOOO..',
      '..OYYO....ORRO..',
      '..OOOO....ORRO..',
      '..........ORRO..',
      '..OOOO....ORRO..',
      '..ORRO....ORRO..',
      '..ORRO....ORRO..',
      '..ORRO....ORRO..',
      '..ORRO....ORRO..',
      '..ORRO....OOOO..',
      '..ORRO..........',
      '..ORRO....OOOO..',
      '..OOOO....OYYO..',
      '..........OOOO..',
      '................',
    ]
    const col: Record<string, string> = { O: '#1c0a05', R: '#dc2626', Y: '#fbbf24' }
    for (let y = 0; y < 16; y++) {
      const row = rows[y] ?? ''
      for (let x = 0; x < 16; x++) {
        const k = row[x]
        const fill = k ? col[k] : undefined
        if (!fill) continue
        g.fillStyle = fill
        g.fillRect(x, y, 1, 1)
      }
    }
    // Brillo dorado en la parte alta de cada trazo.
    g.fillStyle = '#fbbf24'
    g.fillRect(3, 6, 2, 1)
    g.fillRect(11, 2, 2, 1)
  }
  telegraphCanvas = c
  return c
}
