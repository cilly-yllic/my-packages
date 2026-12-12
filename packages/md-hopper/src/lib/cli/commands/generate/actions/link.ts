import { readFileSync, existsSync, writeFileSync, statSync } from 'fs'
import { parse, join, basename, relative, sep } from 'path'

import { TablePlugin } from 'inquirer-plugins/table'
import { v4 as uuid } from 'uuid'

import { MdSettings, GENERATE_TYPES } from '~types/configs/generate.js'
import { MdAttributes } from '~types/md.js'
import { success, warn, hop, cyan, bold } from '~utils/chalk.js'
import { getAllMdFiles } from '~utils/fs.js'
import { getLinkedMdDetail, removeParam, getParamsComment } from '~utils/md.js'
import { getExclude, getInclude } from '~utils/minimatch.js'
import { isDirectory as isDirectoryPath, getExecDir } from '~utils/path.js'

const PARAMS = ['id', 'title', 'output', 'lock'] as const

interface QuestionParam extends MdAttributes {
  path: string
}

const getAnswers = async (details: QuestionParam[]) => {
  const { status, data } = await TablePlugin({
    title: 'GENERATE LINKS PATH SETTINGS',
    description: `Edit setting.`,
    colors: {
      selected: warn,
      editable: success,
      editing: hop,
    },
    columns: [
      { name: cyan.bold('filepath'), value: 'path', type: 'input', disabled: true },
      { name: cyan.bold('id'), value: 'id', type: 'input' },
      { name: cyan.bold('title'), value: 'title', type: 'input' },
      { name: cyan.bold('output'), value: 'output', type: 'input' },
      { name: cyan.bold('lock'), value: 'lock', type: 'confirm' },
    ],
    rows: details.map(({ path, id, title, output, lock }) => {
      return [bold(path), id, title, output, lock]
    }),
  })
  if (status !== 'confirmed') {
    throw new Error(`table question is canceled: ${status}`)
  }
  return data
}

export const getQuestionParam = (settings: MdSettings, path: string, md: string, execDir = getExecDir()) => {
  const detail = getLinkedMdDetail(md, path)
  return {
    ...detail,
    id: settings.id || getGenerateId(detail.id, settings, path, execDir),
    title: settings.title || detail.title,
    // 既定はファイル自身の名前（CHANGELOG.md などの結果で README.md を上書きしないため）
    output: settings.output || detail.output || basename(path),
    lock: settings.lock || detail.lock,
    path,
  }
}

type TableValues = Record<(typeof PARAMS)[number] | 'path', string>

export const writeMd = (md: string, values: TableValues) => {
  const comments: string[] = []
  for (const params of PARAMS) {
    const PARAM = params.toUpperCase()
    md = removeParam(md, PARAM)
    const value = values[params]
    if (value) {
      comments.push(getParamsComment({ [PARAM]: `${value}` }))
    }
  }
  const content = `${comments.join('\n')}
${md}`
  writeFileSync(values.path, content, 'utf-8')
}

const generateLink = async (settings: MdSettings, fullPath: string) => {
  const isExists = existsSync(fullPath)
  let md = ''
  if (isExists) {
    md = readFileSync(fullPath, 'utf-8')
  }
  const question = getQuestionParam(settings, fullPath, md)
  const { table } = await getAnswers([question])
  for (const result of table) {
    writeMd(md, result as TableValues)
  }
}

const getGenerateId = (id: string, settings: MdSettings, path: string, execDir: string) => {
  if (id) {
    return id
  }
  switch (settings.idGen) {
    case GENERATE_TYPES.path: {
      const paths = relative(execDir, path).split(sep)
      const parsed = parse(`${paths.pop()}`)
      return `${paths.join('-')}-${parsed.name.substring(0, 1).toLowerCase()}${parsed.ext.replace(/^\./, '')}`.replace(
        /^-+/,
        ''
      )
    }
    case GENERATE_TYPES.random:
      return uuid()
    default:
      return id
  }
}

const generateLinks = async (settings: MdSettings, fullPath: string) => {
  const { depth } = settings
  const execDir = getExecDir()
  const targetDir = join(execDir, settings.input)
  const exclude = getExclude(targetDir, settings.exclude)
  const include = getInclude(targetDir, settings.include)
  const paths = getAllMdFiles(settings.filenames, fullPath, {
    include,
    exclude,
    depth,
    skipHidden: settings.skipHidden,
  })
  const questions: QuestionParam[] = []
  for (const path of paths) {
    const md = readFileSync(path, 'utf-8')
    questions.push(getQuestionParam(settings, path, md, execDir))
  }
  const { table } = await getAnswers(questions)
  console.log(table)
  for (const result of table as TableValues[]) {
    writeMd(readFileSync(result.path, 'utf-8'), result as TableValues)
  }
}

export const exec = (settings: MdSettings) => {
  const fullPath = join(getExecDir(), settings.input)
  const isDirectory = existsSync(fullPath) ? statSync(fullPath).isDirectory() : isDirectoryPath(settings.input)
  if (isDirectory) {
    return generateLinks(settings, fullPath)
  } else {
    return generateLink(settings, fullPath)
  }
}
