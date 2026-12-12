import { createPrompt, useState, useKeypress, useMemo, ValidationError, Status } from '@inquirer/core'
import cliCursor from 'cli-cursor'
import {
  PartialTableConfig,
  TableConfig,
  DEFAULT_OPTIONS,
  END_STATUSES,
  Memo,
  Editing,
  NextClose,
  Answers,
  Done,
} from './table/types.js'
import { Paginator, PointerIndexes, ExtractedRows } from '~types/table.js'
import {
  hasEditableColumn,
  getDisableColumnIndexes,
  getFirstEditableColumnIndex,
  getTable,
  getParseType,
  getAnswer,
  onEnd,
  onEscape,
  getMessages,
  onPointer,
  validTable,
  isEditable,
  isPartialNumberText,
  updateCell,
  validateCell,
  getCellText,
} from './table/utils.js'
import { STATUSES, DoneIf } from '~types/inquirer.js'
import { getBackspaceText, getKeypressValue, isSpaceKey } from '~utils/keypress.js'
import { getExtractedAnsiRows } from '~utils/table/rows.js'
import { isTrue } from '~utils/common.js'
import { getPageCount, paginate } from '~utils/table/pagenate.js'
import { PARSE_TYPES } from '~types/parse-types.js'
import { error } from '~utils/chalk.js'
import { Message } from '~types/chalk.js'

const mergeConfig = (config: PartialTableConfig): TableConfig => {
  return {
    ...DEFAULT_OPTIONS,
    ...config,
    messages: {
      ...DEFAULT_OPTIONS.messages,
      ...config.messages,
    },
    colors: {
      ...DEFAULT_OPTIONS.colors,
      ...config.colors,
    },
  }
}

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/

export const TablePlugin: ReturnType<typeof createPrompt<DoneIf<Answers>, PartialTableConfig>> = createPrompt(
  (_config: PartialTableConfig, done: Done) => {
    const config = mergeConfig(_config)

    const memo = useMemo<Memo>(() => {
      if (!hasEditableColumn(config.columns)) {
        throw new ValidationError('[table-plugin prompt] No editable column. All columns are not editable column.')
      }
      const maxRowIndex = config.rows.length - 1
      const pageSize = config.pageSize && config.pageSize > 0 ? config.pageSize : null
      return {
        maxRowIndex,
        maxColumnIndex: config.columns.length - 1,
        disableColumnIndexes: getDisableColumnIndexes(config.columns),
        columns: config.columns,
        pageSize,
        pageCount: getPageCount(maxRowIndex, pageSize),
        colors: config.colors,
        messages: config.messages,
        validate: config.validate,
      }
    }, [config.rows, config.columns])

    const [nextClose, setNextClose] = useState<NextClose>({ escape: false })
    const [status, setStatus] = useState<Status>(STATUSES.idle)
    const [rows, setRows] = useState<ExtractedRows>(() => getExtractedAnsiRows(config.rows))
    const [messages, setMessages] = useState<Message[]>([])
    const [editing, setEditing] = useState<Editing | null>(null)
    const [pointerIndexes, setPointer] = useState<PointerIndexes>(() => ({
      row: 0,
      column: getFirstEditableColumnIndex(memo.columns),
    }))
    const [paginator, setPaginator] = useState<Paginator>(() =>
      paginate(pointerIndexes, memo.pageSize, memo.maxRowIndex)
    )
    const [backupAnswers] = useState<Answers>(() => getAnswer(memo.columns, rows, memo))

    const isEditing = editing !== null

    useKeypress(key => {
      if (status !== STATUSES.idle) {
        return
      }
      cliCursor.hide()
      const nextMessages: Message[] = []
      let escapeArmed = false
      const cellText = getCellText(pointerIndexes, rows)
      const type = getParseType(memo.columns, pointerIndexes.column)

      // Finishes editing if the cell value is valid; otherwise keeps editing and shows the message.
      const commit = (): boolean => {
        if (!isEditing) {
          return true
        }
        const result = validateCell(rows, pointerIndexes, memo)
        if (!result.isValid) {
          nextMessages.push(result.message)
          return false
        }
        setEditing(null)
        return true
      }
      const edit = (text: string) => {
        if (!isEditing) {
          setEditing({ backup: cellText })
        }
        setRows(updateCell(rows, pointerIndexes, text))
      }

      switch (key.name) {
        case 'enter':
        case 'return': {
          if (isEditing) {
            commit()
            break
          }
          const valid = validTable(rows, getAnswer(memo.columns, rows, memo), config, memo)
          if (!valid.isValid) {
            nextMessages.push(valid.message)
            break
          }
          onEnd(memo.columns, rows, memo, END_STATUSES.confirmed, setStatus, done)
          return
        }
        case 'escape':
          if (editing) {
            setRows(updateCell(rows, pointerIndexes, editing.backup))
            setEditing(null)
          } else if (nextClose.escape) {
            onEscape(backupAnswers, setStatus, done)
            return
          } else {
            escapeArmed = true
          }
          break
        case 'down':
        case 'up':
        case 'left':
        case 'right':
          if (commit()) {
            onPointer(key, pointerIndexes, setPointer, setPaginator, memo)
          }
          break
        case 'delete':
        case 'backspace':
          if (!isEditable(pointerIndexes.column, memo)) {
            nextMessages.push(error('this column is not editable.'))
            break
          }
          if (type === PARSE_TYPES.confirm) {
            break
          }
          edit(key.name === 'delete' ? '' : getBackspaceText(cellText))
          break
        default: {
          if (!isEditable(pointerIndexes.column, memo)) {
            nextMessages.push(error('this column is not editable.'))
            break
          }
          if (type === PARSE_TYPES.confirm) {
            if (isSpaceKey(key)) {
              edit(`${!isTrue(cellText)}`)
            }
            break
          }
          const value = getKeypressValue(key)
          if (!value || key.ctrl || CONTROL_CHARS.test(value)) {
            break
          }
          // The first character replaces the cell content; following characters are appended.
          const text = isEditing ? `${cellText}${value}` : value
          if (type === PARSE_TYPES.number && !isPartialNumberText(text)) {
            nextMessages.push(error('only numbers (0-9, "-" and ".") can be entered.'))
            break
          }
          edit(text)
          break
        }
      }
      setNextClose({ escape: escapeArmed })
      setMessages(nextMessages)
    })

    const table = getTable(rows, pointerIndexes, isEditing, paginator, memo)
    const contents: (Message | string)[] = [
      config.title,
      config.description,
      table.toString(),
      ...messages,
      ...getMessages(isEditing, nextClose, memo.messages),
    ]

    return contents.filter(Boolean).join('\n')
  }
)
