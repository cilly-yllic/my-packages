import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'

import { CommandOptions } from '../../../../_internal/types/configs/links.js'
import { DEFAULT_SETTINGS, getSettings } from '../../../../_internal/utils/link.js'

import { action, getPathDetails, mergeConfig } from '../action.js'

const write = (root: string, path: string, content: string) => {
  const full = join(root, path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, content)
}

const read = (root: string, path: string) => readFileSync(join(root, path), 'utf-8')

describe('link action', () => {
  let tmp: string
  // 起点より上に `.` で始まるディレクトリがある構成
  let root: string

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), 'md-hopper-link-'))
    root = join(tmp, '.workspace', 'project')
    mkdirSync(root, { recursive: true })
    vi.spyOn(process, 'cwd').mockReturnValue(root)
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    rmSync(tmp, { recursive: true, force: true })
  })

  const run = async (options: CommandOptions = {}) => {
    await action({ options, settings: getSettings(options.input || '') })
  }

  describe('mergeConfig', () => {
    beforeEach(() => {
      write(root, 'README.md', '# root\n')
      write(root, 'docs/README.md', '# docs\n')
    })

    it('lets -D 0 override the CONFIG depth', () => {
      const settings = { ...DEFAULT_SETTINGS, depth: 3 }
      expect(mergeConfig({ options: { depth: '0' }, settings }).depth).toBe(0)
      expect(mergeConfig({ options: {}, settings }).depth).toBe(3)
      expect(() => mergeConfig({ options: { depth: 'x' }, settings })).toThrow('invalid --depth')
    })

    it('reads -s false and rejects invalid values', () => {
      expect(mergeConfig({ options: { skipHidden: 'false' }, settings: DEFAULT_SETTINGS })['skip-hidden']).toBe(false)
      expect(() => mergeConfig({ options: { skipHidden: 'nope' }, settings: DEFAULT_SETTINGS })).toThrow(
        'invalid --skip-hidden'
      )
    })

    it('resolves -i with a directory', () => {
      expect(mergeConfig({ options: { input: 'docs' }, settings: DEFAULT_SETTINGS }).input).toBe('docs')
      expect(mergeConfig({ options: { input: 'docs/README.md' }, settings: DEFAULT_SETTINGS }).input).toBe('docs')
      expect(mergeConfig({ options: {}, settings: DEFAULT_SETTINGS }).input).toBe('.')
    })
  })

  describe('getPathDetails', () => {
    it('defaults the output to the file itself and gives files without ID unique names', () => {
      write(root, 'README.md', '# root\n')
      write(root, 'CHANGELOG.md', '# changes\n')
      write(root, 'a/README.md', '<!-- MD_HOPPER: OUTPUT: OUT.md -->\n# a\n')
      const details = getPathDetails(
        ['README.md', 'CHANGELOG.md', 'a/README.md'].map(p => join(root, p)),
        { output: '' },
        root
      )
      expect(details.map(d => [d.id, d.outputPath])).toEqual([
        ['README.md', join(root, 'README.md')],
        ['CHANGELOG.md', join(root, 'CHANGELOG.md')],
        ['a/README.md', join(root, 'a/OUT.md')],
      ])
    })

    it('keeps fallback IDs distinct after encoding and across letter case', () => {
      write(root, 'a b/README.md', '# x\n')
      write(root, 'a-b/README.md', '# y\n')
      write(root, 'c%5D/README.md', '# z\n')
      write(root, 'c]/README.md', '# w\n')
      write(root, 'docs/README.md', '# docs\n')
      write(root, 'other/README.md', '<!-- MD_HOPPER: ID: Docs/README.md -->\n')
      const paths = ['a b', 'a-b', 'c%5D', 'c]', 'docs', 'other'].map(d => join(root, d, 'README.md'))
      const ids = getPathDetails(paths, { output: '' }, root).map(d => d.id)
      expect(ids).toEqual([
        'a%20b/README.md',
        'a-b/README.md',
        'c%255D/README.md',
        'c%5D/README.md',
        'docs/README.md~2',
        'Docs/README.md',
      ])
      expect(new Set(ids.map(id => id.toLowerCase())).size).toBe(ids.length)
    })

    it('uses --output / CONFIG output for files without OUTPUT', () => {
      write(root, 'CHANGELOG.md', '# changes\n')
      const [d] = getPathDetails([join(root, 'CHANGELOG.md')], { output: 'GEN.md' }, root)
      expect(d.outputPath).toBe(join(root, 'GEN.md'))
    })

    it('does not classify a sibling with a common prefix as a child', () => {
      write(root, 'a/README.md', '<!-- MD_HOPPER: ID: a -->\n')
      write(root, 'ab/x/README.md', '<!-- MD_HOPPER: ID: abx -->\n')
      write(root, 'a/b/README.md', '<!-- MD_HOPPER: ID: ab -->\n')
      const [a] = getPathDetails(
        ['a/README.md', 'ab/x/README.md', 'a/b/README.md'].map(p => join(root, p)),
        { output: '' },
        root
      )
      expect(a.children).toEqual([join(root, 'a/b/README.md')])
      expect(a.grandchildren).toEqual([])
    })
  })

  it('links files end to end without overwriting README.md with CHANGELOG.md', async () => {
    write(
      root,
      'README.md',
      [
        '<!-- MD_HOPPER: ID: root -->',
        '<!-- MD_HOPPER: CONFIG:',
        'filenames: README.md,CHANGELOG.md # both',
        'skip-hidden: true # c',
        '-->',
        '# Root',
        '',
        '<!-- MD_HOPPER: BEGIN_LINKS:',
        'parallel: true',
        'child: true',
        '-->',
        '<!-- MD_HOPPER: END_LINKS: -->',
        '',
      ].join('\n')
    )
    write(root, 'CHANGELOG.md', '# Changelog\n')
    write(root, 'pkg/README.md', '# Package\n')
    write(root, 'pkg-extra/docs/README.md', '# Extra docs\n')
    write(root, '.github/README.md', '# hidden\n')

    await run()

    const readme = read(root, 'README.md')
    expect(readme).toContain('- [Changelog][md_hopper:CHANGELOG.md]\n- [Package][md_hopper:pkg/README.md]\n')
    expect(readme).not.toContain('Extra docs')
    expect(readme).not.toContain('.github')
    expect(readme).toContain("[md_hopper:pkg/README.md]: ./pkg/README.md 'Package'")
    // CHANGELOG.md の結果は CHANGELOG.md 自身に書かれる
    expect(read(root, 'CHANGELOG.md')).toContain('# Changelog\n\n<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->')
    expect(readme).not.toContain('# Changelog')

    // 2 回目で変わらない
    await run()
    expect(read(root, 'README.md')).toBe(readme)
  })

  it('fails when several inputs share one output, without writing any file', async () => {
    const readme = '<!-- MD_HOPPER: CONFIG:\nfilenames: README.md,CHANGELOG.md\n-->\n# Root\n'
    write(root, 'README.md', readme)
    write(root, 'CHANGELOG.md', '# Changelog\n')
    await expect(run({ output: 'OUT.md' })).rejects.toThrow('multiple files are written to the same output')
    expect(existsSync(join(root, 'OUT.md'))).toBe(false)
    expect(read(root, 'README.md')).toBe(readme)
  })

  it('fails when the output of one input is another input file', async () => {
    const readme = '<!-- MD_HOPPER: CONFIG:\nfilenames: README.md,CHANGELOG.md\n-->\n# Root\n'
    write(root, 'README.md', readme)
    write(root, 'CHANGELOG.md', '<!-- MD_HOPPER: OUTPUT: README.md -->\n# Changelog\n')
    await expect(run()).rejects.toThrow(/multiple files are written to the same output|is another input file/)
    expect(read(root, 'README.md')).toBe(readme)
  })

  it('resolves link destinations from the output directory', async () => {
    write(
      root,
      'README.md',
      '<!-- MD_HOPPER: OUTPUT: docs/INDEX.md -->\n# Root\n<!-- MD_HOPPER: BEGIN_LINKS:\nchild: true\n-->\n<!-- MD_HOPPER: END_LINKS: -->\n'
    )
    write(root, 'a/README.md', '<!-- MD_HOPPER: ID: a -->\n# A\n')
    await run()
    expect(read(root, 'docs/INDEX.md')).toContain("[md_hopper:a]: ../a/README.md 'A'")
  })

  it('does not link through a symlinked directory', async () => {
    write(root, 'README.md', '<!-- MD_HOPPER: BEGIN_LINKS:\nall: true\n-->\n<!-- MD_HOPPER: END_LINKS: -->\n')
    write(root, 'docs/README.md', '<!-- MD_HOPPER: ID: docs -->\n# Docs\n')
    // `alias` は `docs` より先に並ぶ
    symlinkSync(join(root, 'docs'), join(root, 'alias'))
    await run()
    const readme = read(root, 'README.md')
    expect(readme.match(/^- \[Docs\]\[md_hopper:docs\]$/gm)).toHaveLength(1)
    expect(readme).toContain("[md_hopper:docs]: ./docs/README.md 'Docs'")
    expect(readme).not.toContain('alias')
    await run()
    expect(read(root, 'README.md')).toBe(readme)
  })

  it('encodes the destination of files under paths with spaces', async () => {
    write(root, 'README.md', '<!-- MD_HOPPER: BEGIN_LINKS:\nchild: true\n-->\n<!-- MD_HOPPER: END_LINKS: -->\n')
    write(root, 'a b/README.md', '# Spaced\n')
    write(root, 'c (1)/README.md', '<!-- MD_HOPPER: ID: c1 -->\n# Paren\n')
    await run()
    const readme = read(root, 'README.md')
    expect(readme).toContain("[md_hopper:a%20b/README.md]: ./a%20b/README.md 'Spaced'")
    expect(readme).toContain("[md_hopper:c1]: ./c%20%281%29/README.md 'Paren'")
  })

  it('fails on an invalid boolean value without writing any file', async () => {
    const readme = '<!-- MD_HOPPER: BEGIN_LINKS:\nchild: ture\n-->\n<!-- MD_HOPPER: END_LINKS: -->\n'
    write(root, 'README.md', readme)
    write(root, 'a/README.md', '# A\n')
    await expect(run()).rejects.toThrow(`invalid value in ${join(root, 'README.md')} BEGIN_LINKS: child: ture`)
    expect(read(root, 'README.md')).toBe(readme)
    expect(read(root, 'a/README.md')).toBe('# A\n')
  })

  it('fails on an invalid LOCK value', async () => {
    write(root, 'README.md', '<!-- MD_HOPPER: LOCK: ture -->\n# Root\n')
    await expect(run()).rejects.toThrow(`invalid value in ${join(root, 'README.md')}: LOCK: ture`)
    expect(read(root, 'README.md')).toBe('<!-- MD_HOPPER: LOCK: ture -->\n# Root\n')
  })

  it('accepts a directory for -i', async () => {
    write(root, 'docs/README.md', '<!-- MD_HOPPER: BEGIN_LINKS:\nchild: true\n-->\n')
    write(root, 'docs/guide/README.md', '# Guide\n')
    await run({ input: 'docs' })
    expect(read(root, 'docs/README.md')).toContain('- [Guide][md_hopper:guide/README.md]')
    expect(existsSync(join(root, 'README.md'))).toBe(false)
  })
})
