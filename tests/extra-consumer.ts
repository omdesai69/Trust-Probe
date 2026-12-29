import { copyFileSync, cpSync, mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ExtraInput } from '../extras.ts'

export type Shop = 'print' | 'trail'
type Regions = { text: Record<string, string>, buttons: Record<string, [string, string]> }
type Open = () => Promise<{ page: unknown, close(): Promise<void> }>

export async function separate() {
  const root = mkdtempSync(join(tmpdir(), 'extra-test-'))
  const lib = join(root, 'Trust-Probe')
  mkdirSync(join(lib, 'src'), { recursive: true })
  for (const name of ['package.json', 'extras.ts', 'fees.ts', 'fee-report.ts', 'extra-report.ts', 'src/fees.ts', 'src/fee-rule.ts', 'src/extra-rule.ts', 'src/basket.ts', 'src/extras.ts', 'src/ledger.ts']) {
    copyFileSync(name, join(lib, name))
  }
  const cwd = join(root, 'consumer')
  cpSync('examples/extra-consumer', cwd, { recursive: true })
  const checkout = await import(pathToFileURL(join(cwd, 'checkout.ts')).href)
  const shops = await import(pathToFileURL(join(cwd, 'shops.ts')).href)
  return { root, cwd,
    collect: checkout.collect as (open: Open, shop: Shop, select: boolean) => Promise<ExtraInput>,
    screens: shops.screens as (shop: Shop) => Record<string, Regions>,
    open: shops.openOffline as (shop: Shop, checked: boolean) => Open }
}
