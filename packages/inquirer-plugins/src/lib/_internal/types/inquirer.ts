import { Status } from '@inquirer/core'
import { type Prettify } from '@inquirer/type'

export type Answers<T> = Readonly<T>
export type SetUseState<Value> = (newValue: Value) => void

/** How a prompt was finished: `confirmed` (Enter) or `escaped` (Esc). */
export type DoneStatus = 'confirmed' | 'escaped'

export interface DoneIf<T> {
  status: DoneStatus
  data: T
}
export type Done<T> = (arg: Prettify<DoneIf<T>>) => void

export const STATUSES: Record<Status, Status> = Object.freeze({
  loading: 'loading',
  idle: 'idle',
  done: 'done',
} as const)
