import { motion } from 'motion/react'
import type { CSSProperties } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { tiers } from '@/lib/tiers'
import type { Place } from '@/lib/journey'
import { code } from '@/lib/destinations'
import type { Flight } from '@/lib/timeline/stage'
import { runMeters, type RunBeat } from '@/lib/timeline/run'
import type { BiomeSpec } from '@/lib/biomes'

export function DestChip({ flight, index, reduced }: { flight: Flight; index: number; reduced: boolean }) {
  const { tier, destination: to, ms } = flight.result
  useGSAP(() => {
    if (!reduced)
      gsap.fromTo(
        '#dest-chip',
        { y: 8, opacity: 0, scale: 0.9 },
        { y: 0, opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(2)' },
      )
  }, [index])
  return (
    <div className="anchor" id={'anchor-' + index}>
      <div className="stem">
        <div className="dchip" id="dest-chip">
          <b>{code(tier, to)}</b>
          <span>
            {tier
              ? (to.kind === 'region' ? to.city : to.kind === 'orbit' ? 'Orbit' : flight.from.city) +
                ', ' +
                ms +
                ' ms'
              : 'Packet dropped'}
          </span>
        </div>
      </div>
    </div>
  )
}
export default function Hud({
  flight,
  origin,
  destination,
  meters,
  submarine,
  beat,
  biome,
  delivered,
  reduced,
}: {
  flight: Pick<Flight, 'from' | 'answer'> & { result: Pick<Flight['result'], 'tier' | 'destination'> }
  origin: Place
  destination: Place
  meters: number
  submarine: boolean
  beat: RunBeat
  biome?: BiomeSpec | null
  delivered: boolean
  reduced: boolean
}) {
  const { tier } = flight.result
  const { boost, paused, points } = beat
  const tone = boost ? tiers[boost + 2].color : 'var(--ice)'
  const heading =
    !tier && !delivered
      ? 'Dropped'
      : paused || delivered
        ? `${meters + runMeters(points)} m`
        : boost
          ? `Boost ×${boost}`
          : 'In transit'
  return (
    <div className="hud-wrap">
      <motion.div
        className="hud run-hud"
        style={{ '--signal': tone } as CSSProperties}
        initial={{ y: -10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22 }}
      >
        <div className="run-answer">{flight.answer || 'Time up'}</div>
        <div className="run-heading" aria-live="polite" aria-atomic="true">
          <span key={heading}>{heading}</span>
        </div>
        {tier > 0 && (
          <div className={'boost-bar' + (paused && !delivered ? ' charging' : '')} aria-hidden>
            {[1, 2, 3, 4].map((level) => (
              <i
                key={level}
                className={boost >= level ? 'lit' : ''}
                style={boost >= level ? ({ '--seg': tiers[level + 2].color } as CSSProperties) : undefined}
              />
            ))}
          </div>
        )}
        <div className="route">
          <b>{origin.city}</b>
          {(boost > 0 || delivered) && destination.code !== origin.code && <> → {destination.city}</>}
        </div>
        {biome && !delivered && (
          <div
            className="biome-pill"
            data-biome={biome.id}
            style={{ '--biome-accent': biome.accent } as CSSProperties}
          >
            <b>{biome.tag}</b>
            <span>{biome.label}</span>
          </div>
        )}
        {submarine && !reduced && (
          <div className="sea-caption">
            <svg
              aria-hidden
              width="24"
              height="16"
              viewBox="0 0 24 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M0 5h3V3h5v2h4V3h5v2h6M0 11h3V9h5v2h4V9h5v2h6" />
            </svg>
            Submarine cable
          </div>
        )}
      </motion.div>
    </div>
  )
}
