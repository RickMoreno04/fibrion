import 'server-only'
import type { Query } from './database'

type PlayerRow = { key: string; city: string; streak: number; best: number; last_day: string }
type RunRow = {
  id: string
  player: string
  day: string
  round_number: number
  results: unknown[]
  total: number
  finished_at: number
}
type PlayerDayRow = {
  player: string
  day: string
  signed: boolean
  results: unknown[]
  total: number
  completed: boolean
}
type RecentPingRow = {
  slot: number
  day: string
  n: number
  cityName: string
  regionCode: string
  ms: number
  tier: number
}

/**
 * Zero-dependency, sub-millisecond in-memory PostgreSQL adapter for Free Tier
 * serverless runtimes (e.g. AWS Amplify Hosting with PTP_DATA_DIR=memory://).
 * Eliminates the 16 MB PGlite WASM cold-start penalty (~10s -> <1ms).
 */
export function createMemoryQuery(): Query {
  const players = new Map<string, PlayerRow>()
  const runs = new Map<string, RunRow>()
  const playerDays = new Map<string, PlayerDayRow>()
  const clocks = new Map<string, { started: number; used: boolean }>()
  const promptTotals = new Map<string, number>()
  const answerCounts = new Map<string, Map<string, number>>()
  const unmatched = new Map<string, number>()
  const dailyCounts = new Map<string, number>()
  const recentPings = new Map<number, RecentPingRow>()
  const limiters = new Map<string, { hits: number[]; expires: number }>()
  const sessions = new Map<string, { player: string; expires: number }>()
  const localAuth = new Map<string, { player: string; hash: string }>()

  const pdKey = (player: string, day: string) => `${player}\0${day}`

  return async function memoryQuery<T extends object = Record<string, unknown>>(
    rawSql: string,
    args: unknown[] = [],
  ): Promise<T[]> {
    const sql = rawSql.replace(/\s+/g, ' ').trim().toLowerCase()

    // --- planet.clock ---
    if (sql.startsWith('insert into planet.clock')) {
      const [digest, started] = args as [string, number]
      let row = clocks.get(digest)
      if (!row) {
        row = { started, used: false }
        clocks.set(digest, row)
      }
      return [{ started: String(row.started), used: row.used } as unknown as T]
    }
    if (sql.startsWith('update planet.clock set used=true')) {
      const [digest, started] = args as [string, number]
      const row = clocks.get(digest)
      if (row) {
        if (row.used || row.started !== started) return []
        row.used = true
        return [{ digest } as unknown as T]
      }
      // Cross-container serverless handoff: the HMAC token was already verified
      // with PTP_SECRET, so accept once and mark used to prevent replays.
      clocks.set(digest, { started, used: true })
      return [{ digest } as unknown as T]
    }
    if (sql.startsWith('delete from planet.clock')) {
      const [cutoff] = args as [number]
      for (const [k, v] of clocks) if (v.started < cutoff) clocks.delete(k)
      return []
    }

    // --- planet.limiter ---
    if (sql.startsWith('insert into planet.limiter')) {
      const [bucket, hitsJson, expires] = args as [string, string, number]
      if (!limiters.has(bucket)) {
        limiters.set(bucket, { hits: JSON.parse(hitsJson) as number[], expires })
      }
      return []
    }
    if (sql.startsWith('select hits from planet.limiter')) {
      const [bucket] = args as [string]
      const row = limiters.get(bucket)
      return row ? [{ hits: row.hits } as unknown as T] : [{ hits: [] } as unknown as T]
    }
    if (sql.startsWith('update planet.limiter')) {
      const [bucket, hitsJson, expires] = args as [string, string, number]
      limiters.set(bucket, { hits: JSON.parse(hitsJson) as number[], expires })
      return []
    }
    if (sql.startsWith('delete from planet.limiter')) {
      const [now] = args as [number]
      for (const [k, v] of limiters) if (v.expires < now) limiters.delete(k)
      return []
    }

    // --- planet.sessions ---
    if (sql.startsWith('insert into planet.sessions')) {
      const [digest, player, expires] = args as [string, string, number]
      sessions.set(digest, { player, expires })
      return []
    }
    if (sql.startsWith('select player from planet.sessions')) {
      const [digest, now] = args as [string, number]
      const row = sessions.get(digest)
      return row && row.expires > now ? [{ player: row.player } as unknown as T] : []
    }
    if (sql.startsWith('delete from planet.sessions where digest=')) {
      sessions.delete(args[0] as string)
      return []
    }
    if (sql.startsWith('delete from planet.sessions where expires<')) {
      const [now] = args as [number]
      for (const [k, v] of sessions) if (v.expires < now) sessions.delete(k)
      return []
    }

    // --- planet.local_auth ---
    if (sql.startsWith('select player,hash from planet.local_auth')) {
      const row = localAuth.get(args[0] as string)
      return row ? [{ player: row.player, hash: row.hash } as unknown as T] : []
    }
    if (sql.startsWith('insert into planet.local_auth')) {
      const [email, player, hash] = args as [string, string, string]
      if (localAuth.has(email)) return []
      localAuth.set(email, { player, hash })
      return [{ player } as unknown as T]
    }

    // --- planet.prompt_total & planet.answer_count & planet.unmatched ---
    if (sql.startsWith('insert into planet.unmatched')) {
      const [prompt, norm] = args as [string, string]
      const k = `${prompt}\0${norm}`
      unmatched.set(k, (unmatched.get(k) ?? 0) + 1)
      return []
    }
    if (sql.startsWith('insert into planet.prompt_total')) {
      const [prompt] = args as [string]
      const n = (promptTotals.get(prompt) ?? 0) + 1
      promptTotals.set(prompt, n)
      return [{ n } as unknown as T]
    }
    if (sql.includes('from planet.prompt_total where prompt=')) {
      const [prompt] = args as [string]
      return [{ n: promptTotals.get(prompt) ?? 0 } as unknown as T]
    }
    if (sql.startsWith('insert into planet.answer_count')) {
      const [prompt, answer] = args as [string, string]
      let map = answerCounts.get(prompt)
      if (!map) {
        map = new Map()
        answerCounts.set(prompt, map)
      }
      const n = (map.get(answer) ?? 0) + 1
      map.set(answer, n)
      return [{ n } as unknown as T]
    }
    if (sql.includes('from planet.answer_count where prompt=$1 and answer=$2')) {
      const [prompt, answer] = args as [string, string]
      return [{ n: answerCounts.get(prompt)?.get(answer) ?? 0 } as unknown as T]
    }
    if (sql.startsWith('select answer,n from planet.answer_count')) {
      const [prompt] = args as [string]
      const map = answerCounts.get(prompt)
      if (!map) return []
      return [...map.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([answer, n]) => ({ answer, n }) as unknown as T)
    }

    // --- planet.player ---
    if (sql.startsWith('select streak,last_day from planet.player')) {
      const row = players.get(args[0] as string)
      return row ? [{ streak: row.streak, last_day: row.last_day } as unknown as T] : []
    }
    if (sql.startsWith('insert into planet.player(key,city)')) {
      const [key, city] = args as [string, string]
      const existing = players.get(key)
      if (existing) existing.city = city
      else players.set(key, { key, city, streak: 0, best: 0, last_day: '' })
      return []
    }
    if (sql.startsWith('update planet.player set last_day=')) {
      const [key, day, yesterday] = args as [string, string, string]
      const row = players.get(key)
      if (row) {
        if (row.last_day === day) {
          // keep streak
        } else if (row.last_day === yesterday) {
          row.streak += 1
        } else {
          row.streak = 1
        }
        row.last_day = day
      }
      return []
    }
    if (sql.startsWith('update planet.player set streak=greatest')) {
      const [key, guestStreak] = args as [string, number]
      const row = players.get(key)
      if (row) {
        row.streak = Math.max(row.streak, guestStreak)
        row.best = Math.max(row.best, row.streak, guestStreak)
      }
      return []
    }

    // --- planet.run ---
    if (sql.startsWith('insert into planet.run')) {
      const [id, player, day, roundNumber, resultsJson, total] = args as [
        string,
        string,
        string,
        number,
        string,
        number,
      ]
      if (runs.has(id)) return []
      runs.set(id, {
        id,
        player,
        day,
        round_number: roundNumber,
        results: JSON.parse(resultsJson) as unknown[],
        total,
        finished_at: Date.now(),
      })
      return [{ id } as unknown as T]
    }
    if (sql.startsWith('select results,round_number from planet.run')) {
      const [player, day] = args as [string, string]
      const matching = [...runs.values()]
        .filter((r) => r.player === player && r.day === day)
        .sort((a, b) => b.finished_at - a.finished_at)
      return matching.length
        ? [{ results: matching[0].results, round_number: matching[0].round_number } as unknown as T]
        : []
    }

    // --- planet.player_day ---
    if (sql.startsWith('insert into planet.player_day')) {
      const [player, day, resultsJson, total] = args as [string, string, string, number]
      const k = pdKey(player, day)
      const existing = playerDays.get(k)
      const parsed = JSON.parse(resultsJson) as unknown[]
      if (!existing || !existing.completed || total > existing.total) {
        playerDays.set(k, { player, day, signed: true, results: parsed, total, completed: true })
      }
      return []
    }
    if (sql.startsWith('select results,total from planet.player_day')) {
      const [player, day] = args as [string, string]
      const row = playerDays.get(pdKey(player, day))
      return row && row.completed && row.signed
        ? [{ results: row.results, total: row.total } as unknown as T]
        : []
    }
    if (sql.startsWith('select day,total from planet.player_day')) {
      const [player] = args as [string]
      return [...playerDays.values()]
        .filter((r) => r.player === player && r.signed && r.completed)
        .sort((a, b) => b.day.localeCompare(a.day))
        .slice(0, 30)
        .map((r) => ({ day: r.day, total: r.total }) as unknown as T)
    }
    if (sql.startsWith('select (1+count(*))::int as rank from planet.player_day')) {
      const [day, total] = args as [string, number]
      let higher = 0
      for (const r of playerDays.values()) {
        if (r.signed && r.completed && r.day === day && r.total > total) higher++
      }
      return [{ rank: 1 + higher } as unknown as T]
    }
    if (sql.startsWith('select player,total,rank()')) {
      const [day] = args as [string]
      const list = [...playerDays.values()]
        .filter((r) => r.signed && r.completed && r.day === day)
        .sort((a, b) => b.total - a.total || a.player.localeCompare(b.player))
        .slice(0, 50)
      let prevTotal = Infinity
      let prevRank = 1
      return list.map((r, idx) => {
        const rank = r.total < prevTotal ? idx + 1 : prevRank
        prevTotal = r.total
        prevRank = rank
        return { player: r.player, total: r.total, rank } as unknown as T
      })
    }

    // --- planet.daily_count & planet.recent_ping ---
    if (sql.startsWith('insert into planet.daily_count')) {
      const [day] = args as [string]
      const n = (dailyCounts.get(day) ?? 0) + 1
      dailyCounts.set(day, n)
      return [{ n } as unknown as T]
    }
    if (sql.startsWith('select n from planet.daily_count')) {
      const n = dailyCounts.get(args[0] as string)
      return n !== undefined ? [{ n } as unknown as T] : []
    }
    if (sql.startsWith('insert into planet.recent_ping')) {
      const [slot, day, n, cityName, regionCode, ms, tier] = args as [
        number,
        string,
        number,
        string,
        string,
        number,
        number,
      ]
      recentPings.set(slot, { slot, day, n, cityName, regionCode, ms, tier })
      return []
    }
    if (sql.startsWith('select city as "cityname"')) {
      const [day] = args as [string]
      return [...recentPings.values()]
        .filter((p) => p.day === day)
        .sort((a, b) => b.n - a.n)
        .slice(0, 50)
        .map(({ cityName, regionCode, ms, tier }) => ({ cityName, regionCode, ms, tier }) as unknown as T)
    }

    throw new Error('Unhandled memory query: ' + sql.slice(0, 80))
  }
}
