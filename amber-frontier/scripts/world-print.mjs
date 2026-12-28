// (L5·100) La huella de un mundo: un número que resume todo lo que su semilla pone en sus islas, del −10 al +5. Lo usan
// `test:sim` (huellas fijas, y las mismas con una ampliación inventada) y `verify:release`.

/** FNV-1a de un texto, encadenable. */
export const fnv = (h, text) => {
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0
  return h
}
const START = 2166136261

/** Lo que hay en una isla de un mundo: superficie, mina con lo más hondo de ella, y cielo. `m` es el juego empaquetado. */
export function islePrint(m, biome, seed, packs) {
  const { Island, MineField, SkyField, newMineIsle, newSkyIsle, heightsOf, depthsOf, SKY } = m
  const isle = packs ? new Island(biome, seed, packs) : new Island(biome, seed)
  let h = fnv(START, JSON.stringify([
    isle.marks, isle.terrain, isle.herds, isle.mineX, isle.padX, isle.wonder, isle.forks,
    [0, 1, 2, 3, 4, 5].map((n) => [isle.lairKind(n), isle.lairAt(n), [1, 2, 3, 4, 5].map((s) => isle.siteAt(n, s))]),
  ]))
  const mine = new MineField(biome, newMineIsle(isle.seed))
  h = fnv(h, `${mine.rock.join('')}|${mine.what.join(',')}|${JSON.stringify([mine.bones, mine.caves, depthsOf(mine)])}`)
  const sky = new SkyField(biome, newSkyIsle(isle.seed))
  return fnv(h, JSON.stringify([Array.from({ length: SKY.levels }, (_, q) => sky.row(q).peaks), heightsOf(sky)]))
}

/** Las islas de un mundo en un solo número (por defecto, las catorce del juego base). */
export const worldPrint = (m, seed, isles = m.V1_BIOMES) => isles.reduce((h, b) => fnv(h, `${b} ${islePrint(m, b, seed)}`), START)

/** Los códigos que se comparten: los 10 000 sectores `AMBAR-` y uno de cada siete `RETO-` posibles. */
export function codesPrint(m) {
  let sectors = START
  for (let c = 0; c < 10_000; c++) {
    const s = m.seededSector(c)
    sectors = fnv(sectors, `${s.biome}${s.mod}${s.species}`)
  }
  const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  let retos = START
  for (let n = 0; n < 1 << 20; n += 7) {
    const r = m.decodeReto(ALPHABET[(n >> 15) & 31] + ALPHABET[(n >> 10) & 31] + ALPHABET[(n >> 5) & 31] + ALPHABET[n & 31])
    if (r) retos = fnv(retos, `${n}${r.biome}${r.mods}${r.species}${r.week}`)
  }
  return { sectors, retos }
}

// ---------------------------------------------------------------- una ampliación inventada
/** Doce especies (de tierra, de aire y de agua, repartidas por las catorce islas) y dos islas que no existen. */
const NEWCOMERS = Array.from({ length: 12 }, (_, i) => `nueva_${i + 1}`)
const NEW_ISLES = ['isla_nueva_1', 'isla_nueva_2']

/**
 * Empaqueta la lógica como quedaría con una ampliación puesta: las especies y las islas nuevas al final de sus listas, un esqueleto
 * más, dos modificadores más y vecinas por todas partes. Las tablas que piden una fila por especie o por isla responden por las
 * nuevas lo mismo que por una parecida.
 */
