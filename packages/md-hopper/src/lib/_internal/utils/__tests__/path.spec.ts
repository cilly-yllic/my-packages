import { DEPTH_TYPES, getDepthType, getDescendantDepth } from '../path.js'

describe('getDepthType', () => {
  it('classifies by path segments', () => {
    expect(getDepthType('/r/a', '/r/a')).toBe(DEPTH_TYPES.parallel)
    expect(getDepthType('/r/a/b', '/r/a')).toBe(DEPTH_TYPES.child)
    expect(getDepthType('/r/a/b/c', '/r/a')).toBe(DEPTH_TYPES.grandchild)
    expect(getDepthType('/r', '/r/a')).toBe(DEPTH_TYPES.parent)
    expect(getDepthType('/r', '/r/a/b')).toBe(DEPTH_TYPES.ancestor)
    expect(getDepthType('/r/x', '/r/a')).toBe(DEPTH_TYPES.different)
  })

  it('does not treat a sibling with a common prefix as a child', () => {
    expect(getDepthType('/r/ab', '/r/a')).toBe(DEPTH_TYPES.different)
    expect(getDepthType('/r/ab/x', '/r/a')).toBe(DEPTH_TYPES.different)
    expect(getDepthType('/r/a', '/r/ab')).toBe(DEPTH_TYPES.different)
    expect(getDepthType('/r/pkg-extra/docs', '/r/pkg')).toBe(DEPTH_TYPES.different)
  })
})

describe('getDescendantDepth', () => {
  it('returns the number of segments below the base', () => {
    expect(getDescendantDepth('/r', '/r')).toBe(0)
    expect(getDescendantDepth('/r', '/r/a/b')).toBe(2)
    expect(getDescendantDepth('/r/a', '/r')).toBeNull()
    expect(getDescendantDepth('/r/a', '/r/ab')).toBeNull()
    // `..` で始まる名前のディレクトリは配下として扱う
    expect(getDescendantDepth('/r', '/r/..a')).toBe(1)
  })
})
