import { statSync, existsSync, readdirSync } from 'fs'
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

const isMatch = (path: string, patterns: string[]) => patterns.some(pattern => minimatch(path, pattern))

/**
 * `rootDir` 配下から `filenames` のファイルを集める。
 * `node_modules` と（skipHidden のとき）`.` で始まるファイル・ディレクトリは、起点からの相対パスで判定する。
 * そのため起点より上の階層（例: `~/.config/project`）に `.` で始まるディレクトリがあっても影響しない。
 */
export const getAllMdFiles = (filenames: string[], rootDir: string, options: MdFilesOptions = {}) => {
  const { include = [], exclude = [], depth = 0, skipHidden = true } = options
  const files: string[] = []
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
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
      if (statSync(path).isDirectory()) {
        walk(path)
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
