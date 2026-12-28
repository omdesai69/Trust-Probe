import type { ConsentInput, Trace, Sample, Start } from '../../consent.ts'

// Two illustrative in-memory application logs. Keep these raw events local.
type Panel = {
  opened: number
  tap: { button: string, time: number } | null
  status: { text: string, time: number } | null
  resources: { route: string, start: number, finish: number }[]
  reads: { time: number, cookies: string[], keys: string[] }[]
}
type Drawer = {
  visible: number
  action: [string, number] | null
  preference: [boolean, number] | null
  transfers: [number, number, string][]
  snapshots: [number, boolean, boolean][]
}

type Path = Trace['journey']
const panelButtons = { idle: null, accept: 'Allow', reject: 'Decline' }
const drawerButtons = { idle: null, accept: 'Enable', reject: 'Disable' }

// An unexpected choice ends the planned observation, even if the collector kept running.
function interrupted(trace: Trace, stop: number): Trace {
  return { ...trace, gap: true,
    starts: trace.starts.filter(s => s.at < stop),
    samples: trace.samples.filter(s => s.until < stop) }
}

export function panel(journey: Path, screen: Panel): Trace {
  const click = screen.tap?.button === panelButtons[journey] ? screen.tap.time : null
  const ack = click !== null && screen.status?.text === (journey === 'accept' ? 'Allowed' : 'Declined') &&
    screen.status.time > click
    ? screen.status.time : null
  const starts: Start[] = screen.resources.map(({ route, start, finish }) => {
    if (route !== '/ping' && route !== '/count') throw Error('Review unmapped resource')
    return { signal: route === '/ping' ? 'health' : 'metrics', at: start, end: finish }
  })
  const samples = screen.reads.map(({ time, cookies, keys }) => ({
    at: time, until: time, cookie: cookies.includes('counter'), storage: keys.includes('counted')
  }))
  const idle = journey === 'idle'
  const trace = { journey, ready: screen.opened, click, ack, starts, samples, gap: !idle && ack === null }
  if (click === null && (screen.tap || screen.status)) {
    return interrupted(trace, Math.min(screen.tap?.time ?? Infinity, screen.status?.time ?? Infinity))
  }
  return trace
}

export function drawer(journey: Path, screen: Drawer): Trace {
  const click = screen.action?.[0] === drawerButtons[journey] ? screen.action[1] : null
  const ack = click !== null && screen.preference?.[0] === (journey === 'accept') &&
    screen.preference[1] > click ? screen.preference[1] : null
  const starts: Start[] = screen.transfers.map(([at, end, name]) => {
    if (name !== 'boot' && name !== 'view') throw Error('Review unmapped transfer')
    return { signal: name === 'boot' ? 'health' : 'metrics', at, end }
  })
  const samples: Sample[] = screen.snapshots.map(([at, storage, cookie]) => ({ at, until: at, cookie, storage }))
  const idle = journey === 'idle'
  const trace = { journey, ready: screen.visible, click, ack, starts, samples, gap: !idle && ack === null }
  if (click === null && (screen.action || screen.preference)) {
    return interrupted(trace, Math.min(screen.action?.[1] ?? Infinity, screen.preference?.[1] ?? Infinity))
  }
  return trace
}

export function collect(layout: 'panel' | 'drawer', sendOnDecline: boolean): ConsentInput {
  const traces = (['idle', 'accept', 'reject'] as const).map(journey => {
    const idle = journey === 'idle'
    const enabled = journey === 'accept'
    const send = enabled || (!idle && sendOnDecline)
    const times = idle ? [0, 1000, 6000, 7000] : [0, 1000, 1100, 1250, 1350, 1390, 2250]
    if (layout === 'panel') {
      return panel(journey, {
        opened: 90, tap: idle ? null : { button: enabled ? 'Allow' : 'Decline', time: 1100 },
        status: idle ? null : { text: enabled ? 'Allowed' : 'Declined', time: 1250 },
        resources: [{ route: '/ping', start: 20, finish: 40 },
          ...(send ? [{ route: '/count', start: 1370, finish: 1410 }] : [])],
        reads: times.map(time => ({
          time, cookies: enabled && time >= 1390 ? ['counter'] : [], keys: enabled && time >= 1390 ? ['counted'] : []
        }))
      })
    }
    const transfers: Drawer['transfers'] = [[22, 46, 'boot']]
    if (send) transfers.push([1380, 1500, 'view'])
    return drawer(journey, {
      visible: 110, action: idle ? null : [enabled ? 'Enable' : 'Disable', 1110],
      preference: idle ? null : [enabled, 1260], transfers,
      snapshots: (idle ? times : [0, 1000, 1110, 1260, 1360, 1400, 2260]).map(at =>
        [at, enabled && at >= 1400, enabled && at >= 1400])
    })
  })
  return { version: 1, support: 'top', traces }
}
