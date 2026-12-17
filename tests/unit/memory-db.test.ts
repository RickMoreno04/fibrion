import { describe, expect, it, vi } from 'vitest'
import { createMemoryQuery } from '@/lib/server/memoryDb'
import { daily, start, submit, claim, leaders, recent, profile } from '@/lib/server/game'
import { guestKey, limit } from '@/lib/server/security'

describe('sub-ms in-memory server store (AWS Amplify Free Tier)', () => {
  it('runs a full 5-prompt guest game, blocks double-submit, claims account, and serves leaderboard', async () => {
    vi.stubEnv('PTP_SECRET', 'a'.repeat(64))
    const q = createMemoryQuery()
    const day = '2026-12-17'
    const set = await daily(day, 0)
    const guest = guestKey('00000000-0000-4000-8000-000000000001')
    const runId = '00000000-0000-4000-8000-000000000002'
    const now = Date.parse('2026-12-17T10:00:00Z')
    let receipt: string | undefined

    for (let i = 0; i < 5; i++) {
      await limit(['start:1.2.3.4'], now + i * 1000, 240)
      const prompt = set.prompts[i]
      const started = await start(q, guest, set, prompt.id, now + i * 1000, {
        id: runId,
        round: 0,
        receipt,
      })
      expect(started.token).toBeTruthy()
      const res = await submit(
        q,
        guest,
        set,
        {
          id: runId,
          round: 0,
          receipt,
          token: started.token,
          answer: prompt.answers[prompt.answers.length - 1].aliases[0],
        },
        now + i * 1000 + 500,
      )
      expect(res.points).toBe(80)
      receipt = res.receipt

      // Double submit on same container must be rejected
      await expect(
        submit(
          q,
          guest,
          set,
          {
            id: runId,
            round: 0,
            receipt: i === 0 ? undefined : receipt,
            token: started.token,
            answer: prompt.answers[0].aliases[0],
          },
          now + i * 1000 + 600,
        ),
      ).rejects.toThrow()
    }

    // Cross-container serverless handoff: start on container A, submit on fresh container B
    const qB = createMemoryQuery()
    const runB = '00000000-0000-4000-8000-000000000003'
    const startedA = await start(q, guest, set, set.prompts[0].id, now + 9000, { id: runB, round: 0 })
    const resB = await submit(
      qB,
      guest,
      set,
      {
        id: runB,
        round: 0,
        token: startedA.token,
        answer: set.prompts[0].answers[0].aliases[0],
      },
      now + 9500,
    )
    expect(resB.tier).toBeGreaterThan(0)

    // Claim guest run onto signed-in account & verify leaderboard + profile + recent
    const user = 'u:00000000-0000-4000-8000-000000000099'
    const prof = await claim(q, user, guest, day, receipt, 1)
    expect(prof.best).toBe(400)
    expect(prof.rank).toBe(1)
    expect(prof.streak).toBe(1)

    const prof2 = await profile(q, user, day)
    expect(prof2.best).toBe(400)

    const board = await leaders(q, day)
    expect(board).toHaveLength(1)
    expect(board[0].total).toBe(400)

    const feed = await recent(q, day)
    expect(feed.count).toBe(0)
    vi.unstubAllEnvs()
  })
})
