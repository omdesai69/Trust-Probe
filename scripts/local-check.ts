import { closeSync, fstatSync, openSync, readSync } from 'node:fs'
import { failure } from '../src/fees.ts'
import { checkoutNumber, tokens } from '../src/fee-rule.ts'

export function run<T>(format: 'checkout' | 'consent', args: string[], evaluate: (input: unknown) => T) {
  const [file] = args
  if (args.length !== 1 || file.length > 240 || !/^[\w. /\\-]+\.json$/i.test(file) ||
      /^[\\/]/.test(file)) return failure('Supply one relative local .json path')
  try {
    const fd = openSync(file, 'r')
    try {
      const bytes = Buffer.alloc(8193)
      const info = fstatSync(fd)
      if (!info.isFile()) return failure('Expected a regular file')
      if (info.size >= bytes.length) return failure('Maximum input is 8192 bytes')
      const size = readSync(fd, bytes)
      if (size !== info.size) return failure('Incomplete or changing file')
      const source = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size))
      if (format === 'checkout') {
        for (const [token] of tokens(source)) {
          if (/^[-+.\d]/.test(token) && !checkoutNumber(token))
            return failure('Use unsigned whole numbers without fractions or exponents')
        }
      }
      const input = JSON.parse(source)
      // JSON.parse silently keeps the last duplicate. Count member tokens
      // before and after parsing so a second field cannot hide a gap.
      const members = (json: string) => json.match(/"(?:[^"\\]|\\.)*"\s*:/g)?.length ?? 0
      if (members(source) !== members(JSON.stringify(input))) return failure('Duplicate JSON fields')
      return evaluate(input)
    } finally {
      closeSync(fd)
    }
  } catch {
    return failure('Cannot read local JSON evidence')
  }
}

export function finish(result: { outcome: string }) {
  console.log(JSON.stringify(result, null, 2))
  process.exitCode = result.outcome === 'no match within scope' ? 0 : result.outcome === 'suspected issue' ? 1 : 2
}
