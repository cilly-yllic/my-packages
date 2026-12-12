import { existsSync } from 'fs'
import { dirname, join, resolve } from 'path'

import { SETTING_FILE_NAME } from './configs.js'
import { FrbError } from './errors.js'

/**
 * Finds the project root: the nearest directory, starting at `cwd` and walking up to the
 * filesystem root, that contains `.frbrc.js`.
 */
export const findProjectRoot = (cwd: string = process.cwd()): string => {
  const start = resolve(cwd)
  let dir = start
  for (;;) {
    if (existsSync(join(dir, SETTING_FILE_NAME))) {
      return dir
    }
    const parent = dirname(dir)
    if (parent === dir) {
      throw new FrbError(`${SETTING_FILE_NAME} not found in ${start} or any of its parent directories`)
    }
    dir = parent
  }
}
