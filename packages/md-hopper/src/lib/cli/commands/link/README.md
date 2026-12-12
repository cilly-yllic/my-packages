<!-- MD_HOPPER: ID: md-hopper-link -->
<!-- MD_HOPPER: TITLE: LINK COMMAND -->
<!-- MD_HOPPER: OUTPUT: README.md -->
<!-- MD_HOPPER: LOCK: true -->

# LINK COMMAND

Reference of the md-hopper CLI: the `link` command, its options, every directive and what gets rewritten. For an introduction and a quick start see the [package README](../../../../../README.md).

> **Note on the examples in this file:** md-hopper finds directives by plain text matching. It does **not** skip fenced code blocks or inline code, so a directive written inside a normal ` ``` ` block would be executed (or removed by `generate`). The examples below are therefore written as HTML `<pre>` blocks with `<` escaped as `&lt;`. See [Writing directive examples](#writing-directive-examples-in-processed-files).

## Usage

```bash
md-hopper link [options]
mdhopper link [options]
mdhop link [options]

# short alias
mdhop l [options]
```

`md-hopper`, `mdhopper` and `mdhop` are the same executable.

## How `link` works

1. Reads the settings: command-line options, then the `CONFIG` directive of the input file (`./README.md` by default), then the built-in defaults.
2. Scans the directory of the input file recursively and collects every file whose name is in `filenames` (default `README.md`), applying `include`, `exclude`, `skip-hidden` and `depth`.
3. Reads `ID`, `TITLE`, `OUTPUT` and `LOCK` from each collected file.
4. For every collected file that is not locked, rewrites the `LINK_NEXT_LINE`, `BEGIN_LINKS` and `BEGIN_DEFINE_LINKS` areas and writes the result to the file's `OUTPUT` (in the same directory).

With `--debug`, md-hopper stops after step 2: it prints the resolved settings, include / exclude patterns and target paths, and writes nothing.

## Options

| Option                    | Short | Default                    | Description                                                                                                                            |
| ------------------------- | ----- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `--input <filename>`      | `-i`  | `README.md`                | Root file, relative to the current directory. Its `CONFIG` is read and its directory is scanned. Must be a file path, not a directory. |
| `--skip-hidden <boolean>` | `-s`  | `true`                     | `true` / `false`. When `true`, files and directories whose name starts with `.` are skipped.                                           |
| `--include <strings>`     | `-I`  | none (all files)           | Comma separated glob patterns, relative to the scanned directory. Only files matching one of them are collected.                       |
| `--exclude <strings>`     | `-E`  | none (`node_modules` only) | Comma separated glob patterns, relative to the scanned directory. Matching files and directories are skipped.                          |
| `--filenames <strings>`   | `-f`  | `README.md`                | Comma separated file names to collect, e.g. `README.md,CHANGELOG.md`.                                                                  |
| `--output <filename>`     | `-o`  | `README.md`                | File name the result is written to, for files that have no `OUTPUT` directive.                                                         |
| `--depth <number>`        | `-D`  | `0` (unlimited)            | Maximum scan depth. `1` = only the scanned directory itself, `2` = plus its direct subdirectories, and so on.                          |
| `--debug`                 | `-d`  | `false`                    | Dry run: print the settings and target paths, write nothing.                                                                           |
| `--help`                  | `-h`  |                            | Show the help of the command.                                                                                                          |

Notes:

- Glob patterns are matched with [minimatch](https://github.com/isaacs/minimatch) against the absolute path of the scanned directory joined with your pattern, so write patterns such as `src/**/*` or `dist/**/*`.
- `node_modules` is always excluded, whatever `exclude` contains.
- `include` filters files only; directories are still traversed.
- A per-file `OUTPUT` directive takes precedence over `--output`.
- A numeric `--depth` of `0` cannot override a `depth` set in `CONFIG`; remove it from `CONFIG` instead.

Examples:

```bash
# dry run: see which files would be processed
mdhop link --debug

# also process CHANGELOG.md files, skip the dist directory
mdhop link -f README.md,CHANGELOG.md -E 'dist/**/*'

# use docs/README.md as the root file (and scan only docs/)
mdhop link -i docs/README.md

