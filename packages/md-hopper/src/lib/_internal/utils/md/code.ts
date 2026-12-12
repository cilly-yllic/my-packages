// リスト内などでインデントされたフェンスも拾う（4 文字以上のインデントはどのみちインデントコードブロック）
const FENCE_OPEN_REG_EXP = /^[ \t]*(`{3,}|~{3,})(.*)$/
const COMMENT_BEGIN = '<!--'
const COMMENT_END_REG_EXP = /--!?>/g
const BLANK_LINE_REG_EXP = /\n[ \t]*\n/g

const MASK_CHAR = ' '

const getLineEnd = (txt: string, from: number) => {
  const index = txt.indexOf('\n', from)
  return index === -1 ? txt.length : index
}

/**
 * 閉じのフェンス行の終端（改行の手前）を返す。閉じがなければ末尾
 */
const getFenceEnd = (txt: string, lineEnd: number, fenceChar: string, fenceLength: number) => {
  const closeReg = new RegExp(`^[ \\t]*${fenceChar === '`' ? '`' : '~'}{${fenceLength},}[ \\t]*\\r?$`)
  let start = lineEnd + 1
  while (start <= txt.length) {
    const end = getLineEnd(txt, start)
    if (closeReg.test(txt.slice(start, end))) {
      return end
    }
    if (end >= txt.length) {
      break
    }
    start = end + 1
  }
  return txt.length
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
      const fence = FENCE_OPEN_REG_EXP.exec(txt.slice(i, lineEnd).replace(/\r$/, ''))
      // バッククォートのフェンスは info string にバッククォートを含められない
      if (fence && !(fence[1][0] === '`' && fence[2].includes('`'))) {
        const end = getFenceEnd(txt, lineEnd, fence[1][0], fence[1].length)
        mask(chars, i, end)
        i = end
        continue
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
