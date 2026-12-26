import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { html } from '../src/report.ts'
import './verify-snapshot.ts'

const { stores } = JSON.parse(readFileSync('src/data/recorded.json', 'utf8'))
const pages = stores.map(({ id, provenance }) => {
  const source = readFileSync('reports/' + id + '.json', 'utf8')
  if (createHash('sha256').update(source).digest('hex') !== provenance.digest) {
    throw Error(id + ' source differs from the pinned recording')
  }
  return { id, page: html(JSON.parse(source)) }
})

for (const { id, page } of pages) {
  writeFileSync('reports/' + id + '.html', page)
  console.log('Rendered recorded HTML for', id)
}
