import { centerArt, centerCode } from '@/lib/centers'
import { where } from '@/lib/destinations'
import type { Flight } from '@/lib/timeline/stage'
import Pip from './Pip'

export default function RouteStrip({ flight, reduced }: { flight: Flight; reduced: boolean }) {
  const {
    from,
    result: { destination, tier },
  } = flight
  return (
    <div className="route-strip" aria-hidden>
      <div>
        <span style={{ backgroundImage: 'url(' + centerArt(centerCode(from)) + ')' }} />
        {from.city}
      </div>
      <Pip mood="happy" reduced={reduced} />
      <div>
        {destination.kind === 'orbit' ? (
          <svg viewBox="0 0 64 40" fill="none" strokeWidth="2">
            <path stroke="#fee889" d="M7 6v6m-3-3h6m41 21v6m-3-3h6M41 4v4m-2-2h4" />
            <g transform="rotate(-24 32 20)" stroke="#adbffc">
              <path fill="#3559b6" d="M5 15h54v10H5z" />
              <path d="M14 15v10m36-10v10M5 20h54" />
              <path fill="#ffe57a" d="M24 12h16v16H24z" stroke="#fff" />
              <path d="M26 6q6 12 12 0zM32 28v6" fill="#fff" />
            </g>
          </svg>
        ) : (
          <span style={{ backgroundImage: 'url(' + centerArt(centerCode(from, destination)) + ')' }} />
        )}
        {where(tier, destination)}
      </div>
    </div>
  )
}
