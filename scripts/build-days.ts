/** Writes content/days/YYYY-MM-DD.json from content/source and the catalog. */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { CATALOG, type ServiceKey } from '../content/catalog'
import { schedule } from '../content/source/sets'
import { upcoming } from '../content/source/upcoming'
import { DAYS, PREVIEW } from '../content/source/days'
import { addDays } from '../lib/day'
import { LAUNCH_DAY } from '../lib/config'
import { normalize } from '../lib/normalize'
import type { DayT } from '../content/schema'

/** Each alias, plus a space- and hyphen-free variant so "Step Functions" and "StepFunctions" both match. */
export function expandAliases(aliases: string[]): string[] {
  const out = new Set<string>()
  for (const a of aliases) {
    const n = normalize(a)
    out.add(n)
    const compact = n.replace(/[\s-]+/g, '')
    if (compact && compact !== n) out.add(compact)
  }
  return [...out]
}

export function buildDays(): DayT[] {
  return [PREVIEW, ...DAYS, ...schedule, ...upcoming].map((prompts, i) => {
    const date = addDays(LAUNCH_DAY, i - 1)
    return {
      date,
      prompts: prompts.map((p, j) => ({
        id: `${date}-${j + 1}`,
        text: p.text,
        category: p.category,
        answers: (Object.entries(p.answers) as [ServiceKey, 1 | 2 | 3 | 4 | 5 | 6][])
          .map(([key, seedTier]) => {
            const s = CATALOG[key]
            if (!s) throw new Error(`${date}-${j + 1}: unknown service key "${key}"`)
            return { name: s.name, aliases: expandAliases([s.name, ...s.aliases]), seedTier }
          })
          .sort((a, b) => a.seedTier - b.seedTier || a.name.localeCompare(b.name)),
      })),
    }
  })
}

if (process.argv[1]?.endsWith('build-days.ts')) {
  const dir = path.join(process.cwd(), 'content/days')
  mkdirSync(dir, { recursive: true })
  const days = buildDays()
  for (const d of days) writeFileSync(path.join(dir, `${d.date}.json`), JSON.stringify(d, null, 2) + '\n')
  console.log(
    `wrote ${days.length} days (${days[0].date} … ${days.at(-1)!.date}), ${days.length * 5} prompts`,
  )
}
