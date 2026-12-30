import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'

const cwd = mkdtempSync(join(tmpdir(),'release replay '))
try {
  const demo = spawnSync(process.execPath,[resolve('examples/release.ts')],{cwd,encoding:'utf8'})
  assert.equal(demo.status,0)
  const folder = demo.stderr.match(/\.trustprobe-release-fixtures-[a-zA-Z0-9]+/)?.[0]
  assert(folder)
  const args = [resolve('scripts/check-release.ts'),'--confirm','--report']
  for (const version of ['baseline','candidate']) {
    for (const kind of ['fees','extras','consent']) {
      args.push((version === 'baseline' ? '--before-' : '--') + kind, folder + '/' + version + '-' + kind + '.json')
    }
  }
  const replay = spawnSync(process.execPath,args,{cwd,encoding:'utf8'})
  assert.equal(replay.status,0)
  assert.deepEqual(JSON.parse(replay.stdout),JSON.parse(demo.stdout))
  console.log('Synthetic adapter and six local files agree')
} finally { rmSync(cwd,{recursive:true}) }
