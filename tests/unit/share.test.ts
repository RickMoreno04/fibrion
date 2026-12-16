import { describe, expect, it } from 'vitest'
import { buildShareText } from '@/lib/share'

describe('buildShareText', () => {
  const results = [
    { tier: 5 as const, where: 'São Paulo', ms: 197 },
    { tier: 6 as const, where: 'Orbit', ms: 540 },
    { tier: 1 as const, where: 'Edge cache', ms: 3 },
    { tier: 2 as const, where: 'Hong Kong', ms: 16 },
    { tier: 0 as const, where: 'Dropped', ms: 0 },
  ]
  it('matches the section 15 format', () => {
    expect(buildShareText({ number: 14, homeCity: 'Manila', results })).toBe(
      [
        'Ping the planet #014 from Manila',
        '1 🟪 São Paulo 197ms',
        '2 🛰️ Orbit 540ms',
        '3 🔹 Edge cache 3ms',
        '4 🟦 Hong Kong 16ms',
        '5 ❌ dropped',
        '150 pts',
      ].join('\n'),
    )
  })
  it('never includes answers, even if a result carries one', () => {
    const withAnswers = results.map((r, i) => ({
      ...r,
      answer: ['Snowcone', 'SimpleDB', 'SageMaker', 'Fargate', 'blah'][i],
    }))
    const text = buildShareText({ number: 14, homeCity: 'Manila', results: withAnswers })
    for (const a of ['Snowcone', 'SimpleDB', 'SageMaker', 'Fargate', 'blah']) expect(text).not.toContain(a)
  })
})
