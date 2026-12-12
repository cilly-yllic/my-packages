import { mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join, basename, dirname, relative, sep } from 'path'

import { ActionArg } from '~types/command.js'
import { CommandOptions, MdSettings } from '~types/configs/links.js'
import { Detail, PathDepthClassify, PathInfo } from '~types/md.js'
import { getAllMdFiles } from '~utils/fs.js'
import { info, warn, success } from '~utils/log.js'
import { replace, getLinkedMdDetail } from '~utils/md.js'
import { parseBoolean, parseList, parseNonNegativeInteger } from '~utils/fields.js'
import { resolveInput } from '~utils/link.js'
import { getExclude, getInclude } from '~utils/minimatch.js'
import { getDepthType, DEPTH_TYPES, getExecDir, getParseDirPath } from '~utils/path.js'

const splitComma = (str: string | undefined, alternative: string[]) => (str ? parseList(str) : null) || alternative

type Arg = ActionArg<CommandOptions, MdSettings>

const getSkipHidden = (value: CommandOptions['skipHidden'], alternative: boolean) => {
  if (value === undefined) {
    return alternative
  }
  const bool = parseBoolean(value)
  if (bool === undefined) {
    throw new Error(`invalid --skip-hidden: ${value} (expected true or false)`)
  }
  return bool
}

const getDepth = (value: CommandOptions['depth'], alternative: number) => {
  // `-D 0` でも CONFIG の depth を上書きできるよう、未指定かどうかで判定する
  if (value === undefined) {
    return alternative
  }
  const depth = parseNonNegativeInteger(value)
  if (depth === undefined) {
    throw new Error(`invalid --depth: ${value} (expected a number of 0 or more)`)
  }
  return depth
}

export const mergeConfig = ({ options, settings }: Arg): MdSettings => {
  return {
    'skip-hidden': getSkipHidden(options.skipHidden, settings['skip-hidden']),
    exclude: splitComma(options.exclude, settings.exclude),
    include: splitComma(options.include, settings.include),
    filenames: splitComma(options.filenames, settings.filenames),
    input: resolveInput(options.input).dir,
    output: options.output || settings.output,
    depth: getDepth(options.depth, settings.depth),
  }
}

export const classify = (dataList: PathInfo[]) => {
  return dataList.reduce((mds: Detail[], data) => {
    const classifyList: PathDepthClassify = { children: [], grandchildren: [], parallels: [] }
    for (const { dir, path } of dataList) {
      if (data.path === path) {
        continue
      }
      switch (getDepthType(dir, data.dir)) {
        case DEPTH_TYPES.parallel:
          classifyList.parallels.push(path)
          break
        case DEPTH_TYPES.child:
          classifyList.children.push(path)
          break
        case DEPTH_TYPES.grandchild:
          classifyList.grandchildren.push(path)
          break
      }
    }
    mds.push({
      ...data,
      ...classifyList,
    })
    return mds
  }, [])
}

// 参照名に使えない文字（`[` `]` `\` と空白）を置き換える
const toFallbackId = (relativePath: string) =>
  relativePath
    .split(sep)
    .join('/')
    .replace(/[%[\]\\\s]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)

/**
 * ID のないファイルの参照名を決める。
 * 参照名に使えない文字（`%` `[` `]` `\` と空白）はパーセントエンコードし（元のパスが違えば結果も違う）、
 * Markdown の参照名は大文字小文字を区別しないため、他の ID と大文字小文字違いで重なるときは `~2` などを付ける
 */
const assignFallbackIds = (list: PathInfo[], rootDir: string) => {
  const used = new Set(list.filter(({ id }) => id).map(({ id }) => id.toLowerCase()))
  for (const item of list) {
    if (item.id) {
      continue
    }
    const base = toFallbackId(relative(rootDir, item.path))
    let id = base
    for (let i = 2; used.has(id.toLowerCase()); ++i) {
      id = `${base}~${i}`
    }
    used.add(id.toLowerCase())
    item.id = id
  }
}

