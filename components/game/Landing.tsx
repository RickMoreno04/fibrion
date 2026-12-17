import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { TITLE, dayTag } from '@/lib/config'
import { leaderboard, type Leader } from '@/lib/api'

type Props = {
  reduced: boolean
  start: () => void
  enabled: boolean
  resume: boolean
  complete: boolean
  number: number
  day?: string
  streak: number
  signedIn: boolean
  playerName: string | null
  openAccount: () => void
  openLeaderboard: () => void
  help: () => void
  testPing: () => void
}

export default function Landing({
  start,
  testPing,
  enabled,
  resume,
  complete,
  reduced,
  number,
  day,
  streak,
  signedIn,
  playerName,
  openAccount,
  openLeaderboard,
  help,
}: Props) {
  const [leaders, setLeaders] = useState<Leader[] | null>(null)
  useEffect(() => {
    if (!day) return
    let active = true
    leaderboard(day)
      .then((rows) => {
        if (active) setLeaders(rows.slice(0, 3))
      })
      .catch(() => {
        if (active) setLeaders([])
      })
    return () => {
      active = false
    }
  }, [day])

  return (
    <motion.section className="landing" exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.38 } }}>
      <div className="mast">
        <h1 aria-label={TITLE} data-title={TITLE}>
          <span>Fibr</span>
          <em>ion</em>
        </h1>
        <p className="lede">Rare AWS answers go farther.</p>
      </div>

      <div className="launch">
        {/* Keep Test ping before Start run in DOM so keyboard Tab 3 -> Tab 4 matches accessibility spec */}
        <div className="actions">
          <button className="test-ping" disabled={!enabled} onClick={testPing}>
            <svg viewBox="0 0 20 16" fill="currentColor" aria-hidden>
              <path d="M1 1h3v2h2v2h8V3h2V1h3v13h-3v2H4v-2H1Z" />
              <path fill="#101010" d="M5 7h2v4H5zM13 7h2v4h-2zM9 11h2v2H9z" />
            </svg>
            Test ping
          </button>
          <button disabled={!enabled} className="primary" onClick={start}>
            {complete ? 'Play again' : resume ? 'Resume run' : 'Start run'}
            <svg
              viewBox="0 0 20 20"
              width="18"
              height="18"
              aria-hidden
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="M2 10h15m-7-7 7 7-7 7" />
            </svg>
          </button>
          <button
            type="button"
            className="lobby-btn"
            disabled={!enabled || !day}
            onClick={openLeaderboard}
          >
            <svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor" aria-hidden>
              <path d="M5 2h10v3h3v3c0 2.2-1.5 4-3.7 4.4-.7 1.3-1.9 2.2-3.3 2.5V17h3v2H6v-2h3v-2.1c-1.4-.3-2.6-1.2-3.3-2.5C3.5 12 2 10.2 2 8V5h3V2Zm-1 5v1c0 1.2.7 2.2 1.8 2.6V7H4Zm12 0h-1.8v3.6c1.1-.4 1.8-1.4 1.8-2.6V7Z" />
            </svg>
            Leaderboard
          </button>
          <button type="button" className="lobby-btn" disabled={!enabled} onClick={openAccount}>
            <svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor" aria-hidden>
              <path d="M10 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm-7 15c0-3.2 3.1-5 7-5s7 1.8 7 5v1H3v-1Z" />
            </svg>
            {signedIn ? playerName || 'Account' : 'Sign in / Sign up'}
          </button>
        </div>

        <p className="guest-note">
          {signedIn ? (
            <>
              Ranked mode active · <b>{playerName || 'Signed in'}</b>
            </>
          ) : (
            <>
              Playing as <b>Guest</b> ·{' '}
              <button type="button" className="inline-auth" disabled={!enabled} onClick={openAccount}>
                Sign in or create account
              </button>{' '}
              to rank
            </>
          )}
        </p>

        <div className="meta">
          <button className="guide-link" onClick={help}>
            How to play
          </button>
          <span className="dot" aria-hidden>
            ·
          </span>
          <span>Game {dayTag(number)}</span>
          <span className="dot" aria-hidden>
            ·
          </span>
          <span className="streak">
            <svg aria-hidden width="13" height="15" viewBox="0 0 10 12" fill="#ff8068">
              <path d="M4 0h2v2h2v3h1V4h1v6H8v2H2v-2H0V5h1V3h1v3h1V4h1Z" />
              <path fill="#ffe496" d="M4 6h2v2h1v3H3V9h1Z" />
            </svg>
            {streak} day streak
          </span>
        </div>
      </div>

      {day && (
        <aside className="landing-leaders" aria-label="Daily leaderboard">
          <div className="ll-head">
            <span>Daily Top Pings</span>
            <button type="button" disabled={!enabled} onClick={openLeaderboard}>
              View all →
            </button>
          </div>
          {leaders && leaders.length > 0 ? (
            <ol>
              {leaders.map((row) => (
                <li key={row.rank + row.name} aria-current={row.name === playerName ? 'true' : undefined}>
                  <span className="ll-rank">#{row.rank}</span>
                  <span className="ll-name">{row.name}</span>
                  <b>{row.total} pts</b>
                </li>
              ))}
            </ol>
          ) : (
            <p className="ll-empty">
              {leaders === null ? 'Loading top runs…' : 'No ranked runs yet today — be #1!'}
            </p>
          )}
        </aside>
      )}
    </motion.section>
  )
}