# include hidden directories such as .github
mdhop link -s false
```

## Settings priority

| Setting       | 1. command line | 2. `CONFIG` of the input file | 3. default         |
| ------------- | --------------- | ----------------------------- | ------------------ |
| `skip-hidden` | `-s`            | `skip-hidden`                 | `true`             |
| `include`     | `-I`            | `include`                     | none               |
| `exclude`     | `-E`            | `exclude`                     | none               |
| `filenames`   | `-f`            | `filenames`                   | `README.md`        |
| `depth`       | `-D`            | `depth`                       | `0` (unlimited)    |
| `output`      | `-o`            | (not read from `CONFIG`)      | `README.md`        |
| `input`       | `-i`            |                               | `README.md` in `.` |

The per-file `OUTPUT` directive overrides the resulting `output` for that file.

## Directive syntax

A directive is an HTML comment that starts with `MD_HOPPER:`, followed by the directive name and a colon.

- Single value directives (`ID`, `TITLE`, `OUTPUT`, `LOCK`) put the value on the same line.
- Directives with fields (`CONFIG`, `LINK_NEXT_LINE`, `BEGIN_LINKS`) put one `key: value` pair per line.
- Marker directives (`END_LINKS`, `BEGIN_DEFINE_LINKS`, `END_DEFINE_LINKS`) have no value.

<pre><code>&lt;!-- MD_HOPPER: ID: my-package --&gt;

&lt;!-- MD_HOPPER: BEGIN_LINKS:
child: true
--&gt;

&lt;!-- MD_HOPPER: END_LINKS: --&gt;
</code></pre>

Rules for fields:

- Only `true` and `false` are treated as booleans. Any other non-empty value is a string, and a string counts as "on" for boolean fields.
- Do not add comments after a value. A line with more than one `:` (for example `child: true # optional: default false`) is ignored, and `child: false # off` is read as the string `false # off`, which counts as **on**. In `CONFIG`, `skip-hidden: true # comment` makes the command fail.
- Values cannot contain `:`.

## Root file settings: `CONFIG`

`CONFIG` is read only from the input file (`./README.md`, or the file given with `-i`). It is optional; an empty `CONFIG` uses the defaults.

| Field         | Type                       | Default         | Description                                                  |
| ------------- | -------------------------- | --------------- | ------------------------------------------------------------ |
| `skip-hidden` | `true` / `false`           | `true`          | Skip files and directories whose name starts with `.`.       |
| `include`     | comma separated glob list  | none            | Only collect files matching one of the patterns.             |
| `exclude`     | comma separated glob list  | none            | Skip matching files and directories (`node_modules` always). |
| `filenames`   | comma separated file names | `README.md`     | File names to collect.                                       |
| `depth`       | number                     | `0` (unlimited) | Maximum scan depth (see `--depth`).                          |

Any other key, including `output`, is ignored. Use `-o` or the per-file `OUTPUT` directive instead.

<pre><code>&lt;!-- MD_HOPPER: CONFIG:
skip-hidden: true
include: src/**/*,libs/**/*
exclude: dist/**/*
filenames: README.md,CHANGELOG.md
depth: 3
--&gt;
</code></pre>

## File attributes: `ID`, `TITLE`, `OUTPUT`, `LOCK`

These describe the file itself and can be placed anywhere in it (usually at the top). The first occurrence of each is used.

