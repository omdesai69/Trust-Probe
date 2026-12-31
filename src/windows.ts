export const journeys = Object.freeze(['idle', 'accept', 'reject'] as const)
export type Journey = typeof journeys[number]
export const windowsMs = Object.freeze({ before: 1000, ackLimit: 5000, after: 1000, stageLimit: 5000 } as const)
