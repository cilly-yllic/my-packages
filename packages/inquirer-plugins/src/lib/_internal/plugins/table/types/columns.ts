import { ParseType } from '~types/parse-types.js'
import { Message } from '~types/chalk.js'
import { ExtractedRows } from '~types/table.js'
import { ValidateResult } from './common.js'
import type { Memo } from '../types.js'

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Cell-level validator. `input` is the cell text (`string`), or a `boolean` for `confirm` columns.
 * It runs when the edit of a cell is committed (Enter / moving out of the cell).
 */
export type ColumnValidator = (input: any, rows: ExtractedRows, memo: Memo) => ValidateResult

/** Transforms a cell value for display and for the result. */
export type ColumnParser = (input: any, rows: ExtractedRows, memo: Memo) => any

interface ColumnBase {
  /** Header text (may be chalk-styled). */
  name: Message
  /** Key of this column in each object of `data.table`. */
  value: string
  /** How the cell is converted for the result. Defaults to `input`. */
  type?: ParseType
  parser?: ColumnParser
}

/** A read-only column: shown and returned, but cannot be edited or selected with left/right. */
export interface DisabledColumn extends ColumnBase {
  disabled: true
}

/** An editable column. `disabled: false` is the same as omitting `disabled`. */
export interface EditableColumn extends ColumnBase {
  disabled?: false
  validate?: ColumnValidator
}

export type Column = DisabledColumn | EditableColumn

/* eslint-enable @typescript-eslint/no-explicit-any */
