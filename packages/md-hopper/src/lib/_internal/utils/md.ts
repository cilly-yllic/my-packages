import { readFileSync } from 'fs'
import { dirname } from 'path'

import {
  MdAttributes,
  Detail,
  LinkNextLineProperties,
  EndLinksProperties,
  PROPERTIES,
  LINK_NAME_PREFIX,
  COMMENT_REG_EXP,
  PARAM_SEPARATOR,
  MD_HOPPER_COMMENT_PREFIX,
  MD_HOPPER_COMMENT_PREFIX_REG_EXP,
  BEGIN_COMMENT,
  END_COMMENT,
  END_COMMENT_PATTERN,
  getParamExp,
} from '~types/md.js'

import { parseBoolean, parseFields, parseValue } from './fields.js'
import { maskCode } from './md/code.js'
import { replaceLineToLink } from './md/line.js'
import { getRelative } from './path.js'

const DIRECTIVE_PREFIX = `${BEGIN_COMMENT} ${MD_HOPPER_COMMENT_PREFIX}${PARAM_SEPARATOR} `

const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * directive の値を返す。コードブロック・インラインコードの中の directive は無視する
 */
export const getParam = (txt: string, key: string) => {
  const reg = new RegExp(
    `${BEGIN_COMMENT}\\s*${MD_HOPPER_COMMENT_PREFIX}\\s*${PARAM_SEPARATOR}\\s*${escapeRegExp(key)}\\s*${PARAM_SEPARATOR}(.*?)${END_COMMENT_PATTERN}`,
    'sd'
  )
  const match = reg.exec(maskCode(txt))
  if (!match || !match.indices || !match.indices[1]) {
    return ''
  }
  const [start, end] = match.indices[1]
  return txt.slice(start, end)
}

export const getParamComment = (param: string, value: string) =>
  `${BEGIN_COMMENT} ${MD_HOPPER_COMMENT_PREFIX}${PARAM_SEPARATOR} ${param}${PARAM_SEPARATOR} ${value} ${END_COMMENT}`
export const getKeyValues = (keyValues: Record<string, string | number | boolean>) => {
  const arr = Object.entries(keyValues)
  const txt = arr.map(([key, value]) => `${key}${PARAM_SEPARATOR} ${value}`).join('\n')
  const prefixSuffix = arr.length >= 2 ? '\n' : ''
  return `${prefixSuffix}${txt}${prefixSuffix}`
}
type CommentParams = Record<string, string | number | boolean>
export const getParamsComment = <T extends CommentParams = CommentParams>(keyValues: T) =>
  `${BEGIN_COMMENT} ${MD_HOPPER_COMMENT_PREFIX}${PARAM_SEPARATOR} ${getKeyValues(keyValues)} ${END_COMMENT}`

/**
 * directive を取り除く。コードブロック・インラインコードの中の directive は残す
 */
export const removeParam = (md: string, param: string) => {
  const matches = [...maskCode(md).matchAll(getParamExp(param))]
  let result = md
  for (const match of matches.reverse()) {
    const start = match.index as number
    result = `${result.slice(0, start)}${result.slice(start + match[0].length)}`
  }
  return result
}

/**
 * md-hopper が生成するリンク一覧・定義（BEGIN_LINKS / BEGIN_DEFINE_LINKS から次の directive まで）を取り除く。
 * directive はコードを考慮して探すので、コード例の中の BEGIN_LINKS では何も消さない
 */
const removeGeneratedBlocks = (txt: string) => {
  const [head, ...sections] = splitSections(txt)
  return [
    head,
    ...sections.map(raw => {
      const section = parseSection(raw)
      return section.property === PROPERTIES.BEGIN_LINKS || section.property === PROPERTIES.BEGIN_DEFINE_LINKS
        ? section.header
        : raw
    }),
  ].join(DIRECTIVE_PREFIX)
}

