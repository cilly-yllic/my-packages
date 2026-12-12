import { PassThrough, Writable } from 'node:stream'
import { TablePlugin } from '../table.js'
import type { Answers, Column, PartialTableConfig, TableConfig } from '../../../modules/types/table.js'
import type { DoneIf } from '../../../modules/types/inquirer.js'

// eslint-disable-next-line no-control-regex
const stripAnsi = (txt: string) => txt.replace(/\u001b\[[0-9;?]*[A-Za-z]/g, '')

const KEY_NAMES: Record<string, string> = {
  ' ': 'space',
  '\r': 'return',
  '\x7f': 'backspace',
  '\x1b': 'escape',
}

/** Drives `TablePlugin` with a fake input stream by emitting keypress events directly. */
const setup = (config: PartialTableConfig) => {
  const input = new PassThrough()
  let out = ''
  let pos = 0
  const output = new Writable({
    write(chunk, _encoding, callback) {
      out += chunk.toString()
      callback()
    },
  })
  const answer = TablePlugin(config, { input, output })
  const press = (name: string | undefined, sequence = '') => {
    input.emit('keypress', sequence, { name, sequence, ctrl: false, meta: false, shift: false })
  }
  const type = (text: string) => {
    for (const ch of text) {
      press(KEY_NAMES[ch] ?? (/^[a-z0-9]$/i.test(ch) ? ch.toLowerCase() : undefined), ch)
    }
  }
  const tick = () => new Promise(resolve => setImmediate(resolve))
  /** Output written since the previous call (raw, with ANSI codes). */
  const next = async () => {
    await tick()
    const result = out.slice(pos)
    pos = out.length
    return result
  }
  return {
    answer,
    type,
    next,
    enter: () => press('return', '\r'),
    escape: () => press('escape', '\x1b'),
    space: () => press('space', ' '),
    backspace: () => press('backspace', '\x7f'),
    del: () => press('delete', '\x1b[3~'),
    up: () => press('up', '\x1b[A'),
    down: () => press('down', '\x1b[B'),
    left: () => press('left', '\x1b[D'),
    right: () => press('right', '\x1b[C'),
  }
}

const INPUT_COLUMNS: Column[] = [{ name: 'name', value: 'name', type: 'input' }]

describe('TablePlugin', () => {
  describe('backspace / delete', () => {
    it('backspace removes the last typed character from the cell', async () => {
      const p = setup({ columns: INPUT_COLUMNS, rows: [['ab']] })
      p.type('xy')
      p.backspace()
      p.enter()
      p.enter()
      expect(await p.answer).toEqual({ status: 'confirmed', data: { table: [{ name: 'x' }] } })
    })

    it('backspace without typing edits the existing value', async () => {
      const p = setup({ columns: INPUT_COLUMNS, rows: [['abc']] })
      p.backspace()
      p.enter()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ name: 'ab' }])
    })

    it('delete clears the cell', async () => {
      const p = setup({ columns: INPUT_COLUMNS, rows: [['abc']] })
      p.del()
      p.enter()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ name: '' }])
    })

    it('esc after backspace restores the value', async () => {
      const p = setup({ columns: INPUT_COLUMNS, rows: [['abc']] })
      p.backspace()
      p.escape()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ name: 'abc' }])
    })
  })

  describe('confirm column', () => {
    const columns: Column[] = [{ name: 'lock', value: 'lock', type: 'confirm' }]

    it('space toggles the value', async () => {
      const p = setup({ columns, rows: [[true]] })
      p.space()
      p.enter()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ lock: false }])
    })

    it('esc after space restores the original value', async () => {
      const p = setup({ columns, rows: [[true]] })
      p.space()
      p.escape()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ lock: true }])
    })

    it('ignores other characters', async () => {
      const p = setup({ columns, rows: [[true]] })
      p.type('a')
      p.enter()
      expect((await p.answer).data.table).toEqual([{ lock: true }])
    })
  })

  describe('escape', () => {
    it('pressing esc twice resolves with the initial values', async () => {
      const p = setup({ columns: INPUT_COLUMNS, rows: [['a']] })
      p.type('b')
      p.enter()
      p.escape()
      p.escape()
      expect(await p.answer).toEqual({ status: 'escaped', data: { table: [{ name: 'a' }] } })
    })
  })

  describe('disabled columns', () => {
    it('starts on the first editable column', async () => {
      const p = setup({
        columns: [{ name: 'id', value: 'id', disabled: true }, ...INPUT_COLUMNS],
        rows: [['A', 'a']],
      })
      p.type('z')
      p.enter()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ id: 'A', name: 'z' }])
    })

    it('treats `disabled: false` as editable', async () => {
      const p = setup({
        columns: [
          { name: 'a', value: 'a', type: 'input', disabled: false },
          { name: 'b', value: 'b', disabled: true },
        ],
        rows: [['x', 'y']],
      })
      p.type('z')
      p.enter()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ a: 'z', b: 'y' }])
    })

    it('skips `disabled: true` columns with left / right', async () => {
      const p = setup({
        columns: [
          { name: 'a', value: 'a', type: 'input' },
          { name: 'b', value: 'b', disabled: true },
          { name: 'c', value: 'c', type: 'input', disabled: false },
        ],
        rows: [['x', 'y', 'w']],
      })
      p.right()
      p.type('z')
      p.enter()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ a: 'x', b: 'y', c: 'z' }])
    })

    it('throws when no column is editable', async () => {
      const p = setup({ columns: [{ name: 'a', value: 'a', disabled: true }], rows: [['x']] })
      await expect(p.answer).rejects.toThrow('No editable column')
    })
  })

  describe('pageSize', () => {
    it('pageSize: 1 shows one row at a time', async () => {
      const p = setup({ columns: INPUT_COLUMNS, rows: [['row-a'], ['row-b'], ['row-c']], pageSize: 1 })
      let screen = stripAnsi(await p.next())
      expect(screen).toContain('row-a')
      expect(screen).not.toContain('row-b')
      p.down()
      screen = stripAnsi(await p.next())
      expect(screen).toContain('row-b')
      expect(screen).not.toContain('row-a')
      expect(screen).not.toContain('row-c')
      p.enter()
      await p.answer
    })
  })

  describe('number column', () => {
    const columns: Column[] = [{ name: 'n', value: 'n', type: 'number' }]

    it('returns numbers for integers, negatives and decimals', async () => {
      const p = setup({ columns, rows: [[1], [2], [3]] })
      p.type('-12')
      p.down()
      p.type('1.5')
      p.down()
      p.type('.5')
      p.enter()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ n: -12 }, { n: 1.5 }, { n: 0.5 }])
    })

    it('rejects non-ASCII-number characters while typing', async () => {
      const p = setup({ columns, rows: [[7]] })
      p.type('1')
      p.type('a')
      expect(stripAnsi(await p.next())).toContain('only numbers')
      p.type('２')
      p.type('-')
      p.type('.')
      p.type('.')
      p.type('5')
      p.enter()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ n: 1.5 }])
    })

    it('does not commit an incomplete number', async () => {
      const p = setup({ columns, rows: [[7]] })
      p.type('-')
      p.enter()
      expect(stripAnsi(await p.next())).toContain('"-" is not a number.')
      p.type('3')
      p.enter()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ n: -3 }])
    })
  })

  describe('cell validation', () => {
    const columns: Column[] = [
      {
        name: 'count',
        value: 'count',
        type: 'number',
        validate: (input: string) => {
          const isValid = Number(input) > 0
          return { isValid, message: isValid ? '' : 'should be more than 0' }
        },
      },
    ]

    it('does not block intermediate values', async () => {
      const p = setup({ columns, rows: [[1]] })
      p.type('05')
      p.enter()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ count: 5 }])
    })

    it('runs on commit and keeps editing while invalid', async () => {
      const p = setup({ columns, rows: [[1], [2]] })
      p.type('0')
      p.down()
      expect(stripAnsi(await p.next())).toContain('should be more than 0')
      p.enter()
      expect(stripAnsi(await p.next())).toContain('should be more than 0')
      p.escape()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ count: 1 }, { count: 2 }])
    })

    it('passes a boolean to validators of confirm columns', async () => {
      const validate = vi.fn((_input: boolean) => ({ isValid: true, message: '' }))
      const p = setup({ columns: [{ name: 'l', value: 'l', type: 'confirm', validate }], rows: [[false]] })
      p.space()
      p.enter()
      p.enter()
      await p.answer
      expect(validate).toHaveBeenCalledTimes(1)
      expect(validate.mock.calls[0][0]).toBe(true)
    })
  })

  describe('table validation', () => {
    it('keeps the prompt open while invalid', async () => {
      const p = setup({
        columns: INPUT_COLUMNS,
        rows: [['']],
        validate: (_rows, answers) => {
          const isValid = answers.table.every(row => row.name !== '')
          return { isValid, message: isValid ? '' : 'empty input is not allowed' }
        },
      })
      p.enter()
      expect(stripAnsi(await p.next())).toContain('empty input is not allowed')
      p.type('a')
      p.enter()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ name: 'a' }])
    })
  })

  describe('styled row cells', () => {
    const bold = (txt: string) => `\u001b[1m${txt}\u001b[22m`

    it('keeps the style in the display and returns plain text', async () => {
      const p = setup({
        columns: [{ name: 'id', value: 'id', disabled: true }, ...INPUT_COLUMNS],
        rows: [[bold('ABCD'), bold('x')]],
      })
      expect(await p.next()).toContain(bold('ABCD'))
      p.type('y')
      expect(await p.next()).toContain(bold('y'))
      p.enter()
      p.enter()
      expect((await p.answer).data.table).toEqual([{ id: 'ABCD', name: 'y' }])
    })
  })

  describe('types', () => {
    it('accepts partial messages and infers validate arguments', async () => {
      const config: PartialTableConfig = {
        columns: INPUT_COLUMNS,
        rows: [['a']],
        messages: { confirm: 'confirm?' },
        validate: (_rows, answers: Answers, _config: TableConfig) => ({
          isValid: answers.table.length > 0,
          message: '',
        }),
      }
      const p = setup(config)
      expect(stripAnsi(await p.next())).toContain('confirm?')
      p.enter()
      const result: DoneIf<Answers> = await p.answer
      const status: 'confirmed' | 'escaped' = result.status
      expect(status).toBe('confirmed')
    })
  })
})
