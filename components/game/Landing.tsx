import { motion } from 'motion/react'
import { TITLE, dayTag } from '@/lib/config'

type Props = {
  reduced: boolean
  start: () => void
  enabled: boolean
  resume: boolean
  complete: boolean
  number: number
  streak: number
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
  streak,
  help,
}: Props) {
  return (
    <motion.section className="landing" exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.38 } }}>
      <div className="mast">
        <h1 aria-label={TITLE} data-title={TITLE}>
          <span>Fibr</span>
          <em>ion</em>
        </h1>
        <div className="sub">
          <i />
          AWS Challenge · Singapore
          <i />
        </div>
        <p className="lede">
          5 prompts <b>·</b> 15 seconds each <b>·</b> More meters, farther regions
        </p>
      </div>
      <div className="launch">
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
              width="19"
              height="19"
              aria-hidden
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M2 10h15m-7-7 7 7-7 7" />
            </svg>
          </button>
        </div>
        <div className="meta">
          <button className="guide-link" onClick={help}>
            How to play
          </button>
          <span>Game {dayTag(number)}</span>
          <span className="streak">
            <svg aria-hidden width="15" height="18" viewBox="0 0 10 12" fill="#ff8068">
              <path d="M4 0h2v2h2v3h1V4h1v6H8v2H2v-2H0V5h1V3h1v3h1V4h1Z" />
              <path fill="#ffe496" d="M4 6h2v2h1v3H3V9h1Z" />
            </svg>
            {streak} day streak
          </span>
        </div>
      </div>
    </motion.section>
  )
}