export async function expandedBundle({ build, root, out, modules }) {
  const path = await import('node:path')
  const { pathToFileURL } = await import('node:url')
  const ENTRY = '\0expanded-entry'
  const swap = (code, from, to) => {
    if (!code.includes(from)) throw new Error(`La ampliación inventada no encuentra: ${from}`)
    return code.replace(from, () => to)
  }
  const edits = {
    'src/game/speciesCatalog.ts': (c, m = c) => {
      const homes = ['fern_valley', 'amber_canyon', 'tar_marsh', 'frost_plateau', 'coral_lagoon', 'ash_peaks', 'ochre_dunes', 'primordial_canopy', 'magnolia_vale', 'permian_basin', 'golden_grove', 'twilight_deep']
      const diet = (b, i) => (b === 'coral_lagoon' || b === 'twilight_deep' ? 'swimmer' : i % 3 === 1 ? 'flyer' : 'herbivore')
      m = swap(m, "'helicoprion', 'deinosuchus',\n] as const", `'helicoprion', 'deinosuchus',\n  ${NEWCOMERS.map((id) => `'${id}'`).join(', ')},\n] as const`)
      m = swap(m, 'const ROWS: readonly Row[] = [\n', `const ROWS: readonly Row[] = [\n${NEWCOMERS.map((id, i) => `  ['${id}', '${i % 2 ? 'uncommon' : 'common'}', '${diet(homes[i], i)}', '${homes[i]}', 'medium', 6, 12],\n`).join('')}`)
      // Y de paso visitan las demás islas, como las de siempre.
      return swap(m, "ochre_dunes: ['protoceratops',", `ochre_dunes: ['nueva_1', 'nueva_2', 'protoceratops',`)
    },
    'src/game/world/biomes.ts': (c) => swap(c, "'golden_grove', 'twilight_deep'] as const\nexport type BiomeId", `'golden_grove', 'twilight_deep', ${NEW_ISLES.map((b) => `'${b}'`).join(', ')}] as const\nexport type BiomeId`),
    'src/game/sanctuary/Lab.ts': (c) => swap(c, "'sarcosuchus', 'gigantoraptor'] as const", "'sarcosuchus', 'gigantoraptor', 'nueva_1'] as const"),
    'src/game/endgame/WeeklyMods.ts': (c) => swap(c, "'titans', 'rich'] as const", "'titans', 'rich', 'nuevo_a', 'nuevo_b'] as const"),
    'src/game/world/AtlasSystem.ts': (c) => swap(c, "['rich', 'wild', 'calm', 'ancient']", "['rich', 'wild', 'calm', 'ancient', 'nuevo']"),
  }
  await build({
    root, configFile: false, logLevel: 'error', define: { __AF_DEMO__: 'false', __AF_STORE__: '"steam"' },
    plugins: [{
      name: 'expansion', enforce: 'pre',
      resolveId: (id) => (id.endsWith('expanded-entry') ? ENTRY : null),
      load: (id) => (id === ENTRY ? modules.map((f) => `export * from ${JSON.stringify(path.join(root, `${f}.ts`))}`).join('\n') : null),
      transform: (code, id) => { const e = Object.entries(edits).find(([f]) => id.replaceAll('\\', '/').endsWith(`/${f}`)); return e ? { code: e[1](code), map: null } : null },
    }],
    build: { outDir: out, emptyOutDir: true, minify: false, target: 'node20', rollupOptions: { external: /^node:/ }, lib: { entry: 'expanded-entry', formats: ['es'], fileName: () => 'expanded.mjs' } },
  })
  const like = Object.fromEntries([...NEWCOMERS.map((id) => [id, 'triceratops']), ...NEW_ISLES.map((b) => [b, 'ochre_dunes'])])
  for (const [id, twin] of Object.entries(like)) Object.defineProperty(Object.prototype, id, {
    configurable: true,
    get() { return this[twin] },
    set(value) { Object.defineProperty(this, id, { value, writable: true, enumerable: true, configurable: true }) },
  })
  const undo = () => { for (const id of Object.keys(like)) delete Object.prototype[id] }
  try {
    return { x: await import(pathToFileURL(path.join(out, 'expanded.mjs')).href), newcomers: NEWCOMERS, isles: NEW_ISLES, undo }
  } catch (e) {
    undo()
    throw e
  }
}
