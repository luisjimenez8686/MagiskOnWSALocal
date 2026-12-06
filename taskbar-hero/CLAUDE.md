# Taskbar Hero — Reglas del proyecto

RPG idle de escritorio para Windows que vive pegado justo encima de la barra de tareas.
Stack: Electron + Vite + TypeScript + Canvas 2D (pixel-art, `imageSmoothingEnabled = false`).

## Reglas estrictas

### 1. Separación de responsabilidades
- `src/game/` contiene **solo lógica del juego**: estado, entidades, reglas, física, hit-testing.
  - Prohibido importar `electron`, tocar el DOM, `window`, `document` o `CanvasRenderingContext2D` desde aquí.
  - Debe poder ejecutarse (y testearse) en Node puro.
- `src/game/graphics/` contiene solo la parte **lógica** de los efectos (estado de animación,
  partículas, screen shake). Lo que necesita Canvas/Image/Web Audio vive fuera de `src/game/`:
  `src/render/sprites/` (carga de PNG y sprites procedurales) y `src/audio/` (sonido).
- `npm run typecheck` compila `src/game/` **sin** la librería DOM (`tsconfig.game.json`): si alguien
  usa `window`, `document` o `canvas` ahí, falla.
- La lógica se comunica hacia fuera con eventos (`src/game/events.ts`), nunca llamando a audio/storage.
  El guardado recibe un `StorageLike` inyectado (`localStorage` se pasa desde `src/main.ts`).
- `src/engine/` infraestructura del navegador independiente del gameplay (game loop con `requestAnimationFrame`).
- `src/render/` dibuja el estado del juego en el Canvas. **Lee** el estado, nunca lo muta.
- `src/input/` traduce eventos del DOM a acciones del juego y gestiona el click-through.
- `electron/` es el proceso principal (ventana, tray, IPC). Nunca contiene lógica del juego.
- `shared/` solo contiene contratos (nombres de canales IPC y tipos) compartidos entre procesos.
- El renderer solo habla con el proceso principal a través de la API expuesta en `electron/preload.ts`
  (`contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`).

### 2. Rendimiento
- El game loop corre a **máximo 30 FPS** (`TARGET_FPS` en `src/game/config.ts`, aplicado por `src/engine/GameLoop.ts`). No subirlo.
- Pausado = el loop se detiene por completo (sin `requestAnimationFrame` activo).
- Nada de asignaciones por frame innecesarias, timers extra ni polling en el proceso principal.
- Evitar dependencias pesadas; cada dependencia nueva debe justificarse.

- Partículas: máximo 60 activas (+15 ambientales del bioma), con pool sin asignaciones por frame.
- Screen shake: SOLO `ctx.translate()` sobre el canvas. NUNCA mover la ventana de Electron.
- El hook global de teclado/ratón (`electron/activityTracker.ts`) envía como máximo 1 IPC cada 200 ms
  y jamás lee qué tecla se pulsó.

### 3. Click-through dinámico obligatorio
- Las áreas transparentes de la ventana **NUNCA** deben bloquear los clics hacia Windows.
- Estado por defecto: `setIgnoreMouseEvents(true, { forward: true })`.
- Solo cuando el cursor está sobre algo interactivo (entidad del Canvas con hit-test o elemento HTML con
  `data-interactive`) el renderer pide desactivar el ignore vía IPC; al salir lo vuelve a activar.
- La ventana mide 420 px (140 de juego + 280 para el panel) y nunca se redimensiona.
  La franja superior debe seguir 100% transparente y sin capturar clics salvo el panel abierto.
- Los biomas solo dibujan una franja de suelo de 12 px: nunca cielo ni fondos opacos.
- Las hitboxes usan la posición BASE de las entidades (knockback y shake son solo visuales).
- Todo elemento nuevo clicable debe registrarse en el sistema de hit-testing (`src/input/`). Si no, no recibe clics.
- Solo se envía IPC cuando el estado cambia (nunca en cada mousemove).

### 4. TypeScript estricto, modular y escalable
- `strict: true` + `noUncheckedIndexedAccess` + `noImplicitOverride`. Prohibido `any` (usar `unknown` y estrechar).
- Un módulo = una responsabilidad. Archivos pequeños; preferir composición a herencia.
- Constantes de gameplay en `src/game/config.ts`, nunca números mágicos repartidos.
- `npm run typecheck` y `npm run build` deben pasar antes de cada commit.

## Estructura
```
electron/              Proceso principal (main, window, tray, preload, activityTracker)
shared/                Contratos IPC compartidos
src/game/              Lógica pura del juego (sin DOM / sin Electron)
  entities/            Combatant, Hero, Enemy, ProjectileSystem
  classes/             ClassRegistry (Guerrero, Arquero, Mago)
  items/               WeaponSystem (armas, rarezas, drops, inventario)
  world/               BiomeSystem (biomas por oleada, partículas ambientales)
  graphics/            SpriteAnimator, ParticleSystem, CameraShake (solo estado)
  CombatSystem, GameWorld, UpgradeSystem, PomodoroSystem, SaveSystem, WaveSystem, stats...
src/engine/            Game loop limitado a 30 FPS
src/render/            Dibujo en Canvas 2D (Renderer, BiomeRenderer)
  sprites/             manifest, AssetLoader (PNG), ProceduralSprites (respaldo pixel art)
src/audio/             SoundSystem (Web Audio procedural)
src/ui/                Panel desplegable (Mejoras, Equipo, Pomodoro, Ajustes)
src/input/             Puntero, hit-testing y click-through
src/main.ts            Bootstrap del renderer (conecta todo)
public/assets/sprites/ PNG opcionales que reemplazan a los procedurales (ver ASSETS.md)
```

## Comandos
- `npm install` — dependencias
- `npm run dev` — Vite + Electron con recarga
- `npm run typecheck` — verificación de tipos (renderer y proceso principal)
- `npm run build` — build de producción en `dist/` y `dist-electron/`
- `npm run dist:win` — instalador NSIS + `.exe` portable en `release/` (ejecutar en Windows)
