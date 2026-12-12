import { existsSync, readFileSync } from 'fs'
import { join } from 'path'

import { CommanderError } from 'commander'

import { createFixture } from '../_internal/utils/fixture.spec-helper.js'
import { logger } from '../_internal/utils/logger.js'

import { BundleOptions } from '../_internal/types/options.js'

import * as bundle from './commands/bundle/action.js'
import { action as helpAction } from './commands/help/action.js'
import { createProgram } from './program.js'

const bundleMock = vi.fn(async (_options: BundleOptions) => undefined)

const run = async (...args: string[]) => {
  const program = createProgram('0.0.0', { bundle: bundleMock, help: helpAction }).exitOverride()
  let stderr = ''
  let stdout = ''
  const configure = (cmd: typeof program) =>
    cmd.configureOutput({
      writeErr: str => (stderr += str),
      writeOut: str => (stdout += str),
    })
  configure(program)
  program.commands.forEach(cmd => configure(cmd.exitOverride()))
  let error: unknown
  try {
    await program.parseAsync(['node', 'frb', ...args])
  } catch (e) {
    error = e
  }
  return { error, stderr, stdout }
}

describe('CLI options', () => {
  const actionSpy = bundleMock

  beforeEach(() => {
    bundleMock.mockClear()
  })

  it('parses -d as --debug', async () => {
    await run('bundle', '-d')
    expect(actionSpy).toHaveBeenCalledWith(expect.objectContaining({ debug: true }))
    await run('b', '--debug')
    expect(actionSpy).toHaveBeenLastCalledWith(expect.objectContaining({ debug: true }))
  })

  it('parses --doc true / false into booleans', async () => {
    await run('bundle', '--doc', 'true')
    expect(actionSpy).toHaveBeenLastCalledWith(expect.objectContaining({ doc: true }))
    await run('bundle', '--doc', 'false')
    expect(actionSpy).toHaveBeenLastCalledWith(expect.objectContaining({ doc: false }))
  })

  it('rejects invalid --doc values', async () => {
    const { error, stderr } = await run('bundle', '--doc', 'yes')
    expect(error).toBeInstanceOf(CommanderError)
    expect(stderr).toContain('Allowed values are true, false.')
    expect(actionSpy).not.toHaveBeenCalled()
  })

  it('accepts --only aliases and rejects unknown values', async () => {
    for (const only of ['firestore', 'f', 'storage', 's']) {
      await run('bundle', '--only', only)
      expect(actionSpy).toHaveBeenLastCalledWith(expect.objectContaining({ only }))
    }
    const { error, stderr } = await run('bundle', '--only', 'x')
    expect(error).toBeInstanceOf(CommanderError)
    expect(stderr).toContain('Allowed choices are firestore, f, storage, s')
    expect(actionSpy).toHaveBeenCalledTimes(4)
  })

  it('reports unknown commands', async () => {
    const { error, stderr } = await run('bundel')
    expect(error).toBeInstanceOf(CommanderError)
    expect(stderr).toContain("unknown command 'bundel'")
    expect(stderr).toContain('frb --help')
  })

  it('help prints the usage of the program or of a command', async () => {
    logger.silent = true
    const all = await run('help')
    expect(all.stdout).toContain('Usage: frb')
    expect(all.stdout).toContain('bundle|b')
    const one = await run('h', 'bundle')
    expect(one.stdout).toContain('Usage: frb bundle|b')
    expect(one.stdout).toContain('--only <target>')
  })
})

describe('bundle action', () => {
  let fixture: ReturnType<typeof createFixture> | undefined

  beforeAll(() => {
    logger.silent = true
  })
  afterEach(() => {
    fixture?.cleanup()
    fixture = undefined
  })

  it('bundles only configured targets (storage-only config does not need firestore files)', async () => {
    fixture = createFixture({
      '.frbrc.js': "export default { storage: { directoryPath: 'storage' } }\n",
      'storage/storage.main.rules': '// @import ./a.rules',
      'storage/a.rules': 'allow read;',
    })
    await bundle.action({}, join(fixture.root, 'storage'))
    expect(readFileSync(join(fixture.root, 'storage', 'storage.rules'), 'utf-8')).toBe('allow read;')
    expect(existsSync(join(fixture.root, 'firestore'))).toBe(false)
  })

  it('respects --only and --doc', async () => {
    fixture = createFixture({
      '.frbrc.js': 'export default { firestore: {}, storage: [{}] }\n',
      'firestore/firestore.main.rules': '// @import ./a.rules',
      'firestore/a.rules': 'allow read;',
      'storage/storage.main.rules': 'x',
    })
    await bundle.action({ only: 'f', doc: true }, fixture.root)
    expect(readFileSync(join(fixture.root, 'firestore', 'firestore.rules'), 'utf-8')).toContain('@file ./a.rules')
    expect(existsSync(join(fixture.root, 'storage', 'storage.rules'))).toBe(false)
  })

  it('does not write anything in debug (dry run) mode', async () => {
    fixture = createFixture({
      '.frbrc.js': 'export default {}\n',
      'firestore/firestore.main.rules': 'x',
    })
    const tableSpy = vi.spyOn(console, 'table').mockImplementation(() => undefined)
    await bundle.action({ debug: true }, fixture.root)
    expect(tableSpy).toHaveBeenCalledWith([
      {
        type: 'firestore',
        main: join('firestore', 'firestore.main.rules'),
        output: join('firestore', 'firestore.rules'),
        doc: false,
      },
    ])
    expect(existsSync(join(fixture.root, 'firestore', 'firestore.rules'))).toBe(false)
    tableSpy.mockRestore()
  })
})
