import { readFileSync } from 'fs'
import { join } from 'path'

import { bundleTarget, resolveRule } from './bundler.js'
import { FrbError } from './errors.js'
import { createFixture } from './fixture.spec-helper.js'
import { logger } from './logger.js'

const SEPARATOR = '=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-'

describe('resolveRule', () => {
  let fixture: ReturnType<typeof createFixture> | undefined

  beforeAll(() => {
    logger.silent = true
  })
  afterEach(() => {
    fixture?.cleanup()
    fixture = undefined
  })

  it('inlines nested imports relative to the importing file and keeps indentation', () => {
    fixture = createFixture({
      'firestore/main.rules': [
        "rules_version = '2';",
        '',
        '// @import ./functions/auth.rules',
        '',
        'service cloud.firestore {',
        '  match /databases/{database}/documents {',
        '    // @import hero/index.rules',
        '  }',
        '}',
      ].join('\n'),
      'firestore/functions/auth.rules': 'function isSignedIn() {\n  return request.auth != null;\n}\n',
      'firestore/hero/index.rules':
        'match /heroes/{heroId} {\n  allow read: if true;\n  //@import ./write.rules trailing text\n}\n',
      'firestore/hero/write.rules': '\n\nallow write: if isSignedIn();\n\n',
    })

    expect(resolveRule(fixture.root, join('firestore', 'main.rules'), { doc: false })).toBe(
      [
        "rules_version = '2';",
        '',
        'function isSignedIn() {',
        '  return request.auth != null;',
        '}',
        '',
        'service cloud.firestore {',
        '  match /databases/{database}/documents {',
        '    match /heroes/{heroId} {',
        '      allow read: if true;',
        '      allow write: if isSignedIn();',
        '    }',
        '  }',
        '}',
      ].join('\n')
    )
  })

  it('wraps inlined files with doc comments when doc is enabled', () => {
    fixture = createFixture({
      'firestore/main.rules': 'match /a {\n  // @import ./hero/index.rules\n}',
      'firestore/hero/index.rules': 'allow read;\n// @import ./write.rules',
      'firestore/hero/write.rules': 'allow write;',
    })

    expect(resolveRule(fixture.root, join('firestore', 'main.rules'), { doc: true })).toBe(
      [
        'match /a {',
        '  /**',
        '   * @file ./hero/index.rules',
        `   * @from ${join('firestore', 'main.rules')}`,
        '   */',
        '  allow read;',
        '  /**',
        '   * @file ./write.rules',
        `   * @from ${join('firestore', 'hero', 'index.rules')}`,
        '   */',
        '  allow write;',
        `  //${SEPARATOR} bottom of 【./write.rules】 ${SEPARATOR}`,
        `  //${SEPARATOR} bottom of 【./hero/index.rules】 ${SEPARATOR}`,
        '}',
      ].join('\n')
    )
  })

  it('inlines the same file every time it is imported (no de-duplication)', () => {
    fixture = createFixture({
      'r/main.rules': '// @import ./a.rules\n// @import ./b.rules',
      'r/a.rules': '// @import ./shared.rules',
      'r/b.rules': '// @import ./shared.rules',
      'r/shared.rules': 'shared',
    })
    expect(resolveRule(fixture.root, join('r', 'main.rules'), { doc: false })).toBe('shared\nshared')
  })

  it('leaves inline imports (code before //) untouched', () => {
    const main = 'allow read; // @import ./x.rules\nallow write;'
    fixture = createFixture({ 'r/main.rules': main })
    expect(resolveRule(fixture.root, join('r', 'main.rules'), { doc: false })).toBe(main)
  })

  it('detects circular imports and reports the chain', () => {
    const { root } = (fixture = createFixture({
      'r/main.rules': '// @import ./a.rules',
      'r/a.rules': '// @import ./b.rules',
      'r/b.rules': '// @import ./a.rules',
    }))
    const run = () => resolveRule(root, join('r', 'main.rules'), { doc: false })
    expect(run).toThrow(FrbError)
    expect(run).toThrow(
      `Circular import detected: ${[join('r', 'a.rules'), join('r', 'b.rules'), join('r', 'a.rules')].join(' -> ')}`
    )
  })

  it('detects a file importing itself', () => {
    const { root } = (fixture = createFixture({ 'r/main.rules': '// @import ./main.rules' }))
    expect(() => resolveRule(root, join('r', 'main.rules'), { doc: false })).toThrow('Circular import detected')
  })

  it('reports a missing import with the importing file and line', () => {
    const { root } = (fixture = createFixture({ 'r/main.rules': 'a\n  // @import ./missing.rules' }))
    const run = () => resolveRule(root, join('r', 'main.rules'), { doc: false })
    expect(run).toThrow(FrbError)
    expect(run).toThrow(
      `Imported file not found: ${join('r', 'missing.rules')} (imported as "./missing.rules" from ${join('r', 'main.rules')}:2)`
    )
  })

  it('reports a missing entry file', () => {
    const { root } = (fixture = createFixture({}))
    expect(() => resolveRule(root, join('r', 'main.rules'), { doc: false })).toThrow(
      `Entry file not found: ${join('r', 'main.rules')}`
    )
  })
})

describe('bundleTarget', () => {
  let fixture: ReturnType<typeof createFixture> | undefined
  afterEach(() => {
    fixture?.cleanup()
    fixture = undefined
  })

  it('writes the output relative to directoryPath and lets docOverride win over the setting', () => {
    fixture = createFixture({
      'firestore/main.rules': '// @import ./a.rules',
      'firestore/a.rules': 'allow read;',
    })
    const setting = { doc: true, directoryPath: 'firestore', main: 'main.rules', output: 'out/firestore.rules' }

    expect(bundleTarget(fixture.root, setting, false)).toBe(join('firestore', 'out', 'firestore.rules'))
    expect(readFileSync(join(fixture.root, 'firestore', 'out', 'firestore.rules'), 'utf-8')).toBe('allow read;')

    bundleTarget(fixture.root, setting)
    expect(readFileSync(join(fixture.root, 'firestore', 'out', 'firestore.rules'), 'utf-8')).toContain(
      '@file ./a.rules'
    )
  })
})
