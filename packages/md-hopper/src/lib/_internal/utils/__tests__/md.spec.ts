import { Detail } from '../../types/md.js'

import {
  getLinkedMdDetail,
  getParam,
  removeParam,
  replaceContent,
  replaceToLink,
  splitSections,
  getEndLinksProperties,
  getTitle,
} from '../md.js'

const detail = (path: string, id: string, title: string, rel: Partial<Detail> = {}): Detail => {
  const dir = path.replace(/\/[^/]+$/, '')
  return {
    id,
    title,
    lock: false,
    output: path.replace(/^.*\//, ''),
    path,
    dir,
    outputPath: path,
    children: [],
    grandchildren: [],
    parallels: [],
    ...rel,
  }
}

const FENCE = '```'

describe('getParam', () => {
  it('ignores directives in fenced code and inline code', () => {
    const md = `${FENCE}\n<!-- MD_HOPPER: ID: in-code -->\n${FENCE}\n\`<!-- MD_HOPPER: ID: inline -->\`\n<!-- MD_HOPPER: ID: real -->`
    expect(getParam(md, 'ID').trim()).toBe('real')
  })

  it('ignores directives in fenced code inside a blockquote', () => {
    const md = `> ${FENCE}html\n> <!-- MD_HOPPER: ID: quoted -->\n> ${FENCE}\n<!-- MD_HOPPER: ID: real -->`
    expect(getParam(md, 'ID').trim()).toBe('real')
    expect(removeParam(md, 'ID')).toBe(`> ${FENCE}html\n> <!-- MD_HOPPER: ID: quoted -->\n> ${FENCE}\n`)
  })

  it('returns an empty string when missing', () => {
    expect(getParam(`${FENCE}\n<!-- MD_HOPPER: ID: in-code -->\n${FENCE}\n`, 'ID')).toBe('')
  })
})

describe('removeParam', () => {
  it('removes only real directives', () => {
    const code = `${FENCE}html\n<!-- MD_HOPPER: ID: example -->\n${FENCE}\n`
    const inline = 'Use `<!-- MD_HOPPER: ID: x -->` to set it.\n'
    const md = `<!-- MD_HOPPER: ID: real -->\n# Title\n${code}${inline}`
    expect(removeParam(md, 'ID')).toBe(`# Title\n${code}${inline}`)
  })
})

describe('getLinkedMdDetail', () => {
  it('reads attributes with trailing comments', () => {
    const md = [
      '<!-- MD_HOPPER: ID: my-id # comment -->',
      '<!-- MD_HOPPER: OUTPUT: CHANGELOG.md # own file -->',
      '<!-- MD_HOPPER: LOCK: true # locked -->',
      '# Title',
    ].join('\n')
    expect(getLinkedMdDetail(md)).toEqual({ id: 'my-id', lock: true, output: 'CHANGELOG.md', title: 'Title' })
  })

  it('does not throw on an invalid LOCK value', () => {
    expect(getLinkedMdDetail('<!-- MD_HOPPER: LOCK: maybe -->').lock).toBe(false)
  })
})

describe('getTitle', () => {
  it('does not use generated link lists as the title of a file without a heading', () => {
    const md = [
      '<!-- MD_HOPPER: BEGIN_LINKS:\nchild: true\n-->',
      '- [Guide][md_hopper:guide]',
      '<!-- MD_HOPPER: END_LINKS: -->',
      '<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->',
      "[md_hopper:guide]: ./guide/README.md 'Guide'",
      '<!-- MD_HOPPER: END_DEFINE_LINKS: -->',
      '',
    ].join('\n')
    expect(getTitle(md)).toBe('')
    expect(getTitle(`Intro text\n${md}`)).toBe('Intro text')
  })
})

describe('getTitle (code aware)', () => {
  it('does not let a fenced BEGIN_LINKS example swallow the heading', () => {
    const md = [
      `${FENCE}html`,
      '<!-- MD_HOPPER: BEGIN_LINKS:',
      'child: true',
      '-->',
      FENCE,
      '',
      '# Real Title',
      '',
      '<!-- MD_HOPPER: BEGIN_LINKS:\nchild: true\n-->',
      '- [Guide][md_hopper:guide]',
      '<!-- MD_HOPPER: END_LINKS: -->',
      '',
    ].join('\n')
    expect(getTitle(md)).toBe('Real Title')
  })

  it('ignores heading-like lines and comments inside code', () => {
    const md = [`${FENCE}bash`, '# install', 'npm i', FENCE, 'Use `<!--` carefully.', '## Usage', ''].join('\n')
    expect(getTitle(md)).toBe('Usage')
    expect(getTitle([`${FENCE}`, '# not a title', FENCE, 'First paragraph', ''].join('\n'))).toBe('First paragraph')
  })
})

describe('getEndLinksProperties', () => {
  it('reads booleans robustly', () => {
    expect(getEndLinksProperties({ child: 'false # off', parallel: 'yes', all: 'foo' })).toEqual({
      all: false,
      linked: false,
      child: false,
      grandChild: false,
      parallel: true,
    })
  })
})

describe('splitSections', () => {
  it('does not split on directives inside code', () => {
    const md = `a\n${FENCE}\n<!-- MD_HOPPER: BEGIN_LINKS: -->\n${FENCE}\n<!-- MD_HOPPER: ID: x -->\nb`
    expect(splitSections(md)).toEqual([`a\n${FENCE}\n<!-- MD_HOPPER: BEGIN_LINKS: -->\n${FENCE}\n`, 'ID: x -->\nb'])
  })
})

describe('replaceToLink', () => {
  const target = { id: 'b', title: 'B' }

  it('keeps the text before and after an existing link', () => {
    const result = replaceToLink('- See [the docs](./docs/README.md) for details.', true, target)
    expect(result.split('\n')[0]).toBe('- See [the docs][md_hopper:b] for details.')
    expect(result).toContain('BEFORE_GENERATE_LINK')
  })

  it('replaces a reference link and keeps the rest of the heading', () => {
    expect(replaceToLink('### [Table][old] (beta)', true, target).split('\n')[0]).toBe(
      '### [Table][md_hopper:b] (beta)'
    )
  })

  it('is idempotent', () => {
    const line = '- See [the docs][md_hopper:b] for details.'
    expect(replaceToLink(line, true, target)).toBe(line)
  })

  it('wraps the text when there is no link', () => {
    expect(replaceToLink('- Item', true, target)).toBe('- [Item][md_hopper:b]')
    expect(replaceToLink('Paragraph', false, target)).toBe('[B][md_hopper:b]\nParagraph\n')
  })
})

describe('replaceContent', () => {
  const root = detail('/r/README.md', 'root', 'Root', {
    children: ['/r/a/README.md'],
    grandchildren: ['/r/a/b/README.md'],
    parallels: ['/r/CHANGELOG.md'],
  })
  const changelog = detail('/r/CHANGELOG.md', 'changelog', 'Changelog')
  const a = detail('/r/a/README.md', 'a', 'A')
  const b = detail('/r/a/b/README.md', 'b', 'B')
  const details = [root, changelog, a, b]

  it('writes the link list as Markdown list items', () => {
    const md = '# Root\n\n<!-- MD_HOPPER: BEGIN_LINKS:\nchild: true\n-->\n\n<!-- MD_HOPPER: END_LINKS: -->\n'
    expect(replaceContent(md, root, details)).toBe(
      [
        '# Root',
        '',
        '<!-- MD_HOPPER: BEGIN_LINKS:',
        'child: true',
        '-->',
        '',
        '- [A][md_hopper:a]',
        '',
        '<!-- MD_HOPPER: END_LINKS: -->',
        '',
        '<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->',
        '',
        "[md_hopper:a]: ./a/README.md 'A'",
        '',
        '<!-- MD_HOPPER: END_DEFINE_LINKS: -->',
        '',
      ].join('\n')
    )
  })

  it('is idempotent', () => {
    const md = '# Root\n\n<!-- MD_HOPPER: BEGIN_LINKS:\nchild: true\n-->\n<!-- MD_HOPPER: END_LINKS: -->'
    const once = replaceContent(md, root, details)
    expect(replaceContent(once, root, details)).toBe(once)
  })

  it('uses the options of each BEGIN_LINKS block', () => {
    const md = [
      '<!-- MD_HOPPER: BEGIN_LINKS:',
      'parallel: true',
      '-->',
      '<!-- MD_HOPPER: END_LINKS: -->',
      '<!-- MD_HOPPER: BEGIN_LINKS:',
      'grandChild: true # deep',
      '-->',
      '<!-- MD_HOPPER: END_LINKS: -->',
      '',
    ].join('\n')
    const result = replaceContent(md, root, details)
    const [first, second] = result.split('<!-- MD_HOPPER: END_LINKS: -->')
    expect(first).toContain('- [Changelog][md_hopper:changelog]')
    expect(first).not.toContain('md_hopper:b]')
    expect(second).toContain('- [B][md_hopper:b]')
    expect(second).not.toContain('md_hopper:changelog]')
    // 定義はすべてのブロックの分
    expect(result).toContain("[md_hopper:changelog]: ./CHANGELOG.md 'Changelog'")
    expect(result).toContain("[md_hopper:b]: ./a/b/README.md 'B'")
  })

  it('keeps the directive comment as written (including comments)', () => {
    const header = '<!-- MD_HOPPER: BEGIN_LINKS:\nchild: true # direct children only\ngrandChild: false # off\n-->'
    const result = replaceContent(`${header}\n<!-- MD_HOPPER: END_LINKS: -->\n`, root, details)
    expect(result.startsWith(header)).toBe(true)
    expect(result).toContain('- [A][md_hopper:a]')
    expect(result).not.toContain('md_hopper:b]')
  })

  it('ignores directives inside code blocks', () => {
    const code = `${FENCE}html\n<!-- MD_HOPPER: BEGIN_LINKS:\nall: true\n-->\n<!-- MD_HOPPER: END_LINKS: -->\n${FENCE}\n`
    const md = `# Root\n\n${code}\n<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->\n<!-- MD_HOPPER: END_DEFINE_LINKS: -->\n`
    expect(replaceContent(md, root, details)).toBe(
      `# Root\n\n${code}\n<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->\n\n<!-- MD_HOPPER: END_DEFINE_LINKS: -->\n`
    )
  })

  it('keeps the text after an existing link with LINK_NEXT_LINE', () => {
    const md = '<!-- MD_HOPPER: LINK_NEXT_LINE:\nid: a\ninline: true\n-->\n- [A](./a/README.md) - first package\n'
    const result = replaceContent(md, root, details)
    expect(result).toContain('- [A][md_hopper:a] - first package\n')
  })

  it('inserts END_LINKS when missing and separates the appended definitions', () => {
    const md = 'Text\n<!-- MD_HOPPER: BEGIN_LINKS:\nchild: true\n-->'
    expect(replaceContent(md, root, details)).toBe(
      [
        'Text',
        '<!-- MD_HOPPER: BEGIN_LINKS:',
        'child: true',
        '-->',
        '',
        '- [A][md_hopper:a]',
        '',
        '<!-- MD_HOPPER: END_LINKS: -->',
        '',
        '<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->',
        '',
        "[md_hopper:a]: ./a/README.md 'A'",
        '',
        '<!-- MD_HOPPER: END_DEFINE_LINKS: -->',
        '',
      ].join('\n')
    )
  })

  it('appends an empty definitions block on its own line', () => {
    expect(replaceContent('MIT', root, details)).toBe(
      'MIT\n\n<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->\n\n<!-- MD_HOPPER: END_DEFINE_LINKS: -->\n'
    )
  })
})
