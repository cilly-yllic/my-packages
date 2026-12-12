# firebase-rules-bundler

A small CLI that bundles Firebase Security Rules split across multiple files into the single rules file that Firebase expects.

Firestore and Cloud Storage rules must each be deployed as one file. As rules grow, that file becomes hard to maintain. With `firebase-rules-bundler` you keep your rules in small partial files and pull them into a main file with `// @import <path>` comments. The `bundle` command inlines every import (recursively, preserving indentation) and writes the result to an output file that you point `firebase.json` at.

## Installation

```bash
npm i -D firebase-rules-bundler
```

The package installs two equivalent executables: `firebase-rules-bundler` and the short alias `frb`. They run plain JavaScript; no TypeScript loader is required.

Run it with `npx`:

```bash
npx frb bundle
```

or from `package.json` scripts:

```json
{
  "scripts": {
    "rules:bundle": "frb bundle"
  }
}
```

```bash
npm run rules:bundle
npm run rules:bundle -- --only firestore
```

The package is developed and tested with Node.js 24.

## Quick start

### 1. Create a configuration file

Create `.frbrc.js` in your project root:

```js
export default {
  firestore: {
    directoryPath: 'firestore',
    main: 'firestore.main.rules',
    output: 'firestore.rules',
  },
  storage: [
    {
      directoryPath: 'storage',
      main: 'storage.main.rules',
      output: 'storage.rules',
    },
  ],
}
```

### 2. Lay out your rules

```text
.
├── .frbrc.js
├── firebase.json
├── firestore/
│   ├── firestore.main.rules      <- entry file (main)
│   ├── firestore.rules           <- generated (output)
│   ├── functions/
│   │   └── auth.rules
│   └── hero/
│       ├── index.rules
│       └── write.rules
└── storage/
    ├── storage.main.rules
    ├── storage.rules             <- generated
    └── images.rules
```

`firestore/firestore.main.rules`:

```
rules_version = '2';

// @import ./functions/auth.rules

service cloud.firestore {
  match /databases/{database}/documents {
    // @import ./hero/index.rules
  }
}
```

`firestore/functions/auth.rules`:

```
function isSignedIn() {
  return request.auth != null;
}
```

`firestore/hero/index.rules` (imports can be nested; the path is relative to this file):

```
match /heroes/{heroId} {
  allow read: if true;
  // @import ./write.rules
}
```

`firestore/hero/write.rules`:

```
allow write: if isSignedIn();
```

### 3. Bundle

```bash
npx frb bundle
```

```text
i  generate rule: firestore/firestore.rules
i  read rule: firestore/functions/auth.rules
✔  read rule: firestore/functions/auth.rules
i  read rule: firestore/hero/index.rules
i  read rule: firestore/hero/write.rules
✔  read rule: firestore/hero/write.rules
✔  read rule: firestore/hero/index.rules
✔  generate rule: firestore/firestore.rules
i  generate rule: storage/storage.rules
...
```

Resulting `firestore/firestore.rules`:

```
rules_version = '2';

function isSignedIn() {
  return request.auth != null;
}

service cloud.firestore {
  match /databases/{database}/documents {
    match /heroes/{heroId} {
      allow read: if true;
      allow write: if isSignedIn();
    }
  }
}
```

The output file is overwritten on every run, so treat it as a build artifact.

## Configuration file

### Location and format

- The file name must be exactly `.frbrc.js`. No other file names or formats are searched.
- The CLI looks for `.frbrc.js` in the current working directory first, then in each parent directory. The directory where it is found is the **project root**; every path in the configuration is resolved from there. This means you can run `frb` from a subdirectory of your project.
- The file is loaded with a dynamic `import()`, and its **default export** is used as the configuration. Use `export default { ... }` (an ES module). A CommonJS file using `module.exports = { ... }` also works, because Node exposes `module.exports` as the default export.

### Options

```ts
interface Config {
  firestore?: Target // a single target
  storage?: Target[] // zero or more targets (must be an array)
}

interface Target {
  directoryPath?: string
  main?: string
  output?: string
  doc?: boolean
}
```

Top-level keys:

| Key         | Type       | Required | Default                    | Description                                                                                |
| ----------- | ---------- | -------- | -------------------------- | ------------------------------------------------------------------------------------------ |
| `firestore` | `Target`   | No       | all Firestore defaults     | The Firestore rules target. There is exactly one.                                          |
| `storage`   | `Target[]` | No       | `[]` (no storage bundling) | Cloud Storage rules targets, one per entry (for example one per bucket). Must be an array. |

`Target` options:

