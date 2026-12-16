import { describe, expect, it } from 'vitest'
import {
  utcDay,
  dayNumber,
  formatDayNumber,
  msToNextUtcMidnight,
  formatCountdown,
  addDays,
} from '@/lib/day'

describe('days', () => {
  it('utcDay uses UTC, not local time', () =>
    expect(utcDay(new Date(Date.UTC(2026, 11, 16, 23, 59, 59)))).toBe('2026-12-16'))
  it('launch day is #001', () => expect(dayNumber('2026-12-17')).toBe(1))
  it('counts across a month and year boundary', () => expect(dayNumber('2027-01-01')).toBe(16))
  it('formats with three digits', () => expect(formatDayNumber(14)).toBe('#014'))
  it('addDays crosses months', () => expect(addDays('2026-12-31', 1)).toBe('2027-01-01'))
  it('ms to next UTC midnight', () =>
    expect(msToNextUtcMidnight(new Date(Date.UTC(2026, 11, 16, 23, 0, 0)))).toBe(3_600_000))
  it('formats the countdown as hh:mm:ss', () => expect(formatCountdown(3_723_000)).toBe('01:02:03'))
  it('floors partial seconds', () => expect(formatCountdown(59_999)).toBe('00:00:59'))
})
