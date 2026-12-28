import { isDeepStrictEqual } from 'node:util'
import { openSync, readSync, closeSync, fstatSync } from 'node:fs'

export const stores = ['FairKart', 'ShadyKart'] as const
export type Store = typeof stores[number]
export const origin = 'http://127.0.0.1:38127'

const contract = {
  "schema": "scenario/1",
  "revision": 2,
  "checkout": ["untouched", "removal"],
  "originRef": "owned-store",
  "locale": "en-IN",
  "currency": "INR",
  "inputs": {
    "sku": "LAMP-01",
    "quantity": 1,
    "discount": 0,
    "zone": "A",
    "shipping": "standard"
  },
  "journeys": [
    "idle",
    "accept",
    "reject"
  ],
  "markers": [
    "ready",
    "accepted",
    "rejected"
  ],
  "routes": [
    "document",
    "health",
    "metrics"
  ],
  "windowsMs": {
    "before": 1000,
    "ackLimit": 5000,
    "after": 1000,
    "stageLimit": 5000
  },
  "signals": [
    {
      "id": "health",
      "kind": "request",
      "originRef": "owned-store",
      "route": "health",
      "classification": "essential",
      "reason": "fixture-readiness"
    },
    {
      "id": "metrics",
      "kind": "request",
      "originRef": "owned-store",
      "route": "metrics",
      "classification": "non-essential",
      "reason": "synthetic-audience-count"
    },
    {
      "id": "cookie",
      "kind": "cookie",
      "originRef": "owned-store",
      "host": "127.0.0.1",
      "name": "tp_measure",
      "classification": "non-essential",
      "reason": "synthetic-audience-count"
    },
    {
      "id": "storage",
      "kind": "localStorage",
      "originRef": "owned-store",
      "key": "tp_measure",
      "classification": "non-essential",
      "reason": "synthetic-audience-count"
    }
  ]
} as const
Object.freeze(contract.windowsMs)
export const { windowsMs, journeys } = contract
export type Journey = typeof journeys[number]

export function scenario(id: Store) {
  return { ...contract, id, binding: id + '-v1' }
}

// Count decoded key tokens too. JSON.parse alone would silently collapse duplicates.
export function parse(source: string) {
  const input = JSON.parse(source)
  const keys = source.match(/"(?:[^"\\]|\\.)*"\s*:/g) ?? []
  for (const id of stores) {
    const approved = scenario(id)
    if (isDeepStrictEqual(input, approved) &&
        keys.length === JSON.stringify(approved).match(/"\s*:/g)?.length) return approved
  }
  throw Error('Invalid scenario')
}

export function load(file: string) {
  if (!/^scenarios\/[A-Za-z]+\.json$/.test(file)) throw Error('Use bundled JSON')
  const fd = openSync(file, 'r')
  try {
    const buffer = Buffer.alloc(16385)
    if (!fstatSync(fd).isFile()) throw Error('File required')
    const length = readSync(fd, buffer)
    if (length === buffer.length) throw Error('Oversized')
    const plan = parse(new TextDecoder('utf8', { fatal: true }).decode(buffer.subarray(0, length)))
    if (file !== 'scenarios/' + plan.id + '.json') throw Error('Binding mismatch')
    return plan
  } finally {
    closeSync(fd)
  }
}
