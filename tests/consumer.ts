import { copyFileSync, cpSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// Match the guide's sibling layout. No private imports or installed packages in the consumer.
export async function consumer() {
  const root = mkdtempSync(join(tmpdir(), 'fee-test-'))
  const checkout = join(root, 'Trust-Probe')
  mkdirSync(join(checkout, 'src'), { recursive: true })
  for (const file of ['fees.ts', 'fee-report.ts', 'src/fees.ts', 'src/fee-rule.ts', 'package.json']) {
    copyFileSync(file, join(checkout, file))
  }
  const cwd = join(root, 'consumer')
  cpSync('examples/consumer', cwd, { recursive: true })
  const load = (file: string) => import(pathToFileURL(join(cwd, file)).href)
  return { root, cwd, ...await load('checkout.ts'), ...await load('journal.ts') }
}
