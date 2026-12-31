import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { Script } from 'node:vm'
import { shopDocument } from '../src/shop-fixture.ts'
import { candidate } from '../examples/shop/shop.ts'

// Compile the reviewed inline scripts without running a page or emitting a trace.
for (const screen of ['panel','mug','cup'] as const) {
  const document = shopDocument('current',screen).html
  const source = document.split('<script>')[1].split('</script>')[0]
  new Script(source)
  assert.doesNotMatch(source,/resources:|reads:|suspected issue|no match within scope|inconclusive/)
  assert.throws(() => shopDocument('unknown' as never,screen))
}
assert.throws(() => shopDocument('current','constructor' as never))
const first = shopDocument('current','cup').html
const initial = candidate.ribbon
try {
  candidate.ribbon = !initial
  assert.notEqual(shopDocument('current','cup').html,first)
} finally { candidate.ribbon = initial }
assert.equal(shopDocument('current','cup').html,first)

// Local review helper, no Actions runner or browser. Parse with the pinned Playwright bundle.
const { yaml } = createRequire(import.meta.url)('playwright-core/lib/utilsBundle')
const file = '.github/workflows/tp-007b.yml'
const plan = yaml.parse(readFileSync(file,'utf8'))
const steps: { name: string, if?: string, run?: string }[] = plan.jobs.containment.steps
const branch = 'build/tp-043-final-experience'
const prior = plan.on.push.branches.at(-2)
assert.equal(plan.on.push.branches.at(-1),branch)
assert.equal(prior,'build/tp-040-shop-browser')
assert.equal(plan.on.push.branches.filter((name:string) => name.includes('043')).length,1)
assert.equal(plan.on.push.branches.filter((name:string) => name.includes('040')).length,1)
const step = steps.find(s => s.run?.includes('node tests/shop-browser.ts'))!
assert.equal(steps.indexOf(step),steps.findIndex(s => s.name?.startsWith('D4 '))+1)
assert.equal(step.if,"success() && (github.ref == 'refs/heads/" + prior + "' || github.ref == 'refs/heads/" + branch + "')")
function selected(name: string) {
  return steps.filter(s => !s.if || s.if.replaceAll('success()', 'true')
    .replaceAll("startsWith(github.ref, 'refs/heads/build/')",String(name.startsWith('build/')))
    .split(' || ').some(group => group.replace(/[()]/g,'').split(' && ').every(condition => {
      if (condition === 'true') return true
      if (condition === 'false') return false
      const match = /^github\.ref(_name)? (==|!=) '([^']+)'$/.exec(condition)
      assert(match)
      return (match[3] === (match[1] ? name : 'refs/heads/' + name)) === (match[2] === '==')
    })))
}
assert.deepEqual(selected(branch),selected(prior))
assert.deepEqual(selected(prior).filter(s=>s!==step),selected(plan.on.push.branches.at(-3)))
assert(selected(branch).some(s=>s.run?.includes('suite 6 node --test tests/release-check.ts')))
assert(selected(branch).some(s=>s.run?.includes('verify:release')))
assert(selected(branch).some(s=>s.run?.includes('tests/release-static.ts')))
assert.equal(selected(branch).filter(s=>s===step).length,1)
for (const name of plan.on.push.branches.slice(0,-2)) assert(!selected(name).includes(step))
assert(!selected(branch+'-other').includes(step))
assert(!plan.on.push.branches.includes('main'))
assert.deepEqual(plan.permissions,{contents:'read'})
assert.doesNotMatch(JSON.stringify(plan),/upload-artifact|deploy-pages|vercel/i)
const bash = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : '/bin/bash'
function shell(code: string, syntax = false) {
  return spawnSync(bash,syntax ? ['-n'] : ['-s'],{input:code,encoding:'utf8'}).status
}
for (const entry of steps) if (entry.run) assert.equal(shell(entry.run,true),0)
const body = step.run!
const exact = body.split("expected='")[1].split("'")[0]
for (const [output,code] of [[exact,0],['',0],[exact,1],[exact.replace('gap','current'),0],
    [exact.replace('gap 2','gap 0'),0],[exact+'\nskipped',0],[exact+'\n'+exact,0]] as const) {
  const result = shell("node() { printf '%s\\n' '"+output+"'; return "+code+"; }\n"+body)
  assert.equal(result===0,output===exact && code===0)
}
console.log('Exact branch, inherited release steps, D4 order, shell syntax and seven capture outcomes passed')
