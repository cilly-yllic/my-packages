import { maskCode } from '../code.js'

const DIRECTIVE = '<!-- MD_HOPPER: ID: x -->'

describe('maskCode', () => {
  it('keeps the length and the line breaks', () => {
    const txt = `a\n\`\`\`\n${DIRECTIVE}\n\`\`\`\nb \`${DIRECTIVE}\` c`
    const masked = maskCode(txt)
    expect(masked.length).toBe(txt.length)
    expect(masked.split('\n').length).toBe(txt.split('\n').length)
  })

  it('masks fenced code blocks', () => {
    for (const fence of ['```', '~~~', '````']) {
      const txt = `before\n${fence}html\n${DIRECTIVE}\n${fence}\nafter ${DIRECTIVE}`
      const masked = maskCode(txt)
      expect(masked).not.toContain(`${DIRECTIVE}\n`)
      expect(masked.startsWith('before\n')).toBe(true)
      expect(masked.endsWith(`after ${DIRECTIVE}`)).toBe(true)
    }
  })

  it('masks an indented fence (e.g. in a list item)', () => {
    const masked = maskCode(`- item\n\n    \`\`\`\n    ${DIRECTIVE}\n    \`\`\`\n`)
    expect(masked).not.toContain('MD_HOPPER')
  })

  it('does not treat an unclosed indented fence as a fence', () => {
    // インデントコードブロックの中の ``` で、後ろの本物の directive を隠さない
    const masked = maskCode(`text\n\n    \`\`\`js\n    code\n\n${DIRECTIVE}\n`)
    expect(masked).toContain(DIRECTIVE)
  })

  it('masks a closed fence inside a tab-indented block', () => {
    expect(maskCode(`- item\n\n\t\`\`\`\n\t${DIRECTIVE}\n\t\`\`\`\n`)).not.toContain('MD_HOPPER')
  })

  it('masks an unclosed fence until the end of the text', () => {
    expect(maskCode(`\`\`\`\n${DIRECTIVE}\n`)).not.toContain('MD_HOPPER')
  })

  it('does not close a fence with a shorter fence', () => {
    expect(maskCode(`\`\`\`\`\n\`\`\`\n${DIRECTIVE}\n\`\`\`\`\n`)).not.toContain('MD_HOPPER')
  })

  it('masks inline code spans', () => {
    expect(maskCode(`a \`${DIRECTIVE}\` b`)).toBe(`a ${' '.repeat(DIRECTIVE.length + 2)} b`)
    expect(maskCode(`a \`\` \`${DIRECTIVE}\` \`\` b`)).not.toContain('MD_HOPPER')
  })

  it('leaves an unmatched backtick alone', () => {
    expect(maskCode(`a \` b\n\n${DIRECTIVE}\n\n\` c`)).toContain(DIRECTIVE)
  })

  it('does not mask real directives, even when they contain backticks or fences', () => {
    const txt = `<!-- MD_HOPPER: BEFORE_GENERATE_LINK: \`x\`\n\`\`\`\n-->\n${DIRECTIVE}`
    expect(maskCode(txt)).toBe(txt)
  })

  describe('blockquotes', () => {
    it('masks fences inside a blockquote', () => {
      for (const prefix of ['> ', '>', ' > ', '> > ', '>> ']) {
        const txt = `${prefix}\`\`\`html\n${prefix}${DIRECTIVE}\n${prefix}\`\`\`\n${DIRECTIVE}`
        const masked = maskCode(txt)
        expect(masked.split('\n')[1]).not.toContain('MD_HOPPER')
        expect(masked.endsWith(DIRECTIVE)).toBe(true)
      }
    })

    it('closes only at the same quote depth', () => {
      // 深い引用の中の閉じフェンスはコードの一部
      const txt = `> \`\`\`\n> > \`\`\`\n> ${DIRECTIVE}\n> \`\`\`\n${DIRECTIVE}`
      const lines = maskCode(txt).split('\n')
      expect(lines[2]).not.toContain('MD_HOPPER')
      expect(lines[4]).toBe(DIRECTIVE)
    })

    it('ends the fence when the blockquote ends', () => {
      const txt = `> \`\`\`\n> code\n\n${DIRECTIVE}`
      expect(maskCode(txt).endsWith(`\n\n${DIRECTIVE}`)).toBe(true)
    })

    it('treats a quoted fence line inside an unquoted fence as code', () => {
      const txt = `\`\`\`\n> \`\`\`\n${DIRECTIVE}\n\`\`\`\n`
      expect(maskCode(txt)).not.toContain('MD_HOPPER')
    })

    it('masks inline code inside a blockquote, but not across a quoted blank line', () => {
      expect(maskCode(`> a \`${DIRECTIVE}\` b`)).not.toContain('MD_HOPPER')
      expect(maskCode(`> a \`b\n> c\` d ${DIRECTIVE}`)).toContain(DIRECTIVE)
      expect(maskCode(`> a \` b\n>\n> ${DIRECTIVE} \``)).toContain(DIRECTIVE)
    })
  })

  describe('fence variants', () => {
    it('masks a fence opened right after a list marker', () => {
      for (const marker of ['- ', '* ', '1. ', '2) ']) {
        const txt = `${marker}\`\`\`\n  ${DIRECTIVE}\n  \`\`\`\n${DIRECTIVE}`
        const lines = maskCode(txt).split('\n')
        expect(lines[1]).not.toContain('MD_HOPPER')
        expect(lines[3]).toBe(DIRECTIVE)
      }
    })

    it('does not close a tilde fence with backticks (and vice versa)', () => {
      expect(maskCode(`~~~\n\`\`\`\n${DIRECTIVE}\n~~~\n`)).not.toContain('MD_HOPPER')
      expect(maskCode(`\`\`\`\n~~~\n${DIRECTIVE}\n\`\`\`\n`)).not.toContain('MD_HOPPER')
    })

    it('closes with a longer fence but not with an info string', () => {
      const txt = `\`\`\`\n\`\`\`js\n${DIRECTIVE}\n\`\`\`\`\`\n${DIRECTIVE}`
      const lines = maskCode(txt).split('\n')
      expect(lines[2]).not.toContain('MD_HOPPER')
      expect(lines[4]).toBe(DIRECTIVE)
    })

    it('handles CRLF line endings', () => {
      const txt = `\`\`\`\r\n${DIRECTIVE}\r\n\`\`\`\r\n${DIRECTIVE}`
      const lines = maskCode(txt).split('\r\n')
      expect(lines[1]).not.toContain('MD_HOPPER')
      expect(lines[3]).toBe(DIRECTIVE)
    })

    it('does not treat a backtick run with backticks in the info string as a fence', () => {
      expect(maskCode(`\`\`\` a \`\`\` ${DIRECTIVE}`)).toContain(DIRECTIVE)
    })
  })
})
