import { lstatSync, realpathSync } from 'fs'
import { dirname, isAbsolute, relative, resolve, sep } from 'path'

import { removeSync } from 'fs-extra/esm'

const isOutside = (rel: string) => rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)

/** シンボリックリンクを辿らずに存在確認する（リンク切れのシンボリックリンクも存在とみなす） */
const lexists = (path: string) => {
  try {
    lstatSync(path)
    return true
  } catch {
    return false
  }
}

/** `path` 自身または祖先のうち、実在する最も深いものを返す */
const getDeepestExisting = (path: string) => {
  let current = path
  while (!lexists(current)) {
    const parent = dirname(current)
    if (parent === current) {
      break
    }
    current = parent
  }
  return current
}

/**
 * `prefix` 配下の `dir` を絶対パスに解決する。
 * `dir` が空文字・`prefix` 自身・`prefix` の外を指す場合は例外を投げる。
 *
 * 字句的な判定に加え、`dir` の親ディレクトリのうち実在する最も深い祖先の実パス（シンボリックリンク解決後）が
 * `prefix` の実パス配下にあることも確認する。途中のシンボリックリンクを経由して `prefix` の外を
 * 削除・書き込みすることを防ぐ。`dir` 自身がシンボリックリンクの場合は、削除時にリンク自体だけが削除される。
 */
export const resolveInside = (prefix: string, dir: string) => {
  const root = resolve(prefix)
  const path = resolve(root, dir)
  const rel = relative(root, path)
  if (!rel || isOutside(rel)) {
    throw new Error(`Invalid output directory "${dir}": must be a sub directory of "${prefix}"`)
  }
  const realRoot = realpathSync(getDeepestExisting(root))
  const ancestor = getDeepestExisting(dirname(path))
  let realAncestor: string
  try {
    realAncestor = realpathSync(ancestor)
  } catch {
    throw new Error(`Invalid output directory "${dir}": "${ancestor}" is a broken symbolic link`)
  }
  if (isOutside(relative(realRoot, realAncestor))) {
    throw new Error(
      `Invalid output directory "${dir}": "${ancestor}" resolves to "${realAncestor}", outside of "${prefix}"`
    )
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
 * どれか 1 つでも `prefix` の外を指す場合（シンボリックリンク経由を含む）は、何も削除せずに例外を投げる。
 */
export const cleanDirectories = (prefix: string, dirs: string[]) => {
  const paths = getTopLevelDirectories(dirs).map(dir => resolveInside(prefix, dir))
  for (const path of paths) {
    // removeSync はシンボリックリンクを辿らず、リンク自体を削除する
    if (lexists(path)) {
      removeSync(path)
    }
  }
}
