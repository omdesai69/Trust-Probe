import { replay } from './journal.ts'

for (const notice of ['', 'Required binding ₹8.25', null]) {
  const result = await replay(notice)
  if (!('evidence' in result)) {
    console.log(result)
    process.exitCode = 2
    continue
  }
  const { outcome, firstObserved, firstCharged, amount, reason, next, evidence } = result
  console.log({ outcome, firstObserved, firstCharged, amount, total: evidence[2].total, reason, next })
}
