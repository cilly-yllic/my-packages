import { mkdirSync } from 'fs'
import { join } from 'path'

import { FrbError } from './errors.js'
import { createFixture } from './fixture.spec-helper.js'
import { findProjectRoot } from './path.js'
import { DEFAULT_FIRESTORE, DEFAULT_STORAGE, loadSettings, parse } from './settings.js'

describe('parse', () => {
  it('falls back to firestore defaults when neither firestore nor storage is configured', () => {
    expect(parse({})).toEqual({ firestore: DEFAULT_FIRESTORE, storage: [] })
  })

  it('does not bundle firestore when only storage is configured', () => {
    expect(parse({ storage: [{ main: 'main.rules' }] })).toEqual({
      firestore: null,
      storage: [{ ...DEFAULT_STORAGE, main: 'main.rules' }],
    })
  })

  it('accepts storage as a single object', () => {
    expect(parse({ storage: { directoryPath: 'rules/storage' } }).storage).toEqual([
      { ...DEFAULT_STORAGE, directoryPath: 'rules/storage' },
    ])
  })

  it('accepts storage as an array', () => {
    expect(parse({ firestore: {}, storage: [{}, { output: 'b.rules' }] })).toEqual({
      firestore: DEFAULT_FIRESTORE,
      storage: [DEFAULT_STORAGE, { ...DEFAULT_STORAGE, output: 'b.rules' }],
    })
  })

  it('merges partial targets with defaults (empty strings fall back too)', () => {
    expect(parse({ firestore: { doc: true, main: '', output: 'out.rules' } }).firestore).toEqual({
      ...DEFAULT_FIRESTORE,
      doc: true,
      output: 'out.rules',
    })
  })

  it('rejects invalid shapes with a clear error', () => {
    expect(() => parse(undefined)).toThrow('.frbrc.js must default-export an object')
    expect(() => parse({ firestore: [] })).toThrow('"firestore" must be an object')
    expect(() => parse({ storage: 'x' })).toThrow('"storage" must be an object')
    expect(() => parse({ storage: [{}, 1] })).toThrow('"storage[1]" must be an object')
    expect(() => parse({ firestore: { main: 1 } })).toThrow('"firestore.main" must be a string')
    expect(() => parse({ firestore: { doc: 'yes' } })).toThrow('"firestore.doc" must be a boolean')
  })
})

describe('findProjectRoot / loadSettings', () => {
  let fixture: ReturnType<typeof createFixture> | undefined
  afterEach(() => {
    fixture?.cleanup()
    fixture = undefined
  })

  it('finds .frbrc.js in a parent directory and imports it', async () => {
    fixture = createFixture({ '.frbrc.js': "export default { storage: { main: 'm.rules' } }\n" })
    const nested = join(fixture.root, 'a', 'b')
    mkdirSync(nested, { recursive: true })

    const root = findProjectRoot(nested)
    expect(root).toBe(findProjectRoot(fixture.root))
    expect(await loadSettings(root)).toEqual({ firestore: null, storage: [{ ...DEFAULT_STORAGE, main: 'm.rules' }] })
  })

  it('throws a clear error when .frbrc.js is not found up to the filesystem root', () => {
    const { root } = (fixture = createFixture({}))
    expect(() => findProjectRoot(root)).toThrow(FrbError)
    expect(() => findProjectRoot(root)).toThrow('.frbrc.js not found in')
  })
})
