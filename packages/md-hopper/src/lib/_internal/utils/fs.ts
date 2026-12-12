import { statSync, existsSync, readdirSync, realpathSync } from 'fs'
import { join, relative, sep } from 'path'

import { minimatch } from 'minimatch'

export const isDirectory = (path: string) => {
  if (!existsSync(path)) {
    throw new Error('not exists')
  }
  return statSync(path).isDirectory()
}

export interface MdFilesOptions {
  // 絶対パスに対する minimatch パターン
  include?: string[]
  // 絶対パスに対する minimatch パターン。ディレクトリに当たればその配下は辿らない
  exclude?: string[]
  // 1 = 起点ディレクトリ直下のみ。0 / 未指定は無制限
  depth?: number
  // 起点ディレクトリからの相対パスに `.` で始まるセグメントがあれば除外する
  skipHidden?: boolean
}

// skip-hidden: false のときに `.github` などにもパターンが当たるよう dot: true で照合する（true のときは隠しファイルを先に除外済み）
const tryFs = <T>(fn: () => T): T | undefined => {
  try {
    return fn()
  } catch {
    return undefined
  }
}

const isMatch = (path: string, patterns: string[]) => patterns.some(pattern => minimatch(path, pattern, { dot: true }))

/**
 * `rootDir` 配下から `filenames` のファイルを集める。
 * `node_modules` と（skipHidden のとき）`.` で始まるファイル・ディレクトリは、起点からの相対パスで判定する。
 * そのため起点より上の階層（例: `~/.config/project`）に `.` で始まるディレクトリがあっても影響しない。
 */
export const getAllMdFiles = (filenames: string[], rootDir: string, options: MdFilesOptions = {}) => {
  const { include = [], exclude = [], depth = 0, skipHidden = true } = options
  const files: string[] = []
  // 同じ実体のファイルが別のパス（ディレクトリへのシンボリックリンク経由）でも見つかったときは、最初のものだけを使う
  const realFiles = new Set<string>()
  // シンボリックリンクの循環を防ぐため、いま辿っている祖先ディレクトリの実体パスを記録する。
  // 循環でない別名（`alias` → `docs` など）は通常どおり辿る
  const ancestors = new Set<string>()
  const walk = (dir: string) => {
    // 読めないディレクトリ（権限がない・途中で消えたなど）は飛ばし、走査全体は止めない
    const real = tryFs(() => realpathSync(dir))
    if (!real || ancestors.has(real)) {
      return
    }
    ancestors.add(real)
    walkEntries(dir)
    ancestors.delete(real)
  }
  const walkEntries = (dir: string) => {
    for (const name of tryFs(() => readdirSync(dir)) || []) {
      const path = `${dir}/${name}`
      if (name === 'node_modules' || (skipHidden && name.startsWith('.'))) {
        continue
      }
      if (isMatch(path, exclude)) {
        continue
      }
      if (depth >= 1 && relative(rootDir, path).split(sep).length > depth) {
        continue
      }
      // リンク先のないシンボリックリンクなど stat できないエントリは飛ばす
      const stat = tryFs(() => statSync(path))
      if (!stat) {
        continue
      }
      if (stat.isDirectory()) {
        walk(path)
        continue
      }
      if (!stat.isFile()) {
        continue
      }
      if (include.length > 0 && !isMatch(path, include)) {
        continue
      }
      if (!filenames.some(filename => path.endsWith(`/${filename}`))) {
        continue
      }
      const realFile = tryFs(() => realpathSync(path))
      if (!realFile || realFiles.has(realFile)) {
        continue
      }
      realFiles.add(realFile)
      files.push(path)
    }
  }
  walk(join(rootDir))
  return files
}
