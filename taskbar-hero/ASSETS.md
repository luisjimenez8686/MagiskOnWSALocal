# Spritesheets — formato y cómo reemplazarlos

Si no hay PNG en `public/assets/sprites/`, el juego genera automáticamente sprites pixel art en memoria
(`src/render/sprites/ProceduralSprites.ts`). Para usar arte externo (p. ej. de itch.io), solo
coloca los PNG con estos nombres y se reemplazan automáticamente al arrancar.

## Archivos

| Archivo (en `public/assets/sprites/`) | Entidad | Frame por defecto | Escala |
|---|---|---|---|
| `heroes/hero_warrior.png` | Paladín | 32x32 | x2 |
| `heroes/hero_archer.png` | Montaraz | 32x32 | x2 |
| `heroes/hero_mage.png` | Archimago | 32x32 | x2 |
| `enemies/goblin_raider.png` | Goblin Saqueador | 32x32 | x2 |
| `enemies/orc_warrior.png` | Orco Guerrero | 32x32 | x2 |
| `enemies/wild_wolf.png` | Lobo Salvaje | 32x32 | x2 |
| `enemies/orc_warlord.png` | Caudillo Orco | 24x24 | x3 |
| `enemies/skeleton_squire.png` | Esqueleto Escudero | 32x32 | x2 |
| `enemies/cave_troll.png` | Troll de Caverna | 36x36 | x2 |
| `enemies/dark_cultist.png` | Cultista Oscuro | 32x32 | x2 |
| `enemies/troll_ancient.png` | Troll Ancestral | 32x32 | x3 |
| `enemies/orc_berserker.png` | Orco Berserker | 32x32 | x2 |
| `enemies/obsidian_golem.png` | Gólem de Obsidiana | 36x36 | x2 |
| `enemies/wyvern_hatchling.png` | Cría de Wyvern | 32x32 | x2 |
| `enemies/dragon_crimson.png` | Dragón Carmesí | 32x24 | x3 |
| `enemies/frost_troll.png` | Troll de Escarcha | 36x36 | x2 |
| `enemies/undead_knight.png` | Caballero No-Muerto | 32x32 | x2 |
| `enemies/glacial_wraith.png` | Espectro Glacial | 32x32 | x2 |
| `enemies/dragon_frost.png` | Dragón de Escarcha | 32x24 | x3 |
| `enemies/drowned_sailor.png` | Marinero Ahogado | 32x32 | x2 |
| `enemies/tide_naga.png` | Naga de las Mareas | 32x32 | x2 |
| `enemies/armored_crab.png` | Cangrejo Acorazado | 24x24 | x2 |
| `enemies/abyssal_leviathan.png` | Leviatán Abisal | 32x24 | x3 |
| `enemies/star_sentinel.png` | Centinela Estelar | 32x32 | x2 |
| `enemies/void_sorcerer.png` | Hechicero del Vacío | 32x32 | x2 |
| `enemies/astral_wisp.png` | Fuego Fatuo Astral | 32x32 | x2 |
| `enemies/eclipse_king.png` | Rey Eclipsado | 24x24 | x3 |
| `enemies/vampire_bat.png` | Vampiro Alado | 32x32 | x2 |
| `enemies/tower_wraith.png` | Espectro de la Torre | 32x32 | x2 |
| `enemies/dragon_golden.png` | Dragón Dorado Antiguo | 32x24 | x3 |
| `enemies/chat_boss.png` | Jefe del Chat | 24x24 | x3 |
| `enemies/treasure_goblin.png` | Goblin del Tesoro | 32x32 | x2 |
| `merchant.png` | Mercader Ambulante | 32x32 | x2 |
| `pets/wolf.png` | Mascota: Lobo | 16x16 | x2 |
| `pets/fairy.png` | Mascota: Hada | 16x16 | x2 |
| `pets/dragon.png` | Mascota: Mini Dragón | 16x16 | x2 |
| `pets/cat.png` | Mascota: Gato Negro | 16x16 | x2 |

Héroes en `heroes/`, monstruos y jefes en `enemies/<id>.png`, mascotas en `pets/`.

## Layout del PNG

