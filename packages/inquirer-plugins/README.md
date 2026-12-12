<!-- MD_HOPPER: ID: inquirer-plugins -->
<!-- MD_HOPPER: TITLE: inquirer-plugins -->
<!-- MD_HOPPER: OUTPUT: README.md -->
<!-- MD_HOPPER: CONFIG:
skip-hidden: true
filenames: README.md
output: README.md
 -->

# inquirer-plugins

_This repository manages custom plugins for the Inquirer package. (Currently, it only includes table.)_

This is mostly a collection of custom plugins for my personal use, but feel free to use any that you find useful.

The prompts are built on [`@inquirer/core`](https://www.npmjs.com/package/@inquirer/core) (`createPrompt`), so they can be awaited directly like any other `@inquirer/*` prompt.

## Installation

```bash
npm i inquirer-plugins
```

The package is **ESM only** (`"type": "module"`); load it with `import`, not `require`. Styling uses [chalk](https://github.com/chalk/chalk) v6, which is also ESM only.

## Entry points

| Import path                          | Exports                                                                                                                                                                                                                                                                                                    |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `inquirer-plugins/table`             | `TablePlugin`: an editable table prompt. See the [Table plugin docs][md_hopper:inquirer-plugins-table].                                                                                                                                                                                                    |
| `inquirer-plugins/types/table`       | Types: `PartialTableConfig`, `TableConfig`, `Column` (`EditableColumn \| DisabledColumn`), `Answers`, `TableValidator`, `ColumnValidator`, `ColumnParser`, `ValidateResult`, `Messages`, `Colors`, `EndStatus`, `Cell`, `Rows`, `ExtractedRow`, `ExtractedRows`, `PageSize`, `Paginator`, `PointerIndexes` |
| `inquirer-plugins/types/chalk`       | Types: `Message` (`string \| ChalkInstance`), `ExtractedAnsiText` (`{ text: string; attach: (v) => string }`)                                                                                                                                                                                              |
| `inquirer-plugins/types/inquirer`    | Types: `Answers<T>`, `DoneIf<T>` (`{ status: 'confirmed' \| 'escaped'; data: T }`), `DoneStatus`, `Done<T>`, `SetUseState<T>`. Value: `STATUSES` (`{ loading, idle, done }`)                                                                                                                               |
| `inquirer-plugins/types/parse-types` | Type: `ParseType` (`'input' \| 'number' \| 'confirm'`). Value: `PARSE_TYPES`                                                                                                                                                                                                                               |

## Usage

```ts
import { TablePlugin } from 'inquirer-plugins/table'

const result = await TablePlugin({
  title: 'Edit files',
  columns: [
    { name: 'ID', value: 'id', disabled: true },
    { name: 'filename', value: 'filename', type: 'input' },
    { name: 'count', value: 'count', type: 'number' },
    { name: 'lock', value: 'lock', type: 'confirm' },
  ],
  rows: [
    ['A', 'hoge.md', 0, true],
    ['B', 'foo.md', 1, false],
  ],
})

// result.status is 'confirmed' (Enter) or 'escaped' (Esc twice)
// result.data.table is e.g. [{ id: 'A', filename: 'hoge.md', count: 0, lock: true }, ...]
```

All options, key bindings and validation rules are described in the [Table plugin docs][md_hopper:inquirer-plugins-table].

## Plugins

<!-- MD_HOPPER: LINK_NEXT_LINE:
id: src-_internal-plugins-table-rmd
inline: true
-->

### [Table][md_hopper:src-_internal-plugins-table-rmd]

`Table Plugin` is based on the original [inquirer-table-input](https://github.com/edelciomolina/inquirer-table-input).
This plugin has been customized to support TypeScript and symbol input.

## PLUGIN DOCS (same as above plugin title links)

<!-- MD_HOPPER: BEGIN_LINKS:
all: true
linked: true
-->

[TABLE PLUGIN][md_hopper:inquirer-plugins-table]

<!-- MD_HOPPER: END_LINKS: -->

<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->

[md_hopper:main]: ../../README.md 'MyPackages'
[md_hopper:inquirer-plugins-table]: ./src/lib/_internal/plugins/table/README.md 'TABLE PLUGIN'
[md_hopper:md-hopper]: ../md-hopper/README.md 'MD HOPPER'
[md_hopper:md-hopper-link]: ../md-hopper/src/lib/cli/commands/link/README.md 'LINK COMMAND'
[md_hopper:my-gadgetry]: ../my-gadgetry/README.md 'my gadgetry'
[md_hopper:my-gadgetry-dev-ops]: ../my-gadgetry/src/lib/_internal/dev-ops/README.md 'Dev Ops'
[md_hopper:test]: ../test/README.md 'test'
[md_hopper:plugins-builder]: ../../plugins/builder/README.md 'builder'

<!-- MD_HOPPER: END_DEFINE_LINKS: -->
