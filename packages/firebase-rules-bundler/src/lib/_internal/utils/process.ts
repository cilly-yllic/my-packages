import { join } from 'path'
import { getDirnameFromFileURL } from 'my-gadgetry/path'
import { readJsonFileSync } from 'my-gadgetry/fs'

import { Env, ENVS } from '~types/process.js'

export * from '~types/process.js'

const __dirname = getDirnameFromFileURL(import.meta.url)

export const init = () => {
  const pkg = readJsonFileSync(join(__dirname, '../../../..', 'package.json')) as { version: string }
  set(ENVS.PACKAGE_VERSION, pkg.version)
}

/** `DEBUG=true` in the environment has the same effect as `bundle --debug`. */
export const isDebugEnv = () => process.env.DEBUG === 'true'

export const set = (env: Env, value: string | boolean | number) => {
  process.env[env] = `${value}`
}

export const get = (env: Env) => {
  const val = process.env[env]
  if (val === 'true') {
    return true
  }
  if (val === 'false') {
    return false
  }
  return val || ''
}
