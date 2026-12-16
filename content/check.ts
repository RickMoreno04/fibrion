import { Day, type DayT } from './schema'
import { normalize } from '../lib/normalize'
import { addDays } from '../lib/day'

export type CheckOptions = {
  /** "Future" means dates after this one (UTC). */
  today: string
  minFutureDays?: number
  /** Official names the bank may use. */
  knownNames?: Set<string>
  /** Fail when two prompts share the same text. */
  uniqueText?: boolean
}

/** Section 7.3, plus a few guards that keep the bank honest. Returns one line per problem. */
export function checkDays(entries: { file: string; data: unknown }[], opts: CheckOptions): string[] {
  const errors: string[] = []
  const days: DayT[] = []

  for (const { file, data } of entries) {
    const parsed = Day.safeParse(data)
    if (!parsed.success) {
      const date = (data as { date?: string })?.date ?? file
      const issues = parsed.error.issues
        .map((i) => {
          const [k, n, ...rest] = i.path.map(String)
          const where =
            k === 'prompts' && n !== undefined
              ? [`${date}-${Number(n) + 1}`, ...rest].join('.')
              : i.path.join('.')
          return `${where}: ${i.message}`
        })
        .join('; ')
      errors.push(`${file}: doesn't match the schema (${issues})`)
      continue
    }
    const day = parsed.data
    if (file.replace(/^.*\//, '') !== `${day.date}.json`)
      errors.push(`${file}: file name doesn't match its date ${day.date}`)
    days.push(day)

    const categories = new Set<string>()
    day.prompts.forEach((p, i) => {
      if (p.id !== `${day.date}-${i + 1}`)
        errors.push(`${file}: prompt ${i + 1} has id ${p.id}, expected ${day.date}-${i + 1}`)
      if (categories.has(p.category))
        errors.push(`${file}: category "${p.category}" is used twice in one day`)
      categories.add(p.category)
      const seen = new Map<string, string>()
      for (const a of p.answers) {
        if (opts.knownNames && !opts.knownNames.has(a.name))
          errors.push(`${p.id}: "${a.name}" is not in the service catalog`)
        for (const alias of a.aliases) {
          if (normalize(alias) !== alias) errors.push(`${p.id}: alias "${alias}" is not normalized`)
          const prev = seen.get(alias)
          if (prev) errors.push(`alias "${alias}" appears twice in ${p.id} (${prev} and ${a.name})`)
          seen.set(alias, a.name)
        }
      }
    })
  }

  const dates = days.map((d) => d.date).sort()
  const counts = new Map<string, number>()
  for (const d of dates) counts.set(d, (counts.get(d) ?? 0) + 1)
  for (const [d, n] of counts) if (n > 1) errors.push(`${d}: duplicate date (${n} files)`)

  const unique = [...counts.keys()].sort()
  for (let i = 1; i < unique.length; i++) {
    for (let d = addDays(unique[i - 1], 1); d < unique[i]; d = addDays(d, 1))
      errors.push(`gap: no day file for ${d}`)
  }

  const future = unique.filter((d) => d > opts.today).length
  if (future < (opts.minFutureDays ?? 30))
    errors.push(`only ${future} future days after ${opts.today}; need ${opts.minFutureDays ?? 30}`)

  if (opts.uniqueText) {
    const texts = new Map<string, string>()
    for (const d of days)
      for (const p of d.prompts) {
        const key = p.text.toLowerCase()
        const prev = texts.get(key)
        if (prev) errors.push(`${p.id}: text repeats ${prev}`)
        else texts.set(key, p.id)
      }
  }
  return errors
}
