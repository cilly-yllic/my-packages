import { statSync, lstatSync, existsSync, readdirSync } from 'fs'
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

// 走査中に消えたエントリ（ENOENT）だけを飛ばす。権限エラーなどは投げ、不完全な走査結果で書き込まないようにする
const skipIfMissing = <T>(fn: () => T): T | undefined => {
  try {
    return fn()
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return undefined
    }
    throw error
  }
}

// skip-hidden: false のときに `.github` などにもパターンが当たるよう dot: true で照合する（true のときは隠しファイルを先に除外済み）
const isMatch = (path: string, patterns: string[]) => patterns.some(pattern => minimatch(path, pattern, { dot: true }))

/**
 * `rootDir` 配下から `filenames` のファイルを集める。
 * `node_modules` と（skipHidden のとき）`.` で始まるファイル・ディレクトリは、起点からの相対パスで判定する。
 * そのため起点より上の階層（例: `~/.config/project`）に `.` で始まるディレクトリがあっても影響しない。
 */
export const getAllMdFiles = (filenames: string[], rootDir: string, options: MdFilesOptions = {}) => {
  const { include = [], exclude = [], depth = 0, skipHidden = true } = options
  const files: string[] = []
  const walk = (dir: string) => {
    for (const name of skipIfMissing(() => readdirSync(dir)) || []) {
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
      // シンボリックリンクはファイル・ディレクトリとも扱わない（循環や、同じファイルを別のパスで二重に処理するのを避けるため）。
      // 走査中に消えたもの、通常ファイル以外も飛ばす
      const stat = skipIfMissing(() => lstatSync(path))
      if (!stat || stat.isSymbolicLink()) {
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
      if (filenames.some(filename => path.endsWith(`/${filename}`))) {
        files.push(path)
      }
    }
  }
  walk(join(rootDir))
  return files
}
