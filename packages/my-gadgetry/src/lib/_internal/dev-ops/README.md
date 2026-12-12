<!-- MD_HOPPER: ID: my-gadgetry-dev-ops -->
<!-- MD_HOPPER: TITLE: Dev Ops -->
<!-- MD_HOPPER: OUTPUT: README.md -->

# Dev Ops

Build-time helpers for package maintenance. Import them from `my-gadgetry/dev-ops/package-generator/generate-alias` (Node.js only; uses `fs-extra`).

## Package generator: generate-alias

Generates small "alias" `package.json` files at the package root, one per module, so that each sub-path of a package (e.g. `my-gadgetry/type-check`) has a directory with a `package.json` whose `main` / `types` point into the build output.

The process has two steps:

1. `getAliases` lists the module files under the source directory.
2. `writePackageJson` writes one `package.json` per module.

### `getAliases(path: string, excludes: string[]): string[]`

Lists every file under `path` recursively and returns its path relative to `path`, with the `.ts` extension removed. Entries matching any of the `excludes` regular expressions (joined with `|` and tested against the relative path) are removed.

```ts
import { getAliases } from 'my-gadgetry/dev-ops/package-generator/generate-alias'

// src/lib/modules/color.ts, src/lib/modules/converters/array.ts, src/lib/_internal/color.ts, ...
getAliases('packages/my-gadgetry/src/lib', ['^_core', '^_internal', '\\.json$'])
// ['modules/color', 'modules/converters/array', ..., 'modules/type-check', 'modules/types/utilities']
```

### `writePackageJson(prefix, author, name, outputDir, aliases, ignoreDirectory = '')`

| Parameter         | Type       | Description                                                                                          |
| ----------------- | ---------- | ---------------------------------------------------------------------------------------------------- |
| `prefix`          | `string`   | Package root directory; the alias directories are created here.                                      |
| `author`          | `string`   | Scope used for the generated `name`, e.g. `'@cilly'`.                                                |
| `name`            | `string`   | Package name used for the generated `name`.                                                          |
| `outputDir`       | `string`   | Build output directory relative to `prefix`, e.g. `'dist/lib'`.                                      |
| `aliases`         | `string[]` | Module paths, usually from `getAliases`.                                                             |
| `ignoreDirectory` | `string`   | A path segment dropped from the alias directory, e.g. `'modules'` so that `modules/fs` becomes `fs`. |

For each alias it:

1. computes the output directory: the alias segments without `ignoreDirectory`;
2. **deletes** that directory under `prefix` if it exists, and recreates it empty;
3. writes `package.json` into it:

```json
{
  "name": "<author>/<name>-<alias segments joined with ->",
  "types": "<relative path back to prefix>/<outputDir>/<alias>.d.ts",
  "main": "<relative path back to prefix>/<outputDir>/<alias>.js",
  "sideEffects": false
}
```

Example:

```ts
import { getAliases, writePackageJson } from 'my-gadgetry/dev-ops/package-generator/generate-alias'

const root = 'packages/my-gadgetry'
const aliases = getAliases(`${root}/src/lib`, ['^_core', '^_internal', '\\.json$'])
writePackageJson(root, '@cilly', 'my-gadgetry', 'dist/lib', aliases, 'modules')
```

For the alias `modules/converters/array` this writes `packages/my-gadgetry/converters/array/package.json`:

```json
{
  "name": "@cilly/my-gadgetry-modules-converters-array",
  "types": "../../dist/lib/modules/converters/array.d.ts",
  "main": "../../dist/lib/modules/converters/array.js",
  "sideEffects": false
}
```

### Use in this monorepo

The `generator` target of the packages (`"generator": { "executor": "builder:generator" }` in `project.json`) runs the same logic through the local Nx plugin in `plugins/builder` (`src/executors/generator`), which keeps its own copy of these functions. It runs `getAliases` on `<project root>/src/lib` with the excludes `['^_core', '^_internal', '\\.json$']` and then `writePackageJson` with author `@cilly`, the Nx project name, output directory `dist/lib` and `ignoreDirectory` `'modules'`:

```bash
npx nx run my-gadgetry:generator
```

The generated directories (`color/`, `converters/`, `fs/`, ...) are ignored by git.

<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->

<!-- MD_HOPPER: END_DEFINE_LINKS: -->
