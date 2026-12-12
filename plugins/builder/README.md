<!-- MD_HOPPER: ID: plugins-builder -->
<!-- MD_HOPPER: TITLE: builder -->
<!-- MD_HOPPER: OUTPUT: README.md -->

# builder

A private, local [Nx](https://nx.dev) plugin that provides the executors used to produce the publishable output of the packages in this workspace (`private: true`, not published to npm).

It is resolved by Nx as the npm workspace package `builder` (`plugins/*` is part of the root `workspaces`), and its executors are referenced as `builder:<executor>`.

## Executors

Defined in [`executors.json`](./executors.json).

### `builder:output`

Runs the following targets of the current project one at a time, waiting for each to finish before starting the next:

1. `build`
2. `replace-aliases`: rewrites TypeScript path aliases in the build output. The workspace default in `nx.json` runs `tsc-alias -p '{projectRoot}/tsconfig.lib.json'`.
3. `generator`: e.g. `builder:generator` below, or `nx:noop` when the project does not need it.

It stops at the first target that fails (or throws) and returns `success: false` without running the rest. Options given to the `output` target are passed through to those targets. It takes no options of its own.

`nx.json` sets `"dependsOn": ["^output", "build", "typecheck"]` for `output`: the `output` of dependency projects runs first, and the project's own `build` / `typecheck` tasks (which also write to `dist`) finish before `output` replaces the aliases, so they cannot overwrite the replaced files in the same run. `test` depends on `^output`, and `nx release` runs `npx nx run-many -t output` as its `preVersionCommand`.

### `builder:generator`

Writes a `package.json` for each entry point so that subpath imports resolve to the build output. Collecting and writing the files is done by `my-gadgetry/dev-ops/package-generator/generate-alias` (`getAliases`, `getAliasManifests`, `writePackageJson`).

1. Collects every file under `<projectRoot>/<srcDir>` and strips `.ts` (`types/key-type.ts` → `types/key-type`).
2. Skips paths that match any of `excludes`, and keeps only TypeScript modules (`<entry>.ts` must exist), so files such as `firestore.rules` or `README.md` are never entries.
3. With `exportedOnly` (default), keeps only entries whose output directory is a subpath of the `exports` field of the project's `package.json` (e.g. `"./types/key-type"`). When the `package.json` has no `exports`, all entries are kept.
4. Removes the output directories once, then writes for each entry, e.g. `<projectRoot>/types/key-type/package.json`:

   ```json
   {
     "name": "@cilly/<projectName>-types-key-type",
     "types": "../../dist/lib/types/key-type.d.ts",
     "main": "../../dist/lib/types/key-type.js",
     "sideEffects": false
   }
   ```

   A path segment equal to `ignoreDirectory` is dropped from the output directory (`src/lib/modules/foo.ts` is written to `<projectRoot>/foo/package.json`). Output directories outside the project root (including through symbolic links) are rejected.

The project root is resolved from the Nx workspace root (`context.root`), not from the current working directory.

Options (all optional):

| Option            | Default                                                                          | Description                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `author`          | `@cilly`                                                                         | Scope of the generated `name`.                                                                                  |
| `name`            | project name                                                                     | Package name used in the generated `name`.                                                                      |
| `srcDir`          | `src/lib`                                                                        | Directory to collect the entries from, relative to the project root.                                            |
| `outputDir`       | `dist/lib`                                                                       | Build output directory that `main` / `types` point to, relative to the project root.                            |
| `excludes`        | `^_core`, `^_internal`, `\.json$`, `\.d$`, `\.(spec\|test)$`, `(^\|/)__tests__/` | Regular expressions tested against each entry (relative to `srcDir`, without `.ts`). Replaces the default list. |
| `ignoreDirectory` | `modules`                                                                        | Path segment dropped from the output directory.                                                                 |
| `exportedOnly`    | `true`                                                                           | Only write entries listed in the `exports` of the project's `package.json`.                                     |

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

`executors.json` points to `dist`, so build the plugin before running any target that uses it. CI does this right after `npm ci`:

```bash
npx nx build --project=plugins/builder
```

The `build` target uses `@nx/js:tsc` and outputs to `plugins/builder/dist` (non-TypeScript files such as `schema.json` are copied as assets).

The plugin depends on the workspace package `my-gadgetry`, so `build` first builds `my-gadgetry` (`^build`). `builder:generator` loads `my-gadgetry/dev-ops/package-generator/generate-alias` with a dynamic `import()` when it runs (my-gadgetry is ESM only). The modules reachable from that entry use relative imports instead of the `~internal` / `~core` path aliases, so they work right after `my-gadgetry`'s `build`, before its `replace-aliases`. There is no build cycle: `my-gadgetry`'s own `output` target uses these executors, but its `generator` step runs after its own `build`.

## Running unit tests

```bash
npx nx test builder
```

Runs [Vitest](https://vitest.dev/). The specs are in `src/executors/*/__tests__`: the `output` spec mocks `runExecutor` to check the order and fail-fast behaviour, and the `generator` spec runs the executor against a temporary workspace (it imports the built `my-gadgetry`, which `test`'s `^output` dependency provides).

<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->

<!-- MD_HOPPER: END_DEFINE_LINKS: -->
