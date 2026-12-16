import 'server-only'
import { createHmac, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { promisify } from 'node:util'
import { z } from 'zod'
import { managed, transaction, type Query } from './database'
export class Problem extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message)
  }
}
const dev = globalThis as typeof globalThis & { planetSecret?: string }
function secret() {
  const s = process.env.PTP_SECRET
  if (s && s.length >= 32) return s
  if (managed || process.env.AWS_EXECUTION_ENV)
    throw Error('Set a unique PTP_SECRET of at least 32 characters')
  if (dev.planetSecret) return dev.planetSecret
  if (process.env.PTP_DATA_DIR === 'memory://') return (dev.planetSecret = randomBytes(32).toString('hex'))
  mkdirSync('.local', { recursive: true })
  const file = '.local/game-secret'
  try {
    writeFileSync(file, randomBytes(32).toString('hex'), { flag: 'wx', mode: 0o600 })
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
  }
  return (dev.planetSecret = readFileSync(file, 'utf8').trim())
}
export const digest = (value: string) => createHmac('sha256', secret()).update(value).digest('base64url')
const Token = z.strictObject({
  day: z.iso.date(),
  id: z.string(),
  player: z.string(),
  start: z.number().int(),
  clock: z.string(),
})
export function issue(fields: z.infer<typeof Token>) {
  const data = Buffer.from(JSON.stringify(fields)).toString('base64url')
  return data + '.' + digest('prompt:' + data)
}
export function verify(token: string, player: string, day: string) {
  const [data, tag, ...other] = token.split('.')
  const expected = Buffer.from(digest('prompt:' + data))
  if (
    other.length ||
    !tag ||
    Buffer.byteLength(tag) !== expected.length ||
    !timingSafeEqual(expected, Buffer.from(tag))
  )
    throw new Problem('Invalid prompt token.', 403)
  const parsed = Token.parse(JSON.parse(Buffer.from(data, 'base64url').toString()))
  if (parsed.day !== day || player !== parsed.player) throw new Problem('That session has ended.', 403)
  return parsed
}
export async function limit(buckets: string[], now: number, maximum = 10) {
  await transaction(async (q) => {
    for (const key of buckets.sort()) {
      const bucket = digest(key)
      await q('insert into planet.limiter values ($1,$2,$3) on conflict do nothing', [
        bucket,
        '[]',
        now + 60000,
      ])
      const [entry] = await q<{ hits: number[] }>(
        'select hits from planet.limiter where bucket=$1 for update',
        [bucket],
      )
      const hits = entry.hits.filter((t) => t > now - 60000)
      if (hits.length >= maximum) throw new Problem('Too many attempts. Try again in a minute.', 429)
      await q('update planet.limiter set hits=$2,expires=$3 where bucket=$1', [
        bucket,
        JSON.stringify([...hits, now]),
        now + 60000,
      ])
    }
    if (randomBytes(1)[0] < 4) {
      await q('delete from planet.clock where started<$1', [now - 86400000])
      await q('delete from planet.limiter where expires<$1', [now])
      await q('delete from planet.sessions where expires<$1', [now])
    }
  })
}
export const guestKey = (id: string) => 'g:' + digest('guest:' + id)
export async function identity(q: Query, session: string | undefined, anon: string) {
  if (!session) return guestKey(anon)
  const [account] = await q<{ player: string }>(
    'select player from planet.sessions where digest=$1 and expires>$2',
    [digest(session), Date.now()],
  )
  return account?.player ?? guestKey(anon)
}
export async function login(email: string, password: string, register: boolean) {
  const invalid = new Problem('Check your email and password, or create an account.', 401)
  if (managed) {
    const { createClientFromEnv } = await import('@aws-amplifygen3/backend-client-js')
    // One in-memory auth client per request. Only the hashed game session persists.
    const { auth } = createClientFromEnv({
      auth: { authMode: 'token', sessionStore: 'memory', crossTabSync: false },
    })
    if (register) {
      const { error } = await auth.signUp.email({
        name: 'Player',
        email,
        password,
        ...(process.env.PTP_ORIGIN
          ? { callbackURL: new URL('/?verified=1', process.env.PTP_ORIGIN).href }
          : {}),
      })
      if (error) throw new Problem('Unable to register. Check the address and password.')
    } else {
      const { error } = await auth.signIn.email({ email, password })
      if (error?.code === 'EMAIL_NOT_VERIFIED')
        throw new Problem('Check your email for a verification link, then sign in.', 403)
      if (error) throw invalid
    }
    const { data } = await auth.getSession()
    if (!data.session || !data.session.user.emailVerified)
      throw new Problem('Check your inbox to verify your email, then sign in.', 403)
    const player = 'u:' + data.session.user.id
    await auth.signOut()
    return player
  }
  // Development-only account store for testing the sign-up flow offline.
  const hash = promisify(scrypt)
  const [existing] = await transaction((q) =>
    q<{ player: string; hash: string }>('select player,hash from planet.local_auth where email=$1', [
      email,
    ]),
  )
  const player = existing?.player ?? 'u:' + randomUUID()
  const key = (await hash(password, player, 64)) as Buffer
  if (register) {
    const inserted = await transaction((q) =>
      q('insert into planet.local_auth values($1,$2,$3) on conflict do nothing returning player', [
        email,
        player,
        key.toString('hex'),
      ]),
    )
    if (!inserted.length) throw new Problem('Account already exists. Sign in instead.')
  } else if (!existing || !timingSafeEqual(Buffer.from(existing.hash, 'hex'), key)) throw invalid
  return player
}

// The browser holds the scorecard. The server authenticates every field before
// allowing a continuation or adding a completed game to an account.
export function seal(value: object) {
  const payload = Buffer.from(JSON.stringify(value)).toString('base64url')
  return payload + '.' + digest('run:' + payload)
}
export function unseal(value: string): unknown {
  const [payload, tag, ...rest] = value.split('.')
  const mac = Buffer.from(digest('run:' + payload))
  if (
    !tag ||
    rest.length ||
    Buffer.byteLength(tag) !== mac.length ||
    !timingSafeEqual(mac, Buffer.from(tag))
  )
    throw new Problem('Invalid saved run.', 403)
  return JSON.parse(Buffer.from(payload, 'base64url').toString())
}
