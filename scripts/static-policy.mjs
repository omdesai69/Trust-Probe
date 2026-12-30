import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

const assets = ['index.js','index.css','workspace.js','workspace.css','runtime.js']
const pages = ['index.html','instructions.html','workspace.html']
export function siteFiles(dir = 'dist') {
  assert.deepEqual(readdirSync(dir).sort(), [...pages, 'assets'].sort(), 'Unexpected static files')
  const names = readdirSync(dir + '/assets')
  const roles = names.map(name => {
    const match = /^(index|workspace|runtime)-[\w-]{8}\.(js|css)$/.exec(name)
    assert(match, 'Only approved hashed assets may ship')
    return match[1] + '.' + match[2]
  })
  assert.deepEqual(roles.sort(), [...assets].sort(),
    'Require one hashed asset per approved role')
  for (const page of ['index', 'workspace']) {
    const source = readFileSync(dir + '/' + page + '.html', 'utf8')
    const refs = [...source.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1])
    const expected = names.filter(n => n.startsWith(page + '-') || n.startsWith('runtime-'))
    assert.deepEqual(refs.sort(), expected.map(n => '/Trust-Probe/assets/' + n).sort())
  }
  return [...pages, ...names.map(n => 'assets/' + n)]
}

// Check source module IDs independently of the minified text.
export function approveModule(role, path) {
  if (role === 'runtime') {
    assert(/^(?:node_modules\/(?:react|react-dom|scheduler)\/|\0(?:rolldown\/runtime|vite\/modulepreload-polyfill)\.js$)/.test(path), 'Unexpected shared runtime module')
  } else if (role === 'index') {
    assert(/^(?:index\.html|src\/(?:dashboard\/(?:main\.tsx|view\.tsx|TryFix\.tsx|styles\.css|presentation\.ts)|data\/(?:recorded|fixes)\.json))$/.test(path),
      'Recorded dashboard cannot import checker code')
  } else {
    assert.equal(role, 'workspace')
    assert(/^(?:workspace\.html|src\/(?:(?:fee-rule|extra-rule|basket|windows|consent|consent-rule)\.ts|workspace\/(?:(?:main|Controls|Results|Lab|Guide|Release)\.tsx|(?:analysis|scenarios|report|decision)\.ts|styles\.css)))$/.test(path),
      'Unexpected local workspace module')
  }
}
