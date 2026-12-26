import assert from 'node:assert/strict'
import type { reconcile } from '../src/ledger.ts'

export function score(value: ReturnType<typeof reconcile>) {
  const { pricing, basket } = value
  const codes: Record<string, string> = {
    'no match within scope': 'clean', inconclusive: 'gap', unsupported: 'unsupported'
  }
  return [pricing, basket].map(check => {
    if (check.outcome !== 'suspected issue') {
      assert.equal(check.findings.length, 0)
      return codes[check.outcome]
    }
    assert.equal(check.findings.length, 1)
    const item = check.findings[0]
    return ('stage' in item ? item.stage + ':' : '') + item.id + ':' + item.amount
  })
}
