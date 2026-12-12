import { isAbsolute, relative, resolve, sep } from 'path'

import { pathExistsSync, removeSync } from 'fs-extra/esm'

/**
 * `prefix` 配下の `dir` を絶対パスに解決する。
 * `dir` が空文字・`prefix` 自身・`prefix` の外を指す場合は例外を投げる。
 */
export const resolveInside = (prefix: string, dir: string) => {
  const root = resolve(prefix)
  const path = resolve(root, dir)
  const rel = relative(root, path)
  if (!rel || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    throw new Error(`Invalid output directory "${dir}": must be a sub directory of "${prefix}"`)
  }
  return path
}

/**
 * `dirs` から重複と、他の要素の配下にあるものを除いた最小集合を返す（区切りは `/` に正規化）。
 */
export const getTopLevelDirectories = (dirs: string[]) => {
  const unique = [
    ...new Set(
      dirs.map(dir =>
        dir
          .split(/[\\/]+/)
          .filter(Boolean)
          .join('/')
      )
    ),
  ]
  return unique.filter(dir => !unique.some(other => other !== dir && dir.startsWith(`${other}/`)))
}

/**
 * `prefix` 配下の `dirs` を削除する。各ディレクトリは 1 度だけ削除され、
 * 祖先ディレクトリが含まれている場合は祖先の削除にまとめられる。
 * どれか 1 つでも `prefix` の外を指す場合は、何も削除せずに例外を投げる。
 */
export const cleanDirectories = (prefix: string, dirs: string[]) => {
  const paths = getTopLevelDirectories(dirs).map(dir => resolveInside(prefix, dir))
  for (const path of paths) {
    if (pathExistsSync(path)) {
      removeSync(path)
    }
  }
}
