import { isJson } from '../../type-check.js'

describe('isJson', () => {
  it('accepts objects, arrays and strings', () => {
    for (const str of ['{"a":1}', '{}', '[1]', '[]', '[{"a":1}]', '"abc"']) {
      expect(isJson(str)).toBe(true)
    }
  })
  it('rejects numbers, booleans and null', () => {
    for (const str of ['1', 'true', 'false', 'null']) {
      expect(isJson(str)).toBe(false)
    }
  })
  it('rejects invalid json and non strings', () => {
    for (const str of ['', '{', "{'a':1}", 'abc']) {
      expect(isJson(str)).toBe(false)
    }
    expect(isJson(1 as unknown as string)).toBe(false)
    expect(isJson({} as unknown as string)).toBe(false)
  })
})
