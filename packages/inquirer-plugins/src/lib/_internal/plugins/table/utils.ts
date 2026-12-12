import { Status } from '@inquirer/core'
import { Key } from 'readline'
import {
  Column,
  Memo,
  Parser,
  TableConfig,
  Validator,
  Colors,
  EndStatus,
  END_STATUSES,
  NextClose,
  Answers,
  Done,
  ValidateResult,
} from './types.js'
import { Paginator, PointerIndexes, ExtractedRow, ExtractedRows, Cell } from '~types/table.js'
import { KeyMapRows } from './types/rows.js'
import { dim, error } from '~utils/chalk.js'
import { SetUseState, STATUSES } from '~types/inquirer.js'
import { PARSE_TYPES, ParseType } from '~types/parse-types.js'
import Table, { Cell as TableCell } from 'cli-table3'
import cliCursor from 'cli-cursor'
import { onArrowKeyPress } from '~utils/table/arrow-key.js'
import { isTrue, getCheckbox } from '~utils/common.js'
import { Message } from '~types/chalk.js'

/** `disabled: true` means read-only; `disabled: false` or no `disabled` means editable. */
export const isDisabledColumn = (column: Column): boolean => column.disabled === true

export const getDisableColumnIndexes = (columns: Column[]): number[] => {
  return columns.reduce((acc: number[], column, i) => {
    if (isDisabledColumn(column)) {
      acc.push(i)
    }
    return acc
  }, [])
}

export const hasEditableColumn = (columns: Column[]): boolean => {
  return columns.some(column => !isDisabledColumn(column))
}

export const getFirstEditableColumnIndex = (columns: Column[]): number => {
  return Math.max(
    0,
    columns.findIndex(column => !isDisabledColumn(column))
  )
}

/** Text that can still become a number while typing: ASCII digits, an optional leading `-` and at most one `.`. */
export const isPartialNumberText = (text: string): boolean => /^-?[0-9]*\.?[0-9]*$/.test(text)

/** A complete number: ASCII digits, an optional leading `-` and at most one `.` (e.g. `-1`, `1.5`, `.5`, `1.`). */
export const isNumberText = (text: string): boolean => /^-?(?:[0-9]+\.?[0-9]*|\.[0-9]+)$/.test(text)

export const getColor = (
  _value: string,
  isSelected: boolean,
  isEditable: boolean,
  isEditing: boolean,
  colors: Colors
) => {
  const value = isEditable ? _value : dim(_value)
  if (!isSelected) {
    return value
  }
  if (isEditing) {
    return isEditable ? colors.editing(value) : colors.selected(value)
  }
  return isEditable ? colors.editable(value) : colors.selected(value)
}

export const isSelected = (rowIndex: number, columnIndex: number, { row, column }: PointerIndexes) => {
  return row === rowIndex && column === columnIndex
}

export const isEditable = (index: number, { disableColumnIndexes }: Memo) => {
  return !disableColumnIndexes.includes(index)
}

export const getHeaders = (columns: TableConfig['columns']) => {
  return columns.map(({ name }) => `${name}`)
}

const getParser = (columnIndex: number, columns: Column[]): Parser => {
  const parser = columns[columnIndex]?.parser
  if (parser) {
    return parser
  }
  return (txt: Cell, _rows: ExtractedRows, _memo: Memo) => txt
}

const getValidator = (columnIndex: number, { columns }: Memo): Validator => {
  const column = columns[columnIndex]
  if (column && !isDisabledColumn(column) && 'validate' in column && column.validate) {
    return column.validate
  }
  return (_txt: Cell, _rows: ExtractedRows, _memo: Memo) => ({
    isValid: true,
    message: '',
  })
}

const getKeyMapRows = (columns: Column[], rows: ExtractedRows, memo: Memo): KeyMapRows => {
  const result: KeyMapRows = []
  for (let i = 0; i < rows.length; i++) {
    result.push({})
    for (let ii = 0; ii < (rows[i] || []).length; ii++) {
      if (!(ii in columns)) {
        continue
      }
      const { value: key } = columns[ii]
      result[i][key] = getParser(ii, columns)(getRowValue(rows[i][ii], ii, columns), rows, memo)
    }
  }
  return result
}

/** Returns new rows with the text of one cell replaced (the cell's style wrapper is kept). */
export const updateCell = (rows: ExtractedRows, { row, column }: PointerIndexes, text: string): ExtractedRows => {
  if (!(row in rows) || !(column in rows[row])) {
    return rows
  }
  return rows.map((cells, i) => {
    if (i !== row) {
      return cells
    }
    return cells.map((cell, ii) => (ii === column ? { ...cell, text } : cell))
  })
}

