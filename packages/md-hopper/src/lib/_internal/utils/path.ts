import { parse, relative, dirname, sep, isAbsolute } from 'path'
import { fileURLToPath } from 'url'

// export const getProjectRootPath = () => {
//   let path = process.cwd()
//   if (!existsSync(join(path, SETTING_FILENAME))) {
//     for (const _ in process.cwd().split(/\//g)) {
//       path = join(path, '..')
//       if (existsSync(join(path, SETTING_FILENAME))) {
//         break
//       }
//     }
//   }
//
//   return path
// }
export const getDirnameFromFileURL = (url: string) => dirname(fileURLToPath(url))
export const isDirectory = (path: string) => !parse(path).ext
export const getExecDir = () => process.cwd()
export const getParseDirPath = (path: string) => parse(path).dir
export const getParentDirname = (path: string) => path.split('/').pop()
export const getCommands = (filepath: string, start = 0, end = 1) => {
  const dirname = getParentDirname(getDirnameFromFileURL(filepath))
  if (!dirname) {
    throw new Error('no command name')
  }
  return [dirname, dirname.substring(start, end)]
}

// export const getFullPath = (...path: string[]) => join(getProjectRootPath(), ...path)

export const DEPTH_TYPES = {
  ancestor: 'ancestor',
  parent: 'parent',
  parallel: 'parallel',
  child: 'child',
  grandchild: 'grandchild',
  different: 'different',
}
export type DepthType = (typeof DEPTH_TYPES)[keyof typeof DEPTH_TYPES]
/**
 * A: /hoge, B: /hoge/foo/piyo -> ancestor
 * A: /hoge/foo, B: /hoge/foo/piyo -> parent
 * A: /hoge/foo, B: /hoge/foo -> parallel
 * A: /hoge/foo/piyo, B: /hoge/foo -> child
 * A: /hoge/foo/piyo, B: /hoge -> grandchild
 * A: /foo, B: /hoge -> different
 * @param thisDir
 * @param isTypeFromThisDir
 */
export const getDepthType = (thisDir: string, isTypeFromThisDir: string): DepthType => {
  const fromBase = getDescendantDepth(isTypeFromThisDir, thisDir)
  if (fromBase === 0) {
    return DEPTH_TYPES.parallel
  }
  if (fromBase !== null) {
    return fromBase === 1 ? DEPTH_TYPES.child : DEPTH_TYPES.grandchild
  }
  const fromThis = getDescendantDepth(thisDir, isTypeFromThisDir)
  if (fromThis !== null) {
    return fromThis === 1 ? DEPTH_TYPES.parent : DEPTH_TYPES.ancestor
  }
  return DEPTH_TYPES.different
}

/**
 * `dir` が `base` と同じか配下にあるとき、何階層下か（同じなら 0）を返す。配下でなければ null。
 * 文字列の前方一致ではなくパスのセグメントで比べるため、`/a` と `/ab/x` は親子にならない
 */
export const getDescendantDepth = (base: string, dir: string): number | null => {
  const rel = relative(base, dir)
  if (rel === '') {
    return 0
  }
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    return null
  }
  return rel.split(sep).length
}

export const getRelative = (dir: string, path: string) => relative(dir, path)
