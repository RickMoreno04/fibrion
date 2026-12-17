'use client'
import TripFinish from './TripFinish'
import { singapore as home, demoTrip, place, journey } from '@/lib/journey'
import { preload } from 'react-dom'
import { AnimatePresence, MotionConfig } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import * as api from '@/lib/api'
import { SECONDS, SIZE, utcDay } from '@/lib/config'
import { addDays } from '@/lib/day'
import * as browserRun from '@/lib/browserRun'
import { where, usesSubmarineCable } from '@/lib/destinations'
import { tiers } from '@/lib/tiers'
import { makeStage, type Flight, type Phase } from '@/lib/timeline/stage'
import { bootIntro, startSequence } from '@/lib/timeline/bootIntro'
import { boostCount, runMeters, type RunBeat } from '@/lib/timeline/run'
import type { BiomeSpec } from '@/lib/biomes'
import { pingSequence } from '@/lib/timeline/pingSequence'
import Network from './Network'
import TopBar from './TopBar'
import Landing from './Landing'
import Console from './Console'
import LiveFeed from './LiveFeed'
import Hud, { DestChip } from './Hud'
import VerdictCard, { reason } from './VerdictCard'
import Summary, { Account } from './Summary'
import { FieldGuide, AudioButton } from './Arcade'
function complete(day: string) {
  let saved = { day: '', count: 0 }
  try {
    saved = JSON.parse(localStorage.getItem('ptp:streak') || 'null') ?? saved
  } catch {}
  const count = saved.day === day ? saved.count : saved.day === addDays(day, -1) ? saved.count + 1 : 1
  localStorage.setItem('ptp:streak', JSON.stringify({ day, count }))
  return count
}
function restore(records: api.Saved[]) {
  return records.map((record) => ({ ...record, from: home }))
}
function announcement({ answer, result }: Flight, submarine: boolean) {
  const { rank, tier, destination, ms, points } = result
  if (!tier) return `${rank}. ${reason(answer)} Zero points.`
  const place = where(tier, destination)
  const route = place === rank ? rank : `${rank}. ${place}`
  const count = boostCount(tier)
  const path = submarine ? ' Via submarine cable.' : ''
  const distance = count
    ? `Pip ran ${runMeters(points)} meters with ${count} ${count === 1 ? 'boost' : 'boosts'}.`
    : `Pip moved ${runMeters(points)} meters and stopped on the cable.`
  return `${route}. ${ms} milliseconds. Plus ${points} points.${path} ${distance}`
}