/**
 * HTML コメントを取り除く。コードの中の `<!--` はコメントとして扱わない。
 * 元の文字列と、同じ位置をマスクした文字列の両方を返す
 */
const removeComments = (txt: string) => {
  const masked = maskCode(txt)
  let md = txt
  let mdMasked = masked
  for (const match of [...masked.matchAll(COMMENT_REG_EXP)].reverse()) {
    const start = match.index as number
    const end = start + match[0].length
    md = `${md.slice(0, start)}${md.slice(end)}`
    mdMasked = `${mdMasked.slice(0, start)}${mdMasked.slice(end)}`
  }
  return { md, masked: mdMasked }
}

const HEADING_REG_EXP = /^#+\s*./

export const getTitle = (txt: string) => {
  const title = parseValue(getParam(txt, 'TITLE'))
  if (title) {
    return title
  }
  // 見出しがないファイルで、md-hopper が生成したリンク一覧・定義をタイトルに使わない
  const { md, masked } = removeComments(removeGeneratedBlocks(txt))
  const lines = md.split('\n')
  const maskedLines = masked.split('\n')
  // 見出し・最初の行はコードの外から探す（マスク後の行で判定し、元の行を使う）
  let index = maskedLines.findIndex(line => HEADING_REG_EXP.test(line))
  let str: string
  if (index !== -1) {
    str = lines[index].trim().replace(/^\s*#+\s*(.+)$/, '$1')
  } else {
    index = maskedLines.findIndex(line => line.trim().length)
    str = index === -1 ? '' : lines[index].trim()
  }
  return str.replace(/[[\]():]/g, '')
}

// リンクテキスト・参照名の中で意味を持つ `\` `[` `]` をエスケープする
const escapeBrackets = (str: string) => str.replace(/[\\[\]]/g, '\\$&')

/**
 * 参照定義の宛先にする相対パスを、CommonMark のリンク先として有効な形にする。
 * 空白・制御文字・`<` `>` `(` `)` と、URL として別の意味になる `%` `#` `?` `\` をパーセントエンコードする
 */
export const encodeDestination = (url: string) =>
  // eslint-disable-next-line no-control-regex
  url.replace(/[\s\x00-\x1f\x7f<>()%#?\\]/g, c =>
    [...new TextEncoder().encode(c)].map(byte => `%${byte.toString(16).toUpperCase().padStart(2, '0')}`).join('')
  )

// 参照定義のタイトル（`'...'`）の中で意味を持つ `\` `'` をエスケープする
const escapeTitle = (str: string) => str.replace(/[\\']/g, '\\$&')

type DefineLinkName = `${typeof LINK_NAME_PREFIX}${string}`
const getLinkName = (id: string): DefineLinkName => `${LINK_NAME_PREFIX}${escapeBrackets(id)}`
const getLink = (id: string, title: string) => `[${escapeBrackets(title)}][${getLinkName(id)}]`
const getLinksByDetails = (details: Detail[]): string[] => details.map(d => getLink(d.id, d.title))

type DefineLinkKey = `[${DefineLinkName}]${typeof PARAM_SEPARATOR}`
type DefineLinkBase = `${DefineLinkKey} ${string}`
type DefineLink = DefineLinkBase | `${DefineLinkBase} '${string}'`
const getDefineLink = (id: string, url: string, title: string): DefineLink =>
  `[${getLinkName(id)}]: ${encodeDestination(url)}${title ? ` '${escapeTitle(title)}'` : ''}`

// 行内の最初のリンク（`[text](url)` / `[text][ref]`）。画像（`![alt](src)`）は除き、リンクテキスト内の 1 段のネスト（バッジなど）は許す
const INLINE_LINK_REG_EXP = /(?<!!)\[((?:[^[\]]|\[[^[\]]*\])*)\](?:\((?:[^()]|\([^()]*\))*\)|\[[^[\]]*\])/

/**
 * LINK_NEXT_LINE の対象行をリンクにする
 */
export const replaceToLink = (txt: string, inline: boolean, detail: Pick<Detail, 'id' | 'title'>) => {
  const linkName = getLinkName(detail.id)
  if (txt.includes(`][${linkName}]`)) {
    return txt
  }
  // インラインコードの中のリンク例（`[text](url)`）は既存のリンクとして扱わない。
  // マスクした部分（コード）にまたがる一致もリンクではないので飛ばす
  const masked = maskCode(txt)
  const match = [...masked.matchAll(new RegExp(INLINE_LINK_REG_EXP.source, 'g'))].find(
    m => txt.slice(m.index, m.index + m[0].length) === m[0]
  )
  if (match) {
    const start = match.index
    const end = start + match[0].length
    // マスク後も長さは同じなので、位置から元の文字列のリンクテキストを取り出す
    const text = txt.slice(start + 1, start + 1 + match[1].length)
    // 既存のリンクだけを差し替え、前後の文字はそのまま残す
    return `${txt.slice(0, start)}[${text}][${linkName}]${txt.slice(end)}
${DIRECTIVE_PREFIX}${PROPERTIES.BEFORE_GENERATE_LINK} (${new Date().toLocaleString()})${PARAM_SEPARATOR} ${txt.replace(/--!?>/g, m => m.replace('--', '- -'))} ${END_COMMENT}
`
  }
  if (inline) {
    return replaceLineToLink(txt, linkName)
  } else {
    return `${getLink(detail.id, detail.title)}
${txt}
`
  }
}

const findLinkTarget = (path: string, id: string | undefined, details: Detail[]) => {
  if (!id) {
    return undefined
  }
  return details.find(d => d.path !== path && d.id === id)
}

/**
 * directive の真偽値フィールドを読む。未指定・空は false、解釈できない値はエラーにする（typo を黙って false にしない）
 */
const getBooleanField = (fields: Record<string, string>, key: string, where: string) => {
  const value = fields[key]
  if (value === undefined || value === '') {
    return false
  }
  const bool = parseBoolean(value)
  if (bool === undefined) {
    throw new Error(`invalid value in ${where}: ${key}: ${value} (expected true or false)`)
  }
  return bool
}

export const getLinkNextLineProperties = (
  fields: Record<string, string>,
  where = PROPERTIES.LINK_NEXT_LINE
): LinkNextLineProperties => ({
  id: fields.id || '',
  inline: getBooleanField(fields, 'inline', where),
})

const getLinkContent = (path: string, content: string, { id, inline }: LinkNextLineProperties, details: Detail[]) => {
  const data = findLinkTarget(path, id, details)
  if (!data) {
    return content
  }
  const splits = content.split('\n')
  const lines = []
  let firstLine = false
  for (const split of splits) {
    if (split.trim().length && !firstLine) {
      firstLine = true
      lines.push(replaceToLink(split, inline, data))
      continue
    }
    lines.push(split)
  }
  return lines.join('\n')
}

const LINKS_PROPERTY_KEYS = ['all', 'linked', 'child', 'grandChild', 'parallel'] as const

export const getEndLinksProperties = (
  fields: Record<string, string>,
  where = PROPERTIES.BEGIN_LINKS
): EndLinksProperties =>
  LINKS_PROPERTY_KEYS.reduce((acc, key) => {
    acc[key] = getBooleanField(fields, key, where)
    return acc
  }, {} as EndLinksProperties)

const getRelateDetails = (details: Detail[], list: string[]) => details.filter(d => list.includes(d.path))

const push = (list: any[], stack: any[] = []) => {
  for (const data of list) {
    stack.push(data)
  }
}

const getLinksByProperties = (detail: Detail, properties: EndLinksProperties, details: Detail[]) => {
  if (properties.all) {
    return details.filter(d => d.path !== detail.path)
  }
  const links: Detail[] = []
  if (properties.parallel) {
    push(getRelateDetails(details, detail.parallels), links)
  }
  if (properties.child) {
    push(getRelateDetails(details, detail.children), links)
  }
  if (properties.grandChild) {
    push(getRelateDetails(details, detail.grandchildren), links)
  }
  return links
}

// 前後に空行を置き、Markdown のブロックとして独立させる（prettier などで整形しても変わらない形）
const getBlockContent = (lines: string[]) => (lines.length ? `\n\n${lines.join('\n')}\n\n` : '\n\n')

const getLinksContent = (properties: EndLinksProperties, linksDetails: Detail[], lineLinkDetails: Detail[]) => {
  let list: Detail[] = linksDetails
  if (!properties.linked) {
    list = linksDetails.filter(d => lineLinkDetails.every(lineLinkDetail => lineLinkDetail.path !== d.path))
  }
  return getBlockContent(getLinksByDetails(list).map(link => `- ${link}`))
}

interface DefineMap {
  [path: string]: DefineLink
}

const setDefineLinks = (currentDir: string, details: Detail[], defineMap: DefineMap = {}) => {
  for (const { id, title, outputPath } of details) {
    let url = getRelative(currentDir, outputPath)
    if (!/^\.*\//.test(url)) {
      url = `./${url}`
    }
    defineMap[outputPath] = getDefineLink(id, url, title)
  }
}

const getDefineLinksContent = (dir: string, linksDetails: Detail[], lineLinkDetails: Detail[]) => {
  const defineMap: DefineMap = {}
  setDefineLinks(dir, linksDetails, defineMap)
  setDefineLinks(dir, lineLinkDetails, defineMap)
  return getBlockContent(Object.values(defineMap))
}

const getMarkerComment = (property: string) => `${DIRECTIVE_PREFIX}${property}${PARAM_SEPARATOR} ${END_COMMENT}`

interface Section {
  property: string
  // `PROPERTY: ... -->` までの部分（そのまま残す）
  header: string
  fields: Record<string, string>
  content: string
  raw: string
}

/**
 * md を `<!-- MD_HOPPER: ` ごとに分割する。コードブロック・インラインコードの中の directive では分割しない。
 * 戻り値の先頭は最初の directive より前の文字列
 */
export const splitSections = (md: string) => {
  const reg = new RegExp(MD_HOPPER_COMMENT_PREFIX_REG_EXP.source, 'g')
  const sections: string[] = []
  let last = 0
  for (const match of maskCode(md).matchAll(reg)) {
    sections.push(md.slice(last, match.index))
    last = (match.index as number) + match[0].length
  }
  sections.push(md.slice(last))
  return sections
}

const END_COMMENT_REG_EXP = new RegExp(END_COMMENT_PATTERN, 'g')

const parseSection = (raw: string): Section => {
  const separatorIndex = raw.indexOf(PARAM_SEPARATOR)
  END_COMMENT_REG_EXP.lastIndex = separatorIndex + 1
  const end = separatorIndex === -1 ? null : END_COMMENT_REG_EXP.exec(raw)
  if (!end) {
    return { property: '', header: raw, fields: {}, content: '', raw }
  }
  const header = raw.slice(0, end.index + end[0].length)
  return {
    property: raw.slice(0, separatorIndex).trim(),
    header,
    fields: parseFields(raw.slice(separatorIndex + 1, end.index)),
    content: raw.slice(header.length),
    raw,
  }
}

const uniqueDetails = (list: Detail[]) => list.filter((d, i) => list.findIndex(l => l.path === d.path) === i)

/**
 * md の LINK_NEXT_LINE / BEGIN_LINKS / BEGIN_DEFINE_LINKS を書き換えた結果を返す
 */
export const replaceContent = (md: string, detail: Detail, details: Detail[]) => {
  const [head, ...rawSections] = splitSections(md)
  const sections = rawSections.map(parseSection)

  const lineLinksDetails: Detail[] = []
  const blockLinksDetails: Detail[][] = []
  for (const section of sections) {
    switch (section.property) {
      case PROPERTIES.LINK_NEXT_LINE: {
        const data = findLinkTarget(detail.path, section.fields.id, details)
        if (data) {
          lineLinksDetails.push(data)
        }
        break
      }
      case PROPERTIES.BEGIN_LINKS:
        // BEGIN_LINKS ごとに、そのブロック自身の条件で選ぶ
        blockLinksDetails.push(
          getLinksByProperties(
            detail,
            getEndLinksProperties(section.fields, `${detail.path} ${section.property}`),
            details
          )
        )
        break
    }
  }
  const linksDetails = uniqueDetails(blockLinksDetails.flat())
  // OUTPUT で別のディレクトリに書き出す場合もあるので、リンク先は出力先のディレクトリから計算する
  const defineLinksContent = getDefineLinksContent(dirname(detail.outputPath), linksDetails, lineLinksDetails)

  const results: string[] = [head]
  let blockIndex = 0
  sections.forEach((section, i) => {
    const next = sections[i + 1]
    switch (section.property) {
      case PROPERTIES.LINK_NEXT_LINE: {
        const content = getLinkContent(
          detail.path,
          section.content,
          getLinkNextLineProperties(section.fields, `${detail.path} ${section.property}`),
          details
        )
        results.push(`${section.header}${content}`)
        break
      }
      case PROPERTIES.BEGIN_LINKS: {
        const content = getLinksContent(
          getEndLinksProperties(section.fields, `${detail.path} ${section.property}`),
          blockLinksDetails[blockIndex++],
          lineLinksDetails
        )
        const end = next?.property === PROPERTIES.END_LINKS ? '' : `${getMarkerComment(PROPERTIES.END_LINKS)}\n`
        results.push(`${section.header}${content}${end}`)
        break
      }
      case PROPERTIES.BEGIN_DEFINE_LINKS: {
        const end =
          next?.property === PROPERTIES.END_DEFINE_LINKS ? '' : `${getMarkerComment(PROPERTIES.END_DEFINE_LINKS)}\n`
        results.push(`${section.header}${defineLinksContent}${end}`)
        break
      }
      default:
        results.push(section.raw)
        break
    }
  })
  if (!sections.some(({ property }) => property === PROPERTIES.BEGIN_DEFINE_LINKS)) {
    // 末尾に追記するときは、直前の文字と同じ行にならないよう空行を挟む
    const last = results.length - 1
    if (results[last].length && !results[last].endsWith('\n')) {
      results[last] += '\n'
    }
    if (results[last].length && !results[last].endsWith('\n\n')) {
      results[last] += '\n'
    }
    results.push(
      `${PROPERTIES.BEGIN_DEFINE_LINKS}${PARAM_SEPARATOR} ${END_COMMENT}${defineLinksContent}${getMarkerComment(
        PROPERTIES.END_DEFINE_LINKS
      )}\n`
    )
  }
  return results.join(DIRECTIVE_PREFIX)
}

export const replace = (detail: Detail, details: Detail[]) => {
  const md = readFileSync(detail.path, 'utf-8')
  return replaceContent(md, detail, details)
}

/**
 * ID / TITLE / OUTPUT / LOCK を読む。LOCK が真偽値として解釈できなければエラーにする（`where` はメッセージ用のファイルパス）
 */
export const getLinkedMdDetail = (md: string, where = 'file'): MdAttributes => {
  const id = parseValue(getParam(md, 'ID'))
  const lock = getBooleanField({ LOCK: parseValue(getParam(md, 'LOCK')) }, 'LOCK', where)
  const output = parseValue(getParam(md, 'OUTPUT'))
  return {
    id,
    lock,
    title: (getTitle(md) || id).trim(),
    output,
  }
}
