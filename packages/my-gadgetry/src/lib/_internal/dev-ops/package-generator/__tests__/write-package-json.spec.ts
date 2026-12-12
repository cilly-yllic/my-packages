import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'

import { generateAliasPackageJsons, getAliasManifests, writePackageJson } from '../generate-alias.js'

const touch = (path: string, content = '') => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}
const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf-8'))

describe('getAliasManifests', () => {
  it('computes output path and manifest', () => {
    expect(getAliasManifests('@cilly', 'pkg', 'dist/lib', ['modules/converters/array'], 'modules')).toEqual([
      {
        outputPath: 'converters/array',
        pkgManifest: {
          name: '@cilly/pkg-modules-converters-array',
          types: '../../dist/lib/modules/converters/array.d.ts',
          main: '../../dist/lib/modules/converters/array.js',
          sideEffects: false,
        },
      },
    ])
  })
})

describe('writePackageJson', () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'my-gadgetry-write-pkg-'))
  })
  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  it('keeps nested package.json when foo.ts and foo/ exist side by side', () => {
    // 入れ子が先に来る順序（getAllFiles の列挙順）でも、後の `foo` で消えないこと
    const aliases = ['modules/foo/bar', 'modules/foo']
    writePackageJson(root, '@cilly', 'pkg', 'dist/lib', aliases, 'modules')
    expect(readJson(join(root, 'foo/package.json'))).toEqual({
      name: '@cilly/pkg-modules-foo',
      types: '../dist/lib/modules/foo.d.ts',
      main: '../dist/lib/modules/foo.js',
      sideEffects: false,
    })
    expect(readJson(join(root, 'foo/bar/package.json'))).toEqual({
      name: '@cilly/pkg-modules-foo-bar',
      types: '../../dist/lib/modules/foo/bar.d.ts',
      main: '../../dist/lib/modules/foo/bar.js',
      sideEffects: false,
    })
  })

  it('removes stale files in the generated directories before writing', () => {
    touch(join(root, 'foo/stale/package.json'), '{}')
    touch(join(root, 'foo/old.txt'))
    writePackageJson(root, '@cilly', 'pkg', 'dist/lib', ['foo'])
    expect(existsSync(join(root, 'foo/package.json'))).toBe(true)
    expect(existsSync(join(root, 'foo/stale'))).toBe(false)
    expect(existsSync(join(root, 'foo/old.txt'))).toBe(false)
  })

  it('does not touch directories that are not generated', () => {
    touch(join(root, 'src/keep.ts'))
    touch(join(root, 'package.json'), '{"name":"pkg"}')
    writePackageJson(root, '@cilly', 'pkg', 'dist/lib', ['foo'])
    expect(existsSync(join(root, 'src/keep.ts'))).toBe(true)
    expect(readJson(join(root, 'package.json'))).toEqual({ name: 'pkg' })
  })

  it('throws without deleting anything when an output path is empty', () => {
    touch(join(root, 'foo/keep.txt'))
    touch(join(root, 'package.json'), '{"name":"pkg"}')
    expect(() => writePackageJson(root, '@cilly', 'pkg', 'dist/lib', ['modules/foo', 'modules'], 'modules')).toThrow(
      /Invalid output directory/
    )
    expect(existsSync(join(root, 'foo/keep.txt'))).toBe(true)
    expect(readJson(join(root, 'package.json'))).toEqual({ name: 'pkg' })
  })

  it('throws when an output path escapes the prefix', () => {
    expect(() => writePackageJson(join(root, 'pkg'), '@cilly', 'pkg', 'dist/lib', ['../outside'])).toThrow(
      /Invalid output directory/
    )
  })
})

describe('generateAliasPackageJsons', () => {
  let root: string
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'my-gadgetry-generate-'))
  })
  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  it('generates shims for modules with default options', () => {
    touch(join(root, 'src/lib/modules/foo.ts'))
    touch(join(root, 'src/lib/modules/foo/bar.ts'))
    touch(join(root, 'src/lib/_core/core.ts'))
    touch(join(root, 'src/lib/_internal/internal.ts'))
    const manifests = generateAliasPackageJsons({ packageRoot: root, author: '@cilly', name: 'pkg' })
    expect(manifests.map(({ outputPath }) => outputPath).sort()).toEqual(['foo', 'foo/bar'])
    expect(existsSync(join(root, 'foo/package.json'))).toBe(true)
    expect(existsSync(join(root, 'foo/bar/package.json'))).toBe(true)
    expect(existsSync(join(root, '_core'))).toBe(false)
  })

  it('accepts custom src / output / excludes / ignoreDirectory', () => {
    touch(join(root, 'source/entries/a.ts'))
    touch(join(root, 'source/entries/skip.ts'))
    generateAliasPackageJsons({
      packageRoot: root,
      author: '@scope',
      name: 'lib',
      srcDir: 'source',
      outputDir: 'build',
      excludes: ['skip'],
      ignoreDirectory: 'entries',
    })
    expect(readJson(join(root, 'a/package.json'))).toEqual({
      name: '@scope/lib-entries-a',
      types: '../build/entries/a.d.ts',
      main: '../build/entries/a.js',
      sideEffects: false,
    })
    expect(existsSync(join(root, 'skip'))).toBe(false)
  })
})
