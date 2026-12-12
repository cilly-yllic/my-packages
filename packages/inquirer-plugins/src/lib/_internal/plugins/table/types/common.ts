import type { DoneStatus } from '~types/inquirer.js'
import { ChalkInstance } from 'chalk'

export const DEFAULT_PAGE_SIZE = 5

export const END_STATUSES: Readonly<{ [K in DoneStatus]: K }> = Object.freeze({
  confirmed: 'confirmed',
  escaped: 'escaped',
} as const)

export type EndStatus = DoneStatus

export interface ValidateResult {
  isValid: boolean
  message: string
}

export interface Colors {
  selected: ChalkInstance
  editable: ChalkInstance
  editing: ChalkInstance
}

export interface Editing {
  /** Cell text before editing started; restored by Esc. */
  backup: string
}

export interface NextClose {
  escape: boolean
}
