import { readdirSync, readFileSync } from 'node:fs'
import { checkDays } from '../content/check'
import { CATALOG } from '../content/catalog'
import { utcDay } from '../lib/config'
const files = readdirSync('content/days')
  .filter((f) => f.endsWith('.json'))
  .sort()
const entries = files.map((file) => ({
  file,
  data: JSON.parse(readFileSync('content/days/' + file, 'utf8')),
}))
const issues = checkDays(entries, {
  today: utcDay(),
  knownNames: new Set(Object.values(CATALOG).map((s) => s.name)),
  uniqueText: true,
})
if (!files.includes(utcDay() + '.json')) issues.push('Today is missing.')
if (issues.length) throw Error(issues.join('\n'))
console.log(files.length + ' days, ' + files.length * 5 + ' prompts through ' + files.at(-1))
