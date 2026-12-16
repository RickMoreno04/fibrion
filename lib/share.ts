import { TITLE } from './config'
import { formatDayNumber } from './day'
import { TIERS, type Outcome } from './tiers'

export type ShareResult = { tier: Outcome; where: string; ms: number }

/** Section 15. Deliberately has no answer field to read from. */
export function buildShareText({
  number,
  homeCity,
  results,
}: {
  number: number
  homeCity: string
  results: ShareResult[]
}): string {
  const lines = results.map(({ tier, where, ms }, i) =>
    tier === 0 ? `${i + 1} ${TIERS[0].emoji} dropped` : `${i + 1} ${TIERS[tier].emoji} ${where} ${ms}ms`,
  )
  const total = results.reduce((s, r) => s + TIERS[r.tier].points, 0)
  return [`${TITLE} ${formatDayNumber(number)} from ${homeCity}`, ...lines, `${total} pts`].join('\n')
}
