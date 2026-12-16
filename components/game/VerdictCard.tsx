import { useRef, useEffect, useState } from 'react'
import { runMeters, boostCount } from '@/lib/timeline/run'
import { useGSAP } from '@gsap/react'
import type { Flight } from '@/lib/timeline/stage'
import { chipToCard } from '@/lib/timeline/chipToCard'
import { where } from '@/lib/destinations'
import RollingNumber from './RollingNumber'
import RouteStrip from './RouteStrip'
import RarityCurve from './RarityCurve'
export function reason(answer: string) {
  return answer
    ? "No AWS service called '" + answer + "' answers this prompt."
    : 'Time ran out before you answered.'
}
export default function VerdictCard({
  flight,
  reduced,
  close,
}: {
  flight: Flight
  reduced: boolean
  close?: () => void
}) {
  const { answer, result: r } = flight
  const boosts = boostCount(r.tier)
  const ref = useRef<HTMLElement>(null)
  const [settled, set] = useState(reduced)
  useGSAP(() => {
    if (ref.current) chipToCard(ref.current, document.getElementById('dest-chip'), reduced)
  }, [])
  useEffect(() => {
    const timer = setTimeout(() => set(true), 260)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div className="verdict-wrap">
      <article className="verdict" ref={ref} aria-label={r.rank}>
        {!!r.tier && <RouteStrip flight={flight} reduced={reduced} />}
        <div className="vchips">
          <span className="t">{r.tier ? 'Tier ' + r.tier : '404'}</span>
          <span className="run-result">
            {runMeters(r.points)} m{boosts > 0 && ` · ${boosts} ${boosts === 1 ? 'boost' : 'boosts'}`}
          </span>
        </div>
        <div className="vtop">
          <strong className="display">{r.rank}</strong>
          <span className="pts">+{r.points}</span>
        </div>
        {r.destination.kind === 'region' && (
          <p className="verdict-destination">
            {where(r.tier, r.destination)} · {r.destination.code}
          </p>
        )}
        {r.tier ? (
          <>
            <div className="nums">
              {(
                [
                  ['Latency', r.ms, 'ms'],
                  ['Network', r.km, 'km'],
                  ['Hops', r.hops, ''],
                ] as const
              ).map(([label, n, unit]) => (
                <div key={label}>
                  <b>
                    <RollingNumber value={settled ? n : 0} />
                  </b>
                  <small>{unit}</small>
                  <em>{label}</em>
                </div>
              ))}
            </div>
            <RarityCurve curve={r.curve} percent={r.rarerThanPct} />
            <p className="info">
              {r.tier === 1 && 'Most players went local too. '}
              {r.sharePct}% of players got this far today. Most common answer: {r.mostCommon}.
            </p>
          </>
        ) : (
          <p className="info">{reason(answer)}</p>
        )}
        {!close && <p className="verdict-hint">Press Enter or tap anywhere to continue</p>}
        {close && (
          <button className="dismiss" onClick={close} aria-label="Close verdict">
            ×
          </button>
        )}
      </article>
    </div>
  )
}
