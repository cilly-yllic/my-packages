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

`generateAliasPackageJsons` runs both with the defaults used in this monorepo.

### `getAliases(path: string, excludes: string[]): string[]`

Lists every file under `path` recursively and returns its path relative to `path` (separated by `/`), with the `.ts` extension removed. `path` is used as a plain path, so it may contain regular expression special characters such as `.`, `+` or `(`. Entries matching any of the `excludes` regular expressions (joined with `|` and tested against the relative path) are removed.

```ts
import { getAliases } from 'my-gadgetry/dev-ops/package-generator/generate-alias'

// src/lib/modules/color.ts, src/lib/modules/converters/array.ts, src/lib/_internal/color.ts, ...
getAliases('packages/my-gadgetry/src/lib', ['^_core', '^_internal', '\\.json$'])
// ['modules/color', 'modules/converters/array', ..., 'modules/type-check', 'modules/types/utilities']
```

### `writePackageJson(prefix, author, name, outputDir, aliases, ignoreDirectory = ''): AliasManifest[]`

| Parameter         | Type       | Description                                                                                          |
| ----------------- | ---------- | ---------------------------------------------------------------------------------------------------- |
| `prefix`          | `string`   | Package root directory; the alias directories are created here.                                      |
| `author`          | `string`   | Scope used for the generated `name`, e.g. `'@cilly'`.                                                |
| `name`            | `string`   | Package name used for the generated `name`.                                                          |
| `outputDir`       | `string`   | Build output directory relative to `prefix`, e.g. `'dist/lib'`.                                      |
| `aliases`         | `string[]` | Module paths, usually from `getAliases`.                                                             |
| `ignoreDirectory` | `string`   | A path segment dropped from the alias directory, e.g. `'modules'` so that `modules/fs` becomes `fs`. |

It works in two phases:

1. **Clean once.** It computes every output directory (the alias segments without `ignoreDirectory`) and **deletes** each of them under `prefix` once, before writing anything. A directory nested in another generated directory is removed together with its ancestor. Other directories under `prefix` are left untouched.
2. **Write.** It creates each output directory and writes `package.json` into it. Nothing is deleted after writing, so when `foo.ts` and `foo/bar.ts` sit side by side both `foo/package.json` and `foo/bar/package.json` are kept, in any order of `aliases`.

If an output directory is empty (an alias consisting only of `ignoreDirectory`, which would point at `prefix` itself) or resolves outside `prefix`, it throws `Error('Invalid output directory ...')` before deleting or writing anything. Symbolic links are taken into account: the real path of the deepest existing parent of each output directory must be inside the real path of `prefix`, so an alias such as `link/data` where `link` points outside `prefix` (or is a broken link) is rejected. An output directory that is itself a symbolic link is replaced: only the link is removed, never its target.

Each `package.json` has the form:

```json
{
  "name": "<author>/<name>-<alias segments joined with ->",
  "types": "<relative path back to prefix>/<outputDir>/<alias>.d.ts",
  "main": "<relative path back to prefix>/<outputDir>/<alias>.js",
  "sideEffects": false
}
```

It returns the written entries as `AliasManifest[]` (`{ outputPath: string; pkgManifest: AliasPackageJson }`). `getAliasManifests(author, name, outputDir, aliases, ignoreDirectory = '')` computes the same entries without touching the file system.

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

### `generateAliasPackageJsons(options: GenerateAliasPackageJsonsOptions): AliasManifest[]`

Runs `getAliases(join(packageRoot, srcDir), excludes)` and passes the result to `writePackageJson(packageRoot, author, name, outputDir, aliases, ignoreDirectory)`.

| Option            | Type       | Default                                                           | Description                                                                         |
| ----------------- | ---------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `packageRoot`     | `string`   | (required)                                                        | Package root; absolute, or relative to the current directory (e.g. workspace root). |
| `author`          | `string`   | (required)                                                        | Scope used for the generated `name`.                                                |
| `name`            | `string`   | (required)                                                        | Package name used for the generated `name`.                                         |
| `srcDir`          | `string`   | `'src/lib'`                                                       | Source directory relative to `packageRoot`.                                         |
| `outputDir`       | `string`   | `'dist/lib'`                                                      | Build output directory relative to `packageRoot`.                                   |
| `excludes`        | `string[]` | `DEFAULT_ALIAS_EXCLUDES` (`['^_core', '^_internal', '\\.json$']`) | Passed to `getAliases`.                                                             |
| `ignoreDirectory` | `string`   | `'modules'`                                                       | Passed to `writePackageJson`.                                                       |

```ts
import { join } from 'path'
import { generateAliasPackageJsons } from 'my-gadgetry/dev-ops/package-generator/generate-alias'

generateAliasPackageJsons({
  packageRoot: join(workspaceRoot, 'packages/my-gadgetry'),
  author: '@cilly',
  name: 'my-gadgetry',
})
```

### Use in this monorepo

The `generator` target of the packages (`"generator": { "executor": "builder:generator" }` in `project.json`) runs the same logic through the local Nx plugin in `plugins/builder` (`src/executors/generator`), which keeps its own copy of these functions (that copy has not yet received the fixes described above). It runs `getAliases` on `<project root>/src/lib` with the excludes `['^_core', '^_internal', '\\.json$']` and then `writePackageJson` with author `@cilly`, the Nx project name, output directory `dist/lib` and `ignoreDirectory` `'modules'`:

```bash
npx nx run my-gadgetry:generator
```

The generated directories (`color/`, `converters/`, `fs/`, ...) are ignored by git. List each top-level generated directory in the `files` field of `package.json` so that it is published.

<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->

<!-- MD_HOPPER: END_DEFINE_LINKS: -->
