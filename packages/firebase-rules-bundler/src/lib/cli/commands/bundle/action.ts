import { join } from 'path'

import { ALIAS_TYPES, Type, TYPES } from '~types/bundle-type.js'
import { BundleOptions } from '~types/options.js'
import { Setting, Settings } from '~types/settings.js'
import { bundleTarget } from '~utils/bundler.js'
import { SETTING_FILE_NAME } from '~utils/configs.js'
import { table, warning } from '~utils/log.js'
import { findProjectRoot } from '~utils/path.js'
import { isDebugEnv } from '~utils/process.js'
import { loadSettings } from '~utils/settings.js'

export interface Target {
  type: Type
  setting: Setting
}

/** Returns the configured targets selected by `--only` (all configured targets when omitted). */
export const selectTargets = (settings: Settings, only?: BundleOptions['only']): Target[] => {
  const types: Type[] = only ? [ALIAS_TYPES[only]] : [TYPES.firestore, TYPES.storage]
  const targets: Target[] = []
  for (const type of types) {
    if (type === TYPES.firestore) {
      if (settings.firestore) {
        targets.push({ type, setting: settings.firestore })
      } else if (only) {
        warning(`firestore is not configured in ${SETTING_FILE_NAME}; nothing to bundle`)
      }
      continue
    }
    if (settings.storage.length) {
      targets.push(...settings.storage.map(setting => ({ type, setting })))
    } else if (only) {
      warning(`storage is not configured in ${SETTING_FILE_NAME}; nothing to bundle`)
    }
  }
  return targets
}

export const action = async (options: BundleOptions, cwd: string = process.cwd()) => {
  const projectRoot = findProjectRoot(cwd)
  const settings = await loadSettings(projectRoot)
  const targets = selectTargets(settings, options.only)

  if (options.debug || isDebugEnv()) {
    // dry run: show what would be bundled without reading or writing rules files
    table(
      targets.map(({ type, setting }) => ({
        type,
        main: join(setting.directoryPath, setting.main),
        output: join(setting.directoryPath, setting.output),
        doc: options.doc ?? setting.doc,
      }))
    )
    return
  }
  for (const { setting } of targets) {
    bundleTarget(projectRoot, setting, options.doc)
  }
}
