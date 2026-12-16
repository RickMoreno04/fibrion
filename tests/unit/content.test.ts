import { describe, expect, it } from 'vitest'
import { checkDays } from '@/content/check'

const names = Array.from({ length: 10 }, (_, i) => `Amazon Service${i}`)
const known = new Set(names)

function prompt(date: string, n: number, category: string, answerCount = 8) {
  return {
    id: `${date}-${n}`,
    text: `Name an AWS service number ${n}.`,
    category,
    answers: names
      .slice(0, answerCount)
      .map((name, i) => ({ name, aliases: [`service${i}`], seedTier: (i % 6) + 1 })),
  }
}
function day(date: string) {
  return {
    date,
    prompts: ['compute', 'storage', 'databases', 'analytics', 'security'].map((c, i) =>
      prompt(date, i + 1, c),
    ),
  }
}
const entries = (dates: string[]) => dates.map((d) => ({ file: `${d}.json`, data: day(d) }))
const opts = { today: '2026-12-16', minFutureDays: 0, knownNames: known }

describe('checkDays', () => {
  it('passes clean content', () =>
    expect(checkDays(entries(['2026-12-17', '2026-12-18']), opts)).toEqual([]))

  it('flags a schema mismatch', () => {
    const e = entries(['2026-12-17'])
    ;(e[0].data as { prompts: unknown[] }).prompts.pop()
    expect(checkDays(e, opts).join('\n')).toMatch(/2026-12-17\.json.*schema/i)
  })

  it("flags a file whose name doesn't match its date", () => {
    const e = entries(['2026-12-17'])
    e[0].file = '2026-12-18.json'
    expect(checkDays(e, opts).join('\n')).toMatch(/file name/i)
  })

  it('flags duplicated dates', () => {
    const e = [...entries(['2026-12-17']), { file: 'copy.json', data: day('2026-12-17') }]
    expect(checkDays(e, opts).join('\n')).toMatch(/duplicate/i)
  })

  it('flags a gap in the dates', () =>
    expect(checkDays(entries(['2026-12-17', '2026-12-19']), opts).join('\n')).toMatch(/gap.*2026-12-18/i))

  it('flags a prompt with fewer than 8 answers', () => {
    const e = entries(['2026-12-17'])
    ;(e[0].data as ReturnType<typeof day>).prompts[0] = prompt('2026-12-17', 1, 'compute', 7)
    expect(checkDays(e, opts).join('\n')).toMatch(/2026-12-17-1/)
  })

  it('flags an alias repeated within one prompt', () => {
    const e = entries(['2026-12-17'])
    ;(e[0].data as ReturnType<typeof day>).prompts[2].answers[1].aliases.push('service0')
    expect(checkDays(e, opts).join('\n')).toMatch(/alias "service0".*2026-12-17-3/i)
  })

  it("flags an alias that isn't normalized", () => {
    const e = entries(['2026-12-17'])
    ;(e[0].data as ReturnType<typeof day>).prompts[0].answers[0].aliases = ['Amazon S3']
    expect(checkDays(e, opts).join('\n')).toMatch(/not normalized/i)
  })

  it('flags fewer than 30 future days', () => {
    const dates = Array.from({ length: 29 }, (_, i) => `2026-12-${String(17 + i).padStart(2, '0')}`).filter(
      (d) => d <= '2026-12-31',
    )
    expect(checkDays(entries(dates), { ...opts, minFutureDays: 30 }).join('\n')).toMatch(/future days/i)
  })

  it('flags a service name missing from the catalog', () => {
    const e = entries(['2026-12-17'])
    ;(e[0].data as ReturnType<typeof day>).prompts[0].answers[0].name = 'AWS Honeycode'
    expect(checkDays(e, opts).join('\n')).toMatch(/AWS Honeycode.*catalog/i)
  })

  it('flags a category repeated within a day', () => {
    const e = entries(['2026-12-17'])
    ;(e[0].data as ReturnType<typeof day>).prompts[1].category = 'compute'
    expect(checkDays(e, opts).join('\n')).toMatch(/category "compute"/i)
  })

  it('flags the same prompt text on two days', () => {
    const e = entries(['2026-12-17', '2026-12-18'])
    expect(checkDays(e, { ...opts, uniqueText: true }).join('\n')).toMatch(/repeats/i)
  })
})
