import { NextRequest, NextResponse } from 'next/server'
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { utcDay } from '@/lib/config'
import { msToNextUtcMidnight } from '@/lib/day'
import { transaction, managed } from '@/lib/server/database'
import { daily, publicSet, profile, leaders, recent, claim, start, submit } from '@/lib/server/game'
import { identity, digest, guestKey, limit, login, Problem } from '@/lib/server/security'
export const runtime = 'nodejs'
const round = z.number().int().min(0).max(1000000)
const receipt = z.string().max(26000).optional()
const attempt = { id: z.uuid(), round, receipt }
const anonId = z.uuid()
const bodySchema = z.discriminatedUnion('op', [
  z.strictObject({ op: z.literal('profile'), anonId }),
  z.strictObject({ op: z.literal('logout'), anonId }),
  z.strictObject({ op: z.literal('start'), anonId, ...attempt, promptId: z.string().max(24) }),
  z.strictObject({
    op: z.literal('submit'),
    anonId,
    ...attempt,
    token: z.string().max(640),
    answer: z.string().max(105),
  }),
  z.strictObject({
    op: z.literal('auth'),
    anonId,
    receipt,
    streak: z.number().int().min(0).max(36500).optional(),
    email: z.email().max(254),
    password: z.string().min(8).max(128),
    register: z.boolean(),
  }),
])
function json(data: unknown, ttl = 0, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      'cache-control': ttl
        ? 'public, max-age=0, s-maxage=' + ttl + ', must-revalidate'
        : 'private, no-store',
    },
  })
}
function reject(error: unknown) {
  if (error instanceof Problem) return json({ error: error.message }, 0, error.status)
  if (error instanceof z.ZodError || error instanceof SyntaxError)
    return json({ error: 'Invalid request.' }, 0, 400)
  if (!managed && error instanceof Error) console.error(error.name, error.message.slice(0, 120))
  return json({ error: 'Game service unavailable. Try again shortly.' }, 0, 503)
}
export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams
    const day = utcDay(),
      ttl = Math.max(1, Math.floor(msToNextUtcMidnight(new Date()) / 1000))
    switch (params.get('op')) {
      case 'today':
        return json(publicSet(await daily(day, round.parse(Number(params.get('round') ?? 0)))), ttl)
      case 'recent':
        return json(await transaction((q) => recent(q, day)), Math.min(15, ttl))
      case 'leaderboard':
        return json(await transaction((q) => leaders(q, z.iso.date().parse(params.get('day')))), 0)
      default:
        throw new Problem('Unknown action.', 404)
    }
  } catch (e) {
    return reject(e)
  }
}
const cookie = 'ptp_session'
export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get('origin')
    if (origin) {
      const originHost = new URL(origin).host
      const allowedHosts = new Set(
        [
          request.headers.get('host'),
          request.headers.get('x-forwarded-host')?.split(',')[0]?.trim(),
          process.env.PTP_ORIGIN ? new URL(process.env.PTP_ORIGIN).host : null,
        ].filter(Boolean),
      )
      if (!allowedHosts.has(originHost)) throw new Problem('Invalid origin.', 403)
    }
    if (
      !request.headers.get('content-type')?.startsWith('application/json') ||
      Number(request.headers.get('content-length')) > 32000
    )
      throw new Problem('Expected JSON.', 400)
    const data = await request.json()
    const body = bodySchema.parse({ ...data, op: request.nextUrl.searchParams.get('op') })
    const now = Date.now(),
      day = utcDay(now)
    const token = request.cookies.get(cookie)?.value
    const ip =
      request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ||
      request.headers.get('x-real-ip') ||
      'local'
    const key = token ? await transaction((q) => identity(q, token, body.anonId)) : guestKey(body.anonId)
    switch (body.op) {
      case 'start': {
        await limit(['start:' + ip], now, 240)
        const set = await daily(day, body.round)
        return json(await transaction((q) => start(q, key, set, body.promptId, now, body)))
      }
      case 'submit': {
        await limit(['ip:' + ip, 'player:' + key], now, 120)
        const set = await daily(day, body.round)
        return json(await transaction((q) => submit(q, key, set, body, now)))
      }
      case 'profile':
        return json(await transaction((q) => profile(q, key, day)))
      case 'auth': {
        await limit(['auth:' + ip], now)
        const user = await login(body.email.toLowerCase(), body.password, body.register)
        const session = randomBytes(32).toString('base64url'),
          duration = 7 * 86400
        const p = await transaction(async (q) => {
          const result = await claim(q, user, guestKey(body.anonId), day, body.receipt, body.streak)
          await q('insert into planet.sessions values($1,$2,$3)', [
            digest(session),
            user,
            now + duration * 1000,
          ])
          return result
        })
        const res = json(p)
        res.cookies.set(cookie, session, {
          httpOnly: true,
          secure: managed || request.nextUrl.protocol === 'https:',
          path: '/',
          sameSite: 'lax',
          maxAge: duration,
        })
        return res
      }
      case 'logout': {
        if (token)
          await transaction((q) => q('delete from planet.sessions where digest=$1', [digest(token)]))
        const res = json({ ok: true })
        res.cookies.delete(cookie)
        return res
      }
    }
  } catch (e) {
    return reject(e)
  }
}