- **Una fila por animación, en este orden exacto (de arriba a abajo):**
  1. `idle` (bucle)
  2. `walk` (bucle)
  3. `attack` (un disparo; el daño sale al 55% de la animación)
  4. `hit` (un disparo, 120 ms)
  5. `death` (un disparo, ~450 ms)
- Frames de izquierda a derecha, todos del mismo tamaño, sin márgenes ni separación.
- Frames por fila por defecto: `idle 4, walk 4, attack 4, hit 2, death 4`
  (el PNG puede ser más ancho; se usan solo esos frames).
- **Los personajes miran a la DERECHA.** El juego voltea a los enemigos para que miren al héroe.
- Los pies del personaje deben tocar el borde inferior del frame (el sprite se apoya en el suelo).
- Fondo transparente.

Ejemplo (`hero_warrior.png`, frames de 16x16 → 64x80 px):

```
          frame0 frame1 frame2 frame3
idle    [  ][  ][  ][  ]
walk    [  ][  ][  ][  ]
attack  [  ][  ][  ][  ]
hit     [  ][  ]
death   [  ][  ][  ][  ]
```

## Si tu spritesheet tiene otro tamaño o número de frames (packs de itch.io)

Todo se configura en `src/game/graphics/SpriteManifest.ts` (datos puros, sin DOM). Cada entidad
tiene una entrada `SpriteEntry`; por defecto se crean con `entry(...)` / `enemy(...)` en modo `grid`.
Para un pack de itch.io que trae **un PNG horizontal por animación** usa el modo `strips`:

```ts
// src/game/graphics/SpriteManifest.ts
hero_warrior: {
  ...entry(['heroes/hero_warrior.png'], 'small', [28, 42]),
  mode: 'strips',
  strips: {                         // relativo a public/assets/sprites/
    idle: 'heroes/knight/Idle.png',
    walk: 'heroes/knight/Run.png',
    attack: 'heroes/knight/Attack1.png',
    hit: 'heroes/knight/Take Hit.png',
    death: 'heroes/knight/Death.png', // las que falten reutilizan idle
  },
  frameWidth: 0,                    // 0 = ancho de la tira / nº de frames (auto)
  frameHeight: 0,                   // 0 = alto del PNG
  frames: { idle: 10, walk: 8, attack: 4, hit: 3, death: 7 },
  scale: 1,                         // ENTERO (1, 2 o 3); nunca se estira a un tamaño fijo
  footOffsetY: 38,                  // px vacíos (en el PNG) bajo las botas
  defaultFacing: 'right',           // hacia dónde mira el arte original
  hitbox: { width: 28, height: 42 },// px de PANTALLA sobre el cuerpo real
},
```

Para un enemigo, el archivo por defecto es `public/assets/sprites/enemies/<id>.png`
(por ejemplo `enemies/goblin_raider.png`); los héroes usan `heroes/hero_warrior.png`,
`heroes/hero_archer.png` y `heroes/hero_mage.png`.

- Modo `grid`: 5 filas en el orden `idle, walk, attack, hit, death`. Si faltan filas se usa `idle`;
  si una fila tiene menos frames, se recorta al ancho real del PNG.
- El sprite se ancla abajo-centro: `footOffsetY × scale` se resta para que las botas toquen el suelo.
- Si el PNG no existe o falla, se usa el respaldo procedural (aviso `console.info`, sin crashear).

### Calibrar con el modo Debug

1. Menú → **Ajustes → Pruebas rápidas → "Mostrar hitboxes y línea de suelo (Debug)"**.
2. Verás una **línea verde** (suelo), **cajas cian** (hitboxes) y un **punto rojo** (pie del sprite).
3. Si el personaje flota o se hunde, ajusta `footOffsetY` hasta que las botas toquen la línea verde.
4. Si se ve demasiado grande/pequeño, cambia `scale` (solo enteros, para conservar el pixel art).
5. Ajusta `hitbox` para que la caja cian cubra el cuerpo (no la espada ni la capa): define dónde
   se puede hacer clic, dónde impactan los proyectiles y dónde va la barra de vida.
6. Si mira al revés, cambia `defaultFacing`.
7. Desactiva el toggle al terminar (se guarda en tus ajustes).

## Cómo probar el reemplazo

