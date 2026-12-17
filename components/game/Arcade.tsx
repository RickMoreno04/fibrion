import { useRef, useState, useEffect } from 'react'
import Leaderboard from './Leaderboard'
import Link from 'next/link'
import { runMeters, type RunBeat } from '@/lib/timeline/run'
import { tiers } from '@/lib/tiers'
import { TITLE } from '@/lib/config'
import type { Phase } from '@/lib/timeline/stage'

export function FieldGuide({
  close,
  view: initialView = 'help',
  day,
}: {
  close: () => void
  view?: 'menu' | 'help' | 'leaders'
  day?: string
}) {
  const menu = initialView === 'menu'
  const [view, setView] = useState<'menu' | 'help' | 'leaders'>(initialView)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="account panel field-guide"
      aria-labelledby="guide-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <section>
        <button className="dismiss" aria-label="Close" onClick={close}>
          ×
        </button>
        <h2 id="guide-title">
          {view === 'menu' ? TITLE : view === 'leaders' ? 'Daily leaderboard' : 'How to play'}
        </h2>
        {view === 'menu' ? (
          <nav>
            <button onClick={() => setView('help')}>How to play</button>
            <button disabled={!day} onClick={() => setView('leaders')}>
              Daily leaderboard
            </button>
          </nav>
        ) : view === 'leaders' && day ? (
          <Leaderboard day={day} />
        ) : (
          <>
            <p>
              Start in Singapore and answer five prompts. Type one AWS service within 15 seconds and press
              Enter.
            </p>
            <p>
              Five answers, one cable. Each point moves Pip 10 m. A rare answer can take off again up to
              four times, faster each time. Your distance carries over. The total meters from all five
              answers determine your final region.
            </p>
            <ol>
              {tiers.slice(1).map(({ color, rank, points }, i) => (
                <li key={rank} style={{ color }}>
                  <span>
                    {i + 1} · {rank}
                  </span>
                  <b>
                    {runMeters(points)} m · +{points}
                  </b>
                </li>
              ))}
            </ol>
            <p>
              Press Enter or tap a verdict to advance. Play again for five new prompts. Only your best
              signed-in score each day ranks.
            </p>
          </>
        )}
        <div>
          {menu && view !== 'menu' ? (
            <button className="ghost" onClick={() => setView('menu')}>
              Menu
            </button>
          ) : (
            <Link href="/about">Rules & credits</Link>
          )}
          <button className="primary" onClick={close}>
            Back to game
          </button>
        </div>
      </section>
    </dialog>
  )
}

export function AudioButton({ phase, tier, beat }: { phase: Phase; tier: number; beat: RunBeat }) {
  const context = useRef<AudioContext | null>(null)
  const [enabled, set] = useState(false)
  function chime(notes: number[]) {
    const ctx = context.current
    if (!ctx) return
    notes.forEach((frequency, i) => {
      const t = ctx.currentTime + i * 0.082
      const tone = ctx.createOscillator(),
        volume = ctx.createGain()
      tone.type = 'triangle'
      tone.frequency.value = frequency
      volume.gain.setValueAtTime(0.0001, t)
      volume.gain.linearRampToValueAtTime(0.11, t + 0.009)
      volume.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
      tone.connect(volume).connect(ctx.destination)
      tone.start(t)
      tone.stop(t + 0.3)
    })
  }
  useEffect(() => {
    if (!enabled) return
    if (phase === 'pinging') {
      const base = 440 * 2 ** (beat.boost / 6)
      if (!beat.paused) chime([base, base * 1.5, base * 2])
    }
    if (phase === 'verdict') chime(tier ? [523, 659, 784, 988, 1047, 1318].slice(0, tier) : [245, 165])
    if (phase === 'summary') chime([523, 659, 784, 1047, 1318])
  }, [phase, tier, enabled, beat])
  useEffect(
    () => () => {
      void context.current?.close()
    },
    [],
  )
  function toggle() {
    if (!enabled) {
      context.current ??= new AudioContext()
      void context.current.resume()
      chime([660, 880])
    } else void context.current?.suspend()
    set(!enabled)
  }
  return (
    <button
      className="sound arcade-icon"
      onClick={toggle}
      aria-pressed={enabled}
      title={enabled ? 'Mute sounds' : 'Enable sounds'}
      aria-label="Game sounds"
    >
      <svg viewBox="0 0 24 24" width="23" height="23" fill="currentColor" aria-hidden>
        <path d="M1 8h5V6h2V4h2V2h3v20h-3v-2H8v-2H6v-2H1Z" />
        <path
          d={
            enabled
              ? 'M15 8h2v2h2v4h-2v2h-2v-3h2v-2h-2ZM18 4h2v2h2v3h2v6h-2v3h-2v2h-2v-3h2v-3h2v-4h-2V7h-2Z'
              : 'M15 8h3v2h2V8h3v3h-2v2h2v3h-3v-2h-2v2h-3v-3h2v-2h-2Z'
          }
        />
      </svg>
    </button>
  )
}
