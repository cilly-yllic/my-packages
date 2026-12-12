export interface Setting {
  doc: boolean
  directoryPath: string
  main: string
  output: string
}
export interface Settings {
  /** `null` when firestore is not configured (see `parse` in utils/settings). */
  firestore: Setting | null
  storage: Setting[]
}

export type RcSetting = Partial<Setting>
export interface RcSettings {
  firestore?: RcSetting
  storage?: RcSetting | RcSetting[]
}
