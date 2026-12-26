import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { verify } from '../src/report.ts'

const evidence = {
  run: '51970706085',
  sha: '6463cb3f86340254dc8205ff91be1f4fea87456c',
  reports: {
    FairKart: 'cdcfac5694c748c8dcc7339b01112870e4abb14b297e76cb8d1902d8d029d617',
    ShadyKart: 'f291cb0c364deb0088773863b78e601556a41cd2325afae3fb8cbde4ef90cff8',
  },
}

function snapshot(id: 'FairKart' | 'ShadyKart') {
  const source = readFileSync(`reports/${id}.json`, 'utf8')
  const digest = createHash('sha256').update(source).digest('hex')
  if (digest !== evidence.reports[id]) throw Error(`${id} report digest differs from verified TP-009 evidence`)
  const report = JSON.parse(source)
  if (verify(report) !== source.trimEnd() || report.schema !== 'report/1' ||
      report.status !== 'completed' || report.scope.id !== id ||
      report.browser.version !== '159.0.8154.6') throw Error(`${id} report schema or integrity check failed`)
  const { consent, pricing, basket } = report.checks
  return {
    id,
    scope: {
      locale: report.scope.locale,
      currency: report.scope.currency,
      inputs: {
        sku: report.scope.inputs.sku,
        quantity: report.scope.inputs.quantity,
        zone: report.scope.inputs.zone,
        shipping: report.scope.inputs.shipping,
      },
      windowsMs: report.scope.windowsMs,
    },
    checks: {
      consent: {
        outcome: consent.outcome,
        findings: consent.findings,
        gaps: consent.gaps,
        facts: consent.facts.map(({ journey, phase, signal, from, to, delta }) =>
          ({ journey, phase, signal, from, to, delta })),
        controls: consent.controls,
      },
      pricing: {
        outcome: pricing.outcome,
        findings: pricing.findings.map(({ id: findingId, amount, stage }) =>
          ({ id: findingId, amount, stage })),
        comparisons: pricing.comparisons.map(({ from, to, delta, optional, explained, residual, reasons, regions }) =>
          ({ from, to, delta, optional, explained, residual, reasons, regions })),
        reason: 'reason' in pricing ? pricing.reason : null,
      },
      basket: {
        outcome: basket.outcome,
        reason: basket.reason,
        drops: basket.drops,
        findings: basket.findings.map(({ id: findingId, amount, currency, type }) =>
          ({ id: findingId, amount, currency, type })),
      },
    },
    checkout: report.checkout.map(path => ({
      mode: path.mode,
      initial: path.initial,
      actions: path.actions,
      views: path.views.map(view => ({
        stage: view.stage,
        amount: view.amount,
        currency: view.currency,
        lines: view.lines.map(({ id: lineId, type, amount, currency }) =>
          ({ id: lineId, type, amount, currency })),
        notices: view.notices?.map(({ id: lineId, type, amount, currency, condition }) =>
          ({ id: lineId, type, amount, currency, condition })) ?? null,
      })),
    })),
    steps: report.steps,
    limits: report.limits,
    interpretation: report.interpretation,
    provenance: { run: evidence.run, sha: evidence.sha, digest },
  }
}

const outputPath = 'src/data/recorded.json'
const output = { label: 'Recorded results', stores: [snapshot('FairKart'), snapshot('ShadyKart')] }
mkdirSync('src/data', { recursive: true })
writeFileSync(outputPath, JSON.stringify(output, null, 2) + '\n', { flag: 'w' })
console.log('Generated allowlisted dashboard snapshots from TP-009 verified reports')
