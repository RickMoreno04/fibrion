import { tiers } from '@/lib/tiers'
import { useState, type CSSProperties } from 'react'
import { journey, hallStyle, type Place } from '@/lib/journey'
import type { Flight } from '@/lib/timeline/stage'
import Pip from './Pip'

export default function TripFinish({
  flights,
  focus,
  reduced,
  open,
}: {
  flights: Flight[]
  focus: number
  reduced: boolean
  open: (i: number) => void
}) {
  const best = flights.reduce((best, f, i) => (f.result.points > flights[best].result.points ? i : best), 0)
  const index = focus < 0 ? best : focus
  const {
    result: { tier, rank },
  } = flights[index]
  const finished = journey(flights)
  const station = focus < 0 ? finished.station : journey(flights.slice(0, focus + 1)).station

  // Dual-layer background crossfade so hovering rows smoothly dissolves between regional halls!
  const [layers, setLayers] = useState<{ prev: Place; curr: Place; seq: number }>({
    prev: station,
    curr: station,
    seq: 0,
  })
  if (layers.curr.hall !== station.hall) {
    setLayers({ prev: layers.curr, curr: station, seq: layers.seq + 1 })
  }

  const place = station.city
  const message = focus < 0 ? `Delivered · ${finished.meters} m` : rank
  return (
    <div
      className="trip-finish"
      data-center={station.cc}
      data-region={station.code}
      style={hallStyle(station) as CSSProperties}
    >
      <div className="finish-place prev" aria-hidden style={hallStyle(layers.prev) as CSSProperties} />
      <div
        key={layers.seq}
        className={'finish-place curr' + (layers.seq > 0 && !reduced ? ' fade-in' : '')}
        aria-hidden
        style={hallStyle(layers.curr) as CSSProperties}
      />
      <div className="finish-mascot">
        <div className="bubble">
          <span>{message}</span>
          <b>{place}</b>
        </div>
        <button
          aria-label={'Open ping ' + (index + 1) + ' to ' + place}
          onClick={() => open(index)}
          className="pip-stage"
        >
          <Pip mood={!tier ? 'sad' : focus < 0 || tier >= 3 ? 'happy' : 'idle'} reduced={reduced} />
          {tier > 0 && (
            <span aria-hidden className="sparkles">
              {Array.from({ length: 9 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    left: [7, 80, 62, 14, 89, 1, 96, 34, 74][i] + '%',
                    top: [25, 8, 0, 75, 64, 48, 32, 92, 87][i] + '%',
                    animationDelay: -i * 0.38 + 's',
                    color: i % 2 ? '#ffe477' : tiers[tier].color,
                  }}
                />
              ))}
            </span>
          )}
        </button>
      </div>
    </div>
  )
}
