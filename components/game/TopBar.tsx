import { motion } from 'motion/react'
import { runMeters } from '@/lib/timeline/run'
import { SIZE } from '@/lib/config'
import { tiers } from '@/lib/tiers'
import type { Home } from '@/lib/destinations'
import type { Flight } from '@/lib/timeline/stage'
import RollingNumber from './RollingNumber'

type Props = {
  home: Home
  count: number
  flights: Flight[]
  playing: boolean
  pinging: boolean
  enabled: boolean
  signedIn: boolean
  openAccount: () => void
  menu: () => void
  summary: boolean
  answering: boolean
}
export default function TopBar({
  home,
  count,
  flights,
  playing,
  pinging,
  enabled,
  signedIn,
  openAccount,
  menu,
  summary,
  answering,
}: Props) {
  // Reveal the new score and tier together at the end of the whole run.
  const completed = pinging ? flights.slice(0, -1) : flights
  const total = completed.reduce((sum, f) => sum + f.result.points, 0)
  const distance = runMeters(total)
  return (
    <header className="top">
      {(!playing || summary) && (
        <button
          className="menu-btn arcade-icon"
          aria-label={summary ? 'Title screen' : 'Menu'}
          title={summary ? 'Title screen' : 'Menu'}
          onClick={menu}
        >
          <svg width="22" height="22" viewBox="0 0 22 22" fill="currentColor" aria-hidden>
            <path
              d={
                summary
                  ? 'M1 10h3V7h3V4h3V1h2v3h3v3h3v3h3v3h-3v8h-5v-7H9v7H4v-8H1z'
                  : 'M1 3h20v3H1zM1 10h20v3H1zM1 17h20v3H1z'
              }
            />
          </svg>
        </button>
      )}
      {playing ? (
        <div className="game-hud">
          <div className="counter">
            <span>Total</span>
            <strong>
              <RollingNumber value={distance} /> <small>m</small>
            </strong>
          </div>
          <div className="rounds">
            <div className="progress" role="group" aria-label="Progress">
              {Array.from({ length: SIZE }, (_, i) => {
                const tier = completed[i]?.result.tier
                return (
                  <motion.i
                    key={i}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, scale: tier !== undefined ? [1, 1.16, 1] : 1 }}
                    role="img"
                    aria-label={`Prompt ${i + 1}${tier === undefined ? '' : ', ' + tiers[tier].rank}`}
                    style={{ background: tier !== undefined ? tiers[tier].color : undefined }}
                    className={i === completed.length && (answering || pinging) ? 'now' : ''}
                  />
                )
              })}
            </div>
            <span>
              {summary
                ? 'Complete'
                : 'Prompt ' + Math.min(flights.length + (answering ? 1 : 0), SIZE) + ' / ' + SIZE}
            </span>
          </div>
          <div className="counter points">
            <span>Score</span>
            <strong>
              <RollingNumber value={total} />
            </strong>
          </div>
        </div>
      ) : (
        <>
          <div className="live">
            <i className="pulse" />
            <RollingNumber value={count} /> pings today
          </div>
          <div className="loc">
            <button type="button" className="chip" disabled={!enabled} onClick={openAccount}>
              <b>{home.city}</b> <span>{signedIn ? 'Account' : 'Sign in / Sign up'}</span>
            </button>
          </div>
        </>
      )}
    </header>
  )
}
