import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const expected = 'da5d19882510323b8bf5d314eda66ebf3125b459ff58c86795146ab04cfd871c'
const source = readFileSync('src/data/recorded.json', 'utf8')
if (createHash('sha256').update(source).digest('hex') !== expected) {
  throw Error('Bundled dashboard snapshot differs from verified TP-009 evidence')
}
const snapshot = JSON.parse(source)
if (snapshot.label !== 'Recorded results' ||
    JSON.stringify(snapshot.stores.map((store: { id: string }) => store.id)) !== JSON.stringify(['FairKart', 'ShadyKart'])) {
  throw Error('Bundled dashboard snapshot schema is invalid')
}
console.log('Verified bundled TP-009 snapshot digest and schema')
