import type { ExecutorContext } from '@nx/devkit'

import executor from '../executor'

const { runExecutor } = vi.hoisted(() => ({ runExecutor: vi.fn() }))
vi.mock('@nx/devkit', () => ({ runExecutor }))

const context = { projectName: 'pkg', root: '/workspace' } as ExecutorContext

const deferred = () => {
  let resolve!: () => void
  const promise = new Promise<void>(r => {
    resolve = r
  })
  return { promise, resolve }
}

/** `runExecutor` の戻り値（結果の async iterator）を作る。`gate` が解決されるまで結果を返さない */
const results = (successes: boolean[], gate?: Promise<void>) =>
  (async function* () {
    await gate
    for (const success of successes) {
      yield { success }
    }
  })()

const targetsOf = () => runExecutor.mock.calls.map(([{ target }]) => target)

describe('output executor', () => {
  beforeEach(() => {
    runExecutor.mockReset()
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('runs build, replace-aliases and generator in order and passes options through', async () => {
    runExecutor.mockImplementation(async () => results([true]))
    const options = { foo: 'bar' } as any

    await expect(executor(options, context)).resolves.toEqual({ success: true })

    expect(runExecutor.mock.calls).toEqual([
      [{ project: 'pkg', target: 'build' }, options, context],
      [{ project: 'pkg', target: 'replace-aliases' }, options, context],
      [{ project: 'pkg', target: 'generator' }, options, context],
    ])
  })

  it('does not start the next target until every result of the previous one is consumed', async () => {
    const gates = { build: deferred(), 'replace-aliases': deferred(), generator: deferred() }
    runExecutor.mockImplementation(async ({ target }: { target: keyof typeof gates }) =>
      results([true, true], gates[target].promise)
    )

    const running = executor({}, context)
    await vi.waitFor(() => expect(targetsOf()).toEqual(['build']))

    gates.build.resolve()
    await vi.waitFor(() => expect(targetsOf()).toEqual(['build', 'replace-aliases']))

    gates['replace-aliases'].resolve()
    await vi.waitFor(() => expect(targetsOf()).toEqual(['build', 'replace-aliases', 'generator']))

    gates.generator.resolve()
    await expect(running).resolves.toEqual({ success: true })
  })

  it.each([
    ['build', ['build']],
    ['replace-aliases', ['build', 'replace-aliases']],
    ['generator', ['build', 'replace-aliases', 'generator']],
  ])('stops when %s fails', async (failing, expected) => {
    runExecutor.mockImplementation(async ({ target }: { target: string }) => results([target !== failing]))

    await expect(executor({}, context)).resolves.toEqual({ success: false })
    expect(targetsOf()).toEqual(expected)
    expect(console.error).toHaveBeenCalledWith(`${failing} failed`)
  })

  it('fails when any of the results of a target fails', async () => {
    runExecutor.mockImplementation(async ({ target }: { target: string }) =>
      results(target === 'build' ? [true, false, true] : [true])
    )

    await expect(executor({}, context)).resolves.toEqual({ success: false })
    expect(targetsOf()).toEqual(['build'])
  })

  it('fails without running the rest when a target throws', async () => {
    runExecutor.mockImplementation(async ({ target }: { target: string }) => {
      if (target === 'replace-aliases') {
        throw new Error('Cannot find configuration for task pkg:replace-aliases')
      }
      return results([true])
    })

    await expect(executor({}, context)).resolves.toEqual({ success: false })
    expect(targetsOf()).toEqual(['build', 'replace-aliases'])
  })
})