| Directive | Default                   | Description                                                                                                                                                                                                                                      |
| --------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ID`      | empty                     | Identifier of the file. Links to it are named `md_hopper:<ID>` and `LINK_NEXT_LINE` refers to it. Give every file a unique ID: files without one all get the same name `md_hopper:`.                                                             |
| `TITLE`   | first heading of the file | Link text used by other files. Without `TITLE`, the first Markdown heading is used (or the first non-empty line if there is no heading), with the characters `[`, `]`, `(`, `)` and `:` removed. If that is empty, the `ID`, then the file path. |
| `OUTPUT`  | `--output` / `README.md`  | File name, in the same directory, that the processed result is written to. The source file itself is only read. Links from other files point to this output file.                                                                                |
| `LOCK`    | `false`                   | `true` / `false`. When `true` the file is never rewritten, but other files can still link to it. Use only `true` or `false`.                                                                                                                     |

<pre><code>&lt;!-- MD_HOPPER: ID: my-package --&gt;
&lt;!-- MD_HOPPER: TITLE: My Package --&gt;
&lt;!-- MD_HOPPER: OUTPUT: README.md --&gt;
&lt;!-- MD_HOPPER: LOCK: false --&gt;

# my-package
</code></pre>

> When you collect other file names than `README.md` (for example with `filenames: README.md,CHANGELOG.md`), give those files an `OUTPUT` with their own name (`OUTPUT: CHANGELOG.md`). Otherwise their result is written to `README.md` in the same directory and overwrites it.

## Link one line: `LINK_NEXT_LINE`

Turns the next non-empty line after the comment into a link to another collected file.

| Field    | Required | Default | Description                                                                       |
| -------- | -------- | ------- | --------------------------------------------------------------------------------- |
| `id`     | yes      |         | `ID` of the target file. If no other collected file has this ID, nothing changes. |
| `inline` | no       | `false` | `true`: turn the line itself into the link. `false`: insert a link line above it. |

What happens to the line:

- **The line already links to `md_hopper:<id>`:** nothing changes, so running the command again is safe.
- **The line contains another link** (`[text](url)` or `[text][ref]`): the line is replaced by a link whose text is the line up to and including the old link text. Text after the old link is dropped. The original line is kept in a `BEFORE_GENERATE_LINK` comment with a timestamp.
- **`inline: true`:** a list item or heading keeps its marker and its text becomes the link; any other line is wrapped as a whole.
- **`inline: false`:** a new line `[<TITLE of target>][md_hopper:<id>]` is inserted above the line. It is not separated by a blank line, so it renders in the same paragraph.

Input:

<pre><code>&lt;!-- MD_HOPPER: LINK_NEXT_LINE:
id: a
inline: true
--&gt;
- Item A

&lt;!-- MD_HOPPER: LINK_NEXT_LINE:
id: b
inline: true
--&gt;
## Heading B

&lt;!-- MD_HOPPER: LINK_NEXT_LINE:
id: c
--&gt;
Some paragraph about c
</code></pre>

Result (the targets have the IDs `a`, `b`, `c` and the title `C pkg` for `c`):

<pre><code>&lt;!-- MD_HOPPER: LINK_NEXT_LINE:
id: a
inline: true
--&gt;
- [Item A][md_hopper:a]

&lt;!-- MD_HOPPER: LINK_NEXT_LINE:
id: b
inline: true
--&gt;
## [Heading B][md_hopper:b]

&lt;!-- MD_HOPPER: LINK_NEXT_LINE:
id: c
--&gt;
[C pkg][md_hopper:c]
Some paragraph about c
</code></pre>

Files linked this way are added to the link definitions of the file.

## Link lists: `BEGIN_LINKS` / `END_LINKS`

Everything between `BEGIN_LINKS` and the next directive (normally `END_LINKS`) is replaced with one `[<TITLE>][md_hopper:<ID>]` line per linked file. If the file has no `END_LINKS`, one is inserted after the list.

| Field        | Default | Description                                                                                                      |
| ------------ | ------- | ---------------------------------------------------------------------------------------------------------------- |
| `all`        | `false` | Link every other collected file, wherever it is. When `true`, `parallel`, `child` and `grandChild` are not used. |
| `parallel`   | `false` | Link other collected files in the same directory (e.g. `CHANGELOG.md` next to `README.md`).                      |
| `child`      | `false` | Link collected files exactly one directory below this file.                                                      |
| `grandChild` | `false` | Link collected files two or more directories below this file.                                                    |
| `linked`     | `false` | `false`: leave out files that this file already links with `LINK_NEXT_LINE`. `true`: list them anyway.           |

Files in parent or unrelated directories are only listed with `all: true` (or linked one by one with `LINK_NEXT_LINE`). The list is ordered parallel, then child, then grandChild files, each in scan order.

<pre><code>&lt;!-- MD_HOPPER: BEGIN_LINKS:
all: false
linked: false
child: true
grandChild: true
parallel: true
--&gt;

&lt;!-- MD_HOPPER: END_LINKS: --&gt;
</code></pre>

Use one `BEGIN_LINKS` block per file: when a file has several, all of them list the files selected by the last block's `all` / `parallel` / `child` / `grandChild` fields.

## Link definitions: `BEGIN_DEFINE_LINKS` / `END_DEFINE_LINKS`

You do not need to write these yourself. Everything between `BEGIN_DEFINE_LINKS` and the next directive is replaced with the reference definitions of all files linked by `BEGIN_LINKS` and `LINK_NEXT_LINE`:

<pre><code>&lt;!-- MD_HOPPER: BEGIN_DEFINE_LINKS: --&gt;
[md_hopper:docs]: ./docs/README.md 'Documentation'
[md_hopper:guide]: ./docs/guide/README.md 'Getting Started Guide'
&lt;!-- MD_HOPPER: END_DEFINE_LINKS: --&gt;
</code></pre>

The path is relative to the current file and points to the target's `OUTPUT` file; the quoted text is the target's `TITLE`. If the file has no `BEGIN_DEFINE_LINKS`, the block is appended at the end of the file (empty if nothing is linked). If it has no `END_DEFINE_LINKS`, one is added.

You can move the block anywhere in the file, for example above a "License" section; md-hopper keeps it where it is.

## What gets rewritten

For every collected file whose `LOCK` is not `true`, the output file is written even if nothing changed. Inside it:

| Part of the file                                   | What happens                                                                                                    |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Text outside the areas below                       | Kept as is.                                                                                                     |
| `LINK_NEXT_LINE` comment                           | Rewritten with its fields as `key: value` lines (lines that could not be parsed are dropped).                   |
| First non-empty line after `LINK_NEXT_LINE`        | Turned into a link (see above).                                                                                 |
| `BEGIN_LINKS` comment                              | Rewritten with its fields as `key: value` lines (lines that could not be parsed are dropped).                   |
| From `BEGIN_LINKS` up to the next directive        | Replaced with the link list. `END_LINKS` is inserted when missing.                                              |
| From `BEGIN_DEFINE_LINKS` up to the next directive | Replaced with the definitions. The block is appended when missing, `END_DEFINE_LINKS` is inserted when missing. |

`ID`, `TITLE`, `OUTPUT`, `LOCK`, `CONFIG`, `END_LINKS` and `END_DEFINE_LINKS` comments and the text after them are kept.

## Other commands

### `generate` (alias `g`)

Interactively writes directives into your files. Most values are asked with prompts; prompt answers take precedence over the matching command-line options.

```bash
mdhop generate            # same as --type rc
mdhop generate -t rc
mdhop generate -t link
```

- `-t rc` asks for the root file path, `skip-hidden`, `include`, `exclude`, `filenames`, output file name and depth. It removes the existing `CONFIG` of that file (the file is created if it does not exist) and writes a new `CONFIG` at the top of it. (`link` does not read `output` from `CONFIG`.)
- `-t link` asks for a path (default `.`) and how to generate IDs:
  - `path` (default): built from the file path relative to the current directory, e.g. `packages/foo/README.md` becomes `packages-foo-rmd`.
  - `random`: a UUID.
  - `manual`: you type the ID (only offered when the path is a file).

  For a directory (a path without an extension) it also asks the scan settings; for a file it asks the title and whether to lock it. Then an editable table ([inquirer-plugins](https://www.npmjs.com/package/inquirer-plugins) table plugin) shows `filepath`, `id`, `title`, `output` and `lock` for each file. After you confirm, the `ID`, `TITLE`, `OUTPUT` and `LOCK` directives of each file are replaced by new ones at the top of the file (empty values and `lock: false` are not written). Cancelling the table aborts without writing.

Check the `output` column before confirming: it is pre-filled with `README.md` for every file, including files such as `CHANGELOG.md`.

Other options of `generate`: `-s, --skip-hidden`, `-I, --include`, `-E, --exclude`, `-f, --filenames`, `-o, --output`, `-i, --input`, `-G, --id-gen <path|random|manual>`, `--id`, `-T, --title`, `-L, --lock`, `-D, --depth`, `-d, --debug`.

### `help` (alias `h`)

```bash
mdhop help
```

Shows the md-hopper banner and the versions of md-hopper, Node.js and the OS. For usage, use `mdhop --help` or `mdhop <command> --help`.

## Writing directive examples in processed files

md-hopper looks for the text `<!--` + `MD_HOPPER:` anywhere in a file, including inside fenced code blocks and inline code. A directive written in a code block is therefore treated as real: a `BEGIN_LINKS` example would be filled with links and swallow the rest of the code block, and `generate -t link` removes `ID` / `TITLE` / `OUTPUT` / `LOCK` examples.

To show an example in a file that md-hopper processes, write it as an HTML `<pre><code>` block and escape `<` as `&lt;` (and `>` as `&gt;`). It renders exactly like a code block, but md-hopper does not see a directive in it:

```html
<pre><code>&lt;!-- MD_HOPPER: ID: my-package --&gt;
</code></pre>
```

## Tips and caveats

- Run `mdhop link --debug` first and commit your files before the first real run.
- Give every collected file a unique `ID`.
- Run the command from the directory that contains the input file, or pass it with `-i`. Without `-i`, `./README.md` must exist.
- `skip-hidden` is applied to the absolute path: when the project itself is inside a directory whose name starts with `.`, nothing is collected unless you pass `-s false`.
- Directories are compared by path prefix, so a sibling directory whose name starts with the current directory's name (for example `pkg` and `pkg-extra`) is treated as below it by `child` / `grandChild`.
- Generated links are written one per line without list markers, so Markdown renders a list of them as one paragraph.

<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->

<!-- MD_HOPPER: END_DEFINE_LINKS: -->
