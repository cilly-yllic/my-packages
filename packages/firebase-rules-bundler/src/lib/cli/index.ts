#!/usr/bin/env node
import { red } from 'colorette'

import { FrbError } from '~utils/errors.js'
import { get, ENVS, init } from '~utils/process.js'

import { createProgram } from './program.js'

init()
try {
  await createProgram(`${get(ENVS.PACKAGE_VERSION)}`).parseAsync(process.argv)
} catch (e) {
  if (e instanceof FrbError) {
    console.error(red(`error: ${e.message}`))
  } else {
    console.error(e)
  }
  process.exitCode = 1
}
