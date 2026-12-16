import { utcDay } from './config'
export { utcDay, dayNumber, dayTag as formatDayNumber } from './config'
export const addDays = (day: string, n: number) => utcDay(Date.parse(day) + n * 86400000)

export function msToNextUtcMidnight(now: Date): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
  return next - now.getTime()
}

export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
    .map((x) => String(x).padStart(2, '0'))
    .join(':')
}
