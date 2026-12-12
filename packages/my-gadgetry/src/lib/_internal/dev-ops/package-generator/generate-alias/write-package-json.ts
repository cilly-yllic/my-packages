import { join } from 'path'

import { ensureDirSync, writeJsonSync } from 'fs-extra/esm'

import { cleanDirectories, resolveInside } from './clean-directories.js'

export interface AliasPackageJson {
  name: string
  types: string
  main: string
  sideEffects: false
}

export interface AliasManifest {
  /** `prefix` からの出力ディレクトリ（区切りは `/`） */
  outputPath: string
  pkgManifest: AliasPackageJson
}

/**
 * 各エイリアスについて、出力ディレクトリと書き出す package.json の内容を計算する（ファイル操作はしない）。
 */
export const getAliasManifests = (
  author: string,
  name: string,
  outputDir: string,
  aliases: string[],
  ignoreDirectory = ''
): AliasManifest[] => {
  return aliases.map(alias => {
    const splits = alias.split('/')
    const outputPaths = splits.filter(dir => dir !== ignoreDirectory)
    const relative = outputPaths.map(() => '..').join('/')
    return {
      outputPath: outputPaths.join('/'),
      pkgManifest: {
        name: `${author}/${[name, ...splits].join('-')}`,
        types: `${relative}/${outputDir}/${alias}.d.ts`,
        main: `${relative}/${outputDir}/${alias}.js`,
        sideEffects: false,
      },
    }
  })
}

/**
 * `prefix` 配下にエイリアスごとの package.json を書き出し、書き出した内容を返す。
 *
 * 1. 生成対象の出力ディレクトリを最初に 1 度だけ削除する（祖先も対象なら祖先ごと 1 回で削除）。
 * 2. その後すべての package.json を書き出す。書き込み後にディレクトリを削除しないため、
 *    `foo.ts` と `foo/` が並ぶ場合も `foo/package.json` と `foo/bar/package.json` の両方が残る。
 *
 * 出力先が空（エイリアスが `ignoreDirectory` だけからなる）または `prefix` の外を指す場合は、
 * 何も削除・書き込みせずに例外を投げる。
 */
export const writePackageJson = (
  prefix: string,
  author: string,
  name: string,
  outputDir: string,
  aliases: string[],
  ignoreDirectory = ''
): AliasManifest[] => {
  const manifests = getAliasManifests(author, name, outputDir, aliases, ignoreDirectory)
  // 何かを削除する前に、すべての出力先を検証する
  const targets = manifests.map(manifest => ({ ...manifest, dir: resolveInside(prefix, manifest.outputPath) }))
  cleanDirectories(
    prefix,
    targets.map(({ outputPath }) => outputPath)
  )
  for (const { dir, pkgManifest } of targets) {
    ensureDirSync(dir)
    writeJsonSync(join(dir, 'package.json'), pkgManifest, { spaces: 2 })
  }
  return manifests
}
