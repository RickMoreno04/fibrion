export const TITLE = 'Ping the planet'
export const LAUNCH_DAY = '2026-12-17'
export const SECONDS = 15
export const GRACE = 3
export const SIZE = 5
export const utcDay = (now: number | Date = Date.now()) => new Date(now).toISOString().slice(0, 10)
export const dayNumber = (day: string) => 1 + (Date.parse(day) - Date.parse(LAUNCH_DAY)) / 86_400_000
export const dayTag = (n: number) => '#' + String(Math.max(0, n)).padStart(3, '0')
export const format = (n: number) => Math.round(n).toLocaleString('en-US')
