<!-- MD_HOPPER: ID: inquirer-plugins-table -->
<!-- MD_HOPPER: TITLE: TABLE PLUGIN -->
<!-- MD_HOPPER: OUTPUT: README.md -->

# Table Plugin

`Table Plugin` is based on the original [inquirer-table-input](https://github.com/edelciomolina/inquirer-table-input).
This plugin has been customized to support TypeScript and symbol input.

It renders an editable table (via [cli-table3](https://github.com/cli-table/cli-table3)) in the terminal. The user moves a cursor between cells with the arrow keys, edits cells by typing, and confirms the whole table with `Enter`.

## Usage

```ts
import chalk from 'chalk'
import { TablePlugin } from 'inquirer-plugins/table'

const header = chalk.cyan.bold

const result = await TablePlugin({
  title: 'settings',
  description: 'You can edit data.',
  colors: {
    selected: chalk.hex('#FFA500'),
    editable: chalk.green,
    editing: chalk.hex('#F577F5'),
  },
  columns: [
    { name: header('ID'), value: 'id', disabled: true },
    {
      name: header('filename'),
      value: 'filename',
      type: 'input',
      parser: (input: string) => (/\.md$/.test(input) ? input : `${input}.md`),
    },
    {
      name: header('count'),
      value: 'cnt',
      type: 'number',
      validate: (input: string) => {
        const isValid = Number(input) > 0
        return { isValid, message: isValid ? '' : chalk.red('should be more than 0') }
      },
    },
    { name: header('IS LOCK'), value: 'lock', type: 'confirm' },
  ],
  rows: [
    [chalk.bold('ABCD'), 'hoge', 0, true],
    [chalk.bold('EFG'), 'foo', 1, false],
  ],
  validate: (_rows, answers) => {
    const isValid = answers.table.every(row =>
      Object.values(row).every(value => typeof value !== 'string' || value.trim() !== '')
    )
    return { isValid, message: isValid ? '' : chalk.red('empty input is not allowed') }
  },
})

if (result.status === 'confirmed') {
  console.log(result.data.table)
}
```

> In [inquirer-table-input](https://github.com/edelciomolina/inquirer-table-input#usage) it was necessary to set validation to `false`. This plugin separates validation from processing instead: validators return `{ isValid, message }` rather than a boolean, so the message is shown below the table.

### Return value

`TablePlugin(config)` is an `@inquirer/core` prompt, so it returns a `Promise` (it also accepts the usual inquirer `context`, e.g. `{ input, output }`, as a second argument). It resolves to:

```ts
type Result = {
  status: 'confirmed' | 'escaped'
  data: {
    table: Record<string, number | boolean | string | null>[]
  }
}
```

- `status: 'confirmed'`: the user pressed `Enter` and table validation passed. `data.table` holds the edited values.
- `status: 'escaped'`: the user pressed `Esc` twice. `data.table` holds the **initial** values (all edits are discarded).

Each row becomes an object keyed by the columns' `value`. Cell values are converted per column `type` (see [Column options](#column-options)) and then passed through the column `parser`, if any.

Pressing `Enter` immediately on the example above resolves to:

```json
{
  "status": "confirmed",
  "data": {
    "table": [
      { "id": "ABCD", "filename": "hoge.md", "cnt": 0, "lock": true },
      { "id": "EFG", "filename": "foo.md", "cnt": 1, "lock": false }
    ]
  }
}
```

ANSI styling that wraps a whole row cell (e.g. `chalk.bold('ABCD')`) is kept in the rendered table (also after the cell is edited), while the result always holds the plain text (`"ABCD"`).

### Types

The config and result types are exported from `inquirer-plugins/types/table`:

```ts
import type { Answers, Column, PartialTableConfig, TableConfig, TableValidator } from 'inquirer-plugins/types/table'
```

- `PartialTableConfig`: the config accepted by `TablePlugin` (`messages` and `colors` may be partial).
- `TableConfig`: the config after merging with the defaults (the third argument of `validate`).
- `Column` (`EditableColumn | DisabledColumn`), `ColumnValidator`, `ColumnParser`, `TableValidator`, `ValidateResult`, `Messages`, `Colors`.
- `Answers`: `{ table: Record<string, number | boolean | string | null>[] }`, the type of `result.data`.
- `EndStatus`: `'confirmed' | 'escaped'`, the type of `result.status`.

## Options

| Option        | Type                                                                              | Default                                                                                          | Description                                                                                                                                          |
| ------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `columns`     | `Column[]` (required)                                                             | -                                                                                                | Column definitions. See [Column options](#column-options). At least one column must be editable, otherwise a `ValidationError` is thrown.            |
| `rows`        | `(number \| string \| boolean)[][]` (required)                                    | -                                                                                                | Initial cell values, one array per row, in column order. See [Rows](#rows).                                                                          |
| `title`       | `string`                                                                          | `''`                                                                                             | Printed above the table. Omitted when empty.                                                                                                         |
| `description` | `string`                                                                          | `''`                                                                                             | Printed between the title and the table. Omitted when empty.                                                                                         |
| `messages`    | `{ escape?: string; confirm?: string }`                                           | `escape`: `'Press ESC again to cancel!'`, `confirm`: `'Press ENTER again to confirm!'`           | Hints shown below the table. `escape` is shown after the first `Esc`; `confirm` is shown whenever no cell is being edited. Merged with the defaults. |
| `colors`      | `{ selected?: ChalkInstance; editable?: ChalkInstance; editing?: ChalkInstance }` | `selected`: `chalk.hex('#FFA500')`, `editable`: `chalk.green`, `editing`: `chalk.hex('#F577F5')` | Colors of the cell under the cursor. Merged with the defaults. See below.                                                                            |
| `pageSize`    | `number \| null`                                                                  | `5`                                                                                              | Maximum number of rows shown at once (`1` shows one row at a time). `null`, `0` or a negative number shows all rows.                                 |
| `validate`    | `(rows, answers, config, memo) => { isValid: boolean; message: string }`          | always valid                                                                                     | Table-level validation, run when the user presses `Enter` to confirm. See [Validation](#validation).                                                 |

`colors` is applied only to the cell under the cursor:

- `selected`: the cursor is on a disabled (non-editable) column.
- `editable`: the cursor is on an editable cell that is not being edited.
- `editing`: the cell under the cursor is being edited.

Cells of disabled columns are additionally rendered with `chalk.dim`.

## Column options

A column is either **editable** or **disabled**:

```ts
// editable column
{
  name: string           // header text (may be chalk-styled)
  value: string          // property name in the result rows
  type?: 'input' | 'number' | 'confirm' // default: 'input'
  disabled?: false
  parser?: (input, rows, memo) => any
  validate?: (input, rows, memo) => { isValid: boolean; message: string }
}

// disabled column (shown, returned, but cannot be edited or selected with left/right)
{
  name: string
  value: string
  disabled: true
  type?: 'input' | 'number' | 'confirm' // used to convert the value for the result
  parser?: (input, rows, memo) => any
}
```

| Option     | Type                                                           | Description                                                                                                    |
| ---------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `name`     | `string` (required)                                            | Header text of the column.                                                                                     |
| `value`    | `string` (required)                                            | Key of this column in each object of `data.table`.                                                             |
| `type`     | `'input' \| 'number' \| 'confirm'`                             | How the cell is converted for the result (a column without `type` is treated as `input`): see below.           |
| `disabled` | `boolean`                                                      | `true` makes the column read-only. `false` or no `disabled` key means editable.                                |
| `parser`   | `(input, rows, memo) => any`                                   | Transforms the cell value, both for display (when the cell is not being edited) and for the result. See below. |
| `validate` | `(input, rows, memo) => { isValid: boolean; message: string }` | Cell-level validation, run when an edit of a cell in this column is committed. See [Validation](#validation).  |

`type` conversion for the result:

- `input`: the cell text as a `string`.
- `number`: a `number` if the text is a number made of ASCII digits with an optional leading `-` and at most one `.` (e.g. `'12'`, `'-1'`, `'1.5'`, `'.5'`); otherwise the text is kept as a `string` (e.g. `''`, or a non-numeric initial value). While editing, only those characters can be typed: other characters (including full-width digits such as `１`) are rejected with a message, and an incomplete number such as `'-'` cannot be committed.
- `confirm`: `true` if the text is `'true'`, otherwise `false`. The cell is rendered as a checkbox (`☒` / `☐`).

`parser` receives:

- for display: the cell text (for `confirm` columns, the checkbox character);
- for the result: the converted value described above.

The second and third arguments are the current rows (see [Rows](#rows)) and an internal state object.

## Rows

`rows` is a two-dimensional array of `number | string | boolean` (exported as `Rows` from `inquirer-plugins/types/table`). Each inner array is one row; the n-th value belongs to the n-th column.

Internally every cell is converted to its text form with ANSI escape codes removed (`{ text: string, attach: ... }`, exported as `ExtractedRows`; `attach` re-applies the style that wrapped the initial value and is used for display). This is the `rows` argument passed to `validate` and `parser`. For example, the initial value `0` becomes the text `'0'`, and `true` becomes `'true'`.

## Key bindings

| Key                 | When not editing                                                                                                       | When editing a cell                                                       |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `Up` / `Down`       | Move to the previous / next row (stops at the first / last row).                                                       | Finish editing (keep the value) and move.                                 |
| `Left` / `Right`    | Move to the previous / next editable column, wrapping around and skipping disabled columns.                            | Finish editing (keep the value) and move.                                 |
| Any character       | Start editing the cell: the cell content is **replaced** by the typed character.                                       | Append the character to the cell.                                         |
| `Backspace`         | Start editing the cell and remove its last character.                                                                  | Remove the last character of the cell.                                    |
| `Delete`            | Start editing the cell and clear it.                                                                                   | Clear the cell.                                                           |
| `Space` (`confirm`) | Start editing the cell and toggle the checkbox.                                                                        | Toggle the checkbox.                                                      |
| `Enter`             | Run table validation; if it passes, resolve with `status: 'confirmed'`.                                                | Finish editing (keep the value) if cell validation passes.                |
| `Esc`               | First press shows the `messages.escape` hint; a second press resolves with `status: 'escaped'` and the initial values. | Cancel editing and restore the value the cell had before editing started. |

While editing, `Up` / `Down` / `Left` / `Right` and `Enter` first run cell validation; if it fails, the message is shown and the cell stays in editing mode (fix the value, or press `Esc` to restore it).

In `confirm` columns only `Space` changes the value (other characters, `Backspace` and `Delete` are ignored). Typing into a disabled column shows `this column is not editable.`. The cursor starts at the first row and the first editable column.

## Validation

There are two levels of validation. Both return `{ isValid: boolean; message: string }`; when `isValid` is `false`, `message` is printed below the table.

- **Cell (`column.validate(input, rows, memo)`)**: runs when the edit of a cell in that column is committed (`Enter`, or moving out of the cell with an arrow key), with the text of the cell as `input` (a `string`; a `boolean` for `confirm` columns). Keystrokes are never rejected by it, so intermediate values can be typed (with the example above, `05` can be entered into `count` even though `0` alone is invalid). If it fails, the message is shown and the cell stays in editing mode until the value is fixed or `Esc` restores the previous value. For `number` columns, the number format is checked before `validate` is called. Initial `rows` values are not validated.
- **Table (`validate(rows, answers, config, memo)`)**: runs when `Enter` is pressed while no cell is being edited. `answers` has the same shape as the result's `data` (`{ table: [...] }`, with types converted and parsers applied). If it fails, the prompt stays open.

<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->

<!-- MD_HOPPER: END_DEFINE_LINKS: -->
