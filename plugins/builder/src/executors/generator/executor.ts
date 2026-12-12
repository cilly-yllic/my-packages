import { join } from 'path'

import type { ExecutorContext, PromiseExecutor } from '@nx/devkit'

import { loadGenerateAlias, normalizeOptions, resolveAliases } from './resolve-aliases'
import type { GeneratorExecutorSchema } from './schema'

/**
 * プロジェクトのエントリごとに、ビルド出力を指す package.json を `<projectRoot>/<entry>/package.json` に書き出す。
 * 列挙・書き出しには my-gadgetry の `dev-ops/package-generator/generate-alias` を使う。
 */
const runExecutor: PromiseExecutor<GeneratorExecutorSchema> = async (
  options: GeneratorExecutorSchema,
  context: ExecutorContext
) => {
  const projectName = context.projectName
  const project = projectName ? context.projectsConfigurations?.projects[projectName] : undefined
  if (!projectName || !project) {
    console.error(`Project "${projectName}" not found`)
    return { success: false }
  }

  const normalized = normalizeOptions(options, projectName)
  const packageRoot = join(context.root, project.root)
  console.log('Executor ran for Generator', projectName, normalized)

  try {
    const lib = await loadGenerateAlias()
    const aliases = resolveAliases(lib, packageRoot, normalized)
    const manifests = lib.writePackageJson(
      packageRoot,
      normalized.author,
      normalized.name,
      normalized.outputDir,
      aliases,
      normalized.ignoreDirectory
    )
    for (const { outputPath } of manifests) {
      console.log(`  ${join(project.root, outputPath, 'package.json')}`)
    }
  } catch (error) {
    console.error('generator failed', error)
    return { success: false }
  }

  return {
    success: true,
  }
}

export default runExecutor
