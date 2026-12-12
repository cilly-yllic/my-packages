import { Command, InvalidArgumentError, Option } from 'commander'

import { ALIASES } from '~types/bundle-type.js'
import { BundleOptions } from '~types/options.js'

import { action as bundleAction } from './commands/bundle/action.js'
import { action as helpAction } from './commands/help/action.js'

export const parseBoolean = (value: string): boolean => {
  if (value === 'true') {
    return true
  }
  if (value === 'false') {
    return false
  }
  throw new InvalidArgumentError('Allowed values are true, false.')
}

export const createProgram = (version: string, actions = { bundle: bundleAction, help: helpAction }) => {
  const program = new Command()
  program
    .name('frb')
    .description('Bundle Firebase Security Rules split across files with `// @import <path>`')
    .version(version)
    .showHelpAfterError('(run "frb --help" for usage)')

  program
    .command('bundle')
    .alias('b')
    .description('Resolve `// @import` directives and write the bundled rules file(s) configured in .frbrc.js')
    .addOption(new Option('--doc <boolean>', 'override `doc` of every target for this run').argParser(parseBoolean))
    .addOption(
      new Option('--only <target>', 'bundle only one kind of rules (default: all configured targets)').choices(
        Object.values(ALIASES)
      )
    )
    .option('-d, --debug', 'dry run: list the targets that would be bundled without reading or writing rules files')
    .action((options: BundleOptions) => actions.bundle(options))

  program
    .command('help')
    .alias('h')
    .argument('[command]', 'show the usage of this command')
    .description('show the banner, versions and usage')
    .action((commandName?: string) => actions.help(program, commandName))

  return program
}
