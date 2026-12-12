import { mkdirSync, readFileSync, statSync, writeFileSync } from 'fs'
import { dirname, join, resolve } from 'path'

import { Setting } from '~types/settings.js'

import { IMPORT_LINE_REGEXP } from './configs.js'
import { FrbError } from './errors.js'
import { labeledBullet, labeledSuccess } from './log.js'

const SEPARATOR = '=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-'

export interface ResolveOptions {
  /** Wrap every inlined file with `@file` / `@from` marker comments. */
  doc: boolean
}

interface StackEntry {
  /** Absolute path, used to detect cycles. */
  abs: string
  /** Path relative to the project root, used in messages and doc comments. */
  rel: string
}

const isFile = (path: string) => {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

const resolveContent = (projectRoot: string, content: string, stack: StackEntry[], options: ResolveOptions): string => {
  const current = stack[stack.length - 1]
  const directoryPath = dirname(current.rel)
  const result: string[] = []
  content.split(/\n/).forEach((line, index) => {
    const match = line.match(IMPORT_LINE_REGEXP)
    if (!match) {
      result.push(line)
      return
    }
    const [, indent, filename] = match
    const rel = join(directoryPath, filename)
    const abs = resolve(projectRoot, rel)

    const cycleStart = stack.findIndex(entry => entry.abs === abs)
    if (cycleStart !== -1) {
      const chain = [...stack.slice(cycleStart).map(entry => entry.rel), rel].join(' -> ')
      throw new FrbError(`Circular import detected: ${chain}`)
    }
    if (!isFile(abs)) {
      throw new FrbError(`Imported file not found: ${rel} (imported as "${filename}" from ${current.rel}:${index + 1})`)
    }

    labeledBullet('read rule', rel)
    const child = resolveContent(projectRoot, readFileSync(abs, 'utf-8'), [...stack, { abs, rel }], options).trim()
    labeledSuccess('read rule', rel)

    if (options.doc) {
      result.push(`${indent}/**`)
      result.push(`${indent} * @file ${filename}`)
      result.push(`${indent} * @from ${current.rel}`)
      result.push(`${indent} */`)
    }
    for (const childLine of child.split(/\n/)) {
      result.push(`${indent}${childLine}`)
    }
    if (options.doc) {
      result.push(`${indent}//${SEPARATOR} bottom of 【${filename}】 ${SEPARATOR}`)
    }
  })
  return result.join('\n')
}

/**
 * Reads `entry` (relative to `projectRoot`) and recursively inlines every `// @import <path>` line.
 * Import paths are resolved relative to the directory of the file that contains them.
 */
export const resolveRule = (projectRoot: string, entry: string, options: ResolveOptions): string => {
  const abs = resolve(projectRoot, entry)
  if (!isFile(abs)) {
    throw new FrbError(`Entry file not found: ${entry} (resolved to ${abs})`)
  }
  return resolveContent(projectRoot, readFileSync(abs, 'utf-8'), [{ abs, rel: entry }], options)
}

/** Bundles one target and writes its output file. Returns the output path relative to `projectRoot`. */
export const bundleTarget = (projectRoot: string, setting: Setting, docOverride?: boolean): string => {
  const { directoryPath, main, output } = setting
  const outputPath = join(directoryPath, output)
  labeledBullet('generate rule', outputPath)
  const bundled = resolveRule(projectRoot, join(directoryPath, main), { doc: docOverride ?? setting.doc })
  const outputAbs = resolve(projectRoot, outputPath)
  mkdirSync(dirname(outputAbs), { recursive: true })
  writeFileSync(outputAbs, bundled)
  labeledSuccess('generate rule', outputPath)
  return outputPath
}
