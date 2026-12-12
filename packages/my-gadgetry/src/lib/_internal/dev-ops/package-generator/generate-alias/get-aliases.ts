import { relative, sep } from 'path'

// 相対パスで import する（modules/dev-ops/package-generator/generate-alias.ts 参照）
import { getAllFiles } from '../../../../_core/fs.js'

/**
 * `path` 配下の全ファイルを再帰的に列挙し、`path` からの相対パス（区切りは `/`、末尾の `.ts` を除去）を返す。
 * `excludes` は正規表現の文字列で、`|` で連結して相対パスに対して判定し、一致したものを除外する。
 * `path` は正規表現として扱わないため、`.` や `+` などを含むパスでも正しく相対パスになる。
 */
export const getAliases = (path: string, excludes: string[]): string[] => {
  const aliases = getAllFiles(path).map(file => relative(path, file).split(sep).join('/').replace(/\.ts$/, ''))
  if (!excludes.length) {
    return aliases
  }
  const excludesExp = new RegExp(excludes.join('|'))
  return aliases.filter(alias => !excludesExp.test(alias))
}
