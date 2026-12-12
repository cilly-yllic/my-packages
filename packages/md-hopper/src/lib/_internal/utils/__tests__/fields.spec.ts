import { parseBoolean, parseFields, parseList, parseNonNegativeInteger, stripComment } from '../fields.js'

describe('stripComment', () => {
  it('removes a trailing # comment', () => {
    expect(stripComment('true # off')).toBe('true')
    expect(stripComment('true   #')).toBe('true')
    expect(stripComment('# only comment')).toBe('')
  })

  it('keeps # that is part of a value', () => {
    expect(stripComment('C#')).toBe('C#')
    expect(stripComment('Item #1')).toBe('Item #1')
  })
})

describe('parseFields', () => {
  it('splits on the first colon only', () => {
    expect(parseFields('id: a:b\nurl: https://example.com')).toEqual({ id: 'a:b', url: 'https://example.com' })
  })

  it('keeps lines whose comment contains a colon', () => {
    expect(parseFields('child: true # optional: default false')).toEqual({ child: 'true' })
  })

  it('strips comments and ignores lines without a key', () => {
    expect(parseFields('\n# comment line\nchild: false # off\n: x\nnokey\n')).toEqual({ child: 'false' })
  })
})

describe('parseBoolean', () => {
  it('reads common boolean words', () => {
    for (const value of ['true', 'TRUE', 'yes', 'on', '1', true]) {
      expect(parseBoolean(value)).toBe(true)
    }
    for (const value of ['false', 'False', 'no', 'off', '0', false]) {
      expect(parseBoolean(value)).toBe(false)
    }
  })

  it('reads values with a comment', () => {
    expect(parseBoolean('false # off')).toBe(false)
  })

  it('returns undefined instead of throwing for other values', () => {
    expect(parseBoolean('maybe')).toBeUndefined()
    expect(parseBoolean('')).toBeUndefined()
    expect(parseBoolean(undefined)).toBeUndefined()
  })
})

describe('parseNonNegativeInteger', () => {
  it('reads integers of 0 or more', () => {
    expect(parseNonNegativeInteger('0')).toBe(0)
    expect(parseNonNegativeInteger('3 # depth')).toBe(3)
    expect(parseNonNegativeInteger(2)).toBe(2)
  })

  it('returns undefined for other values', () => {
    expect(parseNonNegativeInteger('-1')).toBeUndefined()
    expect(parseNonNegativeInteger('1.5')).toBeUndefined()
    expect(parseNonNegativeInteger('abc')).toBeUndefined()
  })
})

describe('parseList', () => {
  it('splits on commas and drops empty items', () => {
    expect(parseList(' README.md, CHANGELOG.md ,, # files')).toEqual(['README.md', 'CHANGELOG.md'])
  })
})
