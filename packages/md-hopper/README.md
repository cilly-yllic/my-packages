<!-- MD_HOPPER: ID: md-hopper -->
<!-- MD_HOPPER: TITLE: MD HOPPER -->
<!-- MD_HOPPER: OUTPUT: README.md -->
<!-- MD_HOPPER: CONFIG: -->

# MD HOPPER

md-hopper is a CLI that recursively scans a directory tree for README.md files (or other file names you choose) and writes links between them.
You mark the places where links should go with HTML comments (directives), run `mdhop link`, and md-hopper fills in the link lists and the Markdown link reference definitions for you.

This keeps README files scattered across a monorepo or a large project connected, without maintaining relative paths by hand.

- Directives are plain HTML comments, so they are invisible when the Markdown is rendered.
- Links are written as reference-style links (`[Title][md_hopper:<id>]`) with the definitions collected in one block, so the files stay readable.
- Running the command again regenerates the same blocks, so you can re-run it whenever files are added, moved or renamed.

## Requirements

- Node.js `^22.13.0 || >=23.5.0` (the `engines` field of `package.json`)

## Installation

Global install:

```bash
npm i -g md-hopper
```

As a devDependency of your project:

```bash
npm i -D md-hopper
```

Or run it without installing:

```bash
npx md-hopper link
```

The package provides three equivalent executables: `md-hopper`, `mdhopper` and `mdhop`.

## Quick start

Create the following files. Each file gets an `ID` directive; the root file also gets a `BEGIN_LINKS` / `END_LINKS` pair that marks where the link list goes.

```text
.
├── README.md
└── docs
    ├── README.md
    └── guide
        └── README.md
```

`README.md`

<pre><code>&lt;!-- MD_HOPPER: ID: root --&gt;

# My Project

## Documents

&lt;!-- MD_HOPPER: BEGIN_LINKS:
child: true
grandChild: true
--&gt;

&lt;!-- MD_HOPPER: END_LINKS: --&gt;
</code></pre>

`docs/README.md`

<pre><code>&lt;!-- MD_HOPPER: ID: docs --&gt;
&lt;!-- MD_HOPPER: TITLE: Documentation --&gt;

# Docs index
</code></pre>

`docs/guide/README.md`

<pre><code>&lt;!-- MD_HOPPER: ID: guide --&gt;

# Getting Started Guide
</code></pre>

Run the command in the root directory:

```bash
mdhop link
```

`README.md` now contains the links and their definitions:

<pre><code>&lt;!-- MD_HOPPER: ID: root --&gt;

# My Project

## Documents

&lt;!-- MD_HOPPER: BEGIN_LINKS:
child: true
grandChild: true
--&gt;

- [Documentation][md_hopper:docs]
- [Getting Started Guide][md_hopper:guide]

&lt;!-- MD_HOPPER: END_LINKS: --&gt;

&lt;!-- MD_HOPPER: BEGIN_DEFINE_LINKS: --&gt;

[md_hopper:docs]: ./docs/README.md 'Documentation'
[md_hopper:guide]: ./docs/guide/README.md 'Getting Started Guide'

&lt;!-- MD_HOPPER: END_DEFINE_LINKS: --&gt;
</code></pre>

A few things to notice:

- The links are written as a Markdown list, so they render as a list.
- The link text is the `TITLE` directive if present (`Documentation`), otherwise the first heading of the file (`Getting Started Guide`).
- `child: true` lists files exactly one directory below, `grandChild: true` lists files two or more directories below.
- The definitions block was appended because the file did not have one yet. Every other scanned file that is not locked is rewritten too; files without links simply get an empty `BEGIN_DEFINE_LINKS` / `END_DEFINE_LINKS` block at the end.
- Running `mdhop link` again produces the same result.

> **Tip:** `mdhop link --debug` prints the resolved settings and the list of target files without writing anything. Commit your files before the first real run so you can review the diff.

## Directives

Every directive is an HTML comment that starts with `MD_HOPPER:` followed by the directive name and a colon. Directives with several fields put one `key: value` pair per line; a trailing ` # comment` is ignored:

<pre><code>&lt;!-- MD_HOPPER: ID: my-package --&gt;

&lt;!-- MD_HOPPER: BEGIN_LINKS:
child: true # files one directory below
parallel: true
--&gt;
</code></pre>

Directives inside fenced code blocks and inline code are ignored, so you can show examples in a normal ` ``` ` block.

| Directive                                 | Where              | Purpose                                                                                                              |
| ----------------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `ID`                                      | any file           | Identifier used in the generated link names (`md_hopper:<id>`). Without it, the path from the scanned directory.     |
| `TITLE`                                   | any file           | Link text used when other files link to this file. Defaults to the first heading.                                    |
| `OUTPUT`                                  | any file           | File name (in the same directory) the processed result is written to. Defaults to the file itself.                   |
| `LOCK`                                    | any file           | `true` prevents this file from being rewritten. Other files can still link to it.                                    |
| `CONFIG`                                  | root (input) file  | Scan settings: `skip-hidden`, `include`, `exclude`, `filenames`, `depth`, `output`.                                  |
| `LINK_NEXT_LINE`                          | any file           | Turns the next non-empty line into a link to the file with the given `id`.                                           |
| `BEGIN_LINKS` / `END_LINKS`               | any file           | The area between them is replaced with a list of links (`all`, `linked`, `child`, `grandChild`, `parallel`).         |
| `BEGIN_DEFINE_LINKS` / `END_DEFINE_LINKS` | any file (managed) | The area between them is replaced with the link reference definitions. Appended at the end of the file when missing. |

See the [LINK COMMAND][md_hopper:md-hopper-link] reference for every field, default and the exact rewriting rules.

## Commands

| Command          | Alias | Description                                                                          |
| ---------------- | ----- | ------------------------------------------------------------------------------------ |
| `mdhop link`     | `l`   | Scan the files and rewrite the links.                                                |
| `mdhop generate` | `g`   | Interactively write `CONFIG` or `ID` / `TITLE` / `OUTPUT` / `LOCK` directives.       |
| `mdhop help`     | `h`   | Show the md-hopper banner and the md-hopper / Node.js / OS versions.                 |
| `mdhop --help`   |       | Show the usage of the CLI (`mdhop <command> --help` shows the options of a command). |

Full reference of the options, directives and behaviour:

<!-- MD_HOPPER: BEGIN_LINKS:
all: true
linked: true
child: true
grandChild: false
parallel: false
-->

[LINK COMMAND][md_hopper:md-hopper-link]

<!-- MD_HOPPER: END_LINKS: -->

## License

MIT

<!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->

[md_hopper:main]: ../../README.md 'MyPackages'
[md_hopper:inquirer-plugins]: ../inquirer-plugins/README.md 'inquirer-plugins'
[md_hopper:inquirer-plugins-table]: ../inquirer-plugins/src/lib/_internal/plugins/table/README.md 'TABLE PLUGIN'
[md_hopper:md-hopper-link]: ./src/lib/cli/commands/link/README.md 'LINK COMMAND'
[md_hopper:my-gadgetry]: ../my-gadgetry/README.md 'my gadgetry'
[md_hopper:my-gadgetry-dev-ops]: ../my-gadgetry/src/lib/_internal/dev-ops/README.md 'Dev Ops'
[md_hopper:test]: ../test/README.md 'test'
[md_hopper:plugins-builder]: ../../plugins/builder/README.md 'builder'

<!-- MD_HOPPER: END_DEFINE_LINKS: -->
