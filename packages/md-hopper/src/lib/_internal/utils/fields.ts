import { BRAKE_LINE_REG_EXP, PARAM_SEPARATOR } from '~types/md.js'

// `#` が行頭または空白の直後にあり、その後ろが空白か行末のときだけコメントとみなす（`C#` や `#1` は値の一部として残す）
const COMMENT_REG_EXP = /(^|\s)#(\s.*)?$/

/**
 * 行末の ` # comment` を取り除く
 */
export const stripComment = (line: string) => line.replace(COMMENT_REG_EXP, '').trim()

/**
 * 1 つの値をとる directive（ID / TITLE / OUTPUT / LOCK）の値を読む。
 * 行ごとに ` # comment` を取り除き、残った行を空白 1 つでつなぐ
 */
export const parseValue = (txt: string) =>
  txt
    .split(BRAKE_LINE_REG_EXP)
    .map(stripComment)
    .filter(line => line.length)
    .join(' ')

/**
 * `key: value` を 1 行ずつ並べたテキストを読む。
 * - 区切りは最初の `:` だけ（値に `:` を含められる）
 * - 行末の ` # comment` は取り除く
 * - `:` がない行・キーが空の行は無視する
 */
export const parseFields = (txt: string): Record<string, string> => {
  const fields: Record<string, string> = {}
  for (const rawLine of txt.split(BRAKE_LINE_REG_EXP)) {
    const line = stripComment(rawLine)
    const index = line.indexOf(PARAM_SEPARATOR)
    if (index === -1) {
      continue
    }
    const key = line.slice(0, index).trim()
    if (!key) {
      continue
    }
    fields[key] = line.slice(index + PARAM_SEPARATOR.length).trim()
  }
  return fields
}

const TRUE_VALUES = ['true', 'yes', 'on', '1']
const FALSE_VALUES = ['false', 'no', 'off', '0']

/**
 * 真偽値として解釈する。解釈できない値は undefined を返す（例外は投げない）
 */
export const parseBoolean = (value: unknown): boolean | undefined => {
  if (typeof value === 'boolean') {
    return value
  }
  if (typeof value === 'number') {
    return value === 1 ? true : value === 0 ? false : undefined
  }
  if (typeof value !== 'string') {
    return undefined
  }
  const normalized = stripComment(value).toLowerCase()
  if (TRUE_VALUES.includes(normalized)) {
    return true
  }
  if (FALSE_VALUES.includes(normalized)) {
    return false
  }
  return undefined
}

/**
 * 0 以上の整数として解釈する。解釈できない値は undefined を返す（例外は投げない）
 */
export const parseNonNegativeInteger = (value: unknown): number | undefined => {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 0 ? value : undefined
  }
  if (typeof value !== 'string') {
    return undefined
  }
  const normalized = stripComment(value)
  if (!/^\d+$/.test(normalized)) {
    return undefined
  }
  return Number(normalized)
}

/**
 * カンマ区切りのリスト。前後の空白を取り、空の要素は捨てる
 */
export const parseList = (value: string) =>
  stripComment(value)
    .split(',')
    .map(v => v.trim())
    .filter(v => v.length)