export const getPathDetails = (paths: string[], config: Pick<MdSettings, 'output'>, rootDir: string) => {
  const list: PathInfo[] = []
  for (const path of paths) {
    const md = readFileSync(path, 'utf-8')
    const dir = getParseDirPath(path)
    const detail = getLinkedMdDetail(md, path)
    // OUTPUT も --output / CONFIG の output もなければ、読んだファイル自身に書き戻す
    const output = detail.output || config.output || basename(path)
    list.push({
      ...detail,
      path,
      dir,
      title: detail.title || relative(rootDir, path),
      output,
      outputPath: join(dir, output),
    })
  }
  // ID がないファイルは、起点からの相対パスで参照名が重ならないようにする
  assignFallbackIds(list, rootDir)
  warnDuplicateIds(list)
  return classify(list)
}

const warnDuplicateIds = (list: PathInfo[]) => {
  const seen = new Map<string, string>()
  for (const { id, path } of list) {
    const other = seen.get(id)
    if (other) {
      warn(`duplicate ID "${id}": ${other} and ${path}`)
      continue
    }
    seen.set(id, path)
  }
}

/**
 * 書き込み先の重複を書き込み前に検出する。
 * 複数の入力が同じファイルに出力する場合や、出力先が別の入力ファイルである場合は、結果や元の内容が失われるのでエラーにする。
 */
export const assertDistinctOutputs = (targets: { path: string; outputPath: string }[], inputPaths: string[]) => {
  const byOutput = new Map<string, string[]>()
  for (const { path, outputPath } of targets) {
    byOutput.set(outputPath, [...(byOutput.get(outputPath) || []), path])
  }
  for (const [outputPath, sources] of byOutput) {
    if (sources.length > 1) {
      throw new Error(
        `multiple files are written to the same output ${outputPath}: ${sources.join(', ')}. Set OUTPUT for each file.`
      )
    }
    const [source] = sources
    if (outputPath !== source && inputPaths.includes(outputPath)) {
      throw new Error(`the output of ${source} is another input file ${outputPath}. Set a different OUTPUT.`)
    }
  }
}

export const action = async (args: Arg) => {
  const isDebug = args.options.debug
  if (isDebug) {
    info('=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-')
    info('=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=- DEBUG MODE =-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-')
    info('=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-')
  } else {
    warn('=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-')
    warn('=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=- PRODUCTION MODE =-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-')
    warn('=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-')
  }
  const execDir = getExecDir()
  info('exec dir path', execDir)
  const config = mergeConfig(args)
  info('settings', JSON.stringify(config, null, 2))
  const targetDir = join(execDir, config.input)
  info('target dir', targetDir)
  const exclude = getExclude(targetDir, config.exclude)
  info('exclude', JSON.stringify(exclude, null, 2))
  const include = getInclude(targetDir, config.include)
  info('include', JSON.stringify(include, null, 2))
  const paths = getAllMdFiles(config.filenames, targetDir, {
    include,
    exclude,
    depth: config.depth,
    skipHidden: config['skip-hidden'],
  })
  info('target paths', JSON.stringify(paths, null, 2))
  if (isDebug) {
    info('=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-')
    info('=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=- END OF DEBUG MODE =-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-')
    info('=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-')
    return
  }
  const pathDetails = getPathDetails(paths, config, targetDir)
  // directive の誤りで途中のファイルだけ書き換わらないよう、すべて組み立ててから書き込む
  const results = pathDetails
    .filter(pathDetail => !pathDetail.lock)
    .map(pathDetail => ({ writePath: pathDetail.outputPath, content: replace(pathDetail, pathDetails) }))
  assertDistinctOutputs(
    pathDetails.filter(pathDetail => !pathDetail.lock),
    pathDetails.map(pathDetail => pathDetail.path)
  )
  for (const { writePath, content } of results) {
    success('write file: ', writePath)
    mkdirSync(dirname(writePath), { recursive: true })
    writeFileSync(writePath, content, 'utf-8')
  }
  success('=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-')
  success('=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=- END OF PRODUCTION MODE =-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-')
  success('=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-=-')
}
