import { readFileSync, statSync } from 'fs'
import { join } from 'path'

import type { GeneratorExecutorSchema } from './schema'

export type GenerateAliasModule = typeof import('my-gadgetry/dev-ops/package-generator/generate-alias')

/**
 * my-gadgetry の `dev-ops/package-generator/generate-alias` を読み込む。
 *
 * my-gadgetry は ESM のみのため、静的 import にせず実行時に動的 import する。
 * Nx はローカルプラグインの executor を `require()` で読み込み、失敗すると swc で変換して再度 `require()` する。
 * 静的 import だと 1 回目の失敗時に ESM の読み込みが途中で残り、再試行時に ERR_REQUIRE_ESM_RACE_CONDITION になる。
 */
export const loadGenerateAlias = (): Promise<GenerateAliasModule> =>
  import('my-gadgetry/dev-ops/package-generator/generate-alias')

/**
 * `excludes` の既定値。my-gadgetry の `DEFAULT_ALIAS_EXCLUDES`（`^_core`, `^_internal`, `\.json$`）に、
 * 型定義・テストを除外するパターンを加えたもの。
 * パターンは `srcDir` からの相対パス（末尾の `.ts` を除去済み）に対して判定される（`foo.d.ts` は `foo.d` になる）。
 */
export const DEFAULT_EXCLUDES: readonly string[] = [
  '^_core',
  '^_internal',
  '\\.json$',
  '\\.d$',
  '\\.(spec|test)$',
  '(^|/)__tests__/',
]

export type NormalizedGeneratorOptions = Required<GeneratorExecutorSchema>

export const normalizeOptions = (
  options: GeneratorExecutorSchema,
  projectName: string
): NormalizedGeneratorOptions => ({
  author: options.author ?? '@cilly',
  name: options.name ?? projectName,
  srcDir: options.srcDir ?? 'src/lib',
  outputDir: options.outputDir ?? 'dist/lib',
  excludes: options.excludes ?? [...DEFAULT_EXCLUDES],
  ignoreDirectory: options.ignoreDirectory ?? 'modules',
  exportedOnly: options.exportedOnly ?? true,
})

const isFile = (path: string) => {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

/**
 * `packageRoot/package.json` の `exports` のキーのうち `./` で始まるものを返す。
 * package.json や `exports` がない、または `exports` が文字列・配列の場合は `undefined`（絞り込まない）。
 */
export const getExportedSubpaths = (packageRoot: string): Set<string> | undefined => {
  let exportsField: unknown
  try {
    exportsField = JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf-8')).exports
  } catch {
    return undefined
  }
  if (!exportsField || typeof exportsField !== 'object' || Array.isArray(exportsField)) {
    return undefined
  }
  return new Set(Object.keys(exportsField).filter(key => key.startsWith('./')))
}

/**
 * エイリアス用 package.json を生成するエントリ（`srcDir` からの相対パス、`.ts` なし）を返す。
 *
 * 1. `getAliases(packageRoot/srcDir, excludes)` で列挙する。
 * 2. TypeScript のモジュール（`<entry>.ts` が実在するファイル）だけを残す。`firestore.rules` や `README.md` は除外される。
 * 3. `exportedOnly` の場合、出力ディレクトリ（`ignoreDirectory` を除いたパス）が package.json の `exports` の
 *    サブパスにあるものだけを残す。
 */
export const resolveAliases = (
  lib: Pick<GenerateAliasModule, 'getAliases' | 'getAliasManifests'>,
  packageRoot: string,
  options: NormalizedGeneratorOptions
): string[] => {
  const srcPath = join(packageRoot, options.srcDir)
  const aliases = lib.getAliases(srcPath, options.excludes).filter(alias => isFile(join(srcPath, `${alias}.ts`)))
  if (!options.exportedOnly) {
    return aliases
  }
  const exported = getExportedSubpaths(packageRoot)
  if (!exported) {
    return aliases
  }
  const manifests = lib.getAliasManifests(
    options.author,
    options.name,
    options.outputDir,
    aliases,
    options.ignoreDirectory
  )
  return aliases.filter((_, i) => exported.has(`./${manifests[i].outputPath}`))
}
