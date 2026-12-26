import { readFileSync } from 'node:fs'
import { verify } from '../src/report.ts'
import { stores } from '../src/scenario.ts'
import labels from './labels.json' with { type: 'json' }

function inspect() {
  for (const id of stores) {
    const file = 'reports/' + id + '.json'
    const source = readFileSync(file, 'utf8')
    const value = JSON.parse(source)
    const { outcome, findings, controls, gaps, facts } = value.checks.consent
    const expected = labels[(id + '-v1') as keyof typeof labels]
    if (verify(value) + '\n' !== source || value.scope.id !== id || value.status !== 'completed' ||
        /SEED_PRIVATE|127\.0\.0\.1:\d+|<script|Set-Cookie/i.test(source) ||
        gaps.length || !controls.metrics || !controls.cookie || !controls.storage ||
        JSON.stringify([outcome, findings]) !== JSON.stringify(expected)) throw Error()
    console.log(file, outcome, JSON.stringify({ controls, findings, gaps, facts }))
  }
}

try {
  inspect()
} catch {
  console.error('Report integrity, privacy or consent regression')
  process.exitCode = 1
}
