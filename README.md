<!-- MD_HOPPER: ID: main -->
<!-- MD_HOPPER: TITLE: MyPackages -->
<!-- MD_HOPPER: OUTPUT: README.md -->

# MyPackages

A monorepo (managed with [Nx](https://nx.dev)) of small npm packages, mostly CLI tools and helpers around Firebase and Markdown.

## Packages

| Package                                                                                   | npm                                                                                                                                     | Description                                                                                               |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| [firebase-contract](./packages/firebase-contract/README.md)                               | [![npm](https://img.shields.io/npm/v/firebase-contract/rc)](https://www.npmjs.com/package/firebase-contract)                            | Generate TypeScript / Zod / Data Connect / Firestore / Dart code from a single YAML contract (CLI: `fbc`) |
| [firebase-rules-bundler](./packages/firebase-rules-bundler/README.md)                     | [![npm](https://img.shields.io/npm/v/firebase-rules-bundler)](https://www.npmjs.com/package/firebase-rules-bundler)                     | Bundle split Firestore / Storage security rules files into one (CLI: `frb`)                               |
| [firestore-document-type-patterns](./packages/firestore-document-type-patterns/README.md) | [![npm](https://img.shields.io/npm/v/firestore-document-type-patterns)](https://www.npmjs.com/package/firestore-document-type-patterns) | Generate right / wrong value patterns from a document type definition for Firestore security rules tests  |
| [inquirer-plugins](./packages/inquirer-plugins/README.md)                                 | [![npm](https://img.shields.io/npm/v/inquirer-plugins)](https://www.npmjs.com/package/inquirer-plugins)                                 | Custom prompts for Inquirer (editable table input)                                                        |
| [md-hopper](./packages/md-hopper/README.md)                                               | [![npm](https://img.shields.io/npm/v/md-hopper)](https://www.npmjs.com/package/md-hopper)                                               | Link README.md files scattered across a repository together (CLI: `mdhop`)                                |
| [my-gadgetry](./packages/my-gadgetry/README.md)                                           | [![npm](https://img.shields.io/npm/v/my-gadgetry)](https://www.npmjs.com/package/my-gadgetry)                                           | Small utilities (converters, fs, path, type checks, color) shared by the other packages                   |
| [builder](./plugins/builder/README.md) (private)                                          | -                                                                                                                                       | Local Nx plugin providing the build executors used in this workspace                                      |

## Development

Requirements: Node.js (version in [`.nvmrc`](./.nvmrc)), npm 11. Installs go through [Takumi Guard](https://flatt.tech/takumi/features/guard) (`.npmrc`) and only resolve versions published at least 7 days ago (`min-release-age=7`).

```bash
npm ci --legacy-peer-deps
npx nx build --project=plugins/builder   # build the local Nx plugin first

npm run build                            # nx run-many -t output --all
npm test                                 # nx run-many -t test --all
npm run lint:all
```

`firestore-document-type-patterns` tests run against the Firestore emulator, so they need `firebase-tools` and a JDK 21+.

## Release

Packages are versioned independently. Bump the versions in a pull request, then merge it: the `Publish` GitHub Actions workflow runs `nx release publish` on every push to `main` and publishes the versions that are not on npm yet (npm Trusted Publishing).

```bash
npx nx release version patch --projects=<project> --git-commit=false --git-tag=false
```

## Docs

<!-- MD_HOPPER: BEGIN_LINKS:
all: true
linked: true
child: true
grandChild: false
parallel: true
-->

[inquirer-plugins][md_hopper:inquirer-plugins]
[MD HOPPER][md_hopper:md-hopper]
[my gadgetry][md_hopper:my-gadgetry]

<!-- MD_HOPPER: END_LINKS: --><!-- MD_HOPPER: BEGIN_DEFINE_LINKS: -->

[md_hopper:inquirer-plugins]: ./packages/inquirer-plugins/README.md 'inquirer-plugins'
[md_hopper:inquirer-plugins-table]: ./packages/inquirer-plugins/src/lib/_internal/plugins/table/README.md 'TABLE PLUGIN'
[md_hopper:md-hopper]: ./packages/md-hopper/README.md 'MD HOPPER'
[md_hopper:md-hopper-link]: ./packages/md-hopper/src/lib/cli/commands/link/README.md 'LINK COMMAND'
[md_hopper:my-gadgetry]: ./packages/my-gadgetry/README.md 'my gadgetry'
[md_hopper:my-gadgetry-dev-ops]: ./packages/my-gadgetry/src/lib/_internal/dev-ops/README.md 'Dev Ops'
[md_hopper:plugins-builder]: ./plugins/builder/README.md 'builder'

<!-- MD_HOPPER: END_DEFINE_LINKS: -->
