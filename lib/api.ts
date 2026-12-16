import { z } from 'zod'
const outcome = z.literal([0, 1, 2, 3, 4, 5, 6])
const number = z.number().int().nonnegative()
const percent = z.number().min(0).max(100)
export const TodaySchema = z.strictObject({
  day: z.iso.date(),
  number,
  prompts: z.array(z.strictObject({ id: z.string(), text: z.string() })).length(5),
})
export const StartSchema = z.object({ token: z.string(), serverStart: number, now: number.optional() })
const destination = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('edge') }),
  z.strictObject({ kind: z.literal('orbit') }),
  z.strictObject({
    kind: z.literal('region'),
    code: z.string(),
    city: z.string(),
    lat: z.number(),
    lon: z.number(),
  }),
])
export const ResultSchema = z.strictObject({
  tier: outcome,
  rank: z.string(),
  points: number,
  destination,
  ms: number,
  km: number,
  hops: number,
  sharePct: percent,
  mostCommon: z.string(),
  rarerThanPct: percent,
  curve: z.array(percent).max(24),
})
export const SavedSchema = z.strictObject({ result: ResultSchema, cityId: z.string(), answer: z.string() })
export const RecentSchema = z.strictObject({
  cityName: z.string(),
  regionCode: z.string(),
  ms: number,
  tier: outcome,
})
const feed = z.object({ pings: z.array(RecentSchema).max(50), count: number })
const profile = z.object({
  round: number.default(0),
  best: number.default(0),
  playerName: z.string().nullable().default(null),
  results: z.array(SavedSchema).max(5),
  signedIn: z.boolean(),
  streak: number,
  cityId: z.string().nullable(),
  rank: number.nullable(),
  local: z.boolean(),
  history: z.array(z.object({ day: z.string(), total: number })),
})
const leaders = z.array(z.object({ name: z.string(), total: number, rank: number })).max(50)
export type Today = z.infer<typeof TodaySchema>
export type StartPromptRes = z.infer<typeof StartSchema>
export type Attempt = { id: string; round: number; receipt?: string }
export type SubmitReq = Attempt & { token: string; answer: string; anonId: string }
export type SubmitRes = z.infer<typeof ResultSchema>
export type RecentPing = z.infer<typeof RecentSchema>
export type Saved = z.infer<typeof SavedSchema>
export type Profile = z.infer<typeof profile>
export type Leader = z.infer<typeof leaders>[number]
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}
async function request<T>(op: string, schema: z.ZodType<T>, body?: object) {
  const res = await fetch(
    '/api/game?op=' + op,
    body
      ? {
          method: 'POST',
          body: JSON.stringify(body),
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
        }
      : {},
  )
  const data = await res.json()
  if (!res.ok) throw new ApiError(data.error ?? 'Please try again.', res.status)
  return schema.parse(data)
}
export const getToday = (round = 0) => request('today&round=' + round, TodaySchema)
export const startPrompt = (promptId: string, anonId: string, attempt: Attempt) =>
  request('start', StartSchema, { promptId, anonId, ...attempt })
export const submitAnswer = (req: SubmitReq) =>
  request('submit', ResultSchema.extend({ receipt: z.string(), accepted: z.string() }), req)
export const recentPings = () => request('recent', feed)
export const leaderboard = (day: string) => request('leaderboard&day=' + encodeURIComponent(day), leaders)
export const getProfile = (anonId: string) => request('profile', profile, { anonId })
export const signOut = (anonId: string) => request('logout', z.object({ ok: z.boolean() }), { anonId })
export const signIn = (
  anonId: string,
  email: string,
  password: string,
  register: boolean,
  receipt?: string,
  streak?: number,
) => request('auth', profile, { anonId, email, password, register, receipt, streak })
