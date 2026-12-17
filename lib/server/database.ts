import 'server-only'
import { readFile, mkdir, readdir } from 'node:fs/promises'
import type { PGlite } from '@electric-sql/pglite'
import type { Pool } from 'pg'
import { createMemoryQuery } from './memoryDb'
export type Query = <T extends object = Record<string, unknown>>(
  sql: string,
  args?: unknown[],
) => Promise<T[]>
type Db = { local: PGlite } | { pool: Pool } | { memory: Query }
const shared = globalThis as typeof globalThis & { planetDb?: Promise<Db> }
export const managed = Boolean(process.env.AMPLIFY_BACKEND_URL)
async function init(): Promise<Db> {
  if (managed) {
    const { createDatabaseConnector } = await import('@aws-amplifygen3/db-js')
    const { Pool } = await import('pg')
    return { pool: new Pool({ ...(await createDatabaseConnector().pgConfig()), max: 3 }) }
  }
  if (process.env.PTP_REQUIRE_AMPLIFY === '1')
    throw Error('Missing Amplify backend configuration')
  const dir = process.env.PTP_DATA_DIR || '.local/game'
  // On AWS Amplify Hosting Free Tier (no external Postgres), use the instant
  // sub-millisecond pure-JS memory store instead of booting 16 MB PGlite WASM!
  if (process.env.AWS_EXECUTION_ENV || dir === 'memory-fast://') {
    if (process.env.AWS_EXECUTION_ENV && !process.env.PTP_DATA_DIR)
      throw Error('Missing Amplify backend configuration')
    return { memory: createMemoryQuery() }
  }
  const { PGlite } = await import('@electric-sql/pglite')
  if (dir !== 'memory://') await mkdir(dir, { recursive: true })
  return { local: new PGlite(dir) }
}
// Dev hot reloads retain the local connection. Check the schema once per module load.
let ready: Promise<void> | undefined
async function migrate(local: PGlite) {
  const folder = process.cwd() + '/migrations/'
  for (const file of (await readdir(folder)).filter((name) => name.endsWith('.sql')).sort())
    await local.exec(await readFile(folder + file, 'utf8'))
  await local.exec(
    'create table if not exists planet.local_auth(email text primary key, player text not null, hash text not null)',
  )
}
export async function transaction<T>(fn: (q: Query) => Promise<T>): Promise<T> {
  const db = await (shared.planetDb ??= init())
  if ('memory' in db) return fn(db.memory)
  if ('local' in db) {
    await (ready ??= migrate(db.local))
    return db.local.transaction(async (tx) =>
      fn(async <R extends object>(sql: string, args?: unknown[]) => (await tx.query<R>(sql, args)).rows),
    )
  }
  const client = await db.pool.connect()
  try {
    await client.query('begin')
    const data = await fn(
      async <R extends object>(sql: string, args?: unknown[]) => (await client.query<R>(sql, args)).rows,
    )
    await client.query('commit')
    return data
  } catch (e) {
    await client.query('rollback')
    throw e
  } finally {
    client.release()
  }
}
