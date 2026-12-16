import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import cities from '@/content/cities.json'
import { nearestCity, type Home } from '@/lib/destinations'

const searchKey = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export default function LocationChip({
  home,
  onChange,
  enabled,
}: {
  home: Home
  onChange: (h: Home) => void
  enabled: boolean
}) {
  const [open, toggle] = useState(false),
    [query, search] = useState('')
  const [state, set] = useState<'idle' | 'locating' | 'denied'>('idle')
  const root = useRef<HTMLDivElement>(null),
    button = useRef<HTMLButtonElement>(null)
  const request = useRef(0)
  function close() {
    toggle(false)
    search('')
    set('idle')
    request.current++
  }
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!enabled) close()
    })
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) close()
    }
    window.addEventListener('pointerdown', outside)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointerdown', outside)
    }
  }, [enabled])
  const options = cities.filter((c) =>
    searchKey(c.city + ' ' + c.country + ' ' + c.cc).includes(searchKey(query.trim())),
  )
  function choose(h: Home) {
    onChange(h)
    close()
    button.current?.focus()
  }
  function locate() {
    const id = ++request.current
    set('locating')
    if (!navigator.geolocation) return set('denied')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (id !== request.current) return
        const point = { lat: +coords.latitude.toFixed(2), lon: +coords.longitude.toFixed(2) }
        choose({ ...nearestCity(point), ...point, exact: true })
      },
      () => {
        if (id === request.current) set('denied')
      },
      { timeout: 12000 },
    )
  }
  return (
    <div
      className="loc"
      ref={root}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          close()
          button.current?.focus()
        }
      }}
    >
      <button
        className="chip"
        disabled={!enabled}
        ref={button}
        aria-expanded={open}
        aria-controls={open ? 'cities' : undefined}
        onClick={() => (open ? close() : toggle(true))}
      >
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden
        >
          <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
          <circle cx="12" cy="10" r="2.7" />
        </svg>
        <b>
          {home.city}
          <span className="country">, {home.country}</span>
        </b>
        {enabled && <span className="change">Change</span>}
      </button>
      <div inert={!open}>
        <AnimatePresence>
          {open && (
            <motion.section
              id="cities"
              className="pop panel"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
            >
              <label htmlFor="city">Ping from</label>
              <input
                autoFocus
                id="city"
                placeholder="Search cities"
                autoComplete="off"
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && options[0]) {
                    // Focus returns to the city button. Don't activate it again with the same Enter.
                    e.preventDefault()
                    choose(options[0])
                  }
                  if (e.key === 'ArrowDown')
                    root.current?.querySelector<HTMLButtonElement>('.choices button')?.focus()
                }}
              />
              <div
                className="choices"
                onKeyDown={(e) => {
                  const n = e.target as HTMLButtonElement
                  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                    e.preventDefault()
                    ;(
                      (e.key === 'ArrowDown'
                        ? n.nextElementSibling
                        : n.previousElementSibling) as HTMLElement
                    )?.focus()
                  }
                }}
              >
                {options.map((c) => (
                  <button key={c.id} aria-pressed={home.id === c.id} onClick={() => choose(c)}>
                    {c.city}, {c.country}
                  </button>
                ))}
                {!options.length && <p>No matching city.</p>}
              </div>
              <button className="geo" disabled={state === 'locating'} onClick={locate}>
                {state === 'locating'
                  ? 'Waiting for permission…'
                  : home.exact
                    ? 'Using your exact location'
                    : 'Use my exact location'}
              </button>
              {state === 'denied' && <p role="alert">Permission denied. Pick a city above.</p>}
              <p>
                We guessed from your time zone. Your exact location is only used in your browser to place
                your pin.
              </p>
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
