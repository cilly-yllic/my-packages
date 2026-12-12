<!-- MD_HOPPER: ID: my-gadgetry -->
<!-- MD_HOPPER: TITLE: my gadgetry -->
<!-- MD_HOPPER: OUTPUT: README.md -->
<!-- MD_HOPPER: CONFIG:
skip-hidden: true
filenames: README.md
output: README.md
 -->

# my gadgetry

A small collection of utility functions and types (string/array/number converters, type checks, color helpers, file system helpers) used across the packages in this repository.

## Installation

```bash
npm i my-gadgetry
```

The package is **ESM only** (`"type": "module"`); load it with `import`. There is no root entry point: import each module from its sub-path (e.g. `my-gadgetry/type-check`). The `fs`, `path` and `dev-ops` modules use Node.js APIs.

## API reference

| Import path                                                     | Contents                                                                     |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [`my-gadgetry/color`](#my-gadgetrycolor)                        | Color luminance helpers                                                      |
| [`my-gadgetry/converters/array`](#my-gadgetryconvertersarray)   | Array helpers                                                                |
| [`my-gadgetry/converters/number`](#my-gadgetryconvertersnumber) | Zero padding                                                                 |
| [`my-gadgetry/converters/string`](#my-gadgetryconvertersstring) | Case conversion, hex parsing                                                 |
| [`my-gadgetry/fs`](#my-gadgetryfs)                              | Recursive file listing, JSON reading                                         |
| [`my-gadgetry/path`](#my-gadgetrypath)                          | `__dirname` replacement for ESM                                              |
| [`my-gadgetry/type-check`](#my-gadgetrytype-check)              | Runtime type checks                                                          |
| [`my-gadgetry/types/utilities`](#my-gadgetrytypesutilities)     | Utility types                                                                |
| `my-gadgetry/dev-ops/package-generator/generate-alias`          | Alias `package.json` generator, see [Dev Ops][md_hopper:my-gadgetry-dev-ops] |

### `my-gadgetry/color`

#### `getLuminance(code: string): number`

Returns the luminance of a `#rrggbb` color code on a 0-100 scale (weights: R 0.299, G 0.587, B 0.114). The code must start with `#`.

```ts
import { getLuminance } from 'my-gadgetry/color'

getLuminance('#ffffff') // 100
getLuminance('#000000') // 0
```

#### `isDarker(code: string): boolean`

Returns `true` when the luminance of the color is below `50`. The leading `#` is optional. Useful for choosing a light or dark text color on top of a background color.

```ts
import { isDarker } from 'my-gadgetry/color'

isDarker('#000080') // true
isDarker('ffa500') // false
```

### `my-gadgetry/converters/array`

#### `getUnique<T extends string | number>(list: T[]): T[]`

Removes duplicates, keeping the first occurrence order.

```ts
import { getUnique } from 'my-gadgetry/converters/array'

getUnique([1, 2, 3, 1, 'foo', 'foo']) // [1, 2, 3, 'foo']
```

#### `chunk<T>(list: T[], size: number): T[][]`

Splits an array into chunks of `size` elements. The last chunk may be shorter.

```ts
import { chunk } from 'my-gadgetry/converters/array'

chunk([1, 2, 3, 4, 5], 2) // [[1, 2], [3, 4], [5]]
```

### `my-gadgetry/converters/number`

#### `digits(num: number | string, count = 2): string`

Left-pads `num` with zeros to `count` characters. Longer values are cut to their last `count` characters.

```ts
import { digits } from 'my-gadgetry/converters/number'

digits(5) // '05'
digits(7, 3) // '007'
digits(1234) // '34'
```

### `my-gadgetry/converters/string`

#### `camelCase(text: string): string`

Lowercases the first character and converts `-x` / `_x` to `X`.

#### `pascalCase(text: string): string`

`camelCase` with the first character uppercased.

#### `snakeCase(text: string): string`

`camelCase`, then every uppercase letter `X` becomes `_x`.

#### `kebabCase(text: string): string`

`camelCase`, then every uppercase letter `X` becomes `-x`.

```ts
import { camelCase, pascalCase, snakeCase, kebabCase } from 'my-gadgetry/converters/string'

camelCase('foo-bar_baz') // 'fooBarBaz'
pascalCase('foo-bar_baz') // 'FooBarBaz'
snakeCase('FooBar') // 'foo_bar'
kebabCase('fooBar') // 'foo-bar'
```

#### `hexdec(stringText: string): number`

Parses a hexadecimal string, ignoring any non-hex characters.

```ts
import { hexdec } from 'my-gadgetry/converters/string'

hexdec('ff') // 255
hexdec('#1a') // 26
```

### `my-gadgetry/fs`

#### `getAllFiles(startDir: string, options?: Options): string[]`

Recursively lists files (not directories) under `startDir`. Paths are built as `` `${dir}/${file}` `` and returned in directory-traversal order.

```ts
interface Options {
  include?: string[] // minimatch patterns; when non-empty, only matching files are returned
  exclude?: string[] // minimatch patterns; matching files and directories are skipped
  depth?: number // maximum depth relative to startDir (1 = direct children only); must be >= 1
}
```

Patterns are matched against the full path (including `startDir`). Passing `depth` lower than `1` throws `Error('Invalid depth, must be greater than 0')`; omit it for unlimited depth.

```ts
import { getAllFiles } from 'my-gadgetry/fs'

// src/foo.ts, src/foo/piyo.ts, src/foo/piyo/index.ts
getAllFiles('src') // ['src/foo/piyo/index.ts', 'src/foo/piyo.ts', 'src/foo.ts']
getAllFiles('src', { exclude: ['**/index.ts'] }) // ['src/foo/piyo.ts', 'src/foo.ts']
getAllFiles('src', { include: ['**/index.ts'] }) // ['src/foo/piyo/index.ts']
getAllFiles('src', { depth: 1 }) // ['src/foo.ts']
```

#### `readJsonFileSync<T = any>(path: string, encode: BufferEncoding = 'utf-8'): T`

Reads and parses a JSON file. Objects, arrays and strings are returned as parsed. Returns `{}` when the content is not valid JSON, or when it parses to a number, a boolean or `null` (i.e. whenever `isJson` is `false`). The type parameter only annotates the result; the content is not validated.

```ts
import { readJsonFileSync } from 'my-gadgetry/fs'

const pkg = readJsonFileSync<{ version: string }>('./package.json')
const list = readJsonFileSync<string[]>('./list.json') // ['a', 'b']
```

#### `getDepth(path: string): number`

Counts the segments of a relative path; `..` counts as `-1`. A leading `./` or `/` is ignored.

```ts
import { getDepth } from 'my-gadgetry/fs'

getDepth('hoge/foo/piyo.js') // 3
getDepth('./foo/hoge') // 2
getDepth('../foo/hoge') // 1
```

#### `isShallow(from: string, to: string, depth: number): boolean`

Returns `true` when `getDepth(path.relative(from, to)) <= depth`.

```ts
import { isShallow } from 'my-gadgetry/fs'

isShallow('/a', '/a/b', 1) // true
isShallow('/a', '/a/b/c', 1) // false
```

Also exported: the `Options` and `Stacks` interfaces and the `OPTIONS` default object (`{ include: [], exclude: [], depth: 0 }`).

### `my-gadgetry/path`

#### `getDirnameFromFileURL(url: string): string`

Returns the directory of a `file://` URL, i.e. the ESM equivalent of `__dirname`.

```ts
import { getDirnameFromFileURL } from 'my-gadgetry/path'

const __dirname = getDirnameFromFileURL(import.meta.url)
```

### `my-gadgetry/type-check`

| Function                                             | Returns `true` when                                                                                                                                 |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `getValueType(value: any): string`                   | (not a predicate) Returns the internal tag from `Object.prototype.toString`, e.g. `'Array'`, `'Null'`, `'Date'`.                                    |
| `isString(value: any): boolean`                      | `value` is a string.                                                                                                                                |
| `isBoolean(value: any): boolean`                     | `value` is a boolean.                                                                                                                               |
| `isArray(value: any): boolean`                       | `value` is an array.                                                                                                                                |
| `isObject(value: any): boolean`                      | `value` is a plain object tag (`'Object'`); `null`, arrays and dates are `false`.                                                                   |
| `isDate(value: any): boolean`                        | `value` is a `Date`.                                                                                                                                |
| `isNumber(value: any, allowString = false): boolean` | `value` is a finite number (`NaN` and `Infinity` are `false`). With `allowString`, a non-empty string that converts to a finite number also passes. |
| `isStringNumbers(name: string): boolean`             | the string consists only of digits (`0-9` or full-width `０-９`); no sign or decimal point.                                                         |
| `isUrlString(value: string): boolean`                | the string looks like an http(s) URL or a bare domain / IPv4 address, with optional port, path, query and fragment.                                 |
| `isJson(str: string): boolean`                       | `str` is a string that parses as JSON **and** the result is an object, an array or a string (numbers, booleans and `null` are `false`).             |

```ts
import { isNumber, isStringNumbers, isUrlString, isJson, getValueType } from 'my-gadgetry/type-check'

isNumber('1.5') // false
isNumber('1.5', true) // true
isNumber(NaN) // false
isStringNumbers('123') // true
isStringNumbers('1.2') // false
isUrlString('https://sub.example.co.jp/path?q=1#x') // true
isUrlString('localhost') // false
isJson('{"a":1}') // true
isJson('[1]') // true
isJson('1') // false
getValueType([]) // 'Array'
```

### `my-gadgetry/types/utilities`

Type-only exports.

| Type              | Description                                              |
| ----------------- | -------------------------------------------------------- |
| `Merge<T>`        | Flattens an intersection type into a single object type. |
| `AddOR<T, K, V>`  | `T` with property `K` widened to `T[K] \| V`.            |
| `Update<T, K, V>` | `T` with the type of property `K` replaced by `V`.       |
| `ToRecord<T>`     | `Record<keyof T, T[keyof T]>`.                           |

```ts
import type { AddOR, Update } from 'my-gadgetry/types/utilities'

interface User {
  id: number
  name: string
}

type UserWithNullableName = AddOR<User, 'name', null> // { id: number; name: string | null }
type UserWithStringId = Update<User, 'id', string> // { id: string; name: string }
```

## Docs

<!-- MD_HOPPER: BEGIN_LINKS:
all: true
linked: true
child: true
grandChild: false
parallel: false
-->

[Dev Ops][md_hopper:my-gadgetry-dev-ops]

<!-- MD_HOPPER: END_LINKS: --><!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->

[md_hopper:main]: ../../README.md 'MyPackages'
[md_hopper:inquirer-plugins]: ../inquirer-plugins/README.md 'inquirer-plugins'
[md_hopper:inquirer-plugins-table]: ../inquirer-plugins/src/lib/_internal/plugins/table/README.md 'TABLE PLUGIN'
[md_hopper:md-hopper]: ../md-hopper/README.md 'MD HOPPER'
[md_hopper:md-hopper-link]: ../md-hopper/src/lib/cli/commands/link/README.md 'LINK COMMAND'
[md_hopper:my-gadgetry-dev-ops]: ./src/lib/_internal/dev-ops/README.md 'Dev Ops'
[md_hopper:test]: ../test/README.md 'test'
[md_hopper:plugins-builder]: ../../plugins/builder/README.md 'builder'

<!-- MD_HOPPER: END_DEFINE_LINKS: -->
