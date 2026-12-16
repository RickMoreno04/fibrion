import { useEffect, useState, useRef } from 'react'
import { useGSAP } from '@gsap/react'
import type { Flight, Stage } from '@/lib/timeline/stage'
import { summary } from '@/lib/timeline/summary'
import { runMeters } from '@/lib/timeline/run'
import { dayTag } from '@/lib/config'
import { guestBest } from '@/lib/browserRun'
import { journey } from '@/lib/journey'
import { tiers } from '@/lib/tiers'
import { where } from '@/lib/destinations'
import { buildShareText } from '@/lib/share'
import * as api from '@/lib/api'
import Leaderboard from './Leaderboard'
import RollingNumber from './RollingNumber'

export type SummaryProps = {
  flights: Flight[]
  stage: Stage
  reduced: boolean
  today: api.Today
  profile: api.Profile
  highlight: (i: number) => void
  open: (i: number) => void
  replay: () => void
  onAuth: (p: api.Profile) => void
  anonId: string
  streak: number
  again: () => void
}
export function Account({
  props,
  mode,
  close,
}: {
  props: Pick<SummaryProps, 'anonId' | 'today' | 'profile' | 'onAuth' | 'streak'>
  mode: string
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const [register, setRegister] = useState(mode === 'signup')
  const { anonId, profile, onAuth, today } = props
  const guest = profile.signedIn ? undefined : guestBest(today.day)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  async function auth(data: FormData) {
    setBusy(true)
    setError('')
    try {
      onAuth(
        await api.signIn(
          anonId,
          String(data.get('email')),
          String(data.get('password')),
          register,
          guest?.receipt,
          guest ? props.streak : undefined,
        ),
      )
      if (guest) localStorage.removeItem('ptp:best:guest')
      close()
    } catch (e) {
      if (e instanceof api.ApiError && e.status === 403) setRegister(false)
      setError(e instanceof api.ApiError ? e.message : 'Connection lost. Try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <dialog ref={ref} onCancel={close} aria-labelledby="dialog-title" className="account panel">
      <button onClick={close} aria-label="Close" className="dismiss">
        ×
      </button>
      <h2 className="display" id="dialog-title">
        {mode === 'leaders'
          ? 'Leaderboard ' + dayTag(props.today.number)
          : profile.signedIn
            ? 'Your history'
            : register
              ? 'Create account'
              : 'Sign in'}
      </h2>
      {mode === 'leaders' ? (
        <Leaderboard day={props.today.day} player={profile.playerName} />
      ) : profile.signedIn ? (
        <>
          <p>
            {profile.playerName} · {profile.best} pts best today
          </p>
          <ul>
            {profile.history.map((h) => (
              <li key={h.day}>
                {h.day} · {h.total} points
              </li>
            ))}
          </ul>
          <button
            className="ghost"
            onClick={async () => {
              await api.signOut(anonId)
              location.reload()
            }}
          >
            Sign out
          </button>
        </>
      ) : (
        <>
          <p>
            {guest
              ? 'Sign in to enter your best guest score today on the leaderboard.'
              : 'Your best score each day appears on the leaderboard under a player ID.'}
          </p>
          {profile.local ? (
            <p>Local test account. Use a test email and a unique password.</p>
          ) : (
            register && <p>Verify your email, then sign in here to finish.</p>
          )}
          <form action={auth}>
            <label>
              Email
              <input name="email" type="email" autoComplete="email" required />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete={register ? 'new-password' : 'current-password'}
                minLength={8}
                maxLength={128}
                required
              />
            </label>
            <button className="primary" disabled={busy}>
              {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
            </button>
          </form>
          <button
            className="ghost"
            onClick={() => {
              setRegister(!register)
              setError('')
            }}
          >
            {register ? 'Use existing account' : 'Create an account'}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </dialog>
  )
}
export default function Summary(props: SummaryProps) {
  const { flights, today, profile, reduced, stage, open, highlight, replay, streak } = props
  const [score, setScore] = useState(0),
    [copied, setCopied] = useState('Copy my pings'),
    [mode, setMode] = useState('')
  useGSAP(() => {
    summary(stage, reduced)
  }, [])
  useEffect(() => {
    const timer = setTimeout(
      () => setScore(flights.reduce((s, f) => s + f.result.points, 0)),
      reduced ? 0 : 700,
    )
    return () => {
      clearTimeout(timer)
    }
  }, [flights, reduced])
  const results = flights.map(({ result: r }) => ({
    tier: r.tier,
    ms: r.ms,
    where: where(r.tier, r.destination),
  }))
  const finish = journey(flights)
  async function copy() {
    const text = buildShareText({ number: today.number, homeCity: flights[0].from.city, results })
    try {
      await navigator.clipboard.writeText(text)
      setCopied('Copied')
    } catch {
      window.prompt('Copy my pings', text)
    }
    setTimeout(() => setCopied('Copy my pings'), 2200)
  }
  return (
    <div className="summary-wrap">
      <section className="summary panel">
        <div className="finish-title">Singapore → {finish.station.city} · Complete</div>
        <div className="score">
          <strong>
            <RollingNumber value={score} />
          </strong>
          <div className="lab">
            points this run
            <br />
            <b>
              {finish.meters.toLocaleString('en-US')} m · {finish.station.code}
            </b>
          </div>
        </div>
        <ol className="results">
          {flights.map(({ answer, result: r }, i) => (
            <li key={i}>
              <button
                onMouseEnter={() => highlight(i)}
                onMouseLeave={() => highlight(-1)}
                onFocus={() => highlight(i)}
                onBlur={() => highlight(-1)}
                onClick={() => open(i)}
              >
                <span>{i + 1}</span>
                <span title={answer}>{answer || '—'}</span>
                <span>
                  <i style={{ background: tiers[r.tier].color }} />
                  {r.tier ? results[i].where : 'Dropped'}
                </span>
                <span>{runMeters(r.points) + ' m'}</span>
                <span>+{r.points}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="run-note">
          {profile.signedIn
            ? `${profile.playerName} · Best today ${profile.best} pts`
            : 'Guest scores stay in this browser.'}
        </div>
        <div className="row">
          <button className="primary" onClick={props.again}>
            Play again
          </button>
          <button className="ghost" onClick={replay}>
            Replay
          </button>
          <button className="ghost" onClick={() => setMode('leaders')}>
            {profile.rank ? 'Rank #' + profile.rank : 'Leaderboard'}
          </button>
        </div>
        <div className="foot">
          <button className="signin" onClick={copy}>
            {copied}
          </button>
          <button className="signin" onClick={() => setMode(profile.signedIn ? 'account' : 'signup')}>
            {profile.signedIn ? streak + ' day streak · History' : 'Sign up for leaderboard'}
          </button>
        </div>
      </section>
      {mode && <Account props={props} mode={mode} close={() => setMode('')} />}
    </div>
  )
}
