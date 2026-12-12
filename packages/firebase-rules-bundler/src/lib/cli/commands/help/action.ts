import { platform } from 'node:process'

import { Command } from 'commander'
import { cyan } from 'colorette'

import { logger } from '~utils/logger.js'
import { get, ENVS } from '~utils/process.js'

const ASCII_ART = `
 _____   _____         _____   _   _   __   _   _____   _       _____   _____
|  ___| |  _  \\       |  _  \\ | | | | |  \\ | | |  _  \\ | |     | ____| |  _  \\
| |__   | |_| |       | |_| | | | | | |   \\| | | | | | | |     | |__   | |_| |
|  __|  |  _  /       |  _  { | | | | | |\\   | | | | | | |     |  __|  |  _  /
| |     | | \\ \\       | |_| | | |_| | | | \\  | | |_| | | |___  | |___  | | \\ \\
|_|     |_|  \\_\\      |_____/ \\_____/ |_|  \\_| |_____/ |_____| |_____| |_|  \\_\\

    `

const versions = () => `
  Firebase Rules Bundler: ${get(ENVS.PACKAGE_VERSION)}
  Node: ${process.versions.node}
  OS: ${platform} ${process.arch}
  `

/** `help [command]`: prints the banner and versions, then the usage of the program or of `command`. */
export const action = (program: Command, commandName?: string) => {
  if (commandName) {
    const command = program.commands.find(cmd => cmd.name() === commandName || cmd.aliases().includes(commandName))
    if (!command) {
      program.error(`error: unknown command '${commandName}'`)
    }
    command.outputHelp()
    return
  }
  logger.info(
    ASCII_ART.split('\n')
      .map(x => cyan(x))
      .join('\n')
  )
  logger.info(versions())
  program.outputHelp()
}
