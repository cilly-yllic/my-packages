<!-- MD_HOPPER: ID: plugins-builder -->
<!-- MD_HOPPER: TITLE: builder -->
<!-- MD_HOPPER: OUTPUT: README.md -->

# builder

A private, local [Nx](https://nx.dev) plugin that provides the executors used to produce the publishable output of the packages in this workspace (`private: true`, not published to npm).

It is resolved by Nx as the npm workspace package `builder` (`plugins/*` is part of the root `workspaces`), and its executors are referenced as `builder:<executor>`.

## Executors

Defined in [`executors.json`](./executors.json). Both executors currently take no options (their `schema.json` has no properties).

### `builder:output`

Runs the following targets of the current project:

1. `build`: stops with `success: false` if the build fails.
2. `replace-aliases`: rewrites TypeScript path aliases in the build output. The workspace default in `nx.json` runs `tsc-alias -p '{projectRoot}/tsconfig.lib.json'`.
3. `generator`: e.g. `builder:generator` below, or `nx:noop` when the project does not need it.

It fails if any of these targets fails. Options given to the `output` target are passed through to those targets.

`nx.json` sets `"dependsOn": ["^output"]` for both `output` and `test`, so the `output` of dependency projects runs first, and `nx release` runs `npx nx run-many -t output` as its `preVersionCommand`.

### `builder:generator`

Writes a `package.json` for each entry point so that subpath imports resolve to the build output:

- Collects every file under `<projectRoot>/src/lib`, excluding paths that match `^_core`, `^_internal` or `\.json$`.
- For each file (`.ts` stripped), e.g. `types/key-type`, it removes and recreates `<projectRoot>/types/key-type/` and writes:

  ```json
  {
    "name": "@cilly/<projectName>-types-key-type",
    "types": "../../dist/lib/types/key-type.d.ts",
    "main": "../../dist/lib/types/key-type.js",
    "sideEffects": false
  }
  ```

- A directory named `modules` is skipped in the output path (`src/lib/modules/foo.ts` is written to `<projectRoot>/foo/package.json`).

The workspace root is taken from the current working directory, so run it through `nx` from the workspace root.

## Usage

Add the targets to a package's `project.json` (as in `packages/*/project.json`):

```json
{
  "targets": {
    "replace-aliases": {},
    "output": { "executor": "builder:output" },
    "generator": { "executor": "builder:generator" }
  }
}
```

`replace-aliases` is left empty so that it picks up the defaults from `nx.json`. Projects that do not need per-entry `package.json` files can set `"generator": { "executor": "nx:noop" }` instead (as `packages/firebase-contract` does).

Then run:

```bash
npx nx run <project>:output
```

## Building

Nx loads the executors from `dist` (see `executors.json`), so the plugin must be built before running any target that uses it. CI does this right after `npm ci`:

```bash
npx nx build --project=plugins/builder
```

The `build` target uses `@nx/js:tsc` and outputs to `plugins/builder/dist` (non-TypeScript files such as `schema.json` are copied as assets).

## Running unit tests

```bash
npx nx test builder
```

Runs [Vitest](https://vitest.dev/). There are no spec files yet (`passWithNoTests: true`).

<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->

<!-- MD_HOPPER: END_DEFINE_LINKS: -->
