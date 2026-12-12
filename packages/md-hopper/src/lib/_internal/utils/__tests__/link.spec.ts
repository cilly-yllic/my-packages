import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

import { DEFAULT_SETTINGS, parse, resolveInput } from '../link.js'

describe('parse (CONFIG)', () => {
  it('uses the defaults for an empty CONFIG', () => {
    expect(parse('')).toEqual(DEFAULT_SETTINGS)
    expect(DEFAULT_SETTINGS.output).toBe('')
  })

  it('reads every key, with trailing comments', () => {
    const txt = [
      '',
      'skip-hidden: false # include .github',
      'include: src/**/*,libs/**/* # sources',
      'exclude: dist/**/*',
      'filenames: README.md, CHANGELOG.md',
      'output: OUT.md # generated',
      'depth: 3',
      'unknown: value',
      '',
    ].join('\n')
    expect(parse(txt)).toEqual({
      'skip-hidden': false,
      include: ['src/**/*', 'libs/**/*'],
      exclude: ['dist/**/*'],
      filenames: ['README.md', 'CHANGELOG.md'],
      output: 'OUT.md',
      input: '.',
      depth: 3,
    })
  })

  it('does not crash on a comment after a boolean', () => {
    expect(parse('skip-hidden: true # c')['skip-hidden']).toBe(true)
  })

  it('throws a clear error for invalid values', () => {
    expect(() => parse('skip-hidden: maybe')).toThrow('invalid CONFIG value: skip-hidden: maybe')
    expect(() => parse('depth: deep')).toThrow('invalid CONFIG value: depth: deep')
  })
})

describe('resolveInput', () => {
  let tmp: string

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), 'md-hopper-input-'))
    mkdirSync(join(tmp, 'docs'))
    mkdirSync(join(tmp, 'empty'))
    writeFileSync(join(tmp, 'README.md'), '# root\n')
    writeFileSync(join(tmp, 'docs', 'README.md'), '# docs\n')
  })

  afterEach(() => {
    rmSync(tmp, { recursive: true, force: true })
  })

  it('defaults to ./README.md', () => {
    expect(resolveInput(undefined, tmp)).toEqual({ file: 'README.md', dir: '.' })
  })

  it('accepts a file', () => {
    expect(resolveInput('docs/README.md', tmp)).toEqual({ file: join('docs', 'README.md'), dir: 'docs' })
  })

  it('resolves a directory to the README.md inside', () => {
    expect(resolveInput('docs', tmp)).toEqual({ file: join('docs', 'README.md'), dir: 'docs' })
    expect(resolveInput('.', tmp)).toEqual({ file: 'README.md', dir: '.' })
  })

  it('throws a clear error for a directory without README.md or a missing file', () => {
    expect(() => resolveInput('empty', tmp)).toThrow('input is a directory without README.md')
    expect(() => resolveInput('missing.md', tmp)).toThrow('input file not found')
  })
})