| Option          | Type      | Default (firestore)      | Default (storage)      | Description                                                                                                     |
| --------------- | --------- | ------------------------ | ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| `directoryPath` | `string`  | `'firestore'`            | `'storage'`            | Directory containing the rules, relative to the project root.                                                   |
| `main`          | `string`  | `'firestore.main.rules'` | `'storage.main.rules'` | Entry file, relative to `directoryPath`.                                                                        |
| `output`        | `string`  | `'firestore.rules'`      | `'storage.rules'`      | File to write the bundled rules to, relative to `directoryPath` (not to the project root).                      |
| `doc`           | `boolean` | `false`                  | `false`                | Wrap every inlined file with marker comments (see [Doc comments](#doc-comments)). Can be overridden by `--doc`. |

Every option is optional. Omitted options, as well as empty strings, fall back to the defaults above.

### Firestore vs. Storage

- **`firestore`** is a single object. It is always bundled when `bundle` runs without `--only` (or with `--only firestore`), even if the key is missing from `.frbrc.js` — in that case the defaults are used, so `firestore/firestore.main.rules` must exist. If you only use Storage, run `frb bundle --only storage`.
- **`storage`** is an array, so you can bundle several Storage rules files (for example, one per bucket). Each entry gets the storage defaults for any option it omits. Passing an object instead of an array causes an error. With no `storage` key, nothing is bundled for Storage.

Example with two Storage targets:

```js
export default {
  firestore: { doc: true },
  storage: [
    { directoryPath: 'storage/default', main: 'main.rules', output: 'storage.rules' },
    { directoryPath: 'storage/uploads', main: 'main.rules', output: 'storage.rules' },
  ],
}
```

## The `@import` directive

```
// @import <path>
```

- **Syntax.** A line comment containing `@import` followed by a path. Whitespace around `//` and after `@import` is flexible (`//@import ./a.rules` works too). The path is the first run of non-whitespace characters after `@import`; anything after it on the line is ignored.
- **Put it on its own line.** Only whitespace may come before `//`. If other code precedes the comment on the same line (e.g. `allow read; // @import ./a.rules`), the import is not inlined correctly and a `(400: ... not found)` note is appended to that line in the output.
- **Path resolution.** The path is resolved relative to the directory of the file that contains the directive, not relative to the project root or the current working directory. Both `./hero/index.rules` and `hero/index.rules` work.
- **Nesting.** Imported files may contain `@import` directives themselves; they are resolved recursively, each relative to its own file.
- **Indentation.** The whitespace before `//` on the import line is prepended to every line of the imported file, so a partial written at column 0 lines up with where it is imported. Leading and trailing whitespace of the imported file as a whole is trimmed first.
- **Duplicates.** There is no de-duplication: importing the same file twice inlines its content twice.
- **Cycles.** Circular imports (a file that directly or indirectly imports itself) are not detected and make the CLI crash with `RangeError: Maximum call stack size exceeded`.
- **Missing files.** If an imported file does not exist, the CLI exits with an `ENOENT` error and the output file for that target is not written.
- Any file name or extension is allowed for partials; only the paths you reference are read.

### Doc comments

When `doc` is enabled (via `.frbrc.js` or `--doc true`), each inlined file is wrapped with a header that records the import path as written and the importing file (relative to the project root), plus a footer line:

```
    /**
     * @file ./hero/index.rules
     * @from firestore/firestore.main.rules
     */
    match /heroes/{heroId} {
      allow read: if true;
      /**
       * @file ./write.rules
       * @from firestore/hero/index.rules
       */
      allow write: if isSignedIn();
      //=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=- bottom of 【./write.rules】 =-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-
    }
    //=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=- bottom of 【./hero/index.rules】 =-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-
```

This makes it easy to trace a line in the generated file back to its source.

## CLI reference

```text
frb [options] [command]
```

`firebase-rules-bundler` and `frb` are interchangeable.

### Global options

| Option          | Description                  |
| --------------- | ---------------------------- |
| `-V, --version` | Print the package version.   |
| `-h, --help`    | List the available commands. |

### `bundle` (alias `b`)

Reads `.frbrc.js`, resolves all imports and writes the output file(s).

| Option            | Description                                                                                                                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--only <target>` | Bundle only one kind of rules: `firestore` (or `f`), or `storage` (or `s`; all storage targets). Without this option, or with any other value, both Firestore and all Storage targets are bundled.                                                                  |
| `--doc <boolean>` | `true` or `false`. Overrides the `doc` setting of every target for this run. The value is parsed as JSON, so values other than `true` / `false` cause an error.                                                                                                     |
| `--debug`         | Dry run: prints which rule types would be bundled and exits **without reading or writing any rules files**. Setting the environment variable `DEBUG=true` has the same effect. Note: the short form `-d` shown in `--help` does **not** enable this; use `--debug`. |
| `-h, --help`      | Show help for the command.                                                                                                                                                                                                                                          |

Examples:

```bash
# Bundle Firestore and all Storage targets
npx frb bundle

# Firestore only
npx frb bundle --only firestore
npx frb b --only f

# All Storage targets only
npx frb bundle --only s

# Force doc comments on for this run
npx frb bundle --doc true

# Force doc comments off, even if enabled in .frbrc.js
npx frb bundle --doc false

# Show which targets would be bundled, without writing anything
npx frb bundle --debug
```

### `help` (alias `h`)

Prints a banner with the package, Node.js and OS versions. For usage information use `frb --help` or `frb bundle --help`.

### Output

Progress is logged per file, e.g. `i  read rule: <path>` when a file starts being read and `✔  read rule: <path>` when it is done (on Windows `+` is used instead of `✔`). Paths in the log are relative to the project root.

There is no watch mode; run `frb bundle` again after changing your rules.

## Using with `firebase deploy`

Point `firebase.json` at the generated files:

```json
{
  "firestore": {
    "rules": "firestore/firestore.rules"
  },
  "storage": {
    "rules": "storage/storage.rules"
  }
}
```

Then bundle before deploying, for example with npm scripts:

```json
{
  "scripts": {
    "rules:bundle": "frb bundle",
    "deploy:rules": "frb bundle && firebase deploy --only firestore:rules,storage"
  }
}
```

The same applies to the emulators: run `frb bundle` before `firebase emulators:start`, and again whenever you change a partial file.

Whether to commit the generated files is up to you. Committing them makes the deployed rules reviewable in diffs; ignoring them avoids stale copies.

## Programmatic API

None. The package is a CLI only.

## License

MIT