/** Validates the committed value of a cell: number format for `number` columns, then the column's `validate`. */
export const validateCell = (rows: ExtractedRows, pointerIndexes: PointerIndexes, memo: Memo): ValidateResult => {
  const text = getCellText(pointerIndexes, rows)
  const type = getParseType(memo.columns, pointerIndexes.column)
  if (type === PARSE_TYPES.number && text !== '' && !isNumberText(text)) {
    return { isValid: false, message: error(`"${text}" is not a number.`) }
  }
  const input = type === PARSE_TYPES.confirm ? isTrue(text) : text
  return getValidator(pointerIndexes.column, memo)(input, rows, memo)
}

export const getCellText = ({ row, column }: PointerIndexes, rows: ExtractedRows): string => {
  if (row in rows && column in rows[row]) {
    return rows[row][column].text || ''
  }
  return ''
}

export const getAnswer = (columns: Column[], rows: ExtractedRows, memo: Memo): Answers => {
  return {
    table: getKeyMapRows(columns, rows, memo),
  }
}

export const onEnd = (
  columns: Column[],
  rows: ExtractedRows,
  memo: Memo,
  status: EndStatus,
  setStatus: SetUseState<Status>,
  done: Done
) => {
  setStatus(STATUSES.done)
  done({
    status,
    data: getAnswer(columns, rows, memo),
  })
  cliCursor.show()
}

export const onEscape = (answers: Answers, setStatus: SetUseState<Status>, done: Done) => {
  setStatus(STATUSES.done)
  done({
    status: END_STATUSES.escaped,
    data: answers,
  })
  cliCursor.show()
}

const getTableCellValue = (text: ExtractedRow['text'], type?: ParseType) => {
  return type === PARSE_TYPES.confirm ? getCheckbox(text) : text
}

const getRowValue = (value: ExtractedRow, columnIndex: number, columns: Column[]) => {
  switch (getParseType(columns, columnIndex)) {
    case PARSE_TYPES.confirm:
      return isTrue(value.text)
    case PARSE_TYPES.number:
      return isNumberText(value.text) ? Number(value.text) : value.text
    default:
      return value.text
  }
}

const getTableRowValue = (
  value: ExtractedRow,
  columnIndex: number,
  isEditing: boolean,
  columns: Column[],
  rows: ExtractedRows,
  memo: Memo
): string => {
  const type = getParseType(columns, columnIndex)
  if (isEditing) {
    return `${getTableCellValue(value.text, type)}`
  }
  return `${getParser(columnIndex, columns)(getTableCellValue(value.text, type), rows, memo)}`
}

export const getTable = (
  rows: ExtractedRows,
  pointerIndexes: PointerIndexes,
  isEditing: boolean,
  { indexFrom, indexTo }: Paginator,
  memo: Memo
) => {
  const table = new Table({
    head: getHeaders(memo.columns),
  })
  for (let i = 0; i < rows.length; i++) {
    if (i < indexFrom || (indexTo !== null && i > indexTo)) {
      continue
    }
    const columnValues: TableCell[] = []
    for (let ii = 0; ii < (rows[i] || []).length; ii++) {
      const row = rows[i][ii]
      const _isEditable = isEditable(ii, memo)
      const _isSelected = isSelected(i, ii, pointerIndexes)
      const value = getTableRowValue(row, ii, _isSelected && isEditing, memo.columns, rows, memo)
      const coloredValue = getColor(row.attach(value), _isSelected, _isEditable, isEditing, memo.colors)
      columnValues.push({
        content: coloredValue,
        hAlign: 'center',
        vAlign: 'center',
      })
    }
    table.push(columnValues)
  }
  return table
}

export const getParseType = (columns: Column[], columnIndex: number): ParseType => {
  if (!(columnIndex in columns)) {
    return PARSE_TYPES.input
  }
  return columns[columnIndex].type || PARSE_TYPES.input
}

export const getMessages = (
  isEditing: boolean,
  { escape }: NextClose,
  messages: TableConfig['messages']
): Message[] => {
  if (escape) {
    return [messages.escape]
  }
  if (!isEditing) {
    return [messages.confirm]
  }
  return []
}

export const onPointer = (
  key: Key,
  pointerIndexes: PointerIndexes,
  setPointer: SetUseState<PointerIndexes>,
  setPaginator: SetUseState<Paginator>,
  memo: Memo
) => {
  onArrowKeyPress(
    key,
    pointerIndexes,
    setPointer,
    setPaginator,
    memo.pageSize,
    memo.maxColumnIndex,
    memo.maxRowIndex,
    memo.disableColumnIndexes
  )
}

export const validTable = (rows: ExtractedRows, answers: Answers, config: TableConfig, memo: Memo) => {
  return memo.validate(rows, answers, config, memo)
}
