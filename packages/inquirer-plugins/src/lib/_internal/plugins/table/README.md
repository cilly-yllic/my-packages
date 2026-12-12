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
    const isValid = answers.table.every((row: Record<string, unknown>) =>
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
{
  status: 'confirmed' | 'escaped'
  data: {
    table: (Record < string, number | boolean | string | (null > []))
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

Note that the ANSI styling of row cells is stripped (`chalk.bold('ABCD')` becomes `"ABCD"`), both in the result and in the rendered table.

## Options

| Option        | Type                                                                              | Default                                                                                          | Description                                                                                                                                          |
| ------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `columns`     | `Column[]` (required)                                                             | -                                                                                                | Column definitions. See [Column options](#column-options). At least one column must be editable, otherwise a `ValidationError` is thrown.            |
| `rows`        | `(number \| string \| boolean)[][]` (required)                                    | -                                                                                                | Initial cell values, one array per row, in column order. See [Rows](#rows).                                                                          |
| `title`       | `string`                                                                          | `''`                                                                                             | Printed above the table. Omitted when empty.                                                                                                         |
| `description` | `string`                                                                          | `''`                                                                                             | Printed between the title and the table. Omitted when empty.                                                                                         |
| `messages`    | `{ escape: string; confirm: string }`                                             | `escape`: `'Press ESC again to cancel!'`, `confirm`: `'Press ENTER again to confirm!'`           | Hints shown below the table. `escape` is shown after the first `Esc`; `confirm` is shown whenever no cell is being edited. Merged with the defaults. |
| `colors`      | `{ selected?: ChalkInstance; editable?: ChalkInstance; editing?: ChalkInstance }` | `selected`: `chalk.hex('#FFA500')`, `editable`: `chalk.green`, `editing`: `chalk.hex('#F577F5')` | Colors of the cell under the cursor. Merged with the defaults. See below.                                                                            |
| `pageSize`    | `number \| null`                                                                  | `5`                                                                                              | Maximum number of rows shown at once. `null` or `0` shows all rows.                                                                                  |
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
  type: 'input' | 'number' | 'confirm'
  parser?: (input, rows, memo) => any
  validate?: (input, rows, memo) => { isValid: boolean; message: string }
}

// disabled column (shown, returned, but cannot be edited or selected with left/right)
{
  name: string
  value: string
  disabled: true
}
```

| Option     | Type                                                           | Description                                                                                                    |
| ---------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `name`     | `string` (required)                                            | Header text of the column.                                                                                     |
| `value`    | `string` (required)                                            | Key of this column in each object of `data.table`.                                                             |
| `type`     | `'input' \| 'number' \| 'confirm'`                             | How the cell is converted for the result (a column without `type` is treated as `input`): see below.           |
| `disabled` | `true`                                                         | Makes the column read-only. The column is detected by the presence of the `disabled` key.                      |
| `parser`   | `(input, rows, memo) => any`                                   | Transforms the cell value, both for display (when the cell is not being edited) and for the result. See below. |
| `validate` | `(input, rows, memo) => { isValid: boolean; message: string }` | Cell-level validation, run on every edit of a cell in this column. See [Validation](#validation).              |

`type` conversion for the result:

- `input`: the cell text as a `string`.
- `number`: a `number` if the text consists only of digits (`/^[0-9０-９]+$/`), otherwise the text is kept as a `string` (e.g. `'1.5'`, `'-1'` or `''`).
- `confirm`: `true` if the text is `'true'`, otherwise `false`. The cell is rendered as a checkbox (`☒` / `☐`).

`parser` receives:

- for display: the cell text (for `confirm` columns, the checkbox character);
- for the result: the converted value described above.

The second and third arguments are the current rows (see [Rows](#rows)) and an internal state object.

## Rows

`rows` is a two-dimensional array of `number | string | boolean` (exported as `Rows` from `inquirer-plugins/types/table`). Each inner array is one row; the n-th value belongs to the n-th column.

Internally every cell is converted to its text form with ANSI escape codes removed (`{ text: string, attach: ... }`, exported as `ExtractedRows`). This is the `rows` argument passed to `validate` and `parser`. For example, the initial value `0` becomes the text `'0'`, and `true` becomes `'true'`.

## Key bindings

| Key                 | When not editing                                                                                                       | When editing a cell                                                       |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `Up` / `Down`       | Move to the previous / next row (stops at the first / last row).                                                       | Finish editing (keep the value) and move.                                 |
| `Left` / `Right`    | Move to the previous / next editable column, wrapping around and skipping disabled columns.                            | Finish editing (keep the value) and move.                                 |
| Any character       | Start editing the cell: the cell content is **replaced** by the typed character.                                       | Append the character to the cell.                                         |
| `Space` (`confirm`) | Toggle the checkbox.                                                                                                   | Toggle the checkbox.                                                      |
| `Enter`             | Run table validation; if it passes, resolve with `status: 'confirmed'`.                                                | Finish editing (keep the value).                                          |
| `Esc`               | First press shows the `messages.escape` hint; a second press resolves with `status: 'escaped'` and the initial values. | Cancel editing and restore the value the cell had before editing started. |

Typing into a disabled column shows `this column is not editable.`. The cursor starts at the first row and first column.

Known limitations of the current implementation:

- `Backspace` removes the last character from the internal input buffer, but the cell is only redrawn with the next typed character (pressing `Backspace` and then `Enter` keeps the old text).
- `Delete` clears the internal input buffer in the same way, without changing the cell.
- `Esc` after toggling a `confirm` cell with `Space` does not restore the previous checkbox state.

## Validation

There are two levels of validation. Both return `{ isValid: boolean; message: string }`; when `isValid` is `false`, `message` is printed below the table.

- **Cell (`column.validate(input, rows, memo)`)**: runs every time a cell of that column would change, with the full new text of the cell as `input` (a `string`; a `boolean` when toggling a `confirm` cell with `Space`). If it fails, the change is **rejected** and the cell keeps its previous value. Because it runs on every keystroke, partial input is validated too: with the example above, typing `10` into `count` works, but a value whose first character is `0` cannot be entered. Initial `rows` values are not validated.
- **Table (`validate(rows, answers, config, memo)`)**: runs when `Enter` is pressed while no cell is being edited. `answers` has the same shape as the result's `data` (`{ table: [...] }`, with types converted and parsers applied). If it fails, the prompt stays open.

<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->

<!-- MD_HOPPER: END_DEFINE_LINKS: -->
