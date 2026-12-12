import { GENERATE_TYPES, MdSettings } from '../../../../_internal/types/configs/generate.js'

import { getQuestionParam } from '../actions/link.js'
import { mergeSetting } from '../command.js'

describe('mergeSetting', () => {
  it('allows skip-hidden to be false', () => {
    expect(mergeSetting({ skipHidden: false }).skipHidden).toBe(false)
    expect(mergeSetting({ skipHidden: 'false' }).skipHidden).toBe(false)
    expect(mergeSetting({}).skipHidden).toBe(true)
  })

  it('reads lock and depth from command-line strings', () => {
    expect(mergeSetting({ lock: 'false' }).lock).toBe(false)
    expect(mergeSetting({ lock: 'true' }).lock).toBe(true)
    expect(mergeSetting({ depth: '2' }).depth).toBe(2)
    expect(() => mergeSetting({ depth: 'x' })).toThrow('invalid depth')
  })

  it('does not prefill README.md as output', () => {
    expect(mergeSetting({}).output).toBe('')
    expect(mergeSetting({}).filenames).toEqual(['README.md'])
  })
})

describe('getQuestionParam', () => {
  const settings: MdSettings = {
    ...mergeSetting({}),
    idGen: GENERATE_TYPES.path,
  }

  it('prefills the output with the file name itself', () => {
    expect(getQuestionParam(settings, '/r/docs/CHANGELOG.md', '# Changes\n', '/r').output).toBe('CHANGELOG.md')
    expect(getQuestionParam(settings, '/r/docs/README.md', '# Docs\n', '/r').output).toBe('README.md')
  })

  it('keeps an existing OUTPUT and lets --output override', () => {
    const md = '<!-- MD_HOPPER: OUTPUT: OUT.md -->\n'
    expect(getQuestionParam(settings, '/r/docs/CHANGELOG.md', md, '/r').output).toBe('OUT.md')
    expect(getQuestionParam({ ...settings, output: 'X.md' }, '/r/docs/CHANGELOG.md', md, '/r').output).toBe('X.md')
  })

  it('generates a path id relative to the current directory', () => {
    expect(getQuestionParam(settings, '/r/packages/foo/README.md', '', '/r').id).toBe('packages-foo-rmd')
  })
})
