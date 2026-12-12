import { join } from 'path'
import { pathToFileURL } from 'url'

import { Settings, Setting } from '~types/settings.js'

import { SETTING_FILE_NAME } from './configs.js'
import { FrbError } from './errors.js'

export const DEFAULT_FIRESTORE: Setting = {
  doc: false,
  directoryPath: 'firestore',
  main: 'firestore.main.rules',
  output: 'firestore.rules',
}

export const DEFAULT_STORAGE: Setting = {
  doc: false,
  directoryPath: 'storage',
  main: 'storage.main.rules',
  output: 'storage.rules',
}

type Plain = Record<string, unknown>
const isPlainObject = (value: unknown): value is Plain =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const STRING_KEYS = ['directoryPath', 'main', 'output'] as const

const toSetting = (value: unknown, defaults: Setting, label: string): Setting => {
  if (value === undefined || value === null) {
    return { ...defaults }
  }
  if (!isPlainObject(value)) {
    throw new FrbError(`${SETTING_FILE_NAME}: "${label}" must be an object`)
  }
  for (const key of STRING_KEYS) {
    if (value[key] !== undefined && typeof value[key] !== 'string') {
      throw new FrbError(`${SETTING_FILE_NAME}: "${label}.${key}" must be a string`)
    }
  }
  if (value['doc'] !== undefined && typeof value['doc'] !== 'boolean') {
    throw new FrbError(`${SETTING_FILE_NAME}: "${label}.doc" must be a boolean`)
  }
  return {
    doc: (value['doc'] as boolean | undefined) ?? defaults.doc,
    directoryPath: (value['directoryPath'] as string | undefined) || defaults.directoryPath,
    main: (value['main'] as string | undefined) || defaults.main,
    output: (value['output'] as string | undefined) || defaults.output,
  }
}

const isSet = (value: unknown) => value !== undefined && value !== null

/**
 * Normalizes the default export of `.frbrc.js`.
 *
 * - A target is bundled only when its key is present.
 * - When neither `firestore` nor `storage` is present, firestore is bundled with its defaults
 *   (backward compatibility with configs such as `export default {}`).
 * - `storage` accepts a single object or an array of objects.
 */
export const parse = (rc: unknown): Settings => {
  if (!isPlainObject(rc)) {
    throw new FrbError(`${SETTING_FILE_NAME} must default-export an object (e.g. \`export default { firestore: {} }\`)`)
  }
  const hasFirestore = isSet(rc['firestore'])
  const hasStorage = isSet(rc['storage'])

  let storage: Setting[] = []
  if (hasStorage) {
    const raw = rc['storage']
    storage = Array.isArray(raw)
      ? raw.map((entry, index) => toSetting(entry, DEFAULT_STORAGE, `storage[${index}]`))
      : [toSetting(raw, DEFAULT_STORAGE, 'storage')]
  }

  let firestore: Setting | null = null
  if (hasFirestore) {
    firestore = toSetting(rc['firestore'], DEFAULT_FIRESTORE, 'firestore')
  } else if (!hasStorage) {
    firestore = { ...DEFAULT_FIRESTORE }
  }

  return { firestore, storage }
}

export const loadSettings = async (projectRoot: string): Promise<Settings> => {
  const filePath = join(projectRoot, SETTING_FILE_NAME)
  let mod: { default?: unknown }
  try {
    mod = await import(pathToFileURL(filePath).href)
  } catch (e) {
    throw new FrbError(`Failed to load ${filePath}: ${e instanceof Error ? e.message : String(e)}`, { cause: e })
  }
  return parse(mod.default)
}
