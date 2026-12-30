import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { verifyShop } from './shop-process.ts'

const cwd = mkdtempSync(join(tmpdir(),'studio-'))
try {
  verifyShop(cwd,true)
} finally {
  rmSync(cwd,{ recursive:true })
}
