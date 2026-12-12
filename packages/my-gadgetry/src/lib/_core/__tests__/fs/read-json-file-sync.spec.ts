import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

import { readJsonFileSync } from '../../fs.js'

describe('readJsonFileSync', () => {
  let dir: string
  const write = (name: string, content: string) => {
    const path = join(dir, name)
    writeFileSync(path, content)
    return path
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'my-gadgetry-read-json-'))
  })
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it('returns an object', () => {
    const pkg = readJsonFileSync<{ version: string }>(write('object.json', '{"version":"1.0.0"}'))
    expect(pkg).toEqual({ version: '1.0.0' })
    expect(pkg.version).toBe('1.0.0')
  })
  it('returns an array as is', () => {
    expect(readJsonFileSync<number[]>(write('array.json', '[1,2,3]'))).toEqual([1, 2, 3])
    expect(readJsonFileSync(write('empty-array.json', '[]'))).toEqual([])
  })
  it('returns {} for invalid json, numbers and null', () => {
    expect(readJsonFileSync(write('invalid.json', '{'))).toEqual({})
    expect(readJsonFileSync(write('number.json', '1'))).toEqual({})
    expect(readJsonFileSync(write('null.json', 'null'))).toEqual({})
  })
})
