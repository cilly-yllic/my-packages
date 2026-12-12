import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join, relative } from 'path'

import { getAllMdFiles } from '../fs.js'

const touch = (root: string, path: string) => {
  const full = join(root, path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, '# x\n')
}

describe('getAllMdFiles', () => {
  let tmp: string
  // 起点より上に `.` で始まるディレクトリがある構成
  let root: string

  beforeEach(() => {
    tmp = mkdtempSync(join(tmpdir(), 'md-hopper-fs-'))
    root = join(tmp, '.config', 'project')
    for (const path of [
      'README.md',
      'CHANGELOG.md',
      'a/README.md',
      'a/b/README.md',
      '.github/README.md',
      'a/.hidden/README.md',
      'node_modules/pkg/README.md',
      'a/node_modules/pkg/README.md',
      'dist/README.md',
    ]) {
      touch(root, path)
    }
  })

  afterEach(() => {
    rmSync(tmp, { recursive: true, force: true })
  })

  const list = (...args: Parameters<typeof getAllMdFiles>) =>
    getAllMdFiles(...args)
      .map(path => relative(root, path))
      .sort()

  it('skips hidden entries relative to the root, not the absolute path', () => {
    expect(list(['README.md'], root)).toEqual(['README.md', 'a/README.md', 'a/b/README.md', 'dist/README.md'])
  })

  it('includes hidden entries when skipHidden is false, but never node_modules', () => {
    expect(list(['README.md'], root, { skipHidden: false })).toEqual([
      '.github/README.md',
      'README.md',
      'a/.hidden/README.md',
      'a/README.md',
      'a/b/README.md',
      'dist/README.md',
    ])
  })

  it('applies filenames, exclude, include and depth', () => {
    expect(list(['README.md', 'CHANGELOG.md'], root, { depth: 1 })).toEqual(['CHANGELOG.md', 'README.md'])
    expect(list(['README.md'], root, { depth: 2 })).toEqual(['README.md', 'a/README.md', 'dist/README.md'])
    expect(list(['README.md'], root, { exclude: [join(root, 'dist/**/*')] })).toEqual([
      'README.md',
      'a/README.md',
      'a/b/README.md',
    ])
    expect(list(['README.md'], root, { include: [join(root, 'a/**/*')] })).toEqual(['a/README.md', 'a/b/README.md'])
  })

  it('matches include / exclude patterns against hidden paths when skipHidden is false', () => {
    expect(list(['README.md'], root, { skipHidden: false, include: [join(root, '**/*')] })).toEqual([
      '.github/README.md',
      'README.md',
      'a/.hidden/README.md',
      'a/README.md',
      'a/b/README.md',
      'dist/README.md',
    ])
    expect(list(['README.md'], root, { skipHidden: false, exclude: [join(root, '**/.*')] })).toEqual([
      'README.md',
      'a/README.md',
      'a/b/README.md',
      'dist/README.md',
    ])
    expect(list(['README.md'], root, { skipHidden: false, exclude: [join(root, '**/*')] })).toEqual([])
  })

  it('skips dangling symlinks instead of failing', () => {
    symlinkSync(join(root, 'missing'), join(root, 'a', 'dangling'))
    symlinkSync(join(root, 'missing.md'), join(root, 'a', 'b', 'README.md.bak'))
    expect(list(['README.md'], root)).toEqual(['README.md', 'a/README.md', 'a/b/README.md', 'dist/README.md'])
  })

  it('does not follow symlinked directories, so aliases are not scanned twice', () => {
    // `0alias` は `a` より先に並ぶが、辿らないので `a` 側のパスで集まる
    symlinkSync(join(root, 'a'), join(root, '0alias'))
    expect(list(['README.md'], root, { include: [join(root, 'a/**/*')] })).toEqual(['a/README.md', 'a/b/README.md'])
    expect(list(['README.md'], root)).toEqual(['README.md', 'a/README.md', 'a/b/README.md', 'dist/README.md'])
  })

  it('does not collect symlinked files', () => {
    mkdirSync(join(root, 'linked'))
    symlinkSync(join(root, 'a', 'README.md'), join(root, 'linked', 'README.md'))
    expect(list(['README.md'], root)).toEqual(['README.md', 'a/README.md', 'a/b/README.md', 'dist/README.md'])
  })

  it('does not loop on symlinks to itself or an ancestor', () => {
    symlinkSync(root, join(root, 'a', 'loop'))
    symlinkSync(join(root, 'a'), join(root, 'a', 'b', 'up'))
    expect(list(['README.md'], root)).toEqual(['README.md', 'a/README.md', 'a/b/README.md', 'dist/README.md'])
  })

  // root では権限エラーが起きないため、root 以外でのみ確認する
  it.skipIf(process.getuid?.() === 0)('読めないディレクトリがあれば、不完全な結果を返さずにエラーにする', () => {
    const locked = join(root, 'a')
    chmodSync(locked, 0o000)
    try {
      expect(() => getAllMdFiles(['README.md'], root)).toThrow(/EACCES|EPERM/)
    } finally {
      chmodSync(locked, 0o755)
    }
  })
})