export default function Game() {
  const [guide, showGuide] = useState<'menu' | 'help' | 'leaders' | null>(null)
  const [preview, setPreview] = useState<(typeof demoTrip)[number] | null>(null)
  const [delivered, setDelivered] = useState(false)
  const [beat, setBeat] = useState<RunBeat>({ boost: 0, paused: false, points: 0 })
  const [biome, setBiome] = useState<BiomeSpec | null>(null)
  const [stage] = useState(makeStage)
  const [phase, setPhase] = useState<Phase>('boot')
  const [account, setAccount] = useState(false)
  const run = useRef<browserRun.BrowserRun | null>(null)
  const [today, setToday] = useState<api.Today>(),
    [profile, setProfile] = useState<api.Profile>()
  const [anonId, setId] = useState(''),
    [streak, setStreak] = useState(0)
  const [textures, loaded] = useState(false),
    [reduced, reduce] = useState(false)
  const [count, setCount] = useState(0),
    [ghosts, setGhosts] = useState<api.RecentPing[]>([])
  const [flights, setFlights] = useState<Flight[]>([]),
    [review, setReview] = useState(-1),
    [focus, highlight] = useState(-1)
  const [deadline, setDeadline] = useState(0),
    [chip, setChip] = useState(false)
  const [error, fail] = useState('')
  const session = useRef(''),
    lock = useRef(false),
    replay = useRef<Flight[]>([])
  const intro = useRef<gsap.core.Timeline | null>(null),
    sequence = useRef<gsap.core.Timeline | null>(null)
  const ready = useCallback(() => loaded(true), [])
  const landing = phase === 'boot' || phase === 'intro' || phase === 'landing'
  const playing = !landing && phase !== 'summary'
  const active = phase === 'summary' ? review : flights.length - 1
  const shown = phase === 'summary' && review < 0 ? focus : active
  const current = flights[shown]
  const verdict = phase === 'verdict' || phase === 'leaving' || review >= 0
  const introSeen = useRef(false)
  useEffect(() => {
    let disposed = false
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const preference = () => reduce(motion.matches)
    preference()
    motion.addEventListener('change', preference)
    const id = localStorage.getItem('ptp:id') || crypto.randomUUID()
    localStorage.setItem('ptp:id', id)
    const load = async () => {
      try {
        const [base, p] = await Promise.all([api.getToday(), api.getProfile(id)])
        const saved = browserRun.latest(p, base.day)
        const set = saved.round ? await api.getToday(saved.round) : base
        if (disposed) return
        run.current = saved
        if (new URLSearchParams(location.search).has('verified') && !p.signedIn) {
          setAccount(true)
          history.replaceState(null, '', location.pathname + location.hash)
        }
        introSeen.current = localStorage.getItem('ptp:introSeen') === set.day
        setId(id)
        setToday(set)
        setProfile(p)
        setFlights(restore(saved.results))
        if (p.signedIn) setStreak(p.streak)
        else if (saved.results.length === SIZE) setStreak(complete(set.day))
        else {
          try {
            const streak = JSON.parse(localStorage.getItem('ptp:streak') || '{}')
            if (streak.day === set.day || streak.day === addDays(set.day, -1)) setStreak(streak.count)
          } catch {}
        }
      } catch (e) {
        if (!disposed) fail(e instanceof api.ApiError ? e.message : "Couldn't load today's game.")
      }
    }
    const poll = () =>
      api
        .recentPings()
        .then((data) => {
          if (disposed) return
          setCount((c) => Math.max(data.count, c))
          setGhosts((old) => (JSON.stringify(old) === JSON.stringify(data.pings) ? old : data.pings))
        })
        .catch(() => {})
    void load()
    void poll()
    const interval = setInterval(poll, 15000)
    const timeout = setTimeout(ready, 10000)
    return () => {
      disposed = true
      clearInterval(interval)
      clearTimeout(timeout)
      motion.removeEventListener('change', preference)
      sequence.current?.kill()
      intro.current?.kill()
    }
  }, [ready])
  useEffect(() => {
    if (!today) return
    const midnight = setInterval(() => {
      if (utcDay() !== today.day && Date.parse(today.day) < Date.parse(utcDay())) location.reload()
    }, 1000)
    return () => clearInterval(midnight)
  }, [today])
  useGSAP(() => {
    if (!today || phase !== 'boot' || (!textures && !introSeen.current && !reduced && !flights.length))
      return
    const finish = () => {
      localStorage.setItem('ptp:introSeen', today.day)
      setPhase(flights.length === SIZE && location.hash !== '#title' ? 'summary' : 'landing')
    }
    const tl = bootIntro(stage, finish)
    intro.current = tl
    if (reduced || introSeen.current || flights.length > 0) {
      tl.progress(1)
      Object.assign(stage, { burst: 6 })
    } else setPhase('intro')
  }, [textures, today])
  useEffect(() => {
    if (phase !== 'intro') return
    const skip = (e: Event) => {
      e.preventDefault()
      intro.current?.progress(1)
    }
    window.addEventListener('keydown', skip)
    return () => window.removeEventListener('keydown', skip)
  }, [phase])
  const play = useCallback(
    (f: Flight, index: number) => {
      setChip(false)
      setDelivered(false)
      sequence.current?.kill()
      const tl = pingSequence(
        stage,
        f.result,
        reduced,
        () => {
          setDelivered(true)
          setChip(index === SIZE - 1 && f.result.tier >= 3 && f.result.destination.kind === 'region')
        },
        () => setPhase('verdict'),
        { first: index === 0, last: index === SIZE - 1 },
        setBeat,
      )
      sequence.current = tl
      setFlights((prev) => [...prev, f])
      setPhase('pinging')
    },
    [reduced, stage],
  )
  const start = useCallback(
    async (index: number, first = false, questions = today) => {
      if (!questions || !run.current || !profile) return
      setPhase('starting')
      if (first) startSequence(stage, reduced)
      else gsap.to(stage, { distance: 0.78, duration: reduced ? 0 : 0.75, ease: 'power2.inOut' })
      if (!reduced) await new Promise((resolve) => setTimeout(resolve, first ? 650 : 130))
      if (replay.current.length) {
        play(replay.current[index], index)
        return
      }
      try {
        browserRun.save(profile, run.current)
        const { token, serverStart, now } = await api.startPrompt(
          questions.prompts[index].id,
          anonId,
          browserRun.attempt(run.current),
        )
        session.current = token
        lock.current = false
        setDeadline(Date.now() + Math.max(0, SECONDS * 1000 - ((now ?? serverStart) - serverStart)))
        setPhase('prompt')
      } catch (e) {
        fail(e instanceof api.ApiError ? e.message : 'Unable to start this prompt.')
      }
    },
    [today, anonId, play, reduced, stage, profile],
  )
  const submit = useCallback(
    async (raw: string) => {
      if (lock.current || phase !== 'prompt' || !run.current || !profile) return
      lock.current = true
      setPhase('submitting')
      const answer = raw.trim()
      try {
        const { receipt, accepted, ...result } = await api.submitAnswer({
          token: session.current,
          answer,
          anonId,
          ...browserRun.attempt(run.current),
        })
        const record = { result, answer: accepted, cityId: home.id }
        run.current = { ...run.current, receipt, results: [...run.current.results, record] }
        browserRun.save(profile, run.current)
        if (profile.signedIn) setCount((c) => c + 1)
        play({ ...record, from: home }, flights.length)
      } catch (e) {
        fail(
          e instanceof api.ApiError ? e.message : 'Connection lost. Your saved answers will be restored.',
        )
      }
    },
    [anonId, phase, play, flights.length, profile],
  )
  const advance = useCallback(() => {
    if (phase !== 'verdict' || !today) return
    setPhase('leaving')
    const next = () => {
      sequence.current?.kill()
      stage.flight = false
      setChip(false)
      if (flights.length < SIZE) void start(flights.length)
      else {
        replay.current = []
        setPhase('summary')
        if (!profile?.signedIn) setStreak(complete(today.day))
        else
          void api
            .getProfile(anonId)
            .then((p) => {
              setProfile(p)
              setStreak(p.streak)
            })
            .catch(() => {})
      }
    }
    gsap.to('.verdict', {
      opacity: 0,
      y: reduced ? 0 : 12,
      duration: reduced ? 0.08 : 0.25,
      ease: 'power2.in',
      onComplete: next,
    })
  }, [anonId, phase, flights, profile, today, stage, start, reduced])
  useEffect(() => {
    if (phase !== 'verdict') return
    const wait = setTimeout(advance, reduced ? 2450 : 2950)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.repeat) {
        e.preventDefault()
        advance()
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      clearTimeout(wait)
      window.removeEventListener('keydown', key)
    }
  }, [advance, phase, reduced])
  useEffect(() => {
    if (!verdict) return
    const t = setTimeout(() => setChip(false), reduced ? 10 : 700)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && review >= 0) {
        setReview(-1)
        highlight(-1)
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', key)
    }
  }, [verdict, reduced, review])
  const open = (i: number) => {
    if (review >= 0) return
    highlight(i)
    setReview(i)
  }
  function watchAgain() {
    highlight(-1)
    replay.current = flights
    setFlights([])
    gsap.set(stage, { summary: 0 })
    void start(0, true)
  }
  function titleScreen() {
    if (phase !== 'summary') {
      showGuide('menu')
      return
    }
    highlight(-1)
    setReview(-1)
    setChip(false)
    setPhase('landing')
    gsap.to(stage, { summary: 0, shift: 1, distance: 1, duration: reduced ? 0 : 0.7, overwrite: 'auto' })
  }
  async function again() {
    if (!today || !profile || !run.current) return
    setPhase('starting')
    highlight(-1)
    setReview(-1)
    replay.current = []
    setFlights([])
    gsap.set(stage, { summary: 0, flight: false })
    try {
      const next = browserRun.fresh(today.day, (run.current.round + 1) % 1000000)
      const questions = await api.getToday(next.round)
      setToday(questions)
      run.current = next
      await start(0, true, questions)
    } catch {
      fail('Could not load the next run. Please retry.')
    }
  }
  function begin() {
    if (flights.length === SIZE) void again()
    else void start(flights.length, true)
  }
  function authenticated(p: api.Profile) {
    if (!today) return
    setProfile(p)
    setStreak(p.streak)
    const saved = browserRun.latest(p, today.day)
    run.current = saved
    if (phase !== 'summary') {
      setFlights(restore(saved.results))
      void api
        .getToday(saved.round)
        .then(setToday)
        .catch(() => fail('Could not load the next run.'))
    }
  }
  const stopPreview = useCallback(() => {
    sequence.current?.kill()
    gsap.set(stage, { flight: false })
    setPreview(null)
    setDelivered(false)
  }, [stage])
  function testPing() {
    if (phase !== 'landing') return
    function playSample(index: number) {
      sequence.current?.kill()
      const sample = demoTrip[index]
      setPreview(sample)
      setDelivered(false)
      sequence.current = pingSequence(
        stage,
        sample.result,
        reduced,
        () => setDelivered(true),
        () => playSample(index + 1),
        { preview: true, first: index === 0, last: index === demoTrip.length - 1 },
        setBeat,
      )
    }
    playSample(0)
  }
  useEffect(() => {
    if (!preview) return
    const exit = (e: KeyboardEvent) => {
      if (e.key === 'Escape') stopPreview()
    }
    window.addEventListener('keydown', exit)
    return () => window.removeEventListener('keydown', exit)
  }, [preview, stopPreview])
  const riding = phase === 'pinging' || phase === 'verdict' || phase === 'leaving'
  const demoDone = delivered && preview?.index === demoTrip.length - 1
  const trip = preview ? demoTrip.slice(0, preview.index + 1) : playing ? flights : []
  const leg = trip.at(-1)
  const previous = trip.slice(0, -1)
  const before = journey(previous)
  const origin = before.station
  const destination = journey(trip).station
  const hasDescended = previous.some((f) => f.result.tier > 0)
  const droppedOnPad = !!leg && leg.result.tier === 0 && !hasDescended && trip.length < SIZE
  const submarine = !!leg && usesSubmarineCable(origin, leg.result.destination, leg.result.tier)
  if (!reduced && submarine) preload('/art/reef.webp', { as: 'image' })
  const caption = current ? announcement(current, submarine) : ''
  return (
    <MotionConfig reducedMotion="user">
      <main
        data-phase={phase}
        data-preview={!!preview}
        data-buried={riding && flights.length < SIZE && !droppedOnPad}
        data-boost={preview || riding ? beat.boost : 0}
        className="game"
        style={{ '--tc': tiers[current?.result.tier ?? 2].color } as CSSProperties}
      >
        {phase === 'summary' ? (
          <TripFinish flights={flights} focus={shown} reduced={reduced} open={open} />
        ) : (
          <Network
            origin={origin}
            destination={destination}
            first={!hasDescended}
            last={trip.length === SIZE}
            area={previous.filter((f) => f.result.points > 0).length}
            offset={before.offset}
            meters={before.meters}
            waiting={!!leg && !preview && !riding && !droppedOnPad}
            submarine={submarine}
            stage={stage}
            tier={leg?.result.tier ?? 0}
            reduced={reduced}
            moving={!!leg && !droppedOnPad}
            dropped={!!leg && leg.result.tier === 0 && (riding || droppedOnPad)}
            ready={ready}
            onBiomeChange={setBiome}
          />
        )}
        <div className="scrim" />
        <div className="ui">
          {preview ? (
            <>
              <div role="status" className={'preview-status' + (demoDone ? ' done' : '')}>
                <span>
                  {demoDone ? 'Delivered' : `Test ping · ${preview.index + 1}/${demoTrip.length}`}
                </span>
                <b>{delivered ? preview.total : preview.total - preview.result.points} pts</b>
                <div className="demo-progress" aria-hidden>
                  {demoTrip.map(({ index }) => (
                    <i
                      key={index}
                      className={
                        index < preview.index || (index === preview.index && delivered)
                          ? 'complete'
                          : index === preview.index
                            ? 'active'
                            : ''
                      }
                    />
                  ))}
                </div>
              </div>
              <Hud
                flight={preview}
                meters={before.meters}
                origin={demoDone ? place(home) : origin}
                destination={destination}
                submarine={submarine}
                beat={beat}
                biome={biome}
                delivered={delivered}
                reduced={reduced}
              />
              <div className="preview-actions">
                <button autoFocus className="preview-exit" onClick={stopPreview}>
                  Back to title
                </button>
                {demoDone && (
                  <button className="preview-exit" onClick={testPing}>
                    Replay test
                  </button>
                )}
              </div>
            </>
          ) : (
            <TopBar
              flights={flights}
              openAccount={() => setAccount(true)}
              signedIn={!!profile?.signedIn}
              count={count}
              home={home}
              playing={!landing}
              pinging={phase === 'pinging'}
              answering={['starting', 'prompt', 'submitting'].includes(phase)}
              enabled={phase === 'landing'}
              menu={titleScreen}
              summary={phase === 'summary'}
            />
          )}
          <AnimatePresence>
            {landing && !preview && (
              <Landing
                testPing={testPing}
                reduced={reduced}
                enabled={phase === 'landing'}
                start={begin}
                complete={flights.length === SIZE}
                number={today?.number ?? 0}
                day={today?.day}
                streak={streak}
                signedIn={!!profile?.signedIn}
                playerName={profile?.playerName ?? null}
                openAccount={() => setAccount(true)}
                openLeaderboard={() => showGuide('leaders')}
                help={() => showGuide('help')}
                resume={flights.length > 0}
              />
            )}
          </AnimatePresence>
          <AudioButton
            beat={beat}
            phase={preview ? (delivered ? 'verdict' : 'pinging') : phase}
            tier={preview?.result.tier ?? current?.result.tier ?? 0}
          />
          {account && profile && today && (
            <Account
              props={{ anonId, profile, today, streak, onAuth: authenticated }}
              mode="account"
              close={() => setAccount(false)}
            />
          )}
          {guide && <FieldGuide day={today?.day} view={guide} close={() => showGuide(null)} />}
          <AnimatePresence>{playing && <LiveFeed rows={ghosts} />}</AnimatePresence>
          <AnimatePresence>
            {today && (phase === 'prompt' || phase === 'submitting') && (
              <Console
                reduced={reduced}
                index={flights.length}
                text={today.prompts[flights.length].text}
                deadline={deadline}
                disabled={phase === 'submitting'}
                submit={submit}
              />
            )}
          </AnimatePresence>
          <AnimatePresence>
            {phase === 'pinging' && current && (
              <Hud
                origin={origin}
                destination={destination}
                submarine={submarine}
                meters={before.meters}
                flight={current}
                beat={beat}
                biome={biome}
                delivered={delivered}
                reduced={reduced}
              />
            )}
          </AnimatePresence>
          {phase === 'summary' && profile && today && (
            <Summary
              {...{ profile, flights, reduced, stage, today, anonId, streak, highlight, open }}
              replay={watchAgain}
              again={again}
              onAuth={authenticated}
            />
          )}
          {review >= 0 && (
            <div
              className="shade"
              onClick={() => {
                highlight(-1)
                setReview(-1)
              }}
            />
          )}
          {current && chip && phase !== 'summary' && (
            <DestChip flight={current} reduced={reduced} index={shown} />
          )}
          {current && verdict && (
            <VerdictCard
              flight={current}
              reduced={reduced}
              close={
                review >= 0
                  ? () => {
                      setReview(-1)
                      highlight(-1)
                    }
                  : undefined
              }
            />
          )}
          <div className="sr-only" aria-live="polite" aria-atomic="true">
            {verdict ? caption : ''}
          </div>
          {phase === 'verdict' && <div className="advance" onClick={advance} />}

          {(phase === 'boot' || phase === 'intro') && (
            <div className="loading">
              <div>
                Powering up
                <i className="loading-bar" />
              </div>
            </div>
          )}
          {landing && (
            <div
              hidden={phase !== 'intro'}
              className="skip-area"
              onClick={() => intro.current?.progress(1)}
            >
              <button className="skip">Skip intro</button>
            </div>
          )}
          {error && (
            <div className="failure panel" role="alert">
              {error}{' '}
              <button className="primary" onClick={() => location.reload()}>
                Retry
              </button>
            </div>
          )}
        </div>
      </main>
    </MotionConfig>
  )
}
