import { join } from 'path'

const replacePath = (str: string) => str.replace(/\/{2,}/, '/')

// node_modules と隠しファイル（skip-hidden）は getAllMdFiles が起点からの相対パスで判定する
export const getExclude = (basePath: string, excludes: string[]) => {
  return excludes.map(path => replacePath(join(basePath, path)))
}

export const getInclude = (basePath: string, includes: string[]) => {
  return includes.map(path => replacePath(join(basePath, path)))
}