1. Copia, por ejemplo, `slime.png` a `public/assets/sprites/`.
2. `npm run dev` (o recarga la ventana con el menú de la bandeja → "Abrir DevTools" → Ctrl+R).
3. En la consola de DevTools verás: `[sprites] PNG externos cargados: slime`.
4. Para el `.exe`, vuelve a ejecutar `npm run dist:win` (los PNG se empaquetan desde `public/`).

Borra el PNG para volver al respaldo procedural.

## Bastión (opcional)

Cada estructura del Bastión puede sustituirse por un PNG por nivel (0 = Ruinas … 3 = Maestro):

```
public/assets/bastion/<buildingId>_lvl<0..3>.png
```

| `buildingId`   | Estructura           | Tamaño nativo (px) | En pantalla (x2) |
|----------------|----------------------|--------------------|------------------|
| `smithy`       | Herrería             | 44 x 34            | 88 x 68          |
| `courtyard`    | Plaza y Fogata       | 72 x 26            | 144 x 52         |
| `tavern`       | Taberna del Viajero  | 52 x 42            | 104 x 84         |
| `arcane_tower` | Torre Arcana         | 24 x 58            | 48 x 116         |

- Fondo **transparente** (nada de cielo: la franja deja ver el escritorio).
- Se dibujan a escala x2 sin suavizado, centrados en su columna y con el **borde inferior apoyado
  en el suelo** (la fila de abajo del PNG toca la línea de suelo).
- Puedes usar otro tamaño: se respeta el del PNG, pero no conviene superar 58 px de alto
  (116 px en pantalla) porque la franja mide 140 px y los 24 px superiores se desvanecen.
- El tinte de atardecer/noche se aplica igual a los PNG. Las ventanas iluminadas, el fuego de la
  forja, el farol y el cristal arcano procedurales **no** se dibujan sobre un PNG de ese nivel
  (pinta esos detalles en tu arte). La fogata, los estandartes de la Plaza (niveles 2-3) y los
  Escudos de Racha (6 x 7 px cada uno, en el poste a la derecha de la fogata) siempre se animan
  encima, en las mismas posiciones que el arte procedural.
- Los archivos que falten usan el arte procedural: puedes reemplazar solo algunos niveles.

## Escenarios con parallax (opcional)

Si no hay PNG, los 4 escenarios se generan proceduralmente (`src/render/backgrounds/ProceduralBackgrounds.ts`).
Para usar arte propio coloca en `public/assets/backgrounds/`:

```
<bioma>_<hora>_layer1.png   cielo + horizonte lejano  (parallax 0.15x)
<bioma>_<hora>_layer2.png   plano medio               (parallax 0.45x)
<bioma>_<hora>_layer3.png   suelo de batalla          (1.0x, baldosa)
```

- `<bioma>`: `forest`, `catacombs`, `volcano`, `tundra`.
- `<hora>`: `day` (06:00–17:29), `sunset` (17:30–19:29), `night` (19:30–05:59).
- **layer1 / layer2:** `320x64` px recomendados, se dibujan a escala `2x` (640x128 en pantalla) y se
  repiten en horizontal: el borde izquierdo debe empalmar con el derecho. El layer1 debe ser opaco
  (incluye el cielo); el layer2 transparente salvo árboles/columnas/rocas, apoyados en el borde inferior.
  Los 12 px de arte superiores (24 px en pantalla) se funden con el escritorio: deja ahí solo cielo.
- **layer3:** baldosa de suelo de `16x4` px (o cualquier ancho con 4 px de alto), escalada a 12 px de alto.
- Cada archivo es independiente: los que falten usan el respaldo procedural.

## Música propia (opcional)

- Para incluir pistas lo-fi en el `.exe`, suelta archivos `.mp3`, `.ogg` o `.wav` en `public/assets/music/`
  y añade sus nombres a `public/assets/music/playlist.json`, p. ej. `["taberna_01.mp3", "bosque.ogg"]`
  (el navegador no puede listar carpetas, por eso la lista). Se copian a `dist/` en `npm run build`.
- En la app de escritorio también puedes usar **📂 Añadir MP3** (Ajustes o Progreso): las rutas se guardan
  y se leen por IPC. Si un archivo ya no existe, se ignora y suena el Laúd generativo.
- Sin pistas, el reproductor usa siempre el generador "Laúd Lo-Fi · Re Dórico".
