// 行頭の引用記号（`>`、入れ子の `> >` や `>>` も）
const QUOTE_PREFIX_REG_EXP = /^(?:[ \t]*>[ \t]?)*/
// フェンスの開始。インデント（リスト内など）やリスト記号の直後に書かれたものも拾う
// （4 文字以上のインデントはどのみちインデントコードブロック）
const FENCE_OPEN_REG_EXP = /^[ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)?(`{3,}|~{3,})(.*)$/
const COMMENT_BEGIN = '<!--'
const COMMENT_END_REG_EXP = /--!?>/g
// 段落の終わり（空行。引用の中では `>` だけの行も空行）
const BLANK_LINE_REG_EXP = /\n(?:[ \t]*>)*[ \t]*\r?\n/g

const MASK_CHAR = ' '

const getLineEnd = (txt: string, from: number) => {
  const index = txt.indexOf('\n', from)
  return index === -1 ? txt.length : index
}

/**
 * 行を引用の深さと、引用記号を除いた残りに分ける
 */
const splitQuote = (line: string) => {
  const prefix = (QUOTE_PREFIX_REG_EXP.exec(line) as RegExpExecArray)[0]
  return {
    depth: prefix.split('>').length - 1,
    rest: line.slice(prefix.length).replace(/\r$/, ''),
  }
}

/**
 * フェンスの終わりの位置を返す。
 * - 同じ引用の深さで、同じ文字・同じ長さ以上の閉じフェンス行があれば、その行の終端（改行の手前）
 * - 先に引用が終わったら（深さが浅い行が来たら）、その行の直前の改行の位置
 * - どちらもなければ末尾
 */
const getFenceEnd = (txt: string, lineEnd: number, fenceChar: string, fenceLength: number, depth: number) => {
  const closeReg = new RegExp(`^[ \\t]*${fenceChar === '`' ? '`' : '~'}{${fenceLength},}[ \\t]*$`)
  let start = lineEnd + 1
  while (start <= txt.length) {
    const end = getLineEnd(txt, start)
    const line = splitQuote(txt.slice(start, end))
    if (line.depth < depth) {
      return { end: start - 1, closed: false }
    }
    if (line.depth === depth && closeReg.test(line.rest)) {
      return { end, closed: true }
    }
    if (end >= txt.length) {
      break
    }
    start = end + 1
  }
  return { end: txt.length, closed: false }
}

// 行頭の空白の幅（タブは 4 として数える）
const getIndentWidth = (line: string) => {
  let width = 0
  for (const char of line) {
    if (char === ' ') {
      width += 1
    } else if (char === '\t') {
      width += 4 - (width % 4)
    } else {
      break
    }
  }
  return width
}

/**
 * `from` 以降で長さ `length` のバッククォート列を探す。空行（段落の終わり）を越えたら見つからない扱い
 */
const findClosingBackticks = (txt: string, from: number, length: number) => {
  BLANK_LINE_REG_EXP.lastIndex = from
  const blank = BLANK_LINE_REG_EXP.exec(txt)
  const limit = blank ? blank.index : txt.length
  let i = from
  while (i < limit) {
    if (txt[i] !== '`') {
      ++i
      continue
    }
    let j = i
    while (j < limit && txt[j] === '`') {
      ++j
    }
    if (j - i === length) {
      return i
    }
    i = j
  }
  return -1
}

const mask = (chars: string[], from: number, to: number) => {
  for (let i = from; i < to; ++i) {
    if (chars[i] !== '\n' && chars[i] !== '\r') {
      chars[i] = MASK_CHAR
    }
  }
}

/**
 * フェンスコードブロックとインラインコードの中身を空白に置き換えた文字列を返す。
 * 長さと改行の位置は元の文字列と同じなので、マスク後の文字列で見つけた位置をそのまま元の文字列に使える。
 * HTML コメント（`<!-- ... -->`）の中はマスクしない（directive 自体を壊さないため）。
 */
export const maskCode = (txt: string) => {
  const chars = txt.split('')
  let i = 0
  while (i < txt.length) {
    const isLineStart = i === 0 || txt[i - 1] === '\n'
    if (isLineStart) {
      const lineEnd = getLineEnd(txt, i)
      const { depth, rest } = splitQuote(txt.slice(i, lineEnd))
      const fence = FENCE_OPEN_REG_EXP.exec(rest)
      // バッククォートのフェンスは info string にバッククォートを含められない
      if (fence && !(fence[1][0] === '`' && fence[2].includes('`'))) {
        const { end, closed } = getFenceEnd(txt, lineEnd, fence[1][0], fence[1].length, depth)
        // 4 文字以上のインデントは、リスト内のフェンスか、インデントコードブロックの中の文字列のどちらか。
        // 閉じフェンスがなければフェンスとはみなさない（インデントコードの中の ``` で文書の残りをマスクしないため）。
        // 閉じフェンスがあれば、どちらの場合も範囲内はコードなのでマスクしてよい
        if (closed || getIndentWidth(rest) < 4) {
          mask(chars, i, end)
          i = end
          continue
        }
      }
    }
    if (txt.startsWith(COMMENT_BEGIN, i)) {
      COMMENT_END_REG_EXP.lastIndex = i + COMMENT_BEGIN.length
      const end = COMMENT_END_REG_EXP.exec(txt)
      i = end ? end.index + end[0].length : txt.length
      continue
    }
    if (txt[i] === '\\') {
      i += 2
      continue
    }
    if (txt[i] === '`') {
      let j = i
      while (j < txt.length && txt[j] === '`') {
        ++j
      }
      const length = j - i
      const close = findClosingBackticks(txt, j, length)
      if (close === -1) {
        i = j
        continue
      }
      mask(chars, i, close + length)
      i = close + length
      continue
    }
    ++i
  }
  return chars.join('')
}
