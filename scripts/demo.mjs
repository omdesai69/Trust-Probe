import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
const files = new Map()
for (const file of JSON.parse(readFileSync(new URL('./files.json', import.meta.url)))) {
  const path = '/Trust-Probe/' + file
  files.set(path, readFileSync(new URL('.' + path, import.meta.url)))
}
export const server = createServer((request, response) => {
  // Preserve the exact allowlisted path, including any encoded characters.
  const [target] = request.url.split('?', 1)
  const path = target === '/Trust-Probe/' ? '/Trust-Probe/index.html' : target
  if (!files.has(path)) return response.writeHead(404).end()
  response.writeHead(200, { 'Content-Type': types[extname(path)] + '; charset=utf-8' })
  response.end(files.get(path))
})
if (import.meta.main) {
  server.listen(4173, '127.0.0.1', () => console.log('http://127.0.0.1:4173/Trust-Probe/'))
}
