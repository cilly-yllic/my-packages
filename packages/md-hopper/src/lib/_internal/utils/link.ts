import { readFileSync, existsSync, statSync } from 'fs'
import { join, dirname, relative } from 'path'

import { MdSettings } from '~types/configs/links.js'
import { getParam } from '~utils/md.js'

import { SETTING_FILENAME, DEFAULT_MD_FILENAME } from './configs.js'
import { parseBoolean, parseFields, parseList, parseNonNegativeInteger, stripComment } from './fields.js'
import { getExecDir } from './path.js'

export const DEFAULT_SETTINGS: MdSettings = Object.freeze({
  'skip-hidden': true,
  exclude: [],
  include: [],
  filenames: [DEFAULT_MD_FILENAME],
  // 空 = 読んだファイル自身に書き戻す
  output: '',
  input: '.',
  depth: 0,
})

const invalid = (key: string, value: string, expected: string) =>
  new Error(`invalid CONFIG value: ${key}: ${value} (expected ${expected})`)

/**
 * CONFIG directive の中身を読む。
 * 区切りは最初の `:` だけ、行末の ` # comment` は無視、真偽値・数値として読めない値はエラーにする
 */
export const parse = (txt: string): MdSettings => {
  const settings: MdSettings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS))
  for (const [key, value] of Object.entries(parseFields(txt))) {
    switch (key) {
      case 'skip-hidden': {
        const bool = parseBoolean(value)
        if (bool === undefined) {
          throw invalid(key, value, 'true or false')
        }
        settings[key] = bool
        break
      }
      case 'exclude':
      case 'include':
      case 'filenames':
        settings[key] = parseList(value)
        break
      case 'depth': {
        const num = parseNonNegativeInteger(value)
        if (num === undefined) {
          throw invalid(key, value, 'a number of 0 or more')
        }
        settings[key] = num
        break
      }
      case 'output':
        settings[key] = stripComment(value)
        break
      default:
        break
    }
  }
  if (!settings.filenames.length) {
    settings.filenames = [...DEFAULT_SETTINGS.filenames]
  }
  return settings
}

export interface ResolvedInput {
  // 実行ディレクトリからの相対パス（CONFIG を読むファイル）
  file: string
  // 実行ディレクトリからの相対パス（走査の起点）
  dir: string
}

/**
 * `-i` の値を解決する。ディレクトリが渡されたらその中の README.md を使う
 */
export const resolveInput = (input?: string, execDir = getExecDir()): ResolvedInput => {
  const value = input || SETTING_FILENAME
  const fullPath = join(execDir, value)
  if (!existsSync(fullPath)) {
    throw new Error(`input file not found: ${fullPath}`)
  }
  if (statSync(fullPath).isDirectory()) {
    const file = join(fullPath, SETTING_FILENAME)
    if (!existsSync(file)) {
      throw new Error(`input is a directory without ${SETTING_FILENAME}: ${fullPath} (pass a file path with -i)`)
    }
    return { file: relative(execDir, file), dir: relative(execDir, fullPath) || '.' }
  }
  return { file: relative(execDir, fullPath), dir: relative(execDir, dirname(fullPath)) || '.' }
}

export const getSettings = (inputFilename: string): MdSettings => {
  const { file } = resolveInput(inputFilename)
  const readme = readFileSync(join(getExecDir(), file), 'utf-8')
  return parse(getParam(readme, 'CONFIG'))
}
