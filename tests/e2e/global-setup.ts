import { rmSync } from 'node:fs'
import { join } from 'node:path'

export default function globalSetup() {
  const dataDir = join(process.cwd(), '.data')
  rmSync(dataDir, { force: true, recursive: true })
}
