import { ExtractedRows, PageSize, Rows } from '~types/table.js'
import { ChalkInstance } from 'chalk'
import { Message } from '~types/chalk.js'
import { ValidateResult, Colors } from './common.js'
import { Column } from './columns.js'
import type { Answers, Memo } from '../types.js'

export interface Messages {
  escape: Message
  confirm: Message
}

/** Table-level validator, run when the user presses Enter to confirm the table. */
export type TableValidator = (rows: ExtractedRows, answers: Answers, config: TableConfig, memo: Memo) => ValidateResult

/** Config after merging with the defaults. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface TableConfig<V extends (...args: any[]) => ValidateResult = TableValidator> {
  title: string | ChalkInstance
  description: string | ChalkInstance
  messages: Messages
  colors: Colors
  columns: Column[]
  rows: Rows
  validate: V
  pageSize: PageSize
}

/** Config accepted by `TablePlugin`. `messages` and `colors` are merged with the defaults. */
export interface PartialTableConfig extends Partial<Omit<TableConfig, 'colors' | 'messages'>> {
  columns: Column[]
  rows: Rows
  messages?: Partial<Messages>
  colors?: Partial<Colors>
}
