import { parsePack, PACK_ERRORS, type Pack, type PackCrest, type PackError, type PackTheme, type PackUniform } from './PackSchema'
import { PACK } from '../config'

/** Lo que llega de cada archivo de `packs/`: su texto o por qué no se pudo leer. */
export interface PackFile {
  readonly file: string
  readonly text: string | null
  readonly error: string | null
  readonly at: string
}

export interface PackIssue {
  readonly file: string
  readonly error: PackError
  readonly at: string
}

/**
 * (L5·10) Los paquetes cargados, y de dónde sale cada pieza elegida. Si un paquete desaparece, su elección se conserva en la
 * partida y se ve la de serie; al volver a ponerlo, todo sigue como estaba.
 */
export class PackRegistry {
  packs: readonly Pack[] = []
  issues: readonly PackIssue[] = []
  /** Sube con cada carga: las listas de la Tableta saben que tienen que rehacerse. */
  rev = 0
  private readonly themes = new Map<string, PackTheme>()
  private readonly crests = new Map<string, PackCrest>()
  private readonly uniforms = new Map<string, number>()
  /** Uniformes vistos en esta sesión: un número nunca cambia de colores, así que lo ya dibujado con él sigue valiendo. */
  readonly looks: PackUniform[] = []

  load(files: readonly PackFile[]): void {
    const packs: Pack[] = []
    const issues: PackIssue[] = []
    for (const f of files.slice(0, PACK.maxFiles)) {
      if (f.text === null) {
        issues.push({ file: f.file, error: PACK_ERRORS.find((e) => e === f.error) ?? 'read', at: f.at })
        continue
      }
      const r = parsePack(f.text)
      if (!r.ok) issues.push({ file: f.file, error: r.error, at: r.at })
      else if (packs.some((p) => p.id === r.pack.id)) issues.push({ file: f.file, error: 'repeated', at: 'id' })
      else packs.push(r.pack)
    }
    this.packs = packs
    this.issues = issues
    this.rev++
    this.themes.clear()
    this.crests.clear()
    this.uniforms.clear()
    for (const p of packs) {
      for (const t of p.themes) this.themes.set(`${p.id}/${t.id}`, t)
      for (const c of p.crests) this.crests.set(`${p.id}/${c.id}`, c)
      for (const u of p.uniforms) {
        let n = this.looks.findIndex((q) => q.main === u.main && q.shadow === u.shadow && q.light === u.light)
        if (n < 0) n = this.looks.push(u) - 1
        this.uniforms.set(`${p.id}/${u.id}`, n)
      }
    }
  }

  theme(key: string): PackTheme | null {
    return this.themes.get(key) ?? null
  }

  crest(key: string): PackCrest | null {
    return this.crests.get(key) ?? null
  }

  /** Número del uniforme en `looks`, o −1 si su paquete no está. */
  uniform(key: string): number {
    return this.uniforms.get(key) ?? -1
  }
}
