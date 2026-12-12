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
})
