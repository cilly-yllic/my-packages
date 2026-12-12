import { statSync, readdirSync, readFileSync } from 'fs'
import { relative } from 'path'

import { minimatch } from 'minimatch'
// dev-ops/package-generator/generate-alias から辿られるため相対パスで import する（modules/dev-ops/package-generator/generate-alias.ts 参照）
import { isJson } from './type-check.js'

export interface Options {
  include?: string[]
  exclude?: string[]
  depth?: number
  startDir?: string
}

export const OPTIONS = {
  include: [],
  exclude: [],
  depth: 0,
}

export interface Stacks {
  files: string[]
  depth: number
}

const isMatch = (path: string, patterns: string[]) => {
  return patterns.some(pattern => minimatch(path, pattern))
}

export const getDepth = (path: string) => {
  if (!path) {
    return 0
  }
  let depth = 0
  for (const p of path.replace(/^\.?\/(.*$)/, '$1').split('/')) {
    switch (p) {
      case '..':
        --depth
        break
      default:
        ++depth
        break
    }
  }
  return depth
}

export const isShallow = (from: string, to: string, depth: number) => {
  return getDepth(relative(from, to)) <= depth
}

const _getAllFiles = (dir: string, options: Required<Options>, _files: string[] = []) => {
  const files = readdirSync(dir)
  for (const file of files) {
    const name = `${dir}/${file}`
    if (isMatch(name, options.exclude)) {
      continue
    }
    if (options.depth >= 1 && !isShallow(options.startDir, name, options.depth)) {
      continue
    }
    if (statSync(name).isDirectory()) {
      _getAllFiles(name, options, _files)
    } else {
      if (options.include.length > 0 && !isMatch(name, options.include)) {
        continue
      }
      _files.push(name)
    }
  }
  return _files
}

export const getAllFiles = (startDir: string, _options?: Options) => {
  if (!!_options && 'depth' in _options && typeof _options.depth !== 'undefined' && _options.depth < 1) {
    throw new Error('Invalid depth, must be greater than 0')
  }
  return _getAllFiles(startDir, { ...OPTIONS, ...(_options || {}), startDir })
}

/**
 * JSON ファイルを読み込んでパースする。
 * 内容が `isJson` で `false`（不正な JSON、数値・真偽値・`null`）の場合は `{}` を返す。
 * 配列の JSON は配列のまま返す。
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const readJsonFileSync = <T = any>(path: string, encode: BufferEncoding = 'utf-8'): T => {
  const json = readFileSync(path, encode)
  if (!isJson(json)) {
    return {} as T
  }
  return JSON.parse(json) as T
}
