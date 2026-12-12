import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'

/** Creates a temp directory populated with `files` (path relative to the directory -> content). */
export const createFixture = (files: Record<string, string>) => {
  const root = mkdtempSync(join(tmpdir(), 'frb-test-'))
  for (const [path, content] of Object.entries(files)) {
    const abs = join(root, path)
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, content)
  }
  return {
    root,
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  }
}
