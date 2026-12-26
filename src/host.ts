import { spawnSync } from 'node:child_process'
import type { Browser } from 'playwright'
import contained from '../experiments/contained.cjs'

// npm and Actions may pass extra descriptors. D4 checks the resulting
// browser launch independently, even when this entry point is skipped.
export function isolate(timeout = 120000) {
  if (process.platform !== 'linux' || process.arch !== 'x64') throw Error('Unsupported host')
  if (process.argv.at(-1) === '--isolated') return
  const result = spawnSync('/usr/bin/python3', ['-I', '-c',
    'import subprocess,sys; sys.exit(subprocess.run(sys.argv[1:], close_fds=True).returncode)',
    process.execPath, ...process.argv.slice(1), '--isolated'], { stdio: 'inherit', timeout })
  if (result.error || result.signal) {
    console.error('Isolated process timed out or could not complete')
    process.exit(1)
  }
  process.exit(result.status ?? 1)
}

export async function withBrowser<T>(run: (browser: Browser) => Promise<T>) {
  const browser: Browser = await contained()
  try {
    return await run(browser)
  } finally {
    await browser.close()
  }
}
