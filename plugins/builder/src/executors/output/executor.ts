import { type ExecutorContext, type PromiseExecutor, runExecutor as _runExecutor } from '@nx/devkit'

import type { OutputExecutorSchema } from './schema'

/** 実行順。前のターゲットが成功してから次を起動する */
export const OUTPUT_TARGETS = ['build', 'replace-aliases', 'generator'] as const

/**
 * 対象プロジェクトの `build` → `replace-aliases` → `generator` を 1 つずつ順に実行する。
 * 各ターゲットの完了（全結果）を待ってから次を起動し、失敗した時点で以降は実行せずに `success: false` を返す。
 */
const runExecutor: PromiseExecutor<OutputExecutorSchema> = async (
  options: OutputExecutorSchema,
  context: ExecutorContext
) => {
  const project = context.projectName || ''
  console.log('Executor ran for Output', project)

  for (const target of OUTPUT_TARGETS) {
    console.log(`Running ${target} task...`)
    try {
      const results = await _runExecutor({ project, target }, options, context)
      for await (const result of results) {
        if (!result.success) {
          console.error(`${target} failed`)
          return { success: false }
        }
      }
    } catch (error) {
      console.error(`${target} failed`, error)
      return { success: false }
    }
  }

  return {
    success: true,
  }
}

export default runExecutor
