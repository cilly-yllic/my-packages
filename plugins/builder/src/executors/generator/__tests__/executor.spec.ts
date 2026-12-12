import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'

import type { ExecutorContext } from '@nx/devkit'

import executor from '../executor'
import { DEFAULT_EXCLUDES, loadGenerateAlias, normalizeOptions } from '../resolve-aliases'

const touch = (path: string, content = '') => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}
const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf-8'))

const SOURCES = [
  'core.ts',
  'types/key-type.ts',
  'modules/color.ts',
  'firestore/index.ts',
  'firestore/firestore.rules',
  'cli/README.md',
  'data.json',
  'types/global.d.ts',
  'core.spec.ts',
  'types/key-type.test.ts',
  '__tests__/helper.ts',
  '_internal/core.ts',
  '_core/fs.ts',
]

describe('generator executor', () => {
  let root: string
  let packageRoot: string

  const context = (projectName = 'pkg'): ExecutorContext =>
    ({
      root,
      cwd: root,
      projectName,
      projectsConfigurations: { version: 2, projects: { pkg: { root: 'packages/pkg' } } },
    }) as unknown as ExecutorContext

  const writeManifest = (manifest: Record<string, unknown>) =>
    touch(join(packageRoot, 'package.json'), JSON.stringify({ name: 'pkg', ...manifest }))

  /** `packageRoot` 配下に生成された package.json の一覧（`src` とパッケージ自身の package.json を除く） */
  const generated = (dir = packageRoot, prefix = ''): string[] =>
    existsSync(dir)
      ? readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
          const rel = prefix ? `${prefix}/${entry.name}` : entry.name
          if (entry.isDirectory()) {
            return rel === 'src' ? [] : generated(join(dir, entry.name), rel)
          }
          return rel !== 'package.json' && entry.name === 'package.json' ? [rel] : []
        })
      : []

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'builder-generator-'))
    packageRoot = join(root, 'packages/pkg')
    for (const source of SOURCES) {
      touch(join(packageRoot, 'src/lib', source))
    }
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })
  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
    vi.restoreAllMocks()
  })

  it('writes package.json only for TypeScript modules exported by package.json (default options)', async () => {
    writeManifest({
      exports: {
        './package.json': './package.json',
        '.': './dist/index.js',
        './core': './dist/lib/core.js',
        './types/key-type': './dist/lib/types/key-type.js',
        './color': './dist/lib/modules/color.js',
      },
    })

    await expect(executor({}, context())).resolves.toEqual({ success: true })

    expect(generated().sort()).toEqual(['color/package.json', 'core/package.json', 'types/key-type/package.json'])
    expect(readJson(join(packageRoot, 'types/key-type/package.json'))).toEqual({
      name: '@cilly/pkg-types-key-type',
      types: '../../dist/lib/types/key-type.d.ts',
      main: '../../dist/lib/types/key-type.js',
      sideEffects: false,
    })
    expect(readJson(join(packageRoot, 'color/package.json'))).toEqual({
      name: '@cilly/pkg-modules-color',
      types: '../dist/lib/modules/color.d.ts',
      main: '../dist/lib/modules/color.js',
      sideEffects: false,
    })
  })

  it.each([
    ['exportedOnly is false', { exports: { './core': './dist/lib/core.js' } }, { exportedOnly: false }],
    ['package.json has no exports', {}, {}],
  ])(
    'writes every TypeScript module when %s, skipping non-TS files, .d.ts, specs and default excludes',
    async (_, manifest, options) => {
      writeManifest(manifest)

      await expect(executor(options, context())).resolves.toEqual({ success: true })

      expect(generated().sort()).toEqual([
        'color/package.json',
        'core/package.json',
        'firestore/index/package.json',
        'types/key-type/package.json',
      ])
    }
  )

  it('applies author, name, srcDir, outputDir, ignoreDirectory and excludes options', async () => {
    writeManifest({})
    touch(join(packageRoot, 'source/modules/a.ts'))
    touch(join(packageRoot, 'source/entries/b.ts'))
    touch(join(packageRoot, 'source/skip/c.ts'))

    await expect(
      executor(
        {
          author: '@scope',
          name: 'custom',
          srcDir: 'source',
          outputDir: 'build/out',
          ignoreDirectory: 'entries',
          excludes: ['^skip/'],
        },
        context()
      )
    ).resolves.toEqual({ success: true })

    expect(generated().sort()).toEqual(['b/package.json', 'modules/a/package.json'])
    expect(readJson(join(packageRoot, 'b/package.json'))).toEqual({
      name: '@scope/custom-entries-b',
      types: '../build/out/entries/b.d.ts',
      main: '../build/out/entries/b.js',
      sideEffects: false,
    })
  })

  it('resolves the project from context.root, not from the current working directory', async () => {
    writeManifest({ exports: { './core': './dist/lib/core.js' } })
    const cwd = process.cwd()

    await expect(executor({}, context())).resolves.toEqual({ success: true })

    expect(generated()).toEqual(['core/package.json'])
    expect(existsSync(join(cwd, 'core/package.json'))).toBe(false)
  })

  it('removes stale files in the regenerated directories', async () => {
    writeManifest({ exports: { './core': './dist/lib/core.js' } })
    touch(join(packageRoot, 'core/stale.txt'))

    await expect(executor({}, context())).resolves.toEqual({ success: true })

    expect(existsSync(join(packageRoot, 'core/stale.txt'))).toBe(false)
    expect(generated()).toEqual(['core/package.json'])
  })

  it('fails when the project is not found', async () => {
    await expect(executor({}, context('unknown'))).resolves.toEqual({ success: false })
  })

  it('fails when the source directory does not exist', async () => {
    writeManifest({})

    await expect(executor({ srcDir: 'missing' }, context())).resolves.toEqual({ success: false })
  })
})

describe('normalizeOptions', () => {
  it('fills in the defaults', () => {
    expect(normalizeOptions({}, 'pkg')).toEqual({
      author: '@cilly',
      name: 'pkg',
      srcDir: 'src/lib',
      outputDir: 'dist/lib',
      excludes: [...DEFAULT_EXCLUDES],
      ignoreDirectory: 'modules',
      exportedOnly: true,
    })
  })

  it('extends the default excludes of my-gadgetry', async () => {
    const { DEFAULT_ALIAS_EXCLUDES } = await loadGenerateAlias()
    expect(DEFAULT_EXCLUDES.slice(0, DEFAULT_ALIAS_EXCLUDES.length)).toEqual([...DEFAULT_ALIAS_EXCLUDES])
  })
})
