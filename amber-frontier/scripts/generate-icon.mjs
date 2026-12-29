// Genera el icono de la aplicación con el arte del juego: `build/icon.png` (256 px) y `build/icon.ico` (todos los tamaños de Windows).
// Uso: npm run icon
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { loadKit, root } from './steam-kit.mjs'

const { appIcon, icoFile, ICON_SIZES, png } = await loadKit()
const out = path.join(root, 'build')
mkdirSync(out, { recursive: true })
writeFileSync(path.join(out, 'icon.png'), png(appIcon(256)))
writeFileSync(path.join(out, 'icon.ico'), icoFile(png))
console.log(`build/icon.png y build/icon.ico (${ICON_SIZES.join(', ')} px)`)
