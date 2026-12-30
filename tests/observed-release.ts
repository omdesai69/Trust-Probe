import assert from 'node:assert/strict'
import { evaluate } from '../src/workspace/decision.ts'
import type { Kind } from '../src/workspace/analysis.ts'

// Compare only the checker projection inside the existing isolated fixture run.
export function verifyObserved(kind: Kind, input: unknown, outcome: string) {
  const after = { [kind]: JSON.stringify(input) }
  const decision = evaluate({ before: {}, after }, [kind], false, false)
  const row = decision.rows.find(row => row.kind === kind)!
  assert.equal(row.after.outcome, outcome)
  const expected = outcome === 'suspected issue' ? 1 : outcome === 'no match within scope' ? 0 : 2
  assert.equal(decision.exit, expected)
}
