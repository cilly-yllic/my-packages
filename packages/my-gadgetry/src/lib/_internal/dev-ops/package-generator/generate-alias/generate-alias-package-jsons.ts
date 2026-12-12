import { join } from 'path'

import { getAliases } from './get-aliases.js'
import { type AliasManifest, writePackageJson } from './write-package-json.js'

export interface GenerateAliasPackageJsonsOptions {
  /** パッケージのルートディレクトリ（絶対パス、または cwd からの相対パス）。ワークスペースルートとの結合は呼び出し側で行う */
  packageRoot: string
  /** 生成される `name` のスコープ。例: `'@cilly'` */
  author: string
  /** 生成される `name` に使うパッケージ名 */
  name: string
  /** `packageRoot` からのソースディレクトリ。既定値: `'src/lib'` */
  srcDir?: string
  /** `packageRoot` からのビルド出力ディレクトリ。既定値: `'dist/lib'` */
  outputDir?: string
  /** `getAliases` に渡す除外パターン（正規表現の文字列）。既定値: `DEFAULT_ALIAS_EXCLUDES` */
  excludes?: string[]
  /** 出力ディレクトリから取り除くパスセグメント。既定値: `'modules'` */
  ignoreDirectory?: string
}

export const DEFAULT_ALIAS_EXCLUDES: readonly string[] = ['^_core', '^_internal', '\\.json$']

/**
 * `getAliases(join(packageRoot, srcDir), excludes)` の結果を
 * `writePackageJson(packageRoot, author, name, outputDir, aliases, ignoreDirectory)` に渡す。
 */
export const generateAliasPackageJsons = ({
  packageRoot,
  author,
  name,
  srcDir = 'src/lib',
  outputDir = 'dist/lib',
  excludes = [...DEFAULT_ALIAS_EXCLUDES],
  ignoreDirectory = 'modules',
}: GenerateAliasPackageJsonsOptions): AliasManifest[] => {
  const aliases = getAliases(join(packageRoot, srcDir), excludes)
  return writePackageJson(packageRoot, author, name, outputDir, aliases, ignoreDirectory)
}
