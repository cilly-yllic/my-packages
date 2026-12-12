import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join, resolve } from 'path'

import { getAliases } from '../generate-alias.js'

const touch = (path: string) => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, '')
}

describe('getAliases', () => {
  const fixtures = resolve(__dirname, '../../../../..', '__fs-test__')

  it('returns relative paths without .ts', () => {
    expect(getAliases(fixtures, []).sort()).toEqual(
      ['foo', 'foo/piyo', 'foo/piyo/index', 'hoge', 'hoge/foo', 'hoge/foo/piyo', 'hoge/foo/piyo/index'].sort()
    )
  })
  it('applies excludes as regular expressions against the relative path', () => {
    expect(getAliases(fixtures, ['^hoge', '/index$']).sort()).toEqual(['foo', 'foo/piyo'])
  })

  describe('paths containing regular expression special characters', () => {
    let root: string
    beforeEach(() => {
      root = mkdtempSync(join(tmpdir(), 'my-gadgetry-aliases-'))
    })
    afterEach(() => {
      rmSync(root, { recursive: true, force: true })
    })

    it.each(['pkg.v1+(beta)', 'a[1]', 'x$y^z', 'q?*'])('%s', name => {
      const src = join(root, name, 'src')
      touch(join(src, 'foo.ts'))
      touch(join(src, 'foo', 'bar.ts'))
      expect(getAliases(src, []).sort()).toEqual(['foo', 'foo/bar'])
    })
    it('accepts a trailing slash', () => {
      const src = join(root, 'src')
      touch(join(src, 'foo.ts'))
      expect(getAliases(`${src}/`, [])).toEqual(['foo'])
    })
  })
})
