export interface GeneratorExecutorSchema {
  /** 生成する package.json の `name` のスコープ。既定値: `'@cilly'` */
  author?: string
  /** 生成する package.json の `name` に使うパッケージ名。既定値: Nx のプロジェクト名 */
  name?: string
  /** プロジェクトルートからのエントリ収集ディレクトリ。既定値: `'src/lib'` */
  srcDir?: string
  /** プロジェクトルートからのビルド出力ディレクトリ。既定値: `'dist/lib'` */
  outputDir?: string
  /** 除外パターン（正規表現の文字列）。指定すると既定値（`DEFAULT_EXCLUDES`）を置き換える */
  excludes?: string[]
  /** 出力ディレクトリから取り除くパスセグメント。既定値: `'modules'` */
  ignoreDirectory?: string
  /** package.json の `exports` にあるサブパスだけを生成する（`exports` がなければ絞り込まない）。既定値: `true` */
  exportedOnly?: boolean
}
