import { Colors, DEFAULT_PAGE_SIZE } from './types/common.js'
import { Column, ColumnParser, ColumnValidator } from './types/columns.js'
import { Messages, TableConfig, TableValidator } from './types/table.js'
import { PageSize } from '~types/table.js'
import { cyan, hop, success, warn } from '~utils/chalk.js'
import { Answers as _Answers, Done as _Done } from '~types/inquirer.js'
import { KeyMapRows } from './types/rows.js'

export * from './types/columns.js'
export * from './types/common.js'
export * from './types/rows.js'
export * from './types/table.js'

export type Validator = ColumnValidator
export type Parser = ColumnParser
export type Answers = _Answers<{
  table: KeyMapRows
}>
export type Done = _Done<Answers>

export interface Memo {
  maxRowIndex: number
  maxColumnIndex: number
  disableColumnIndexes: number[]
  columns: Column[]
  pageSize: PageSize
  colors: Colors
  pageCount: number
  messages: Messages
  validate: TableValidator
}

export interface DefaultOptions extends Required<Omit<TableConfig, 'colors'>> {
  colors: Colors
}

export const DEFAULT_OPTIONS: DefaultOptions = {
  title: '',
  description: '',
  messages: {
    escape: warn.bgWhite.bold('Press ESC again to cancel!'),
    confirm: cyan('Press ENTER again to confirm!'),
  },
  colors: {
    selected: warn,
    editable: success,
    editing: hop,
  },
  columns: [],
  rows: [],
  pageSize: DEFAULT_PAGE_SIZE,
  validate: () => ({ isValid: true, message: '' }),
}
